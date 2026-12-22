"use strict";
// Exercise the real helper against a private copy of the registry, never the shared fixture.
const fs = require("node:fs");
const p = require("node:path");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const api = p.resolve(__dirname, "../..");
const parent = p.join(api, "test-runs");
assert.equal(fs.realpathSync.native(api), api);
fs.mkdirSync(parent, { recursive: true });
assert.equal(fs.realpathSync.native(parent), parent);
const dir = fs.mkdtempSync(p.join(parent, "h2b1-"));
const id = fs.lstatSync(dir, { bigint: true });
const local = (...parts) => p.join(dir, ...parts);
const runs = local("test-runs");
const root = p.join(runs, "dbc07b-static-fixture");
const lock = p.join(runs, "dbc07b-fixture.lock");
const db = local("prisma/dbc07b-test-fixture.sqlite");
const helper = "scripts/lib/dbc07bFixture.cjs";
const owned = [];
function file(name, data) {
  fs.writeFileSync(name, data, { flag: "wx" });
  owned.push(name);
}
function child(lease, script, expected) {
  const result = spawnSync(process.execPath, ["-e",
    'const {withFixture,attachWorker}=require("./scripts/lib/dbc07bFixture.cjs");' + script],
    { cwd: dir, env: { SystemRoot: process.env.SystemRoot, PATH: process.env.PATH, ...lease },
      encoding: "utf8" });
  assert.equal(result.status, expected, result.stderr);
  if (expected) assert.match(result.stderr, /EEXIST|DB-C07B refused/);
  return result.status;
}
let passed = 0;
function ok(label) {
  assert.equal(fs.existsSync(lock), false);
  console.log("PASS", ++passed, label);
}
console.log("Private fixture:", dir);
try {
  for (const name of [helper, "prisma/environmentRegistry.cjs"]) {
    fs.mkdirSync(p.dirname(local(name)), { recursive: true });
    file(local(name), fs.readFileSync(p.join(api, name)));
  }
  fs.mkdirSync(runs);
  const { withFixture } = require(local(helper));
  const noChild = () => assert.fail("unexpected child");
  const denied = () => assert.throws(() => withFixture(noChild), /preserving unexpected artifact/);
  child({}, "attachWorker()", 1);
  ok("direct worker refused");
  fs.mkdirSync(root);
  const original = fs.lstatSync(root, { bigint: true });
  denied();
  assert.equal(fs.lstatSync(root, { bigint: true }).ino, original.ino);
  ok("empty existing directory preserved");
  const sentinel = p.join(root, "sentinel");
  file(sentinel, "existing");
  denied();
  assert.equal(fs.readFileSync(sentinel, "utf8"), "existing");
  fs.unlinkSync(owned.pop());
  fs.rmdirSync(root);
  ok("non-empty directory preserved");
  for (const suffix of ["", "-wal", "-shm", "-journal"]) {
    file(db + suffix, "sentinel");
    denied();
    assert.equal(fs.readFileSync(db + suffix, "utf8"), "sentinel");
    fs.unlinkSync(owned.pop());
    ok("existing database artifact preserved " + suffix);
  }
  file(lock, "abandoned");
  assert.throws(() => withFixture(noChild), /EEXIST/);
  assert.equal(fs.readFileSync(lock, "utf8"), "abandoned");
  fs.unlinkSync(owned.pop());
  ok("existing lock preserved");
  assert.equal(withFixture(lease => {
    child({}, "withFixture(()=>0)", 1);
    return child(lease, "const w=attachWorker();w.empty();w.reset()", 0);
  }), 0);
  assert.ok(!fs.existsSync(db) && !fs.existsSync(root));
  ok("concurrent child refused; owner created and removed its file");
  assert.equal(withFixture(lease => child(lease, "const w=attachWorker();w.empty();w.handoff()", 0)), 0);
  assert.ok(!fs.existsSync(db) && !fs.existsSync(root));
  ok("final owned database removed after worker exit");
  assert.throws(() => withFixture(lease => {
    child(lease, "const w=attachWorker();w.empty();w.handoff()", 0);
    fs.renameSync(db, local("original.sqlite"));
    file(db, "replacement");
    return 0;
  }), /ownership changed/);
  assert.equal(fs.readFileSync(db, "utf8"), "replacement");
  fs.unlinkSync(owned.pop());
  fs.unlinkSync(local("original.sqlite"));
  ok("replacement after handoff preserved");
  assert.equal(withFixture(() => 7), 7);
  ok("child exit 7 propagated");
  assert.throws(() => withFixture(() => { throw Error("interrupted child"); }), /interrupted child/);
  ok("child exception surfaced");
  assert.throws(() => withFixture(() => { file(sentinel, "unexpected"); return 0; }), /ENOTEMPTY|EEXIST/);
  assert.equal(fs.readFileSync(sentinel, "utf8"), "unexpected");
  fs.unlinkSync(owned.pop());
  fs.rmdirSync(root);
  ok("nonempty cleanup failed visibly and released owned lock");
  assert.throws(() => withFixture(lease => {
    file(db, "unexpected");
    child(lease, "attachWorker().reset()", 1);
    return 0;
  }), /preserving unexpected artifact/);
  assert.equal(fs.readFileSync(db, "utf8"), "unexpected");
  fs.unlinkSync(owned.pop());
  ok("unowned mid-run database preserved");
  assert.throws(() => withFixture(() => {
    fs.writeFileSync(lock, "replacement");
    return 0;
  }), /lock record changed/);
  assert.equal(fs.readFileSync(lock, "utf8"), "replacement");
  // Our own simulated lock and empty directories, deliberately left by the helper.
  fs.unlinkSync(lock);
  fs.unlinkSync(p.join(root, "last-db.json"));
  fs.rmdirSync(p.join(root, "uploads"));
  fs.rmdirSync(root);
  ok("changed lock retained and failure surfaced");
  assert.equal(withFixture(() => 0), 0);
  ok("fresh retry succeeds");
  assert.equal(fs.realpathSync.native(dir), dir);
  const now = fs.lstatSync(dir, { bigint: true });
  assert.ok(now.dev === id.dev && now.ino === id.ino && p.dirname(dir) === parent);
  for (const name of owned) fs.unlinkSync(name);
  for (const name of [runs, local("prisma"), local("scripts/lib"), local("scripts"), dir]) fs.rmdirSync(name);
  console.log(passed, "passed; private fixture removed");
} catch (error) {
  console.error("Failure: retained private fixture for inspection:", dir);
  throw error;
}

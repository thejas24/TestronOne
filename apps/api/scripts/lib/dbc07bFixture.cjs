"use strict";
// Only the DB-C07B test runner owns the lock and directories. The worker owns
// individual database files it created. Neither side recursively wipes a path.
const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { ENVIRONMENTS } = require("../../prisma/environmentRegistry.cjs");
const api = path.resolve(__dirname, "../..");
const runs = path.join(api, "test-runs");
const prisma = path.join(api, "prisma");
const root = path.join(runs, "dbc07b-static-fixture");
const uploads = path.join(root, "uploads");
const receipt = path.join(root, "last-db.json");
const lock = path.join(runs, "dbc07b-fixture.lock");
const db = path.join(prisma, "dbc07b-test-fixture.sqlite");
const sidecars = ["-wal", "-shm", "-journal"].map(s => db + s);

function requireSafe(ok, message) {
  if (!ok) throw new Error("DB-C07B refused: " + message);
}
function identity(file, dir = false) {
  const stat = fs.lstatSync(file, { bigint: true });
  requireSafe((dir ? stat.isDirectory() : stat.isFile() && stat.nlink === 1n)
    && fs.realpathSync.native(file) === file, "unexpected artifact " + file);
  return [stat.dev, stat.ino, stat.birthtimeNs].join(":");
}
function same(file, id, dir = false) {
  requireSafe(identity(file, dir) === id, "ownership changed " + file);
}
function absent(file) {
  requireSafe(!fs.lstatSync(file, { throwIfNoEntry: false }), "preserving unexpected artifact " + file);
}
function checkPaths() {
  const fixture = ENVIRONMENTS["DBC07B-TEST-FIXTURE"];
  requireSafe(fixture.databasePaths[0] === db && fixture.uploadPaths[0] === uploads, "fixture path mismatch");
  identity(api, true);
  identity(prisma, true);
  identity(runs, true);
}
function checkLock(owner) {
  checkPaths();
  same(lock, owner.lock);
  requireSafe(fs.readFileSync(lock, "utf8") === owner.record, "lock record changed");
}
function checkOwner(owner) {
  checkLock(owner);
  same(root, owner.root, true);
  same(uploads, owner.uploads, true);
  same(receipt, owner.receipt);
}

// Synchronous by design: do not release ownership while the child is running.
// Abrupt termination leaves a diagnostic lock. Never reclaim an existing lock.
function withFixture(run) {
  if (!fs.existsSync(runs)) {
    identity(api, true);
    fs.mkdirSync(runs);
  }
  checkPaths();
  const owner = { record: JSON.stringify({ pid: process.pid, run: randomUUID(), time: Date.now() }) };
  fs.writeFileSync(lock, owner.record, { flag: "wx" });
  owner.lock = identity(lock);
  const failures = [];
  let status;
  try {
    [root, db, ...sidecars].forEach(absent);
    fs.mkdirSync(root);
    owner.root = identity(root, true);
    fs.mkdirSync(uploads);
    owner.uploads = identity(uploads, true);
    fs.writeFileSync(receipt, "", { flag: "wx" });
    owner.receipt = identity(receipt);
    checkOwner(owner);
    status = run({ DBC07B_LEASE: JSON.stringify(owner), DATABASE_URL: "file:" + db.replaceAll("\\", "/"),
      UPLOAD_ROOT: uploads });
    requireSafe(Number.isInteger(status), "child did not exit normally");
    checkOwner(owner);
    const last = fs.readFileSync(receipt, "utf8");
    if (last) {
      // The last SQLite handle may only close when the Vitest worker exits.
      const record = JSON.parse(last);
      requireSafe(record.owner === owner.record, "wrong final database owner");
      sidecars.forEach(absent);
      same(db, record.id);
      fs.unlinkSync(db);
    }
    [db, ...sidecars].forEach(absent);
  } catch (error) {
    failures.push(error);
  } finally {
    try {
      checkLock(owner);
      if (owner.root) same(root, owner.root, true);
      if (owner.receipt) {
        same(receipt, owner.receipt);
        fs.unlinkSync(receipt);
      }
      if (owner.uploads) {
        same(uploads, owner.uploads, true);
        fs.rmdirSync(uploads);
      }
      if (owner.root) fs.rmdirSync(root);
    } catch (error) {
      failures.push(error);
    } finally {
      try {
        checkLock(owner);
        fs.unlinkSync(lock);
      } catch (error) {
        failures.push(error);
      }
    }
  }
  if (failures.length) throw new AggregateError(failures, "DB-C07B fixture failed (child " + status + "): " +
    failures.map(e => e.message).join("; "));
  return status;
}

function attachWorker() {
  requireSafe(process.env.DBC07B_LEASE, "use the dedicated fixture runner");
  const owner = JSON.parse(process.env.DBC07B_LEASE);
  const { pid } = JSON.parse(owner.record);
  const check = () => {
    checkOwner(owner);
    process.kill(pid, 0); // existence check only
  };
  check();
  requireSafe(process.env.DATABASE_URL === "file:" + db.replaceAll("\\", "/") &&
    process.env.UPLOAD_ROOT === uploads, "worker targets differ from fixture");
  let owned;
  function create(publish) {
    check();
    [db, ...sidecars].forEach(absent);
    const result = publish();
    owned = identity(db);
    return result;
  }
  function reset() {
    check();
    sidecars.forEach(absent);
    if (owned) {
      same(db, owned);
      fs.unlinkSync(db);
      owned = undefined;
    } else {
      absent(db);
    }
  }
  function handoff() {
    check();
    if (!owned) return;
    same(db, owned);
    requireSafe(fs.statSync(receipt).size === 0, "duplicate handoff");
    fs.appendFileSync(receipt, JSON.stringify({ owner: owner.record, id: owned }));
  }
  return { reset, create, handoff, empty: () => create(() => fs.writeFileSync(db, "", { flag: "wx" })) };
}
module.exports = { withFixture, attachWorker };

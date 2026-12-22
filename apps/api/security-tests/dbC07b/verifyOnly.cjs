// Run directly with node. Do not use the shared fixed-fixture runner for this test.
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { createHash } = require("node:crypto");

const api = path.resolve(__dirname, "../..");
const parent = path.join(api, "test-runs");
const bash = process.platform === "win32" ? "C:/Program Files/Git/bin/bash.exe" : "bash";
const canonical = (p) => fs.realpathSync.native(p);
assert.equal(canonical(parent), parent);
const root = fs.mkdtempSync(path.join(parent, "h2a-"));
const identity = fs.lstatSync(root, { bigint: true });
const local = (...parts) => path.join(root, ...parts);
const registry = local("prisma/environmentRegistry.cjs");
const target = local("prisma/dbc07b-test-fixture.sqlite");
const hash = () => createHash("sha256").update(fs.readFileSync(target)).digest("hex");
const env = { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, TEMP: root,
  TMP: root, TMPDIR: root.replaceAll("\\", "/"), HOME: root, TSX_DISABLE_CACHE: "1" };
let passed = 0;
function check(label, expected, pattern, file = target, mode = "--verify-only") {
  const before = hash();
  const args = ["prisma/sql/create_database.sh", ...[mode].filter(Boolean), file.replaceAll("\\", "/")];
  const result = spawnSync(bash, args, { cwd: root, env, encoding: "utf8" });
  if (result.error) throw result.error;
  console.log(label, "exit", result.status, result.stdout.trim(), result.stderr.trim());
  assert.equal(hash(), before);
  assert.equal(result.status, expected);
  assert.match(result.stdout + result.stderr, pattern);
  if (expected) assert.doesNotMatch(result.stdout, /ACCEPTED/);
  passed++;
}

try {
  for (const dir of ["prisma/sql", "src/lib", "node_modules/.bin", "test-runs/dbc07b-static-fixture/uploads"]) {
    fs.mkdirSync(local(dir), { recursive: true });
  }
  for (const file of ["prisma/sql/create_database.sh", "prisma/sql/initial_create.sql",
    "prisma/sql/schemaFingerprint.ts", "src/lib/schemaFingerprint.ts", "src/lib/databasePathGuard.ts",
    "src/lib/environmentRegistryAccess.ts", "src/lib/staticEnvironmentAuthorization.ts"]) {
    fs.copyFileSync(path.join(api, file), local(file), fs.constants.COPYFILE_EXCL);
  }
  fs.writeFileSync(local("package.json"), '{"type":"module"}');
  const cli = require.resolve("tsx/cli").replaceAll("\\", "/");
  fs.writeFileSync(local("node_modules/.bin/tsx"), '#!/bin/bash\nexec node "' + cli + '" "$@"\n', { mode: 0o755 });
  const source = fs.readFileSync(path.join(api, "prisma/environmentRegistry.cjs"), "utf8");
  // Configure only the disposable ID in this private copy, before the registry CLI runs.
  function policy(flags) {
    const marker = "if (require.main === module) {";
    assert.ok(source.includes(marker));
    const code = 'const fixture = ENVIRONMENTS["DBC07B-TEST-FIXTURE"];\n' + flags + "\n";
    fs.writeFileSync(registry, source.replace(marker, code + marker));
  }
  const { DatabaseSync } = require("node:sqlite");
  const db = new DatabaseSync(target);
  try { db.exec(fs.readFileSync(local("prisma/sql/initial_create.sql"), "utf8")); }
  finally { db.close(); }

  const closed = "fixture.diskSchemaCreateAuthorized = false;";
  const read = closed + "fixture.operations.readOnly = true;";
  const denied = /read-only verification is not authorized/;
  policy(read);
  check("read only", 0, /schema identity: verified[^]*ACCEPTED \(verify-only\)/);
  policy(closed);
  check("closed", 1, denied);
  policy("fixture.diskSchemaCreateAuthorized = true; fixture.operations.schemaCreate = true;");
  check("create only", 1, denied);
  policy(closed + "delete fixture.operations.readOnly;");
  check("missing grant", 1, denied);
  policy(closed + 'fixture.operations.readOnly = "true";');
  check("invalid grant", 1, denied);
  policy(read);
  const other = local("prisma/unregistered.sqlite");
  fs.copyFileSync(target, other, fs.constants.COPYFILE_EXCL);
  check("unregistered", 1, denied, other);
  const link = local("alias.sqlite");
  fs.linkSync(target, link);
  check("hard link", 1, /hard.link/i);
  fs.unlinkSync(link);
  fs.writeFileSync(registry, 'console.log("invalid");');
  check("invalid reply", 1, /invalid verification authorization response/);
  fs.writeFileSync(registry, 'console.log("AUTHORIZED_READ_ONLY");process.exitCode=1;');
  check("failed registry", 1, denied);
  policy(read);
  const drift = new DatabaseSync(target);
  try { drift.exec("CREATE TABLE ExtraFixtureTable (id INTEGER)"); }
  finally { drift.close(); }
  check("schema drift", 1, /schema-identity mismatch/);
  console.log(passed, "passed");
} finally {
  const stat = fs.lstatSync(root, { bigint: true });
  assert.ok(path.dirname(root) === parent && canonical(root) === root && stat.isDirectory()
    && stat.dev === identity.dev && stat.ino === identity.ino);
  fs.rmSync(root, { recursive: true });
}


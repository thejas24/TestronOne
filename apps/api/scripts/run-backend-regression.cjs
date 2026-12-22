#!/usr/bin/env node
// DB-C04.7 — one documented command that runs every current backend suite through its own
// safe lifecycle (whether that is still each suite's own dedicated recreate script, or the new
// DB-C04 run-owned manager's own suite) and accurately propagates failure. Never reports
// overall success if an underlying suite failed, and never silently continues past a failure —
// each command is run with `stdio: "inherit"` so its own real output is visible, and this
// script's own exit code is nonzero the moment any one of them is.
//
// Each child process gets its own clean environment (never inheriting this process's
// DATABASE_URL/UPLOAD_ROOT, which do not exist in an ordinary `npm run` invocation anyway, but
// explicitly stripped here so a future caller that DOES have one set — e.g. a shell with a real
// dev DATABASE_URL exported — cannot accidentally leak it into a test child process).
"use strict";

const { spawnSync } = require("node:child_process");

const SUITES = [
  { name: "security", command: "npm", args: ["run", "test:security"] },
  { name: "db-b", command: "npm", args: ["run", "test:dbb"] },
  { name: "db-c00", command: "npm", args: ["run", "test:dbc00"] },
  { name: "db-c01", command: "npm", args: ["run", "test:dbc01"] },
  { name: "db-c02 (path-guard, default vitest config)", command: "npm", args: ["run", "test"] },
  { name: "db-c03", command: "npm", args: ["run", "test:dbc03"] },
  { name: "db-c04", command: "npm", args: ["run", "test:dbc04"] },
  { name: "db-c05", command: "npm", args: ["run", "test:dbc05"] },
  { name: "db-c06", command: "npm", args: ["run", "test:dbc06"] },
  { name: "db-c07b", command: "npm", args: ["run", "test:dbc07b"] },
];

const cleanEnv = { ...process.env };
delete cleanEnv.DATABASE_URL;
delete cleanEnv.UPLOAD_ROOT;
delete cleanEnv.STARTUP_ENVIRONMENT_ID;

const results = [];
for (const suite of SUITES) {
  console.log(`\n=== Running ${suite.name} ===`);
  // Fixed, hardcoded argv (never user input) — joined into one command string only to satisfy
  // `shell: true` on Windows (needed to resolve `npm` there), not because anything here is
  // dynamic or untrusted.
  const result =
    process.platform === "win32"
      ? spawnSync([suite.command, ...suite.args].join(" "), { stdio: "inherit", env: cleanEnv, shell: true })
      : spawnSync(suite.command, suite.args, { stdio: "inherit", env: cleanEnv });
  results.push({ name: suite.name, status: result.status, signal: result.signal });
}

console.log("\n=== Backend regression summary ===");
let anyFailed = false;
for (const r of results) {
  const ok = r.status === 0 && !r.signal;
  if (!ok) anyFailed = true;
  console.log(`${ok ? "PASS" : "FAIL"}  ${r.name}  (exit ${r.status}${r.signal ? `, signal ${r.signal}` : ""})`);
}

if (anyFailed) {
  console.error("\nOne or more backend suites failed. Overall result: FAIL.");
  process.exit(1);
}
console.log("\nAll backend suites passed. Overall result: PASS.");

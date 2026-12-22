#!/usr/bin/env node
// A minimal stand-in exercising the EXACT same aggregation shape as
// scripts/run-backend-regression.cjs's own loop (spawnSync each command, collect status, FAIL
// overall if any status !== 0, exit nonzero) — against two trivial, fast, genuinely real child
// processes instead of the real ~2-minute backend suites, so the propagation logic itself is
// verified quickly and directly, not inferred from "all suites happened to pass".
"use strict";
const { spawnSync } = require("node:child_process");

const allPass = process.argv.includes("--all-pass");

const COMMANDS = [
  { name: "passing-command", code: 0 },
  { name: "failing-command", code: allPass ? 0 : 1 },
];

const results = COMMANDS.map(({ name, code }) => {
  const result = spawnSync(process.execPath, ["-e", `process.exit(${code})`], { stdio: "inherit" });
  return { name, status: result.status };
});

let anyFailed = false;
for (const r of results) {
  const ok = r.status === 0;
  if (!ok) anyFailed = true;
  console.log(`${ok ? "PASS" : "FAIL"}  ${r.name}  (exit ${r.status})`);
}

process.exit(anyFailed ? 1 : 0);

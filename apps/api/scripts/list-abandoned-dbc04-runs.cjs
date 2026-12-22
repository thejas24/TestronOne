#!/usr/bin/env node
// DB-C04.6/.7 — read-only inventory of abandoned run-owned test directories (a run killed by
// SIGKILL, a crashed process, etc. before its own cleanup ran). NEVER deletes anything — same
// "preserve the resource and report the abandoned run for controlled inspection" pattern as
// list-abandoned-dbc02-staging-dirs.cjs.
"use strict";

const { readdirSync } = require("node:fs");
const { TEST_RUNS_DIR } = require("../prisma/environmentRegistry.cjs");
const { listAbandonedRuns } = require("./lib/runOwnedEnvironment.cjs");

let suiteDirs;
try {
  suiteDirs = readdirSync(TEST_RUNS_DIR);
} catch {
  console.log(`No run-owned test directories exist yet under ${TEST_RUNS_DIR}.`);
  process.exit(0);
}

let total = 0;
for (const suite of suiteDirs) {
  const abandoned = listAbandonedRuns(suite);
  for (const entry of abandoned) {
    total += 1;
    console.log(`${suite}\t${entry.runDir}\t${entry.reason}`);
  }
}

if (total === 0) {
  console.log(`No abandoned run directories found under ${TEST_RUNS_DIR}.`);
} else {
  console.log(`\n${total} abandoned run director${total === 1 ? "y" : "ies"} found. Nothing was deleted — inspect and remove manually if confirmed safe.`);
}

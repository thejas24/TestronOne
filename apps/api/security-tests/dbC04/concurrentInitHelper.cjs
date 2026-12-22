#!/usr/bin/env node
// DB-C04.6 concurrency verification helper — run as its own separate OS process (via
// `node:child_process.fork`, not merely awaited sequentially in-process) so the two/three
// "concurrent" cases in dbC04Lifecycle.test.ts demonstrate genuine concurrent execution, not
// just two sequential async calls that happen not to overlap. Creates one run-owned
// environment for the given suite, initializes its database, and prints the run directory on
// the last line of stdout for the parent test to parse and later clean up.
"use strict";

const { createRunOwnedEnvironment, initializeRunDatabase } = require("../../scripts/lib/runOwnedEnvironment.cjs");

const suite = process.argv[2];
if (!suite) {
  console.error("concurrentInitHelper: a suite name argument is required.");
  process.exit(1);
}

try {
  const env = createRunOwnedEnvironment({ suite });
  initializeRunDatabase(env);
  console.log(env.runDir);
  process.exit(0);
} catch (error) {
  console.error(error instanceof Error ? error.stack : String(error));
  process.exit(1);
}

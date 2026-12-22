#!/usr/bin/env node
// DB-C04 suite integration — the one orchestrator every database-backed suite now runs
// through, replacing that suite's own `recreate-db-*-test-database.cjs && vitest run ...` npm
// script. Creates one exclusively-owned run, initializes its database through the authoritative
// SQL workflow, spawns the suite's own Vitest config with DATABASE_URL/UPLOAD_ROOT overridden to
// this run's own paths (never the old fixed ones), waits for it, and ALWAYS cleans up the run
// afterward — success or failure — then exits with the suite's own exit code so failures
// propagate accurately.
"use strict";

const { spawnSync } = require("node:child_process");
const { resolve } = require("node:path");
const {
  createRunOwnedEnvironment,
  initializeRunDatabase,
  cleanupRunOwnedEnvironment,
} = require("./runOwnedEnvironment.cjs");

/**
 * @param {{ suite: string, vitestConfig: string, extraEnv?: Record<string,string>, databaseUrlQuery?: string }} options
 */
function runSuiteWithOwnedEnvironment(options) {
  const { suite, vitestConfig, extraEnv = {}, databaseUrlQuery = "" } = options;
  const env = createRunOwnedEnvironment({ suite });
  console.log(`Run-owned environment for suite "${suite}": ${env.runDir}`);

  let exitCode = 1;
  try {
    initializeRunDatabase(env);

    const childEnv = {
      ...process.env,
      ...extraEnv,
      DATABASE_URL: `file:${env.databasePath}${databaseUrlQuery}`,
      UPLOAD_ROOT: env.uploadDir,
      NODE_ENV: "test",
      // DB-C04 final two-issue closure, issue 2 — handed ONLY to this exact spawned child's own
      // process environment, never written to disk. This is what lets `assertRunScopedStartupAuthorization()`
      // (and `assertRunOwnedDatabaseConfigured()` generally) distinguish "the process this
      // trusted orchestrator actually started for this run" from any other live process that
      // merely learns this run's DATABASE_URL/UPLOAD_ROOT (e.g. by reading TEST_RUNS_DIR) and
      // presents them itself.
      RUN_CAPABILITY_TOKEN: env.capabilityToken,
    };

    const vitestCli = resolve(__dirname, "..", "..", "..", "..", "node_modules", "vitest", "vitest.mjs");
    const result = spawnSync(process.execPath, [vitestCli, "run", "--config", vitestConfig], {
      stdio: "inherit",
      env: childEnv,
      cwd: resolve(__dirname, "..", ".."),
    });
    exitCode = result.status ?? 1;
  } finally {
    const cleanup = cleanupRunOwnedEnvironment(env);
    if (!cleanup.cleaned) {
      console.error(`WARNING: could not clean up run "${env.runDir}": ${cleanup.reason}. Preserved for inspection, not deleted.`);
    } else {
      console.log(`Run-owned environment for suite "${suite}" cleaned up.`);
    }
  }
  process.exit(exitCode);
}

module.exports = { runSuiteWithOwnedEnvironment };

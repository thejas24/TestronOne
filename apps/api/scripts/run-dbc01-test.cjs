#!/usr/bin/env node
// DB-C04 suite integration — DB-C01's own runner, rewritten onto the common run-owned lifecycle.
// Besides its main database (now run-owned, not the fixed crm.security.db-c01.test.sqlite), this
// suite also needs TWO further, genuinely uniquely-owned disposable databases purely for the
// schema-equivalence check (§5) — these are never opened through the app's Prisma singleton at
// all. Per the owner's explicit correction: "every mutable verification database must belong to
// the authorized run" — so these two now live inside this run's own `tmpDir`
// (`TEST_RUNS_DIR/dbc01/<runId>/tmp/`), created via the authoritative `create_database.sh` at a
// temporary direct-child-of-PRISMA_DIR name and relocated in, exactly like the main database's
// own initialization — never directly inside `prisma/`.
"use strict";
const { existsSync, mkdirSync, renameSync, rmSync } = require("node:fs");
const { resolve } = require("node:path");
const { execFileSync, spawnSync } = require("node:child_process");
const { randomUUID } = require("node:crypto");
const {
  createRunOwnedEnvironment,
  initializeRunDatabase,
  cleanupRunOwnedEnvironment,
} = require("./lib/runOwnedEnvironment.cjs");

const prismaDir = resolve(__dirname, "..", "prisma");
const bash = process.platform === "win32" ? "bash" : "/bin/bash";
const createScript = resolve(prismaDir, "sql", "create_database.sh").replace(/\\/g, "/");

/** Creates one schema-verify auxiliary database inside this run's own tmp directory. */
function createDisposableInRun(env, label) {
  const tempTarget = resolve(prismaDir, `dbc01-schema-verify-tmp.${env.runId}.${label}.${randomUUID()}.sqlite`);
  const finalTarget = resolve(env.tmpDir, `schema-verify.${label}.sqlite`);
  execFileSync(bash, [createScript, tempTarget.replace(/\\/g, "/")], { stdio: "inherit" });
  try {
    renameSync(tempTarget, finalTarget);
    for (const suffix of ["-wal", "-shm", "-journal"]) {
      if (existsSync(tempTarget + suffix)) {
        renameSync(tempTarget + suffix, finalTarget + suffix);
      }
    }
  } finally {
    for (const suffix of ["", "-wal", "-shm", "-journal"]) {
      if (existsSync(tempTarget + suffix)) {
        rmSync(tempTarget + suffix);
      }
    }
  }
  return finalTarget;
}

const env = createRunOwnedEnvironment({ suite: "dbc01" });
console.log(`Run-owned environment for suite "dbc01": ${env.runDir}`);

let exitCode = 1;
try {
  initializeRunDatabase(env);
  mkdirSync(env.tmpDir, { recursive: true });
  const schemaVerifyA = createDisposableInRun(env, "a");
  const schemaVerifyB = createDisposableInRun(env, "b");

  const vitestCli = resolve(__dirname, "..", "..", "..", "node_modules", "vitest", "vitest.mjs");
  const result = spawnSync(
    process.execPath,
    [vitestCli, "run", "--config", "vitest.dbc01.config.ts"],
    {
      stdio: "inherit",
      cwd: resolve(__dirname, ".."),
      env: {
        ...process.env,
        DATABASE_URL: `file:${env.databasePath}`,
        UPLOAD_ROOT: env.uploadDir,
        // DB-C04 final two-issue closure, issue 2 — this suite has its own dedicated runner,
        // not runSuiteWithOwnedEnvironment.cjs, so it must hand the run's capability token to
        // its own spawned child itself.
        RUN_CAPABILITY_TOKEN: env.capabilityToken,
        NODE_ENV: "test",
        SESSION_SECRET: "db-c01-test-only-session-secret",
        WEB_ORIGIN: "http://127.0.0.1:5173",
        ENQUIRY_SECRET: "db-c01-test-only-enquiry-secret",
        REMINDERS_EMAIL_ENABLED: "false",
        QUOTATION_RELEASE_EMAIL_ENABLED: "false",
        ENQUIRY_NOTIFY_EMAIL_ENABLED: "false",
        QUOTATION_PDF_WARM_ON_BOOT: "false",
        RUN_BOOT_MIGRATORS: "false",
        DBC01_SCHEMA_VERIFY_A: schemaVerifyA,
        DBC01_SCHEMA_VERIFY_B: schemaVerifyB,
      },
    },
  );
  exitCode = result.status ?? 1;
} finally {
  const cleanup = cleanupRunOwnedEnvironment(env);
  if (!cleanup.cleaned) {
    console.error(`WARNING: could not clean up run "${env.runDir}": ${cleanup.reason}. Preserved for inspection, not deleted.`);
  } else {
    console.log(`Run-owned environment for suite "dbc01" cleaned up.`);
  }
}

process.exit(exitCode);

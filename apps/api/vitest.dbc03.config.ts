import { defineConfig } from "vitest/config";

// DB-C04 final architecture resolution §5 — DB-C03 now runs through the common run-owned
// lifecycle (scripts/run-suite.cjs dbc03startup / runSuiteWithOwnedEnvironment.cjs), which sets
// DATABASE_URL/UPLOAD_ROOT/STARTUP_ENVIRONMENT_ID to this run's own paths before this config
// ever loads (see security-tests/setup/dbGuardDbC03.ts for the pre-connect ownership check a
// direct invocation would fail). DATABASE_URL/UPLOAD_ROOT/STARTUP_ENVIRONMENT_ID are
// deliberately NOT set here: a direct `vitest run --config vitest.dbc03.config.ts` inherits no
// valid run and fails pre-connect, exactly like every other migrated suite.
export default defineConfig({
  test: {
    environment: "node",
    include: ["security-tests/dbC03/*.test.ts"],
    setupFiles: ["security-tests/setup/globalSetupDbC03.ts"],
    pool: "forks",
    singleFork: true,
    // DB-C04 final two-issue closure — root-cause fix for a genuine, previously-unnoticed
    // cross-file test-isolation defect, found by diffing the actual vs. expected schema
    // manifest at the exact moment of a real failure (not assumed): `singleFork: true` only
    // means this suite's two test files run inside the same OS process, never that Vitest runs
    // their tests one file at a time. Vitest 4's own default is `fileParallelism: true` — file
    // execution is scheduled as concurrent async work on one event loop, which let
    // dbC03StartupGate.test.ts's own schema-drift negative test (`CREATE TABLE
    // DbC03DriftSentinel ...`, deliberately corrupting the suite's single shared run-owned
    // database to prove the fingerprint check detects it) interleave with
    // dbC03ProcessStartup.test.ts's real spawned-process positive case while that spawned child
    // was mid-startup reading the very same physical database file — a genuine race, not
    // environmental flakiness. Both test files in this suite share exactly one physical
    // database for the whole run (by this suite's own design), so they must never be scheduled
    // concurrently; `fileParallelism: false` makes that explicit instead of relying on an
    // implicit, version-dependent default.
    fileParallelism: false,
  },
});

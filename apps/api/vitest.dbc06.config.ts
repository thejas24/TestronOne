import { defineConfig } from "vitest/config";

// DB-C06 — administrator-provisioning tests, on its own run-owned database (DB-C04's
// lifecycle — see scripts/run-suite.cjs/runSuiteWithOwnedEnvironment.cjs, which sets
// DATABASE_URL/UPLOAD_ROOT/RUN_CAPABILITY_TOKEN before this config loads;
// security-tests/setup/dbGuardDbC06.ts fails closed on direct invocation). Never a preserved
// database, never dev.local.sqlite, never A-LEGACY-ACTIVE.
export default defineConfig({
  esbuild: {
    jsx: "automatic",
  },
  test: {
    environment: "node",
    include: ["security-tests/dbC06/*.test.ts"],
    setupFiles: ["security-tests/setup/globalSetupDbC06.ts"],
    pool: "forks",
    singleFork: true,
    // DB-C04 root-cause lesson applied from the outset (see vitest.dbc03.config.ts's own
    // comment): several of these tests mutate process.env.DATABASE_URL/RUN_CAPABILITY_TOKEN
    // for one assertion at a time, which must never interleave with another file's test.
    fileParallelism: false,
  },
});

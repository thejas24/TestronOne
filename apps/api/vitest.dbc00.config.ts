import { defineConfig } from "vitest/config";

// DB-C00 — the NumberingAllocation<->NumberingConfiguration composite-ownership correction and
// the entityConfiguration/numberingEngine transaction-boundary corrections, on its own run-owned
// database (DB-C04 — see scripts/run-suite.cjs/runSuiteWithOwnedEnvironment.cjs, which sets
// DATABASE_URL/UPLOAD_ROOT before this config loads; security-tests/setup/dbGuardDbC00.ts fails
// closed on direct invocation). Never db-b's own database and never a preserved one.
export default defineConfig({
  esbuild: {
    jsx: "automatic",
  },
  test: {
    environment: "node",
    // DB-C00 item 3: an explicit file list, not a discovery glob — see
    // vitest.security.config.ts's own comment for why.
    include: ["security-tests/dbC00/dbC00.test.ts"],
    setupFiles: ["security-tests/setup/globalSetupDbC00.ts"],
    pool: "forks",
    singleFork: true,
  },
});

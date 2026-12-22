import { defineConfig } from "vitest/config";

// DB-C01: the NumberingAllocation append-only triggers and numbering integer-range corrections,
// on its own run-owned database (DB-C04 — see
// scripts/run-suite.cjs/runSuiteWithOwnedEnvironment.cjs via scripts/run-dbc01-test.cjs, which
// also supplies DBC01_SCHEMA_VERIFY_A/B, two further disposable databases used only for the §5
// schema-equivalence check, created inside this run's own tmp directory, never opened by the
// app's own Prisma singleton). security-tests/setup/dbGuardDbC01.ts fails closed on direct
// invocation. DBC01_SCHEMA_VERIFY_A/B pass through from the orchestrator's own environment.
export default defineConfig({
  esbuild: {
    jsx: "automatic",
  },
  test: {
    environment: "node",
    include: ["security-tests/dbC01/dbC01.test.ts"],
    setupFiles: ["security-tests/setup/globalSetupDbC01.ts"],
    pool: "forks",
    singleFork: true,
  },
});

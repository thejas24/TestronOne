import { defineConfig } from "vitest/config";

// DB-C04 suite integration: the security suite's own fresh, disposable, run-owned database —
// never crm.security.v3.test.sqlite, permanently excluded from writable testing (see
// docs/06-planning/P0_RISK_REGISTER.md's P0-R06 entry). `DATABASE_URL`/`UPLOAD_ROOT` are
// supplied by `scripts/run-suite.cjs security` (via the common
// runSuiteWithOwnedEnvironment.cjs), which creates this run's own database before this config
// is ever loaded and cleans it up afterward — this config never computes or owns that path
// itself. security-tests/setup/dbGuardSecurityFresh.ts fails closed on direct invocation.
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error(
    "vitest.security.fresh.config.ts requires DATABASE_URL to already be set by " +
      "`npm run test:security` (scripts/run-suite.cjs security) — it never computes or defaults this itself.",
  );
}

export default defineConfig({
  esbuild: {
    jsx: "automatic",
  },
  test: {
    environment: "node",
    // DB-C00 item 3 (focused closure): an explicit file list, not a discovery glob — retained
    // for this suite too, matching vitest.security.config.ts/vitest.dbb.config.ts/
    // vitest.dbc00.config.ts.
    include: ["security-tests/entityIsolation.test.ts"],
    setupFiles: ["security-tests/setup/globalSetupSecurityFresh.ts"],
    pool: "forks",
    singleFork: true,
  },
});

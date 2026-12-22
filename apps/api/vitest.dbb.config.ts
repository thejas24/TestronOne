import { defineConfig } from "vitest/config";

// CRM-P0-DB (DB-B) — isolated run for the entity-configuration/numbering-engine/master-data
// foundation. Deliberately a separate Vitest project from both vitest.config.ts and
// vitest.security.config.ts: its own run-owned database (DB-C04 — see
// scripts/run-suite.cjs/runSuiteWithOwnedEnvironment.cjs, which sets DATABASE_URL/UPLOAD_ROOT
// to this run's own paths before this config ever loads; see security-tests/setup/dbGuardDbB.ts
// for the pre-connect ownership check direct invocation would fail), and — unlike
// vitest.security.config.ts — genuinely independent Prisma connections (no connection_limit=1,
// no singleFork/isolate:false) for the numbering-engine concurrency tests, which specifically
// require that. DATABASE_URL/UPLOAD_ROOT are deliberately NOT set here: they come from the
// orchestrator's own environment, never a fixed fallback — a direct `vitest run --config
// vitest.dbb.config.ts` inherits no valid run and fails in dbGuardDbB.ts's pre-connect check.
export default defineConfig({
  esbuild: {
    jsx: "automatic",
  },
  test: {
    environment: "node",
    // DB-C00 item 3: an explicit file list, not a discovery glob — see
    // vitest.security.config.ts's own comment for why. This directory holds exactly one file
    // today; a new file added here must be added to this list by a deliberate edit.
    include: ["security-tests/dbB/dbB.test.ts"],
    setupFiles: ["security-tests/setup/globalSetupDbB.ts"],
    pool: "forks",
    singleFork: true,
  },
});

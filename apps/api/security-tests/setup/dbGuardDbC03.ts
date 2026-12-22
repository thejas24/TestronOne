import { PrismaClient } from "@prisma/client";
import { assertOpenedDatabaseIdentity, assertRunOwnedDatabaseConfigured } from "../../src/lib/testRunEnvironment.js";

/**
 * DB-C04 final architecture resolution §5 — DB-C03 no longer targets a fixed
 * `crm.dbc03.startup-gate.test.sqlite`. `assertRunOwnedDatabaseConfigured("dbc03startup")`
 * reconstructs the expected identity from this run's own `OWNER.json` marker (written by
 * `scripts/lib/runOwnedEnvironment.cjs`, via `scripts/run-suite.cjs dbc03startup`) rather than a
 * hardcoded path — so running this suite directly (`vitest run --config vitest.dbc03.config.ts`,
 * skipping the orchestrator) fails here, pre-connect, instead of silently falling back to the
 * old fixed database or an unvalidated path.
 *
 * Deliberately does NOT reuse the shared app `prisma` singleton other migrated suites' own
 * guards use (dbGuardDbB.ts etc.): this suite's own tests perform raw filesystem surgery on the
 * underlying database file mid-run (corrupting it, renaming it away, deleting it) to exercise
 * `runStartupDatabaseGate()`'s negative cases — a connection the shared singleton kept open for
 * the whole suite would hold a lingering OS-level file lock across those operations. This check
 * therefore opens its own connection and explicitly disconnects before returning, exactly like
 * the original fixed-path guard did.
 */
export async function assertDbC03TestDatabase(): Promise<void> {
  const { databasePath } = assertRunOwnedDatabaseConfigured("dbc03startup");
  const prisma = new PrismaClient({ datasourceUrl: `file:${databasePath.replace(/\\/g, "/")}` });
  try {
    await assertOpenedDatabaseIdentity((sql) => prisma.$queryRawUnsafe<Array<Record<string, unknown>>>(sql), databasePath);
  } finally {
    await prisma.$disconnect();
  }
}

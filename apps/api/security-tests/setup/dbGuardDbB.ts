import { resolve } from "node:path";
import { prisma } from "../../src/lib/prisma.js";
import { assertOpenedDatabaseIdentity, assertRunOwnedDatabaseConfigured } from "../../src/lib/testRunEnvironment.js";

/**
 * DB-C04 suite integration — DB-B no longer targets a fixed `crm.security.db-b.test.sqlite`.
 * `assertRunOwnedDatabaseConfigured("dbb")` reconstructs the expected identity from this run's
 * own `OWNER.json` marker (written by `scripts/lib/runOwnedEnvironment.cjs`,
 * via `scripts/run-suite.cjs dbb`) rather than a hardcoded path — so running this suite directly
 * (`vitest run --config vitest.dbb.config.ts`, skipping the orchestrator) fails here, pre-
 * connect, instead of silently falling back to the old fixed database or an unvalidated path.
 */
export async function assertDbBTestDatabase(): Promise<void> {
  const { databasePath } = assertRunOwnedDatabaseConfigured("dbb");
  await assertOpenedDatabaseIdentity(
    (sql) => prisma.$queryRawUnsafe<Array<Record<string, unknown>>>(sql),
    resolve(databasePath),
  );
}

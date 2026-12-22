import { resolve } from "node:path";
import { prisma } from "../../src/lib/prisma.js";
import { assertOpenedDatabaseIdentity, assertRunOwnedDatabaseConfigured } from "../../src/lib/testRunEnvironment.js";

/**
 * DB-C04 suite integration — DB-C01 no longer targets a fixed `crm.security.db-c01.test.sqlite`.
 * See `dbGuardDbB.ts` for the pattern this mirrors. The two schema-equivalence auxiliary
 * databases (DBC01_SCHEMA_VERIFY_A/B) are never opened through this guard or through the app's
 * Prisma singleton at all — they are checked directly by `security-tests/dbC01/dbC01.test.ts`
 * itself, unchanged.
 */
export async function assertDbC01TestDatabase(): Promise<void> {
  const { databasePath } = assertRunOwnedDatabaseConfigured("dbc01");
  await assertOpenedDatabaseIdentity(
    (sql) => prisma.$queryRawUnsafe<Array<Record<string, unknown>>>(sql),
    resolve(databasePath),
  );
}

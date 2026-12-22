import { resolve } from "node:path";
import { prisma } from "../../src/lib/prisma.js";
import { assertOpenedDatabaseIdentity, assertRunOwnedDatabaseConfigured } from "../../src/lib/testRunEnvironment.js";

/**
 * DB-C04 suite integration — DB-C00 no longer targets a fixed `crm.security.db-c00.test.sqlite`.
 * See `dbGuardDbB.ts` for the pattern this mirrors.
 */
export async function assertDbC00TestDatabase(): Promise<void> {
  const { databasePath } = assertRunOwnedDatabaseConfigured("dbc00");
  await assertOpenedDatabaseIdentity(
    (sql) => prisma.$queryRawUnsafe<Array<Record<string, unknown>>>(sql),
    resolve(databasePath),
  );
}

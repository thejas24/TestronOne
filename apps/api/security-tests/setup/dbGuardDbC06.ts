import { resolve } from "node:path";
import { prisma } from "../../src/lib/prisma.js";
import { assertOpenedDatabaseIdentity, assertRunOwnedDatabaseConfigured } from "../../src/lib/testRunEnvironment.js";

/**
 * DB-C06 — mirrors `dbGuardDbC00.ts`'s pattern exactly: fails closed, pre-connect, on any
 * invocation that did not go through `scripts/run-suite.cjs dbc06` (which sets
 * DATABASE_URL/UPLOAD_ROOT/RUN_CAPABILITY_TOKEN to this run's own paths before this guard, or
 * any other module importing the `prisma` singleton, ever loads).
 */
export async function assertDbC06TestDatabase(): Promise<void> {
  const { databasePath } = assertRunOwnedDatabaseConfigured("dbc06");
  await assertOpenedDatabaseIdentity(
    (sql) => prisma.$queryRawUnsafe<Array<Record<string, unknown>>>(sql),
    resolve(databasePath),
  );
}

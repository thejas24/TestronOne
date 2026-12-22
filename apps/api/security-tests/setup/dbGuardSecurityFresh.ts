import { resolve } from "node:path";
import { prisma } from "../../src/lib/prisma.js";
import { assertOpenedDatabaseIdentity, assertRunOwnedDatabaseConfigured } from "../../src/lib/testRunEnvironment.js";

/**
 * DB-C04 suite integration — the security suite's fresh, disposable, uniquely-named database
 * now lives under the common run-owned lifecycle (`TEST_RUNS_DIR/security/<runId>/security.sqlite`,
 * see `scripts/run-suite.cjs security`), replacing this guard's own duplicate naming-pattern and
 * denylist logic with the one shared `assertRunOwnedDatabaseConfigured("security")` check every
 * other integrated suite now uses. `DATABASE_URL` keeps its `?connection_limit=1` query
 * parameter (stripped internally by the shared check), preserved unchanged for this suite's
 * single-fork/isolate:false concurrency requirements.
 */
export async function assertFreshSecurityTestDatabase(): Promise<void> {
  const { databasePath } = assertRunOwnedDatabaseConfigured("security");
  await assertOpenedDatabaseIdentity(
    (sql) => prisma.$queryRawUnsafe<Array<Record<string, unknown>>>(sql),
    resolve(databasePath),
  );
}

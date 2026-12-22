import type { PrismaClient } from "@prisma/client";
import { assertOpenedDatabaseIdentity, validateDatabaseUrl } from "./databasePathGuard.js";
import { ENVIRONMENTS } from "./environmentRegistryAccess.js";

/**
 * DB-C03 preflight (section 3.2): a post-connect PRAGMA identity check alone is an additional
 * validation, not a substitute for pre-connect authorization — it only runs once SQLite has
 * already opened the file (which happens on the first query, not at `new PrismaClient()`).
 * This validates the RAW `DATABASE_URL` string the process actually has, via the same
 * `databasePathGuard.ts` used everywhere else in this project, BEFORE the caller is allowed to
 * issue that first query. It is deliberately read from `process.env.DATABASE_URL` directly —
 * the same value Prisma itself resolves its connection from — not from any value the caller
 * could pass in and have silently diverge from what Prisma actually uses.
 */
function assertAuthorizedToConnectToLegacyActiveDevDatabase(): void {
  validateDatabaseUrl(process.env.DATABASE_URL, { expectedEnvironmentId: "A-LEGACY-ACTIVE" });
}

/**
 * DB-C02.4 — the one shared identity check every dev-only, direct-write script in
 * `apps/api/scripts/` must call before writing anything, instead of each carrying its own
 * copy of the same PRAGMA-based path comparison (three of them already did, independently;
 * `seed-local-dev.ts` had none at all — this closes that gap for every current and future
 * script in one place).
 *
 * Performs BOTH checks, in order: (1) pre-connect authorization of the raw `DATABASE_URL`
 * against the registry (DB-C03 preflight addition, above), then (2) confirms the given Prisma
 * client's live connection is genuinely open against the registered `A-LEGACY-ACTIVE` database
 * (today's `dev.local.sqlite`) by PRAGMA, not by filename or `NODE_ENV`. Throws on either
 * failure. This does not grant permission to write; it only confirms authorization and
 * identity. A script that must stay disabled regardless of identity (e.g. because it is
 * superseded) still needs its own separate check for that, as the three dummy-data scripts
 * already do.
 */
export async function assertConnectedToLegacyActiveDevDatabase(prisma: PrismaClient): Promise<void> {
  assertAuthorizedToConnectToLegacyActiveDevDatabase();

  const env = ENVIRONMENTS["A-LEGACY-ACTIVE"];
  const expected = env?.databasePaths[0];
  if (!expected) {
    throw new Error("devScriptDatabaseGuard: environment A-LEGACY-ACTIVE has no registered database path.");
  }
  await assertOpenedDatabaseIdentity(
    (sql) => prisma.$queryRawUnsafe<Array<Record<string, unknown>>>(sql),
    expected,
  );
}

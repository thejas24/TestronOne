import { resolve } from "node:path";
import { prisma } from "../../src/lib/prisma.js";

/**
 * Resolves the absolute path of the SQLite file the app's own Prisma singleton is
 * actually connected to (via a live PRAGMA against the open connection, not by reading
 * configuration or an env var string) and aborts the whole test run if it is not
 * exactly the CRM-P0-DB test database. This is the last line of defense against ever
 * writing fixture data into dev.local.sqlite or the pre-CRM-P0-DB security.test.sqlite.
 *
 * DB-B-Corrections §9: the test database was changed again, from crm.security.v2.test.sqlite
 * to crm.security.v3.test.sqlite — a NEW, separate file — because this round's schema
 * corrections (the `NumberingAllocation` registry, `NumberingConfiguration`'s version-
 * uniqueness constraint, `EntityConfiguration.version`, the `QuestionnaireMapping` composite
 * FK) would otherwise require `prisma db push --accept-data-loss` against the previous live
 * file, which is explicitly not authorized against any existing database. Every earlier test
 * database (crm.security.v2.test.sqlite included) is left physically untouched and now joins
 * the explicitly denied list, alongside the older security.test.sqlite, crm.security.test.sqlite
 * and the preserved dev.local.sqlite — so a stale DATABASE_URL pointing at any of them fails
 * loudly instead of silently running against stale or preserved schema.
 */
const EXPECTED_ABSOLUTE_PATH = resolve(import.meta.dirname, "..", "..", "prisma", "crm.security.v3.test.sqlite");

const EXPLICITLY_DENIED_ABSOLUTE_PATHS = [
  resolve(import.meta.dirname, "..", "..", "prisma", "dev.local.sqlite"),
  resolve(import.meta.dirname, "..", "..", "prisma", "security.test.sqlite"),
  resolve(import.meta.dirname, "..", "..", "prisma", "crm.security.test.sqlite"),
  resolve(import.meta.dirname, "..", "..", "prisma", "crm.security.v2.test.sqlite"),
];

/**
 * Checks the raw, unparsed `DATABASE_URL` env var BEFORE any Prisma connection is opened —
 * a syntactic pre-check, not a substitute for the post-connection PRAGMA check below. A
 * `file:` URL whose configured path does not resolve to the expected absolute file is
 * rejected here, before `prisma.$queryRawUnsafe` below ever opens the connection; this is
 * distinct from, and in addition to, verifying what Prisma actually opened afterward.
 */
function assertConfiguredDatabaseUrlBeforeConnecting(): void {
  const raw = process.env.DATABASE_URL?.trim();
  if (!raw || !raw.startsWith("file:")) {
    throw new Error(
      `Security test DB guard ABORT (pre-connect): DATABASE_URL is not a "file:" SQLite URL ` +
        `("${raw ?? "<unset>"}"). Refusing to open any connection.`,
    );
  }
  // Strip a query string (e.g. `?connection_limit=1`) before resolving the path — it is a
  // Prisma connection-pool parameter, not part of the file path.
  const configuredPath = raw.slice("file:".length).split("?")[0];
  const resolvedConfiguredPath = resolve(import.meta.dirname, "..", "..", configuredPath);
  if (resolvedConfiguredPath.toLowerCase() !== EXPECTED_ABSOLUTE_PATH.toLowerCase()) {
    throw new Error(
      `Security test DB guard ABORT (pre-connect): configured DATABASE_URL resolves to ` +
        `"${resolvedConfiguredPath}", expected exactly "${EXPECTED_ABSOLUTE_PATH}". Refusing ` +
        "to open any connection.",
    );
  }
}

export async function assertSecurityTestDatabase(): Promise<void> {
  assertConfiguredDatabaseUrlBeforeConnecting();

  const rows = await prisma.$queryRawUnsafe<Array<{ seq: number; name: string; file: string }>>(
    "PRAGMA database_list;",
  );
  const main = rows.find((row) => row.name === "main");
  if (!main || !main.file) {
    throw new Error(
      "Security test DB guard: could not determine the connected database file via PRAGMA database_list. Aborting.",
    );
  }

  const actualAbsolutePath = resolve(main.file);
  const actualLower = actualAbsolutePath.toLowerCase();

  const deniedMatch = EXPLICITLY_DENIED_ABSOLUTE_PATHS.find((denied) => denied.toLowerCase() === actualLower);
  if (deniedMatch) {
    throw new Error(
      `Security test DB guard ABORT: connected database is "${actualAbsolutePath}", which is an ` +
        "explicitly denied database (the preserved dev database or the pre-CRM-P0-DB test " +
        "database). Refusing to run any fixture write or test against it.",
    );
  }

  if (actualLower !== EXPECTED_ABSOLUTE_PATH.toLowerCase()) {
    throw new Error(
      `Security test DB guard ABORT: connected database is "${actualAbsolutePath}", ` +
        `expected exactly "${EXPECTED_ABSOLUTE_PATH}". Refusing to run any fixture write ` +
        "or test against an unexpected database.",
    );
  }
}

import { resolve } from "node:path";
import { prisma } from "../../src/lib/prisma.js";

/**
 * Resolves the absolute path of the SQLite file the app's own Prisma singleton is
 * actually connected to (via a live PRAGMA against the open connection, not by reading
 * configuration or an env var string) and aborts the whole test run if it is not
 * exactly security.test.sqlite. This is the last line of defense against ever writing
 * fixture data into dev.local.sqlite.
 */
const EXPECTED_ABSOLUTE_PATH = resolve(import.meta.dirname, "..", "..", "prisma", "security.test.sqlite");

export async function assertSecurityTestDatabase(): Promise<void> {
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
  if (actualAbsolutePath.toLowerCase() !== EXPECTED_ABSOLUTE_PATH.toLowerCase()) {
    throw new Error(
      `Security test DB guard ABORT: connected database is "${actualAbsolutePath}", ` +
        `expected exactly "${EXPECTED_ABSOLUTE_PATH}". Refusing to run any fixture write ` +
        "or test against an unexpected database.",
    );
  }
}

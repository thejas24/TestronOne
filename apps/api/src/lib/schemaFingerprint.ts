/**
 * DB-C01 §5 (moved into src/lib at DB-C03, so it can be imported from the application's own
 * TypeScript program under tsconfig.json's `rootDir: "src"` — it previously lived only at
 * `prisma/sql/schemaFingerprint.ts`, which is outside that rootDir and could not be statically
 * imported from `src/lib/startupDatabaseGate.ts` without a `tsc --noEmit` rootDir violation.
 * `prisma/sql/schemaFingerprint.ts` is now a thin re-export + CLI wrapper around this file, so
 * every existing caller (`create_database.sh`, `security-tests/dbC01/dbC01.test.ts`) keeps
 * working unchanged against that same path.
 *
 * A reproducible schema manifest/fingerprint for a SQLite database created from
 * initial_create.sql, used to prove two independently-created disposable databases are
 * structurally equivalent, and that a deliberately altered schema is detected.
 *
 * Canonicalization rule: the manifest is the sorted list of every `sqlite_master` row whose
 * `type` is 'table', 'index', or 'trigger' and whose `name` does not start with "sqlite_" (the
 * engine's own internal objects, e.g. the autoindex-backing PK special case and
 * `sqlite_sequence`, are excluded as noise, not as a signal). Each row's `sql` text (the
 * authoritative DDL SQLite itself stores — this single text already encodes every column,
 * type, NOT NULL, default, PRIMARY KEY, FOREIGN KEY, referential action, partial-index
 * predicate, and trigger body) is normalized ONLY by trimming leading/trailing whitespace —
 * deliberately NOT by collapsing internal whitespace runs or stripping the literal substring
 * "IF NOT EXISTS ", both of which were found (DB-C01 closure review) to be unsafe: either can
 * silently alter content that happens to appear inside a quoted default value, a CHECK
 * expression, or a trigger body (e.g. two defaults differing only as `'a  b'` vs `'a b'`, or a
 * string literal that itself contains "IF NOT EXISTS "), which would make two schemas that are
 * NOT equivalent fingerprint identically. SQLite's own DDL generation for one schema is already
 * byte-for-byte consistent across runs, so no further normalization is needed for this
 * project's actual generation pipeline; trimming only removes incidental leading/trailing
 * whitespace a generator might add around the statement as a whole. Rows are then sorted by
 * (type, name) for a deterministic ordering independent of SQLite's own internal storage order.
 * The fingerprint is the SHA-256 hex digest of the manifest serialized as one JSON array.
 *
 * Deliberately NOT a raw file hash (brief §5): two databases with byte-identical schema can
 * still differ in file layout (vacuum state, page order, autoincrement high-water marks,
 * free-list layout) with zero schema difference, and a raw hash would then falsely report
 * drift. This fingerprint depends only on `sqlite_master`'s DDL text, never on page bytes.
 *
 * Uses the already-installed `@prisma/client` to open an ad hoc connection — no new dependency.
 */
import { PrismaClient } from "@prisma/client";
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";

export interface SchemaManifestRow {
  type: string;
  name: string;
  tbl_name: string;
  sql: string;
}

function normalizeSql(raw: string | null): string {
  if (!raw) return "";
  return raw.trim();
}

const MANIFEST_QUERY = `SELECT type, name, tbl_name, sql FROM sqlite_master
       WHERE type IN ('table','index','trigger') AND name NOT LIKE 'sqlite_%'`;

function toManifest(rows: Array<{ type: string; name: string; tbl_name: string; sql: string | null }>): SchemaManifestRow[] {
  return rows
    .map((r) => ({ type: r.type, name: r.name, tbl_name: r.tbl_name, sql: normalizeSql(r.sql) }))
    .sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type.localeCompare(b.type)));
}

/**
 * DB-C07B checkpoint round 2, item C — `readOnly: true` opens the target via Node's built-in
 * `node:sqlite` `DatabaseSync` (the same genuine-`SQLITE_OPEN_READONLY` mechanism
 * `verifyStaticConfigurationAndZeroBusinessData()` uses) instead of an ordinary, writable Prisma
 * connection that merely never happens to issue a write — for callers (the real cutover's
 * `--verify-only` path) verifying an already-live target, where that distinction matters. The
 * default (Prisma) path is unchanged for every other existing caller (disposable staging/
 * in-memory reference databases, where it was never a concern).
 */
export async function buildSchemaManifest(absoluteDbPath: string, options?: { readOnly?: boolean }): Promise<SchemaManifestRow[]> {
  if (options?.readOnly) {
    const db = new DatabaseSync(absoluteDbPath, { readOnly: true });
    try {
      return toManifest(db.prepare(MANIFEST_QUERY).all() as Array<{ type: string; name: string; tbl_name: string; sql: string | null }>);
    } finally {
      db.close();
    }
  }
  const prisma = new PrismaClient({ datasourceUrl: `file:${absoluteDbPath.replace(/\\/g, "/")}` });
  try {
    const rows = await prisma.$queryRawUnsafe<Array<{ type: string; name: string; tbl_name: string; sql: string | null }>>(MANIFEST_QUERY);
    return toManifest(rows);
  } finally {
    await prisma.$disconnect();
  }
}

export function fingerprintOf(manifest: SchemaManifestRow[]): string {
  return createHash("sha256").update(JSON.stringify(manifest)).digest("hex");
}

export async function buildFingerprint(
  absoluteDbPath: string,
  options?: { readOnly?: boolean },
): Promise<{ manifest: SchemaManifestRow[]; fingerprint: string }> {
  const manifest = await buildSchemaManifest(absoluteDbPath, options);
  return { manifest, fingerprint: fingerprintOf(manifest) };
}

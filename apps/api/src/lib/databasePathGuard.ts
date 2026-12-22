import { existsSync, lstatSync, realpathSync } from "node:fs";
import { dirname, resolve, sep } from "node:path";
import { ENVIRONMENTS, PRISMA_DIR, findEnvironmentForPath, type EnvironmentDefinition } from "./environmentRegistryAccess.js";

/**
 * DB-C02.3 — reusable, fail-closed database (and upload-root) path validation.
 *
 * This module answers one question only: "is this an approved path for this environment,
 * safely enough established that it is safe to open?" It never opens a database connection
 * itself (that stays with the caller, so the caller can still run its own post-open PRAGMA
 * checks via `assertOpenedDatabaseIdentity` below) and it never falls back to a different
 * path — every failure throws `DatabasePathRejected`.
 *
 * What this intentionally does NOT cover (left to DB-C02.5): exclusive ownership of a
 * not-yet-existing path during creation (a check-then-create race). This module only answers
 * "is this path safe", not "do I exclusively own creating it".
 */

export class DatabasePathRejected extends Error {
  constructor(message: string) {
    super(`Database path rejected (fail-closed): ${message}`);
    this.name = "DatabasePathRejected";
  }
}

export interface ValidatedDatabasePath {
  /** The canonical, resolved absolute path this URL/path refers to. */
  absolutePath: string;
  /** The registry environment this path belongs to, if it matched a known fixed path. */
  environment: EnvironmentDefinition | null;
}

/**
 * Parses a Prisma-style `DATABASE_URL` for SQLite. Rejects anything that is not exactly a
 * `file:` URL (no other scheme is ever valid for this project's SQLite-only setup), strips
 * the connection-parameter query string, and percent-decodes the path — rejecting malformed
 * encoding rather than passing it through.
 */
function parseFileUrl(rawUrl: string | undefined): string {
  const raw = rawUrl?.trim();
  if (!raw) {
    throw new DatabasePathRejected("DATABASE_URL is missing or empty.");
  }
  if (!raw.startsWith("file:")) {
    throw new DatabasePathRejected(`DATABASE_URL must be a "file:" URL, got scheme of "${raw}".`);
  }
  const withoutScheme = raw.slice("file:".length);
  const withoutQuery = withoutScheme.split("?")[0] ?? "";
  if (withoutQuery.length === 0) {
    throw new DatabasePathRejected("DATABASE_URL has an empty path after the \"file:\" scheme.");
  }
  let decoded: string;
  try {
    decoded = decodeURIComponent(withoutQuery);
  } catch {
    throw new DatabasePathRejected(`DATABASE_URL path contains malformed URL encoding: "${withoutQuery}".`);
  }
  // Reject a raw, still-encoded traversal/control sequence that decoding could have revealed
  // (e.g. "%2e%2e" -> ".."), by re-checking after decode, never only before it.
  if (decoded.includes("\0")) {
    throw new DatabasePathRejected("DATABASE_URL path contains a NUL byte.");
  }
  return decoded;
}

/**
 * Resolves a possibly-relative path against a FIXED base directory — never `process.cwd()`,
 * which is the "ambiguous working directory" risk the brief names: the same relative
 * DATABASE_URL must resolve identically regardless of where the process was launched from.
 * `path.resolve` also normalizes `/` vs `\` and collapses any `..` segments, so comparing the
 * *resolved* result against an approved root (rather than comparing the raw string) is what
 * actually defeats path traversal here, not a separate "reject any .." string check.
 */
function resolveAgainstFixedBase(rawPath: string, fixedBase: string): string {
  return resolve(fixedBase, rawPath);
}

/** Case-insensitive (Windows paths), separator-normalized equality/containment check. */
function normalize(p: string): string {
  return resolve(p).toLowerCase();
}

function isWithinRoot(candidate: string, root: string): boolean {
  const normCandidate = normalize(candidate);
  const normRoot = normalize(root).endsWith(sep) ? normalize(root) : normalize(root) + sep;
  return normCandidate === normalize(root) || normCandidate.startsWith(normRoot);
}

/**
 * Walks every existing ancestor directory from `targetPath` up to (and including) `root`
 * and rejects if any of them is a symbolic link or a Windows junction/reparse point — both
 * surface as `isSymbolicLink()` via `lstatSync` on Windows. This catches a path that *looks*
 * textually approved but is reached through an aliased directory, not just an aliased leaf
 * file.
 */
function rejectIfAnyAncestorIsReparsePoint(targetPath: string, root: string): void {
  let current = dirname(targetPath);
  const normalizedRoot = normalize(root);
  // Walk upward only as far as root; if targetPath is not actually under root this loop
  // exits quickly without false rejections elsewhere on disk.
  while (normalize(current) !== normalizedRoot && normalize(current).startsWith(normalizedRoot)) {
    if (existsSync(current)) {
      const stat = lstatSync(current);
      if (stat.isSymbolicLink()) {
        throw new DatabasePathRejected(
          `ancestor directory "${current}" is a symbolic link or junction/reparse point. Refusing to trust an aliased path.`,
        );
      }
    }
    const parent = dirname(current);
    if (parent === current) break; // reached filesystem root without reaching `root`
    current = parent;
  }
}

/**
 * DB-C04 independent-review correction — the previous version of this comment claimed that
 * `realpathSync` alone would "surface" a hard-link alias too. That is false and was corrected
 * after the independent review's direct reproduction: `realpath` only resolves SYMLINK chains;
 * a hard link is a second, ordinary directory entry pointing at the same inode, and its own
 * realpath is simply itself — comparing `real !== targetPath` never catches it. A hard link is
 * instead detected by the file's own link count (`nlink`): any registered database or sidecar
 * file this project creates is expected to have exactly one name (`nlink === 1`); more than
 * that means some other, unknown path also refers to the same on-disk file, and this rejects
 * rather than silently trusting whichever name happened to be checked.
 *
 * If the target itself already exists, rejects when: it is a symlink/junction; it is not a
 * regular file (for a leaf expected to be one); it has more than one hard link; or its
 * realpath differs from its own literal resolved path (residual symlink-chain protection).
 */
function rejectIfLeafIsAliased(targetPath: string, { expectRegularFile = false }: { expectRegularFile?: boolean } = {}): void {
  if (!existsSync(targetPath)) return;
  const lstat = lstatSync(targetPath);
  if (lstat.isSymbolicLink()) {
    throw new DatabasePathRejected(`"${targetPath}" is itself a symbolic link or junction/reparse point. Refusing to trust an aliased target.`);
  }
  if (expectRegularFile) {
    if (!lstat.isFile()) {
      throw new DatabasePathRejected(`"${targetPath}" is expected to be a regular file but is not. Refusing to trust an unexpected filesystem object.`);
    }
    if (lstat.nlink > 1) {
      throw new DatabasePathRejected(
        `"${targetPath}" has ${lstat.nlink} hard links. Refusing to trust a multiply-linked file as a safe database/sidecar target.`,
      );
    }
  }
  let real: string;
  try {
    real = realpathSync.native(targetPath);
  } catch {
    throw new DatabasePathRejected(`could not resolve the real filesystem identity of "${targetPath}".`);
  }
  if (normalize(real) !== normalize(targetPath)) {
    throw new DatabasePathRejected(
      `"${targetPath}" resolves to a different real path ("${real}") than its literal location. Refusing to trust an aliased target.`,
    );
  }
}

/**
 * The one combined pre-open check every caller (STATIC registry paths and RUN_SCOPED
 * run-owned paths alike) should run against a resolved database or upload-root path before
 * treating it as safe: rejects a reparse-point ancestor anywhere between `targetPath` and
 * `root`, and rejects the leaf target itself if it is a symlink/junction or (for a database
 * file) a hard-linked alias.
 */
export function assertNoFilesystemAliasing(targetPath: string, root: string, options: { expectRegularFile?: boolean } = {}): void {
  rejectIfAnyAncestorIsReparsePoint(targetPath, root);
  rejectIfLeafIsAliased(targetPath, options);
}

export interface ValidateDatabaseUrlOptions {
  /** The environment this DATABASE_URL is expected to belong to, e.g. "C", "D", "E". */
  expectedEnvironmentId?: string;
  /**
   * Fixed base directory relative SQLite paths are resolved against. Defaults to the
   * registry's own `PRISMA_DIR` — never `process.cwd()`.
   */
  fixedBase?: string;
  /**
   * DB-C07B preparation — set only by `staticEnvironmentAuthorization.ts`, never by an ordinary
   * caller. That module already requires the target environment's own `operations` map to name
   * the specific requested operation `true` — a strictly more specific authorization than this
   * function's own blanket `permissions.write` flag, which the per-operation model does not use
   * at all (an environment using `operations` keeps every `permissions` flag `false` even once
   * real operations are authorized). Setting this skips only the blanket-write-vs-existing-file
   * check below; every other check (environment-identity match, filesystem aliasing) still runs
   * unconditionally.
   */
  skipBlanketWritePermissionCheck?: boolean;
}

/**
 * The one function every script/test/future-startup-check should call before opening a
 * writable (or even read-only) connection to a SQLite file named by a `DATABASE_URL`. Throws
 * `DatabasePathRejected` on any of: missing/empty URL, non-"file:" scheme, malformed
 * encoding, a resolved path outside every registry-approved root, a path whose expected
 * environment does not match, or filesystem aliasing (symlink/junction/hard-link) at any
 * point from the target up to its approved root. Never silently substitutes a different path.
 */
export function validateDatabaseUrl(rawUrl: string | undefined, options: ValidateDatabaseUrlOptions = {}): ValidatedDatabasePath {
  const fixedBase = options.fixedBase ?? PRISMA_DIR;
  const decodedPath = parseFileUrl(rawUrl);
  const absolutePath = resolveAgainstFixedBase(decodedPath, fixedBase);

  const environment = findEnvironmentForPath(absolutePath);

  if (options.expectedEnvironmentId) {
    if (!environment || environment.id !== options.expectedEnvironmentId) {
      throw new DatabasePathRejected(
        `resolved path "${absolutePath}" does not belong to the expected environment ` +
          `"${options.expectedEnvironmentId}" (matched: ${environment?.id ?? "none"}).`,
      );
    }
  } else if (!environment) {
    // No specific environment was asserted — still require the path land inside SOME
    // approved root (positive allowlist), never merely "not on the denylist". Environment
    // F's root is the entire OS temp directory, which is far too broad to accept implicitly;
    // F is only ever accepted when explicitly asserted via `expectedEnvironmentId: "F"`.
    const approvedRoots = Object.values(ENVIRONMENTS)
      .filter((env) => env.id !== "F")
      .map((env) => env.databaseRoot)
      .filter((root): root is string => root !== null);
    const withinAnyApprovedRoot = approvedRoots.some((root) => isWithinRoot(absolutePath, root));
    if (!withinAnyApprovedRoot) {
      throw new DatabasePathRejected(`resolved path "${absolutePath}" is outside every approved database root.`);
    }
  }

  const effectiveRoot = environment?.databaseRoot ?? fixedBase;
  assertNoFilesystemAliasing(absolutePath, effectiveRoot, { expectRegularFile: true });

  if (environment && !environment.permissions.write && existsSync(absolutePath) && !options.skipBlanketWritePermissionCheck) {
    // A path that resolved into a known environment with write=false (e.g. A, A-LEGACY-ACTIVE
    // when asserted read-only, or the reserved-not-yet-created B) must never be treated as a
    // writable target by this check's caller.
    throw new DatabasePathRejected(
      `"${absolutePath}" belongs to environment "${environment.id}" (${environment.label}), which does not permit write access here.`,
    );
  }

  return { absolutePath, environment };
}

/**
 * Same validation for an `UPLOAD_ROOT`-style directory path. Less registry-strict than
 * database paths (upload roots are directories the app creates freely under an approved
 * root), but still fail-closed against traversal, encoding, and aliasing.
 */
export function validateUploadRoot(rawPath: string | undefined, approvedRoots: string[], fixedBase: string = PRISMA_DIR): string {
  const raw = rawPath?.trim();
  if (!raw) {
    throw new DatabasePathRejected("UPLOAD_ROOT is missing or empty.");
  }
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    throw new DatabasePathRejected(`UPLOAD_ROOT contains malformed URL encoding: "${raw}".`);
  }
  // DB-C03 preflight finding: UPLOAD_ROOT (e.g. ".env"'s "./uploads-local") is conventionally
  // relative to API_DIR (apps/api), not PRISMA_DIR (apps/api/prisma) — a caller resolving it
  // against the wrong fixed base would validate a different directory than the one
  // src/lib/uploads.ts (which resolves against its own cwd-relative default) actually uses.
  // Callers that know their own correct base (e.g. the startup gate, which knows API_DIR) must
  // pass it explicitly; the PRISMA_DIR default is kept only for this module's own pre-existing
  // unit tests and any caller with no more specific base of its own.
  const absolutePath = resolve(fixedBase, decoded);
  const matchedRoot = approvedRoots.find((root) => isWithinRoot(absolutePath, root));
  if (!matchedRoot) {
    throw new DatabasePathRejected(`resolved upload path "${absolutePath}" is outside every approved upload root.`);
  }
  assertNoFilesystemAliasing(absolutePath, matchedRoot, { expectRegularFile: false });
  return absolutePath;
}

/**
 * Post-open identity verification: given a function that can run a raw query against the
 * already-open connection (so this module never opens one itself), confirms the connection
 * actually points at `expectedAbsolutePath` via `PRAGMA database_list`, and that
 * `PRAGMA foreign_keys` is genuinely `1` (not merely defined) on this connection — generalizing
 * the pattern `security-tests/setup/dbGuard.ts` already used for one specific suite into a
 * reusable check.
 */
export async function assertOpenedDatabaseIdentity(
  runQuery: (sql: string) => Promise<Array<Record<string, unknown>>>,
  expectedAbsolutePath: string,
): Promise<void> {
  const rows = await runQuery("PRAGMA database_list;");
  const main = rows.find((row) => row.name === "main");
  const actualFile = main?.file;
  if (typeof actualFile !== "string" || actualFile.length === 0) {
    throw new DatabasePathRejected("could not determine the connected database file via PRAGMA database_list.");
  }
  if (normalize(actualFile) !== normalize(expectedAbsolutePath)) {
    throw new DatabasePathRejected(
      `connected database is "${resolve(actualFile)}", expected exactly "${expectedAbsolutePath}".`,
    );
  }

  const fkRows = await runQuery("PRAGMA foreign_keys;");
  const fkValue = fkRows[0]?.foreign_keys;
  const fkEnabled = fkValue === 1 || fkValue === 1n || fkValue === "1";
  if (!fkEnabled) {
    throw new DatabasePathRejected(
      `PRAGMA foreign_keys is not enabled on this connection (got: ${String(fkValue)}). Refusing to proceed.`,
    );
  }
}

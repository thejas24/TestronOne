import { copyFileSync, existsSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, describe, expect, it } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { runStartupDatabaseGate, StartupDatabaseRejected } from "../../src/lib/startupDatabaseGate.js";
import { assertOpenedDatabaseIdentity, DatabasePathRejected } from "../../src/lib/databasePathGuard.js";

/**
 * DB-C03 §13 (DB-C04 final architecture resolution §5) — the mandatory startup acceptance test
 * matrix, exercised entirely against this run's own exclusively-owned, disposable RUN_SCOPED
 * environment (H-RUNSCOPED), created fresh by `scripts/run-suite.cjs dbc03startup` before this
 * file runs (see `vitest.dbc03.config.ts`/`package.json`'s `test:dbc03`) — never a fixed,
 * enumerable registry path. `DB_PATH` is read from the orchestrator's own `DATABASE_URL`, not a
 * hardcoded literal, so this test file works unchanged whichever run directory happens to own
 * it. No test here ever opens a connection against `dev.local.sqlite` or any preserved
 * database — negative cases that need a corrupted or non-compliant database back up this
 * fixture's own bytes first and restore them in `afterEach`, so every test still starts the
 * next one from a known-good fixture.
 */

function resolveOwnedDatabasePath(): string {
  const raw = process.env.DATABASE_URL;
  if (!raw || !raw.startsWith("file:")) {
    throw new Error(`DB-C03 test setup: DATABASE_URL is not a "file:" SQLite URL ("${raw ?? "<unset>"}").`);
  }
  return resolve(decodeURIComponent(raw.slice("file:".length).split("?")[0] ?? ""));
}

const DB_PATH = resolveOwnedDatabasePath();
// Kept on the SAME filesystem volume as DB_PATH (this run's own directory under test-runs/),
// not the OS tmpdir, so restoring via a plain rename is atomic and cannot fail with EXDEV
// across drives.
const BACKUP_PATH = resolve(dirname(DB_PATH), `dbc03-fixture-backup-${process.pid}.sqlite`);
const INITIAL_CREATE_SQL_PATH = resolve(import.meta.dirname, "..", "..", "prisma", "sql", "initial_create.sql");

/**
 * DB-C04 final architecture resolution — on Windows, a just-disconnected Prisma/SQLite file
 * handle can remain briefly locked (EBUSY/EPERM) even after `$disconnect()` resolves, a known
 * OS-level release-latency quirk, not a logic defect. Retrying a handful of times with a short
 * delay is purely test-harness robustness against that timing window — it changes no
 * authorization check and no production code path.
 */
function retryFsOp<T>(op: () => T, attempts = 10, delayMs = 50): T {
  for (let i = 0; i < attempts; i += 1) {
    try {
      return op();
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (i === attempts - 1 || (code !== "EBUSY" && code !== "EPERM")) throw error;
      const until = Date.now() + delayMs;
      while (Date.now() < until) {
        /* brief synchronous spin-wait */
      }
    }
  }
  throw new Error("unreachable");
}

function backupFixture() {
  retryFsOp(() => copyFileSync(DB_PATH, BACKUP_PATH));
}
function restoreFixture() {
  if (existsSync(BACKUP_PATH)) {
    if (existsSync(DB_PATH)) retryFsOp(() => rmSync(DB_PATH));
    retryFsOp(() => renameSync(BACKUP_PATH, DB_PATH));
  }
}

const ORIGINAL_ENV = { ...process.env };
afterEach(() => {
  process.env.DATABASE_URL = ORIGINAL_ENV.DATABASE_URL;
  process.env.UPLOAD_ROOT = ORIGINAL_ENV.UPLOAD_ROOT;
  process.env.STARTUP_ENVIRONMENT_ID = ORIGINAL_ENV.STARTUP_ENVIRONMENT_ID;
  restoreFixture();
});

describe("runStartupDatabaseGate — positive case", () => {
  it("accepts the authorized fresh database with compatible schema", async () => {
    const result = await runStartupDatabaseGate();
    expect(result.environmentId).toBe("H-RUNSCOPED");
    expect(result.absolutePath).toBe(DB_PATH);
  });
});

describe("runStartupDatabaseGate — negative cases, each against the disposable H fixture only", () => {
  it("rejects a missing DATABASE_URL", async () => {
    delete process.env.DATABASE_URL;
    await expect(runStartupDatabaseGate()).rejects.toThrow(StartupDatabaseRejected);
  });

  it("rejects an unauthorized environment purpose (environment B, write=false)", async () => {
    process.env.STARTUP_ENVIRONMENT_ID = "B";
    await expect(runStartupDatabaseGate()).rejects.toThrow(/does not permit write access/);
  });

  it("rejects an invalid/unregistered STARTUP_ENVIRONMENT_ID", async () => {
    process.env.STARTUP_ENVIRONMENT_ID = "ZZZ-NOT-REGISTERED";
    await expect(runStartupDatabaseGate()).rejects.toThrow(/not a registered environment/);
  });

  it("rejects an unauthorized database path (outside every approved root)", async () => {
    process.env.DATABASE_URL = `file:${resolve(tmpdir(), "dbc03-outside-root-sentinel.sqlite")}`;
    await expect(runStartupDatabaseGate()).rejects.toThrow(StartupDatabaseRejected);
  });

  it("rejects a preserved-path classification (resolved path belongs to a different environment)", async () => {
    // Pre-connect only: assertRunScopedStartupAuthorization rejects before any connection is
    // opened, so this never actually touches crm.security.v3.test.sqlite. DB-C04
    // independent-review correction (finding 5) retired this path's registry entry to
    // PRESERVED (no more stale initialize/write/cleanup=true), so it is now caught by the
    // protected-path check — reached before the "outside TEST_RUNS_DIR" check — rather than
    // falling through to it; either rejection reason demonstrates the same fail-closed outcome
    // "a fixed registry path is never accepted as a run-owned target."
    process.env.DATABASE_URL = `file:${resolve(import.meta.dirname, "..", "..", "prisma", "crm.security.v3.test.sqlite")}`;
    await expect(runStartupDatabaseGate()).rejects.toThrow(/preserved\/protected database/);
  });

  it("rejects when the registered database file does not exist yet", async () => {
    backupFixture();
    retryFsOp(() => renameSync(DB_PATH, `${DB_PATH}.temporarily-moved`));
    try {
      await expect(runStartupDatabaseGate()).rejects.toThrow(/does not exist/);
    } finally {
      retryFsOp(() => renameSync(`${DB_PATH}.temporarily-moved`, DB_PATH));
    }
  });

  it("rejects a database-path/upload-root mismatch (upload root approved for a different environment)", async () => {
    process.env.UPLOAD_ROOT = resolve(tmpdir(), "testron-db-b-test-uploads");
    await expect(runStartupDatabaseGate()).rejects.toThrow(/does not match this run's own upload directory/);
  });

  it("rejects a structurally invalid database file", async () => {
    backupFixture();
    writeFileSync(DB_PATH, "not a sqlite file");
    await expect(runStartupDatabaseGate()).rejects.toThrow(StartupDatabaseRejected);
  });

  it("rejects a database missing a required trigger (incompatible schema, but otherwise healthy)", async () => {
    backupFixture();
    const sql = readFileSync(INITIAL_CREATE_SQL_PATH, "utf8");
    // Strip exactly one required trigger's CREATE statement so the resulting database still
    // passes integrity_check/foreign_key_check (structurally healthy) but is missing one of the
    // acceptance gate's required custom objects — the "structurally healthy but obsolete/
    // incompatible" case §7 explicitly calls out.
    const withoutOneTrigger = sql.replace(
      /CREATE TRIGGER[^;]*NumberingAllocation_reject_delete[\s\S]*?END;/,
      "-- DB-C03 test: trigger deliberately omitted",
    );
    expect(withoutOneTrigger).not.toBe(sql);
    // Built fresh (DB_PATH removed first), not applied on top of the existing full schema —
    // re-running CREATE TABLE/TRIGGER statements against an already-initialized database would
    // fail on "already exists" for reasons unrelated to the one trigger under test.
    retryFsOp(() => rmSync(DB_PATH));
    const db = new DatabaseSync(DB_PATH);
    try {
      db.exec("PRAGMA foreign_keys = ON;");
      db.exec(withoutOneTrigger);
    } finally {
      db.close();
    }
    await expect(runStartupDatabaseGate()).rejects.toThrow(/required trigger .* is missing/);
  });

  it("rejects a database with a schema-fingerprint mismatch despite passing every individual required-object check", async () => {
    backupFixture();
    // A harmless, additive schema change (one extra disposable table) does not fail any
    // individual required-index/trigger/integrity check, but must still fail the independent
    // fingerprint comparison — proving the fingerprint check catches drift the itemized checks
    // alone would miss.
    const db = new DatabaseSync(DB_PATH);
    try {
      db.exec("PRAGMA foreign_keys = ON;");
      db.exec("CREATE TABLE DbC03DriftSentinel (id INTEGER PRIMARY KEY);");
    } finally {
      db.close();
    }
    await expect(runStartupDatabaseGate()).rejects.toThrow(/schema-identity mismatch/);
  });
});

describe("assertOpenedDatabaseIdentity — foreign-key enforcement rejection (pure function, no real connection)", () => {
  it("rejects when PRAGMA foreign_keys does not report 1, even if PRAGMA database_list matches", async () => {
    const expected = DB_PATH;
    const runQuery = async (sql: string) => {
      if (sql.includes("database_list")) return [{ name: "main", file: expected }];
      if (sql.includes("foreign_keys")) return [{ foreign_keys: 0 }];
      return [];
    };
    await expect(assertOpenedDatabaseIdentity(runQuery, expected)).rejects.toThrow(DatabasePathRejected);
  });

  // DB-C03 closure §6: a DISTINCT case from the foreign-key mock above — here PRAGMA
  // database_list itself reports a file that does not match what was authorized, which must be
  // rejected before foreign_keys is even consulted. Kept as its own test so a future change that
  // only fixes the FK check cannot silently leave this path unverified.
  it("rejects when PRAGMA database_list reports a different file than the authorized target (live identity mismatch)", async () => {
    const expected = DB_PATH;
    const actualDifferentFile = resolve(dirname(DB_PATH), "crm.security.v3.test.sqlite");
    const runQuery = async (sql: string) => {
      if (sql.includes("database_list")) return [{ name: "main", file: actualDifferentFile }];
      if (sql.includes("foreign_keys")) return [{ foreign_keys: 1 }];
      return [];
    };
    await expect(assertOpenedDatabaseIdentity(runQuery, expected)).rejects.toThrow(/expected exactly/);
  });
});

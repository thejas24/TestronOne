import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { defineConfig } from "vitest/config";

// DB-C00 final regression authorization (2026-12-12): SUPERSEDED. `npm run test:security` now
// runs `scripts/run-fresh-security-test.cjs` (see vitest.security.fresh.config.ts), against a
// brand-new, uniquely named, disposable database created fresh for each run — never
// crm.security.v3.test.sqlite, which the owner has permanently excluded from writable testing
// (docs/06-planning/P0_RISK_REGISTER.md's P0-R06 entry). This file, its database, and
// security-tests/setup/dbGuard.ts are kept, unrun, as the historical record of that database's
// own guard — do not point any script back at this config.
//
// Sprint 0.2A — isolated entity-security test run. Deliberately separate from
// vitest.config.ts: its own include glob, its own DATABASE_URL/UPLOAD_ROOT/SESSION_SECRET,
// never reads apps/api/.env. See security-tests/setup/dbGuard.ts for the runtime guard
// that aborts the whole run if the app's Prisma singleton is not actually connected to
// crm.security.test.sqlite.
//
// DB-B-Corrections §9: changed again from crm.security.v2.test.sqlite to
// crm.security.v3.test.sqlite — a NEW, separate file — because applying this round's
// schema corrections (NumberingAllocation, NumberingConfiguration version-uniqueness,
// EntityConfiguration.version, QuestionnaireMapping's composite FK) to the previous live file
// would require `prisma db push --accept-data-loss`, which is not authorized against any
// existing database. Every earlier test database is left physically untouched on disk and is
// explicitly DENIED by dbGuard.ts (not merely superseded), so a stale env var pointing at any
// of them fails loudly.
const SECURITY_TEST_DB_PATH = resolve(__dirname, "prisma", "crm.security.v3.test.sqlite");

// DB-C01 preflight (2026-12-12): a comment saying "do not point any script back at this config"
// does not stop a direct `npx vitest run --config vitest.security.config.ts` invocation from
// still executing this file's setupFiles/env and writing fixtures against the preserved
// crm.security.v3.test.sqlite. Fail loudly instead, before any test or setup file runs.
throw new Error(
  "vitest.security.config.ts is superseded and must never be executed directly. " +
    "Use `npm run test:security` (scripts/run-fresh-security-test.cjs), which runs the suite " +
    "against a fresh, disposable database. This file is retained only as the historical record " +
    "of crm.security.v3.test.sqlite's own guard — see the comment above.",
);

export default defineConfig({
  esbuild: {
    jsx: "automatic",
  },
  test: {
    environment: "node",
    // DB-C00 item 3 (focused closure instruction): an explicit file list, not a broad
    // discovery glob. This is the actual defect behind the DB-C00 incident — the previous
    // `include: ["security-tests/**/*.test.ts"]` plus an `exclude` list silently absorbed
    // the new `security-tests/dbC00/**` directory the moment it was created, because nothing
    // had to be added HERE for that to happen; the exclude list had to be remembered and
    // updated by hand, and it was not updated in time. Naming every file this suite actually
    // owns, with no glob at all, means a new test directory added anywhere under
    // `security-tests/` is NEVER automatically picked up by this config — adding one requires
    // a deliberate, reviewable edit to this exact list, not a one-line exclude that is easy to
    // forget. DB-B's own file (`security-tests/dbB/dbB.test.ts`) and DB-C00's own file
    // (`security-tests/dbC00/dbC00.test.ts`) run under their own configs, against their own
    // fresh, disposable databases, and are deliberately NOT named here.
    include: ["security-tests/entityIsolation.test.ts"],
    setupFiles: ["security-tests/setup/globalSetup.ts"],
    pool: "forks",
    // Vitest 4 moved pool-specific options to the top level (poolOptions is deprecated).
    singleFork: true,
    // CRM-P0-DB (DB-A): without this, Vitest resets the module registry between test FILES
    // even inside one fork, so each file importing `src/lib/prisma.js` got its own fresh
    // `PrismaClient` instance / own SQLite connection. Two live connections to the same file
    // raced against each other's WAL snapshots the moment a second file reseeded the shared
    // database — a spurious unique-constraint or FK violation in `seedSecurityTestData()`,
    // not a real defect. `isolate: false` shares one module registry (one Prisma Client, one
    // connection) across every file in this single-fork run, matching `singleFork`'s intent.
    isolate: false,
    env: {
      // CRM-P0-DB (DB-A): `connection_limit=1` forces every query from every test file in
      // this single-fork run onto ONE physical SQLite connection. Without it, Prisma's
      // internal connection pool could serve `seedSecurityTestData()`'s delete-then-recreate
      // sequence across two different pooled connections with momentarily inconsistent WAL
      // snapshots between them — surfacing as a spurious FK violation or unique-constraint
      // collision the moment a second test *file* (not just a second test) reseeds the same
      // database. Only became reachable once this suite grew past its original single file.
      //
      // DB-A corrections (independent review item 10): this single-connection configuration
      // is a test-isolation fix, NOT concurrency evidence of any kind — it deliberately
      // serializes every DB access in this suite onto one connection, which is the opposite of
      // what a real concurrency test needs. Independent-connection concurrency testing for the
      // numbering engine (NumberSequence, lead/quotation number allocation under real
      // concurrent connections) is an explicit DB-B acceptance requirement, not covered here.
      DATABASE_URL: `file:${SECURITY_TEST_DB_PATH}?connection_limit=1`,
      UPLOAD_ROOT: join(tmpdir(), "testron-security-test-uploads"),
      SESSION_SECRET: "security-test-only-session-secret",
      WEB_ORIGIN: "http://127.0.0.1:5173",
      NODE_ENV: "test",
      REMINDERS_EMAIL_ENABLED: "false",
      QUOTATION_RELEASE_EMAIL_ENABLED: "false",
      ENQUIRY_NOTIFY_EMAIL_ENABLED: "false",
      ENQUIRY_SECRET: "security-test-only-enquiry-secret",
      QUOTATION_PDF_WARM_ON_BOOT: "false",
      RUN_BOOT_MIGRATORS: "false",
    },
  },
});

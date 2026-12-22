// DB-C02.2 — Central environment-purpose and path registry.
//
// SINGLE SOURCE OF TRUTH for every database/upload environment this project currently
// recognizes. Every script, test guard, or future application-startup check that needs
// to know "is this path approved, and for what" reads it from here — not from its own
// hardcoded filename list. Plain CommonJS (not TypeScript, not a shell array) so it can
// be `require()`d directly by Node/TS tooling AND invoked as a CLI by the Bash scripts
// under prisma/sql/, with no build step and no second parallel implementation.
//
// Do NOT hardcode a database or upload path, or a preserved-filename denylist, anywhere
// else. Read it from here. If a new environment is introduced, add it here first.
//
// This file performs NO filesystem access and opens NO database connection. It only
// computes canonical absolute paths from its own location. Fail-closed existence/
// identity verification against these paths is DB-C02.3's job (environmentPaths.ts /
// equivalent), not this registry.

"use strict";

const path = require("node:path");
const os = require("node:os");

// This file lives at apps/api/prisma/environmentRegistry.cjs — every relative path
// below is resolved from here, so the registry is correct regardless of the caller's
// own working directory.
const PRISMA_DIR = __dirname;
const API_DIR = path.resolve(PRISMA_DIR, "..");
const TMP_DIR = os.tmpdir();
// DB-C04.2 — the one approved root for exclusively-owned, per-run disposable test
// environments (scripts/lib/runOwnedEnvironment.cjs). Never a fixed filename: every run gets
// its own exclusively-created subdirectory under here, named by suite then run id. Gitignored
// (see .gitignore's DB-C04 entry) and never a path any fixed-name database/upload entry below
// points into.
const TEST_RUNS_DIR = path.resolve(API_DIR, "test-runs");

function dbPath(name) {
  return path.resolve(PRISMA_DIR, name);
}
function uploadPath(name) {
  return path.resolve(TMP_DIR, name);
}

/**
 * @typedef {Object} EnvironmentDefinition
 * @property {string} id              - stable key (A..G), matches DB-C02.2's own lettering
 * @property {string} label
 * @property {string} purpose
 * @property {string[]} databasePaths - every canonical absolute database path this
 *                                       environment owns (may be empty for F, which has
 *                                       no fixed path, or G, which is unauthorized)
 * @property {string|null} databaseRoot - the approved parent directory new files in this
 *                                         environment must live directly inside, or null
 * @property {string[]} uploadPaths
 * @property {{initialize:boolean, read:boolean, write:boolean, cleanup:boolean}} permissions
 * @property {string|null} schemaIdentitySource - "initial_create.sql" or null
 * @property {string} status
 */

/** @type {Record<string, EnvironmentDefinition>} */
const ENVIRONMENTS = {
  A: {
    id: "A",
    label: "Preserved historical storage",
    purpose:
      "Superseded databases and backups kept only for the record. Never a target for " +
      "initialization, read-write fixture use, or cleanup.",
    databasePaths: [
      dbPath("security.test.sqlite"),
      dbPath("crm.security.test.sqlite"),
      dbPath("crm.security.v2.test.sqlite"),
      path.resolve(API_DIR, "..", "..", "backups", "local-dev", "dev.local.sqlite.bak-20261208"),
    ],
    databaseRoot: null,
    uploadPaths: [],
    permissions: { initialize: false, read: true, write: false, cleanup: false },
    schemaIdentitySource: null,
    status: "PRESERVED — read-only inspection permitted, nothing else.",
  },

  "A-LEGACY-ACTIVE": {
    id: "A-LEGACY-ACTIVE",
    label: "Pre-CRM-P0-DB legacy active environment",
    purpose:
      "The CURRENT dev.local.sqlite and its live WAL/SHM sidecars. DB-C07B cutover, round 2 " +
      "(2026-12-14): retired from ordinary writable use — `permissions.write` flipped to " +
      "`false` below, a registry-only change; `dev.local.sqlite` itself is untouched, still on " +
      "disk exactly as it was. `permissions.read` stays `true` (inspection still permitted). " +
      "Deliberately NOT mapped into environment B: the CRM-P0-DB strategy is a completely " +
      "fresh database with no migration, so this file and environment B's future path must " +
      "never alias each other. Reactivating write access is a separate, later, explicit owner " +
      "decision — never automatic (see this project's cutover runbook's failure-handling " +
      "section for the corresponding correction).",
    databasePaths: [dbPath("dev.local.sqlite")],
    databaseRoot: null,
    uploadPaths: [path.resolve(API_DIR, "uploads-local")],
    // 2026-12-19 OWNER AUTHORIZATION: write re-enabled for the upgraded legacy local database (owner instruction). Local development only; initialize/cleanup stay false.
    permissions: { initialize: false, read: true, write: true, cleanup: false },
    schemaIdentitySource: null,
    status: "RETIRED FROM ORDINARY WRITABLE USE — read-only inspection permitted; DEV-CRM-LOCAL is now the permanent target.",
  },

  B: {
    id: "B",
    label: "New persistent local CRM development environment",
    purpose:
      "The future permanent, configuration-only local development database, built fresh " +
      "from initial_create.sql with no historical migration, conversion, import, or " +
      "backfill. Deliberately given a DIFFERENT filename than the current legacy " +
      "dev.local.sqlite (A-LEGACY-ACTIVE) so the two can never be aliased or confused.",
    databasePaths: [dbPath("crm.local.sqlite")],
    databaseRoot: PRISMA_DIR,
    // DB-C07B preparation (2026-12-14): this previously reused A-LEGACY-ACTIVE's own
    // `uploads-local` path — a real aliasing gap flagged during DB-C07A's own review (two live
    // environments must never share one upload directory). Given its own distinct, never-yet-
    // created reserved path instead. Not created by this change — this environment's
    // permissions remain all-false, exactly as before.
    uploadPaths: [path.resolve(API_DIR, "uploads-crm-local-reserved")],
    permissions: { initialize: false, read: false, write: false, cleanup: false },
    schemaIdentitySource: "initial_create.sql",
    status:
      "PATH RESERVED ONLY. Actual creation is explicitly DB-C07 and NOT authorized by " +
      "DB-C02. All permissions false until that separate authorization. Distinct from the " +
      "separately reserved DEV-CRM-LOCAL environment below (different filename, no conflict) " +
      "— see DEV-CRM-LOCAL's own purpose text.",
  },

  "DEV-CRM-LOCAL": {
    id: "DEV-CRM-LOCAL",
    label: "Permanent local development database (DB-C07B/C07C target — preparation only)",
    purpose:
      "DB-C07B preparation (2026-12-14): the owner-chosen permanent canonical identity for the " +
      "future local development database, replacing A-LEGACY-ACTIVE once cutover actually " +
      "happens. Verified independently of environment B's own separate, longer-standing " +
      "'crm.local.sqlite' reservation — different filename, neither exists on disk today, " +
      "neither is a symlink/junction of the other; a real conflict was checked for and not " +
      "found. This entry exists so the STATIC-policy authorization code introduced this phase " +
      "(staticEnvironmentAuthorization.ts) has a real identity to validate against structurally " +
      "— it grants NO access: every `operations` flag below is false, and so are every ordinary " +
      "`permissions` flag, until a separate, later, explicit owner authorization for DB-C07B " +
      "itself. The database file and upload directory named below do not exist and are not " +
      "created by this entry's mere presence in the registry.",
    databasePaths: [dbPath("crm.dev.local.sqlite")],
    databaseRoot: PRISMA_DIR,
    uploadPaths: [path.resolve(API_DIR, "uploads-crm-dev")],
    permissions: { initialize: false, read: false, write: false, cleanup: false },
    diskSchemaCreateAuthorized: false,
    schemaIdentitySource: "initial_create.sql",
    policyType: "STATIC",
    // Per-operation authorization (staticEnvironmentAuthorization.ts) — independent of the
    // blanket `permissions` above and of each other. Real cutover (2026-12-14): step 8's schema
    // creation and step 12's configuration initialization both succeeded against
    // `crm.dev.local.sqlite`; each authorization (`schemaCreate`/`diskSchemaCreateAuthorized`,
    // then `configInit`) was disabled again immediately after its own step, not left enabled
    // "just in case". `permissions.cleanup` stayed `false` throughout, never set true. Every
    // operation is `false` until its own, later, separate step.
    operations: {
      schemaCreate: false,
      configInit: false,
      administratorProvisioning: false,
      startup: false,
      readOnly: false,
      backup: false,
    },
    status:
      "PATH RESERVED ONLY — structurally ineligible for disposable-test cleanup, automatic " +
      "recreation, or ordinary reset: `permissions.write=false`/`cleanup=false` already place " +
      "it inside `protectedDatabasePaths()`'s own protected set (that function returns every " +
      "environment NOT holding write+cleanup together), and it carries `policyType: \"STATIC\"` " +
      "with no `requiredSuite`, so no RUN_SCOPED run-owned lifecycle script (which only ever " +
      "addresses its own named suite under TEST_RUNS_DIR) can address it either. No operation " +
      "is authorized. Actual creation remains explicitly DB-C07B, not authorized by this phase.",
  },

  C: {
    id: "C",
    label: "Security regression test environment (RETIRED fixed-path target)",
    purpose:
      "Was the entity-isolation security suite's fixture database, recreated/reseeded per the " +
      "suite's own lifecycle. DB-C04 independent-review correction (critical finding 5): the " +
      "security suite now runs exclusively against its own dynamically-created run-owned " +
      "database under test-runs/security/ (see scripts/run-suite.cjs security, " +
      "vitest.security.fresh.config.ts). This fixed file is retired from ordinary " +
      "initialization/write/cleanup use and reclassified PRESERVED, exactly like environments " +
      "D/E/H — consistent with P0-R06 and the owner's permanent exclusion of this database from " +
      "writable testing (see vitest.security.config.ts's own superseding guard and " +
      "docs/06-planning/P0_RISK_REGISTER.md). The registry entry previously still claimed " +
      "initialize/write/cleanup=true for this path, which was stale and inconsistent with that " +
      "already-enforced policy; this corrects that inconsistency, it does not change what the " +
      "application actually does.",
    databasePaths: [dbPath("crm.security.v3.test.sqlite")],
    databaseRoot: PRISMA_DIR,
    uploadPaths: [uploadPath("testron-security-test-uploads")],
    permissions: { initialize: false, read: true, write: false, cleanup: false },
    schemaIdentitySource: "initial_create.sql",
    status: "PRESERVED — read-only inspection permitted, nothing else. See purpose above.",
  },

  "C-UNIT": {
    id: "C-UNIT",
    label: "General unit-test environment",
    purpose:
      "apps/api's default vitest config (no DATABASE_URL — these tests do not open a real " +
      "database). Upload root only, for any test that touches document storage.",
    databasePaths: [],
    databaseRoot: null,
    uploadPaths: [uploadPath("testron-upload-tests")],
    permissions: { initialize: false, read: false, write: false, cleanup: true },
    schemaIdentitySource: null,
    status: "RUN-OWNED (upload root only).",
  },

  D: {
    id: "D",
    label: "DB-B foundation and independent-connection concurrency environment (RETIRED from writable use)",
    purpose:
      "Was the DB-B suite's own disposable fixture database, recreated on every run. DB-C04 §6: " +
      "DB-B now runs against its own dynamically-created run-owned database under test-runs/dbb/ " +
      "(see scripts/run-suite.cjs dbb); this fixed file is retired from ordinary writable use and " +
      "reclassified as preserved verification evidence, exactly like environment C's databases. " +
      "scripts/recreate-db-b-test-database.cjs now refuses to run rather than touching this file.",
    databasePaths: [dbPath("crm.security.db-b.test.sqlite")],
    databaseRoot: PRISMA_DIR,
    uploadPaths: [uploadPath("testron-db-b-test-uploads")],
    permissions: { initialize: false, read: true, write: false, cleanup: false },
    schemaIdentitySource: "initial_create.sql",
    status: "PRESERVED — read-only inspection permitted, nothing else. See purpose above.",
  },

  E: {
    id: "E",
    label: "DB-C foundation verification environment (RETIRED from writable use)",
    purpose:
      "Was the DB-C00 and DB-C01 suites' own disposable fixture databases, recreated on every " +
      "run. DB-C04 §6: both suites now run against their own dynamically-created run-owned " +
      "databases under test-runs/dbc00/ and test-runs/dbc01/ respectively (see " +
      "scripts/run-suite.cjs dbc00 / scripts/run-dbc01-test.cjs); these fixed files are retired " +
      "from ordinary writable use and reclassified as preserved verification evidence. " +
      "scripts/recreate-db-c00-test-database.cjs and recreate-db-c01-test-database.cjs now " +
      "refuse to run rather than touching these files.",
    databasePaths: [dbPath("crm.security.db-c00.test.sqlite"), dbPath("crm.security.db-c01.test.sqlite")],
    databaseRoot: PRISMA_DIR,
    uploadPaths: [uploadPath("testron-db-c00-test-uploads"), uploadPath("testron-db-c01-test-uploads")],
    permissions: { initialize: false, read: true, write: false, cleanup: false },
    schemaIdentitySource: "initial_create.sql",
    status: "PRESERVED — read-only inspection permitted, nothing else. See purpose above.",
  },

  F: {
    id: "F",
    label: "Temporary schema-generation and verification environment",
    purpose:
      "create_database.sh's own independent reference database, built fresh inside its own " +
      "mktemp -d directory purely to compute the expected schema fingerprint. Never a fixed " +
      "path — a new exclusively-owned temp directory every invocation, always removed after.",
    databasePaths: [],
    databaseRoot: TMP_DIR,
    uploadPaths: [],
    permissions: { initialize: true, read: true, write: true, cleanup: true },
    schemaIdentitySource: "initial_create.sql",
    status: "EPHEMERAL, RUN-OWNED — exists only for the duration of one acceptance-gate run.",
  },

  G: {
    id: "G",
    label: "Future production environment",
    purpose: "Not defined. Remains unauthorized.",
    databasePaths: [],
    databaseRoot: null,
    uploadPaths: [],
    permissions: { initialize: false, read: false, write: false, cleanup: false },
    schemaIdentitySource: null,
    status: "NOT AUTHORIZED. No path, no credentials, no access of any kind exist here.",
  },

  H: {
    id: "H",
    label: "DB-C03 fail-closed startup-gate verification environment (RETIRED fixed-path target)",
    purpose:
      "DB-C04 final architecture resolution: was an exclusively-owned, disposable fixture " +
      "database for exercising startupDatabaseGate.ts end-to-end via a fixed, enumerable path " +
      "and STARTUP_ENVIRONMENT_ID='H'. The owner declined a permanent exemption for this fixed- " +
      "path model; DB-C03 now authorizes through environment H-RUNSCOPED instead (see below). " +
      "This fixed file is retired from ordinary writable use and reclassified as preserved " +
      "verification evidence, exactly like environments D/E. " +
      "scripts/recreate-db-c03-test-database.cjs now refuses to run rather than touching it.",
    databasePaths: [dbPath("crm.dbc03.startup-gate.test.sqlite")],
    databaseRoot: PRISMA_DIR,
    uploadPaths: [uploadPath("testron-dbc03-startup-gate-test-uploads")],
    permissions: { initialize: false, read: true, write: false, cleanup: false },
    schemaIdentitySource: "initial_create.sql",
    policyType: "STATIC",
    status: "PRESERVED — read-only inspection permitted, nothing else. See purpose above.",
  },

  "H-RUNSCOPED": {
    id: "H-RUNSCOPED",
    label: "DB-C03 fail-closed startup-gate verification environment (run-scoped)",
    purpose:
      "DB-C04 final architecture resolution §3B — the disposable startup-gate verification " +
      "database for DB-C03, now authorized as a RUN-SCOPED registered test environment rather " +
      "than a fixed, enumerable path: an exact database belonging to one exclusively-created run " +
      "directory under TEST_RUNS_DIR, owned by the one suite purpose 'dbc03startup', verified via " +
      "the existing testRunEnvironment.ts ownership mechanism (OWNER.json marker) — never an " +
      "arbitrary environment variable or caller-supplied path. No fixed databasePaths entry " +
      "exists for this environment; its actual path is established per-run and verified in " +
      "src/lib/startupDatabaseGate.ts via assertRunOwnedDatabaseConfigured('dbc03startup').",
    databasePaths: [],
    databaseRoot: TEST_RUNS_DIR,
    uploadPaths: [],
    permissions: { initialize: true, read: true, write: true, cleanup: true },
    schemaIdentitySource: "initial_create.sql",
    policyType: "RUN_SCOPED",
    requiredSuite: "dbc03startup",
    status: "RUN-SCOPED — authorized per-run via scripts/run-suite.cjs dbc03startup, never a fixed path.",
  },

  "DBC07B-TEST-FIXTURE": {
    id: "DBC07B-TEST-FIXTURE",
    label: "STATIC-policy authorization test fixture (DB-C07B preparation) — NEVER a real target",
    purpose:
      "DB-C07B preparation (2026-12-14): `staticEnvironmentAuthorization.ts`'s own test suite " +
      "needs a genuine, registry-recognized STATIC environment to exercise the full " +
      "`validateDatabaseUrl`/`validateUploadRoot` path (which look the target up in THIS real " +
      "registry, not a synthetic object a test could construct standalone) — without ever " +
      "touching the real `DEV-CRM-LOCAL` entry's own `operations` flags or creating its real " +
      "database/upload paths. Its own path lives under TEST_RUNS_DIR (already gitignored, " +
      "already the one approved root for disposable test artifacts) so it is disposable like " +
      "every other run-owned fixture, even though it is addressed as a fixed STATIC path rather " +
      "than through the run-ownership marker mechanism. No application code, startup path, or " +
      "CLI ever references this id — only this one test file does, and only by mutating its " +
      "`operations` flags in-memory for the duration of one test, never writing this file back " +
      "to disk. Its database path is a direct child of PRISMA_DIR (not TEST_RUNS_DIR) because " +
      "`create_database.sh` itself requires that of every target it creates — exactly the " +
      "constraint `initializeStaticEnvironmentSchema()` is itself tested against; its own test " +
      "runner (scripts/run-dbc07b-test.cjs) deletes this one file before and after every run.",
    databasePaths: [dbPath("dbc07b-test-fixture.sqlite")],
    databaseRoot: PRISMA_DIR,
    uploadPaths: [path.resolve(TEST_RUNS_DIR, "dbc07b-static-fixture", "uploads")],
    // DB-C07B checkpoint correction — `cleanup` is now `false`, permanently, same as every
    // blanket permission except where the TS-level per-operation check explicitly bypasses the
    // blanket model (`skipBlanketWritePermissionCheck`, always set by
    // `assertStaticEnvironmentAuthorizedFor`). This fixture no longer needs, and no longer
    // carries, cleanup/destructive authorization just to let `create_database.sh` create its
    // schema — `diskSchemaCreateAuthorized` below (consulted via the new, narrowly-scoped
    // `createOnlyAuthorizedPaths()`) is the one on-disk flag that does that, and it grants
    // create-only access, never cleanup/overwrite/delete access. It is on-disk and permanent
    // (not in-memory, not per-test) for the same reason the old all-true `permissions` was:
    // `create_database.sh` spawns a genuinely separate process that re-reads this file fresh
    // from disk, so an in-memory test mutation can never reach it. The per-operation
    // `operations` map below — mutated in-memory, per test, never written back to disk — remains
    // the real, in-process authorization `assertStaticEnvironmentAuthorized` actually checks for
    // every operation, schema creation included; `diskSchemaCreateAuthorized` only ever affects
    // whether the external bash script will agree to touch this path, nothing about this
    // phase's own TypeScript-level authorization.
    permissions: { initialize: false, read: false, write: false, cleanup: false },
    diskSchemaCreateAuthorized: true,
    schemaIdentitySource: "initial_create.sql",
    policyType: "STATIC",
    operations: {
      schemaCreate: false,
      configInit: false,
      administratorProvisioning: false,
      startup: false,
      readOnly: false,
      backup: false,
    },
    status: "TEST FIXTURE ONLY — never used by application code, startup, or the CLI.",
  },
};

/** Every absolute database path this registry knows about, across every environment. */
function allKnownDatabasePaths() {
  return Object.values(ENVIRONMENTS).flatMap((env) => env.databasePaths);
}

/** Absolute database paths that must never be initialized, overwritten, or cleaned up by
 *  an ordinary run — i.e. every environment that does not have cleanup+write permission. */
function protectedDatabasePaths() {
  return Object.values(ENVIRONMENTS)
    .filter((env) => !(env.permissions.write && env.permissions.cleanup))
    .flatMap((env) => env.databasePaths);
}

function findEnvironmentForPath(absolutePath) {
  const lower = path.resolve(absolutePath).toLowerCase();
  return (
    Object.values(ENVIRONMENTS).find((env) => env.databasePaths.some((p) => p.toLowerCase() === lower)) ?? null
  );
}

/**
 * DB-C07B checkpoint correction — absolute database paths explicitly authorized for INITIAL
 * SCHEMA CREATION ONLY, via a dedicated on-disk flag (`diskSchemaCreateAuthorized`) that is
 * deliberately independent of `permissions.write`/`permissions.cleanup`/`permissions.initialize`
 * and of the in-process `operations.schemaCreate` per-call gate. This exists because
 * `create_database.sh` spawns a genuinely separate `node` process that re-reads THIS FILE fresh
 * from disk — an in-memory test mutation of `operations` (or of `permissions`) in the calling
 * process's own copy of this module can never reach that child process, so whatever actually
 * lets the script proceed must be a real, on-disk value at invocation time. Previously, the only
 * on-disk lever available to escape `protectedDatabasePaths()`'s `write && cleanup` requirement
 * was to set BOTH flags true — which would have meant the real `DEV-CRM-LOCAL` environment
 * needing a (however momentary) `cleanup: true` just to create its own schema, conflating
 * "create a brand-new, empty, authoritative database" with "may delete/overwrite/clean up this
 * path," which are never the same authorization. `createOnlyAuthorizedPaths()` is consulted by
 * `create_database.sh` as an explicit, narrow exception to `protectedDatabasePaths()`'s own
 * refusal — a path on this list is creatable (and ONLY creatable: every other refusal in that
 * script, including "target must not already exist," is completely unchanged) without ever
 * needing `cleanup: true`. `DEV-CRM-LOCAL` itself has `diskSchemaCreateAuthorized` unset
 * (falsy) today — this function returns nothing for it until a future, separate, explicit
 * cutover step sets it, used only for the single `create_database.sh` invocation that creates
 * its schema, then unset again immediately afterward.
 */
function createOnlyAuthorizedPaths() {
  return Object.values(ENVIRONMENTS)
    .filter((env) => env.diskSchemaCreateAuthorized === true)
    .flatMap((env) => env.databasePaths);
}

module.exports = {
  PRISMA_DIR,
  API_DIR,
  TEST_RUNS_DIR,
  ENVIRONMENTS,
  allKnownDatabasePaths,
  protectedDatabasePaths,
  createOnlyAuthorizedPaths,
  findEnvironmentForPath,
};

// --- CLI, for Bash consumption (`node environmentRegistry.cjs <command> [...args]`) ---
// Kept deliberately tiny: each command prints plain text/lines, nothing bash needs a JSON
// parser for.
if (require.main === module) {
  const [command, ...args] = process.argv.slice(2);
  switch (command) {
    case "list":
      for (const env of Object.values(ENVIRONMENTS)) console.log(`${env.id}\t${env.label}`);
      break;
    case "protected-paths":
      for (const p of protectedDatabasePaths()) console.log(p);
      break;
    case "authorize-verification": {
      // Use the same operation, exact upload root and filesystem checks as static:verify-config.
      const target = args[0];
      const env = target && path.isAbsolute(target) && findEnvironmentForPath(target);
      if (args.length !== 1 || !env || env.uploadPaths.length !== 1) {
        console.error("REFUSED: verification requires one registered absolute target.");
        process.exit(1);
      }
      process.env.DATABASE_URL = "file:" + encodeURIComponent(target);
      process.env.UPLOAD_ROOT = env.uploadPaths[0];
      const { tsImport } = require("tsx/esm/api");
      tsImport("../src/lib/staticEnvironmentAuthorization.ts", require("node:url").pathToFileURL(__filename).href)
        .then(({ assertStaticEnvironmentAuthorized }) => {
          const result = assertStaticEnvironmentAuthorized(env.id, "readOnly");
          if (path.resolve(target) !== result.databasePath) throw new Error("Verification target mismatch");
          console.log("AUTHORIZED_READ_ONLY");
        })
        .catch((error) => {
          console.error("REFUSED:", error.message);
          process.exitCode = 1;
        });
      break;
    }
    case "create-only-paths":
      for (const p of createOnlyAuthorizedPaths()) console.log(p);
      break;
    case "known-paths":
      for (const p of allKnownDatabasePaths()) console.log(p);
      break;
    case "env-for-path": {
      const env = findEnvironmentForPath(args[0] ?? "");
      console.log(env ? env.id : "UNKNOWN");
      break;
    }
    case "db-paths": {
      const env = ENVIRONMENTS[args[0]];
      if (!env) {
        console.error(`Unknown environment id: ${args[0]}`);
        process.exit(1);
      }
      for (const p of env.databasePaths) console.log(p);
      break;
    }
    default:
      console.error(
        "Usage: node environmentRegistry.cjs <list|protected-paths|authorize-verification <path>|known-paths|env-for-path <path>|db-paths <envId>>",
      );
      process.exit(1);
  }
}

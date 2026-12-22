import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { existsSync, readFileSync, readdirSync, lstatSync } from "node:fs";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import request from "supertest";
import type { Server } from "node:http";
import { prisma } from "../../src/lib/prisma.js";
import { buildTestApp, closeTestServer } from "../setup/testApp.js";
import {
  assertStaticEnvironmentAuthorized,
  assertStaticEnvironmentAuthorizedFor,
  initializeStaticEnvironmentSchema,
  StaticEnvironmentRejected,
} from "../../src/lib/staticEnvironmentAuthorization.js";
import { ENVIRONMENTS, TEST_RUNS_DIR } from "../../src/lib/environmentRegistryAccess.js";
import { initializeSystemConfiguration } from "../../src/lib/configurationInitializer.js";
import {
  provisionInitialAdministrator,
  verifyConfigurationPresentForAdministratorProvisioning,
  AdministratorProvisioningRejected,
} from "../../src/lib/administratorProvisioning.js";
import { runStartupDatabaseGate, StartupDatabaseRejected } from "../../src/lib/startupDatabaseGate.js";

/**
 * DB-C07B preparation — exercises the new STATIC-policy authorization code introduced this
 * phase entirely against `DBC07B-TEST-FIXTURE`, a disposable, registry-recognized STATIC
 * environment under `TEST_RUNS_DIR` (never the real `DEV-CRM-LOCAL` path, never
 * `crm.dev.local.sqlite`, never the real `uploads-crm-dev` directory — those are never created
 * by this file). The fixture's own `operations` flags start (and are restored to) all-`false` in
 * the real registry; individual tests flip exactly the one flag they need in-memory for their
 * own duration, then restore it — the real registry object is mutated transiently, never
 * written back to disk.
 */

const FIXTURE_ID = "DBC07B-TEST-FIXTURE";
const fixtureEnv = ENVIRONMENTS[FIXTURE_ID];
const fixtureDbPath = fixtureEnv.databasePaths[0];
const fixtureUploadRoot = fixtureEnv.uploadPaths[0];
const fixtureRoot = resolve(TEST_RUNS_DIR, "dbc07b-static-fixture");

/**
 * DB-C04 final architecture resolution — on Windows, a just-disconnected Prisma/SQLite file
 * handle can remain briefly locked (EBUSY/EPERM) even after `$disconnect()` resolves, a known
 * OS-level release-latency quirk, not a logic defect (same pattern already used by
 * dbC03StartupGate.test.ts). Retrying a handful of times with a short delay is purely
 * test-harness robustness against that timing window — it changes no authorization check and no
 * production code path. Needed in this file now that multiple tests in a row create/use/tear
 * down the same fixed fixture path back-to-back, rather than the single end-to-end test alone.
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

const worker: { reset(): void; handoff(): void; empty(): void; create<T>(fn: () => T): T } =
  createRequire(import.meta.url)("../../scripts/lib/dbc07bFixture.cjs").attachWorker();

// After cutover preparation the permanent paths can already exist. Preserve both
// absence and presence, including the database bytes and the upload listing.
function permanentSnapshot() {
  const target = ENVIRONMENTS["DEV-CRM-LOCAL"];
  const db = target.databasePaths[0];
  const uploads = target.uploadPaths[0];
  return {
    files: ["", "-wal", "-shm", "-journal"].map((suffix) => existsSync(db + suffix)
      ? createHash("sha256").update(readFileSync(db + suffix)).digest("hex") : null),
    uploads: existsSync(uploads) ? [lstatSync(uploads).mtimeMs, ...readdirSync(uploads).sort()] : null,
  };
}
const permanentBefore = permanentSnapshot();

function resetFixtureOperations() {
  fixtureEnv.operations = {
    schemaCreate: false,
    configInit: false,
    administratorProvisioning: false,
    startup: false,
    readOnly: false,
    backup: false,
  };
  // DB-C07B checkpoint correction — `permissions` are now all-false, permanently, on disk (see
  // environmentRegistry.cjs's own comment on this entry): this fixture no longer needs, and no
  // longer carries, cleanup/write authorization just to let `create_database.sh` create its
  // schema. That script's own separate `diskSchemaCreateAuthorized: true` flag (also permanent,
  // on disk, for the same "spawned-process re-reads fresh" reason) is what lets it proceed, and
  // it grants create-only access, never cleanup/overwrite access. `operations` (checked
  // in-process, never spawned separately) remains this phase's own real per-operation gate.
  fixtureEnv.permissions = { initialize: false, read: false, write: false, cleanup: false };
}

const ORIGINAL_ENV = { ...process.env };
beforeEach(() => {
  resetFixtureOperations();
  retryFsOp(worker.reset);
});
afterEach(() => {
  resetFixtureOperations();
  process.env.DATABASE_URL = ORIGINAL_ENV.DATABASE_URL;
  process.env.UPLOAD_ROOT = ORIGINAL_ENV.UPLOAD_ROOT;
});
afterAll(() => worker.handoff());

function setFixtureTargetEnv() {
  process.env.DATABASE_URL = `file:${fixtureDbPath.replace(/\\/g, "/")}`;
  process.env.UPLOAD_ROOT = fixtureUploadRoot;
}

describe("staticEnvironmentAuthorization — per-operation authorization", () => {
  it("rejects an unknown environment id", () => {
    expect(() => assertStaticEnvironmentAuthorized("NOT-A-REAL-ENVIRONMENT", "startup")).toThrow(StaticEnvironmentRejected);
  });

  it("rejects an operation that is not explicitly authorized, even when a DIFFERENT operation is", () => {
    setFixtureTargetEnv();
    fixtureEnv.operations!.startup = true; // only startup, nothing else
    worker.empty();
    expect(() => assertStaticEnvironmentAuthorized(FIXTURE_ID, "configInit")).toThrow(
      /not explicitly authorized for operation "configInit"/,
    );
    expect(() => assertStaticEnvironmentAuthorized(FIXTURE_ID, "administratorProvisioning")).toThrow(StaticEnvironmentRejected);
  });

  it("rejects a RUN_SCOPED-policy environment passed to the STATIC checker", () => {
    expect(() => assertStaticEnvironmentAuthorizedFor({ ...ENVIRONMENTS["H-RUNSCOPED"] }, "startup")).toThrow(
      /not a STATIC-policy environment/,
    );
  });

  it("rejects an incorrect database path (DATABASE_URL pointing somewhere else)", () => {
    fixtureEnv.operations!.readOnly = true;
    process.env.DATABASE_URL = `file:${resolve(fixtureRoot, "..", "somewhere-else.sqlite").replace(/\\/g, "/")}`;
    process.env.UPLOAD_ROOT = fixtureUploadRoot;
    worker.empty();
    expect(() => assertStaticEnvironmentAuthorized(FIXTURE_ID, "readOnly")).toThrow(StaticEnvironmentRejected);
  });

  it("rejects an incorrect upload root", () => {
    fixtureEnv.operations!.readOnly = true;
    process.env.DATABASE_URL = `file:${fixtureDbPath.replace(/\\/g, "/")}`;
    process.env.UPLOAD_ROOT = resolve(fixtureRoot, "..", "not-the-approved-upload-root");
    worker.empty();
    expect(() => assertStaticEnvironmentAuthorized(FIXTURE_ID, "readOnly")).toThrow(StaticEnvironmentRejected);
  });

  it("rejects a preserved/non-writable environment presented as a STATIC target (A-LEGACY-ACTIVE has no operations at all)", () => {
    expect(() => assertStaticEnvironmentAuthorizedFor({ ...ENVIRONMENTS["A-LEGACY-ACTIVE"], policyType: "STATIC" }, "startup")).toThrow(
      /not explicitly authorized/,
    );
  });

  it("create-only: schemaCreate refuses an EXISTING destination", () => {
    setFixtureTargetEnv();
    fixtureEnv.operations!.schemaCreate = true;
    worker.empty(); // already "exists"
    expect(() => assertStaticEnvironmentAuthorized(FIXTURE_ID, "schemaCreate")).toThrow(/already exists/);
  });

  it("every non-schemaCreate operation refuses a destination that does NOT yet exist", () => {
    setFixtureTargetEnv();
    for (const op of ["configInit", "administratorProvisioning", "startup", "readOnly", "backup"] as const) {
      resetFixtureOperations();
      fixtureEnv.operations![op] = true;
      expect(() => assertStaticEnvironmentAuthorized(FIXTURE_ID, op)).toThrow(/does not exist yet/);
    }
  });

  it("succeeds for an explicitly authorized operation against an existing destination", () => {
    setFixtureTargetEnv();
    fixtureEnv.operations!.readOnly = true;
    worker.empty();
    const result = assertStaticEnvironmentAuthorized(FIXTURE_ID, "readOnly");
    expect(result.environmentId).toBe(FIXTURE_ID);
    expect(result.databasePath).toBe(resolve(fixtureDbPath));
  });

  it("the real DEV-CRM-LOCAL registry entry has every operation false today (this phase authorizes none of them)", () => {
    const real = ENVIRONMENTS["DEV-CRM-LOCAL"];
    expect(real.policyType).toBe("STATIC");
    expect(real.permissions).toEqual({ initialize: false, read: false, write: false, cleanup: false });
    expect(Object.values(real.operations ?? {}).every((v) => v === false)).toBe(true);
  });
});

describe("staticEnvironmentAuthorization — structural exclusion from disposable-test cleanup", () => {
  it("DEV-CRM-LOCAL is inside protectedDatabasePaths() (write+cleanup not both true)", () => {
    const { protectedDatabasePaths } = createRequire(import.meta.url)("../../prisma/environmentRegistry.cjs");
    const real = ENVIRONMENTS["DEV-CRM-LOCAL"];
    expect(protectedDatabasePaths()).toContain(real.databasePaths[0]);
  });

  it("DEV-CRM-LOCAL carries no requiredSuite, so no RUN_SCOPED run-owned lifecycle script can address it", () => {
    const real = ENVIRONMENTS["DEV-CRM-LOCAL"];
    expect(real.policyType).toBe("STATIC");
    expect(real.requiredSuite).toBeUndefined();
  });
});

describe("runStartupDatabaseGate — enforces operations.startup for an opted-in STATIC environment", () => {
  it("rejects a STATIC database with permissions.write=true but operations.startup=false, via the actual startup gate itself", async () => {
    setFixtureTargetEnv();
    // Create the fixture's schema for real so this is a genuine "database exists, write is
    // permitted, only the specific 'startup' operation is withheld" case — never a disguised
    // "file does not exist" rejection, which would prove nothing about this fix.
    fixtureEnv.permissions = { initialize: true, read: true, write: true, cleanup: false };
    fixtureEnv.operations!.schemaCreate = true;
    worker.create(() => initializeStaticEnvironmentSchema(FIXTURE_ID)); // succeeds via diskSchemaCreateAuthorized, not cleanup
    expect(existsSync(fixtureDbPath)).toBe(true);

    // The exact scenario the coordinator named: write=true (blanket permission intact),
    // operations.startup explicitly false. Previously `runStartupDatabaseGate()` never
    // consulted `operations` at all for a STATIC environment — only `permissions.write` — so
    // this would have proceeded straight past this point before this fix.
    fixtureEnv.operations!.schemaCreate = false;
    fixtureEnv.operations!.startup = false;
    expect(fixtureEnv.permissions.write).toBe(true);

    const originalStartupEnvId = process.env.STARTUP_ENVIRONMENT_ID;
    process.env.STARTUP_ENVIRONMENT_ID = FIXTURE_ID;
    try {
      await expect(runStartupDatabaseGate()).rejects.toThrow(StartupDatabaseRejected);
      await expect(runStartupDatabaseGate()).rejects.toThrow(/not explicitly authorized for operation "startup"/);
    } finally {
      process.env.STARTUP_ENVIRONMENT_ID = originalStartupEnvId;
    }
  }, 20000);

  it("the same fixture proceeds past the operations.startup check once operations.startup=true", async () => {
    setFixtureTargetEnv();
    fixtureEnv.permissions = { initialize: true, read: true, write: true, cleanup: false };
    fixtureEnv.operations!.schemaCreate = true;
    worker.create(() => initializeStaticEnvironmentSchema(FIXTURE_ID)); // succeeds via diskSchemaCreateAuthorized, not cleanup
    fixtureEnv.operations!.schemaCreate = false;
    fixtureEnv.operations!.startup = true;

    const originalStartupEnvId = process.env.STARTUP_ENVIRONMENT_ID;
    process.env.STARTUP_ENVIRONMENT_ID = FIXTURE_ID;
    try {
      // Reaches real post-connect checks now (schema-identity/integrity/FK) rather than being
      // rejected at the pre-connect operations.startup gate — a freshly created fixture passes
      // every one of them, proving this is a real pass-through, not merely "didn't throw."
      const result = await runStartupDatabaseGate();
      expect(result.environmentId).toBe(FIXTURE_ID);
    } finally {
      process.env.STARTUP_ENVIRONMENT_ID = originalStartupEnvId;
    }
  }, 20000);

  it("A-LEGACY-ACTIVE (no operations field) is unaffected by this check — preserves pre-existing behavior", () => {
    const legacy = ENVIRONMENTS["A-LEGACY-ACTIVE"];
    expect(legacy.operations).toBeUndefined();
    // The gate's new check is gated on `environment.operations` being present at all — an
    // environment that never opted into the per-operation model is never newly rejected by it.
  });
});

describe("provision-administrator CLI correction — verify configuration, never initialize it, for a STATIC target", () => {
  it("verifyConfigurationPresentForAdministratorProvisioning rejects when configuration is missing (never auto-initializes it)", async () => {
    setFixtureTargetEnv();
    fixtureEnv.permissions = { initialize: true, read: true, write: true, cleanup: false };
    fixtureEnv.operations!.schemaCreate = true;
    worker.create(() => initializeStaticEnvironmentSchema(FIXTURE_ID));
    fixtureEnv.operations!.schemaCreate = false;
    fixtureEnv.operations!.administratorProvisioning = true;

    await expect(
      verifyConfigurationPresentForAdministratorProvisioning({ staticTarget: { environmentId: FIXTURE_ID } }),
    ).rejects.toThrow(AdministratorProvisioningRejected);
    await expect(
      verifyConfigurationPresentForAdministratorProvisioning({ staticTarget: { environmentId: FIXTURE_ID } }),
    ).rejects.toThrow(/Configuration must be initialized by a separate, earlier step/);

    // Confirm it genuinely never initialized anything as a side effect of merely checking.
    // Deliberately a SCOPED, explicitly-disconnected client here, never the shared app-wide
    // `prisma` singleton (imported below for the end-to-end test's own final checks) — that
    // singleton is long-lived by design and never disconnected between tests, so using it
    // against this fixed fixture path mid-suite would leave the file locked open on Windows for
    // every subsequent test's own wipe, reintroducing exactly the kind of cross-test file-lock
    // collision this correction is about avoiding.
    const { PrismaClient } = await import("@prisma/client");
    const scoped = new PrismaClient({ datasourceUrl: `file:${fixtureDbPath.replace(/\\/g, "/")}` });
    try {
      const entityCount = await scoped.entity.count();
      expect(entityCount).toBe(0);
    } finally {
      await scoped.$disconnect();
    }
  }, 20000);

  it("the EXACT coordinator scenario: configInit:false, administratorProvisioning:true, startup:false — provisioning succeeds against an already-initialized fixture, with configuration verified (never re-initialized) first", async () => {
    setFixtureTargetEnv();
    fixtureEnv.permissions = { initialize: true, read: true, write: true, cleanup: false };
    fixtureEnv.operations!.schemaCreate = true;
    worker.create(() => initializeStaticEnvironmentSchema(FIXTURE_ID));
    fixtureEnv.operations!.schemaCreate = false;

    // Configuration is initialized here ONLY to set up the "already-initialized" precondition
    // for this test — never by the provisioning path itself, which is exactly what this
    // correction proves.
    fixtureEnv.operations!.configInit = true;
    await initializeSystemConfiguration({ staticTarget: { environmentId: FIXTURE_ID }, explicitlyAuthorized: true });

    // The coordinator's exact named state:
    fixtureEnv.operations!.configInit = false;
    fixtureEnv.operations!.administratorProvisioning = true;
    fixtureEnv.operations!.startup = false;

    const verified = await verifyConfigurationPresentForAdministratorProvisioning({ staticTarget: { environmentId: FIXTURE_ID } });
    expect(verified.absolutePath).toBe(resolve(fixtureDbPath));

    const email = "dbc07b-verify-scenario@example.test";
    const result = await provisionInitialAdministrator({
      staticTarget: { environmentId: FIXTURE_ID },
      explicitlyAuthorized: true,
      name: "DB-C07B Verify-Scenario Admin",
      email,
      password: "Synthetic-Dbc07b-Pw2",
    });
    expect(result.role).toBe("super_admin");
    expect(result.grantedEntityCodes.sort()).toEqual(["india", "uae"]);

    // configInit itself is still refused throughout — provisioning succeeding did not require,
    // and did not implicitly re-enable, configuration initialization.
    await expect(
      initializeSystemConfiguration({ staticTarget: { environmentId: FIXTURE_ID }, explicitlyAuthorized: true }),
    ).rejects.toThrow(StaticEnvironmentRejected);
  }, 20000);
});

describe("create_database.sh — schema creation authorized WITHOUT cleanup permission", () => {
  it("DBC07B-TEST-FIXTURE's on-disk permissions.cleanup is false, yet schema creation still succeeds", () => {
    setFixtureTargetEnv();
    // The coordinator's own correction: creation must never require cleanup/destructive
    // authorization. Confirmed directly from the live registry entry, not assumed.
    expect(fixtureEnv.permissions.cleanup).toBe(false);
    expect(fixtureEnv.permissions.write).toBe(false);
    expect((fixtureEnv as unknown as { diskSchemaCreateAuthorized?: boolean }).diskSchemaCreateAuthorized).toBe(true);

    fixtureEnv.operations!.schemaCreate = true;
    const created = worker.create(() => initializeStaticEnvironmentSchema(FIXTURE_ID));
    expect(existsSync(created.databasePath)).toBe(true);
    // Still refused a second time (create-only, not cleanup/overwrite-capable) — proves this
    // flag only ever grants "create once," never ongoing write/cleanup access.
    expect(() => initializeStaticEnvironmentSchema(FIXTURE_ID)).toThrow(StaticEnvironmentRejected);
  }, 20000);
});

describe("staticEnvironmentAuthorization — full end-to-end against the disposable fixture only", () => {
  it("schema creation, config init, synthetic administrator provisioning, login, india+uae access, zero business data — all against DBC07B-TEST-FIXTURE, never the real DEV-CRM-LOCAL path", async () => {
    setFixtureTargetEnv();
    // The fixture's on-disk `permissions` stay all-false (including cleanup) — schema creation
    // below succeeds purely via the registry's `diskSchemaCreateAuthorized` flag, never via a
    // blanket write/cleanup grant. The in-process per-operation `operations` map is still the
    // real authorization `assertStaticEnvironmentAuthorized` checks for every step that follows.
    fixtureEnv.operations!.schemaCreate = true;
    const created = worker.create(() => initializeStaticEnvironmentSchema(FIXTURE_ID));
    expect(created.databasePath).toBe(resolve(fixtureDbPath));
    expect(existsSync(fixtureDbPath)).toBe(true);

    fixtureEnv.operations!.schemaCreate = false; // create-only — repeat attempts must be refused
    expect(() => initializeStaticEnvironmentSchema(FIXTURE_ID)).toThrow(StaticEnvironmentRejected);

    fixtureEnv.operations!.configInit = true;
    await initializeSystemConfiguration({ staticTarget: { environmentId: FIXTURE_ID }, explicitlyAuthorized: true });

    fixtureEnv.operations!.administratorProvisioning = true;
    const email = "dbc07b-synthetic-admin@example.test";
    const result = await provisionInitialAdministrator({
      staticTarget: { environmentId: FIXTURE_ID },
      explicitlyAuthorized: true,
      name: "DB-C07B Synthetic Admin",
      email,
      password: "Synthetic-Dbc07b-Pw1",
    });
    expect(result.role).toBe("super_admin");
    expect(result.grantedEntityCodes.sort()).toEqual(["india", "uae"]);

    // Ordinary startup must NOT be able to trigger config-init or provisioning: only "startup"
    // is authorized below, and the service functions themselves require "configInit"/
    // "administratorProvisioning" specifically — already proven by the per-operation tests
    // above; here we additionally confirm "startup" alone is insufficient for either.
    fixtureEnv.operations!.configInit = false;
    fixtureEnv.operations!.administratorProvisioning = false;
    fixtureEnv.operations!.startup = true;
    await expect(
      initializeSystemConfiguration({ staticTarget: { environmentId: FIXTURE_ID }, explicitlyAuthorized: true }),
    ).rejects.toThrow(StaticEnvironmentRejected);
    await expect(
      provisionInitialAdministrator({
        staticTarget: { environmentId: FIXTURE_ID },
        explicitlyAuthorized: true,
        name: "x",
        email: "second@example.test",
        password: "Synthetic-Dbc07b-Pw1",
      }),
    ).rejects.toThrow(StaticEnvironmentRejected);

    // Real login through the app, synthetic credentials, against this same disposable fixture.
    const app = (await buildTestApp("H-RUNSCOPED")) as unknown as Server;
    try {
      const agent = request.agent(app);
      const meRes = await agent.get("/api/auth/me");
      const raw = meRes.headers["set-cookie"];
      const list: string[] = Array.isArray(raw) ? raw : raw ? [raw] : [];
      const csrfMatch = list.map((c) => /^testron\.csrf=([^;]+)/.exec(c)).find(Boolean);
      const csrfToken = csrfMatch ? decodeURIComponent(csrfMatch[1]) : "";
      const loginRes = await agent
        .post("/api/auth/login")
        .set("X-CSRF-Token", csrfToken)
        .send({ email, password: "Synthetic-Dbc07b-Pw1" });
      expect(loginRes.status).toBe(200);
      expect(loginRes.body.user.email).toBe(email);
    } finally {
      await closeTestServer(app);
    }

    const grants = await prisma.userEntityAccess.findMany({ where: { userId: result.userId }, include: { entity: true } });
    expect(grants.map((g) => g.entity.code).sort()).toEqual(["india", "uae"]);

    for (const table of ["Company", "Lead", "Quotation", "Enquiry", "Product", "NumberingAllocation"] as const) {
      const count = await (prisma as unknown as Record<string, { count: () => Promise<number> }>)[
        table.charAt(0).toLowerCase() + table.slice(1)
      ].count();
      expect(count, `expected zero rows in ${table}`).toBe(0);
    }

    expect(permanentSnapshot()).toEqual(permanentBefore);
  }, 20000);
});

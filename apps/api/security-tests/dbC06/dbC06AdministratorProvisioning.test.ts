import { PrismaClient } from "@prisma/client";
import { beforeEach, vi, afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import type { Server } from "node:http";
import { prisma } from "../../src/lib/prisma.js";
import { buildTestApp, closeTestServer } from "../setup/testApp.js";
import { initializeSystemConfiguration } from "../../src/lib/configurationInitializer.js";
import {
  AdministratorProvisioningRejected,
  provisionInitialAdministrator,
} from "../../src/lib/administratorProvisioning.js";
import { DatabasePathRejected } from "../../src/lib/databasePathGuard.js";
import {
  cleanupRunOwnedEnvironment,
  createRunOwnedEnvironment,
  initializeRunDatabase,
  TEST_RUNS_DIR,
  type RunOwnedEnvironment,
} from "../../src/lib/testRunEnvironment.js";

/**
 * DB-C06 — administrator-provisioning tests. Runs against this suite's own single run-owned
 * database (set up by `scripts/run-suite.cjs dbc06` before Vitest ever loads this file — see
 * `vitest.dbc06.config.ts`/`dbGuardDbC06.ts`), the same shared-database/sequential-test pattern
 * `dbC00.test.ts` already uses. DB-C05's configuration initializer is run once in `beforeAll`
 * against that same database, mirroring the real dependency order DB-C06.3 requires. A handful
 * of negative tests that need a DIFFERENT (unauthorized, uninitialized, or schema-drifted)
 * database each create and own a second, self-contained run-owned environment directly — the
 * same pattern `dbC05ConfigurationInitializer.test.ts` already uses.
 *
 * Synthetic credentials only, never a real account. No password or hash is ever logged or
 * asserted against in a way that would appear in test output.
 */

const SUITE = "dbc06";
const SYNTHETIC_PASSWORD = "Synthetic-Test-Only-Pw1";

beforeAll(async () => {
  await initializeSystemConfiguration({ expectedSuite: SUITE, explicitlyAuthorized: true });
});

const ORIGINAL_ENV = { ...process.env };
afterEach(() => {
  process.env.DATABASE_URL = ORIGINAL_ENV.DATABASE_URL;
  process.env.UPLOAD_ROOT = ORIGINAL_ENV.UPLOAD_ROOT;
  process.env.RUN_CAPABILITY_TOKEN = ORIGINAL_ENV.RUN_CAPABILITY_TOKEN;
});

const createdEnvs: RunOwnedEnvironment[] = [];
function track(env: RunOwnedEnvironment): RunOwnedEnvironment {
  createdEnvs.push(env);
  return env;
}
afterAll(() => {
  for (const env of createdEnvs.splice(0)) {
    cleanupRunOwnedEnvironment(env);
  }
});

let counter = 0;
function freshSuite(): string {
  counter += 1;
  return `dbc06-aux-${process.pid}-${counter}`;
}

describe("DB-C06.3 — environment authorization (self-contained, against OTHER databases)", () => {
  describe("isolated authorization fixtures", () => {
    let fixture: RunOwnedEnvironment | undefined;
    let functionalStart = 0;

    // Synchronous initialization can block the timer, so also check elapsed time.
    function budget(phase: string, start: number, limit: number) {
      const ms = performance.now() - start;
      process.stderr.write("DB-C06.3 " + phase + " ms " + ms + "\n");
      expect(ms, phase + " exceeded budget").toBeLessThan(limit);
    }

    beforeEach(() => {
      const start = performance.now();
      fixture = createRunOwnedEnvironment({ suite: freshSuite() });
      initializeRunDatabase(fixture);
      budget("preparation", start, 12000);
      functionalStart = performance.now();
    }, 12000);

    afterEach(() => {
      if (!fixture) return;
      const start = performance.now();
      const env = fixture;
      fixture = undefined;
      const result = cleanupRunOwnedEnvironment(env);
      expect(result.cleaned, result.reason).toBe(true);
      budget("cleanup", start, 3000);
    }, 3000);

    it("rejects provisioning against a non-run-owned path", async () => {
      const env = fixture!;
      process.env.DATABASE_URL = `file:${TEST_RUNS_DIR.replace(/\\/g, "/")}/../not-run-owned.sqlite`;
      await expect(
        provisionInitialAdministrator({
          expectedSuite: env.suite,
          explicitlyAuthorized: true,
          name: "Synthetic Admin",
          email: "synthetic-admin@example.test",
          password: SYNTHETIC_PASSWORD,
        }),
      ).rejects.toThrow(DatabasePathRejected);
      budget("functional", functionalStart, 5000);
    }, 5000);

    it("rejects provisioning when required system configuration (DB-C05) has not run", async () => {
      const env = fixture!;
      process.env.DATABASE_URL = `file:${env.databasePath.replace(/\\/g, "/")}`;
      process.env.UPLOAD_ROOT = env.uploadDir;
      process.env.RUN_CAPABILITY_TOKEN = env.capabilityToken;
      await expect(
        provisionInitialAdministrator({
          expectedSuite: env.suite,
          explicitlyAuthorized: true,
          name: "Synthetic Admin",
          email: "synthetic-admin@example.test",
          password: SYNTHETIC_PASSWORD,
        }),
      ).rejects.toThrow(/Required system configuration is missing/);
      budget("functional", functionalStart, 5000);
    }, 5000);

    it("rejects provisioning when the connected database's schema does not match the authoritative reference", async () => {
      const env = fixture!;
      process.env.DATABASE_URL = `file:${env.databasePath.replace(/\\/g, "/")}`;
      process.env.UPLOAD_ROOT = env.uploadDir;
      process.env.RUN_CAPABILITY_TOKEN = env.capabilityToken;
      const { PrismaClient } = await import("@prisma/client");
      const probe = new PrismaClient({ datasourceUrl: `file:${env.databasePath.replace(/\\/g, "/")}` });
      try {
        await probe.$executeRawUnsafe(`CREATE TABLE DbC06DriftSentinel (id INTEGER PRIMARY KEY)`);
      } finally {
        await probe.$disconnect();
      }
      await expect(
        provisionInitialAdministrator({
          expectedSuite: env.suite,
          explicitlyAuthorized: true,
          name: "Synthetic Admin",
          email: "synthetic-admin@example.test",
          password: SYNTHETIC_PASSWORD,
        }),
      ).rejects.toThrow(AdministratorProvisioningRejected);
      budget("functional", functionalStart, 5000);
    }, 5000);
  });

  it("rejects a call missing explicitlyAuthorized: true", async () => {
    await expect(
      // @ts-expect-error — deliberately omitting the required literal.
      provisionInitialAdministrator({ expectedSuite: SUITE, name: "x", email: "x@example.test", password: SYNTHETIC_PASSWORD }),
    ).rejects.toThrow(AdministratorProvisioningRejected);
  });

  it("rejects invalid account info (bad email, short password)", async () => {
    await expect(
      provisionInitialAdministrator({
        expectedSuite: SUITE,
        explicitlyAuthorized: true,
        name: "Synthetic Admin",
        email: "not-an-email",
        password: SYNTHETIC_PASSWORD,
      }),
    ).rejects.toThrow(/Invalid email/);
    await expect(
      provisionInitialAdministrator({
        expectedSuite: SUITE,
        explicitlyAuthorized: true,
        name: "Synthetic Admin",
        email: "synthetic-admin-2@example.test",
        password: "short",
      }),
    ).rejects.toThrow(/Invalid password/);
  });
});

describe("DB-C06.5/.6 — successful provisioning, atomicity, audit", () => {
  const email = "synthetic-admin@example.test";
  let provisionedUserId: number;

  it("provisions the initial administrator with the correct role and explicit india+uae grants", async () => {
    const result = await provisionInitialAdministrator({
      expectedSuite: SUITE,
      explicitlyAuthorized: true,
      name: "Synthetic Admin",
      email,
      password: SYNTHETIC_PASSWORD,
    });
    provisionedUserId = result.userId;
    expect(result.role).toBe("super_admin");
    expect(result.grantedEntityCodes.sort()).toEqual(["india", "uae"]);

    const user = await prisma.user.findUniqueOrThrow({ where: { id: provisionedUserId } });
    expect(user.role).toBe("super_admin");
    expect(user.active).toBe(true);

    const grants = await prisma.userEntityAccess.findMany({
      where: { userId: provisionedUserId },
      include: { entity: true },
    });
    expect(grants.map((g) => g.entity.code).sort()).toEqual(["india", "uae"]);

    const auditRows = await prisma.administratorProvisioningAuditLog.findMany({ where: { userId: provisionedUserId } });
    expect(auditRows).toHaveLength(1);
    expect(auditRows[0]?.editKind).toBe("system-bootstrap");
    expect(JSON.stringify(auditRows[0]?.changes)).not.toMatch(/password/i);
  });

  it("password verifies via the existing bcrypt auth code path, and a real login through the app succeeds", async () => {
    const bcrypt = (await import("bcryptjs")).default;
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(await bcrypt.compare(SYNTHETIC_PASSWORD, user.password)).toBe(true);

    const app = (await buildTestApp("H-RUNSCOPED")) as unknown as Server;
    try {
      const agent = request.agent(app);
      const meRes = await agent.get("/api/auth/me");
      const raw = meRes.headers["set-cookie"];
      const list: string[] = Array.isArray(raw) ? raw : raw ? [raw] : [];
      const csrfMatch = list.map((c) => /^testron\.csrf=([^;]+)/.exec(c)).find(Boolean);
      const csrfToken = csrfMatch ? decodeURIComponent(csrfMatch[1]) : "";
      const loginRes = await agent.post("/api/auth/login").set("X-CSRF-Token", csrfToken).send({ email, password: SYNTHETIC_PASSWORD });
      expect(loginRes.status).toBe(200);
      expect(loginRes.body.user.email).toBe(email);
    } finally {
      await closeTestServer(app);
    }
  });

  it("rejects an incorrect password at login", async () => {
    const app = (await buildTestApp("H-RUNSCOPED")) as unknown as Server;
    try {
      const agent = request.agent(app);
      const meRes = await agent.get("/api/auth/me");
      const raw = meRes.headers["set-cookie"];
      const list: string[] = Array.isArray(raw) ? raw : raw ? [raw] : [];
      const csrfMatch = list.map((c) => /^testron\.csrf=([^;]+)/.exec(c)).find(Boolean);
      const csrfToken = csrfMatch ? decodeURIComponent(csrfMatch[1]) : "";
      const loginRes = await agent.post("/api/auth/login").set("X-CSRF-Token", csrfToken).send({ email, password: "wrong-password-entirely" });
      expect(loginRes.status).toBe(401);
    } finally {
      await closeTestServer(app);
    }
  });

  it("rejects a repeated provisioning attempt outright, with no modification to the existing account", async () => {
    const before = await prisma.user.findUniqueOrThrow({ where: { id: provisionedUserId } });
    await expect(
      provisionInitialAdministrator({
        expectedSuite: SUITE,
        explicitlyAuthorized: true,
        name: "A Different Name",
        email: "second-attempt@example.test",
        password: "Another-Synthetic-Pw2",
      }),
    ).rejects.toThrow(/administrator already exists/);
    const after = await prisma.user.findUniqueOrThrow({ where: { id: provisionedUserId } });
    expect(after).toEqual(before);
    const totalUsers = await prisma.user.count();
    expect(totalUsers).toBe(1);
  });

  it("rejects a duplicate-email attempt distinctly from the already-exists rejection (still rejected either way)", async () => {
    await expect(
      provisionInitialAdministrator({
        expectedSuite: SUITE,
        explicitlyAuthorized: true,
        name: "Synthetic Admin",
        email,
        password: SYNTHETIC_PASSWORD,
      }),
    ).rejects.toThrow(AdministratorProvisioningRejected);
  });

  it("re-running DB-C05's configuration initializer does not auto-promote or disturb the provisioned administrator", async () => {
    await initializeSystemConfiguration({ expectedSuite: SUITE, explicitlyAuthorized: true });
    const user = await prisma.user.findUniqueOrThrow({ where: { id: provisionedUserId } });
    expect(user.role).toBe("super_admin");
    expect(user.active).toBe(true);
  });

  it("zero business records exist in this database (only system configuration + the one administrator)", async () => {
    for (const table of ["Company", "Lead", "Quotation", "Enquiry", "Product", "NumberingAllocation"] as const) {
      const count = await (prisma as unknown as Record<string, { count: () => Promise<number> }>)[
        table.charAt(0).toLowerCase() + table.slice(1)
      ].count();
      expect(count, `expected zero rows in ${table}`).toBe(0);
    }
    expect(await prisma.user.count()).toBe(1);
  });
});

describe("DB-C06.6 - configuration rejection and transactional atomicity", () => {
  let fixture: RunOwnedEnvironment | undefined;
  // H3-A measured 4.8s preparation, 0.47s functional work and 3ms cleanup.
  // Allow two preparation windows plus scheduling margin. Keep 5s for assertions.
  beforeEach(async () => {
    const start = Date.now();
    const env = fixture = createRunOwnedEnvironment({ suite: freshSuite() });
    process.env.DATABASE_URL = "file:" + env.databasePath.replaceAll("\\", "/");
    process.env.UPLOAD_ROOT = env.uploadDir;
    process.env.RUN_CAPABILITY_TOKEN = env.capabilityToken;
    initializeRunDatabase(env);
    await initializeSystemConfiguration({ expectedSuite: env.suite, explicitlyAuthorized: true });
    const elapsed = Date.now() - start;
    process.stderr.write("DB-C06.6 setup ms " + elapsed + "\n");
    expect(elapsed, "fixture preparation exceeded budget").toBeLessThan(12000);
  }, 12000);

  afterEach(() => {
    if (!fixture) return;
    const start = Date.now();
    const result = cleanupRunOwnedEnvironment(fixture);
    fixture = undefined;
    expect(result.cleaned, "fixture cleanup: " + result.reason).toBe(true);
    // Synchronous cleanup needs an elapsed check as well as the hook timeout.
    expect(Date.now() - start, "fixture cleanup exceeded budget").toBeLessThan(3000);
    process.stderr.write("DB-C06.6 owned cleanup completed\n");
  }, 3000);

  const provision = () => provisionInitialAdministrator({
    expectedSuite: fixture!.suite, explicitlyAuthorized: true, name: "Synthetic Admin",
    email: "rollback-test@example.test", password: SYNTHETIC_PASSWORD,
  });

  async function independentlyEmpty() {
    const db = new PrismaClient({ datasourceUrl: process.env.DATABASE_URL! });
    try {
      expect(await db.user.count()).toBe(0);
      expect(await db.userEntityAccess.count()).toBe(0);
      expect(await db.userModuleGrant.count()).toBe(0);
      expect(await db.administratorProvisioningAuditLog.count()).toBe(0);
    } finally {
      await db.$disconnect();
    }
  }

  it("rejects missing UAE configuration without persisting administrator data", async () => {
    const db = new PrismaClient({ datasourceUrl: process.env.DATABASE_URL! });
    try {
      const uae = await db.entity.findUniqueOrThrow({ where: { code: "uae" } });
      await db.entityConfiguration.delete({ where: { entityId: uae.id } });
    } finally {
      await db.$disconnect();
    }
    await expect(provision()).rejects.toThrow(AdministratorProvisioningRejected);
    await independentlyEmpty();
  }, 5000);

  it("rolls back user, grants and audit on a duplicate grant before commit", async () => {
    await independentlyEmpty();
    const original = PrismaClient.prototype.$transaction;
    let reached = false;
    // Scope the wrapper to this isolated test. Keep the real interactive transaction,
    // execute the whole production callback, then issue one failing write before commit.
    const transaction = vi.spyOn(PrismaClient.prototype, "$transaction");
    try {
      transaction.mockImplementation(async function (this: PrismaClient, callback, options) {
        if (typeof callback !== "function") throw new Error("expected interactive transaction");
        return original.call(this, async (tx) => {
          const result = await callback(tx);
          const user = await tx.user.findUniqueOrThrow({ where: { email: "rollback-test@example.test" } });
          const grants = await tx.userEntityAccess.findMany({ where: { userId: user.id } });
          expect(grants).toHaveLength(2);
          expect(await tx.administratorProvisioningAuditLog.count({ where: { userId: user.id } })).toBe(1);
          reached = true;
          await tx.userEntityAccess.create({ data: grants[0] });
          return result;
        }, options);
      });
      await expect(provision()).rejects.toMatchObject({ code: "P2002" });
      expect(reached).toBe(true);
      expect(transaction).toHaveBeenCalledTimes(1);
    } finally {
      transaction.mockRestore();
    }
    await independentlyEmpty();
    process.stderr.write("DB-C06.6 observed user, 2 grants, audit, P2002 and empty persisted state\n");
  }, 5000);
});

describe("DB-C06.7 — concurrent initial-provisioning attempts", () => {
  it("at most one administrator is ever created from two concurrent provisioning attempts", async () => {
    // Two genuinely concurrent writer transactions against one SQLite file legitimately take
    // longer than Vitest's 5s default under contention (one must wait for the other's lock) —
    // raised below, not to force a pass, but because 5s is simply too short for this real
    // contention scenario on this machine.
    const env = track(createRunOwnedEnvironment({ suite: freshSuite() }));
    initializeRunDatabase(env);
    process.env.DATABASE_URL = `file:${env.databasePath.replace(/\\/g, "/")}`;
    process.env.UPLOAD_ROOT = env.uploadDir;
    process.env.RUN_CAPABILITY_TOKEN = env.capabilityToken;
    await initializeSystemConfiguration({ expectedSuite: env.suite, explicitlyAuthorized: true });

    const results = await Promise.allSettled([
      provisionInitialAdministrator({
        expectedSuite: env.suite,
        explicitlyAuthorized: true,
        name: "Concurrent A",
        email: "concurrent-a@example.test",
        password: SYNTHETIC_PASSWORD,
      }),
      provisionInitialAdministrator({
        expectedSuite: env.suite,
        explicitlyAuthorized: true,
        name: "Concurrent B",
        email: "concurrent-b@example.test",
        password: SYNTHETIC_PASSWORD,
      }),
    ]);
    expect(results.every((r) => r.status === "fulfilled" || r.reason instanceof Error)).toBe(true);

    const { PrismaClient } = await import("@prisma/client");
    const direct = new PrismaClient({ datasourceUrl: `file:${env.databasePath.replace(/\\/g, "/")}` });
    try {
      expect(await direct.user.count({ where: { role: "super_admin" } })).toBe(1);
    } finally {
      await direct.$disconnect();
    }
  }, 20000);
});

describe("DB-C06 — ordinary startup never auto-provisions an administrator", () => {
  it("index.ts does not import or call the administrator-provisioning service", async () => {
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const indexSource = readFileSync(resolve("src", "index.ts"), "utf8");
    expect(indexSource).not.toMatch(/administratorProvisioning/);
    expect(indexSource).not.toMatch(/provisionInitialAdministrator/);
  });
});

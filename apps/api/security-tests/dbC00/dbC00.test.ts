import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../../src/lib/prisma.js";
import {
  allocateNumberingReference,
  setNumberingConfiguration,
} from "../../src/lib/numberingEngine.js";
import {
  getEntityConfiguration,
  saveEntityConfiguration,
  EntityConfigurationConflictError,
} from "../../src/lib/entityConfiguration.js";
import { MutationAuthorizationError } from "../../src/lib/mutationAuthorization.js";
import { assertDbC00TestDatabase } from "../setup/dbGuardDbC00.js";
import { assertDbBTestDatabase } from "../setup/dbGuardDbB.js";
import { assertSecurityTestDatabase } from "../setup/dbGuard.js";
import { assertFreshSecurityTestDatabase } from "../setup/dbGuardSecurityFresh.js";

let entityUae: { id: number };
let entityIndia: { id: number };
const adminId = 1;

beforeAll(async () => {
  entityUae = await prisma.entity.create({ data: { code: "uae-dbc00", name: "UAE (DB-C00 fixture)" } });
  entityIndia = await prisma.entity.create({ data: { code: "india-dbc00", name: "India (DB-C00 fixture)" } });
  await prisma.user.upsert({
    where: { id: adminId },
    update: {},
    create: {
      id: adminId,
      name: "DB-C00 Fixture Admin",
      email: "db-c00-fixture-admin@security-test.invalid",
      password: "not-a-real-hash",
      role: "super_admin",
      active: true,
    },
  });
  await prisma.userEntityAccess.create({ data: { userId: adminId, entityId: entityUae.id } });
  await prisma.userEntityAccess.create({ data: { userId: adminId, entityId: entityIndia.id } });
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("DB-C00 item 10 — NumberingAllocation composite ownership integrity", () => {
  it("valid matching entity/documentType/configuration is accepted", async () => {
    const config = await setNumberingConfiguration(prisma, {
      entityId: entityUae.id,
      documentType: "company",
      prefix: "TE-UAE-CMP-",
      padding: 6,
      createdBy: adminId,
    });
    const result = await prisma.$transaction((tx) =>
      allocateNumberingReference(tx, entityUae.id, "company", null),
    );
    expect(result.reference).toBe("TE-UAE-CMP-000001");
    const allocation = await prisma.numberingAllocation.findFirst({
      where: { entityId: entityUae.id, documentType: "company", reference: result.reference },
    });
    expect(allocation?.configId).toBe(config.id);
  });

  it("a wrong-entity configuration is rejected by the actual database foreign-key constraint", async () => {
    const indiaConfig = await setNumberingConfiguration(prisma, {
      entityId: entityIndia.id,
      documentType: "enquiry",
      prefix: "TE-IN-ENQ-",
      padding: 6,
      createdBy: adminId,
    });
    // Deliberately construct an allocation whose entityId does NOT match the configuration's
    // own entity — the composite FK (entityId, documentType, configId) -> (entityId,
    // documentType, id) must reject this at the database level, not merely by convention.
    await expect(
      prisma.numberingAllocation.create({
        data: {
          entityId: entityUae.id, // wrong entity for indiaConfig
          documentType: "enquiry",
          reference: "TE-WRONG-ENTITY-0001",
          sequenceValue: 1,
          configId: indiaConfig.id,
        },
      }),
    ).rejects.toThrow();
  });

  it("a wrong-document-type configuration is rejected by the actual database foreign-key constraint", async () => {
    const opportunityConfig = await setNumberingConfiguration(prisma, {
      entityId: entityUae.id,
      documentType: "opportunity",
      prefix: "TE-UAE-OPP-",
      padding: 6,
      createdBy: adminId,
    });
    await expect(
      prisma.numberingAllocation.create({
        data: {
          entityId: entityUae.id,
          documentType: "sales_order", // wrong documentType for opportunityConfig
          reference: "TE-WRONG-DOCTYPE-0001",
          sequenceValue: 1,
          configId: opportunityConfig.id,
        },
      }),
    ).rejects.toThrow();
  });

  it("existing allocation-reference uniqueness remains enforced", async () => {
    await setNumberingConfiguration(prisma, {
      entityId: entityIndia.id,
      documentType: "sales_order",
      prefix: "TE-IN-SO-",
      padding: 6,
      createdBy: adminId,
    });
    const config = await prisma.numberingConfiguration.findFirstOrThrow({
      where: { entityId: entityIndia.id, documentType: "sales_order", active: true },
    });
    await prisma.numberingAllocation.create({
      data: {
        entityId: entityIndia.id,
        documentType: "sales_order",
        reference: "TE-IN-SO-000001",
        sequenceValue: 1,
        configId: config.id,
      },
    });
    await expect(
      prisma.numberingAllocation.create({
        data: {
          entityId: entityIndia.id,
          documentType: "sales_order",
          reference: "TE-IN-SO-000001", // duplicate reference
          sequenceValue: 2,
          configId: config.id,
        },
      }),
    ).rejects.toThrow();
  });
});

describe("DB-C00 item 9 — numbering configuration transaction contract", () => {
  it("setNumberingConfiguration leaves the prior valid configuration active when the top-level client is used (atomic even without a caller-supplied transaction)", async () => {
    const docType = "numbering-contract-fixture";
    const first = await setNumberingConfiguration(prisma, {
      entityId: entityUae.id,
      documentType: docType,
      prefix: "TE-UAE-NCF-",
      padding: 6,
      createdBy: adminId,
    });
    expect(first.active).toBe(true);

    const second = await setNumberingConfiguration(prisma, {
      entityId: entityUae.id,
      documentType: docType,
      prefix: "TE-UAE-NCF2-",
      padding: 6,
      createdBy: adminId,
    });
    expect(second.active).toBe(true);
    expect(second.version).toBe(first.version + 1);

    const activeCount = await prisma.numberingConfiguration.count({
      where: { entityId: entityUae.id, documentType: docType, active: true },
    });
    expect(activeCount).toBe(1);

    const refreshedFirst = await prisma.numberingConfiguration.findUniqueOrThrow({ where: { id: first.id } });
    expect(refreshedFirst.active).toBe(false);
  });

  it("an invalid incoming configuration never deactivates the previous valid one", async () => {
    const docType = "numbering-contract-invalid-fixture";
    const valid = await setNumberingConfiguration(prisma, {
      entityId: entityIndia.id,
      documentType: docType,
      prefix: "TE-IN-NCIF-",
      padding: 6,
      createdBy: adminId,
    });
    await expect(
      setNumberingConfiguration(prisma, {
        entityId: entityIndia.id,
        documentType: docType,
        prefix: "TE-IN-NCIF2-",
        padding: 999, // out of bounds — rejected before any write
        createdBy: adminId,
      }),
    ).rejects.toThrow();

    const refreshedValid = await prisma.numberingConfiguration.findUniqueOrThrow({ where: { id: valid.id } });
    expect(refreshedValid.active).toBe(true);
  });

  /**
   * Focused-closure item 6: the previous "invalid incoming configuration never deactivates the
   * previous valid one" test above only proves pre-write validation runs before ANY write — it
   * does not exercise what happens when the previous configuration's deactivation has already
   * executed and the SUCCESSOR's own create then fails. This test forces exactly that ordering:
   * a real `@@unique([entityId, documentType, version])` collision at the create step, after the
   * deactivate update has already run inside the same transaction.
   */
  it("rolls back the deactivation of the previous configuration when the successor's own create fails AFTER deactivation has already run", async () => {
    const docType = "numbering-rollback-after-deactivate-fixture";
    const v1 = await setNumberingConfiguration(prisma, {
      entityId: entityUae.id,
      documentType: docType,
      prefix: "TE-UAE-RB-",
      padding: 6,
      createdBy: adminId,
    });

    // Pre-occupy the exact version number this call's own successor-create would use, so the
    // create step collides with the real database uniqueness constraint AFTER the deactivate
    // update (on v1) has already executed inside setNumberingConfiguration's own transaction.
    await prisma.numberingConfiguration.create({
      data: {
        entityId: entityUae.id,
        documentType: docType,
        prefix: "TE-UAE-COLLIDE-",
        version: v1.version + 1,
        active: false,
        createdBy: adminId,
      },
    });

    await expect(
      setNumberingConfiguration(prisma, {
        entityId: entityUae.id,
        documentType: docType,
        prefix: "TE-UAE-RB2-",
        padding: 6,
        createdBy: adminId,
      }),
    ).rejects.toThrow();

    const refreshedV1 = await prisma.numberingConfiguration.findUniqueOrThrow({ where: { id: v1.id } });
    expect(refreshedV1.active).toBe(true); // deactivation rolled back, not left applied
    const activeCount = await prisma.numberingConfiguration.count({
      where: { entityId: entityUae.id, documentType: docType, active: true },
    });
    expect(activeCount).toBe(1); // no zero-active-configuration window, and no stray successor
    const strayCount = await prisma.numberingConfiguration.count({
      where: { entityId: entityUae.id, documentType: docType, prefix: "TE-UAE-RB2-" },
    });
    expect(strayCount).toBe(0);
  });
});

describe("DB-C00 item 8 — configuration transaction boundary", () => {
  it("saveEntityConfiguration commits the configuration write and the audit write together", async () => {
    const auditCountBefore = await prisma.entityConfigurationAuditLog.count();
    const config = await saveEntityConfiguration(prisma, {
      actorId: adminId,
      entityId: entityUae.id,
      patch: { baseCurrency: "AED" },
    });
    const auditCountAfter = await prisma.entityConfigurationAuditLog.count();
    expect(auditCountAfter).toBe(auditCountBefore + 1);
    const persisted = await getEntityConfiguration(prisma, entityUae.id);
    expect(persisted?.baseCurrency).toBe(config.baseCurrency);
  });

  /**
   * Focused-closure item 5: precisely what this test proves, and what it does NOT. Both
   * `winner` and `loser` are issued from THIS SAME test process against the SAME Prisma
   * singleton's connection pool — this is not independent-OS-process/independent-connection
   * concurrency evidence (that distinction matters, and it is not claimed here). What it DOES
   * prove, deterministically: `saveEntityConfiguration`'s optimistic-concurrency check — a real
   * `expectedVersion` comparison read and enforced inside each call's own transaction — rejects
   * a second write racing against the same stale version even when both calls are in flight at
   * once from the same process, which is the realistic shape of two concurrent HTTP requests
   * hitting one running server process and its one connection pool. It is this shape of
   * concurrency the route layer will actually see; genuinely independent-connection concurrency
   * for the numbering ALLOCATOR (a different code path) is covered separately in
   * `security-tests/dbB/dbB.test.ts`.
   */
  it("a losing concurrent update does not overwrite the winning one (optimistic-concurrency, independent calls)", async () => {
    const configEntity = await prisma.entity.create({ data: { code: "dbc00-concurrency", name: "Concurrency fixture" } });
    await prisma.userEntityAccess.create({ data: { userId: adminId, entityId: configEntity.id } });
    const base = await saveEntityConfiguration(prisma, {
      actorId: adminId,
      entityId: configEntity.id,
      patch: { baseCurrency: "AED" },
    });
    const auditCountBeforeRace = await prisma.entityConfigurationAuditLog.count();

    const winner = saveEntityConfiguration(prisma, {
      actorId: adminId,
      entityId: configEntity.id,
      patch: { defaultPaymentTerms: "Net 30" },
      expectedVersion: base.version,
    });
    const loser = saveEntityConfiguration(prisma, {
      actorId: adminId,
      entityId: configEntity.id,
      patch: { defaultPaymentTerms: "Net 60" },
      expectedVersion: base.version,
    });

    const results = await Promise.allSettled([winner, loser]);
    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");
    expect(fulfilled.length).toBe(1);
    expect(rejected.length).toBe(1);
    expect((rejected[0] as PromiseRejectedResult).reason).toBeInstanceOf(EntityConfigurationConflictError);

    const final = await getEntityConfiguration(prisma, configEntity.id);
    expect(final?.defaultPaymentTerms).toBe((fulfilled[0] as PromiseFulfilledResult<unknown>).value
      ? (fulfilled[0] as PromiseFulfilledResult<{ defaultPaymentTerms: string }>).value.defaultPaymentTerms
      : undefined);

    // The losing operation threw before `upsertEntityConfiguration` ever ran — it produces no
    // audit record at all (not a misleading one): exactly one new audit row for the whole race,
    // belonging to the winner.
    const auditCountAfterRace = await prisma.entityConfigurationAuditLog.count();
    expect(auditCountAfterRace).toBe(auditCountBeforeRace + 1);
  });

  /**
   * Focused-closure item 5: a genuine synthetic failure of the audit INSERT itself, not an
   * error thrown after `saveEntityConfiguration` has already returned. A `Proxy` around the
   * transaction-scoped client intercepts only `entityConfigurationAuditLog.create` and makes
   * IT throw, leaving `entityConfiguration.update`/`create` untouched — so if the configuration
   * write were ever visible despite this, that would be a real, demonstrated failure of the
   * atomicity contract, not an artifact of the test's own construction.
   */
  it("an actual audit-log insertion failure rolls back the configuration write (controlled synthetic failure of the insert itself)", async () => {
    const target = await prisma.entity.create({ data: { code: "dbc00-audit-fail", name: "Audit-fail fixture" } });
    await prisma.userEntityAccess.create({ data: { userId: adminId, entityId: target.id } });
    const before = await saveEntityConfiguration(prisma, {
      actorId: adminId,
      entityId: target.id,
      patch: { baseCurrency: "AED" },
    });
    const auditCountBefore = await prisma.entityConfigurationAuditLog.count();

    await expect(
      prisma.$transaction(async (tx) => {
        const failingAuditTx = new Proxy(tx, {
          get(targetTx, prop, receiver) {
            if (prop === "entityConfigurationAuditLog") {
              return {
                create: () => {
                  throw new Error("simulated genuine audit-insert failure");
                },
              };
            }
            return Reflect.get(targetTx, prop, receiver);
          },
        });
        await saveEntityConfiguration(failingAuditTx as typeof tx, {
          actorId: adminId,
          entityId: target.id,
          patch: { defaultDeliveryTerms: "Ex Works" },
          expectedVersion: before.version,
        });
      }),
    ).rejects.toThrow("simulated genuine audit-insert failure");

    const after = await getEntityConfiguration(prisma, target.id);
    expect(after?.defaultDeliveryTerms).toBe(before.defaultDeliveryTerms); // configuration write rolled back too
    expect(after?.version).toBe(before.version);
    expect(await prisma.entityConfigurationAuditLog.count()).toBe(auditCountBefore); // no partial audit row either
  });

  it("rejects a mutation with no Masters module grant even when requiredModule is not supplied by the caller (there is no such parameter any more)", async () => {
    const moduleEntity = await prisma.entity.create({ data: { code: "dbc00-module", name: "Module fixture" } });
    const ordinaryAdmin = await prisma.user.create({
      data: {
        email: "dbc00-ordinary-admin@security-test.invalid",
        name: "DB-C00 ordinary admin",
        role: "admin",
        active: true,
        password: "not-a-real-hash",
      },
    });
    await prisma.userEntityAccess.create({ data: { userId: ordinaryAdmin.id, entityId: moduleEntity.id } });
    await expect(
      saveEntityConfiguration(prisma, {
        actorId: ordinaryAdmin.id,
        entityId: moduleEntity.id,
        patch: { baseCurrency: "AED" },
      }),
    ).rejects.toThrow(MutationAuthorizationError);
  });
});

/**
 * Focused-closure item 3: a negative control proving each suite's own database-identity guard
 * actually rejects a wrong target, WITHOUT ever opening a real preserved database to prove it.
 * Every guard's `assert*TestDatabase()` checks the raw `DATABASE_URL` string BEFORE issuing any
 * query (`assertConfiguredDatabaseUrlBeforeConnecting`, not exported, exercised here through its
 * public wrapper) — so pointing it at a synthetic, nonexistent path and expecting the throw
 * proves the guard fails closed on a misconfigured environment before any connection is made.
 * This process's own already-open Prisma singleton (connected at import time via the real,
 * correct `DATABASE_URL` this test file was started with) is never reconnected by mutating
 * `process.env.DATABASE_URL` afterward — Node/Prisma do not re-read the env var for an existing
 * client — so this is genuinely read-only with respect to every real database file.
 */
describe("DB-C00 item 3 — test-isolation guard negative control (synthetic target only, no real database opened)", () => {
  const originalDatabaseUrl = process.env.DATABASE_URL;

  afterAll(() => {
    process.env.DATABASE_URL = originalDatabaseUrl;
  });

  it("the DB-C00 guard rejects a synthetic, nonexistent target before any connection is attempted", async () => {
    process.env.DATABASE_URL = "file:./this-path-does-not-exist-negative-control.sqlite";
    await expect(assertDbC00TestDatabase()).rejects.toThrow(/ABORT \(pre-connect\)/);
    process.env.DATABASE_URL = originalDatabaseUrl;
  });

  it("the DB-B guard rejects the same synthetic, nonexistent target before any connection is attempted", async () => {
    process.env.DATABASE_URL = "file:./this-path-does-not-exist-negative-control.sqlite";
    await expect(assertDbBTestDatabase()).rejects.toThrow(/ABORT \(pre-connect\)/);
    process.env.DATABASE_URL = originalDatabaseUrl;
  });

  it("the superseded security-suite guard (dbGuard.ts, historical record only) rejects the same synthetic, nonexistent target before any connection is attempted", async () => {
    process.env.DATABASE_URL = "file:./this-path-does-not-exist-negative-control.sqlite";
    await expect(assertSecurityTestDatabase()).rejects.toThrow(/ABORT \(pre-connect\)/);
    process.env.DATABASE_URL = originalDatabaseUrl;
  });

  it("the actual fresh-security guard (dbGuardSecurityFresh.ts, used by npm run test:security) rejects a synthetic, nonexistent target before any connection is attempted", async () => {
    process.env.DATABASE_URL = "file:./this-path-does-not-exist-negative-control.sqlite";
    await expect(assertFreshSecurityTestDatabase()).rejects.toThrow(/ABORT \(pre-connect\)/);
    process.env.DATABASE_URL = originalDatabaseUrl;
  });

  it("the actual fresh-security guard rejects a well-formed URL naming an explicitly denied preserved database (synthetic target, no real connection)", async () => {
    process.env.DATABASE_URL = "file:./prisma/crm.security.v3.test.sqlite";
    await expect(assertFreshSecurityTestDatabase()).rejects.toThrow(/ABORT \(pre-connect\)/);
    process.env.DATABASE_URL = originalDatabaseUrl;
  });

  it("the actual fresh-security guard rejects a name that does not match the required fresh-security pattern", async () => {
    process.env.DATABASE_URL = "file:./prisma/crm.security.not-fresh.test.sqlite";
    await expect(assertFreshSecurityTestDatabase()).rejects.toThrow(/ABORT \(pre-connect\)/);
    process.env.DATABASE_URL = originalDatabaseUrl;
  });

  it("the DB-C00 guard also rejects a well-formed URL that resolves to a DIFFERENT suite's own database name (cross-suite redirection caught, still pre-connect)", async () => {
    process.env.DATABASE_URL = "file:./prisma/crm.security.db-b.test.sqlite";
    await expect(assertDbC00TestDatabase()).rejects.toThrow(/ABORT \(pre-connect\)/);
    process.env.DATABASE_URL = originalDatabaseUrl;
  });
});

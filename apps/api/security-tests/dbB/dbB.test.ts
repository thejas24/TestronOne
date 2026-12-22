import { Prisma, PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../../src/lib/prisma.js";
import {
  allocateNumberingReference,
  allocateNumberingReferenceForEntity,
  assertValidPeriodResetPolicy,
  getActiveNumberingConfiguration,
  setNumberingConfiguration,
  withBoundedNumberingRetry,
  NumberingConfigurationError,
} from "../../src/lib/numberingEngine.js";
import {
  getEntityConfiguration,
  saveEntityConfiguration,
  upsertEntityConfiguration,
  validateEntityConfigurationPatch,
  EntityConfigurationValidationError,
  EntityConfigurationConflictError,
  EXTENDED_SETTINGS_SUPPORTED_VERSION,
} from "../../src/lib/entityConfiguration.js";
import { MutationAuthorizationError } from "../../src/lib/mutationAuthorization.js";
import { seedApprovedRequirementTaxonomy } from "../../src/lib/masterData.js";

let entityUae: { id: number };
let entityIndia: { id: number };
const adminUaeId = 1;

beforeAll(async () => {
  entityUae = await prisma.entity.create({
    data: { code: "uae-dbb", name: "UAE (DB-B fixture)" },
  });
  entityIndia = await prisma.entity.create({
    data: { code: "india-dbb", name: "India (DB-B fixture)" },
  });
  // A real actor row is needed for `createdBy`/`editedBy`/`uploadedBy` FKs exercised below.
  await prisma.user.upsert({
    where: { id: adminUaeId },
    update: {},
    create: {
      id: adminUaeId,
      name: "DB-B Fixture Admin",
      email: "db-b-fixture-admin@security-test.invalid",
      password: "not-a-real-hash",
      role: "super_admin",
      active: true,
    },
  });
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("DB-B01 — entity configuration foundation", () => {
  it("returns null before any configuration has been saved (no invented defaults)", async () => {
    const config = await getEntityConfiguration(prisma, entityUae.id);
    expect(config).toBeNull();
  });

  it("creates configuration on first save and sets ownerConfiguredAt", async () => {
    const config = await upsertEntityConfiguration(
      prisma,
      entityUae.id,
      { baseCurrency: "AED", timezone: "Asia/Dubai", defaultPaymentTerms: "Net 30" },
      adminUaeId,
    );
    expect(config.baseCurrency).toBe("AED");
    expect(config.ownerConfiguredAt).not.toBeNull();
  });

  it("updates configuration, preserving fields not included in the patch, and records an audit row", async () => {
    const before = await getEntityConfiguration(prisma, entityUae.id);
    const updated = await upsertEntityConfiguration(
      prisma,
      entityUae.id,
      { defaultDeliveryTerms: "FOB Jebel Ali" },
      adminUaeId,
    );
    expect(updated.baseCurrency).toBe(before?.baseCurrency);
    expect(updated.defaultDeliveryTerms).toBe("FOB Jebel Ali");

    const audits = await prisma.entityConfigurationAuditLog.findMany({ where: { configId: updated.id } });
    expect(audits.length).toBe(2); // one create, one update
    expect(audits.map((a) => a.editKind).sort()).toEqual(["create", "update"]);
  });

  it("keeps two entities' configuration fully independent", async () => {
    await upsertEntityConfiguration(prisma, entityIndia.id, { baseCurrency: "INR" }, adminUaeId);
    const uaeConfig = await getEntityConfiguration(prisma, entityUae.id);
    const indiaConfig = await getEntityConfiguration(prisma, entityIndia.id);
    expect(uaeConfig?.baseCurrency).toBe("AED");
    expect(indiaConfig?.baseCurrency).toBe("INR");
  });
});

describe("DB-B-Corrections §5 — entity configuration validation and secure mutation boundary", () => {
  it("rejects an invalid currency code", () => {
    expect(() => validateEntityConfigurationPatch({ baseCurrency: "AE" })).toThrow(
      EntityConfigurationValidationError,
    );
    expect(() => validateEntityConfigurationPatch({ baseCurrency: "aed" })).toThrow(
      EntityConfigurationValidationError,
    );
  });

  it("rejects an invalid IANA timezone", () => {
    expect(() => validateEntityConfigurationPatch({ timezone: "Not/AZone" })).toThrow(
      EntityConfigurationValidationError,
    );
  });

  it("rejects a financial-year start month outside 1-12", () => {
    expect(() => validateEntityConfigurationPatch({ financialYearStartMonth: 0 })).toThrow(
      EntityConfigurationValidationError,
    );
    expect(() => validateEntityConfigurationPatch({ financialYearStartMonth: 13 })).toThrow(
      EntityConfigurationValidationError,
    );
  });

  it("rejects extendedSettingsJson that is not a plain object, or whose version does not match the supported version", () => {
    expect(() => validateEntityConfigurationPatch({ extendedSettingsJson: ["not", "an", "object"] })).toThrow(
      EntityConfigurationValidationError,
    );
    expect(() => validateEntityConfigurationPatch({ extendedSettingsJson: { version: 999 } })).toThrow(
      EntityConfigurationValidationError,
    );
  });

  it("accepts a well-formed patch", () => {
    expect(() =>
      validateEntityConfigurationPatch({
        baseCurrency: "AED",
        timezone: "Asia/Dubai",
        financialYearStartMonth: 4,
        extendedSettingsJson: { version: EXTENDED_SETTINGS_SUPPORTED_VERSION, note: "ok" },
      }),
    ).not.toThrow();
  });

  describe("saveEntityConfiguration — secure boundary", () => {
    let configEntity: { id: number };
    let salesUser: { id: number };

    beforeAll(async () => {
      configEntity = await prisma.entity.create({ data: { code: "config-boundary-dbb", name: "Config boundary fixture" } });
      salesUser = await prisma.user.create({
        data: {
          name: "DB-B Fixture Sales User",
          email: "db-b-fixture-sales@security-test.invalid",
          password: "not-a-real-hash",
          role: "sales",
          active: true,
        },
      });
      // DB-B Final Closure §1: `resolveEntityContext` now requires an explicit grant for EVERY
      // role, `adminUaeId` (super_admin) included — there is no role-based exemption any more, so
      // the fixture must grant it explicitly, exactly as a real super_admin provisioning flow
      // would (`grantAllEntityAccess()`), rather than relying on an unapproved bypass.
      await prisma.userEntityAccess.create({ data: { userId: adminUaeId, entityId: configEntity.id } });
      // DB-C00 item 7: the Masters module grant is now unconditionally required by
      // `saveEntityConfiguration` — this block's tests exercise entity-grant behaviour, not the
      // module check (that has its own dedicated test below), so `salesUser` is given the grant
      // here up front.
      await prisma.userModuleGrant.create({ data: { userId: salesUser.id, module: "masters" } });
    });

    it("authorized save (super_admin, holding an explicit grant on the target entity) succeeds and validates the patch", async () => {
      const config = await saveEntityConfiguration(prisma, {
        actorId: adminUaeId,
        entityId: configEntity.id,
        patch: { baseCurrency: "AED" },
      });
      expect(config.baseCurrency).toBe("AED");
    });

    it("rejects an unauthorized role when allowedRoles is specified", async () => {
      await expect(
        saveEntityConfiguration(prisma, {
          actorId: salesUser.id,
          entityId: configEntity.id,
          patch: { baseCurrency: "INR" },
          allowedRoles: ["admin", "super_admin"],
        }),
      ).rejects.toThrow(MutationAuthorizationError);
    });

    it("rejects a non-admin actor with no entity-access grant on the target entity", async () => {
      await expect(
        saveEntityConfiguration(prisma, {
          actorId: salesUser.id,
          entityId: configEntity.id,
          patch: { baseCurrency: "INR" },
        }),
      ).rejects.toThrow(MutationAuthorizationError);
    });

    it("allows a non-admin actor once granted explicit access to the target entity, then rejects again once revoked", async () => {
      await prisma.userEntityAccess.create({ data: { userId: salesUser.id, entityId: configEntity.id } });
      const currentBeforeGrantedSave = await getEntityConfiguration(prisma, configEntity.id);
      const config = await saveEntityConfiguration(prisma, {
        actorId: salesUser.id,
        entityId: configEntity.id,
        patch: { defaultPaymentTerms: "Net 15" },
        expectedVersion: currentBeforeGrantedSave?.version,
      });
      expect(config.defaultPaymentTerms).toBe("Net 15");

      await prisma.userEntityAccess.delete({ where: { userId_entityId: { userId: salesUser.id, entityId: configEntity.id } } });
      await expect(
        saveEntityConfiguration(prisma, {
          actorId: salesUser.id,
          entityId: configEntity.id,
          patch: { defaultPaymentTerms: "Net 30" },
          expectedVersion: config.version,
        }),
      ).rejects.toThrow(MutationAuthorizationError);
    });

    it("rejects a mutation against an inactive entity", async () => {
      const inactiveEntity = await prisma.entity.create({
        data: { code: "inactive-config-dbb", name: "Inactive fixture", active: false },
      });
      await expect(
        saveEntityConfiguration(prisma, {
          actorId: adminUaeId,
          entityId: inactiveEntity.id,
          patch: { baseCurrency: "AED" },
        }),
      ).rejects.toThrow(MutationAuthorizationError);
    });

    it("rejects an invalid currency through the full boundary (not just the standalone validator)", async () => {
      await expect(
        saveEntityConfiguration(prisma, {
          actorId: adminUaeId,
          entityId: configEntity.id,
          patch: { baseCurrency: "XX" },
        }),
      ).rejects.toThrow(EntityConfigurationValidationError);
    });

    it("rejects an invented currency code that merely has the right 3-letter shape", async () => {
      await expect(
        saveEntityConfiguration(prisma, {
          actorId: adminUaeId,
          entityId: configEntity.id,
          patch: { baseCurrency: "ZZZ" },
        }),
      ).rejects.toThrow(EntityConfigurationValidationError);
      await expect(
        saveEntityConfiguration(prisma, {
          actorId: adminUaeId,
          entityId: configEntity.id,
          patch: { baseCurrency: "XYZ" },
        }),
      ).rejects.toThrow(EntityConfigurationValidationError);
    });

    it("rejects an invalid timezone through the full boundary", async () => {
      await expect(
        saveEntityConfiguration(prisma, {
          actorId: adminUaeId,
          entityId: configEntity.id,
          patch: { timezone: "Nowhere/Fake" },
        }),
      ).rejects.toThrow(EntityConfigurationValidationError);
    });

    it("rejects an invalid financial-year month through the full boundary", async () => {
      await expect(
        saveEntityConfiguration(prisma, {
          actorId: adminUaeId,
          entityId: configEntity.id,
          patch: { financialYearStartMonth: 15 },
        }),
      ).rejects.toThrow(EntityConfigurationValidationError);
    });

    it("rejects invalid JSON settings through the full boundary", async () => {
      await expect(
        saveEntityConfiguration(prisma, {
          actorId: adminUaeId,
          entityId: configEntity.id,
          patch: { extendedSettingsJson: "not-an-object" as unknown },
        }),
      ).rejects.toThrow(EntityConfigurationValidationError);
    });

    it("rejects an update to an existing configuration when expectedVersion is omitted — it is never an optional, silently-skippable check", async () => {
      const before = await getEntityConfiguration(prisma, configEntity.id);
      expect(before).not.toBeNull(); // configEntity already has a saved configuration from earlier in this block
      await expect(
        saveEntityConfiguration(prisma, {
          actorId: adminUaeId,
          entityId: configEntity.id,
          patch: { defaultWarrantyTerms: "should not be written" },
        }),
      ).rejects.toThrow(EntityConfigurationConflictError);
      const after = await getEntityConfiguration(prisma, configEntity.id);
      expect(after?.defaultWarrantyTerms).toBe(before?.defaultWarrantyTerms); // unchanged
      expect(after?.version).toBe(before?.version); // unchanged
    });

    it("rejects a concurrent-edit conflict when expectedVersion no longer matches", async () => {
      const current = await getEntityConfiguration(prisma, configEntity.id);
      await saveEntityConfiguration(prisma, {
        actorId: adminUaeId,
        entityId: configEntity.id,
        patch: { defaultWarrantyTerms: "12 months" },
        expectedVersion: current?.version,
      }); // advances the version past whatever `current` saw

      await expect(
        saveEntityConfiguration(prisma, {
          actorId: adminUaeId,
          entityId: configEntity.id,
          patch: { defaultWarrantyTerms: "24 months" },
          expectedVersion: current?.version,
        }),
      ).rejects.toThrow(EntityConfigurationConflictError);
    });

    it("an arbitrary later failure inside the SAME caller-composed transaction rolls back a configuration write that already completed within it", async () => {
      // DB-C00 focused-closure item 5: this test's own name was previously overclaiming —
      // `saveEntityConfiguration`'s own audit INSERT has already succeeded by the time the
      // `throw` below runs; what this proves is that composing `saveEntityConfiguration` into a
      // LARGER caller transaction (the already-transaction-scoped branch — see the
      // `isTopLevelPrismaClient` check in entityConfiguration.ts) still rolls everything back if
      // anything later in that same transaction fails, which is real and worth keeping, but it
      // is not evidence about the audit INSERT itself failing. See
      // `security-tests/dbC00/dbC00.test.ts`'s "an actual audit-log insertion failure…" test for
      // that specific, separate claim, exercised with a genuine synthetic failure of the insert.
      const before = await getEntityConfiguration(prisma, configEntity.id);
      await expect(
        prisma.$transaction(async (tx) => {
          await saveEntityConfiguration(tx, {
            actorId: adminUaeId,
            entityId: configEntity.id,
            patch: { defaultDeliveryTerms: "Ex Works" },
            expectedVersion: before?.version,
          });
          throw new Error("simulated later failure, unrelated to the audit insert itself");
        }),
      ).rejects.toThrow("simulated later failure, unrelated to the audit insert itself");
      const after = await getEntityConfiguration(prisma, configEntity.id);
      expect(after?.defaultDeliveryTerms).toBe(before?.defaultDeliveryTerms); // rolled back
    });

    /**
     * DB-B Final Closure §1: the exact scenario the independent review's own investigation
     * confirmed was broken — an ordinary `admin` (NOT `super_admin`) actor's cross-entity
     * authorization. Every actor fixture below is created with the real `role` the brief asks
     * for; none is a `super_admin` standing in for "admin", and none is a `sales` user standing
     * in for "admin" — the gap the prior round's tests actually had.
     */
    describe("ordinary admin and super_admin entity-grant enforcement (no role-based bypass)", () => {
      let ordinaryAdmin: { id: number };
      let grantEntity: { id: number };
      let noAccessEntity: { id: number };

      beforeAll(async () => {
        ordinaryAdmin = await prisma.user.create({
          data: {
            name: "DB-B Fixture Ordinary Admin",
            email: "db-b-fixture-ordinary-admin@security-test.invalid",
            password: "not-a-real-hash",
            role: "admin",
            active: true,
          },
        });
        grantEntity = await prisma.entity.create({
          data: { code: "admin-grant-dbb", name: "Admin grant fixture" },
        });
        noAccessEntity = await prisma.entity.create({
          data: { code: "admin-no-access-dbb", name: "Admin no-access fixture" },
        });
      });

      it("an ordinary admin WITH an explicit grant on the target entity succeeds", async () => {
        await prisma.userEntityAccess.create({ data: { userId: ordinaryAdmin.id, entityId: grantEntity.id } });
        // DB-C00 item 7: this test exercises entity-grant behaviour specifically, not the
        // Masters module check (which has its own dedicated test below) — grant it here.
        await prisma.userModuleGrant.upsert({
          where: { userId_module: { userId: ordinaryAdmin.id, module: "masters" } },
          update: {},
          create: { userId: ordinaryAdmin.id, module: "masters" },
        });
        const config = await saveEntityConfiguration(prisma, {
          actorId: ordinaryAdmin.id,
          entityId: grantEntity.id,
          patch: { baseCurrency: "AED" },
        });
        expect(config.baseCurrency).toBe("AED");
      });

      it("an ordinary admin WITHOUT a grant on the target entity is rejected — the confirmed cross-entity bypass is closed", async () => {
        const beforeConfig = await getEntityConfiguration(prisma, noAccessEntity.id);
        const beforeAuditCount = await prisma.entityConfigurationAuditLog.count();
        expect(beforeConfig).toBeNull();

        await expect(
          saveEntityConfiguration(prisma, {
            actorId: ordinaryAdmin.id,
            entityId: noAccessEntity.id,
            patch: { baseCurrency: "AED" },
          }),
        ).rejects.toThrow(MutationAuthorizationError);

        const afterConfig = await getEntityConfiguration(prisma, noAccessEntity.id);
        const afterAuditCount = await prisma.entityConfigurationAuditLog.count();
        expect(afterConfig).toBeNull(); // no configuration row was created
        expect(afterAuditCount).toBe(beforeAuditCount); // no audit row either
      });

      it("an ordinary admin whose grant on the target entity is later revoked is rejected again", async () => {
        const revocableEntity = await prisma.entity.create({
          data: { code: "admin-revoked-dbb", name: "Admin revoked-grant fixture" },
        });
        await prisma.userEntityAccess.create({ data: { userId: ordinaryAdmin.id, entityId: revocableEntity.id } });
        // DB-C00 item 7: this test exercises entity-grant revocation specifically, not the
        // Masters module check — ensure the module grant is present regardless of test order.
        await prisma.userModuleGrant.upsert({
          where: { userId_module: { userId: ordinaryAdmin.id, module: "masters" } },
          update: {},
          create: { userId: ordinaryAdmin.id, module: "masters" },
        });
        const first = await saveEntityConfiguration(prisma, {
          actorId: ordinaryAdmin.id,
          entityId: revocableEntity.id,
          patch: { baseCurrency: "AED" },
        });
        expect(first.baseCurrency).toBe("AED");

        await prisma.userEntityAccess.delete({
          where: { userId_entityId: { userId: ordinaryAdmin.id, entityId: revocableEntity.id } },
        });
        await expect(
          saveEntityConfiguration(prisma, {
            actorId: ordinaryAdmin.id,
            entityId: revocableEntity.id,
            patch: { defaultPaymentTerms: "Net 30" },
            expectedVersion: first.version,
          }),
        ).rejects.toThrow(MutationAuthorizationError);
      });

      it("a super_admin WITHOUT a grant on the target entity is rejected too — not an exception, consistent with the approved policy", async () => {
        const superAdminNoAccessEntity = await prisma.entity.create({
          data: { code: "super-admin-no-access-dbb", name: "Super admin no-access fixture" },
        });
        const beforeConfig = await getEntityConfiguration(prisma, superAdminNoAccessEntity.id);
        expect(beforeConfig).toBeNull();

        await expect(
          saveEntityConfiguration(prisma, {
            actorId: adminUaeId, // adminUaeId is role "super_admin" — deliberately granted NO
            // access to superAdminNoAccessEntity, unlike configEntity above.
            entityId: superAdminNoAccessEntity.id,
            patch: { baseCurrency: "AED" },
          }),
        ).rejects.toThrow(MutationAuthorizationError);

        const afterConfig = await getEntityConfiguration(prisma, superAdminNoAccessEntity.id);
        expect(afterConfig).toBeNull();
      });

      it("rejects a missing Masters module grant, and accepts once granted — super_admin bypasses this check, an ordinary admin does not", async () => {
        const moduleEntity = await prisma.entity.create({
          data: { code: "admin-module-dbb", name: "Admin module-grant fixture" },
        });
        await prisma.userEntityAccess.create({ data: { userId: ordinaryAdmin.id, entityId: moduleEntity.id } });
        // DB-C00 item 7: earlier tests in this block grant `ordinaryAdmin` the Masters module
        // (a global, non-entity-scoped grant) to isolate their own entity-grant assertions from
        // this test's module assertion — remove it here so this test starts from "no grant",
        // independent of execution order.
        await prisma.userModuleGrant.deleteMany({ where: { userId: ordinaryAdmin.id, module: "masters" } });

        // DB-C00 item 7: there is no `requiredModule` parameter to pass any more — the Masters
        // check below is unconditional. This call omits any module-related argument entirely,
        // which is exactly the shape a future caller forgetting one would use; it must still be
        // rejected for lacking the Masters grant.
        await expect(
          saveEntityConfiguration(prisma, {
            actorId: ordinaryAdmin.id,
            entityId: moduleEntity.id,
            patch: { baseCurrency: "AED" },
          }),
        ).rejects.toThrow(MutationAuthorizationError);

        await prisma.userModuleGrant.create({ data: { userId: ordinaryAdmin.id, module: "masters" } });
        const config = await saveEntityConfiguration(prisma, {
          actorId: ordinaryAdmin.id,
          entityId: moduleEntity.id,
          patch: { baseCurrency: "AED" },
        });
        expect(config.baseCurrency).toBe("AED");

        // Revoking the module grant again rejects a subsequent update.
        await prisma.userModuleGrant.delete({ where: { userId_module: { userId: ordinaryAdmin.id, module: "masters" } } });
        await expect(
          saveEntityConfiguration(prisma, {
            actorId: ordinaryAdmin.id,
            entityId: moduleEntity.id,
            patch: { defaultPaymentTerms: "Net 30" },
            expectedVersion: config.version,
          }),
        ).rejects.toThrow(MutationAuthorizationError);

        // super_admin bypasses the module-grant check entirely, matching requireModule's existing
        // policy everywhere else in this codebase — no masters grant is created for adminUaeId.
        await prisma.userEntityAccess.create({ data: { userId: adminUaeId, entityId: moduleEntity.id } });
        const superAdminConfig = await saveEntityConfiguration(prisma, {
          actorId: adminUaeId,
          entityId: moduleEntity.id,
          patch: { defaultDeliveryTerms: "FOB" },
          expectedVersion: config.version,
        });
        expect(superAdminConfig.defaultDeliveryTerms).toBe("FOB");
      });

      it("an actor deactivated after the entity grant and module checks still cannot write (fresh-actor re-check)", async () => {
        const inactiveActorEntity = await prisma.entity.create({
          data: { code: "inactive-actor-dbb", name: "Inactive-actor fixture" },
        });
        const toDeactivate = await prisma.user.create({
          data: {
            email: "inactive-actor-dbb@security-test.invalid",
            name: "Inactive actor",
            role: "admin",
            active: true,
            password: "not-a-real-hash",
          },
        });
        await prisma.userEntityAccess.create({ data: { userId: toDeactivate.id, entityId: inactiveActorEntity.id } });
        await prisma.userModuleGrant.create({ data: { userId: toDeactivate.id, module: "masters" } });
        await prisma.user.update({ where: { id: toDeactivate.id }, data: { active: false } });

        const beforeAuditCount = await prisma.entityConfigurationAuditLog.count();
        await expect(
          saveEntityConfiguration(prisma, {
            actorId: toDeactivate.id,
            entityId: inactiveActorEntity.id,
            patch: { baseCurrency: "AED" },
          }),
        ).rejects.toThrow(MutationAuthorizationError);
        expect(await getEntityConfiguration(prisma, inactiveActorEntity.id)).toBeNull();
        expect(await prisma.entityConfigurationAuditLog.count()).toBe(beforeAuditCount);
      });
    });
  });
});

describe("DB-B02 — numbering configuration and allocation", () => {
  it("throws a specific error when no active configuration exists yet (never falls back to a guessed format)", async () => {
    await expect(getActiveNumberingConfiguration(prisma, entityUae.id, "company")).rejects.toThrow(
      NumberingConfigurationError,
    );
  });

  it("allocates sequential, zero-padded references once a configuration exists", async () => {
    await setNumberingConfiguration(prisma, {
      entityId: entityUae.id,
      documentType: "company",
      prefix: "TE-UAE-CMP-",
      padding: 6,
      createdBy: adminUaeId,
    });

    const first = await prisma.$transaction((tx) => allocateNumberingReference(tx, entityUae.id, "company", null));
    const second = await prisma.$transaction((tx) => allocateNumberingReference(tx, entityUae.id, "company", null));
    expect(first.reference).toBe("TE-UAE-CMP-000001");
    expect(second.reference).toBe("TE-UAE-CMP-000002");
  });

  it("maintains fully independent sequences per entity", async () => {
    await setNumberingConfiguration(prisma, {
      entityId: entityIndia.id,
      documentType: "company",
      prefix: "TE-IN-CMP-",
      padding: 6,
      createdBy: adminUaeId,
    });
    const india = await prisma.$transaction((tx) => allocateNumberingReference(tx, entityIndia.id, "company", null));
    expect(india.reference).toBe("TE-IN-CMP-000001"); // not continuing the UAE counter
  });

  it("maintains fully independent sequences per document type within the same entity", async () => {
    await setNumberingConfiguration(prisma, {
      entityId: entityUae.id,
      documentType: "enquiry",
      prefix: "TE-UAE-ENQ-",
      padding: 6,
      createdBy: adminUaeId,
    });
    const enquiry = await prisma.$transaction((tx) => allocateNumberingReference(tx, entityUae.id, "enquiry", null));
    expect(enquiry.reference).toBe("TE-UAE-ENQ-000001"); // independent from "company"'s own counter
  });

  it("keeps a period-scoped sequence independent from a non-periodic one, and a format change does not renumber or collide with already-assigned references", async () => {
    await setNumberingConfiguration(prisma, {
      entityId: entityUae.id,
      documentType: "opportunity",
      prefix: "TE-UAE-OPP-",
      padding: 4,
      periodType: "year",
      resetPolicy: "yearly",
      createdBy: adminUaeId,
    });
    // entityUae's EntityConfiguration.timezone ("Asia/Dubai") was set in the DB-B01 block above —
    // the period key below is derived from THAT entity-local timezone, never a process default.
    const currentYear = String(new Date().getUTCFullYear());
    const before = await prisma.$transaction((tx) => allocateNumberingReferenceForEntity(tx, entityUae.id, "opportunity"));
    expect(before.reference).toBe(`TE-UAE-OPP-${currentYear}-0001`);
    expect(before.periodKey).toBe(currentYear);

    // Changing the configured format (new version) must not alter the already-assigned
    // reference above, and the next allocation must continue the SAME period's counter rather
    // than colliding with sequence value 1 under a different format.
    await setNumberingConfiguration(prisma, {
      entityId: entityUae.id,
      documentType: "opportunity",
      prefix: "TE-UAE-OPP-",
      padding: 6, // widened padding — a pure format change
      periodType: "year",
      resetPolicy: "yearly",
      createdBy: adminUaeId,
    });
    const after = await prisma.$transaction((tx) => allocateNumberingReferenceForEntity(tx, entityUae.id, "opportunity"));
    expect(after.sequenceValue).toBe(before.sequenceValue + 1); // continues, does not reset to 1
    // new format, with the period discriminator still present — no collision with "...-0001" above
    expect(after.reference).toBe(`TE-UAE-OPP-${currentYear}-000002`);
  });

  it("critical fix: two different years never produce the same opportunity reference for the same sequence value", async () => {
    await setNumberingConfiguration(prisma, {
      entityId: entityUae.id,
      documentType: "opportunity_year_boundary",
      prefix: "TE-UAE-OPP-",
      padding: 4,
      periodType: "year",
      resetPolicy: "yearly",
      createdBy: adminUaeId,
    });
    const config = await getActiveNumberingConfiguration(prisma, entityUae.id, "opportunity_year_boundary");
    const year2026 = await prisma.$transaction((tx) =>
      allocateNumberingReference(
        tx,
        entityUae.id,
        "opportunity_year_boundary",
        "Asia/Dubai",
        new Date("2026-06-15T10:00:00Z"),
      ),
    );
    const year2027 = await prisma.$transaction((tx) =>
      allocateNumberingReference(
        tx,
        entityUae.id,
        "opportunity_year_boundary",
        "Asia/Dubai",
        new Date("2027-01-10T10:00:00Z"),
      ),
    );
    expect(year2026.periodKey).toBe("2026");
    expect(year2027.periodKey).toBe("2027");
    expect(year2026.reference).not.toBe(year2027.reference);
    expect(year2026.sequenceValue).toBe(1); // 2027 resets its own counter to 1 ...
    expect(year2027.sequenceValue).toBe(1);
    // ... yet the formatted references still never collide, because the period is embedded.
    expect(year2026.reference).toBe(`TE-UAE-OPP-2026-${String(1).padStart(config.padding, "0")}`);
    expect(year2027.reference).toBe(`TE-UAE-OPP-2027-${String(1).padStart(config.padding, "0")}`);
  });

  it("monthly allocation across two different months never collides", async () => {
    await setNumberingConfiguration(prisma, {
      entityId: entityIndia.id,
      documentType: "sales_order",
      prefix: "TE-IN-SO-",
      padding: 4,
      periodType: "month",
      resetPolicy: "monthly",
      createdBy: adminUaeId,
    });
    await upsertEntityConfiguration(prisma, entityIndia.id, { timezone: "Asia/Kolkata" }, adminUaeId);
    const jan = await prisma.$transaction((tx) =>
      allocateNumberingReference(tx, entityIndia.id, "sales_order", "Asia/Kolkata", new Date("2026-01-20T10:00:00Z")),
    );
    const feb = await prisma.$transaction((tx) =>
      allocateNumberingReference(tx, entityIndia.id, "sales_order", "Asia/Kolkata", new Date("2026-02-01T10:00:00Z")),
    );
    expect(jan.periodKey).toBe("2026-01");
    expect(feb.periodKey).toBe("2026-02");
    expect(jan.reference).not.toBe(feb.reference);
    expect(jan.sequenceValue).toBe(1);
    expect(feb.sequenceValue).toBe(1);
  });

  it("entity-local timezone boundary: a near-midnight instant resolves to the entity's own zoned date, not UTC or the process zone", async () => {
    await setNumberingConfiguration(prisma, {
      entityId: entityIndia.id,
      documentType: "enquiry",
      prefix: "TE-IN-ENQ-TZ-",
      padding: 4,
      periodType: "month",
      resetPolicy: "monthly",
      createdBy: adminUaeId,
    });
    // 2026-01-31T20:30:00Z is already 2026-02-01 02:00 in Asia/Kolkata (UTC+5:30) — the period
    // key must follow the entity's own zoned calendar date, not the UTC date.
    const allocation = await prisma.$transaction((tx) =>
      allocateNumberingReference(tx, entityIndia.id, "enquiry", "Asia/Kolkata", new Date("2026-01-31T20:30:00Z")),
    );
    expect(allocation.periodKey).toBe("2026-02");
  });

  it("rejects a periodType/resetPolicy combination that has no behavioural meaning", () => {
    expect(() => assertValidPeriodResetPolicy("year", "never")).toThrow(NumberingConfigurationError);
    expect(() => assertValidPeriodResetPolicy("none", "yearly")).toThrow(NumberingConfigurationError);
    expect(() => assertValidPeriodResetPolicy("month", "yearly")).toThrow(NumberingConfigurationError);
  });

  it("setNumberingConfiguration rejects an invalid periodType/resetPolicy pair and leaves the previous configuration active", async () => {
    const activeBefore = await getActiveNumberingConfiguration(prisma, entityUae.id, "company");
    await expect(
      setNumberingConfiguration(prisma, {
        entityId: entityUae.id,
        documentType: "company",
        prefix: "TE-UAE-CMP-",
        periodType: "year",
        resetPolicy: "never", // mismatched — must be rejected before either statement runs
        createdBy: adminUaeId,
      }),
    ).rejects.toThrow(NumberingConfigurationError);
    const activeAfter = await getActiveNumberingConfiguration(prisma, entityUae.id, "company");
    expect(activeAfter.id).toBe(activeBefore.id); // the valid previous configuration was NOT deactivated
    expect(activeAfter.active).toBe(true);
  });

  it("fails explicitly when periodic numbering has no entity timezone configured, rather than guessing a process default", async () => {
    const noTzEntity = await prisma.entity.create({ data: { code: "no-tz-dbb", name: "No timezone fixture" } });
    await setNumberingConfiguration(prisma, {
      entityId: noTzEntity.id,
      documentType: "opportunity",
      prefix: "TE-NOTZ-OPP-",
      periodType: "year",
      resetPolicy: "yearly",
      createdBy: adminUaeId,
    });
    await expect(
      prisma.$transaction((tx) => allocateNumberingReferenceForEntity(tx, noTzEntity.id, "opportunity")),
    ).rejects.toThrow(NumberingConfigurationError);
  });

  it("repeated configuration save (same values) does not reset or rewrite the sequence state", async () => {
    const beforeState = await prisma.numberingSequenceState.findMany({
      where: { entityId: entityUae.id, documentType: "company" },
    });
    await setNumberingConfiguration(prisma, {
      entityId: entityUae.id,
      documentType: "company",
      prefix: "TE-UAE-CMP-",
      padding: 6,
      createdBy: adminUaeId,
    });
    const afterState = await prisma.numberingSequenceState.findMany({
      where: { entityId: entityUae.id, documentType: "company" },
    });
    expect(afterState).toEqual(beforeState);
  });

  it("only one configuration is ever active per (entityId, documentType) — the DB-level partial unique index, not just application logic", async () => {
    const active = await prisma.numberingConfiguration.findMany({
      where: { entityId: entityUae.id, documentType: "company", active: true },
    });
    expect(active.length).toBe(1);
    const allVersions = await prisma.numberingConfiguration.findMany({
      where: { entityId: entityUae.id, documentType: "company" },
    });
    expect(allVersions.length).toBeGreaterThan(1); // the earlier version is deactivated, not deleted
  });

  it("a business write that fails after allocation rolls back the allocated reference with it (same-transaction semantics)", async () => {
    const beforeState = await prisma.numberingSequenceState.findUniqueOrThrow({
      where: { entityId_documentType_periodKey: { entityId: entityIndia.id, documentType: "company", periodKey: "" } },
    });
    const beforeAllocationCount = await prisma.numberingAllocation.count({
      where: { entityId: entityIndia.id, documentType: "company" },
    });

    await expect(
      // DB-B-Corrections §4: `tx` is used with its own `Prisma.TransactionClient` type here, not
      // cast to `PrismaClient` — `allocateNumberingReference` itself now accepts
      // `Prisma.TransactionClient | PrismaClient` directly, so no unsafe cast is needed at any
      // call site.
      prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        await allocateNumberingReference(tx, entityIndia.id, "company", null);
        throw new Error("simulated business-write failure after allocation");
      }),
    ).rejects.toThrow("simulated business-write failure after allocation");

    const afterState = await prisma.numberingSequenceState.findUniqueOrThrow({
      where: { entityId_documentType_periodKey: { entityId: entityIndia.id, documentType: "company", periodKey: "" } },
    });
    expect(afterState.currentValue).toBe(beforeState.currentValue); // rolled back, not consumed
    const afterAllocationCount = await prisma.numberingAllocation.count({
      where: { entityId: entityIndia.id, documentType: "company" },
    });
    expect(afterAllocationCount).toBe(beforeAllocationCount); // the allocation-log row rolled back too
  });

  it("DB-B Final Closure §2: rejects an attempt to allocate with the top-level PrismaClient directly, not just the transaction-scoped client", async () => {
    await expect(allocateNumberingReference(prisma, entityIndia.id, "company", null)).rejects.toThrow(
      NumberingConfigurationError,
    );
    await expect(allocateNumberingReferenceForEntity(prisma, entityIndia.id, "company")).rejects.toThrow(
      NumberingConfigurationError,
    );
  });

  it("the immutable allocation registry rejects a duplicate (entityId, documentType, reference) at the database level", async () => {
    const config = await getActiveNumberingConfiguration(prisma, entityIndia.id, "company");
    const duplicateReference = `${config.prefix}${String(999999).padStart(config.padding, "0")}${config.suffix}`;
    await prisma.numberingAllocation.create({
      data: {
        entityId: entityIndia.id,
        documentType: "company",
        periodKey: "",
        reference: duplicateReference,
        sequenceValue: 999999,
        configId: config.id,
      },
    });
    await expect(
      prisma.numberingAllocation.create({
        data: {
          entityId: entityIndia.id,
          documentType: "company",
          periodKey: "",
          reference: duplicateReference,
          sequenceValue: 999999,
          configId: config.id,
        },
      }),
    ).rejects.toThrow();
  });

  it("withBoundedNumberingRetry retries only the specific transient error codes, bounded, then re-runs the whole operation", async () => {
    let attempts = 0;
    const retryableError = Object.assign(new Error("simulated write conflict"), { code: "P2034" });

    const result = await withBoundedNumberingRetry(async () => {
      attempts += 1;
      if (attempts < 3) {
        throw retryableError;
      }
      return "succeeded";
    });

    expect(result).toBe("succeeded");
    expect(attempts).toBe(3);
  });

  it("withBoundedNumberingRetry does not retry a non-transient error", async () => {
    let attempts = 0;
    await expect(
      withBoundedNumberingRetry(async () => {
        attempts += 1;
        throw new Error("a genuine application error, not SQLite contention");
      }),
    ).rejects.toThrow("a genuine application error, not SQLite contention");
    expect(attempts).toBe(1);
  });

  it("withBoundedNumberingRetry gives up after its bound and surfaces the last error", async () => {
    let attempts = 0;
    const retryableError = Object.assign(new Error("perpetual contention"), { code: "P2034" });
    await expect(
      withBoundedNumberingRetry(async () => {
        attempts += 1;
        throw retryableError;
      }, 3),
    ).rejects.toThrow("perpetual contention");
    expect(attempts).toBe(3);
  });

  /**
   * Genuine independent-connection concurrency — the explicit DB-B acceptance requirement the
   * DB-A security suite's own `connection_limit=1`/`isolate:false` configuration deliberately
   * does NOT (and was documented as not intending to) provide. Two real, separate
   * `PrismaClient` instances, each its own SQLite connection (WAL mode + a busy_timeout so a
   * genuine lock wait is retried by SQLite itself rather than failing immediately), racing
   * concurrent allocations against the SAME (entityId, documentType, periodKey) counter.
   *
   * DB-B Final Closure §2: each allocation below is now wrapped in its own
   * `client.$transaction(...)`, per the corrected atomic-numbering contract — this test is still
   * counter-concurrency evidence only (it never persists a business record alongside the
   * allocation; the dedicated test further below does that), but it now exercises the SAME
   * transaction-scoped call pattern every real caller must use, rather than the bare client the
   * contract now rejects outright.
   */
  describe("independent-connection concurrency (genuine, not simulated)", () => {
    let clientA: PrismaClient;
    let clientB: PrismaClient;
    let concurrencyEntity: { id: number };

    beforeAll(async () => {
      concurrencyEntity = await prisma.entity.create({
        data: { code: "concurrency-dbb", name: "Concurrency fixture entity" },
      });
      await setNumberingConfiguration(prisma, {
        entityId: concurrencyEntity.id,
        documentType: "company",
        prefix: "TE-CONC-CMP-",
        padding: 6,
        createdBy: adminUaeId,
      });

      const databaseUrl = process.env.DATABASE_URL!;
      clientA = new PrismaClient({ datasourceUrl: databaseUrl });
      clientB = new PrismaClient({ datasourceUrl: databaseUrl });
      await clientA.$queryRawUnsafe("PRAGMA busy_timeout = 5000");
      await clientB.$queryRawUnsafe("PRAGMA busy_timeout = 5000");
    });

    afterAll(async () => {
      await clientA.$disconnect();
      await clientB.$disconnect();
    });

    it("6 concurrent allocations across two independent connections never produce a duplicate reference", async () => {
      // Each allocation is now its own short interactive transaction (DB-B Final Closure §2's
      // corrected contract), not a bare two-statement call — genuinely heavier per call than the
      // prior round's un-transacted version. Reduced from 20 to 6 concurrent callers (3 per
      // connection): at 20, Prisma's query-engine IPC itself (not just SQLite's own
      // `busy_timeout`-governed lock wait, which the pragma in `beforeAll` already covers)
      // intermittently reported a "Socket timeout" under the resulting querying/queue pressure —
      // an engine-process contention ceiling, not a defect in the atomic-numbering contract this
      // test exists to prove. 6 concurrent interactive transactions across 2 independent
      // connections is still genuine, non-simulated concurrency (never 1 writer at a time by
      // construction), comfortably below that ceiling.
      const allocate = (client: PrismaClient) =>
        withBoundedNumberingRetry(() =>
          client.$transaction(
            (tx) => allocateNumberingReference(tx, concurrencyEntity.id, "company", null),
            { maxWait: 15000, timeout: 15000 },
          ),
        );

      const calls: Array<Promise<{ reference: string; sequenceValue: number }>> = [];
      for (let i = 0; i < 3; i += 1) {
        calls.push(allocate(clientA));
        calls.push(allocate(clientB));
      }
      const results = await Promise.all(calls);

      const references = results.map((r) => r.reference);
      expect(new Set(references).size).toBe(references.length); // no duplicates

      const sequenceValues = results.map((r) => r.sequenceValue).sort((a, b) => a - b);
      expect(sequenceValues).toEqual(Array.from({ length: 6 }, (_, i) => i + 1)); // no gaps, no reuse

      const finalState = await prisma.numberingSequenceState.findUniqueOrThrow({
        where: {
          entityId_documentType_periodKey: {
            entityId: concurrencyEntity.id,
            documentType: "company",
            periodKey: "",
          },
        },
      });
      expect(finalState.currentValue).toBe(6);
    }, 20000);

    /**
     * DB-B-Corrections §4: the test above is genuine counter-allocation concurrency evidence,
     * but it never exercised allocation and a real business-record insert together. This test
     * does: each competing transaction authorizes, allocates, persists a synthetic Company row,
     * and commits or rolls back as one operation — across two independent connections.
     */
    it("independent-connection transactions each authorize, allocate, and persist a synthetic business record atomically", async () => {
      await setNumberingConfiguration(prisma, {
        entityId: concurrencyEntity.id,
        documentType: "company_tx",
        prefix: "TE-CONC-TX-",
        padding: 6,
        createdBy: adminUaeId,
      });

      const runTransactionally = (client: PrismaClient) =>
        withBoundedNumberingRetry(() =>
          client.$transaction(async (tx) => {
            const actor = await tx.user.findUnique({ where: { id: adminUaeId } });
            if (!actor || !actor.active) {
              throw new Error("actor is not active — authorization denied");
            }
            const allocation = await allocateNumberingReference(
              tx,
              concurrencyEntity.id,
              "company_tx",
              null,
            );
            return tx.company.create({
              data: {
                entityId: concurrencyEntity.id,
                reference: allocation.reference,
                legalName: `Synthetic Company ${allocation.reference}`,
                normalizedName: `synthetic company ${allocation.reference}`.toLowerCase(),
                ownerId: adminUaeId,
                createdBy: adminUaeId,
              },
            });
          }),
        );

      const calls: Array<Promise<{ id: number; reference: string }>> = [];
      for (let i = 0; i < 6; i += 1) {
        calls.push(runTransactionally(clientA));
        calls.push(runTransactionally(clientB));
      }
      const created = await Promise.all(calls);

      const references = created.map((c) => c.reference);
      expect(new Set(references).size).toBe(references.length); // no duplicate committed references

      const committedCompanies = await prisma.company.findMany({
        where: { entityId: concurrencyEntity.id, reference: { startsWith: "TE-CONC-TX-" } },
      });
      expect(committedCompanies.length).toBe(references.length); // no partial/orphan business records

      const allocationRows = await prisma.numberingAllocation.findMany({
        where: { entityId: concurrencyEntity.id, documentType: "company_tx" },
      });
      expect(allocationRows.length).toBe(references.length); // no orphan allocations beyond committed records
    });
  });
});

describe("DB-B03 — master-data foundation", () => {
  it("seeds the exact three approved primary requirement categories", async () => {
    await seedApprovedRequirementTaxonomy(prisma);
    const categories = await prisma.requirementCategory.findMany({ orderBy: { sortOrder: "asc" } });
    expect(categories.map((c) => c.code)).toEqual(["new_machinery", "spares", "service"]);
  });

  it("seeds Custom Machinery and Process Development/R&D as subcategories of New Machinery", async () => {
    const newMachinery = await prisma.requirementCategory.findUniqueOrThrow({
      where: { code: "new_machinery" },
    });
    const subcategories = await prisma.requirementSubcategory.findMany({
      where: { categoryId: newMachinery.id },
      orderBy: { sortOrder: "asc" },
    });
    expect(subcategories.map((s) => s.code)).toEqual(["custom_machinery", "process_development_rd"]);
  });

  it("seeds exactly the five approved questionnaire-form mappings with correct category/subcategory links", async () => {
    const mappings = await prisma.questionnaireMapping.findMany({
      orderBy: { sortOrder: "asc" },
      include: { category: true, subcategory: true },
    });
    expect(mappings.map((m) => m.formCode)).toEqual([
      "TE-QF-001",
      "TE-QF-002",
      "TE-QF-003",
      "TE-QF-004",
      "TE-QF-005",
    ]);
    expect(mappings.find((m) => m.formCode === "TE-QF-003")?.subcategory?.code).toBe("custom_machinery");
    expect(mappings.find((m) => m.formCode === "TE-QF-005")?.subcategory?.code).toBe(
      "process_development_rd",
    );
    expect(mappings.find((m) => m.formCode === "TE-QF-001")?.subcategory).toBeNull();
  });

  it("re-running the seed is idempotent: it does not duplicate rows or overwrite a later owner edit", async () => {
    await prisma.requirementCategory.update({
      where: { code: "spares" },
      data: { label: "Spares (owner-renamed)" },
    });
    await seedApprovedRequirementTaxonomy(prisma);

    const categories = await prisma.requirementCategory.findMany();
    expect(categories.length).toBe(3); // no duplicates
    const spares = categories.find((c) => c.code === "spares");
    expect(spares?.label).toBe("Spares (owner-renamed)"); // owner edit preserved, not overwritten
  });

  it("MasterList enforces at most one GLOBAL row per (category, code), while an entity-specific addition with the same code is allowed", async () => {
    await prisma.masterList.create({ data: { category: "industry", code: "extrusion", label: "Extrusion" } });
    await expect(
      prisma.masterList.create({ data: { category: "industry", code: "extrusion", label: "Duplicate global" } }),
    ).rejects.toThrow();

    const entitySpecific = await prisma.masterList.create({
      data: { category: "industry", code: "extrusion", label: "Entity override", entityId: entityUae.id },
    });
    expect(entitySpecific.entityId).toBe(entityUae.id);
    await prisma.masterList.delete({ where: { id: entitySpecific.id } });
    await prisma.masterList.deleteMany({ where: { category: "industry", code: "extrusion", entityId: null } });
  });

  it("deactivating a MasterList row (retirement) does not delete it, preserving historical meaning", async () => {
    const row = await prisma.masterList.create({
      data: { category: "lossReason", code: "price-sectest", label: "Lost on price (fixture)" },
    });
    await prisma.masterList.update({ where: { id: row.id }, data: { active: false } });
    const stillPresent = await prisma.masterList.findUniqueOrThrow({ where: { id: row.id } });
    expect(stillPresent.active).toBe(false);
    await prisma.masterList.delete({ where: { id: row.id } });
  });

  describe("DB-B-Corrections §6 — questionnaire category/subcategory composite-FK integrity", () => {
    it("accepts a subcategory that genuinely belongs to the stated category", async () => {
      const newMachinery = await prisma.requirementCategory.findUniqueOrThrow({ where: { code: "new_machinery" } });
      const customMachinery = await prisma.requirementSubcategory.findFirstOrThrow({
        where: { categoryId: newMachinery.id, code: "custom_machinery" },
      });
      const mapping = await prisma.questionnaireMapping.create({
        data: {
          formCode: "TE-QF-TEST-VALID",
          title: "Composite FK positive control",
          categoryId: newMachinery.id,
          subcategoryId: customMachinery.id,
        },
      });
      expect(mapping.subcategoryId).toBe(customMachinery.id);
      await prisma.questionnaireMapping.delete({ where: { id: mapping.id } });
    });

    it("accepts a mapping with no subcategory (optional association preserved)", async () => {
      const newMachinery = await prisma.requirementCategory.findUniqueOrThrow({ where: { code: "new_machinery" } });
      const mapping = await prisma.questionnaireMapping.create({
        data: {
          formCode: "TE-QF-TEST-NOSUB",
          title: "Composite FK optional-subcategory control",
          categoryId: newMachinery.id,
          subcategoryId: null,
        },
      });
      expect(mapping.subcategoryId).toBeNull();
      await prisma.questionnaireMapping.delete({ where: { id: mapping.id } });
    });

    it("rejects a subcategory that belongs to a DIFFERENT category, with the composite-FK constraint error", async () => {
      const newMachinery = await prisma.requirementCategory.findUniqueOrThrow({ where: { code: "new_machinery" } });
      const spares = await prisma.requirementCategory.findUniqueOrThrow({ where: { code: "spares" } });
      const customMachinery = await prisma.requirementSubcategory.findFirstOrThrow({
        where: { categoryId: newMachinery.id, code: "custom_machinery" },
      });

      await expect(
        prisma.questionnaireMapping.create({
          data: {
            formCode: "TE-QF-TEST-MISMATCH",
            title: "Composite FK mismatch — must be rejected",
            categoryId: spares.id, // mismatched on purpose: customMachinery belongs to new_machinery
            subcategoryId: customMachinery.id,
          },
        }),
      ).rejects.toMatchObject({ code: "P2003" });
    });
  });
});

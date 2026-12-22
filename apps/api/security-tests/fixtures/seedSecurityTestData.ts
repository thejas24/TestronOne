import bcrypt from "bcryptjs";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { prisma } from "../../src/lib/prisma.js";
import { grantAllEntityAccess, grantModules, defaultModulesForRole } from "../../src/lib/userPermissions.js";
import { PERSONAS, TEST_PASSWORD, type PersonaKey } from "./personas.js";

function writeFixtureUploadFile(relativePath: string) {
  const uploadRoot = process.env.UPLOAD_ROOT ? resolve(process.env.UPLOAD_ROOT) : null;
  if (!uploadRoot) {
    throw new Error("UPLOAD_ROOT is not set — refusing to write a fixture upload file to an unknown location.");
  }
  mkdirSync(uploadRoot, { recursive: true });
  writeFileSync(join(uploadRoot, relativePath), "%PDF-1.4 security-test fixture placeholder\n");
}

export type SeededContext = {
  entityIds: Record<"uae" | "india", number>;
  userIds: Record<PersonaKey, number>;
  companyIds: Record<"uae" | "india", number>;
  leadIds: Record<"uae" | "india", number>;
  quotationIds: Record<"uae" | "india", number>;
  documentIds: Record<"uae" | "india", number>;
};

/** Idempotent-ish: wipes only the rows this fixture itself owns, then recreates them. */
export async function seedSecurityTestData(): Promise<SeededContext> {
  // Clean slate for a deterministic run (child rows cascade via onDelete: Cascade where defined).
  await prisma.userModuleGrant.deleteMany({});
  await prisma.userEntityAccess.deleteMany({});
  await prisma.editAuditLog.deleteMany({});
  await prisma.quotationLineItem.deleteMany({});
  await prisma.quotation.deleteMany({});
  await prisma.leadDocument.deleteMany({});
  await prisma.activity.deleteMany({});
  await prisma.lead.deleteMany({});
  await prisma.company.deleteMany({});
  await prisma.user.deleteMany({});
  await prisma.entityCountry.deleteMany({});
  await prisma.entity.deleteMany({});
  await prisma.numberSequence.deleteMany({});

  // CRM-P0-DB (DB-A): `upsert` by `code`/`country`, not `create` — a background process this
  // app's own boot sequence starts (e.g. from a prior test file's `buildTestApp()` in the
  // same single-forked run) can re-touch Entity/EntityCountry asynchronously between files.
  // `deleteMany` above does not guarantee nothing recreates a row before this point; `upsert`
  // makes this fixture idempotent against that race instead of failing on a unique conflict.
  const uae = await prisma.entity.upsert({
    where: { code: "uae" },
    create: { code: "uae", name: "Fixture Testron Entity (UAE)", active: true, isFallback: true },
    update: { name: "Fixture Testron Entity (UAE)", active: true, isFallback: true },
  });
  const india = await prisma.entity.upsert({
    where: { code: "india" },
    create: { code: "india", name: "Fixture Testron Entity (India)", active: true },
    update: { name: "Fixture Testron Entity (India)", active: true, isFallback: false },
  });
  await prisma.entityCountry.upsert({
    where: { country: "united arab emirates" },
    create: { entityId: uae.id, country: "united arab emirates" },
    update: { entityId: uae.id },
  });
  await prisma.entityCountry.upsert({
    where: { country: "india" },
    create: { entityId: india.id, country: "india" },
    update: { entityId: india.id },
  });

  const passwordHash = await bcrypt.hash(TEST_PASSWORD, 12);
  const userIds = {} as Record<PersonaKey, number>;
  for (const persona of PERSONAS) {
    const user = await prisma.user.create({
      data: {
        name: persona.name,
        email: persona.email,
        password: passwordHash,
        role: persona.role,
        jobTitle: "Security Test Fixture",
        active: persona.active,
        mustChangePassword: false,
      },
    });
    userIds[persona.key] = user.id;

    if (persona.role === "super_admin") {
      await grantAllEntityAccess(user.id);
    } else {
      for (const code of persona.entityCodes) {
        const entityId = code === "uae" ? uae.id : india.id;
        await prisma.userEntityAccess.upsert({
          where: { userId_entityId: { userId: user.id, entityId } },
          create: { userId: user.id, entityId },
          update: {},
        });
      }
    }

    const modules = defaultModulesForRole(persona.role);
    if (modules) {
      await grantModules(user.id, modules);
    }
  }

  // P0-004 reproduction fixture: an admin explicitly granted the (normally super-admin-only)
  // "quotation_sheets" module via the Permissions screen, as could happen in production, while
  // holding an entity grant for UAE only. This is the realistic shape of the P0-004 risk: a
  // module grant that is not itself entity-scoped.
  await grantModules(userIds.adminUae, ["quotation_sheets"]);

  // CRM-P0-DB (DB-A07): one Company per entity, same-entity-scoped, so fixture Leads can
  // reference a real, correctly-scoped Company rather than leaving companyId null — the
  // mandatory Lead-requires-same-entity-Company relationship must not be weakened just to
  // keep these fixtures simple. companyId stays nullable at the schema level today (DB-A05,
  // caller adaptation, is separate, broader work), but these fixtures use it correctly.
  const companyIds = {} as Record<"uae" | "india", number>;
  const companyFixtures = [
    { code: "uae" as const, entityId: uae.id, ownerId: userIds.adminUae, legalName: "Acme Fixture Trading LLC", country: "united arab emirates" },
    { code: "india" as const, entityId: india.id, ownerId: userIds.adminIndia, legalName: "Delta Fixtures Pvt Ltd", country: "india" },
  ];
  for (const cfx of companyFixtures) {
    const company = await prisma.company.create({
      data: {
        entityId: cfx.entityId,
        reference: `TE-${cfx.code.toUpperCase()}-CMP-SECTEST-01`,
        legalName: cfx.legalName,
        normalizedName: cfx.legalName.toLowerCase().trim(),
        country: cfx.country,
        classification: "customer",
        ownerId: cfx.ownerId,
        createdBy: cfx.ownerId,
      },
    });
    companyIds[cfx.code] = company.id;
  }

  // One representative lead + activity + quotation + document per entity.
  const leadIds = {} as Record<"uae" | "india", number>;
  const quotationIds = {} as Record<"uae" | "india", number>;
  const documentIds = {} as Record<"uae" | "india", number>;

  const leadFixtures = [
    { code: "uae" as const, entityId: uae.id, ownerId: userIds.adminUae, leadNumber: "TE-SECTEST-UAE-01", company: "Acme Fixture Trading LLC", country: "united arab emirates" },
    { code: "india" as const, entityId: india.id, ownerId: userIds.adminIndia, leadNumber: "TE-SECTEST-IN-01", company: "Delta Fixtures Pvt Ltd", country: "india" },
  ];

  for (const fx of leadFixtures) {
    const lead = await prisma.lead.create({
      data: {
        entityId: fx.entityId,
        companyId: companyIds[fx.code],
        leadNumber: fx.leadNumber,
        customerName: `${fx.company} Contact`,
        companyName: fx.company,
        companyAddress: "123 Fixture Street",
        city: "Fixture City",
        state: "Fixture State",
        country: fx.country,
        contactPerson: "Fixture Contact",
        contactPersonDesignation: "Procurement Manager",
        email: `lead-${fx.code}@security-test.invalid`,
        phone: "+000000000",
        website: "https://security-test.invalid",
        industryType: "Testing",
        reference: "security-test-fixture",
        status: "quotation",
        ownerId: fx.ownerId,
        notes: "Synthetic security-test fixture lead.",
      },
    });
    leadIds[fx.code] = lead.id;

    await prisma.activity.create({
      data: {
        leadId: lead.id,
        type: "note",
        summary: "Security-test fixture activity.",
        createdBy: fx.ownerId,
      },
    });

    const quotation = await prisma.quotation.create({
      data: {
        leadId: lead.id,
        quotationNumber: `TE-QTN-SECTEST-${fx.code.toUpperCase()}-01`,
        revision: 1,
        status: "draft",
        currency: fx.code === "uae" ? "AED" : "INR",
        incoterms: "EXW",
        validityDays: 30,
        paymentTerms: "Fixture terms",
        deliveryTerms: "Fixture terms",
        warrantyTerms: "Fixture terms",
        packingTerms: "Fixture terms",
        inspectionTerms: "Fixture terms",
        originCountry: fx.country,
        documentContent: {
          companyProfileAbout: "Security-test fixture company profile.",
          companyProfileMission: "Security-test fixture mission statement.",
          companyProfileVision: "Security-test fixture vision statement.",
          coreCompetencies: "Security-test fixture core competencies.",
          manufacturingFacility: "Security-test fixture manufacturing facility.",
          industriesServed: "Security-test fixture industries served.",
          whyTestronPoints: ["Fixture reliability", "Fixture quality"],
        },
        preparedById: fx.ownerId,
        issuingEntityCode: fx.code,
      },
    });
    quotationIds[fx.code] = quotation.id;

    await prisma.quotationLineItem.create({
      data: {
        quotationId: quotation.id,
        sortOrder: 0,
        description: "Fixture line item",
        material: "N/A",
        hsnCode: "0000",
        qty: 1,
        unit: "pcs",
        unitPrice: 100,
        lineTotal: 100,
      },
    });

    const document = await prisma.leadDocument.create({
      data: {
        leadId: lead.id,
        uploadedBy: fx.ownerId,
        originalName: "fixture.pdf",
        storedName: `security-test-fixture-${fx.code}.pdf`,
        path: `security-test-fixture-${fx.code}.pdf`,
        mimeType: "application/pdf",
        size: 0,
        documentType: "quote",
      },
    });
    documentIds[fx.code] = document.id;
    writeFixtureUploadFile(document.path);
  }

  return {
    entityIds: { uae: uae.id, india: india.id },
    userIds,
    companyIds,
    leadIds,
    quotationIds,
    documentIds,
  };
}

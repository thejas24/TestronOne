import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PrismaClient } from "@prisma/client";
import { beforeEach, afterEach, describe, expect, it } from "vitest";
import {
  cleanupRunOwnedEnvironment,
  createRunOwnedEnvironment,
  initializeRunDatabase,
  TEST_RUNS_DIR,
  type RunOwnedEnvironment,
} from "../../src/lib/testRunEnvironment.js";
import { DatabasePathRejected } from "../../src/lib/databasePathGuard.js";
import {
  APPROVED_ENTITY_DEFAULTS,
  ConfigurationInitializationRejected,
  initializeSystemConfiguration,
  SYSTEM_INIT_ACTOR_ID,
} from "../../src/lib/configurationInitializer.js";

/**
 * DB-C05 — configuration-initializer tests. Each test owns its own disposable run-owned
 * environment directly (same self-contained pattern dbC04IndependentReviewCorrections.test.ts
 * uses) — never a shared or preserved database. Persisted state is verified with a direct
 * Prisma connection to the run's own database file, not merely by trusting the function's
 * return value.
 */

const ORIGINAL_ENV = { ...process.env };
afterEach(() => {
  process.env.DATABASE_URL = ORIGINAL_ENV.DATABASE_URL;
  process.env.UPLOAD_ROOT = ORIGINAL_ENV.UPLOAD_ROOT;
  process.env.RUN_CAPABILITY_TOKEN = ORIGINAL_ENV.RUN_CAPABILITY_TOKEN;
});

let suiteCounter = 0;
function freshSuite(): string {
  suiteCounter += 1;
  return `dbc05init-${process.pid}-${suiteCounter}`;
}

function authorize(env: RunOwnedEnvironment): void {
  process.env.DATABASE_URL = `file:${env.databasePath.replace(/\\/g, "/")}`;
  process.env.UPLOAD_ROOT = env.uploadDir;
  process.env.RUN_CAPABILITY_TOKEN = env.capabilityToken;
}

async function queryAll<T = Record<string, unknown>>(env: RunOwnedEnvironment, sql: string): Promise<T[]> {
  const prisma = new PrismaClient({ datasourceUrl: `file:${env.databasePath.replace(/\\/g, "/")}` });
  try {
    return await prisma.$queryRawUnsafe<T[]>(sql);
  } finally {
    await prisma.$disconnect();
  }
}

function useInitializedFixture() {
  let fixture: RunOwnedEnvironment | undefined;
  let functionalStart = 0;

  // Separate hook budgets keep synchronous schema creation outside the 5s test.
  beforeEach(() => {
    const start = performance.now();
    fixture = createRunOwnedEnvironment({ suite: freshSuite() });
    initializeRunDatabase(fixture);
    authorize(fixture);
    const ms = performance.now() - start;
    process.stderr.write("D2 single preparation ms " + ms + "\n");
    expect(ms, "fixture preparation").toBeLessThan(12000);
    functionalStart = performance.now();
  }, 12000);

  afterEach(() => {
    if (!fixture) return;
    const start = performance.now();
    const env = fixture;
    fixture = undefined;
    const result = cleanupRunOwnedEnvironment(env);
    expect(result.cleaned, result.reason).toBe(true);
    const ms = performance.now() - start;
    process.stderr.write("D2 single cleanup ms " + ms + "\n");
    expect(ms, "fixture cleanup").toBeLessThan(3000);
  }, 3000);

  function verifyFunctionalBudget() {
    const ms = performance.now() - functionalStart;
    process.stderr.write("D2 single functional ms " + ms + "\n");
    expect(ms, "functional assertions").toBeLessThan(5000);
  }

  return { current: () => fixture!, verifyFunctionalBudget };
}

describe("DB-C05.2 — authorization and fresh initialization", () => {
  const { current, verifyFunctionalBudget } = useInitializedFixture();
  it("rejects a call missing explicitlyAuthorized: true, even with a valid run-owned target", async () => {
    const env = current();
    await expect(
      // @ts-expect-error — deliberately omitting the required literal to prove it is enforced at runtime too.
      initializeSystemConfiguration({ expectedSuite: env.suite }),
    ).rejects.toThrow(ConfigurationInitializationRejected);
    verifyFunctionalBudget();
  }, 5000);

  it("rejects initialization against a non-run-owned path (DATABASE_URL pointed outside the run-owned root)", async () => {
    const env = current();
    process.env.DATABASE_URL = `file:${resolve(TEST_RUNS_DIR, "..", "not-run-owned.sqlite").replace(/\\/g, "/")}`;
    await expect(
      initializeSystemConfiguration({ expectedSuite: env.suite, explicitlyAuthorized: true }),
    ).rejects.toThrow(DatabasePathRejected);
    verifyFunctionalBudget();
  }, 5000);

  it("rejects initialization against a preserved/protected database path (dev.local.sqlite)", async () => {
    const env = current();
    process.env.DATABASE_URL = `file:${resolve("prisma", "dev.local.sqlite").replace(/\\/g, "/")}`;
    await expect(
      initializeSystemConfiguration({ expectedSuite: env.suite, explicitlyAuthorized: true }),
    ).rejects.toThrow(DatabasePathRejected);
    verifyFunctionalBudget();
  }, 5000);

  it("rejects initialization when the connected database's schema does not match the authoritative reference", async () => {
    const env = current();
    const prisma = new PrismaClient({ datasourceUrl: `file:${env.databasePath.replace(/\\/g, "/")}` });
    try {
      await prisma.$executeRawUnsafe(`CREATE TABLE DbC05DriftSentinel (id INTEGER PRIMARY KEY)`);
    } finally {
      await prisma.$disconnect();
    }
    await expect(
      initializeSystemConfiguration({ expectedSuite: env.suite, explicitlyAuthorized: true }),
    ).rejects.toThrow(ConfigurationInitializationRejected);
    verifyFunctionalBudget();
  }, 5000);

  it("succeeds against a fresh, authorized, schema-correct, empty run-owned database", async () => {
    const env = current();
    const result = await initializeSystemConfiguration({ expectedSuite: env.suite, explicitlyAuthorized: true });
    expect(result.entities.map((e) => e.status)).toEqual(["created", "created"]);
    expect(result.entityConfigurations.every((c) => c.status === "created")).toBe(true);
    expect(result.numberingConfigurations).toHaveLength(8);
    expect(result.numberingConfigurations.every((n) => n.status === "created")).toBe(true);
    verifyFunctionalBudget();
  }, 5000);
});

describe("DB-C05.3/.4 — approved entity defaults, currency, timezone", () => {
  const { current, verifyFunctionalBudget } = useInitializedFixture();
  it("creates exactly the approved India/UAE entity codes, currencies, and timezones", async () => {
    const env = current();
    await initializeSystemConfiguration({ expectedSuite: env.suite, explicitlyAuthorized: true });
    const rows = await queryAll<{ code: string; baseCurrency: string; timezone: string }>(
      env,
      `SELECT e.code AS code, c.baseCurrency AS baseCurrency, c.timezone AS timezone
       FROM Entity e JOIN EntityConfiguration c ON c.entityId = e.id ORDER BY e.code`,
    );
    expect(rows).toEqual([
      { code: "india", baseCurrency: "INR", timezone: "Asia/Kolkata" },
      { code: "uae", baseCurrency: "AED", timezone: "Asia/Dubai" },
    ]);
    verifyFunctionalBudget();
  }, 5000);

  it("never sets USD as an enabled baseCurrency for either entity (USD remains merely ISO-4217-recognized, not enabled)", async () => {
    const env = current();
    await initializeSystemConfiguration({ expectedSuite: env.suite, explicitlyAuthorized: true });
    const rows = await queryAll<{ baseCurrency: string }>(env, `SELECT baseCurrency FROM EntityConfiguration`);
    expect(rows.map((r) => r.baseCurrency)).not.toContain("USD");
    verifyFunctionalBudget();
  }, 5000);

  it("does not populate legal identity, registered address, registration numbers, or banking details", async () => {
    const env = current();
    await initializeSystemConfiguration({ expectedSuite: env.suite, explicitlyAuthorized: true });
    const rows = await queryAll<{ legalName: string; address: string; tradeLicense: string; trn: string; bankDetailsText: string }>(
      env,
      `SELECT legalName, address, tradeLicense, trn, bankDetailsText FROM Entity`,
    );
    for (const row of rows) {
      expect(row.legalName).toBe("");
      expect(row.address).toBe("");
      expect(row.tradeLicense).toBe("");
      expect(row.trn).toBe("");
      expect(row.bankDetailsText).toBe("");
    }
    verifyFunctionalBudget();
  }, 5000);
});

describe("DB-C05.5 — requirement categories and questionnaire masters", () => {
  const { current, verifyFunctionalBudget } = useInitializedFixture();
  it("seeds exactly the three approved requirement categories and five questionnaire mappings, correctly mapped", async () => {
    const env = current();
    await initializeSystemConfiguration({ expectedSuite: env.suite, explicitlyAuthorized: true });
    const categories = await queryAll<{ code: string }>(env, `SELECT code FROM RequirementCategory ORDER BY code`);
    expect(categories.map((c) => c.code)).toEqual(["new_machinery", "service", "spares"]);

    const mappings = await queryAll<{ formCode: string; categoryCode: string }>(
      env,
      `SELECT m.formCode AS formCode, c.code AS categoryCode FROM QuestionnaireMapping m
       JOIN RequirementCategory c ON c.id = m.categoryId ORDER BY m.formCode`,
    );
    expect(mappings).toEqual([
      { formCode: "TE-QF-001", categoryCode: "new_machinery" },
      { formCode: "TE-QF-002", categoryCode: "spares" },
      { formCode: "TE-QF-003", categoryCode: "new_machinery" },
      { formCode: "TE-QF-004", categoryCode: "service" },
      { formCode: "TE-QF-005", categoryCode: "new_machinery" },
    ]);
    verifyFunctionalBudget();
  }, 5000);
});

describe("DB-C05.6 — numbering configuration, no allocations", () => {
  const { current, verifyFunctionalBudget } = useInitializedFixture();
  it("creates the approved continuous-numbering configuration for every entity/document-type combination", async () => {
    const env = current();
    await initializeSystemConfiguration({ expectedSuite: env.suite, explicitlyAuthorized: true });
    const rows = await queryAll<{ entityCode: string; documentType: string; prefix: string; padding: number; periodType: string }>(
      env,
      `SELECT e.code AS entityCode, n.documentType AS documentType, n.prefix AS prefix, n.padding AS padding, n.periodType AS periodType
       FROM NumberingConfiguration n JOIN Entity e ON e.id = n.entityId ORDER BY e.code, n.documentType`,
    );
    expect(rows).toEqual([
      { entityCode: "india", documentType: "company", prefix: "TE-IN-CMP-", padding: 6, periodType: "none" },
      { entityCode: "india", documentType: "enquiry", prefix: "TE-IN-ENQ-", padding: 6, periodType: "none" },
      { entityCode: "india", documentType: "opportunity", prefix: "TE-IN-OPP-", padding: 6, periodType: "none" },
      { entityCode: "india", documentType: "sales_order", prefix: "TE-IN-SO-", padding: 6, periodType: "none" },
      { entityCode: "uae", documentType: "company", prefix: "TE-UAE-CMP-", padding: 6, periodType: "none" },
      { entityCode: "uae", documentType: "enquiry", prefix: "TE-UAE-ENQ-", padding: 6, periodType: "none" },
      { entityCode: "uae", documentType: "opportunity", prefix: "TE-UAE-OPP-", padding: 6, periodType: "none" },
      { entityCode: "uae", documentType: "sales_order", prefix: "TE-UAE-SO-", padding: 6, periodType: "none" },
    ]);
    verifyFunctionalBudget();
  }, 5000);

  it("creates no NumberingAllocation rows (configuration only, never an actual allocated reference)", async () => {
    const env = current();
    await initializeSystemConfiguration({ expectedSuite: env.suite, explicitlyAuthorized: true });
    const rows = await queryAll(env, `SELECT COUNT(*) AS n FROM NumberingAllocation`);
    expect(Number((rows[0] as { n: number }).n)).toBe(0);
    verifyFunctionalBudget();
  }, 5000);
});

describe("DB-C05.8 — create-only, idempotent re-initialization", () => {
  const { current, verifyFunctionalBudget } = useInitializedFixture();
  it("a second run creates no duplicate entities, configurations, or numbering configurations", async () => {
    const env = current();
    await initializeSystemConfiguration({ expectedSuite: env.suite, explicitlyAuthorized: true });
    const second = await initializeSystemConfiguration({ expectedSuite: env.suite, explicitlyAuthorized: true });
    expect(second.entities.map((e) => e.status)).toEqual(["already-existing", "already-existing"]);
    expect(second.entityConfigurations.map((c) => c.status)).toEqual(["already-existing", "already-existing"]);
    expect(second.numberingConfigurations.every((n) => n.status === "already-existing")).toBe(true);

    const entityCount = await queryAll(env, `SELECT COUNT(*) AS n FROM Entity`);
    expect(Number((entityCount[0] as { n: number }).n)).toBe(2);
    const configCount = await queryAll(env, `SELECT COUNT(*) AS n FROM EntityConfiguration`);
    expect(Number((configCount[0] as { n: number }).n)).toBe(2);
    const numberingCount = await queryAll(env, `SELECT COUNT(*) AS n FROM NumberingConfiguration`);
    expect(Number((numberingCount[0] as { n: number }).n)).toBe(8);
    verifyFunctionalBudget();
  }, 5000);

  it("preserves an owner-edited EntityConfiguration exactly as the owner left it, never resetting it to approved defaults", async () => {
    const env = current();
    await initializeSystemConfiguration({ expectedSuite: env.suite, explicitlyAuthorized: true });
    const prisma = new PrismaClient({ datasourceUrl: `file:${env.databasePath.replace(/\\/g, "/")}` });
    try {
      const indiaEntity = await prisma.entity.findUniqueOrThrow({ where: { code: "india" } });
      // Synthetic owner edit, disposable test database only — never a real financial value.
      await prisma.entityConfiguration.update({
        where: { entityId: indiaEntity.id },
        data: { baseCurrency: "USD", timezone: "Asia/Kolkata", ownerConfiguredAt: new Date(), version: { increment: 1 } },
      });
    } finally {
      await prisma.$disconnect();
    }

    const second = await initializeSystemConfiguration({ expectedSuite: env.suite, explicitlyAuthorized: true });
    expect(second.entityConfigurations.find((c) => c.code === "india")?.status).toBe("skipped-owner-configured");

    const rows = await queryAll<{ baseCurrency: string }>(
      env,
      `SELECT c.baseCurrency AS baseCurrency FROM EntityConfiguration c
       JOIN Entity e ON e.id = c.entityId WHERE e.code = 'india'`,
    );
    expect(rows[0]?.baseCurrency).toBe("USD");
    verifyFunctionalBudget();
  }, 5000);

  it("preserves an existing active NumberingConfiguration version, never creating a new version on re-run", async () => {
    const env = current();
    const first = await initializeSystemConfiguration({ expectedSuite: env.suite, explicitlyAuthorized: true });
    const beforeIds = await queryAll<{ id: number }>(env, `SELECT id FROM NumberingConfiguration ORDER BY id`);
    const second = await initializeSystemConfiguration({ expectedSuite: env.suite, explicitlyAuthorized: true });
    const afterIds = await queryAll<{ id: number }>(env, `SELECT id FROM NumberingConfiguration ORDER BY id`);
    expect(afterIds).toEqual(beforeIds);
    expect(first.numberingConfigurations).toHaveLength(8);
    expect(second.numberingConfigurations.every((n) => n.status === "already-existing")).toBe(true);
    verifyFunctionalBudget();
  }, 5000);

  it("handles concurrent initialization calls against the same database with a controlled, non-silent result (no duplicate rows)", async () => {
    const env = current();
    const results = await Promise.allSettled([
      initializeSystemConfiguration({ expectedSuite: env.suite, explicitlyAuthorized: true }),
      initializeSystemConfiguration({ expectedSuite: env.suite, explicitlyAuthorized: true }),
    ]);
    // SQLite serializes the two transactions; both may fulfill (one creating, one then seeing
    // already-existing) or one may reject with a controlled, visible error (e.g. a unique-
    // constraint or "database is locked" error) — either way, no duplicate rows is the invariant
    // that actually matters, verified directly below rather than assumed from the promises alone.
    expect(results.every((r) => r.status === "fulfilled" || r.reason instanceof Error)).toBe(true);
    const entityCount = await queryAll(env, `SELECT COUNT(*) AS n FROM Entity WHERE code IN ('india','uae')`);
    expect(Number((entityCount[0] as { n: number }).n)).toBe(2);
    const numberingCount = await queryAll(env, `SELECT COUNT(*) AS n FROM NumberingConfiguration`);
    expect(Number((numberingCount[0] as { n: number }).n)).toBe(8);
    verifyFunctionalBudget();
  }, 5000);

  it("rolls back entirely on an induced partial failure — no entity or configuration row is left behind", async () => {
    const env = current();
    const prisma = new PrismaClient({ datasourceUrl: `file:${env.databasePath.replace(/\\/g, "/")}` });
    try {
      // Pre-create the India entity with a known id, then plant a conflicting, inactive
      // NumberingConfiguration row for (entityId, "company", version 1) — the exact version
      // `setNumberingConfiguration` would try to insert for a document type with no active
      // configuration yet, forcing its own insert to violate the @@unique([entityId,
      // documentType, version]) constraint partway through the initializer's transaction.
      const india = await prisma.entity.create({ data: { code: "india", name: "Testron India", active: true } });
      await prisma.numberingConfiguration.create({
        data: {
          entityId: india.id,
          documentType: "company",
          prefix: "CONFLICT-",
          padding: 6,
          version: 1,
          active: false,
          createdBy: SYSTEM_INIT_ACTOR_ID,
        },
      });
    } finally {
      await prisma.$disconnect();
    }

    await expect(
      initializeSystemConfiguration({ expectedSuite: env.suite, explicitlyAuthorized: true }),
    ).rejects.toThrow();

    // The India EntityConfiguration write happens earlier in the same transaction than the
    // numbering-configuration write that fails — if the transaction rolled back correctly, it
    // must not exist either, despite having "succeeded" moments before the later failure.
    const configCount = await queryAll(
      env,
      `SELECT COUNT(*) AS n FROM EntityConfiguration c JOIN Entity e ON e.id = c.entityId WHERE e.code = 'india'`,
    );
    expect(Number((configCount[0] as { n: number }).n)).toBe(0);
    // The pre-planted conflicting row itself must be untouched (still inactive, still "CONFLICT-").
    const planted = await queryAll<{ prefix: string; active: number }>(
      env,
      `SELECT prefix, active FROM NumberingConfiguration WHERE documentType = 'company'`,
    );
    expect(planted).toEqual([{ prefix: "CONFLICT-", active: false }]);
    verifyFunctionalBudget();
  }, 5000);
});

describe("DB-C05 — zero business data after initialization", () => {
  const { current, verifyFunctionalBudget } = useInitializedFixture();
  it("leaves zero business records and zero administrator accounts after initialization against an otherwise-empty database", async () => {
    const env = current();
    await initializeSystemConfiguration({ expectedSuite: env.suite, explicitlyAuthorized: true });

    const businessTables = [
      "Company",
      "CompanyAddress",
      "CompanyFacility",
      "CompanyContact",
      "Enquiry",
      "Lead",
      "Quotation",
      "QuotationRevisionSnapshot",
      "Product",
      "NumberingAllocation",
      "User",
    ];
    for (const table of businessTables) {
      const rows = await queryAll(env, `SELECT COUNT(*) AS n FROM ${table}`);
      expect(Number((rows[0] as { n: number }).n), `expected zero rows in ${table}`).toBe(0);
    }
    verifyFunctionalBudget();
  }, 5000);
});

describe("DB-C05 — ordinary startup never auto-runs configuration initialization", () => {
  it("index.ts does not import or call the configuration initializer", () => {
    const indexSource = readFileSync(resolve("src", "index.ts"), "utf8");
    expect(indexSource).not.toMatch(/configurationInitializer/);
    expect(indexSource).not.toMatch(/initializeSystemConfiguration/);
  });
});

describe("approved defaults manifest, sanity", () => {
  it("matches the owner-approved India/UAE codes and numbering namespaces exactly", () => {
    expect(APPROVED_ENTITY_DEFAULTS.india).toMatchObject({ code: "india", baseCurrency: "INR", timezone: "Asia/Kolkata", numberingNamespace: "TE-IN" });
    expect(APPROVED_ENTITY_DEFAULTS.uae).toMatchObject({ code: "uae", baseCurrency: "AED", timezone: "Asia/Dubai", numberingNamespace: "TE-UAE" });
  });
});

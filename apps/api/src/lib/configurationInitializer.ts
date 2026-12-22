import { PrismaClient } from "@prisma/client";
import { DatabaseSync } from "node:sqlite";
import { assertRunOwnedDatabaseConfigured } from "./testRunEnvironment.js";
import { assertStaticEnvironmentAuthorized } from "./staticEnvironmentAuthorization.js";
import { assertOpenedDatabaseIdentity } from "./databasePathGuard.js";
import { computeExpectedFingerprintFromAuthoritativeSql } from "./startupDatabaseGate.js";
import { buildFingerprint, fingerprintOf, type SchemaManifestRow } from "./schemaFingerprint.js";
import { seedApprovedRequirementTaxonomy } from "./masterData.js";
import { setNumberingConfiguration } from "./numberingEngine.js";

/**
 * DB-C05.2 — the dedicated, explicit configuration-initialization operation.
 *
 * Kept deliberately separate from: fresh schema creation (`prisma/sql/create_database.sh`),
 * ordinary application startup (`index.ts` → `runStartupDatabaseGate()`, which never calls
 * this module), administrator provisioning (DB-C06, not yet built), and synthetic test-fixture
 * seeding (`security-tests/fixtures/seedSecurityTestData.ts`, which plants business-record
 * fixtures for authorization tests, not system configuration).
 *
 * Reuses, rather than duplicates, every existing mechanism this phase is told to reuse:
 *   - run-ownership + capability-token authorization: `assertRunOwnedDatabaseConfigured()`
 *     (DB-C03/DB-C04's own mechanism — same registry, same OWNER.json/capability-token checks).
 *   - authoritative schema-identity verification: `computeExpectedFingerprintFromAuthoritativeSql()`
 *     + `buildFingerprint()` (the exact DB-C03 §7 independent-reference check, exported from
 *     `startupDatabaseGate.ts` for this reuse rather than reimplemented here).
 *   - entity configuration storage/validation: `upsertEntityConfiguration()` (DB-B01's own
 *     "trusted system initialization" write path — explicitly documented there as reserved for
 *     exactly this use).
 *   - requirement/questionnaire master data: `seedApprovedRequirementTaxonomy()` (DB-B03,
 *     already idempotent/create-only, unmodified here).
 *   - numbering configuration: `setNumberingConfiguration()` (DB-B02), wrapped below so that a
 *     repeat call never creates an unwanted new version when one is already active (DB-B02's own
 *     function is a version-and-deactivate-previous primitive, not itself idempotent by design —
 *     idempotency is this caller's responsibility, exactly as its own doc comment states).
 *
 * This module intentionally has NO Prisma model of its own and defines NO new configuration
 * framework — it is pure orchestration over models and services that already exist.
 */

export class ConfigurationInitializationRejected extends Error {}

/**
 * Sentinel actor id recorded on every `EntityConfigurationAuditLog`/`NumberingConfiguration.
 * createdBy` row this module writes. `User.id` is a Prisma autoincrement `Int` starting at 1,
 * so `0` can never collide with a real user — this is a deliberate, documented "this was system
 * initialization" marker, never a fabricated human administrator (no `User` row is created or
 * referenced; `editedBy`/`createdBy` carry no foreign-key constraint to `User` in the current
 * schema, so writing this sentinel violates no database constraint).
 */
export const SYSTEM_INIT_ACTOR_ID = 0;

export const APPROVED_ENTITY_DEFAULTS = {
  india: { code: "india", displayName: "Testron India", baseCurrency: "INR", timezone: "Asia/Kolkata", numberingNamespace: "TE-IN" },
  uae: { code: "uae", displayName: "Testron UAE", baseCurrency: "AED", timezone: "Asia/Dubai", numberingNamespace: "TE-UAE" },
} as const;

export type ApprovedEntityCode = keyof typeof APPROVED_ENTITY_DEFAULTS;

/**
 * DB-C05.6 — the four approved continuous-numbering document types and their reference-string
 * document-type codes, so the first allocation (never made by this module — configuration only)
 * would read `TE-IN-CMP-000001` etc. `documentType` here is the engine's own free-text config
 * field (see `NumberingConfiguration.documentType`'s schema comment); `code` is only the fragment
 * this module's `prefix` embeds, not a second parallel enum.
 */
const APPROVED_NUMBERING_DOCUMENT_TYPES: ReadonlyArray<{ documentType: string; code: string }> = [
  { documentType: "company", code: "CMP" },
  { documentType: "enquiry", code: "ENQ" },
  { documentType: "opportunity", code: "OPP" },
  { documentType: "sales_order", code: "SO" },
];

export type RecordStatus = "created" | "already-existing" | "skipped-owner-configured";

export interface ConfigurationInitializationResult {
  absolutePath: string;
  entities: Array<{ code: ApprovedEntityCode; entityId: number; status: RecordStatus }>;
  entityConfigurations: Array<{ code: ApprovedEntityCode; status: RecordStatus }>;
  requirementTaxonomySeeded: true;
  numberingConfigurations: Array<{ code: ApprovedEntityCode; documentType: string; status: RecordStatus }>;
}

export interface InitializeSystemConfigurationParams {
  /** The exact run-owned suite this call is authorized against — never defaulted, so a caller
   *  must name the run it means to initialize; there is no "current suite" guess. Required
   *  unless `staticTarget` is given instead. */
  expectedSuite?: string;
  /** Must be passed literally `true`. This is the "explicit configuration-initialization
   *  authorization" requirement: a caller that only passes `expectedSuite` and forgets this flag
   *  is rejected rather than silently proceeding — and because this value is never read from an
   *  environment variable, there is no broad env-var bypass for DB-C07 (or anything else) to
   *  inherit later; a future caller must still pass this literal at its own call site. */
  explicitlyAuthorized: true;
  /**
   * DB-C07B preparation — the STATIC-policy alternative to `expectedSuite`. When given, this
   * call is authorized against a permanent, fixed-path registry environment (via
   * `staticEnvironmentAuthorization.ts`'s `assertStaticEnvironmentAuthorized(environmentId,
   * "configInit")`) instead of a disposable run-owned one. Mutually exclusive with
   * `expectedSuite`; every existing RUN_SCOPED caller is unaffected by this field's mere
   * existence, since it is optional and unused unless explicitly supplied.
   */
  staticTarget?: { environmentId: string };
}

/**
 * Runs the full DB-C05 configuration-initialization sequence against the one run-owned,
 * disposable database the caller's `expectedSuite` names. Verifies, in order: positively
 * authorized run ownership + capability token (`assertRunOwnedDatabaseConfigured`); foreign-key
 * enforcement; current authoritative schema identity — then performs every configuration write
 * inside one transaction, so a failure partway through can never leave inconsistent
 * configuration (DB-C05.8). Create-only throughout: an existing owner-edited
 * `EntityConfiguration` (`ownerConfiguredAt` already set) or an existing active
 * `NumberingConfiguration` for a given (entity, documentType) is left untouched and reported as
 * `"skipped-owner-configured"` / `"already-existing"`, never overwritten.
 */
export async function initializeSystemConfiguration(
  params: InitializeSystemConfigurationParams,
): Promise<ConfigurationInitializationResult> {
  if (params.explicitlyAuthorized !== true) {
    throw new ConfigurationInitializationRejected(
      "initializeSystemConfiguration requires explicitlyAuthorized: true, passed literally by the caller — " +
        "never inferred, never read from an environment variable. Ordinary application startup never passes " +
        "this, so it can never trigger configuration initialization by accident.",
    );
  }

  // 1. Environment authorization — branches on which target the caller named. RUN_SCOPED (the
  // original, unchanged DB-C03/DB-C04 mechanism): throws on a non-run-owned path, a
  // preserved/protected database such as dev.local.sqlite/A-LEGACY-ACTIVE, a wrong-suite
  // marker, a missing/forged registry entry, an abandoned owner, or a missing/mismatched
  // RUN_CAPABILITY_TOKEN. STATIC (DB-C07B preparation): throws unless the named environment is
  // a registered STATIC-policy environment explicitly authorized for the "configInit" operation
  // specifically — never inferred from that environment's own blanket `permissions.write`.
  // DB-C07B checkpoint correction — bind to the CANONICAL path the authorization check itself
  // positively validated, never to a second, independent re-parse of the raw `DATABASE_URL`
  // environment variable. Re-deriving the path a second time (as this module previously did)
  // reopens exactly the gap authorization is meant to close: "what was authorized" and "what
  // actually gets connected to" could silently diverge if the two parses ever disagreed (a
  // trailing slash, a case difference on a case-insensitive filesystem, URL-encoding, a relative
  // segment) — using the authorization result's own `databasePath` for the actual connection
  // below makes that impossible by construction.
  let canonicalDatabasePath: string;
  if (params.staticTarget) {
    canonicalDatabasePath = assertStaticEnvironmentAuthorized(params.staticTarget.environmentId, "configInit").databasePath;
  } else if (params.expectedSuite) {
    canonicalDatabasePath = assertRunOwnedDatabaseConfigured(params.expectedSuite).databasePath;
  } else {
    throw new ConfigurationInitializationRejected("Either expectedSuite or staticTarget must be given.");
  }
  const absolutePath = canonicalDatabasePath;
  const canonicalDatabaseUrl = `file:${absolutePath.replace(/\\/g, "/")}`;

  // 2. Foreign-key enforcement + current authoritative schema identity — reuses the exact
  // DB-C03 §6/§7 checks `runStartupDatabaseGate()` itself performs, via its own exported helper
  // and `schemaFingerprint.ts`'s `buildFingerprint()`, rather than a second implementation. Also
  // reuses `assertOpenedDatabaseIdentity()` — the same live `PRAGMA database_list` + foreign-key
  // check `runStartupDatabaseGate()` performs on its own connection — so this probe connection
  // is positively confirmed to have actually opened the canonical, authorized path, not merely
  // asked to.
  const probe = new PrismaClient({ datasourceUrl: canonicalDatabaseUrl });
  try {
    await probe.$queryRawUnsafe(`PRAGMA foreign_keys = ON;`);
    await assertOpenedDatabaseIdentity((sql) => probe.$queryRawUnsafe<Array<Record<string, unknown>>>(sql), absolutePath);
    const fkViolations = await probe.$queryRawUnsafe<Array<Record<string, unknown>>>(`PRAGMA foreign_key_check;`);
    if (fkViolations.length > 0) {
      throw new ConfigurationInitializationRejected(`PRAGMA foreign_key_check found violations: ${JSON.stringify(fkViolations)}.`);
    }
    const expectedFingerprint = await computeExpectedFingerprintFromAuthoritativeSql();
    const { fingerprint: actualFingerprint } = await buildFingerprint(absolutePath);
    if (actualFingerprint !== expectedFingerprint) {
      throw new ConfigurationInitializationRejected(
        `schema-identity mismatch: connected database's fingerprint (${actualFingerprint}) does not match the ` +
          `authoritative schema fingerprint (${expectedFingerprint}) computed from initial_create.sql. ` +
          "Refusing to initialize configuration against a database that is not on the current schema.",
      );
    }
  } finally {
    await probe.$disconnect();
  }

  // 3. The actual configuration writes, inside one transaction (DB-C05.8: a partial failure
  // must never leave inconsistent configuration).
  const writer = new PrismaClient({ datasourceUrl: canonicalDatabaseUrl });
  try {
    return await writer.$transaction(async (tx) => {
      // DB-C07B checkpoint round 2, item A — the probe connection above being verified proves
      // nothing about THIS, separate, writer connection: a prior round verified only the probe,
      // then opened an unverified writer for the actual mutation. Re-run the same identity + FK
      // checks on the writer's own transaction connection, before its first mutation.
      await tx.$queryRawUnsafe(`PRAGMA foreign_keys = ON;`);
      await assertOpenedDatabaseIdentity((sql) => tx.$queryRawUnsafe<Array<Record<string, unknown>>>(sql), absolutePath);
      const writerFkViolations = await tx.$queryRawUnsafe<Array<Record<string, unknown>>>(`PRAGMA foreign_key_check;`);
      if (writerFkViolations.length > 0) {
        throw new ConfigurationInitializationRejected(
          `PRAGMA foreign_key_check found violations on the writer connection: ${JSON.stringify(writerFkViolations)}.`,
        );
      }

      const entities: ConfigurationInitializationResult["entities"] = [];
      for (const code of Object.keys(APPROVED_ENTITY_DEFAULTS) as ApprovedEntityCode[]) {
        const defaults = APPROVED_ENTITY_DEFAULTS[code];
        const existing = await tx.entity.findUnique({ where: { code: defaults.code } });
        const entity = existing ?? (await tx.entity.create({ data: { code: defaults.code, name: defaults.displayName, active: true } }));
        entities.push({ code, entityId: entity.id, status: existing ? "already-existing" : "created" });
      }

      const entityConfigurations: ConfigurationInitializationResult["entityConfigurations"] = [];
      for (const entity of entities) {
        const defaults = APPROVED_ENTITY_DEFAULTS[entity.code];
        const existingConfig = await tx.entityConfiguration.findUnique({ where: { entityId: entity.entityId } });
        if (existingConfig) {
          // A row already exists — whether created by an earlier run of this very initializer
          // (`ownerConfiguredAt` still null, since this module deliberately never stamps it — see
          // below) or by an explicit owner save (`ownerConfiguredAt` set, via the separate,
          // authorized `saveEntityConfiguration` mutation path, never this one) — leave it
          // entirely untouched either way; only the reported status distinguishes which.
          entityConfigurations.push({
            code: entity.code,
            status: existingConfig.ownerConfiguredAt ? "skipped-owner-configured" : "already-existing",
          });
          continue;
        }
        // Deliberately NOT `upsertEntityConfiguration()` (entityConfiguration.ts): that function
        // is documented to always stamp `ownerConfiguredAt`, by design, for the "trusted
        // initialization of a brand-new entity's defaults" case it was written for — which would
        // make a system-seeded default indistinguishable from a real owner save on the very next
        // call to this initializer. A direct `create` with `ownerConfiguredAt: null` preserves the
        // "system default, not yet owner-confirmed" state this field's own schema comment
        // documents, and a hand-written audit row below still records system initialization
        // truthfully (`editKind: "system-initialization"`, actor `SYSTEM_INIT_ACTOR_ID` — never a
        // fabricated human administrator).
        const created = await tx.entityConfiguration.create({
          data: { entityId: entity.entityId, baseCurrency: defaults.baseCurrency, timezone: defaults.timezone, ownerConfiguredAt: null },
        });
        await tx.entityConfigurationAuditLog.create({
          data: {
            configId: created.id,
            editedBy: SYSTEM_INIT_ACTOR_ID,
            editKind: "system-initialization",
            changes: { baseCurrency: defaults.baseCurrency, timezone: defaults.timezone },
          },
        });
        entityConfigurations.push({ code: entity.code, status: "created" });
      }

      await seedApprovedRequirementTaxonomy(tx);

      const numberingConfigurations: ConfigurationInitializationResult["numberingConfigurations"] = [];
      for (const entity of entities) {
        const defaults = APPROVED_ENTITY_DEFAULTS[entity.code];
        for (const docType of APPROVED_NUMBERING_DOCUMENT_TYPES) {
          const existingActive = await tx.numberingConfiguration.findFirst({
            where: { entityId: entity.entityId, documentType: docType.documentType, active: true },
          });
          if (existingActive) {
            // Already has an active configuration — whether from this initializer's own earlier
            // run or an owner-made change — never create a new version on top of it.
            numberingConfigurations.push({ code: entity.code, documentType: docType.documentType, status: "already-existing" });
            continue;
          }
          await setNumberingConfiguration(tx, {
            entityId: entity.entityId,
            documentType: docType.documentType,
            prefix: `${defaults.numberingNamespace}-${docType.code}-`,
            padding: 6,
            periodType: "none",
            resetPolicy: "never",
            createdBy: SYSTEM_INIT_ACTOR_ID,
          });
          numberingConfigurations.push({ code: entity.code, documentType: docType.documentType, status: "created" });
        }
      }

      return { absolutePath, entities, entityConfigurations, requirementTaxonomySeeded: true, numberingConfigurations };
    });
  } finally {
    await writer.$disconnect();
  }
}

// DB-C07B checkpoint round 2, item C — tables this verification EXPECTS to hold rows after a
// bare configuration-initialization run: exactly the system-configuration/system-audit tables
// `initializeSystemConfiguration()` above itself populates (india+uae Entity/EntityConfiguration,
// their audit log, NumberingConfiguration, and DB-B03's three approved RequirementCategory rows
// with their RequirementSubcategory/QuestionnaireMapping children). Every OTHER table in the
// live schema — enumerated dynamically below, never a second hand-maintained list — must have
// zero rows: this is deliberately wider than DB-C05's own original 11-table list, which was
// written before several business/session/sequence tables existed and was never meant as the
// complete boundary of "business data".
const EXPECTED_NONZERO_AFTER_CONFIG_INIT = new Set([
  "Entity",
  "EntityConfiguration",
  "EntityConfigurationAuditLog",
  "NumberingConfiguration",
  "RequirementCategory",
  "RequirementSubcategory",
  "QuestionnaireMapping",
]);

// SQLite's own bookkeeping tables — never application data, never meaningful to a "zero business
// data" check either way.
const SQLITE_INTERNAL_TABLES = new Set(["_prisma_migrations", "sqlite_sequence"]);

export interface VerifyStaticConfigurationParams {
  environmentId: string;
}

export interface VerifyStaticConfigurationResult {
  absolutePath: string;
  entityConfigurations: Array<{ code: ApprovedEntityCode; entityId: number; baseCurrency: string | null; timezone: string | null }>;
  requirementCategoryCount: number;
  questionnaireMappingCount: number;
  numberingConfigurationCount: number;
  zeroBusinessDataConfirmed: true;
  checkedZeroTables: string[];
}

// H2-B2 verifies the pristine post-initialization state only. It must never
// invoke a seeder or allocate references. Resolve generated keys by business key.
function checkInitialRows(db: DatabaseSync) {
  type Row = Record<string, unknown>;
  const reject = (reason: string): never => { throw new ConfigurationInitializationRejected(reason); };
  const count = (table: string) => Number(db.prepare('SELECT count(*) AS n FROM "' + table + '"').get()!.n);
  const remaining = new Map<string, Row[]>();
  for (const table of EXPECTED_NONZERO_AFTER_CONFIG_INIT) {
    // At most eight records in any approved table. One more proves excess
    // without materializing the contents of an arbitrarily large table.
    const rows = db.prepare('SELECT * FROM "' + table + '" LIMIT 9').all();
    remaining.set(table, rows);
  }

  function take(table: string, key: Row, fields: Row) {
    const rows = remaining.get(table)!;
    const where = table + " " + JSON.stringify(key);
    const matches = rows.filter((r) => Object.entries(key).every(([k, v]) => r[k] === v));
    if (matches.length !== 1) reject(where + ": expected one record, found " + matches.length);
    const row = matches[0];
    rows.splice(rows.indexOf(row), 1);
    if (!Number.isSafeInteger(row.id) || Number(row.id) <= 0) reject(where + ": invalid generated id");
    for (const [name, expected] of Object.entries(fields)) {
      if (row[name] !== expected) reject(where + ": incorrect " + name);
    }
    // Prisma can store milliseconds; SQLite defaults use date/time text.
    for (const name of ["createdAt", "updatedAt"]) {
      if (!(name in row)) continue;
      const value = row[name];
      const valid = typeof value === "number"
        ? Number.isSafeInteger(value) && Number.isFinite(new Date(value).getTime())
        : typeof value === "string" && /^\d{4}-\d\d-\d\d[ T]\d\d:\d\d:\d\d/.test(value) && Number.isFinite(Date.parse(value));
      if (!valid) reject(where + ": invalid " + name);
    }
    return Number(row.id);
  }

  const entityConfigurations: VerifyStaticConfigurationResult["entityConfigurations"] = [];
  for (const defaults of Object.values(APPROVED_ENTITY_DEFAULTS)) {
    const { code, displayName, baseCurrency, timezone, numberingNamespace } = defaults;
    const entityId = take("Entity", { code }, {
      name: displayName, active: 1, legalName: "", address: "", tradeLicense: "", trn: "",
      trnLabel: "TRN", website: "", email: "", phone: "", standardTermsText: "", bankDetailsText: "", isFallback: 0,
    });
    const configId = take("EntityConfiguration", { entityId }, {
      baseCurrency, timezone, financialYearStartMonth: null, defaultPaymentTerms: "", defaultDeliveryTerms: "",
      defaultWarrantyTerms: "", documentBrandingTemplateRef: "", extendedSettingsVersion: 1,
      extendedSettingsJson: null, ownerConfiguredAt: null, version: 1,
    });
    entityConfigurations.push({ code, entityId, baseCurrency, timezone });
    const auditId = take("EntityConfigurationAuditLog", { configId }, {
      editedBy: SYSTEM_INIT_ACTOR_ID, editKind: "system-initialization",
    });
    // Compare JSON members, not their serialization or order. Count keys before
    // decoding so duplicate members cannot disappear during object parsing.
    const audit = db.prepare(`SELECT CASE WHEN json_valid(changes, 9) THEN
      json_type(changes) = 'object' AND (SELECT count(*) FROM json_each(changes)) = 2
      AND json_extract(changes, '$.baseCurrency') = ? AND json_extract(changes, '$.timezone') = ?
      ELSE 0 END AS valid FROM EntityConfigurationAuditLog WHERE id = ?`).get(baseCurrency, timezone, auditId);
    if (audit?.valid !== 1) reject("EntityConfigurationAuditLog " + code + ": incorrect changes");

    for (const doc of APPROVED_NUMBERING_DOCUMENT_TYPES) {
      take("NumberingConfiguration", { entityId, documentType: doc.documentType }, {
        prefix: numberingNamespace + "-" + doc.code + "-", suffix: "", padding: 6, periodType: "none",
        resetPolicy: "never", version: 1, active: 1, createdBy: SYSTEM_INIT_ACTOR_ID,
      });
    }
  }

  // Pin the approved DB-B03 manifest from masterData.ts:seedApprovedRequirementTaxonomy.
  // Its only exported interface writes through Prisma, so never call it here.
  const category = (code: string, label: string, sortOrder: number) =>
    take("RequirementCategory", { code }, { label, sortOrder, active: 1 });
  const machinery = category("new_machinery", "New Machinery", 1);
  const spares = category("spares", "Spares", 2);
  const service = category("service", "Service", 3);
  const subcategory = (code: string, label: string, sortOrder: number) =>
    take("RequirementSubcategory", { code, categoryId: machinery }, { label, sortOrder, active: 1 });
  const custom = subcategory("custom_machinery", "Custom Machinery", 1);
  const development = subcategory("process_development_rd", "Process Development and R&D", 2);
  const mapping = (formCode: string, title: string, sortOrder: number, categoryId: number, subcategoryId: number | null) =>
    take("QuestionnaireMapping", { formCode }, { title, sortOrder, categoryId, subcategoryId, active: 1 });
  mapping("TE-QF-001", "New Machinery and Extrusion Line Requirements", 1, machinery, null);
  mapping("TE-QF-002", "Twin Screw Extruder Spare Parts Requirements", 2, spares, null);
  mapping("TE-QF-003", "Custom Machinery Requirements", 3, machinery, custom);
  mapping("TE-QF-004", "Service, Maintenance and Refurbishment Requirements", 4, service, null);
  mapping("TE-QF-005", "Process Development and R&D Requirements", 5, machinery, development);

  for (const [table, rows] of remaining) {
    if (rows.length) reject(table + ": unexpected record id " + rows[0].id);
  }
  return {
    entityConfigurations,
    requirementCategoryCount: count("RequirementCategory"),
    questionnaireMappingCount: count("QuestionnaireMapping"),
    numberingConfigurationCount: count("NumberingConfiguration"),
  };
}

/**
 * DB-C07B checkpoint item 6, corrected in round 2 (item C) — the dedicated, GENUINELY READ-ONLY
 * verification step for a STATIC target's cutover sequence. Opens the database via Node's
 * built-in `node:sqlite` `DatabaseSync` with `{ readOnly: true }` — the exact mechanism already
 * established by `scripts/verify-db-integrity.cjs` and relied on by `startupDatabaseGate.ts` for
 * its own in-memory reference checks — which maps to `SQLITE_OPEN_READONLY` at the OS/SQLite
 * level: a genuinely read-only connection, not merely an ordinary read-write connection that
 * happens not to issue a write. No new dependency.
 *
 * Verifies, with exact expected values, not just presence: exactly 2 operational entities, india
 * = INR/Asia/Kolkata, uae = AED/Asia/Dubai; exactly 3 requirement categories; exactly 5
 * questionnaire mappings; exactly 8 numbering configurations (2 entities × 4 approved document
 * types); then enumerates the COMPLETE current schema via `sqlite_master` (never a hardcoded
 * table list) and confirms every table that is not one of the 7 system-configuration/audit
 * tables listed above has zero rows — covering every business, customer-document, account,
 * session, and transactional table that exists today, and any added later, automatically.
 *
 * Authorized via the "readOnly" operation specifically — never "configInit" or
 * "administratorProvisioning" — since this writes nothing and provisions nothing.
 */
export async function verifyStaticConfigurationAndZeroBusinessData(
  params: VerifyStaticConfigurationParams,
): Promise<VerifyStaticConfigurationResult> {
  const authorized = assertStaticEnvironmentAuthorized(params.environmentId, "readOnly");
  const absolutePath = authorized.databasePath;

  const db = new DatabaseSync(absolutePath, { readOnly: true });
  try {
    await assertOpenedDatabaseIdentity(async (sql) => db.prepare(sql).all() as Array<Record<string, unknown>>, absolutePath);
    // One read snapshot for schema, relationships, configuration and emptiness.
    // Match startupDatabaseGate's independent schema on the SAME open connection.
    db.exec("BEGIN");
    const manifest = db.prepare(`SELECT type, name, tbl_name, sql FROM sqlite_master
      WHERE type IN ('table','index','trigger') AND name NOT LIKE 'sqlite_%'`).all() as unknown as SchemaManifestRow[];
    for (const row of manifest) row.sql = (row.sql ?? "").trim();
    manifest.sort((a, b) => a.type === b.type ? a.name.localeCompare(b.name) : a.type.localeCompare(b.type));
    if (fingerprintOf(manifest) !== await computeExpectedFingerprintFromAuthoritativeSql()) {
      throw new ConfigurationInitializationRejected("Schema mismatch against initial_create.sql; cannot confirm complete table coverage.");
    }
    const violation = db.prepare("PRAGMA foreign_key_check;").get();
    if (violation) {
      throw new ConfigurationInitializationRejected("Foreign key mismatch in " + violation.table + " referencing " + violation.parent);
    }
    const verified = checkInitialRows(db);
    const allTables = (db.prepare(`SELECT name FROM sqlite_master WHERE type = 'table'`).all() as Array<{ name: string }>)
      .map((row) => row.name)
      .filter((name) => !SQLITE_INTERNAL_TABLES.has(name) && !name.startsWith("sqlite_"));
    const checkedZeroTables: string[] = [];
    for (const table of allTables) {
      if (EXPECTED_NONZERO_AFTER_CONFIG_INIT.has(table)) continue;
      const row = db.prepare(`SELECT COUNT(*) AS n FROM "${table}"`).get() as { n: number };
      const count = Number(row.n);
      if (count !== 0) {
        throw new ConfigurationInitializationRejected(`expected zero rows in "${table}", found ${count}.`);
      }
      checkedZeroTables.push(table);
    }

    db.exec("ROLLBACK");
    return {
      absolutePath,
      ...verified,
      zeroBusinessDataConfirmed: true,
      checkedZeroTables,
    };
  } finally {
    db.close();
  }
}

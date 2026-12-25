import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { resolve } from "node:path";
import { PrismaClient } from "@prisma/client";
import { DatabasePathRejected, assertOpenedDatabaseIdentity, validateDatabaseUrl, validateUploadRoot } from "./databasePathGuard.js";
import { API_DIR, ENVIRONMENTS } from "./environmentRegistryAccess.js";
import { buildFingerprint, fingerprintOf, type SchemaManifestRow } from "./schemaFingerprint.js";
import { assertRunScopedStartupAuthorization } from "./testRunEnvironment.js";
import { assertStaticEnvironmentAuthorizedFor } from "./staticEnvironmentAuthorization.js";

/**
 * DB-C03 §5-7 — the one fail-closed gate ordinary application startup must pass before it is
 * allowed to open a writable connection, perform any business write, or bind an HTTP listener.
 *
 * Deliberately reuses the DB-C02 environment registry and path guard rather than introducing a
 * second, competing validation framework (§5's own instruction). Order of checks mirrors §5-7:
 * pre-connect path/environment authorization -> required-file-exists -> upload-root
 * authorization -> post-connect PRAGMA identity/foreign-key verification -> schema-identity
 * verification against the authoritative `initial_create.sql`. Throws `StartupDatabaseRejected`
 * on the first failure; never falls back to a different path or database.
 */
export class StartupDatabaseRejected extends Error {
  constructor(message: string) {
    super(`Startup database check failed (fail-closed): ${message}`);
    this.name = "StartupDatabaseRejected";
  }
}

const INITIAL_CREATE_SQL_PATH = resolve(API_DIR, "prisma", "sql", "initial_create.sql");

// Mirrors prisma/sql/create_database.sh's own run_acceptance_checks() list exactly (DB-C01
// §3.3/DB-C02's acceptance gate) — the same required custom objects, checked the same way,
// just from TypeScript against an already-open connection instead of the sqlite3 CLI against a
// freshly-created file. Kept as its own explicit list here (not shared code with the Bash
// script) because the two run in different languages/processes; if `initial_create.sql` ever
// adds or renames one of these, both lists need the same update — documented here so that is
// not a silent assumption.
const REQUIRED_INDEXES = [
  "CompanyAddress_companyId_purpose_default_unique",
  "CompanyContact_companyId_primary_unique",
  "NumberingConfiguration_entity_docType_active_unique",
  "MasterList_global_category_code_unique",
  "Quote_one_open_per_lead",
  "QuoteRevision_one_open_per_quote",
] as const;

const REQUIRED_TRIGGERS = [
  "Company_reject_self_parent_insert",
  "Company_reject_self_parent_update",
  "NumberingAllocation_reject_update",
  "NumberingAllocation_reject_delete",
  "NumberingAllocation_reject_replace",
  "PermissionAuditLog_reject_update",
  "PermissionAuditLog_reject_delete",
  "PermissionAuditLog_reject_replace",
  "PermissionAuditLog_check_values",
  "RequirementVersion_reject_update",
  "RequirementVersion_reject_delete",
  "RequirementVersion_reject_replace",
  "RequirementVersion_check_values",
  "Quote_check_values_insert",
  "Quote_check_values_update",
  "Quote_identity_immutable",
  "Quote_cancelled_final",
  "Quote_reject_delete",
  "QuoteRevision_insert_draft",
  "QuoteRevision_status_flow",
  "QuoteRevision_requirement_same_lead",
  "QuoteRevision_issued_frozen",
  "QuoteRevision_discarded_final",
  "QuoteRevision_reject_delete",
  "QuoteLine_reject_update",
  "QuoteLine_reject_delete",
  "QuoteLine_reject_replace",
  "QuoteEvent_reject_update",
  "QuoteEvent_reject_delete",
  "QuoteEvent_reject_replace",
  "QuoteMasterVersion_reject_update",
  "QuoteMasterVersion_reject_delete",
  "QuoteMasterVersion_reject_replace",
  "QuoteMasterVersion_check_values",
  "LeadDocument_quotation_insert_check",
  "LeadDocument_quotation_reject_update",
  "LeadDocument_quotation_reject_delete",
  "ProductCostAudit_reject_update",
  "ProductCostAudit_reject_delete",
  "ProductCostAudit_reject_replace",
  "QuoteRevisionCosting_insert_check",
  "QuoteRevisionCosting_reject_update",
  "QuoteRevisionCosting_delete_check",
  "ProductFieldDefinition_reject_delete",
  "ProductFieldDefinition_key_fixed",
  "MachineModel_reject_delete",
  "MachineModel_entity_fixed",
  "MachineModelLine_entity_insert",
  "MachineModelLine_entity_update",
  "MachineModelAudit_reject_update",
  "MachineModelAudit_reject_delete",
  "MachineModelAudit_reject_replace",
  "ExchangeRate_reject_delete",
  "ExchangeRate_key_fixed",
  "ExchangeRateAudit_reject_update",
  "ExchangeRateAudit_reject_delete",
  "ExchangeRateAudit_reject_replace",
  "ExchangeRateAudit_matches_rate",
] as const;

/**
 * Computes the expected schema fingerprint by running the authoritative `initial_create.sql`
 * against a fresh **in-memory** SQLite database (Node's built-in `node:sqlite`, no new
 * dependency, no sqlite3 CLI, no temp file on disk) — independent of the database being
 * checked, exactly as DB-C01 §3.3 requires, and done once per process startup, never
 * regenerated per request (§7's own instruction).
 */
// DB-C05.2 — exported (previously module-private) so the configuration initializer can reuse
// the exact same "independent reference" computation rather than a second implementation of it.
export async function computeExpectedFingerprintFromAuthoritativeSql(): Promise<string> {
  const sql = await readFile(INITIAL_CREATE_SQL_PATH, "utf8");
  const db = new DatabaseSync(":memory:");
  try {
    db.exec("PRAGMA foreign_keys = ON;");
    db.exec(sql);
    const rows = db
      .prepare(
        `SELECT type, name, tbl_name, sql FROM sqlite_master
         WHERE type IN ('table','index','trigger') AND name NOT LIKE 'sqlite_%'`,
      )
      .all() as Array<{ type: string; name: string; tbl_name: string; sql: string | null }>;
    const manifest: SchemaManifestRow[] = rows
      .map((r) => ({ type: r.type, name: r.name, tbl_name: r.tbl_name, sql: (r.sql ?? "").trim() }))
      .sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type.localeCompare(b.type)));
    return fingerprintOf(manifest);
  } finally {
    db.close();
  }
}

export interface StartupDatabaseGateResult {
  absolutePath: string;
  environmentId: string;
}

/**
 * The environment this ordinary startup is authorized to run against. Defaults to
 * `A-LEGACY-ACTIVE` (today's `dev.local.sqlite`) — the only environment the registry currently
 * marks write=true for ordinary application use. Deliberately NOT a fallback to any other
 * environment: an explicit `STARTUP_ENVIRONMENT_ID` is required to target anything else, and
 * the permanent new development database (DB-C07) does not exist yet, so it cannot be this
 * default.
 */
function resolveExpectedEnvironmentId(): string {
  return process.env.STARTUP_ENVIRONMENT_ID?.trim() || "A-LEGACY-ACTIVE";
}

export async function runStartupDatabaseGate(): Promise<StartupDatabaseGateResult> {
  const environmentId = resolveExpectedEnvironmentId();
  const environment = ENVIRONMENTS[environmentId];
  if (!environment) {
    throw new StartupDatabaseRejected(`STARTUP_ENVIRONMENT_ID "${environmentId}" is not a registered environment.`);
  }
  if (!environment.permissions.write) {
    throw new StartupDatabaseRejected(`environment "${environmentId}" (${environment.label}) does not permit write access.`);
  }

  // §5 (DB-C04 final architecture resolution §3): pre-connect authorization of the raw
  // DATABASE_URL/UPLOAD_ROOT, before anything opens a connection. Branches on the environment's
  // own declared policy type — a STATIC environment keeps the original fixed, enumerable-path
  // registry check unchanged; a RUN_SCOPED environment (currently only H-RUNSCOPED, DB-C03) is
  // instead authorized via the run-ownership mechanism in testRunEnvironment.ts. Both paths
  // converge on the same `absolutePath` before every post-connect check below runs identically
  // for either policy type — there is exactly one real startup gate, not two.
  let absolutePath: string;
  if (environment.policyType === "RUN_SCOPED") {
    if (!environment.requiredSuite) {
      throw new StartupDatabaseRejected(`environment "${environmentId}" is RUN_SCOPED but declares no requiredSuite.`);
    }
    try {
      const authorized = assertRunScopedStartupAuthorization(environment.requiredSuite);
      absolutePath = authorized.databasePath;
      // §5: the same "upload root must be approved and must match this same environment"
      // requirement, enforced here via the run-ownership mechanism's own upload-dir match
      // rather than the registry's fixed `uploadPaths` list (which is empty for this environment).
      if (resolve(process.env.UPLOAD_ROOT ?? "") !== resolve(authorized.uploadDir)) {
        throw new StartupDatabaseRejected(
          `UPLOAD_ROOT does not match this run's own upload directory ("${authorized.uploadDir}").`,
        );
      }
    } catch (error) {
      if (error instanceof StartupDatabaseRejected) throw error;
      throw new StartupDatabaseRejected(error instanceof DatabasePathRejected ? error.message : String(error));
    }
  } else {
    let validated: ReturnType<typeof validateDatabaseUrl>;
    try {
      validated = validateDatabaseUrl(process.env.DATABASE_URL, { expectedEnvironmentId: environmentId });
    } catch (error) {
      throw new StartupDatabaseRejected(error instanceof DatabasePathRejected ? error.message : String(error));
    }
    absolutePath = validated.absolutePath;

    // §5: upload root must be approved and must match this same environment, not merely "any
    // approved root" — resolved against API_DIR (apps/api), the fixed base the ".env" convention
    // for UPLOAD_ROOT actually uses, not PRISMA_DIR.
    try {
      validateUploadRoot(process.env.UPLOAD_ROOT, environment.uploadPaths, API_DIR);
    } catch (error) {
      throw new StartupDatabaseRejected(error instanceof DatabasePathRejected ? error.message : String(error));
    }

    // DB-C07B checkpoint correction — a STATIC environment that has opted into the
    // per-operation authorization model (its registry entry declares an `operations` map) must
    // also be explicitly authorized for the "startup" operation specifically, never inferred
    // from `permissions.write` alone (which only ever meant "ordinary read/write is permitted
    // at all," not "this specific operation is permitted"). Environments that predate this
    // field (`A-LEGACY-ACTIVE`, environment `B`) have no `operations` object and are
    // deliberately left on their pre-existing permissions-only authorization, unchanged — this
    // check only ever narrows access for an environment that explicitly opted in, never widens
    // or removes access for one that did not.
    if (environment.policyType === "STATIC" && environment.operations) {
      try {
        assertStaticEnvironmentAuthorizedFor(environment, "startup");
      } catch (error) {
        throw new StartupDatabaseRejected(error instanceof Error ? error.message : String(error));
      }
    }
  }

  // §5: "A database file that already exists" — never silently create one at startup.
  if (!existsSync(absolutePath)) {
    throw new StartupDatabaseRejected(
      `database file "${absolutePath}" does not exist. Ordinary startup never creates a database ` +
        `(fresh creation is prisma/sql/create_database.sh's job, run explicitly, never automatically on boot).`,
    );
  }

  // §6: open the one authorized connection and verify its actual identity + FK enforcement.
  const prisma = new PrismaClient({ datasourceUrl: `file:${absolutePath.replace(/\\/g, "/")}` });
  try {
    await prisma.$queryRawUnsafe(`PRAGMA foreign_keys = ON;`);
    await assertOpenedDatabaseIdentity((sql) => prisma.$queryRawUnsafe<Array<Record<string, unknown>>>(sql), absolutePath);

    const integrity = await prisma.$queryRawUnsafe<Array<{ integrity_check: string }>>(`PRAGMA integrity_check;`);
    const integrityOk = integrity.length === 1 && integrity[0]?.integrity_check === "ok";
    if (!integrityOk) {
      throw new StartupDatabaseRejected(`PRAGMA integrity_check did not return "ok" (got: ${JSON.stringify(integrity)}).`);
    }

    const fkViolations = await prisma.$queryRawUnsafe<Array<Record<string, unknown>>>(`PRAGMA foreign_key_check;`);
    if (fkViolations.length > 0) {
      throw new StartupDatabaseRejected(`PRAGMA foreign_key_check found violations: ${JSON.stringify(fkViolations)}.`);
    }

    for (const indexName of REQUIRED_INDEXES) {
      const rows = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
        `SELECT name FROM sqlite_master WHERE type='index' AND name=?`,
        indexName,
      );
      if (rows.length === 0) {
        throw new StartupDatabaseRejected(`required custom index "${indexName}" is missing from the connected database.`);
      }
    }
    for (const triggerName of REQUIRED_TRIGGERS) {
      const rows = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
        `SELECT name FROM sqlite_master WHERE type='trigger' AND name=?`,
        triggerName,
      );
      if (rows.length === 0) {
        throw new StartupDatabaseRejected(`required trigger "${triggerName}" is missing from the connected database.`);
      }
    }

    // §7: schema-identity check against an INDEPENDENT reference (never computed from the
    // database being checked itself) — built once from the authoritative initial_create.sql.
    const expectedFingerprint = await computeExpectedFingerprintFromAuthoritativeSql();
    const { fingerprint: actualFingerprint } = await buildFingerprint(absolutePath);
    if (actualFingerprint !== expectedFingerprint) {
      throw new StartupDatabaseRejected(
        `schema-identity mismatch: connected database's fingerprint (${actualFingerprint}) does not match the ` +
          `authoritative schema fingerprint (${expectedFingerprint}) computed from initial_create.sql. The ` +
          "database is structurally healthy but not compatible with the current application schema.",
      );
    }
  } catch (error) {
    if (error instanceof StartupDatabaseRejected) throw error;
    throw new StartupDatabaseRejected(error instanceof Error ? error.message : String(error));
  } finally {
    await prisma.$disconnect();
  }

  return { absolutePath, environmentId };
}

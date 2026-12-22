import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { API_DIR, ENVIRONMENTS, type EnvironmentDefinition } from "./environmentRegistryAccess.js";
import { validateDatabaseUrl, validateUploadRoot, DatabasePathRejected } from "./databasePathGuard.js";

/**
 * DB-C07B preparation — the STATIC-policy sibling of `testRunEnvironment.ts`'s
 * `assertRunOwnedDatabaseConfigured()`, for a permanent, fixed-path environment (such as the
 * future `DEV-CRM-LOCAL`) rather than a disposable run-owned one. Deliberately reuses the exact
 * same registry (`environmentRegistryAccess.ts`) and path/alias guards
 * (`databasePathGuard.ts`'s `validateDatabaseUrl`/`validateUploadRoot`) every other STATIC
 * environment check (`startupDatabaseGate.ts`'s own non-RUN_SCOPED branch) already uses — no
 * second registry, no second path-validation mechanism, no second auth mechanism.
 *
 * The one thing this module adds that the plain 4-flag `permissions` object cannot express:
 * per-operation authorization. A STATIC environment's `permissions.write` being `true` answers
 * only "is ordinary read/write access to this path permitted at all" — it does not by itself
 * say whether THIS call may create a brand-new schema, initialize configuration, provision an
 * administrator, or merely start the ordinary application. Those are independently authorized
 * via each environment's own optional `operations` map; a caller names exactly one operation,
 * and an environment that has never had that specific operation's flag set to `true` is
 * rejected — never inferred from `permissions.write`, `initialize`, or any other operation's
 * own flag.
 */

export type StaticOperation =
  | "schemaCreate"
  | "configInit"
  | "administratorProvisioning"
  | "startup"
  | "readOnly"
  | "backup";

export class StaticEnvironmentRejected extends Error {}

export interface StaticEnvironmentAuthorization {
  environmentId: string;
  databasePath: string;
  uploadRoot: string;
}

/**
 * Lower-level form, parameterized directly on an `EnvironmentDefinition` rather than an id
 * looked up from the live registry. Exists so tests can exercise every one of these checks
 * against a fully synthetic, disposable fixture environment object (never written to disk,
 * never added to the real registry, never aliasing any real path) without ever touching the
 * real `DEV-CRM-LOCAL` entry's own `operations` flags — this is the one function
 * `assertStaticEnvironmentAuthorized()` below actually delegates to.
 */
export function assertStaticEnvironmentAuthorizedFor(
  env: EnvironmentDefinition,
  operation: StaticOperation,
): StaticEnvironmentAuthorization {
  if (env.policyType !== "STATIC") {
    throw new StaticEnvironmentRejected(
      `Environment "${env.id}" is not a STATIC-policy environment — RUN_SCOPED environments are ` +
        "authorized via testRunEnvironment.ts's assertRunOwnedDatabaseConfigured() instead.",
    );
  }
  const operations = env.operations;
  if (!operations || operations[operation] !== true) {
    throw new StaticEnvironmentRejected(
      `Environment "${env.id}" is not explicitly authorized for operation "${operation}". Authorization is ` +
        "per-operation and never inferred from this environment's own read/write/initialize/cleanup flags, " +
        "and never from any OTHER operation's own flag being true.",
    );
  }

  const validated = validateDatabaseUrl(process.env.DATABASE_URL, {
    expectedEnvironmentId: env.id,
    skipBlanketWritePermissionCheck: true,
  });
  const uploadRoot = validateUploadRoot(process.env.UPLOAD_ROOT, env.uploadPaths, API_DIR);

  // DB-C07B checkpoint correction — `validateUploadRoot()` itself accepts any descendant of an
  // approved root (`isWithinRoot()`'s own, deliberately looser, `startsWith` match — needed
  // elsewhere, e.g. a RUN_SCOPED per-run subdirectory), left completely unchanged here. A
  // STATIC-policy permanent environment's own dedicated upload root has exactly one correct
  // value, never a subdirectory of it, so this one extra, narrower check is enforced only for
  // this STATIC authorization path: the resolved root must equal one of `env.uploadPaths`
  // exactly, not merely be contained within it.
  if (!env.uploadPaths.some((approved) => resolve(approved).toLowerCase() === uploadRoot.toLowerCase())) {
    throw new StaticEnvironmentRejected(
      `UPLOAD_ROOT resolved to "${uploadRoot}", which is a descendant of an approved root rather than exactly ` +
        `one of this STATIC environment's own dedicated upload paths (${env.uploadPaths.join(", ")}).`,
    );
  }

  // "schemaCreate" is the one operation whose whole purpose is to create a file that does not
  // yet exist — every OTHER operation (configInit, administratorProvisioning, startup, readOnly,
  // backup) requires the database to already exist; `validateDatabaseUrl` itself does not
  // distinguish this, so it is enforced here, by operation, explicitly.
  const exists = existsSync(validated.absolutePath);
  if (operation === "schemaCreate" && exists) {
    throw new StaticEnvironmentRejected(
      `Create-only: "${validated.absolutePath}" already exists. Initial schema creation never overwrites ` +
        "an existing destination — this operation is refused, not retried or forced.",
    );
  }
  if (operation !== "schemaCreate" && !exists) {
    throw new StaticEnvironmentRejected(
      `"${validated.absolutePath}" does not exist yet. Operation "${operation}" requires the database to ` +
        "already exist (run schemaCreate first) — nothing here ever creates it implicitly.",
    );
  }

  return { environmentId: env.id, databasePath: validated.absolutePath, uploadRoot };
}

/** Looks the environment up from the live registry by id, then delegates to the form above. */
export function assertStaticEnvironmentAuthorized(
  environmentId: string,
  operation: StaticOperation,
): StaticEnvironmentAuthorization {
  const env = ENVIRONMENTS[environmentId];
  if (!env) {
    throw new StaticEnvironmentRejected(`Unknown environment id "${environmentId}".`);
  }
  try {
    return assertStaticEnvironmentAuthorizedFor(env, operation);
  } catch (error) {
    if (error instanceof StaticEnvironmentRejected) throw error;
    throw new StaticEnvironmentRejected(error instanceof DatabasePathRejected ? error.message : String(error));
  }
}

/**
 * The STATIC-policy sibling of `runOwnedEnvironment.cjs`'s own disposable schema-creation step
 * — the authoritative database-initialization workflow for a permanent environment. Reuses
 * `prisma/sql/create_database.sh` completely unchanged (the exact same authoritative script
 * every disposable run-owned environment and `create_database.sh`'s own direct-child-of-
 * `PRISMA_DIR` requirement already use) — never a second schema-creation mechanism. Authorized
 * via `assertStaticEnvironmentAuthorized(environmentId, "schemaCreate")`, which already refuses
 * outright if the target exists (create-only, never an overwrite) and already confirms the
 * requested `DATABASE_URL` is exactly this one registered, non-aliased path.
 */
export function initializeStaticEnvironmentSchema(environmentId: string): { databasePath: string } {
  const authorized = assertStaticEnvironmentAuthorized(environmentId, "schemaCreate");
  const script = resolve(API_DIR, "prisma", "sql", "create_database.sh");
  const bash = process.platform === "win32" ? "bash" : "/bin/bash";
  execFileSync(bash, [script.replace(/\\/g, "/"), authorized.databasePath.replace(/\\/g, "/")], { stdio: "inherit" });
  return { databasePath: authorized.databasePath };
}

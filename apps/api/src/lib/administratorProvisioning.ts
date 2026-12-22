import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { assertRunOwnedDatabaseConfigured } from "./testRunEnvironment.js";
import { assertStaticEnvironmentAuthorized } from "./staticEnvironmentAuthorization.js";
import { assertOpenedDatabaseIdentity } from "./databasePathGuard.js";
import { computeExpectedFingerprintFromAuthoritativeSql } from "./startupDatabaseGate.js";
import { buildFingerprint } from "./schemaFingerprint.js";
import { SYSTEM_INIT_ACTOR_ID } from "./configurationInitializer.js";
import { APPROVED_ENTITY_DEFAULTS, type ApprovedEntityCode } from "./configurationInitializer.js";

/**
 * DB-C06.2 — the dedicated, explicit administrator-provisioning operation. Kept separate from:
 * fresh schema creation, DB-C05's `configurationInitializer.ts`, ordinary application startup
 * (`index.ts` never imports this module), synthetic test-fixture creation
 * (`security-tests/fixtures/seedSecurityTestData.ts`), and existing admin-led user management
 * (`routes/users.ts`'s own `POST /api/users`, unmodified and unaffected by this module).
 *
 * Reuses, never duplicates:
 *   - run-ownership + capability-token authorization — `assertRunOwnedDatabaseConfigured()`
 *     (identical DB-C03/DB-C04 mechanism DB-C05's initializer also reuses).
 *   - schema-identity verification — `computeExpectedFingerprintFromAuthoritativeSql()` +
 *     `buildFingerprint()`, exactly as `configurationInitializer.ts` already reuses them.
 *   - password hashing — `bcryptjs`, the exact library and cost factor (`12`) already used by
 *     `routes/auth.ts`/`routes/users.ts`. No second hashing mechanism is introduced.
 *   - role semantics — the existing `super_admin` role string, unmodified `ROLES` set, and the
 *     existing rule (already true in `routes/users.ts`) that `super_admin` needs no
 *     `UserModuleGrant` rows (module checks bypass that role entirely) but DOES still need an
 *     explicit `UserEntityAccess` grant per entity — no role-based shortcut around that check
 *     exists anywhere else in this codebase, and this module introduces none either.
 */

export class AdministratorProvisioningRejected extends Error {}

const nameSchema = z.string().trim().min(1).max(255);
const emailSchema = z.string().trim().email().max(255);
const passwordSchema = z.string().min(8);

export interface ProvisionInitialAdministratorParams {
  /** Required unless `staticTarget` is given instead. */
  expectedSuite?: string;
  explicitlyAuthorized: true;
  name: string;
  email: string;
  password: string;
  /** DB-C07B preparation — see `configurationInitializer.ts`'s matching field for the full
   *  rationale. Mutually exclusive with `expectedSuite`. */
  staticTarget?: { environmentId: string };
}

export interface ProvisionInitialAdministratorResult {
  userId: number;
  email: string;
  role: "super_admin";
  grantedEntityCodes: ApprovedEntityCode[];
}

const REQUIRED_ENTITY_CODES: ApprovedEntityCode[] = ["india", "uae"];

export interface VerifyConfigurationPresentParams {
  expectedSuite?: string;
  staticTarget?: { environmentId: string };
}

/**
 * DB-C07B checkpoint correction — a READ-ONLY pre-flight check, run BEFORE the CLI shows any
 * credential prompt: confirms required system configuration (DB-C05's India/UAE entities and
 * their `EntityConfiguration` rows) is already present and the connected database is on the
 * current authoritative schema, WITHOUT ever writing, initializing, or modifying anything.
 *
 * Exists because the real cutover sequence deliberately disables `configInit` before enabling
 * `administratorProvisioning` (item 4 of the DB-C07B checkpoint's own written cutover steps) —
 * a STATIC target reaching this point is never expected to need configuration initialized by
 * this call; it must already have been initialized by an earlier, separate step. This function
 * fails fast, with a clear message, before any password is ever typed, rather than letting the
 * same missing-configuration condition surface only deep inside `provisionInitialAdministrator`'s
 * own write transaction after prompts have already been shown.
 *
 * Authorized via the SAME "administratorProvisioning" operation `provisionInitialAdministrator`
 * itself requires (never a new, separate operation) — this is one read-only probe inside that
 * same already-authorized workflow, not an independent capability.
 */
export async function verifyConfigurationPresentForAdministratorProvisioning(
  params: VerifyConfigurationPresentParams,
): Promise<{ absolutePath: string }> {
  let canonicalDatabasePath: string;
  if (params.staticTarget) {
    canonicalDatabasePath = assertStaticEnvironmentAuthorized(params.staticTarget.environmentId, "administratorProvisioning").databasePath;
  } else if (params.expectedSuite) {
    canonicalDatabasePath = assertRunOwnedDatabaseConfigured(params.expectedSuite).databasePath;
  } else {
    throw new AdministratorProvisioningRejected("Either expectedSuite or staticTarget must be given.");
  }
  const absolutePath = canonicalDatabasePath;
  const canonicalDatabaseUrl = `file:${absolutePath.replace(/\\/g, "/")}`;

  const probe = new PrismaClient({ datasourceUrl: canonicalDatabaseUrl });
  try {
    await probe.$queryRawUnsafe(`PRAGMA foreign_keys = ON;`);
    await assertOpenedDatabaseIdentity((sql) => probe.$queryRawUnsafe<Array<Record<string, unknown>>>(sql), absolutePath);
    const fkViolations = await probe.$queryRawUnsafe<Array<Record<string, unknown>>>(`PRAGMA foreign_key_check;`);
    if (fkViolations.length > 0) {
      throw new AdministratorProvisioningRejected(`PRAGMA foreign_key_check found violations: ${JSON.stringify(fkViolations)}.`);
    }
    const expectedFingerprint = await computeExpectedFingerprintFromAuthoritativeSql();
    const { fingerprint: actualFingerprint } = await buildFingerprint(absolutePath);
    if (actualFingerprint !== expectedFingerprint) {
      throw new AdministratorProvisioningRejected(
        `schema-identity mismatch: connected database's fingerprint (${actualFingerprint}) does not match the ` +
          `authoritative schema fingerprint (${expectedFingerprint}) computed from initial_create.sql.`,
      );
    }
    for (const code of REQUIRED_ENTITY_CODES) {
      const defaults = APPROVED_ENTITY_DEFAULTS[code];
      const entity = await probe.entity.findUnique({ where: { code: defaults.code } });
      if (!entity || !entity.active) {
        throw new AdministratorProvisioningRejected(
          `Required system configuration is missing or incomplete: entity "${defaults.code}" does not exist or ` +
            "is not active. Configuration must be initialized by a separate, earlier step — this verification " +
            "never initializes or modifies configuration itself.",
        );
      }
      const config = await probe.entityConfiguration.findUnique({ where: { entityId: entity.id } });
      if (!config) {
        throw new AdministratorProvisioningRejected(
          `Required system configuration is missing: entity "${defaults.code}" has no EntityConfiguration row. ` +
            "Configuration must be initialized by a separate, earlier step first.",
        );
      }
    }
  } finally {
    await probe.$disconnect();
  }
  return { absolutePath };
}

/**
 * Provisions the initial `super_admin` account against one run-owned, disposable, DB-C05-
 * initialized database. Rejects outright — never silently — if an administrator already exists
 * (this is a bootstrap mechanism, not a password-reset/account-recovery feature), if the given
 * email is already in use, or if required system configuration (DB-C05's India/UAE entities and
 * their `EntityConfiguration`) is missing or inactive. All writes (user creation, password-hash
 * persistence, entity grants, the provisioning audit record) happen inside one transaction — a
 * failure partway through can never leave a partially provisioned administrator.
 */
export async function provisionInitialAdministrator(
  params: ProvisionInitialAdministratorParams,
): Promise<ProvisionInitialAdministratorResult> {
  if (params.explicitlyAuthorized !== true) {
    throw new AdministratorProvisioningRejected(
      "provisionInitialAdministrator requires explicitlyAuthorized: true, passed literally by the caller — " +
        "never inferred, never read from an environment variable. Ordinary application startup never passes " +
        "this, so it can never bootstrap an administrator by accident.",
    );
  }

  const nameResult = nameSchema.safeParse(params.name);
  if (!nameResult.success) {
    throw new AdministratorProvisioningRejected(`Invalid name: ${nameResult.error.issues[0]?.message}`);
  }
  const emailResult = emailSchema.safeParse(params.email);
  if (!emailResult.success) {
    throw new AdministratorProvisioningRejected(`Invalid email: ${emailResult.error.issues[0]?.message}`);
  }
  const passwordResult = passwordSchema.safeParse(params.password);
  if (!passwordResult.success) {
    throw new AdministratorProvisioningRejected(`Invalid password: ${passwordResult.error.issues[0]?.message}`);
  }
  const email = emailResult.data.toLowerCase();

  // 1. Environment authorization — branches on which target the caller named, exactly mirroring
  // configurationInitializer.ts's own branch. RUN_SCOPED is the original, unchanged DB-C05
  // mechanism; STATIC (DB-C07B preparation) requires the named environment be explicitly
  // authorized for the "administratorProvisioning" operation specifically.
  // DB-C07B checkpoint correction — bind to the CANONICAL, positively-validated path the
  // authorization check itself returns, never to a second independent re-parse of the raw
  // `DATABASE_URL` (see configurationInitializer.ts's matching fix for the full rationale: this
  // is a binding fix only, not a redesign of this function or its transaction).
  let canonicalDatabasePath: string;
  if (params.staticTarget) {
    canonicalDatabasePath = assertStaticEnvironmentAuthorized(params.staticTarget.environmentId, "administratorProvisioning").databasePath;
  } else if (params.expectedSuite) {
    canonicalDatabasePath = assertRunOwnedDatabaseConfigured(params.expectedSuite).databasePath;
  } else {
    throw new AdministratorProvisioningRejected("Either expectedSuite or staticTarget must be given.");
  }
  const absolutePath = canonicalDatabasePath;
  const canonicalDatabaseUrl = `file:${absolutePath.replace(/\\/g, "/")}`;

  // 2. Foreign-key enforcement + current authoritative schema identity. Also reuses
  // `assertOpenedDatabaseIdentity()` to positively confirm this probe connection actually opened
  // the canonical, authorized path (same live `PRAGMA database_list` check
  // `runStartupDatabaseGate()` performs on its own connection).
  const probe = new PrismaClient({ datasourceUrl: canonicalDatabaseUrl });
  try {
    await probe.$queryRawUnsafe(`PRAGMA foreign_keys = ON;`);
    await assertOpenedDatabaseIdentity((sql) => probe.$queryRawUnsafe<Array<Record<string, unknown>>>(sql), absolutePath);
    const fkViolations = await probe.$queryRawUnsafe<Array<Record<string, unknown>>>(`PRAGMA foreign_key_check;`);
    if (fkViolations.length > 0) {
      throw new AdministratorProvisioningRejected(`PRAGMA foreign_key_check found violations: ${JSON.stringify(fkViolations)}.`);
    }
    const expectedFingerprint = await computeExpectedFingerprintFromAuthoritativeSql();
    const { fingerprint: actualFingerprint } = await buildFingerprint(absolutePath);
    if (actualFingerprint !== expectedFingerprint) {
      throw new AdministratorProvisioningRejected(
        `schema-identity mismatch: connected database's fingerprint (${actualFingerprint}) does not match the ` +
          `authoritative schema fingerprint (${expectedFingerprint}) computed from initial_create.sql.`,
      );
    }
  } finally {
    await probe.$disconnect();
  }

  // 3. Password hash computed BEFORE opening the write transaction — bcrypt's own work factor
  // (12 rounds, matching every existing caller) must never hold a SQLite write transaction open
  // for its duration.
  const passwordHash = await bcrypt.hash(passwordResult.data, 12);

  const writer = new PrismaClient({ datasourceUrl: canonicalDatabaseUrl });
  try {
    return await writer.$transaction(async (tx) => {
      // DB-C07B checkpoint round 2, item A — re-verify identity + FK enforcement on THIS writer's
      // own transaction connection before its first mutation; verifying only the separate probe
      // connection above proves nothing about this one. See configurationInitializer.ts's
      // matching fix for the identical rationale.
      await tx.$queryRawUnsafe(`PRAGMA foreign_keys = ON;`);
      await assertOpenedDatabaseIdentity((sql) => tx.$queryRawUnsafe<Array<Record<string, unknown>>>(sql), absolutePath);
      const writerFkViolations = await tx.$queryRawUnsafe<Array<Record<string, unknown>>>(`PRAGMA foreign_key_check;`);
      if (writerFkViolations.length > 0) {
        throw new AdministratorProvisioningRejected(
          `PRAGMA foreign_key_check found violations on the writer connection: ${JSON.stringify(writerFkViolations)}.`,
        );
      }

      // 4. Required system configuration present (DB-C05 must have run first) — resolved by
      // stable entity code, never a hardcoded database id, and verified active.
      const entities: Record<ApprovedEntityCode, { id: number }> = {} as Record<ApprovedEntityCode, { id: number }>;
      for (const code of REQUIRED_ENTITY_CODES) {
        const defaults = APPROVED_ENTITY_DEFAULTS[code];
        const entity = await tx.entity.findUnique({ where: { code: defaults.code } });
        if (!entity || !entity.active) {
          throw new AdministratorProvisioningRejected(
            `Required system configuration is missing or incomplete: entity "${defaults.code}" does not exist or ` +
              "is not active. Run DB-C05's configuration initializer against this database first.",
          );
        }
        const config = await tx.entityConfiguration.findUnique({ where: { entityId: entity.id } });
        if (!config) {
          throw new AdministratorProvisioningRejected(
            `Required system configuration is missing: entity "${defaults.code}" has no EntityConfiguration row. ` +
              "Run DB-C05's configuration initializer against this database first.",
          );
        }
        entities[code] = { id: entity.id };
      }

      // 5. Bootstrap-only guard — this is never a password-reset/account-recovery feature.
      const existingAdministrator = await tx.user.findFirst({ where: { role: "super_admin" } });
      if (existingAdministrator) {
        throw new AdministratorProvisioningRejected(
          "An administrator already exists in this database. This is a one-time bootstrap operation, not a " +
            "password-reset or account-recovery feature — it refuses to run again, and never silently promotes, " +
            "reactivates, or modifies any existing account.",
        );
      }
      const existingEmail = await tx.user.findUnique({ where: { email } });
      if (existingEmail) {
        throw new AdministratorProvisioningRejected(`Email "${email}" is already in use by an existing account.`);
      }

      // 6. The actual writes — user, entity grants, audit record — all in this one transaction.
      const user = await tx.user.create({
        data: {
          name: nameResult.data,
          email,
          password: passwordHash,
          role: "super_admin",
          active: true,
          mustChangePassword: false,
        },
      });

      for (const code of REQUIRED_ENTITY_CODES) {
        await tx.userEntityAccess.create({ data: { userId: user.id, entityId: entities[code].id } });
      }
      // super_admin needs no UserModuleGrant rows — module checks already bypass this role
      // entirely (routes/users.ts's `defaultModulesForRole("super_admin")` already returns
      // `null` for exactly this reason); this module does not duplicate that policy.

      await tx.administratorProvisioningAuditLog.create({
        data: {
          userId: user.id,
          editedBy: SYSTEM_INIT_ACTOR_ID,
          editKind: "system-bootstrap",
          // Never the password or its hash — only non-secret facts.
          changes: { role: "super_admin", grantedEntityCodes: REQUIRED_ENTITY_CODES },
        },
      });

      return { userId: user.id, email, role: "super_admin" as const, grantedEntityCodes: REQUIRED_ENTITY_CODES };
    });
  } finally {
    await writer.$disconnect();
  }
}

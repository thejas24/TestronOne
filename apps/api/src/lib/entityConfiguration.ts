import type { PrismaClient } from "@prisma/client";
import type { AppModule, Role } from "@testron/shared";
import { isValidTimeZone } from "./reminderBuckets.js";
import {
  authorizeGlobalMutation,
  MutationAuthorizationError,
  type AuthorizeGlobalMutationParams,
} from "./mutationAuthorization.js";
import { resolveEntityContext } from "../middleware/requireEntity.js";

/**
 * DB-C00 item 7/8: the one mandatory module gate for every USER-INITIATED configuration
 * change — never caller-optional, never caller-overridable. A caller may still widen the
 * `allowedRoles` restriction on top of this, but can never omit, replace, or weaken this
 * module requirement itself.
 */
const MANDATORY_CONFIGURATION_MODULE: AppModule = "masters";

/**
 * DB-C00 item 8: Prisma's `$transaction(async (tx) => {...})` callback argument genuinely lacks
 * `$transaction`/`$connect`/`$disconnect` as callable members (they are omitted from that proxy,
 * not merely hidden from its declared type), so their PRESENCE reliably identifies the top-level
 * `PrismaClient` being passed directly, rather than an already transaction-scoped client.
 * Annotating a parameter as `Prisma.TransactionClient` alone would not stop a caller from
 * passing the top-level client instead — TypeScript's structural typing accepts it — so this is
 * a runtime check, not only a type-level one.
 */
function isTopLevelPrismaClient(candidate: object): candidate is PrismaClient {
  const partial = candidate as Partial<PrismaClient>;
  return (
    typeof partial.$transaction === "function" ||
    typeof partial.$connect === "function" ||
    typeof partial.$disconnect === "function"
  );
}

/**
 * DB-B01 — entity configuration foundation.
 *
 * DB-B-Corrections §5: `upsertEntityConfiguration` itself remains an unauthorized, unvalidated
 * low-level helper — kept only because trusted system initialization (seeding a brand-new
 * entity's defaults at creation time, before any owner save exists) legitimately needs to write
 * without going through a user-facing authorization check. Every USER-INITIATED configuration
 * change must instead go through `saveEntityConfiguration` below, the new secure boundary that
 * re-authorizes (via `authorizeGlobalMutation`, inside the same transaction) and validates the
 * patch before writing. No HTTP route or Masters UI is added here — there is nothing yet to call
 * one — this is the reusable service boundary a future route calls into.
 *
 * DB-B Final Closure §1: `saveEntityConfiguration` previously exempted BOTH `admin` and
 * `super_admin` from the target-entity grant check below — an unapproved cross-entity bypass for
 * `admin` (nothing else in this codebase gives `admin` cross-entity reach; `isAdminRole` only ever
 * bypasses *object-level ownership* within an entity the actor already has access to, e.g.
 * `authorizeLeadTarget`), and, on closer inspection, an equally unapproved bypass for
 * `super_admin` too (`resolveEntityContext` — the one approved mechanism — requires an explicit,
 * active `UserEntityAccess` grant for every role, with no role-based exception; a `super_admin`
 * normally receives a grant for every entity at provisioning time, as documented in
 * `seed-local-dev.ts`'s use of `grantAllEntityAccess()`, not because the check is skipped for
 * them). The check below is now unconditional for every role, and reuses `resolveEntityContext`
 * directly — the same function `authorizeMutation`/`requireEntity` use — rather than
 * re-implementing grant logic here.
 */

export type EntityConfigurationPatch = {
  baseCurrency?: string | null;
  timezone?: string | null;
  financialYearStartMonth?: number | null;
  defaultPaymentTerms?: string;
  defaultDeliveryTerms?: string;
  defaultWarrantyTerms?: string;
  documentBrandingTemplateRef?: string;
  extendedSettingsJson?: unknown;
};

type ConfigClient = Pick<PrismaClient, "entityConfiguration" | "entityConfigurationAuditLog">;

export class EntityConfigurationValidationError extends Error {
  readonly field?: string;
  constructor(message: string, field?: string) {
    super(message);
    this.field = field;
  }
}

export class EntityConfigurationConflictError extends Error {}

const CURRENCY_CODE = /^[A-Z]{3}$/;
/**
 * DB-B Final Closure §3: recognized ISO 4217 currency codes, via the platform's own built-in
 * `Intl.supportedValuesOf("currency")` (Node >=18, already relied on elsewhere in this codebase —
 * see `reminderBuckets.ts`'s `Intl.DateTimeFormat`/timezone usage) — no new dependency, and no
 * hand-maintained list to drift out of date. This is deliberately only "is this a currency code
 * ISO 4217 recognizes" (AED/INR/USD all included; invented codes like "ZZZ"/"XYZ" are not). It is
 * NOT "is this currency enabled for this entity" (no such enablement concept is modeled yet — a
 * separate, not-yet-approved mechanism) and NOT a statement that every currency has 2 decimal
 * places (this validator never touches decimal/rounding behaviour). INR and AED remain the
 * expected `baseCurrency` values for the India/UAE entities; USD is additionally recognized for
 * international commercial transactions — recognition is not limited to only these three, since
 * `Intl.supportedValuesOf` returns the full ISO 4217 set, not an owner-curated subset.
 */
const RECOGNIZED_CURRENCY_CODES = new Set(Intl.supportedValuesOf("currency").map((code) => code.toUpperCase()));
const TEXT_FIELD_MAX_LENGTH = 2000;
const EXTENDED_SETTINGS_MAX_BYTES = 16 * 1024;
/** DB-B-Corrections §5: the only `extendedSettingsJson` shape this version of the engine accepts. */
export const EXTENDED_SETTINGS_SUPPORTED_VERSION = 1;

/**
 * DB-B-Corrections §5: runtime validation of a configuration patch, using only existing
 * validation dependencies (no new library). Every field the owner can set is checked here —
 * this is the one and only place that decides a patch is well-formed; neither
 * `upsertEntityConfiguration` nor its caller re-derives these rules independently.
 */
export function validateEntityConfigurationPatch(patch: EntityConfigurationPatch): void {
  if (patch.baseCurrency !== undefined && patch.baseCurrency !== null) {
    if (!CURRENCY_CODE.test(patch.baseCurrency)) {
      throw new EntityConfigurationValidationError(
        "baseCurrency must be a 3-letter uppercase ISO 4217 code (e.g. AED, INR)",
        "baseCurrency",
      );
    }
    if (!RECOGNIZED_CURRENCY_CODES.has(patch.baseCurrency)) {
      throw new EntityConfigurationValidationError(
        `baseCurrency "${patch.baseCurrency}" is not a currency code ISO 4217 recognizes`,
        "baseCurrency",
      );
    }
  }
  if (patch.timezone !== undefined && patch.timezone !== null) {
    if (!isValidTimeZone(patch.timezone)) {
      throw new EntityConfigurationValidationError(
        "timezone must be a valid IANA timezone identifier (e.g. Asia/Dubai)",
        "timezone",
      );
    }
  }
  if (patch.financialYearStartMonth !== undefined && patch.financialYearStartMonth !== null) {
    if (
      !Number.isInteger(patch.financialYearStartMonth) ||
      patch.financialYearStartMonth < 1 ||
      patch.financialYearStartMonth > 12
    ) {
      throw new EntityConfigurationValidationError(
        "financialYearStartMonth must be an integer from 1 to 12",
        "financialYearStartMonth",
      );
    }
  }
  for (const field of [
    "defaultPaymentTerms",
    "defaultDeliveryTerms",
    "defaultWarrantyTerms",
    "documentBrandingTemplateRef",
  ] as const) {
    const value = patch[field];
    if (value !== undefined && value.length > TEXT_FIELD_MAX_LENGTH) {
      throw new EntityConfigurationValidationError(
        `${field} must be at most ${TEXT_FIELD_MAX_LENGTH} characters`,
        field,
      );
    }
  }
  if (patch.extendedSettingsJson !== undefined && patch.extendedSettingsJson !== null) {
    const raw = patch.extendedSettingsJson;
    if (typeof raw !== "object" || Array.isArray(raw)) {
      throw new EntityConfigurationValidationError(
        "extendedSettingsJson must be a JSON object",
        "extendedSettingsJson",
      );
    }
    const serialized = JSON.stringify(raw);
    if (Buffer.byteLength(serialized, "utf8") > EXTENDED_SETTINGS_MAX_BYTES) {
      throw new EntityConfigurationValidationError(
        `extendedSettingsJson must be at most ${EXTENDED_SETTINGS_MAX_BYTES} bytes`,
        "extendedSettingsJson",
      );
    }
    const version = (raw as { version?: unknown }).version;
    if (version !== undefined && version !== EXTENDED_SETTINGS_SUPPORTED_VERSION) {
      throw new EntityConfigurationValidationError(
        `extendedSettingsJson.version must be ${EXTENDED_SETTINGS_SUPPORTED_VERSION} when present`,
        "extendedSettingsJson",
      );
    }
  }
}

export async function getEntityConfiguration(tx: Pick<PrismaClient, "entityConfiguration">, entityId: number) {
  return tx.entityConfiguration.findUnique({ where: { entityId } });
}

/**
 * Low-level, UNAUTHORIZED, UNVALIDATED write. Reserved for trusted system initialization only
 * (e.g. seeding a brand-new entity's row at creation time) — never call this directly in
 * response to a user-facing request; use `saveEntityConfiguration` for that. Creates or updates
 * an entity's configuration and records an audit row, in the same transaction. Repeated
 * initialization never overwrites an owner-entered value: a caller that is only seeding system
 * defaults (not reacting to an explicit owner save) must check `ownerConfiguredAt` itself and
 * skip calling this at all once it is non-null — this function does not guess the caller's
 * intent, it simply writes what it is given and marks the record as owner-configured from this
 * point on.
 */
export async function upsertEntityConfiguration(
  tx: ConfigClient,
  entityId: number,
  patch: EntityConfigurationPatch,
  editedBy: number,
) {
  const existing = await tx.entityConfiguration.findUnique({ where: { entityId } });
  const data = {
    ...patch,
    extendedSettingsJson: patch.extendedSettingsJson ?? existing?.extendedSettingsJson ?? undefined,
    ownerConfiguredAt: new Date(),
    version: (existing?.version ?? 0) + 1,
  };

  const config = existing
    ? await tx.entityConfiguration.update({ where: { entityId }, data })
    : await tx.entityConfiguration.create({ data: { entityId, ...data } });

  await tx.entityConfigurationAuditLog.create({
    data: {
      configId: config.id,
      editedBy,
      editKind: existing ? "update" : "create",
      changes: patch as object,
    },
  });

  return config;
}

export interface SaveEntityConfigurationParams {
  actorId: number;
  entityId: number;
  patch: EntityConfigurationPatch;
  allowedRoles?: readonly Role[];
  /** Caller-supplied last-seen version, for optimistic-concurrency conflict detection. */
  expectedVersion?: number;
}

/**
 * DB-B-Corrections §5 / DB-B Final Closure §1/§4: the secure, reusable mutation boundary for a
 * USER-INITIATED configuration change. Composes the existing approved authorization helpers —
 * `authorizeGlobalMutation` for actor/role/module (entity configuration has no "target entity"
 * column of its own beyond the one being configured, so the global variant is the right one for
 * that part), and `resolveEntityContext` (the SAME function `authorizeMutation`/`requireEntity`
 * use) for the target-entity grant — with patch validation and a MANDATORY optimistic-concurrency
 * check on every update, all inside one transaction: authorization, validation, the configuration
 * write, and the audit-log write either all commit together or all roll back together.
 *
 * Every one of these checks is unconditional — none is skipped by role, and none is an optional
 * caller-supplied argument:
 *   1. actor active (authorizeGlobalMutation)
 *   2. actor role allowed, when `allowedRoles` given (authorizeGlobalMutation)
 *   3. actor holds the required Masters module grant, when `requiredModule` given, per the
 *      existing `super_admin`-bypasses-module-grants policy `requireModule`/`authorizeMutation`
 *      already apply everywhere else (authorizeGlobalMutation)
 *   4. target entity exists and is active
 *   5. actor holds an explicit, active `UserEntityAccess` grant on the TARGET entity — for every
 *      role, `admin` and `super_admin` included; `isAdminRole`'s object-ownership bypass is a
 *      within-an-entity-the-actor-already-has concept and never extends to cross-entity reach
 *   6. patch is well-formed
 *   7. for an UPDATE of an existing configuration (not its first-ever creation), the caller MUST
 *      supply a matching `expectedVersion` — omitting it is a rejection, not a silent bypass;
 *      trusted system initialization (seeding a brand-new entity's defaults) does not go through
 *      this function at all, so this requirement cannot block it.
 *
 * DB-C00 item 8: this function OWNS the transaction boundary. If the client it is given is the
 * top-level `PrismaClient` (every existing caller's pattern), it opens a real `$transaction` on
 * that SAME client — never a separately imported global — and re-invokes itself with the
 * resulting scoped client, so authorization, validation, the configuration write, and the audit
 * write all commit or roll back together. If it is instead already given a transaction-scoped
 * client (a caller composing this into a larger transaction, e.g. alongside a Company write),
 * it runs directly against that client rather than nesting a second transaction — Prisma/SQLite
 * does not support nested interactive transactions, and the caller's own `$transaction` already
 * provides the atomicity guarantee in that case.
 */
export async function saveEntityConfiguration(
  tx: (ConfigClient & Pick<PrismaClient, "user" | "userModuleGrant" | "userEntityAccess" | "entity">) | PrismaClient,
  params: SaveEntityConfigurationParams,
): Promise<ReturnType<typeof upsertEntityConfiguration>> {
  if (isTopLevelPrismaClient(tx)) {
    return tx.$transaction((scoped) => saveEntityConfiguration(scoped, params));
  }

  // DB-C00 item 7: the Masters module check is unconditional and not caller-supplied — there is
  // no `requiredModule` parameter left to omit. `allowedRoles` may still be supplied to narrow
  // (never widen) which roles may call this at all, on top of the mandatory module gate below.
  const authParams: AuthorizeGlobalMutationParams = {
    actorId: params.actorId,
    allowedRoles: params.allowedRoles,
    requiredModule: MANDATORY_CONFIGURATION_MODULE,
  };
  await authorizeGlobalMutation(tx, authParams);

  const targetEntity = await tx.entity.findUnique({ where: { id: params.entityId } });
  if (!targetEntity || !targetEntity.active) {
    throw new MutationAuthorizationError("Entity not found or inactive", 404, "entityId");
  }

  // Explicit target-entity grant, for EVERY role — no admin/super_admin exception. Reuses the
  // same approved resolution function `authorizeMutation`/`requireEntity` use, rather than
  // duplicating grant logic here.
  const resolution = await resolveEntityContext(params.actorId, params.entityId, tx);
  if (!resolution.ok) {
    throw new MutationAuthorizationError(resolution.error, resolution.status, "entityId");
  }

  validateEntityConfigurationPatch(params.patch);

  const existing = await tx.entityConfiguration.findUnique({ where: { entityId: params.entityId } });
  if (existing) {
    if (params.expectedVersion === undefined) {
      throw new EntityConfigurationConflictError(
        "An expectedVersion is required to update existing configuration. Reload and try again.",
      );
    }
    if (existing.version !== params.expectedVersion) {
      throw new EntityConfigurationConflictError(
        "This entity's configuration was changed by someone else since you loaded it. Reload and try again.",
      );
    }
  }

  return upsertEntityConfiguration(tx, params.entityId, params.patch, params.actorId);
}

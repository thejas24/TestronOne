import type { PrismaClient, User, Lead } from "@prisma/client";
import type { AppModule, Role } from "@testron/shared";
import { isAdminRole } from "@testron/shared";
import { toPublicUser } from "./publicUser.js";
import { resolveEntityContext, type EntityAccessClient } from "../middleware/requireEntity.js";

/**
 * CRM-P0-SEC SEC-A: a single, reusable "re-check everything that was true when the request
 * started is STILL true right before the write commits" step, run inside the same transaction
 * as the mutation it protects. Composes (does not replace) the existing narrower helpers:
 * `assertActorStillAuthorized`'s active/role check and `resolveEntityContext`'s grant/
 * activation check — plus the two further checks those two helpers do not cover: module/action
 * permission and target-record ownership. Every check here reads through the SAME transaction
 * client the caller is about to write with; none of them is permitted to fall back to the
 * global `prisma` singleton, because a global read is not part of the mutation's transaction
 * and does not close the TOCTOU window this exists to close.
 *
 * SQLite ordering semantics: `prisma.$transaction(async (tx) => {...})` runs under SQLite's
 * single-writer lock (better-sqlite3/Prisma's default BEGIN IMMEDIATE-equivalent behaviour for
 * a write transaction) — a second transaction that also needs to write (e.g. a revocation that
 * itself updates `UserEntityAccess`, or a user/role update) cannot interleave with this one; it
 * either fully commits before this transaction's reads run, or waits and commits after this
 * transaction has already committed or rolled back. This function's reads are therefore
 * guaranteed to observe a state that is not concurrently being mutated by another write
 * transaction while this one is in flight — which is the property SEC-D's deterministic tests
 * (A/B/C) exercise directly. SQLite transactions that conflict are not silently retried here:
 * a `SQLITE_BUSY`/`P2034` write-conflict error from Prisma propagates to the caller as a normal
 * thrown error (the route's existing catch block treats anything that is not
 * `StaleActorAuthorizationError` as a 500) rather than being retried — retrying a non-idempotent
 * create/update automatically is explicitly out of scope (see CLAUDE.md's "no blind retries"
 * restriction) until a route's own idempotency story is established.
 */
export class MutationAuthorizationError extends Error {
  readonly status: number;
  readonly field?: string;
  constructor(message: string, status = 403, field?: string) {
    super(message);
    this.status = status;
    this.field = field;
  }
}

type AuthClient = Pick<PrismaClient, "user" | "userModuleGrant"> & EntityAccessClient;

export interface MutationAuthorizationResult {
  actor: ReturnType<typeof toPublicUser>;
  entityId: number;
}

export interface AuthorizeMutationParams {
  /** The acting user's id, as established by requireAuth at request start. */
  actorId: number;
  /** The explicit, request-bound entity the operation targets. */
  explicitEntityId: number;
  /**
   * Roles allowed to perform this specific mutation. Omit to accept any active role (the
   * mutation itself carries no additional role restriction beyond "still an active user"),
   * e.g. an ordinary field edit by the lead's own owner.
   */
  allowedRoles?: readonly Role[];
  /**
   * The module grant this specific mutation requires, re-checked fresh through `tx` — mirrors
   * `requireModule` middleware's own check (also always fresh per request; see
   * middleware/requireModule.ts), but run again here, inside the mutation's own transaction,
   * so a module grant revoked AFTER requireModule's request-start check already passed but
   * BEFORE this transaction commits is still caught. `super_admin` bypasses this, matching
   * `requireModule`'s own bypass. Omit when the mutation has no module-gated route above it
   * (e.g. it is itself called from inside another already-authorized flow).
   */
  requiredModule?: AppModule;
}

/**
 * Re-reads, inside the caller's transaction, everything requireAuth/requireRole/requireEntity/
 * requireModule checked once at request start: the actor is still active, still holds an
 * allowed role, still holds the required module grant (when `requiredModule` is given), and
 * still holds an active grant on the explicit entity the request named. Throws
 * MutationAuthorizationError (any class the caller's own catch block can map to 403) if not.
 * Does NOT check target-record ownership or linked-record authorization — those are
 * necessarily route-specific (what "the record" and "its links" are differs per route) and
 * must be re-checked by the caller, inside the same transaction, using `authorizeLeadTarget`
 * or an equivalent route-specific check, after calling this.
 */
export async function authorizeMutation(
  tx: AuthClient,
  params: AuthorizeMutationParams,
): Promise<MutationAuthorizationResult> {
  const fresh: User | null = await tx.user.findUnique({ where: { id: params.actorId } });
  if (!fresh || !fresh.active) {
    throw new MutationAuthorizationError("Your access changed while this action was in progress. Refresh and try again.");
  }
  if (params.allowedRoles && !params.allowedRoles.includes(fresh.role as Role)) {
    throw new MutationAuthorizationError("Your access changed while this action was in progress. Refresh and try again.");
  }

  if (params.requiredModule && fresh.role !== "super_admin") {
    const grant = await tx.userModuleGrant.findUnique({
      where: { userId_module: { userId: params.actorId, module: params.requiredModule } },
    });
    if (!grant) {
      throw new MutationAuthorizationError("Your access changed while this action was in progress. Refresh and try again.");
    }
  }

  const resolution = await resolveEntityContext(params.actorId, params.explicitEntityId, tx);
  if (!resolution.ok) {
    throw new MutationAuthorizationError(resolution.error, resolution.status);
  }

  return { actor: toPublicUser(fresh), entityId: resolution.entityId };
}

export interface AuthorizeGlobalMutationParams {
  actorId: number;
  allowedRoles?: readonly Role[];
  requiredModule?: AppModule;
}

/**
 * final-verification-correction item 2: the entity-scoped `authorizeMutation` above requires an
 * `explicitEntityId` and always resolves/re-checks an entity grant — appropriate for every
 * entity-scoped mutation, but wrong to force onto a genuinely global resource (no `entityId`
 * column at all, e.g. `QuotationWizardLayout`), where "entity membership" is not a meaningful
 * authorization dimension and inventing one would misrepresent the data model. This sibling
 * helper re-reads, inside the caller's transaction, exactly the three things that ARE meaningful
 * for a global resource: the actor is still active, still holds an allowed role (when given),
 * and still holds the required module grant (when given, `super_admin` bypassing it, matching
 * `requireModule`'s own bypass) — no entity check, because none applies. Also reused by the
 * Users/Entities admin routes in place of the narrower `assertActorStillAuthorized`, so every
 * global-scope mutation re-checks its module grant at the write boundary too, not just role.
 */
export async function authorizeGlobalMutation(
  tx: Pick<PrismaClient, "user" | "userModuleGrant">,
  params: AuthorizeGlobalMutationParams,
): Promise<ReturnType<typeof toPublicUser>> {
  const fresh: User | null = await tx.user.findUnique({ where: { id: params.actorId } });
  if (!fresh || !fresh.active) {
    throw new MutationAuthorizationError("Your access changed while this action was in progress. Refresh and try again.");
  }
  if (params.allowedRoles && !params.allowedRoles.includes(fresh.role as Role)) {
    throw new MutationAuthorizationError("Your access changed while this action was in progress. Refresh and try again.");
  }
  if (params.requiredModule && fresh.role !== "super_admin") {
    const grant = await tx.userModuleGrant.findUnique({
      where: { userId_module: { userId: params.actorId, module: params.requiredModule } },
    });
    if (!grant) {
      throw new MutationAuthorizationError("Your access changed while this action was in progress. Refresh and try again.");
    }
  }
  return toPublicUser(fresh);
}

/**
 * Route-specific target-record re-check for a Lead: confirms, inside the transaction, that the
 * lead still belongs to the just-reconfirmed entity and that the acting user (now fresh — pass
 * the `actor` returned by `authorizeMutation`, not the request-start `PublicUser`) still has
 * object-level authorization over it (admin/super_admin, or its own owner). Reads the lead
 * through `tx`, not a prior request-time read, so a concurrent reassignment or entity change
 * cannot slip past a stale in-memory copy.
 */
export async function authorizeLeadTarget(
  tx: Pick<PrismaClient, "lead">,
  leadId: number,
  authorizedActor: ReturnType<typeof toPublicUser>,
  entityId: number,
): Promise<Lead> {
  const lead = await tx.lead.findFirst({ where: { id: leadId, entityId } });
  if (!lead) {
    throw new MutationAuthorizationError("Lead not found", 404);
  }
  if (!isAdminRole(authorizedActor.role) && lead.ownerId !== authorizedActor.id) {
    throw new MutationAuthorizationError("Forbidden", 403);
  }
  return lead;
}

/**
 * Route-specific target-record re-check for a Product: confirms, inside the transaction, that
 * the product still belongs to the just-reconfirmed entity. Products carry no owner — object-
 * level authorization here is entity membership alone, already covered by `authorizeMutation`;
 * this re-loads the row fresh (not from a pre-transaction read) so a concurrent entity change
 * cannot slip past a stale in-memory copy, mirroring `authorizeLeadTarget`'s role for leads.
 */
export async function authorizeProductTarget(
  tx: Pick<PrismaClient, "product">,
  productId: number,
  entityId: number,
) {
  const product = await tx.product.findFirst({ where: { id: productId, entityId } });
  if (!product) {
    throw new MutationAuthorizationError("Product not found", 404);
  }
  return product;
}

/**
 * CRM-P0-DB (DB-A, item 1/2): confirms, inside the transaction, that a candidate Company
 * is still valid for the just-reconfirmed entity: exists, belongs to that same entity (also
 * enforced at the DB level by the composite FK, but re-checked here for the same reason
 * `authorizeProductTarget` re-checks entity membership — a concurrent change cannot slip
 * past a stale pre-transaction read), and is not archived. Every manual Lead-creation path
 * that accepts a caller-supplied `companyId` must re-validate it through this helper, not a
 * bare `findFirst`, so a mutation never silently attaches a Lead to an archived or wrong-
 * entity Company.
 */
export async function authorizeCompanyTarget(
  tx: Pick<PrismaClient, "company">,
  companyId: number,
  entityId: number,
) {
  const company = await tx.company.findFirst({ where: { id: companyId, entityId } });
  if (!company) {
    throw new MutationAuthorizationError("Company not found", 404, "companyId");
  }
  if (company.archivedAt) {
    throw new MutationAuthorizationError("This company is archived", 400, "companyId");
  }
  return company;
}

/**
 * CRM-P0-DB (DB-A06): `Quotation.leadId` is no longer `@unique` (schema groundwork for
 * CRM-P6's multiple-independent-quotations-per-lead). Every call site that resolves "the"
 * quotation for a lead by `leadId` alone must go through this helper rather than calling
 * `findFirst`/`findUnique` directly: it rejects the request outright, rather than silently
 * picking an arbitrary row, if more than one Quotation row ever exists for the lead. Today
 * the application never creates a second row per lead (`bumpReleasedQuote` mutates the
 * existing row in place), so this check is a no-op in current behaviour — it exists purely
 * so that a future, not-yet-built multi-quote write path cannot make an existing read/update
 * call site silently ambiguous. CRM-P6 owns the real multi-quote selection/UI/API; until then,
 * ambiguity here is always a defect, never a legitimate choice to make for the caller.
 */
export async function findSoleQuotationForLead(tx: Pick<PrismaClient, "quotation">, leadId: number) {
  const matches = await tx.quotation.findMany({ where: { leadId }, take: 2 });
  if (matches.length > 1) {
    throw new MutationAuthorizationError(
      "Multiple quotations exist for this lead; this operation cannot select one unambiguously",
      409,
    );
  }
  return matches[0] ?? null;
}

/**
 * Route-specific target-record re-check for a Quotation reached via its Lead: confirms, inside
 * the transaction, that the lead still belongs to the just-reconfirmed entity, that the acting
 * user still has object-level authorization over that lead (admin/super_admin, or its own
 * owner), and that a Quotation row still exists for it. Reads both rows through `tx`, mirroring
 * `authorizeLeadTarget`, so a concurrent reassignment, entity change or quotation deletion
 * cannot slip past a stale pre-transaction read. Uses `findSoleQuotationForLead` so a future
 * multi-quote lead is rejected here rather than authorizing against an arbitrary row.
 */
export async function authorizeQuotationTarget(
  tx: Pick<PrismaClient, "lead" | "quotation">,
  leadId: number,
  authorizedActor: ReturnType<typeof toPublicUser>,
  entityId: number,
) {
  const lead = await authorizeLeadTarget(tx, leadId, authorizedActor, entityId);
  const quotation = await findSoleQuotationForLead(tx, leadId);
  if (!quotation) {
    throw new MutationAuthorizationError("Quotation not found", 404);
  }
  return { lead, quotation };
}

/**
 * Route-specific eligibility re-check for an assigned/reassigned lead owner: confirms, inside
 * the transaction, that the candidate owner is still an active admin/sales user holding a
 * current grant on the entity. Mirrors `findOwnerCandidate` but is named for its role in the
 * authorization chain (assigned-owner eligibility), always called with `tx`.
 */
export async function authorizeOwnerCandidate(
  tx: Pick<PrismaClient, "user">,
  ownerId: number,
  entityId: number,
): Promise<User | null> {
  return tx.user.findFirst({
    where: {
      id: ownerId,
      active: true,
      role: { in: ["admin", "sales", "super_admin"] },
      entityAccess: { some: { entityId } },
    },
  });
}

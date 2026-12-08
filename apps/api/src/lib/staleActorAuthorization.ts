import type { Prisma, PrismaClient, User } from "@prisma/client";
import type { Role } from "@testron/shared";
import { toPublicUser } from "./publicUser.js";

/**
 * Sprint 0.2E.3: thrown inside a transaction when the acting user's own authorization —
 * valid when the request started (requireAuth/requireRole's single read) — no longer holds by
 * the time the operation is about to commit. Distinct from every other rejection reason (invalid
 * input, business-rule violation) so routes can surface a message that says "this changed since
 * you started," not "this was never allowed."
 */
export class StaleActorAuthorizationError extends Error {}

/**
 * Re-reads the acting user inside the same transaction and confirms they are still active and
 * still hold one of the required roles, returning a fresh PublicUser reflecting current state.
 * Throws StaleActorAuthorizationError (triggering a transaction rollback) if not — the acting
 * user's role or active status changed between the request's initial authorization and this
 * write. Narrowly scoped to the specific sensitive operations identified in Sprint 0.2E.3; not
 * applied universally across every route.
 */
export async function assertActorStillAuthorized(
  tx: Pick<PrismaClient, "user"> | Prisma.TransactionClient,
  actorId: number,
  allowedRoles: readonly Role[],
): Promise<ReturnType<typeof toPublicUser>> {
  const fresh: User | null = await tx.user.findUnique({ where: { id: actorId } });
  if (!fresh || !fresh.active || !allowedRoles.includes(fresh.role as Role)) {
    throw new StaleActorAuthorizationError();
  }
  return toPublicUser(fresh);
}

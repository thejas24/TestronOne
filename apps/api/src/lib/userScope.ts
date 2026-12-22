import type { Prisma } from "@prisma/client";
import type { PublicUser } from "@testron/shared";
import { prisma } from "./prisma.js";

type Db = Prisma.TransactionClient | typeof prisma;

/** Roles an Admin may create or assign (SPEC-0002-ADD-003 G1, owner decision 2026-12-22). */
export const ADMIN_ASSIGNABLE_ROLES = ["sales", "billing"] as const;

export function roleAssignableBy(actorRole: string, role: string): boolean {
  if (actorRole === "super_admin") return true;
  return (ADMIN_ASSIGNABLE_ROLES as readonly string[]).includes(role);
}

/**
 * SPEC-0002-ADD-003 G1/G2. Returns null when allowed, otherwise the refusal:
 * "notfound" when an Admin has no shared entity with the target (the user is not visible),
 * "forbidden" when the target is visible but the Admin may not act on it.
 * view: Admin sees non-Super-Admin users who share an entity, plus self.
 * manage: Admin may act only on Sales and Billing users who share an entity.
 * Super Admin is never refused here. Pass the transaction client for in-transaction rechecks.
 */
export async function denyUserAccess(
  db: Db,
  actor: Pick<PublicUser, "id" | "role">,
  target: { id: number; role: string },
  mode: "view" | "manage",
): Promise<"notfound" | "forbidden" | null> {
  if (actor.role === "super_admin") return null;
  if (target.role === "super_admin") return "forbidden";
  if (target.id !== actor.id) {
    const mine = await db.userEntityAccess.findMany({ where: { userId: actor.id }, select: { entityId: true } });
    const shared = await db.userEntityAccess.count({
      where: { userId: target.id, entityId: { in: mine.map((row) => row.entityId) } },
    });
    if (shared === 0) return "notfound";
  }
  if (mode === "manage" && !(ADMIN_ASSIGNABLE_ROLES as readonly string[]).includes(target.role)) return "forbidden";
  return null;
}

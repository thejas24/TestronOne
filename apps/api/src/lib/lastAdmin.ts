import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma.js";

type DbClient = typeof prisma | Prisma.TransactionClient;

/** SPEC-0002-ADD-004 (owner decision 2026-12-22): an active Super Admin counts as an
 *  administrator, so the last plain Admin can be deactivated while a Super Admin remains.
 *  The last active Super Admin is still protected separately below. */
async function activeAdminCount() {
  return prisma.user.count({ where: { role: { in: ["admin", "super_admin"] }, active: true } });
}

async function activeSuperAdminCount() {
  return prisma.user.count({ where: { role: "super_admin", active: true } });
}

/**
 * Atomically applies a role/active change to a user, enforcing both the
 * last-active-admin and last-active-super_admin invariants inside a single
 * SQL UPDATE statement. The invariant check (counting *other* active
 * admin-tier users) and the write happen as one statement, so SQLite's
 * single-writer lock makes this atomic against concurrent requests that
 * would otherwise each read a stale pre-update count (the race that made
 * P0-003 exploitable via two concurrent or interleaved requests). Returns
 * `true` if the row was updated, `false` if the invariant blocked it.
 *
 * Accepts an optional transaction-scoped client (Sprint 0.2C.1) so a caller
 * can run this same atomic UPDATE as the first write inside a `prisma.$transaction`
 * alongside a related mutation (e.g. lead reassignment during deactivation) that
 * must succeed or fail together with it — without weakening the invariant itself.
 */
export async function applyAdminTierChange(
  id: number,
  nextRole: string,
  nextActive: boolean,
  client: DbClient = prisma,
): Promise<boolean> {
  const nextActiveInt = nextActive ? 1 : 0;
  const changed = await client.$executeRaw`
    UPDATE "User"
    SET "role" = ${nextRole}, "active" = ${nextActiveInt}
    WHERE "id" = ${id}
      AND NOT (
        "role" = 'admin'
        AND (${nextRole} != 'admin' OR ${nextActiveInt} = 0)
        AND (SELECT COUNT(*) FROM "User" WHERE "role" IN ('admin', 'super_admin') AND "active" = 1 AND "id" != ${id}) = 0
      )
      AND NOT (
        "role" = 'super_admin'
        AND (${nextRole} != 'super_admin' OR ${nextActiveInt} = 0)
        AND (SELECT COUNT(*) FROM "User" WHERE "role" = 'super_admin' AND "active" = 1 AND "id" != ${id}) = 0
      )
  `;
  return changed > 0;
}

export async function wouldRemoveLastAdmin(options: {
  targetRole: string;
  nextRole: string;
  nextActive: boolean;
}) {
  const wouldRemoveAdmin =
    options.targetRole === "admin" && (options.nextRole !== "admin" || !options.nextActive);
  if (!wouldRemoveAdmin) {
    return false;
  }
  return (await activeAdminCount()) <= 1;
}

export async function wouldRemoveLastSuperAdmin(options: {
  targetRole: string;
  nextRole: string;
  nextActive: boolean;
}) {
  const wouldRemove =
    options.targetRole === "super_admin" &&
    (options.nextRole !== "super_admin" || !options.nextActive);
  if (!wouldRemove) {
    return false;
  }
  return (await activeSuperAdminCount()) <= 1;
}

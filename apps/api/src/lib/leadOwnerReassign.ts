import type { Prisma } from "@prisma/client";
import { findOwnerCandidate } from "./leadAccess.js";
import { recordActivity } from "./leadStatus.js";
import { prisma } from "./prisma.js";

type DbClient = typeof prisma | Prisma.TransactionClient;

const TERMINAL = ["won", "lost"] as const;

export async function countOpenLeadsForOwner(ownerId: number): Promise<number> {
  return prisma.lead.count({
    where: { ownerId, status: { notIn: [...TERMINAL] } },
  });
}

/**
 * Reassigns an owner's open leads and records the change, optionally inside a
 * caller-supplied transaction client (Sprint 0.2C.1) — used so this mutation and the
 * admin-tier atomic update it accompanies during a deactivation commit or fail together.
 */
export async function reassignOpenLeads(
  fromOwnerId: number,
  toOwnerId: number,
  actorId: number,
  client: DbClient = prisma,
): Promise<number> {
  const leads = await client.lead.findMany({
    where: { ownerId: fromOwnerId, status: { notIn: [...TERMINAL] } },
    select: { id: true, entityId: true },
  });
  if (leads.length === 0) {
    return 0;
  }

  const entityIds = [...new Set(leads.map((lead) => lead.entityId))];
  for (const entityId of entityIds) {
    const owner = await findOwnerCandidate(toOwnerId, entityId, client);
    if (!owner) {
      throw new Error("New owner must be an active Admin or Sales user with access to every entity these leads belong to.");
    }
  }

  await client.lead.updateMany({
    where: { ownerId: fromOwnerId, status: { notIn: [...TERMINAL] } },
    data: { ownerId: toOwnerId },
  });

  for (const lead of leads) {
    await recordActivity(
      {
        leadId: lead.id,
        type: "note",
        summary: "Owner reassigned during user deactivation.",
        actorId,
      },
      client,
    );
  }

  return leads.length;
}

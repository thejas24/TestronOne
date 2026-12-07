import { findOwnerCandidate } from "./leadAccess.js";
import { recordActivity } from "./leadStatus.js";
import { prisma } from "./prisma.js";

const TERMINAL = ["won", "lost"] as const;

export async function countOpenLeadsForOwner(ownerId: number): Promise<number> {
  return prisma.lead.count({
    where: { ownerId, status: { notIn: [...TERMINAL] } },
  });
}

export async function reassignOpenLeads(
  fromOwnerId: number,
  toOwnerId: number,
  actorId: number,
): Promise<number> {
  const leads = await prisma.lead.findMany({
    where: { ownerId: fromOwnerId, status: { notIn: [...TERMINAL] } },
    select: { id: true, entityId: true },
  });
  if (leads.length === 0) {
    return 0;
  }

  const entityIds = [...new Set(leads.map((lead) => lead.entityId))];
  for (const entityId of entityIds) {
    const owner = await findOwnerCandidate(toOwnerId, entityId);
    if (!owner) {
      throw new Error("New owner must be an active Admin or Sales user with access to every entity these leads belong to.");
    }
  }

  await prisma.lead.updateMany({
    where: { ownerId: fromOwnerId, status: { notIn: [...TERMINAL] } },
    data: { ownerId: toOwnerId },
  });

  for (const lead of leads) {
    await recordActivity({
      leadId: lead.id,
      type: "note",
      summary: "Owner reassigned during user deactivation.",
      actorId,
    });
  }

  return leads.length;
}

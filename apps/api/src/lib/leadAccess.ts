import type { Lead } from "@prisma/client";
import type { Prisma } from "@prisma/client";
import type { PublicUser } from "@testron/shared";
import { isAdminRole } from "@testron/shared";
import type { Response } from "express";
import { prisma } from "./prisma.js";
import { viewerOpensInclude, workspaceInclude, type LeadWithOwner, type WorkspaceLead } from "./toLead.js";

export function visibleLeadWhere(
  user: PublicUser,
  activeEntityId: number,
  ownerId?: number | null,
): Prisma.LeadWhereInput {
  const where: Prisma.LeadWhereInput = { entityId: activeEntityId };
  if (user.role === "sales") {
    where.ownerId = user.id;
  } else if (ownerId) {
    where.ownerId = ownerId;
  }
  return where;
}

export function canAccessLead(
  user: PublicUser,
  lead: Pick<Lead, "ownerId" | "entityId">,
  activeEntityId: number,
) {
  if (lead.entityId !== activeEntityId) {
    return false;
  }
  if (isAdminRole(user.role)) {
    return true;
  }
  return lead.ownerId === user.id;
}

export function parseLeadId(value: string) {
  const id = Number(value);
  return Number.isInteger(id) ? id : null;
}

export function ownerInclude(userId: number) {
  return {
    owner: { select: { id: true, name: true } },
    ...viewerOpensInclude(userId),
  } as const;
}

export function leadListInclude(userId: number) {
  return {
    owner: { select: { id: true, name: true } },
    ...viewerOpensInclude(userId),
  } as const;
}

export async function loadAccessibleLead(res: Response, id: number, workspace?: false): Promise<LeadWithOwner | null>;
export async function loadAccessibleLead(res: Response, id: number, workspace: true): Promise<WorkspaceLead | null>;
export async function loadAccessibleLead(
  res: Response,
  id: number,
  workspace = false,
): Promise<LeadWithOwner | WorkspaceLead | null> {
  const user = res.locals.user as PublicUser;
  const activeEntityId = res.locals.entityId as number;
  const lead = workspace
    ? await prisma.lead.findFirst({ where: { id, entityId: activeEntityId }, include: workspaceInclude(user.id) })
    : await prisma.lead.findFirst({ where: { id, entityId: activeEntityId }, include: ownerInclude(user.id) });
  if (!lead) {
    res.status(404).json({ error: "Lead not found" });
    return null;
  }
  if (!canAccessLead(user, lead, activeEntityId)) {
    res.status(403).json({ error: "Forbidden" });
    return null;
  }
  return lead;
}

export async function findOwnerCandidate(
  ownerId: number,
  entityId: number,
  client: typeof prisma | Prisma.TransactionClient = prisma,
) {
  return client.user.findFirst({
    where: {
      id: ownerId,
      active: true,
      role: { in: ["admin", "sales", "super_admin"] },
      entityAccess: { some: { entityId } },
    },
  });
}

export async function findEnquiryOwner(entityId: number) {
  return prisma.user.findFirst({
    where: {
      active: true,
      role: { in: ["admin", "sales", "super_admin"] },
      entityAccess: { some: { entityId } },
    },
    orderBy: { id: "asc" },
  });
}

export function ownerCandidatesQuery(entityId: number) {
  return prisma.user.findMany({
    where: {
      active: true,
      role: { in: ["admin", "sales", "super_admin"] },
      entityAccess: { some: { entityId } },
    },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
}

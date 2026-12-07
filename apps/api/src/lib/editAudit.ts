import {
  isEditKind,
  type AuditChange,
  type EditAuditList,
  type EditKind,
} from "@testron/shared";
import type { Prisma } from "@prisma/client";
import { ownerCandidatesQuery } from "./leadAccess.js";
import { prisma } from "./prisma.js";
import { endOfZonedDay, startOfZonedDay } from "./zonedDate.js";

export const AUDIT_PAGE_SIZE = 20;

export type AuditQuery = {
  editedFrom: string | null;
  editedTo: string | null;
  editedBy: number | null;
  editKind: EditKind | null;
  timezone: string;
  page: number;
};

export function flattenChanges(changes: unknown): AuditChange[] {
  if (!changes || typeof changes !== "object" || Array.isArray(changes)) {
    return [];
  }
  return Object.entries(changes as Record<string, unknown>).map(([field, value]) => {
    if (value && typeof value === "object" && "from" in value && "to" in value) {
      const pair = value as { from: unknown; to: unknown };
      return {
        field,
        from: pair.from == null ? "" : String(pair.from),
        to: pair.to == null ? "" : String(pair.to),
      };
    }
    return { field, from: "", to: JSON.stringify(value) };
  });
}

function auditWhere(filters: AuditQuery, activeEntityId: number): Prisma.EditAuditLogWhereInput {
  const where: Prisma.EditAuditLogWhereInput = {
    lead: { entityId: activeEntityId },
  };
  if (filters.editedFrom || filters.editedTo) {
    where.createdAt = {};
    if (filters.editedFrom) {
      where.createdAt.gte = startOfZonedDay(filters.editedFrom, filters.timezone);
    }
    if (filters.editedTo) {
      where.createdAt.lte = endOfZonedDay(filters.editedTo, filters.timezone);
    }
  }
  if (filters.editedBy) {
    where.editedBy = filters.editedBy;
  }
  if (filters.editKind) {
    where.editKind = filters.editKind;
  }
  return where;
}

const auditInclude = {
  editor: { select: { id: true, name: true } },
  lead: { select: { id: true, customerName: true, companyName: true } },
} as const;

export async function listEditAudit(filters: AuditQuery, activeEntityId: number): Promise<EditAuditList> {
  const where = auditWhere(filters, activeEntityId);
  const skip = (filters.page - 1) * AUDIT_PAGE_SIZE;
  const [rows, total, editors] = await Promise.all([
    prisma.editAuditLog.findMany({
      where,
      include: auditInclude,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip,
      take: AUDIT_PAGE_SIZE,
    }),
    prisma.editAuditLog.count({ where }),
    ownerCandidatesQuery(activeEntityId),
  ]);

  return {
    total,
    page: filters.page,
    perPage: AUDIT_PAGE_SIZE,
    editors,
    logs: rows.map((row) => ({
      id: row.id,
      createdAt: row.createdAt.toISOString(),
      editKind: isEditKind(row.editKind) ? row.editKind : "activity",
      editor: { id: row.editor.id, name: row.editor.name },
      lead: {
        id: row.lead.id,
        customerName: row.lead.customerName,
        companyName: row.lead.companyName,
      },
      changes: flattenChanges(row.changes),
    })),
  };
}

export async function allEditAuditRows(filters: Omit<AuditQuery, "page">, activeEntityId: number) {
  const where = auditWhere({ ...filters, page: 1 }, activeEntityId);
  return prisma.editAuditLog.findMany({
    where,
    include: auditInclude,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
}

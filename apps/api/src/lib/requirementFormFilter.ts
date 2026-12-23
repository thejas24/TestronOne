import type { Prisma } from "@prisma/client";
import type { LeadFormFilter } from "@testron/shared";

/**
 * SPEC-0004-ADD-005 / SPEC-0011-ADD-001 R6: one rule for a lead's customer requirement form state,
 * used by the dashboard counts and the Leads list filter, so a tile's number and the list it opens
 * always agree. Revoked links never count. A lead has at most one live (non-revoked) link.
 */
export function requirementFormWhere(filter: LeadFormFilter, now: Date): Prisma.LeadWhereInput {
  switch (filter) {
    case "awaiting_link":
      return {
        AND: [
          { status: { notIn: ["won", "lost"] } },
          { requirementTypes: { not: "[]" } },
          { requirementRequests: { none: { status: { not: "revoked" } } } },
        ],
      };
    case "sent":
      return { requirementRequests: { some: { status: "sent", expiresAt: { gte: now } } } };
    case "in_progress":
      return { requirementRequests: { some: { status: "in_progress", expiresAt: { gte: now } } } };
    case "submitted":
      return { requirementRequests: { some: { status: "submitted" } } };
    case "expired":
      return { requirementRequests: { some: { status: { in: ["sent", "in_progress"] }, expiresAt: { lt: now } } } };
  }
}

/** Adds a condition to a where without replacing one already there. */
export function andWhere(where: Prisma.LeadWhereInput, extra: Prisma.LeadWhereInput): Prisma.LeadWhereInput {
  const existing = where.AND === undefined ? [] : Array.isArray(where.AND) ? where.AND : [where.AND];
  return { ...where, AND: [...existing, extra] };
}

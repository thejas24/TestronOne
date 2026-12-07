import type { Prisma } from "@prisma/client";
import {
  ACTIVITY_TYPE_LABELS,
  ACTIVITY_TYPES,
  LEAD_STATUS_LABELS,
  LEAD_STATUSES,
  isAdminRole,
  type FollowUpHealthRow,
  type LeadOwner,
  type PipelineReport,
  type PublicUser,
  type ReportSummary,
  type SalesPerformanceRow,
} from "@testron/shared";
import { classifyFollowUp } from "./reminderBuckets.js";
import { findOwnerCandidate, ownerCandidatesQuery, visibleLeadWhere } from "./leadAccess.js";
import { pipelineValueReport } from "./pipelineValue.js";
import { prisma } from "./prisma.js";
import { endOfZonedDay, startOfZonedDay, yearMonthKey } from "./zonedDate.js";

const TERMINAL = ["won", "lost"] as const;

export type ReportQuery = {
  createdFrom: string | null;
  createdTo: string | null;
  ownerId: number | null;
  timezone: string;
};

function createdAtRange(
  filters: Pick<ReportQuery, "createdFrom" | "createdTo" | "timezone">,
): Prisma.DateTimeFilter | undefined {
  if (!filters.createdFrom && !filters.createdTo) {
    return undefined;
  }
  const range: Prisma.DateTimeFilter = {};
  if (filters.createdFrom) {
    range.gte = startOfZonedDay(filters.createdFrom, filters.timezone);
  }
  if (filters.createdTo) {
    range.lte = endOfZonedDay(filters.createdTo, filters.timezone);
  }
  return range;
}

function leadWhere(user: PublicUser, activeEntityId: number, filters: ReportQuery): Prisma.LeadWhereInput {
  const where = visibleLeadWhere(user, activeEntityId, filters.ownerId);
  const createdAt = createdAtRange(filters);
  if (createdAt) {
    where.createdAt = createdAt;
  }
  return where;
}

export async function resolveReportOwnerId(
  user: PublicUser,
  activeEntityId: number,
  ownerRaw: string,
): Promise<number | null | "invalid"> {
  if (!isAdminRole(user.role) || !ownerRaw) {
    return null;
  }
  const ownerId = Number(ownerRaw);
  if (!Number.isInteger(ownerId)) {
    return "invalid";
  }
  const owner = await findOwnerCandidate(ownerId, activeEntityId);
  return owner ? owner.id : "invalid";
}

async function ownersForReport(
  user: PublicUser,
  activeEntityId: number,
  ownerId: number | null,
): Promise<LeadOwner[]> {
  if (user.role === "sales") {
    return [{ id: user.id, name: user.name }];
  }
  const owners = await ownerCandidatesQuery(activeEntityId);
  if (ownerId) {
    return owners.filter((owner) => owner.id === ownerId);
  }
  return owners;
}

export function pipelineFromStatusGroups(
  groups: Array<{ status: string; _count: { _all: number } }>,
  closedCounts?: { wonClosedInRange: number; lostClosedInRange: number },
): PipelineReport {
  const totals = new Map(groups.map((row) => [row.status, row._count._all]));
  const byStatus = LEAD_STATUSES.map((status) => ({
    status,
    label: LEAD_STATUS_LABELS[status],
    count: totals.get(status) ?? 0,
  }));
  const total = byStatus.reduce((sum, row) => sum + row.count, 0);
  return {
    byStatus,
    total,
    newInRange: totals.get("new") ?? 0,
    wonInRange: totals.get("won") ?? 0,
    lostInRange: totals.get("lost") ?? 0,
    wonClosedInRange: closedCounts?.wonClosedInRange ?? 0,
    lostClosedInRange: closedCounts?.lostClosedInRange ?? 0,
  };
}

export function pipelineFromLeads(
  leads: Array<{ status: string }>,
): PipelineReport {
  const totals = new Map<string, number>();
  for (const lead of leads) {
    totals.set(lead.status, (totals.get(lead.status) ?? 0) + 1);
  }
  return pipelineFromStatusGroups(
    [...totals.entries()].map(([status, count]) => ({
      status,
      _count: { _all: count },
    })),
  );
}

function outcomeAtRange(
  filters: Pick<ReportQuery, "createdFrom" | "createdTo" | "timezone">,
): Prisma.DateTimeFilter | undefined {
  return createdAtRange(filters);
}

export async function reportSummary(
  user: PublicUser,
  activeEntityId: number,
  filters: ReportQuery,
): Promise<ReportSummary> {
  const where = leadWhere(user, activeEntityId, filters);
  const snapshotWhere = visibleLeadWhere(user, activeEntityId, filters.ownerId);
  const closedBaseWhere = visibleLeadWhere(user, activeEntityId, filters.ownerId);
  const outcomeRange = outcomeAtRange(filters);
  const owners = await ownersForReport(user, activeEntityId, filters.ownerId);
  const activityWhere: Prisma.ActivityWhereInput = {
    lead: where,
    ...(createdAtRange(filters) ? { createdAt: createdAtRange(filters) } : {}),
  };

  const [
    statusGroups,
    ownerStatusGroups,
    snapshotLeads,
    activityTypeGroups,
    activityOwnerRows,
    referenceGroups,
    wonClosedInRange,
    lostClosedInRange,
    wonClosedByOwner,
    pipelineValue,
  ] = await Promise.all([
      prisma.lead.groupBy({
        by: ["status"],
        where,
        _count: { _all: true },
      }),
      prisma.lead.groupBy({
        by: ["ownerId", "status"],
        where,
        _count: { _all: true },
      }),
      prisma.lead.findMany({
        where: {
          ...snapshotWhere,
          status: { notIn: [...TERMINAL] },
          nextFollowUpAt: { not: null },
        },
        select: { ownerId: true, nextFollowUpAt: true },
      }),
      prisma.activity.groupBy({
        by: ["type"],
        where: activityWhere,
        _count: { _all: true },
      }),
      prisma.activity.findMany({
        where: activityWhere,
        select: {
          type: true,
          createdAt: true,
          lead: { select: { ownerId: true } },
        },
      }),
      prisma.lead.groupBy({
        by: ["reference"],
        where,
        _count: { _all: true },
      }),
      prisma.lead.count({
        where: {
          ...closedBaseWhere,
          wonAt: outcomeRange ?? { not: null },
        },
      }),
      prisma.lead.count({
        where: {
          ...closedBaseWhere,
          lostAt: outcomeRange ?? { not: null },
        },
      }),
      prisma.lead.groupBy({
        by: ["ownerId"],
        where: {
          ...closedBaseWhere,
          wonAt: outcomeRange ?? { not: null },
        },
        _count: { _all: true },
      }),
      pipelineValueReport(
        user,
        activeEntityId,
        filters.ownerId,
        filters.timezone,
        createdAtRange(filters),
      ),
    ]);

  const now = new Date();
  const followUpHealth: FollowUpHealthRow[] = owners.map((owner) => ({
    ownerId: owner.id,
    ownerName: owner.name,
    overdue: 0,
    dueToday: 0,
    upcoming: 0,
  }));
  const healthByOwner = new Map(followUpHealth.map((row) => [row.ownerId, row]));
  for (const lead of snapshotLeads) {
    if (!lead.nextFollowUpAt) {
      continue;
    }
    const row = healthByOwner.get(lead.ownerId);
    if (!row) {
      continue;
    }
    const bucket = classifyFollowUp(lead.nextFollowUpAt, now, filters.timezone);
    if (bucket === "overdue") {
      row.overdue += 1;
    } else if (bucket === "due_today") {
      row.dueToday += 1;
    } else {
      row.upcoming += 1;
    }
  }

  const ownerLeadTotals = new Map<number, { created: number; won: number }>();
  const ownerWonClosed = new Map(wonClosedByOwner.map((row) => [row.ownerId, row._count._all]));
  for (const row of ownerStatusGroups) {
    const current = ownerLeadTotals.get(row.ownerId) ?? { created: 0, won: 0 };
    current.created += row._count._all;
    if (row.status === "won") {
      current.won += row._count._all;
    }
    ownerLeadTotals.set(row.ownerId, current);
  }

  const ownerActivityTotals = new Map<number, number>();
  for (const activity of activityOwnerRows) {
    const ownerId = activity.lead.ownerId;
    ownerActivityTotals.set(ownerId, (ownerActivityTotals.get(ownerId) ?? 0) + 1);
  }

  const salesPerformance: SalesPerformanceRow[] = owners.map((owner) => {
    const totals = ownerLeadTotals.get(owner.id) ?? { created: 0, won: 0 };
    const leadsCreated = totals.created;
    const wonCount = totals.won;
    const activitiesLogged = ownerActivityTotals.get(owner.id) ?? 0;
    return {
      ownerId: owner.id,
      ownerName: owner.name,
      leadsCreated,
      activitiesLogged,
      wonCount,
      wonClosedCount: ownerWonClosed.get(owner.id) ?? 0,
      conversionRate: leadsCreated > 0 ? Math.round((wonCount / leadsCreated) * 1000) / 10 : 0,
    };
  });

  const typeCounts = new Map(activityTypeGroups.map((row) => [row.type, row._count._all]));
  const periodCounts = new Map<string, number>();
  for (const activity of activityOwnerRows) {
    const period = yearMonthKey(activity.createdAt, filters.timezone);
    periodCounts.set(period, (periodCounts.get(period) ?? 0) + 1);
  }

  const sourceGrand = referenceGroups.reduce((sum, row) => sum + row._count._all, 0);
  const leadSources = [...referenceGroups]
    .sort((a, b) => b._count._all - a._count._all)
    .map((row) => ({
      reference: row.reference || "(blank)",
      count: row._count._all,
      percentage: sourceGrand > 0 ? Math.round((row._count._all / sourceGrand) * 1000) / 10 : 0,
    }));

  return {
    filters: {
      createdFrom: filters.createdFrom,
      createdTo: filters.createdTo,
      ownerId: filters.ownerId,
    },
    owners: isAdminRole(user.role) ? await ownerCandidatesQuery(activeEntityId) : owners,
    pipeline: pipelineFromStatusGroups(statusGroups, { wonClosedInRange, lostClosedInRange }),
    pipelineValue,
    followUpHealth,
    salesPerformance,
    activityVolume: {
      byType: ACTIVITY_TYPES.map((type) => ({
        type,
        label: ACTIVITY_TYPE_LABELS[type],
        count: typeCounts.get(type) ?? 0,
      })),
      byPeriod: [...periodCounts.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([period, count]) => ({ period, count })),
      total: activityOwnerRows.length,
    },
    leadSources,
  };
}
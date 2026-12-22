import {
  LEAD_STATUS_LABELS,
  LEAD_STATUSES,
  isActivityType,
  type DashboardActivity,
  type DashboardRequirementForms,
  type DashboardStats,
  type PublicUser,
  type StatusCount,
} from "@testron/shared";
import type { Prisma } from "@prisma/client";
import { leadListInclude, visibleLeadWhere } from "./leadAccess.js";
import { pipelineValueReport } from "./pipelineValue.js";
import { prisma } from "./prisma.js";
import { classifyFollowUp, countFollowUpBuckets, matchesReminderFilter } from "./reminderBuckets.js";
import { toLead } from "./toLead.js";
import { currentAndPreviousZonedMonthRanges } from "./zonedDate.js";

const TERMINAL = ["won", "lost"] as const;

export async function dashboardStats(
  user: PublicUser,
  activeEntityId: number,
  timezone: string,
): Promise<DashboardStats> {
  const where = visibleLeadWhere(user, activeEntityId);
  const followUpWhere = {
    ...where,
    status: { notIn: [...TERMINAL] },
    nextFollowUpAt: { not: null },
  };
  const [statusGroups, openLeadsCount, openLeads, followUpRows, dueFollowUpCandidates, activities, wonThisMonth, wonPrevMonth, lostThisMonth, lostPrevMonth, pipelineValue] =
    await Promise.all([
    prisma.lead.groupBy({
      by: ["status"],
      where,
      _count: { _all: true },
    }),
    prisma.lead.count({
      where: { ...where, status: { notIn: [...TERMINAL] } },
    }),
    prisma.lead.findMany({
      where: { ...where, status: { notIn: [...TERMINAL] } },
      include: leadListInclude(user.id),
      orderBy: { updatedAt: "desc" },
      take: 5,
    }),
    prisma.lead.findMany({
      where: followUpWhere,
      select: { nextFollowUpAt: true },
    }),
    prisma.lead.findMany({
      where: followUpWhere,
      include: leadListInclude(user.id),
      orderBy: { nextFollowUpAt: "asc" },
      take: 50,
    }),
    prisma.activity.findMany({
      where: { lead: where },
      include: {
        creator: { select: { id: true, name: true } },
        lead: { select: { id: true, customerName: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    (async () => {
      const { current } = currentAndPreviousZonedMonthRanges(new Date(), timezone);
      return prisma.lead.count({
        where: { ...where, wonAt: { gte: current.start, lte: current.end } },
      });
    })(),
    (async () => {
      const { previous } = currentAndPreviousZonedMonthRanges(new Date(), timezone);
      return prisma.lead.count({
        where: { ...where, wonAt: { gte: previous.start, lte: previous.end } },
      });
    })(),
    (async () => {
      const { current } = currentAndPreviousZonedMonthRanges(new Date(), timezone);
      return prisma.lead.count({
        where: { ...where, lostAt: { gte: current.start, lte: current.end } },
      });
    })(),
    (async () => {
      const { previous } = currentAndPreviousZonedMonthRanges(new Date(), timezone);
      return prisma.lead.count({
        where: { ...where, lostAt: { gte: previous.start, lte: previous.end } },
      });
    })(),
    pipelineValueReport(user, activeEntityId, null, timezone),
  ]);
  const requirementForms = await requirementFormCounts(where);

  const statusTotals = new Map(statusGroups.map((row) => [row.status, row._count._all]));
  const leadsByStatus: StatusCount[] = LEAD_STATUSES.map((status) => ({
    status,
    label: LEAD_STATUS_LABELS[status],
    count: statusTotals.get(status) ?? 0,
  }));

  const now = new Date();
  const followUpCounts = countFollowUpBuckets(followUpRows, now, timezone);
  const overdueFollowUpsCount = followUpCounts.overdue;
  const dueTodayFollowUpsCount = followUpCounts.dueToday;
  const dueFollowUps = [];
  for (const lead of dueFollowUpCandidates) {
    if (!lead.nextFollowUpAt) {
      continue;
    }
    const bucket = classifyFollowUp(lead.nextFollowUpAt, now, timezone);
    if (matchesReminderFilter(bucket, "all") && dueFollowUps.length < 5) {
      dueFollowUps.push(toLead(lead));
    }
  }

  const recentActivities: DashboardActivity[] = [];
  for (const activity of activities) {
    if (!isActivityType(activity.type)) {
      continue;
    }
    recentActivities.push({
      id: activity.id,
      type: activity.type,
      summary: activity.summary,
      createdAt: activity.createdAt.toISOString(),
      creator: { id: activity.creator.id, name: activity.creator.name },
      lead: { id: activity.lead.id, customerName: activity.lead.customerName },
    });
  }

  const closedThisMonth = wonThisMonth + lostThisMonth;
  const winRatePercent =
    closedThisMonth > 0 ? Math.round((wonThisMonth / closedThisMonth) * 1000) / 10 : null;

  return {
    openLeadsCount,
    overdueFollowUpsCount,
    dueTodayFollowUpsCount,
    openLeads: openLeads.map(toLead),
    leadsByStatus,
    dueFollowUps,
    recentActivities,
    managerKpis: {
      wonThisMonth: {
        current: wonThisMonth,
        previous: wonPrevMonth,
        delta: wonThisMonth - wonPrevMonth,
      },
      lostThisMonth: {
        current: lostThisMonth,
        previous: lostPrevMonth,
        delta: lostThisMonth - lostPrevMonth,
      },
      winRatePercent,
      openPipelineValue: pipelineValue.openPipelineValue,
      weightedForecast: pipelineValue.weightedForecast,
    },
    requirementForms,
  };
}

/** Requirement link counts, limited to leads the user can see (same `where` as every other
 *  dashboard figure, so entity isolation and Sales-sees-own-leads apply unchanged). A lead has at
 *  most one non-revoked link, so counting links counts leads. */
async function requirementFormCounts(where: Prisma.LeadWhereInput): Promise<DashboardRequirementForms> {
  const now = new Date();
  const live = { lead: where, status: { not: "revoked" } };
  const [sent, inProgress, submitted, expired, awaitingLink] = await Promise.all([
    prisma.leadRequirementRequest.count({ where: { ...live, status: "sent", expiresAt: { gte: now } } }),
    prisma.leadRequirementRequest.count({ where: { ...live, status: "in_progress", expiresAt: { gte: now } } }),
    prisma.leadRequirementRequest.count({ where: { ...live, status: "submitted" } }),
    prisma.leadRequirementRequest.count({ where: { ...live, status: { in: ["sent", "in_progress"] }, expiresAt: { lt: now } } }),
    prisma.lead.count({
      where: {
        AND: [
          where,
          { status: { notIn: [...TERMINAL] } },
          { requirementTypes: { not: "[]" } },
          { requirementRequests: { none: { status: { not: "revoked" } } } },
        ],
      },
    }),
  ]);
  return { awaitingLink, sent, inProgress, submitted, expired };
}

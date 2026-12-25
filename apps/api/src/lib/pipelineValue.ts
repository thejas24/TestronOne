import type { Prisma } from "@prisma/client";
import {
  LEAD_STATUS_LABELS,
  LEAD_STATUSES,
  PIPELINE_STAGE_WEIGHTS,
  isLeadStatus,
  fromMinor,
  type PipelineValueReport,
  type PublicUser,
} from "@testron/shared";
import { visibleLeadWhere } from "./leadAccess.js";
import { prisma } from "./prisma.js";
import { yearMonthKey } from "./zonedDate.js";

const TERMINAL = ["won", "lost"] as const;

function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

/**
 * SPEC-0005-ADD-002 Phase 6: reads the new quotation tables. A lead's value is its live quotation's
 * issued total before tax (drafts carry no stored totals, so they count as 0 until issued); "released
 * by month" is each issued revision's total before tax in the month it was approved. SPEC-0005-ADD-004:
 * values are in the entity's base currency, from each revision's frozen base-currency amount (a
 * revision issued before CHG-000071 was always in the base currency).
 */
export async function pipelineValueReport(
  user: PublicUser,
  activeEntityId: number,
  ownerId: number | null,
  timezone: string,
  releasedRange?: Prisma.DateTimeFilter,
): Promise<PipelineValueReport> {
  const where = visibleLeadWhere(user, activeEntityId, ownerId);
  const [openLeads, releasedQuotations] = await Promise.all([
    prisma.lead.findMany({
      where: { ...where, status: { notIn: [...TERMINAL] } },
      select: {
        status: true,
        ownerId: true,
        owner: { select: { id: true, name: true } },
        quotes: {
          where: { status: "open" },
          select: { revisions: { where: { status: "issued" }, select: { beforeTaxMinor: true, beforeTaxBaseMinor: true, validUntil: true }, take: 1 } },
          take: 1,
        },
      },
    }),
    prisma.quoteRevision.findMany({
      where: {
        status: { in: ["issued", "superseded"] },
        approvedAt: { not: null, ...(releasedRange ?? {}) },
        quote: { lead: where },
      },
      select: { beforeTaxMinor: true, beforeTaxBaseMinor: true, approvedAt: true },
    }),
  ]);

  const byStatusMap = new Map<
    string,
    { leadCount: number; totalValue: number; weightedValue: number }
  >();
  const byOwnerMap = new Map<
    number,
    { ownerName: string; totalValue: number; weightedValue: number }
  >();
  const now = new Date();
  let openPipelineValue = 0;
  let weightedForecast = 0;

  for (const lead of openLeads) {
    const issued = lead.quotes[0]?.revisions[0];
    // CHG-000072: an offer past its validity date no longer counts as pipeline value.
    const live = issued && !(issued.validUntil && issued.validUntil < now);
    const amount = live ? (issued.beforeTaxBaseMinor ?? issued.beforeTaxMinor) : null;
    const grandTotal = amount != null ? fromMinor(Number(amount)) : 0;
    if (!isLeadStatus(lead.status)) {
      continue;
    }
    const weight = PIPELINE_STAGE_WEIGHTS[lead.status];
    openPipelineValue += grandTotal;
    weightedForecast += grandTotal * weight;

    const statusRow = byStatusMap.get(lead.status) ?? {
      leadCount: 0,
      totalValue: 0,
      weightedValue: 0,
    };
    statusRow.leadCount += 1;
    statusRow.totalValue += grandTotal;
    statusRow.weightedValue += grandTotal * weight;
    byStatusMap.set(lead.status, statusRow);

    const ownerRow = byOwnerMap.get(lead.ownerId) ?? {
      ownerName: lead.owner.name,
      totalValue: 0,
      weightedValue: 0,
    };
    ownerRow.totalValue += grandTotal;
    ownerRow.weightedValue += grandTotal * weight;
    byOwnerMap.set(lead.ownerId, ownerRow);
  }

  const byMonthMap = new Map<string, number>();
  for (const revision of releasedQuotations) {
    if (!revision.approvedAt) {
      continue;
    }
    const period = yearMonthKey(revision.approvedAt, timezone);
    byMonthMap.set(period, (byMonthMap.get(period) ?? 0) + ((revision.beforeTaxBaseMinor ?? revision.beforeTaxMinor) != null ? fromMinor(Number(revision.beforeTaxBaseMinor ?? revision.beforeTaxMinor)) : 0));
  }

  return {
    openPipelineValue: roundMoney(openPipelineValue),
    weightedForecast: roundMoney(weightedForecast),
    byStatus: LEAD_STATUSES.filter((status) => !TERMINAL.includes(status as (typeof TERMINAL)[number])).map(
      (status) => {
        const row = byStatusMap.get(status) ?? { leadCount: 0, totalValue: 0, weightedValue: 0 };
        return {
          status,
          label: LEAD_STATUS_LABELS[status],
          leadCount: row.leadCount,
          totalValue: roundMoney(row.totalValue),
          weightedValue: roundMoney(row.weightedValue),
        };
      },
    ),
    byOwner: [...byOwnerMap.entries()]
      .map(([ownerId, row]) => ({
        ownerId,
        ownerName: row.ownerName,
        totalValue: roundMoney(row.totalValue),
        weightedValue: roundMoney(row.weightedValue),
      }))
      .sort((a, b) => b.totalValue - a.totalValue),
    byMonth: [...byMonthMap.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([period, totalValue]) => ({ period, totalValue: roundMoney(totalValue) })),
  };
}

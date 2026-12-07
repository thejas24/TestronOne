import type { Prisma } from "@prisma/client";
import {
  LEAD_STATUS_LABELS,
  LEAD_STATUSES,
  PIPELINE_STAGE_WEIGHTS,
  isLeadStatus,
  resolveMoney,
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
        quotations: { select: { grandTotal: true, grandTotalMinor: true }, take: 1 },
      },
    }),
    prisma.quotation.findMany({
      where: {
        releasedAt: { not: null, ...(releasedRange ?? {}) },
        lead: where,
      },
      select: { grandTotal: true, grandTotalMinor: true, releasedAt: true },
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
  let openPipelineValue = 0;
  let weightedForecast = 0;

  for (const lead of openLeads) {
    const quote = lead.quotations[0];
    const grandTotal = quote ? resolveMoney(quote.grandTotal, quote.grandTotalMinor) : 0;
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
  for (const quotation of releasedQuotations) {
    if (!quotation.releasedAt) {
      continue;
    }
    const period = yearMonthKey(quotation.releasedAt, timezone);
    byMonthMap.set(
      period,
      (byMonthMap.get(period) ?? 0) + resolveMoney(quotation.grandTotal, quotation.grandTotalMinor),
    );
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

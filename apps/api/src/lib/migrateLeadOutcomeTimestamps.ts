import { existsSync, writeFileSync } from "node:fs";
import { LEAD_STATUS_LABELS } from "@testron/shared";
import { prisma } from "./prisma.js";
import { sqliteSidecarPath } from "./sqliteSidecar.js";

const wonSuffix = `to ${LEAD_STATUS_LABELS.won}`;
const lostSuffix = `to ${LEAD_STATUS_LABELS.lost}`;

function matchesOutcome(summary: string, suffix: string) {
  return summary.includes(`${suffix}.`) || summary.endsWith(suffix);
}

/** One-time: backfill wonAt/lostAt from status_change activity history. */
export async function migrateLeadOutcomeTimestamps() {
  const flagPath = sqliteSidecarPath(".lead-outcome-timestamps-backfill");
  if (existsSync(flagPath)) {
    return;
  }

  const activities = await prisma.activity.findMany({
    where: { type: "status_change" },
    select: { leadId: true, summary: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });

  const wonAtByLead = new Map<number, Date>();
  const lostAtByLead = new Map<number, Date>();
  for (const activity of activities) {
    if (matchesOutcome(activity.summary, wonSuffix)) {
      wonAtByLead.set(activity.leadId, activity.createdAt);
    }
    if (matchesOutcome(activity.summary, lostSuffix)) {
      lostAtByLead.set(activity.leadId, activity.createdAt);
    }
  }

  const leads = await prisma.lead.findMany({
    select: { id: true, status: true, wonAt: true, lostAt: true },
  });

  for (const lead of leads) {
    const wonAt = lead.status === "won" ? (wonAtByLead.get(lead.id) ?? lead.wonAt) : null;
    const lostAt = lead.status === "lost" ? (lostAtByLead.get(lead.id) ?? lead.lostAt) : null;
    if (wonAt?.getTime() === lead.wonAt?.getTime() && lostAt?.getTime() === lead.lostAt?.getTime()) {
      continue;
    }
    await prisma.lead.update({
      where: { id: lead.id },
      data: { wonAt, lostAt },
    });
  }

  writeFileSync(flagPath, "done\n");
}

import type { Lead, Prisma } from "@prisma/client";
import { prisma } from "./prisma.js";
import { recordActivity } from "./leadStatus.js";
import { isDueOrOverdueAt, processTimezone } from "./reminderBuckets.js";

type FollowUpClient = typeof prisma | Prisma.TransactionClient;

export type FollowUpChange = {
  from: string | null;
  to: string | null;
};

function startOfMinuteIso(value: Date | null) {
  if (!value) {
    return null;
  }
  const copy = new Date(value);
  copy.setSeconds(0, 0);
  return copy.toISOString();
}

function formatInstant(value: Date, timeZone: string | null) {
  try {
    return value.toLocaleString(undefined, {
      timeZone: timeZone || "UTC",
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return value.toISOString();
  }
}

function followUpChangeSummary(
  fromAt: Date | null,
  fromTz: string | null,
  toAt: Date | null,
  toTz: string | null,
) {
  if (toAt === null) {
    if (fromAt === null) {
      return "Follow-up cleared";
    }
    return `Follow-up cleared (was ${formatInstant(fromAt, fromTz)})`;
  }
  if (fromAt === null) {
    return `Follow-up scheduled for ${formatInstant(toAt, toTz)}`;
  }
  return `Follow-up rescheduled from ${formatInstant(fromAt, fromTz)} to ${formatInstant(toAt, toTz)}`;
}

function diffFollowUp(
  currentAt: Date | null,
  currentTz: string | null,
  nextAt: Date | null,
  nextTz: string | null,
) {
  const changes: Record<string, FollowUpChange> = {};
  const fromIso = startOfMinuteIso(currentAt);
  const toIso = startOfMinuteIso(nextAt);
  if (fromIso !== toIso) {
    changes.next_follow_up_at = { from: fromIso, to: toIso };
  }
  if ((currentTz ?? null) !== (nextTz ?? null)) {
    changes.follow_up_timezone = { from: currentTz, to: nextTz };
  }
  return changes;
}

export function isDueOrOverdue(lead: Pick<Lead, "status" | "nextFollowUpAt">) {
  if (!lead.nextFollowUpAt) {
    return false;
  }
  if (lead.status === "won" || lead.status === "lost") {
    return false;
  }
  return isDueOrOverdueAt(lead.nextFollowUpAt, new Date(), processTimezone());
}

async function setFollowUp(
  lead: Lead,
  nextAt: Date | null,
  nextTz: string | null,
  client: FollowUpClient,
) {
  return client.lead.update({
    where: { id: lead.id },
    data: {
      nextFollowUpAt: nextAt,
      followUpTimezone: nextAt ? nextTz : null,
    },
  });
}

export async function rescheduleFollowUp(
  options: {
    lead: Lead;
    nextAt: Date | null;
    nextTz: string | null;
    actorId: number;
  },
  client: FollowUpClient = prisma,
) {
  const changes = diffFollowUp(
    options.lead.nextFollowUpAt,
    options.lead.followUpTimezone,
    options.nextAt,
    options.nextAt ? options.nextTz : null,
  );
  if (Object.keys(changes).length === 0) {
    return null;
  }

  const updated = await setFollowUp(options.lead, options.nextAt, options.nextAt ? options.nextTz : null, client);
  await client.editAuditLog.create({
    data: {
      leadId: options.lead.id,
      editedBy: options.actorId,
      editKind: "follow_up",
      changes,
    },
  });
  await recordActivity(
    {
      leadId: options.lead.id,
      type: "follow_up_change",
      summary: followUpChangeSummary(
        options.lead.nextFollowUpAt,
        options.lead.followUpTimezone,
        options.nextAt,
        options.nextAt ? options.nextTz : null,
      ),
      actorId: options.actorId,
    },
    client,
  );
  return updated;
}

import type { Lead, Prisma } from "@prisma/client";
import {
  LEAD_STATUS_LABELS,
  LOST_REASON_LABELS,
  isLeadStatus,
  isLostReason,
  type LostReason,
  type PublicUser,
} from "@testron/shared";
import { prisma } from "./prisma.js";
import { ensureDraftQuotation } from "./quotationDraft.js";

export type LostReasonInput = {
  /** A lostReason master-list code (SPEC-0019-ADD-001 R3); quotation rejection still passes one of the fixed five. */
  reason: LostReason | string;
  notes?: string | null;
  /** Label for the activity line; defaults to the fixed label for the five built-in codes. */
  label?: string;
};

export async function recordActivity(
  options: {
    leadId: number;
    type: string;
    summary: string;
    actorId: number;
  },
  client: typeof prisma | Prisma.TransactionClient = prisma,
) {
  return client.activity.create({
    data: {
      leadId: options.leadId,
      type: options.type,
      summary: options.summary,
      createdBy: options.actorId,
    },
  });
}

export async function transitionStatus(
  lead: Lead,
  nextStatus: string,
  actor: PublicUser,
  reason?: string | null,
  lost?: LostReasonInput | null,
  client: typeof prisma | Prisma.TransactionClient = prisma,
) {
  if (lead.status === nextStatus) {
    return lead;
  }
  if (!isLeadStatus(lead.status) || !isLeadStatus(nextStatus)) {
    throw new Error("Invalid status");
  }

  const updated = await client.lead.update({
    where: { id: lead.id },
    data: {
      status: nextStatus,
      ...(nextStatus === "won"
        ? { wonAt: new Date(), lostAt: null }
        : nextStatus === "lost"
          ? { lostAt: new Date(), wonAt: null }
          : lead.status === "won"
            ? { wonAt: null }
            : lead.status === "lost"
              ? { lostAt: null }
              : {}),
      ...(nextStatus === "lost" && lost
        ? {
            lostReason: lost.reason,
            lostReasonNotes: lost.notes?.trim() || null,
          }
        : nextStatus !== "lost"
          ? { lostReason: null, lostReasonNotes: null }
          : {}),
    },
  });

  if (nextStatus === "quotation") {
    await ensureDraftQuotation(updated, actor.id, undefined, client);
  }

  const noteParts: string[] = [];
  if (reason?.trim()) {
    noteParts.push(`Reason: ${reason.trim()}`);
  }
  if (nextStatus === "lost" && lost && (lost.label || isLostReason(lost.reason))) {
    const lostLabel = lost.label ?? LOST_REASON_LABELS[lost.reason as LostReason];
    noteParts.push(`Lost reason: ${lostLabel}`);
    if (lost.notes?.trim()) {
      noteParts.push(`Notes: ${lost.notes.trim()}`);
    }
  }
  const note = noteParts.length > 0 ? `. ${noteParts.join(". ")}` : "";
  await recordActivity(
    {
      leadId: lead.id,
      type: "status_change",
      summary: `Status changed from ${LEAD_STATUS_LABELS[lead.status]} to ${LEAD_STATUS_LABELS[nextStatus]}${note}`,
      actorId: actor.id,
    },
    client,
  );

  return updated;
}

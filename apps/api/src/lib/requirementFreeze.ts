import type { Prisma } from "@prisma/client";
import { REQUIREMENT_FORMS, REQUIREMENT_FROZEN_MESSAGE, isRequirementFrozen } from "@testron/shared";
import { recordActivity } from "./leadStatus.js";
import { MutationAuthorizationError } from "./mutationAuthorization.js";
import { answersOf, parseRequirementTypes } from "./requirementRequests.js";

/**
 * SPEC-0005-ADD-002 / SPEC-0004-ADD-016: the requirement freeze.
 * Every requirement write path calls `assertRequirementEditable` inside its own transaction, on the
 * lead it has just re-read there, so a move to Quotation that lands first always wins.
 */
export function assertRequirementEditable(lead: { status: string }, field = "requirement") {
  if (isRequirementFrozen(lead.status)) {
    throw new MutationAuthorizationError(REQUIREMENT_FROZEN_MESSAGE, 409, field);
  }
}

/**
 * Saves the next RequirementVersion with whatever the lead holds now (it may be empty: nothing is
 * required before quoting) and closes any customer form link that is still open. Runs inside the
 * status-change (or Re-Quote) transaction.
 */
export async function freezeRequirement(
  tx: Prisma.TransactionClient,
  lead: { id: number; entityId: number; requirementTypes: string },
  actorId: number,
  reason: "quotation_stage" | "requote",
) {
  const types = parseRequirementTypes(lead.requirementTypes);
  const latest = await tx.leadRequirementRequest.findFirst({
    where: { leadId: lead.id, entityId: lead.entityId },
    orderBy: { createdAt: "desc" },
  });
  const answers = answersOf(latest ?? undefined);
  const formRevisions = Object.fromEntries(types.map((t) => [REQUIREMENT_FORMS[t].code, REQUIREMENT_FORMS[t].revision]));
  const last = await tx.requirementVersion.findFirst({ where: { leadId: lead.id }, orderBy: { version: "desc" } });
  const version = await tx.requirementVersion.create({
    data: {
      entityId: lead.entityId,
      leadId: lead.id,
      version: (last?.version ?? 0) + 1,
      requirementTypes: JSON.stringify(types),
      answers: answers as object,
      formRevisions,
      reason,
      createdById: actorId,
    },
  });
  const closed = await tx.leadRequirementRequest.updateMany({
    where: { leadId: lead.id, entityId: lead.entityId, status: { in: ["sent", "in_progress"] } },
    data: { status: "revoked" },
  });
  if (closed.count > 0) {
    await recordActivity(
      { leadId: lead.id, type: "note", summary: "Customer requirements form link closed: the requirement is frozen for the quotation.", actorId },
      tx,
    );
  }
  return version;
}

/** The lead's quote that is not cancelled, with its open (draft or awaiting) revision if any. */
export async function openQuoteOf(tx: Prisma.TransactionClient, leadId: number) {
  const quote = await tx.quote.findFirst({ where: { leadId, status: { not: "cancelled" } } });
  if (!quote) return { quote: null, openRevision: null };
  const openRevision = await tx.quoteRevision.findFirst({
    where: { quoteId: quote.id, status: { in: ["draft", "awaiting_approval"] } },
  });
  return { quote, openRevision };
}

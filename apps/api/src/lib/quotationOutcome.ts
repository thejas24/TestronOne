import {
  isLostReason,
  isQuotationOutcomeAction,
  isQuotationRevisionReason,
  LOST_REASONS,
  QUOTATION_OUTCOME_ACTION_LABELS,
  QUOTATION_REVISION_REASONS,
  quotationExpiryBucket,
  type LostReason,
  type PublicUser,
  type QuotationOutcomeAction,
  type QuotationRevisionReason,
} from "@testron/shared";
import { z } from "zod";
import { canAccessLead } from "./leadAccess.js";
import { createQuotationRevision, QuotationRevisionError } from "./createQuotationRevision.js";
import { transitionStatus } from "./leadStatus.js";
import { prisma } from "./prisma.js";
import {
  authorizeMutation,
  authorizeQuotationTarget,
  MutationAuthorizationError,
} from "./mutationAuthorization.js";
import { quotationDetailInclude, toQuotationDetail } from "./quotation.js";
import { attachWizardFields } from "./quotationWizard.js";

export class QuotationOutcomeError extends Error {
  field?: string;
  status: number;

  constructor(message: string, options?: { field?: string; status?: number }) {
    super(message);
    this.name = "QuotationOutcomeError";
    this.field = options?.field;
    this.status = options?.status ?? 400;
  }
}

export const recordQuotationOutcomeSchema = z
  .object({
    status: z.enum(["accepted", "rejected", "requote", "follow_up"]),
    outcomeReason: z.enum(LOST_REASONS as unknown as [string, ...string[]]).optional(),
    outcomeReasonNotes: z.string().trim().max(2000).optional(),
    revisionReason: z.enum(QUOTATION_REVISION_REASONS).optional(),
    nextFollowUpAt: z.string().datetime().optional(),
    followUpTimezone: z.string().trim().min(1).max(80).optional(),
    moveLead: z.boolean().optional(),
  })
  .strict();

function outcomeSummary(status: "accepted" | "rejected", reason: LostReason | null): string {
  const label = QUOTATION_OUTCOME_ACTION_LABELS[status];
  if (status === "rejected" && reason) {
    return `Quotation marked ${label} (${reason}).`;
  }
  return `Quotation marked ${label}.`;
}

function parseFollowUpAt(value: string | undefined): Date {
  if (!value) {
    throw new QuotationOutcomeError("Set the next follow-up date.", { field: "nextFollowUpAt" });
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new QuotationOutcomeError("Set the next follow-up date.", { field: "nextFollowUpAt" });
  }
  return date;
}

async function wizardForLead(leadId: number, actor: PublicUser, issuingEntityCode: string) {
  const refreshed = await prisma.quotation.findFirstOrThrow({
    where: { leadId },
    include: quotationDetailInclude(),
  });
  return attachWizardFields(await toQuotationDetail(refreshed), actor, issuingEntityCode);
}

export async function recordQuotationOutcome(options: {
  leadId: number;
  body: unknown;
  actor: PublicUser;
  activeEntityId: number;
}) {
  const rawBody = options.body ?? {};
  if (
    rawBody &&
    typeof rawBody === "object" &&
    "status" in rawBody &&
    (rawBody as { status?: unknown }).status === "expired"
  ) {
    throw new QuotationOutcomeError(
      "Expired is not an outcome. Follow up with the customer, or choose Accepted, Rejected, or Requote.",
      { field: "status" },
    );
  }

  const parsed = recordQuotationOutcomeSchema.safeParse(rawBody);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new QuotationOutcomeError(issue?.message ?? "Invalid input", {
      field: issue?.path.join(".") || "quotation",
    });
  }

  const quotation = await prisma.quotation.findFirst({
    where: { leadId: options.leadId },
    include: quotationDetailInclude(),
  });
  if (!quotation) {
    throw new QuotationOutcomeError("Quotation not found", { status: 404 });
  }

  const lead = quotation.lead;
  if (lead.entityId !== options.activeEntityId) {
    throw new QuotationOutcomeError("Quotation not found", { status: 404 });
  }
  if (!canAccessLead(options.actor, lead, options.activeEntityId)) {
    throw new QuotationOutcomeError("Forbidden", { status: 403 });
  }

  if (quotation.status !== "released") {
    throw new QuotationOutcomeError("Only released quotations can be marked with an outcome.", {
      field: "status",
    });
  }

  const { status, outcomeReason, outcomeReasonNotes, revisionReason, nextFollowUpAt, followUpTimezone } =
    parsed.data;
  if (!isQuotationOutcomeAction(status)) {
    throw new QuotationOutcomeError("Invalid outcome", { field: "status" });
  }

  if (status === "requote") {
    const reason: QuotationRevisionReason = isQuotationRevisionReason(revisionReason ?? "")
      ? (revisionReason as QuotationRevisionReason)
      : "Re-Quote";
    const fullLead = await prisma.lead.findUniqueOrThrow({ where: { id: lead.id } });
    try {
      await createQuotationRevision(fullLead, options.actor, reason, options.activeEntityId);
    } catch (cause) {
      if (cause instanceof QuotationRevisionError) {
        throw new QuotationOutcomeError(cause.message, { field: cause.field, status: cause.status });
      }
      throw cause;
    }
    return wizardForLead(options.leadId, options.actor, quotation.issuingEntityCode);
  }

  if (status === "follow_up") {
    const when = parseFollowUpAt(nextFollowUpAt);
    const expired =
      quotationExpiryBucket({
        validityDays: quotation.validityDays,
        sentAt: quotation.sentAt,
        releasedAt: quotation.releasedAt,
      }) === "expired";
    await prisma
      .$transaction(async (tx) => {
        const authorized = await authorizeMutation(tx, {
          actorId: options.actor.id,
          explicitEntityId: options.activeEntityId,
          requiredModule: "quotations",
        });
        await authorizeQuotationTarget(tx, lead.id, authorized.actor, authorized.entityId);
        await tx.lead.update({
          where: { id: lead.id },
          data: {
            nextFollowUpAt: when,
            followUpTimezone: followUpTimezone?.trim() || "UTC",
          },
        });
        await tx.activity.create({
          data: {
            leadId: lead.id,
            type: "follow_up_change",
            summary: expired
              ? "Follow-up scheduled after quotation validity ended."
              : "Follow-up scheduled to chase the quotation.",
            createdBy: options.actor.id,
          },
        });
      })
      .catch((cause) => {
        if (cause instanceof MutationAuthorizationError) {
          throw new QuotationOutcomeError(cause.message, { field: cause.field, status: cause.status });
        }
        throw cause;
      });
    return wizardForLead(options.leadId, options.actor, quotation.issuingEntityCode);
  }

  if (lead.status !== "quotation_released") {
    throw new QuotationOutcomeError("Accepted and rejected can only close a released quotation lead.", {
      field: "status",
    });
  }

  if (status === "rejected" && !isLostReason(outcomeReason ?? "")) {
    throw new QuotationOutcomeError("Select a reason for rejecting this quotation.", {
      field: "outcomeReason",
    });
  }

  const now = new Date();
  const reasonCode: LostReason | null =
    status === "rejected" && outcomeReason && isLostReason(outcomeReason) ? outcomeReason : null;
  const notes =
    status === "rejected" && outcomeReasonNotes && outcomeReasonNotes.length > 0
      ? outcomeReasonNotes
      : null;
  const action: Extract<QuotationOutcomeAction, "accepted" | "rejected"> = status;

  await prisma
    .$transaction(async (tx) => {
      const authorized = await authorizeMutation(tx, {
          actorId: options.actor.id,
          explicitEntityId: options.activeEntityId,
          requiredModule: "quotations",
        });
      await authorizeQuotationTarget(tx, lead.id, authorized.actor, authorized.entityId);
      await tx.quotation.update({
        where: { id: quotation.id },
        data: {
          status: action,
          outcomeAt: now,
          outcomeReason: reasonCode,
        },
      });

      await tx.activity.create({
        data: {
          leadId: lead.id,
          type: "note",
          summary: outcomeSummary(action, reasonCode),
          createdBy: options.actor.id,
        },
      });
    })
    .catch((cause) => {
      if (cause instanceof MutationAuthorizationError) {
        throw new QuotationOutcomeError(cause.message, { field: cause.field, status: cause.status });
      }
      throw cause;
    });

  const current = await prisma.lead.findUniqueOrThrow({ where: { id: lead.id } });
  if (action === "accepted") {
    await transitionStatus(current, "won", options.actor);
  } else if (reasonCode) {
    await transitionStatus(current, "lost", options.actor, null, { reason: reasonCode, notes });
  }

  return wizardForLead(options.leadId, options.actor, quotation.issuingEntityCode);
}

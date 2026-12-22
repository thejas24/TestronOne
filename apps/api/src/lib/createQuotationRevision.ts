import type { Lead, Prisma } from "@prisma/client";
import {
  isQuotationRevisionReason,
  type PublicUser,
  type QuotationRevisionReason,
} from "@testron/shared";
import { buildQuotationNumber } from "./leadNumber.js";
import { transitionStatus } from "./leadStatus.js";
import { prisma } from "./prisma.js";
import {
  authorizeMutation,
  authorizeQuotationTarget,
  findSoleQuotationForLead,
  MutationAuthorizationError,
} from "./mutationAuthorization.js";
import {
  freezeQuotationRevisionSnapshot,
  quotationRevisionSnapshotExists,
  QuotationSnapshotError,
} from "./quotationRevisionSnapshot.js";

export class QuotationRevisionError extends Error {
  field?: string;
  status: number;

  constructor(message: string, options?: { field?: string; status?: number }) {
    super(message);
    this.name = "QuotationRevisionError";
    this.field = options?.field;
    this.status = options?.status ?? 400;
  }
}

function bumpReleasedQuote(
  tx: Prisma.TransactionClient,
  existing: { id: number; revision: number },
  leadNumber: string,
) {
  const revision = existing.revision + 1;
  return tx.quotation.update({
    where: { id: existing.id },
    data: {
      status: "draft",
      revision,
      quotationNumber: buildQuotationNumber(leadNumber, revision),
      releasedAt: null,
      sentAt: null,
      outcomeAt: null,
      outcomeReason: null,
      wizardStep: 0,
    },
  });
}

/**
 * Move the lead back to Quotation when needed, then bump a released quote into a new draft.
 * `lead` and the initial status/snapshot checks below are feedback-only (the caller's own
 * pre-transaction read, kept for a clean early error) — the authoritative re-check runs fresh,
 * inside the same transaction as the write, via authorizeMutation/authorizeQuotationTarget,
 * requiring `activeEntityId` so a stale `lead`/quotation read cannot be the thing that commits.
 */
export async function createQuotationRevision(
  lead: Lead,
  actor: PublicUser,
  reason: string,
  activeEntityId: number,
) {
  if (!isQuotationRevisionReason(reason)) {
    throw new QuotationRevisionError("Select Negotiation or Re-Quote.", { field: "reason" });
  }
  if (!lead.leadNumber) {
    throw new QuotationRevisionError("Lead has no lead number", { field: "lead" });
  }
  if (lead.status === "won" || lead.status === "lost") {
    throw new QuotationRevisionError("This lead is closed. A revision cannot reopen it.", {
      field: "status",
    });
  }
  if (lead.status !== "quotation_released" && lead.status !== "quotation") {
    throw new QuotationRevisionError("Only a quotation in this pipeline can be revised.", {
      field: "status",
    });
  }

  let existing;
  try {
    existing = await findSoleQuotationForLead(prisma, lead.id);
  } catch (cause) {
    if (cause instanceof MutationAuthorizationError) {
      throw new QuotationRevisionError(cause.message, { status: cause.status });
    }
    throw cause;
  }
  if (!existing) {
    throw new QuotationRevisionError("Quotation not found", { status: 404 });
  }
  if (
    existing.status !== "released" &&
    existing.status !== "accepted" &&
    existing.status !== "rejected" &&
    existing.status !== "expired"
  ) {
    throw new QuotationRevisionError("Only a released quotation can be revised", { field: "status" });
  }

  if (!(await quotationRevisionSnapshotExists(existing.id, existing.revision))) {
    try {
      await freezeQuotationRevisionSnapshot(existing.id);
    } catch (cause) {
      const message =
        cause instanceof QuotationSnapshotError ? cause.message : "Could not save revision snapshot.";
      throw new QuotationRevisionError(message, { field: "quotation", status: 500 });
    }
  }

  const revisionReason: QuotationRevisionReason = reason;

  return prisma
    .$transaction(async (tx) => {
      const authorized = await authorizeMutation(tx, { actorId: actor.id, explicitEntityId: activeEntityId, requiredModule: "quotations" });
      const { lead: freshLead, quotation: freshQuotation } = await authorizeQuotationTarget(
        tx,
        lead.id,
        authorized.actor,
        authorized.entityId,
      );
      if (freshQuotation.id !== existing.id || freshQuotation.revision !== existing.revision) {
        throw new MutationAuthorizationError(
          "This quotation changed while the revision was being prepared. Refresh and try again.",
          409,
          "quotation",
        );
      }
      if (freshLead.status === "quotation_released") {
        await transitionStatus(freshLead, "quotation", authorized.actor, revisionReason, undefined, tx);
      }
      return bumpReleasedQuote(tx, freshQuotation, freshLead.leadNumber!);
    })
    .catch((cause) => {
      if (cause instanceof MutationAuthorizationError) {
        throw new QuotationRevisionError(cause.message, { field: cause.field, status: cause.status });
      }
      throw cause;
    });
}

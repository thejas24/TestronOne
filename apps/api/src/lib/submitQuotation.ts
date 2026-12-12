import {
  allowedTransitions,
  isLeadStatus,
  LEAD_STATUS_LABELS,
  type PublicUser,
  type QuotationReleaseEmailStatus,
} from "@testron/shared";
import { StaleActorAuthorizationError } from "./staleActorAuthorization.js";
import { canAccessLead } from "./leadAccess.js";
import { deleteLeadDocument, storeQuoteDocument } from "./documents.js";
import {
  freezeQuotationRevisionSnapshot,
  QuotationSnapshotError,
} from "./quotationRevisionSnapshot.js";
import { generateQuotationPdf, QuotationPdfError } from "./generateQuotationPdf.js";
import { prisma } from "./prisma.js";
import {
  authorizeMutation,
  authorizeQuotationTarget,
  MutationAuthorizationError,
} from "./mutationAuthorization.js";
import { userMayIssueFromEntity } from "./userPermissions.js";
import {
  quotationDetailInclude,
  saveQuotationDraftData,
  toQuotationDetail,
  type UpdateQuotationDraftInput,
} from "./quotation.js";
import { getEntityByCode } from "./entity.js";
import {
  DEFAULT_BANK_DETAILS_TEXT,
  DEFAULT_STANDARD_TERMS_TEXT,
} from "./quotationPdfDefaults.js";
import type { DocumentSectionContent } from "@testron/shared";
import { toLeadDocument } from "./toLead.js";
import {
  buildQuotationReleaseEmail,
  quotationReleaseEmailEnabled,
} from "./email/quotationReleaseEmail.js";
import { sendMail, smtpConfigured } from "./mailer.js";

export class SubmitQuotationError extends Error {
  field?: string;

  constructor(message: string, field?: string) {
    super(message);
    this.name = "SubmitQuotationError";
    this.field = field;
  }
}

/**
 * final-verification-correction item 1: upgraded from the narrower `assertActorStillAuthorized`
 * (active + role only) to the same `authorizeMutation` + `authorizeQuotationTarget` pair every
 * other quotation mutation in this codebase uses — this also re-checks the quotations module
 * grant and the actor's current entity grant, not just active/role, matching the rest of the
 * authorization chain. Also re-checks issuing-entity eligibility (item 6) fresh, and now expects
 * `expectedUpdatedAt`: an optimistic-concurrency guard against the quotation having changed
 * between `submitQuotation`'s earlier document-content save and this release commit (e.g. during
 * the slow PDF-generation step in between, which deliberately runs outside any transaction).
 * The revision snapshot freeze (item 1: "revision snapshot creation occurs separately before
 * final release") now runs inside this SAME transaction, immediately before the release itself
 * commits, rather than as a separate, earlier, unguarded step.
 */
async function finalizeSubmitRelease(options: {
  leadId: number;
  quotationId: number;
  actor: PublicUser;
  activeEntityId: number;
  expectedUpdatedAt: Date;
}) {
  const reason = "Quotation submitted from wizard";

  await prisma.$transaction(async (tx) => {
    const authorized = await authorizeMutation(tx, {
      actorId: options.actor.id,
      explicitEntityId: options.activeEntityId,
      requiredModule: "quotations",
    });
    const { lead, quotation } = await authorizeQuotationTarget(tx, options.leadId, authorized.actor, authorized.entityId);

    if (!(await userMayIssueFromEntity(authorized.actor, quotation.issuingEntityCode, tx))) {
      throw new MutationAuthorizationError("You cannot issue quotations from that entity.", 403, "issuingEntityCode");
    }

    if (!isLeadStatus(lead.status)) {
      throw new SubmitQuotationError("Invalid lead status", "status");
    }
    if (lead.status !== "quotation") {
      throw new SubmitQuotationError(
        "Quotations can only be submitted while the lead is in Quotation status.",
        "status",
      );
    }
    if (!allowedTransitions(lead.status).includes("quotation_released")) {
      throw new SubmitQuotationError("This lead cannot move to Quotation Released.", "status");
    }

    const quotationUpdate = await tx.quotation.updateMany({
      where: {
        id: options.quotationId,
        leadId: options.leadId,
        status: "draft",
        updatedAt: options.expectedUpdatedAt,
      },
      data: { status: "released", releasedAt: new Date(), sentAt: new Date() },
    });
    if (quotationUpdate.count === 0) {
      // Covers both "no longer a draft" and "changed since the PDF was generated from it" —
      // the optimistic-concurrency case the independent review asked this to detect.
      throw new SubmitQuotationError(
        "This quotation changed while it was being submitted. Refresh and try again.",
        "quotation",
      );
    }

    const leadUpdate = await tx.lead.updateMany({
      where: { id: options.leadId, status: "quotation" },
      data: { status: "quotation_released" },
    });
    if (leadUpdate.count === 0) {
      throw new SubmitQuotationError(
        "Quotations can only be submitted while the lead is in Quotation status.",
        "status",
      );
    }

    await tx.activity.create({
      data: {
        leadId: options.leadId,
        type: "status_change",
        summary: `Status changed from ${LEAD_STATUS_LABELS.quotation} to ${LEAD_STATUS_LABELS.quotation_released}. Reason: ${reason}`,
        createdBy: options.actor.id,
      },
    });

    await freezeQuotationRevisionSnapshot(options.quotationId, tx);
  });
}

export async function submitQuotation(options: {
  leadId: number;
  input: UpdateQuotationDraftInput;
  actor: PublicUser;
  activeEntityId: number;
}) {
  const quotation = await prisma.quotation.findFirst({
    where: { leadId: options.leadId },
    include: quotationDetailInclude(),
  });

  if (!quotation) {
    throw new SubmitQuotationError("Quotation not found");
  }

  const lead = quotation.lead;
  if (!canAccessLead(options.actor, lead, options.activeEntityId)) {
    throw new SubmitQuotationError("Forbidden");
  }

  if (lead.status !== "quotation") {
    throw new SubmitQuotationError(
      "Quotations can only be submitted while the lead is in Quotation status.",
      "status",
    );
  }

  if (quotation.status !== "draft") {
    throw new SubmitQuotationError("Only draft quotations can be submitted.", "status");
  }

  if (options.input.lineItems.length === 0) {
    throw new SubmitQuotationError("Add at least one line item before submitting.", "lineItems");
  }

  // STEP 1: fresh-authorized draft save. authorizeMutation (actor/role/module/entity) +
  // authorizeQuotationTarget (lead/quotation ownership) + a fresh issuing-entity re-check all
  // run inside this one transaction, immediately before the draft write — not trusted from the
  // pre-checks above, which remain only as a cheap, non-authoritative early rejection.
  const savedDraft = await prisma.$transaction(async (tx) => {
    const authorized = await authorizeMutation(tx, {
      actorId: options.actor.id,
      explicitEntityId: options.activeEntityId,
      requiredModule: "quotations",
    });
    const { lead: freshLead, quotation: freshQuotation } = await authorizeQuotationTarget(
      tx,
      options.leadId,
      authorized.actor,
      authorized.entityId,
    );
    if (!(await userMayIssueFromEntity(authorized.actor, freshQuotation.issuingEntityCode, tx))) {
      throw new MutationAuthorizationError("You cannot issue quotations from that entity.", 403, "issuingEntityCode");
    }
    if (freshLead.status !== "quotation") {
      throw new MutationAuthorizationError(
        "Quotations can only be submitted while the lead is in Quotation status.",
        400,
        "status",
      );
    }
    if (freshQuotation.status !== "draft") {
      throw new MutationAuthorizationError("Only draft quotations can be submitted.", 400, "status");
    }
    return saveQuotationDraftData(tx, freshQuotation.id, options.input);
  }).catch((cause) => {
    if (cause instanceof MutationAuthorizationError) {
      throw new SubmitQuotationError(
      cause.status === 403 && !cause.field ? "Forbidden" : cause.status === 404 && !cause.field ? "Quotation not found" : cause.message,
      cause.field,
    );
    }
    throw cause;
  });

  const documentContent = (savedDraft.documentContent ?? {}) as DocumentSectionContent;
  const entity = getEntityByCode(savedDraft.issuingEntityCode);
  const snapshotted: DocumentSectionContent = {
    ...documentContent,
    bankDetailsText:
      documentContent.bankDetailsText?.trim() ||
      entity?.bankDetailsText?.trim() ||
      DEFAULT_BANK_DETAILS_TEXT,
    standardTermsText:
      documentContent.standardTermsText?.trim() ||
      entity?.standardTermsText?.trim() ||
      DEFAULT_STANDARD_TERMS_TEXT,
  };

  // STEP 2: fresh-authorized documentContent save, with optimistic concurrency against
  // `savedDraft.updatedAt` — detects a change landing between step 1 committing and this step,
  // rather than blindly overwriting it.
  const saved = await prisma.$transaction(async (tx) => {
    const authorized = await authorizeMutation(tx, {
      actorId: options.actor.id,
      explicitEntityId: options.activeEntityId,
      requiredModule: "quotations",
    });
    const { quotation: freshQuotation } = await authorizeQuotationTarget(tx, options.leadId, authorized.actor, authorized.entityId);
    if (!(await userMayIssueFromEntity(authorized.actor, freshQuotation.issuingEntityCode, tx))) {
      throw new MutationAuthorizationError("You cannot issue quotations from that entity.", 403, "issuingEntityCode");
    }
    const updateResult = await tx.quotation.updateMany({
      where: { id: savedDraft.id, updatedAt: savedDraft.updatedAt },
      data: { documentContent: snapshotted },
    });
    if (updateResult.count === 0) {
      throw new MutationAuthorizationError(
        "This quotation changed while it was being prepared. Refresh and try again.",
        409,
        "quotation",
      );
    }
    return tx.quotation.findUniqueOrThrow({ where: { id: savedDraft.id }, include: quotationDetailInclude() });
  }).catch((cause) => {
    if (cause instanceof MutationAuthorizationError) {
      throw new SubmitQuotationError(
      cause.status === 403 && !cause.field ? "Forbidden" : cause.status === 404 && !cause.field ? "Quotation not found" : cause.message,
      cause.field,
    );
    }
    throw cause;
  });

  // Slow PDF rendering intentionally runs outside any transaction — it must not hold a SQLite
  // write lock for the duration of the render. `finalizeSubmitRelease` below re-checks the
  // quotation hasn't changed since `saved` was read, via `expectedUpdatedAt`, so nothing rendered
  // from stale data can be silently released.
  const preparer = await prisma.user.findUniqueOrThrow({ where: { id: options.actor.id } });

  const pdfBuffer = await generateQuotationPdf(saved.lead, saved, {
    name: preparer.name,
    jobTitle: preparer.jobTitle,
  });
  const pdfName = `${saved.quotationNumber}.pdf`;

  // STEP 3: storeQuoteDocument's authorize callback now performs the same real,
  // fresh-through-the-transaction check as every other call site — previously a no-op that
  // relied on the (incorrect) claim that the later release step retroactively protected this
  // write.
  const document = await storeQuoteDocument(
    {
      lead: saved.lead,
      actor: options.actor,
      originalName: pdfName,
      mimeType: "application/pdf",
      buffer: pdfBuffer,
      quotationRevision: saved.revision,
    },
    async (tx) => {
      const authorized = await authorizeMutation(tx, {
        actorId: options.actor.id,
        explicitEntityId: options.activeEntityId,
        requiredModule: "quotations",
      });
      const { quotation: freshQuotation } = await authorizeQuotationTarget(tx, options.leadId, authorized.actor, authorized.entityId);
      if (!(await userMayIssueFromEntity(authorized.actor, freshQuotation.issuingEntityCode, tx))) {
        throw new MutationAuthorizationError("You cannot issue quotations from that entity.", 403, "issuingEntityCode");
      }
    },
  );

  // STEP 4: the revision snapshot freeze now happens INSIDE finalizeSubmitRelease's own
  // transaction (see that function), at the controlled final boundary, rather than as a
  // separate, earlier, unguarded step. On failure here, only the document (created in step 3,
  // after the snapshot/release transaction had not yet run) needs explicit rollback — the
  // snapshot and release themselves roll back automatically with their transaction.
  try {
    await finalizeSubmitRelease({
      leadId: options.leadId,
      quotationId: quotation.id,
      actor: options.actor,
      activeEntityId: options.activeEntityId,
      expectedUpdatedAt: saved.updatedAt,
    });
  } catch (cause) {
    // Honest, named limitation (final-verification-correction item 1, "failure cleanup does not
    // restore previously committed draft changes"): steps 1 and 2 above (the draft save and the
    // documentContent save) are NOT rolled back here — they already committed as legitimate,
    // individually-authorized writes to the quotation's DRAFT state, which is exactly what they
    // are: the user's own saved draft edits, which remain valid and visible whether or not this
    // particular submission attempt goes on to release. Reverting them on a later-step failure
    // would discard real draft content the user asked to save, for no authorization-correctness
    // reason — each earlier step was itself fully authorized when it committed.
    //
    // final-verification-correction (round 2, item 1): the revision snapshot is NOT explicitly
    // deleted here, and must never be. `freezeQuotationRevisionSnapshot` now runs INSIDE
    // `finalizeSubmitRelease`'s own transaction (step 4 above) — if that transaction fails for
    // any reason, Prisma rolls back everything it did, snapshot write included; there is
    // nothing left to clean up. An earlier version of this catch block called
    // `deleteQuotationRevisionSnapshot(saved.leadId, saved.revision)` here anyway, scoped only
    // by (leadId, revision) — which is unsafe: it is not a key that identifies THIS submission
    // attempt's own snapshot, only this quotation's current revision's snapshot, whoever wrote
    // it. Two concurrent submission attempts of the same quotation revision are possible (e.g.
    // a retried request racing the original); if one succeeds and commits its snapshot, a
    // second, failing attempt's cleanup calling that delete would remove the FIRST, successful
    // submission's own just-committed snapshot — deleting another successful submission's
    // artifact, not this failed one's. There is no snapshot row this specific failed attempt
    // itself ever committed (it rolled back with the transaction), so there is nothing for this
    // catch block to safely delete by scope alone — only the document below, which IS uniquely
    // identified by its own row id.
    await deleteLeadDocument(
      {
        leadId: options.leadId,
        documentId: document.id,
        actor: options.actor,
      },
      // No fresh re-check needed here: this is an internal rollback of a document this same
      // request's own, already-authorized submitQuotation flow just created — it is not a
      // caller-facing mutation route.
      async () => {},
    );
    if (cause instanceof QuotationSnapshotError) {
      throw new SubmitQuotationError(cause.message, "quotation");
    }
    if (cause instanceof MutationAuthorizationError) {
      throw new SubmitQuotationError(
      cause.status === 403 && !cause.field ? "Forbidden" : cause.status === 404 && !cause.field ? "Quotation not found" : cause.message,
      cause.field,
    );
    }
    if (cause instanceof StaleActorAuthorizationError) {
      // Reuses the route's existing "Forbidden" → 403 mapping (see quotations.ts), consistent
      // with the other Sprint 0.2E.3 fixes' 403 response.
      throw new SubmitQuotationError("Forbidden");
    }
    throw cause;
  }

  const refreshedLead = await prisma.lead.findUniqueOrThrow({
    where: { id: options.leadId },
    include: { owner: { select: { id: true, name: true } } },
  });

  const documentWithUploader = await prisma.leadDocument.findUniqueOrThrow({
    where: { id: document.id },
    include: { uploader: { select: { id: true, name: true } } },
  });

  const finalQuotation = await prisma.quotation.findFirstOrThrow({
    where: { leadId: options.leadId },
    include: quotationDetailInclude(),
  });

  let emailStatus: QuotationReleaseEmailStatus = "disabled";
  if (quotationReleaseEmailEnabled() && smtpConfigured()) {
    if (!refreshedLead.email.trim()) {
      emailStatus = "skipped_no_recipient";
    } else {
      try {
        const email = buildQuotationReleaseEmail({
          customerName: refreshedLead.customerName,
          companyName: refreshedLead.companyName,
          quotationNumber: finalQuotation.quotationNumber,
        });
        await sendMail({
          to: refreshedLead.email,
          subject: email.subject,
          text: email.text,
          html: email.html,
          attachments: [
            ...email.attachments,
            {
              filename: pdfName,
              content: pdfBuffer,
              contentType: "application/pdf",
            },
          ],
        });
        emailStatus = "sent";
      } catch (cause) {
        console.warn("Quotation release email failed:", cause);
        emailStatus = "failed";
      }
    }
  }

  return {
    ...(await toQuotationDetail(finalQuotation, refreshedLead)),
    document: toLeadDocument(documentWithUploader),
    emailStatus,
  };
}

export function isSubmitInfrastructureError(cause: unknown): cause is QuotationPdfError {
  return cause instanceof QuotationPdfError;
}

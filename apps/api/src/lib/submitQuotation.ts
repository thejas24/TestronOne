import {
  allowedTransitions,
  isLeadStatus,
  LEAD_STATUS_LABELS,
  ROLES,
  type PublicUser,
  type QuotationReleaseEmailStatus,
} from "@testron/shared";
import { assertActorStillAuthorized, StaleActorAuthorizationError } from "./staleActorAuthorization.js";
import { canAccessLead } from "./leadAccess.js";
import { deleteLeadDocument, storeQuoteDocument } from "./documents.js";
import {
  deleteQuotationRevisionSnapshot,
  freezeQuotationRevisionSnapshot,
  QuotationSnapshotError,
} from "./quotationRevisionSnapshot.js";
import { generateQuotationPdf, QuotationPdfError } from "./generateQuotationPdf.js";
import { prisma } from "./prisma.js";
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

async function finalizeSubmitRelease(options: {
  leadId: number;
  quotationId: number;
  actor: PublicUser;
  activeEntityId: number;
}) {
  const reason = "Quotation submitted from wizard";

  await prisma.$transaction(async (tx) => {
    const lead = await tx.lead.findUniqueOrThrow({ where: { id: options.leadId } });

    // Sprint 0.2E.3: re-validate the acting user's own access to this lead, immediately before
    // the release commits — the initial canAccessLead() check (above, in submitQuotation) ran
    // before a genuinely long pipeline (draft save, PDF generation, document storage), so the
    // actor's role or entity grant could have changed in the meantime. Uses a fresh read of the
    // actor, not the PublicUser captured at the start of the request.
    const freshActor = await assertActorStillAuthorized(tx, options.actor.id, ROLES);
    if (!canAccessLead(freshActor, lead, options.activeEntityId)) {
      throw new StaleActorAuthorizationError();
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
      where: { id: options.quotationId, leadId: options.leadId, status: "draft" },
      data: { status: "released", releasedAt: new Date(), sentAt: new Date() },
    });
    if (quotationUpdate.count === 0) {
      throw new SubmitQuotationError("Only draft quotations can be submitted.", "status");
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

  const savedDraft = await prisma.$transaction(async (tx) => {
    return saveQuotationDraftData(tx, quotation.id, options.input);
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
  const saved = await prisma.quotation.update({
    where: { id: savedDraft.id },
    data: { documentContent: snapshotted },
    include: quotationDetailInclude(),
  });

  const preparer = await prisma.user.findUniqueOrThrow({ where: { id: options.actor.id } });

  const pdfBuffer = await generateQuotationPdf(saved.lead, saved, {
    name: preparer.name,
    jobTitle: preparer.jobTitle,
  });
  const pdfName = `${saved.quotationNumber}.pdf`;

  const document = await storeQuoteDocument({
    lead: saved.lead,
    actor: options.actor,
    originalName: pdfName,
    mimeType: "application/pdf",
    buffer: pdfBuffer,
    quotationRevision: saved.revision,
  });

  try {
    await freezeQuotationRevisionSnapshot(saved.id);
    await finalizeSubmitRelease({
      leadId: options.leadId,
      quotationId: quotation.id,
      actor: options.actor,
      activeEntityId: options.activeEntityId,
    });
  } catch (cause) {
    await deleteQuotationRevisionSnapshot(saved.leadId, saved.revision);
    await deleteLeadDocument({
      leadId: options.leadId,
      documentId: document.id,
      actor: options.actor,
    });
    if (cause instanceof QuotationSnapshotError) {
      throw new SubmitQuotationError(cause.message, "quotation");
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

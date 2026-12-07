import type { PublicUser } from "@testron/shared";
import { toMinorBigInt } from "@testron/shared";
import { canAccessLead } from "./leadAccess.js";
import { generateQuotationPdf, QuotationPdfError } from "./generateQuotationPdf.js";
import type { QuotationRowWithLines } from "./quotationPdf/types.js";
import { prisma } from "./prisma.js";
import {
  quotationDetailInclude,
  resolveDraftTax,
  type UpdateQuotationDraftInput,
} from "./quotation.js";

export class PreviewQuotationPdfError extends Error {
  field?: string;

  constructor(message: string, field?: string) {
    super(message);
    this.name = "PreviewQuotationPdfError";
    this.field = field;
  }
}

type QuotationPreviewRow = NonNullable<Awaited<ReturnType<typeof loadQuotationForPreview>>>;

function quotationRowFromInput(
  quotation: QuotationPreviewRow,
  input: UpdateQuotationDraftInput,
): QuotationRowWithLines {
  const { subtotal, grandTotal, lineTotals, taxAmount, taxPercent } = resolveDraftTax(
    input.lineItems,
    input.taxPercent,
    input.taxAmount,
  );

  return {
    id: quotation.id,
    leadId: quotation.leadId,
    quotationNumber: quotation.quotationNumber,
    revision: quotation.revision,
    status: quotation.status,
    currency: input.currency,
    incoterms: input.incoterms,
    validityDays: input.validityDays,
    paymentTerms: input.paymentTerms,
    deliveryTerms: input.deliveryTerms,
    warrantyTerms: input.warrantyTerms,
    packingTerms: input.packingTerms,
    inspectionTerms: input.inspectionTerms,
    originCountry: input.originCountry,
    documentContent: input.documentContent,
    commercialSummaryText: input.commercialSummaryText,
    commercialOfferNote: input.commercialOfferNote,
    issuerLegalName: input.issuerLegalName,
    issuerAddress: input.issuerAddress,
    tradeLicense: input.tradeLicense ?? "",
    trn: input.trn ?? "",
    trnLabel: quotation.trnLabel,
    website: input.website,
    billingEmail: input.billingEmail,
    phone: input.phone,
    tagline: input.tagline,
    manufacturingFacilityLabel: input.manufacturingFacilityLabel,
    subtotal,
    taxAmount,
    taxPercent,
    grandTotal,
    subtotalMinor: toMinorBigInt(subtotal),
    taxAmountMinor: taxAmount != null ? toMinorBigInt(taxAmount) : null,
    grandTotalMinor: toMinorBigInt(grandTotal),
    preparedById: quotation.preparedById,
    releasedAt: quotation.releasedAt,
    sentAt: quotation.sentAt,
    outcomeAt: quotation.outcomeAt,
    outcomeReason: quotation.outcomeReason,
    wizardStep: quotation.wizardStep,
    issuingEntityCode: quotation.issuingEntityCode,
    createdAt: quotation.createdAt,
    updatedAt: quotation.updatedAt,
    lineItems: input.lineItems.map((row, index) => ({
      id: quotation.lineItems[index]?.id ?? 0,
      quotationId: quotation.id,
      sortOrder: index,
      description: row.description,
      material: row.material,
      hsnCode: row.hsnCode,
      qty: row.qty,
      unit: row.unit,
      unitPrice: row.unitPrice,
      lineTotal: lineTotals[index],
      unitPriceMinor: toMinorBigInt(row.unitPrice),
      lineTotalMinor: toMinorBigInt(lineTotals[index]),
    })),
  };
}

async function loadQuotationForPreview(leadId: number) {
  return prisma.quotation.findFirst({
    where: { leadId },
    include: quotationDetailInclude(),
  });
}

export async function previewQuotationPdf(options: {
  leadId: number;
  input: UpdateQuotationDraftInput;
  actor: PublicUser;
  activeEntityId: number;
}): Promise<Buffer> {
  const quotation = await loadQuotationForPreview(options.leadId);
  if (!quotation) {
    throw new PreviewQuotationPdfError("Quotation not found");
  }

  const lead = quotation.lead;
  if (lead.entityId !== options.activeEntityId) {
    throw new PreviewQuotationPdfError("Quotation not found");
  }
  if (!canAccessLead(options.actor, lead, options.activeEntityId)) {
    throw new PreviewQuotationPdfError("Forbidden");
  }

  const preparer = await prisma.user.findUniqueOrThrow({ where: { id: options.actor.id } });
  const quotationRow = quotationRowFromInput(quotation, options.input);

  try {
    return await generateQuotationPdf(lead, quotationRow, {
      name: preparer.name,
      jobTitle: preparer.jobTitle,
    });
  } catch (cause) {
    if (cause instanceof QuotationPdfError) {
      throw new PreviewQuotationPdfError(cause.message);
    }
    throw cause;
  }
}

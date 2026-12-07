import type {
  Quotation as QuotationRow,
  QuotationLineItem as QuotationLineItemRow,
  Prisma,
} from "@prisma/client";
import type {
  DocumentSectionContent,
  EntityCode,
  Quotation,
  QuotationLeadSummary,
  QuotationLineItem,
} from "@testron/shared";
import { ENTITY_CODE_PATTERN, isEntityCode, isLeadStatus, isLostReason, isQuotationStatus, resolveMoney, roundMoney, taxAmountFromPercent, toMinor, toMinorBigInt } from "@testron/shared";
import { z } from "zod";
import { getEntityCodeById } from "./entity.js";
import { prisma } from "./prisma.js";

const textField = z.string().trim().min(1).max(4000);
const shortField = z.string().trim().min(1).max(64);
const longTextField = z.string().trim().min(1).max(20000);
const issuerAddressField = z.string().trim().min(1).max(2000);
const phoneField = z.string().trim().max(128);
const urlField = z.string().trim().min(1).max(255);

const whyTestronItemSchema = z.object({
  title: z.string().trim().min(1).max(120),
  body: z.string().trim().max(500),
});

const optionalDocumentText = z.string().trim().max(50000).optional().or(z.literal(""));

export const documentSectionSchema = z.object({
  companyProfileAbout: textField,
  companyProfileMission: textField,
  companyProfileVision: textField,
  coreCompetencies: textField,
  manufacturingFacility: textField,
  industriesServed: textField,
  whyTestronPoints: z.array(z.string().trim().min(1).max(500)).min(1).max(20),
  whyTestronItems: z.array(whyTestronItemSchema).max(12).optional(),
  bankDetailsText: optionalDocumentText,
  standardTermsText: optionalDocumentText,
  acceptanceBoilerplate: z.string().trim().max(4000).optional().or(z.literal("")),
  offerIntroHtml: z.string().trim().max(4000).optional().or(z.literal("")),
  confidentialNotice: z.string().trim().max(255).optional().or(z.literal("")),
  headingOverrides: z.record(z.string(), z.string().trim().max(50000)).optional(),
});

export const quotationIssuerFieldsSchema = z.object({
  issuerLegalName: textField,
  issuerAddress: issuerAddressField,
  tradeLicense: z.string().trim().max(64).optional().or(z.literal("")),
  trn: z.string().trim().max(64).optional().or(z.literal("")),
  trnLabel: z.string().trim().max(32).optional().or(z.literal("")),
  website: urlField,
  billingEmail: z.string().trim().email().max(255),
  phone: phoneField,
  tagline: textField,
  manufacturingFacilityLabel: textField,
});

export const quotationCommercialTextSchema = z.object({
  commercialSummaryText: longTextField,
  commercialOfferNote: longTextField,
});

export const quotationLineItemInputSchema = z.object({
  description: textField,
  material: z.string().trim().max(255),
  hsnCode: z.string().trim().max(64),
  qty: z.number().finite().min(0),
  unit: z.string().trim().min(1).max(32),
  unitPrice: z.number().finite().min(0),
});

const autosaveTextField = z.string().trim().max(4000);
const autosaveShortField = z.string().trim().max(64);
const autosaveLongTextField = z.string().trim().max(20000);
const autosaveIssuerAddressField = z.string().trim().max(2000);
const autosaveUrlField = z.string().trim().max(255);
const autosaveEmailField = z.string().trim().max(255);

const autosaveWhyTestronItemSchema = z.object({
  title: z.string().trim().max(120),
  body: z.string().trim().max(500),
});

const autosaveDocumentSectionSchema = z.object({
  companyProfileAbout: autosaveTextField,
  companyProfileMission: autosaveTextField,
  companyProfileVision: autosaveTextField,
  coreCompetencies: autosaveTextField,
  manufacturingFacility: autosaveTextField,
  industriesServed: autosaveTextField,
  whyTestronPoints: z.array(z.string().trim().max(500)).max(20),
  whyTestronItems: z.array(autosaveWhyTestronItemSchema).max(12).optional(),
  bankDetailsText: optionalDocumentText,
  standardTermsText: optionalDocumentText,
  acceptanceBoilerplate: z.string().trim().max(4000).optional().or(z.literal("")),
  offerIntroHtml: z.string().trim().max(4000).optional().or(z.literal("")),
  confidentialNotice: z.string().trim().max(255).optional().or(z.literal("")),
  headingOverrides: z.record(z.string(), z.string().trim().max(50000)).optional(),
});

const autosaveLineItemSchema = z.object({
  description: autosaveTextField,
  material: z.string().trim().max(255),
  hsnCode: z.string().trim().max(64),
  qty: z.number().finite().min(0),
  unit: z.string().trim().max(32),
  unitPrice: z.number().finite().min(0),
});

export const autosaveQuotationDraftSchema = z
  .object({
    paymentTerms: autosaveTextField,
    deliveryTerms: autosaveTextField,
    warrantyTerms: autosaveTextField,
    packingTerms: autosaveTextField,
    inspectionTerms: autosaveTextField,
    incoterms: autosaveTextField,
    currency: autosaveShortField,
    validityDays: z.number().int().min(1).max(365),
    originCountry: autosaveShortField,
    documentContent: autosaveDocumentSectionSchema,
    taxPercent: z.number().finite().min(0).max(100).nullable().optional(),
    taxAmount: z.number().finite().min(0).nullable(),
    lineItems: z.array(autosaveLineItemSchema).max(100),
    issuerLegalName: autosaveTextField,
    issuerAddress: autosaveIssuerAddressField,
    tradeLicense: z.string().trim().max(64).optional().or(z.literal("")),
    trn: z.string().trim().max(64).optional().or(z.literal("")),
    trnLabel: z.string().trim().max(32).optional().or(z.literal("")),
    website: autosaveUrlField,
    billingEmail: autosaveEmailField,
    phone: phoneField,
    tagline: autosaveTextField,
    manufacturingFacilityLabel: autosaveTextField,
    commercialSummaryText: autosaveLongTextField,
    commercialOfferNote: autosaveLongTextField,
  })
  .strict();

export type AutosaveQuotationDraftInput = z.infer<typeof autosaveQuotationDraftSchema>;

export const autosaveQuotationDraftBodySchema = autosaveQuotationDraftSchema
  .extend({
    wizardStep: z.number().int().min(0).optional(),
  })
  .strict();

export type AutosaveQuotationDraftBody = z.infer<typeof autosaveQuotationDraftBodySchema>;

export const updateQuotationDraftSchema = z
  .object({
    paymentTerms: textField,
    deliveryTerms: textField,
    warrantyTerms: textField,
    packingTerms: textField,
    inspectionTerms: textField,
    incoterms: textField,
    currency: shortField,
    validityDays: z.number().int().min(1).max(365),
    originCountry: shortField,
    documentContent: documentSectionSchema,
    taxPercent: z.number().finite().min(0).max(100).nullable().optional(),
    taxAmount: z.number().finite().min(0).nullable(),
    lineItems: z.array(quotationLineItemInputSchema).max(100),
    ...quotationIssuerFieldsSchema.shape,
    ...quotationCommercialTextSchema.shape,
  })
  .strict();

export type UpdateQuotationDraftInput = z.infer<typeof updateQuotationDraftSchema>;
export type QuotationLineItemInput = z.infer<typeof quotationLineItemInputSchema>;

const entityCodeSchema = z.string().regex(new RegExp(ENTITY_CODE_PATTERN));

export const startQuotationSchema = z
  .object({
    issuingEntityCode: entityCodeSchema.optional(),
  })
  .strict();

export const wizardStep0Schema = z
  .object({
    issuingEntityCode: entityCodeSchema,
  })
  .strict();

export const wizardStep1Schema = z
  .object({
    lineItems: z.array(quotationLineItemInputSchema).max(100),
    taxPercent: z.number().finite().min(0).max(100).nullable().optional(),
    taxAmount: z.number().finite().min(0).nullable(),
    currency: shortField,
  })
  .strict();

export const wizardStep2Schema = z
  .object({
    incoterms: textField,
    validityDays: z.number().int().min(1).max(365),
    originCountry: shortField,
    commercialSummaryText: longTextField,
    ...quotationIssuerFieldsSchema.shape,
  })
  .strict();

export const wizardStep3Schema = z
  .object({
    paymentTerms: textField,
    deliveryTerms: textField,
    warrantyTerms: textField,
    packingTerms: textField,
    inspectionTerms: textField,
  })
  .strict();

export const wizardStep4Schema = z
  .object({
    documentContent: documentSectionSchema,
    commercialOfferNote: longTextField,
  })
  .strict();

export const WIZARD_STEP_SCHEMAS = {
  0: wizardStep0Schema,
  1: wizardStep1Schema,
  2: wizardStep2Schema,
  3: wizardStep3Schema,
  4: wizardStep4Schema,
} as const;

export type StartQuotationInput = z.infer<typeof startQuotationSchema>;
export type WizardStepNumber = keyof typeof WIZARD_STEP_SCHEMAS;

export function quotationDetailInclude() {
  return {
    lineItems: { orderBy: { sortOrder: "asc" as const } },
    lead: {
      include: {
        owner: { select: { id: true, name: true } },
      },
    },
  } as const;
}

type QuotationDetailRow = Prisma.QuotationGetPayload<{ include: ReturnType<typeof quotationDetailInclude> }>;
type QuotationLeadRow = QuotationDetailRow["lead"];

function leadEntityCode(entityId: number): EntityCode | "" {
  const code = getEntityCodeById(entityId);
  if (!code || !isEntityCode(code)) {
    return "";
  }
  return code;
}

export function toQuotationLeadSummary(lead: QuotationLeadRow): QuotationLeadSummary {
  if (!isLeadStatus(lead.status)) {
    throw new Error(`Invalid lead status stored for lead ${lead.id}`);
  }
  return {
    id: lead.id,
    leadNumber: lead.leadNumber,
    customerName: lead.customerName,
    companyName: lead.companyName,
    companyAddress: lead.companyAddress,
    city: lead.city,
    state: lead.state,
    country: lead.country,
    contactPerson: lead.contactPerson,
    contactPersonDesignation: lead.contactPersonDesignation,
    email: lead.email,
    phone: lead.phone,
    reference: lead.reference,
    status: lead.status,
    entityCode: leadEntityCode(lead.entityId),
    owner: { id: lead.owner.id, name: lead.owner.name },
  };
}

export async function saveQuotationDraftData(
  tx: Prisma.TransactionClient,
  quotationId: number,
  parsed: AutosaveQuotationDraftInput,
) {
  const { subtotal, grandTotal, lineTotals, taxAmount, taxPercent } = resolveDraftTax(
    parsed.lineItems,
    parsed.taxPercent,
    parsed.taxAmount,
  );
  const taxAmountMinor = taxAmount != null ? toMinorBigInt(taxAmount) : null;

  await tx.quotationLineItem.deleteMany({ where: { quotationId } });

  if (parsed.lineItems.length > 0) {
    await tx.quotationLineItem.createMany({
      data: parsed.lineItems.map((row, index) => ({
        quotationId,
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
    });
  }

  return tx.quotation.update({
    where: { id: quotationId },
    data: {
      paymentTerms: parsed.paymentTerms,
      deliveryTerms: parsed.deliveryTerms,
      warrantyTerms: parsed.warrantyTerms,
      packingTerms: parsed.packingTerms,
      inspectionTerms: parsed.inspectionTerms,
      incoterms: parsed.incoterms,
      currency: parsed.currency,
      validityDays: parsed.validityDays,
      originCountry: parsed.originCountry,
      documentContent: parsed.documentContent,
      taxAmount,
      taxPercent,
      commercialSummaryText: parsed.commercialSummaryText,
      commercialOfferNote: parsed.commercialOfferNote,
      issuerLegalName: parsed.issuerLegalName,
      issuerAddress: parsed.issuerAddress,
      tradeLicense: parsed.tradeLicense ?? "",
      trn: parsed.trn ?? "",
      trnLabel: parsed.trnLabel ?? undefined,
      website: parsed.website,
      billingEmail: parsed.billingEmail,
      phone: parsed.phone,
      tagline: parsed.tagline,
      manufacturingFacilityLabel: parsed.manufacturingFacilityLabel,
      subtotal,
      grandTotal,
      subtotalMinor: toMinorBigInt(subtotal),
      taxAmountMinor,
      grandTotalMinor: toMinorBigInt(grandTotal),
    },
    include: quotationDetailInclude(),
  });
}

export function computeLineTotal(qty: number, unitPrice: number): number {
  return roundMoney(qty * unitPrice);
}

export function computeTotals(
  lineItems: QuotationLineItemInput[],
  taxAmount: number | null,
): { subtotal: number; grandTotal: number; lineTotals: number[] } {
  const lineTotals = lineItems.map((row) => computeLineTotal(row.qty, row.unitPrice));
  const subtotal = roundMoney(lineTotals.reduce((sum, value) => sum + value, 0));
  const grandTotal = roundMoney(subtotal + (taxAmount ?? 0));
  return { subtotal, grandTotal, lineTotals };
}

/** Prefer taxPercent (rate on subtotal). Legacy callers can still pass a money taxAmount. */
export function resolveDraftTax(
  lineItems: QuotationLineItemInput[],
  taxPercent: number | null | undefined,
  taxAmount: number | null | undefined,
): {
  subtotal: number;
  grandTotal: number;
  lineTotals: number[];
  taxAmount: number | null;
  taxPercent: number | null;
} {
  const lineTotals = lineItems.map((row) => computeLineTotal(row.qty, row.unitPrice));
  const subtotal = roundMoney(lineTotals.reduce((sum, value) => sum + value, 0));
  const resolvedAmount =
    taxPercent !== undefined && taxPercent !== null
      ? taxAmountFromPercent(subtotal, taxPercent)
      : (taxAmount ?? null);
  const resolvedPercent = taxPercent === undefined ? null : taxPercent;
  const grandTotal = roundMoney(subtotal + (resolvedAmount ?? 0));
  return {
    subtotal,
    grandTotal,
    lineTotals,
    taxAmount: resolvedAmount,
    taxPercent: resolvedPercent,
  };
}

function parseDocumentContent(value: Prisma.JsonValue): DocumentSectionContent {
  return documentSectionSchema.parse(value);
}

export function toQuotationLineItem(row: QuotationLineItemRow): QuotationLineItem {
  return {
    id: row.id,
    quotationId: row.quotationId,
    sortOrder: row.sortOrder,
    description: row.description,
    material: row.material,
    hsnCode: row.hsnCode,
    qty: row.qty,
    unit: row.unit,
    unitPrice: resolveMoney(row.unitPrice, row.unitPriceMinor),
    lineTotal: resolveMoney(row.lineTotal, row.lineTotalMinor),
  };
}

export function toQuotation(
  row: QuotationRow & { lineItems?: QuotationLineItemRow[] },
): Quotation {
  if (!isQuotationStatus(row.status)) {
    throw new Error(`Invalid quotation status stored for ${row.quotationNumber}`);
  }

  const quotation: Quotation = {
    id: row.id,
    leadId: row.leadId,
    quotationNumber: row.quotationNumber,
    revision: row.revision,
    status: row.status,
    currency: row.currency,
    incoterms: row.incoterms,
    validityDays: row.validityDays,
    paymentTerms: row.paymentTerms,
    deliveryTerms: row.deliveryTerms,
    warrantyTerms: row.warrantyTerms,
    packingTerms: row.packingTerms,
    inspectionTerms: row.inspectionTerms,
    originCountry: row.originCountry,
    documentContent: parseDocumentContent(row.documentContent),
    commercialSummaryText: row.commercialSummaryText,
    commercialOfferNote: row.commercialOfferNote,
    issuerLegalName: row.issuerLegalName,
    issuerAddress: row.issuerAddress,
    tradeLicense: row.tradeLicense,
    trn: row.trn,
    trnLabel: row.trnLabel,
    website: row.website,
    billingEmail: row.billingEmail,
    phone: row.phone,
    tagline: row.tagline,
    manufacturingFacilityLabel: row.manufacturingFacilityLabel,
    subtotal: resolveMoney(row.subtotal, row.subtotalMinor),
    taxAmount: row.taxAmount != null ? resolveMoney(row.taxAmount, row.taxAmountMinor) : null,
    taxPercent: row.taxPercent,
    grandTotal: resolveMoney(row.grandTotal, row.grandTotalMinor),
    preparedById: row.preparedById,
    releasedAt: row.releasedAt?.toISOString() ?? null,
    sentAt: row.sentAt?.toISOString() ?? null,
    outcomeAt: row.outcomeAt?.toISOString() ?? null,
    outcomeReason: row.outcomeReason && isLostReason(row.outcomeReason) ? row.outcomeReason : null,
    wizardStep: row.wizardStep,
    issuingEntityCode: isEntityCode(row.issuingEntityCode) ? row.issuingEntityCode : "",
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };

  if (row.lineItems) {
    quotation.lineItems = row.lineItems.map(toQuotationLineItem);
  }

  return quotation;
}

export async function toQuotationDetail(
  row: QuotationDetailRow,
  leadOverride?: QuotationLeadRow,
) {
  const preparer = await prisma.user.findUniqueOrThrow({
    where: { id: row.preparedById },
    select: { name: true, jobTitle: true },
  });

  return {
    lead: toQuotationLeadSummary(leadOverride ?? row.lead),
    quotation: toQuotation(row),
    preparedBy: preparer,
  };
}

export function quotationDetailToDraftInput(
  detail: Awaited<ReturnType<typeof toQuotationDetail>>,
): UpdateQuotationDraftInput {
  const quotation = detail.quotation;
  return {
    paymentTerms: quotation.paymentTerms,
    deliveryTerms: quotation.deliveryTerms,
    warrantyTerms: quotation.warrantyTerms,
    packingTerms: quotation.packingTerms,
    inspectionTerms: quotation.inspectionTerms,
    incoterms: quotation.incoterms,
    currency: quotation.currency,
    validityDays: quotation.validityDays,
    originCountry: quotation.originCountry,
    documentContent: quotation.documentContent,
    taxPercent: quotation.taxPercent,
    taxAmount: quotation.taxAmount,
    lineItems: (quotation.lineItems ?? []).map((row) => ({
      description: row.description,
      material: row.material,
      hsnCode: row.hsnCode,
      qty: row.qty,
      unit: row.unit,
      unitPrice: row.unitPrice,
    })),
    commercialSummaryText: quotation.commercialSummaryText,
    commercialOfferNote: quotation.commercialOfferNote,
    issuerLegalName: quotation.issuerLegalName,
    issuerAddress: quotation.issuerAddress,
    tradeLicense: quotation.tradeLicense,
    trn: quotation.trn,
    website: quotation.website,
    billingEmail: quotation.billingEmail,
    phone: quotation.phone,
    tagline: quotation.tagline,
    manufacturingFacilityLabel: quotation.manufacturingFacilityLabel,
  };
}

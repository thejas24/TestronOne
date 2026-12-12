import type { Prisma } from "@prisma/client";
import { z } from "zod";
import {
  editableHeadingIdsForSheet,
  QUOTATION_HEADING_BINDINGS,
  toMinorBigInt,
  type QuotationHeadingMode,
  type QuotationSheetId,
} from "@testron/shared";
import {
  documentSectionSchema,
  resolveDraftTax,
  quotationCommercialTextSchema,
  quotationIssuerFieldsSchema,
  quotationLineItemInputSchema,
  type QuotationLineItemInput,
} from "./quotation.js";
import { prisma } from "./prisma.js";

const textField = z.string().trim().min(1).max(4000);
const shortField = z.string().trim().min(1).max(64);
const longTextField = z.string().trim().min(1).max(20000);
const issuerAddressField = z.string().trim().min(1).max(2000);
const phoneField = z.string().trim().max(128);
const urlField = z.string().trim().min(1).max(255);

function applyMoneyMinors(updateData: Prisma.QuotationUpdateInput) {
  if (typeof updateData.subtotal === "number") {
    updateData.subtotalMinor = toMinorBigInt(updateData.subtotal);
  }
  if (typeof updateData.grandTotal === "number") {
    updateData.grandTotalMinor = toMinorBigInt(updateData.grandTotal);
  }
  if (updateData.taxAmount === null) {
    updateData.taxAmountMinor = null;
  } else if (typeof updateData.taxAmount === "number") {
    updateData.taxAmountMinor = toMinorBigInt(updateData.taxAmount);
  }
}

const scalarFieldSchemas: Record<string, z.ZodTypeAny> = {
  paymentTerms: textField,
  deliveryTerms: textField,
  warrantyTerms: textField,
  packingTerms: textField,
  inspectionTerms: textField,
  incoterms: textField,
  currency: shortField,
  validityDays: z.number().int().min(1).max(365),
  originCountry: shortField,
  taxPercent: z.number().finite().min(0).max(100).nullable(),
  taxAmount: z.number().finite().min(0).nullable(),
  commercialSummaryText: longTextField,
  commercialOfferNote: longTextField,
  issuerLegalName: textField,
  issuerAddress: issuerAddressField,
  tradeLicense: z.string().trim().max(64).optional().or(z.literal("")),
  trn: z.string().trim().max(64).optional().or(z.literal("")),
  website: urlField,
  billingEmail: z.string().trim().email().max(255),
  phone: phoneField,
  tagline: textField,
  manufacturingFacilityLabel: textField,
};

const documentFieldSchemas: Record<string, z.ZodTypeAny> = {
  companyProfileAbout: textField,
  companyProfileMission: textField,
  companyProfileVision: textField,
  coreCompetencies: textField,
  manufacturingFacility: textField,
  industriesServed: textField,
  bankDetailsText: z.string().trim().max(50000).optional().or(z.literal("")),
  standardTermsText: z.string().trim().max(50000).optional().or(z.literal("")),
  acceptanceBoilerplate: z.string().trim().max(4000).optional().or(z.literal("")),
  offerIntroHtml: z.string().trim().max(4000).optional().or(z.literal("")),
  confidentialNotice: z.string().trim().max(255).optional().or(z.literal("")),
  headingOverrides: z.record(z.string(), z.string().trim().max(50000)).optional(),
};

function bindingUsesQuotationNumber(editableIds: string[]): boolean {
  return editableIds.some((id) => QUOTATION_HEADING_BINDINGS[id]?.kind === "quotationNumber");
}

function bindingUsesSubtotal(editableIds: string[]): boolean {
  return editableIds.some((id) => QUOTATION_HEADING_BINDINGS[id]?.kind === "subtotal");
}

function bindingUsesGrandTotal(editableIds: string[]): boolean {
  return editableIds.some((id) => QUOTATION_HEADING_BINDINGS[id]?.kind === "grandTotal");
}

function bindingNeedsLineItems(editableIds: string[]): boolean {
  return editableIds.some((id) => QUOTATION_HEADING_BINDINGS[id]?.kind === "lineItems");
}

function bindingNeedsWhyTestron(editableIds: string[]): boolean {
  return editableIds.some((id) => QUOTATION_HEADING_BINDINGS[id]?.kind === "whyTestron");
}

function bindingNeedsHeadingOverrides(editableIds: string[]): boolean {
  return editableIds.some((id) => QUOTATION_HEADING_BINDINGS[id]?.kind === "headingOverride");
}

function bindingHeadingOverrideIds(editableIds: string[]): string[] {
  const ids: string[] = [];
  for (const id of editableIds) {
    const binding = QUOTATION_HEADING_BINDINGS[id];
    if (binding?.kind === "headingOverride") {
      ids.push(binding.headingId);
    }
  }
  return ids;
}

function bindingNeedsDocumentFields(editableIds: string[]): string[] {
  const keys = new Set<string>();
  for (const id of editableIds) {
    const binding = QUOTATION_HEADING_BINDINGS[id];
    if (binding?.kind === "document") {
      keys.add(binding.key);
    }
  }
  return [...keys];
}

function bindingNeedsScalarFields(editableIds: string[]): string[] {
  const keys = new Set<string>();
  for (const id of editableIds) {
    const binding = QUOTATION_HEADING_BINDINGS[id];
    if (binding?.kind === "scalar") {
      keys.add(binding.key);
    }
  }
  return [...keys];
}

export function buildSheetStepSaveSchema(
  sheetId: QuotationSheetId,
  layout: Record<string, QuotationHeadingMode>,
) {
  const editableIds = editableHeadingIdsForSheet(sheetId, layout);
  const shape: Record<string, z.ZodTypeAny> = {};

  if (bindingNeedsLineItems(editableIds)) {
    shape.lineItems = z.array(quotationLineItemInputSchema).min(1).max(100);
  }

  for (const key of bindingNeedsScalarFields(editableIds)) {
    const schema = scalarFieldSchemas[key];
    if (schema) {
      shape[key] = schema;
    }
  }

  const documentKeys = bindingNeedsDocumentFields(editableIds);
  if (documentKeys.length > 0) {
    const documentShape: Record<string, z.ZodTypeAny> = {};
    for (const key of documentKeys) {
      const schema = documentFieldSchemas[key];
      if (schema) {
        documentShape[key] = schema;
      }
    }
    if (bindingNeedsWhyTestron(editableIds)) {
      documentShape.whyTestronPoints = documentSectionSchema.shape.whyTestronPoints;
      documentShape.whyTestronItems = documentSectionSchema.shape.whyTestronItems;
    }
    if (bindingNeedsHeadingOverrides(editableIds)) {
      const overrideShape: Record<string, z.ZodTypeAny> = {};
      for (const headingId of bindingHeadingOverrideIds(editableIds)) {
        overrideShape[headingId] = z.string().trim().max(50000).optional().or(z.literal(""));
      }
      documentShape.headingOverrides = z.object(overrideShape).strict();
    }
    shape.documentContent = z.object(documentShape).strict();
  } else if (bindingNeedsWhyTestron(editableIds)) {
    shape.documentContent = z
      .object({
        whyTestronPoints: documentSectionSchema.shape.whyTestronPoints,
        whyTestronItems: documentSectionSchema.shape.whyTestronItems,
      })
      .strict();
  } else if (bindingNeedsHeadingOverrides(editableIds)) {
    const overrideShape: Record<string, z.ZodTypeAny> = {};
    for (const headingId of bindingHeadingOverrideIds(editableIds)) {
      overrideShape[headingId] = z.string().trim().max(50000).optional().or(z.literal(""));
    }
    shape.documentContent = z
      .object({
        headingOverrides: z.object(overrideShape).strict(),
      })
      .strict();
  }

  if (bindingUsesQuotationNumber(editableIds)) {
    shape.quotationNumber = shortField;
  }
  if (bindingUsesSubtotal(editableIds)) {
    shape.subtotal = z.number().finite().min(0);
  }
  if (bindingUsesGrandTotal(editableIds)) {
    shape.grandTotal = z.number().finite().min(0);
  }
  if (shape.taxAmount) {
    shape.taxPercent = z.number().finite().min(0).max(100).nullable().optional();
  }

  return z.object(shape).strict();
}

type SheetStepSaveInput = {
  lineItems?: QuotationLineItemInput[];
  taxPercent?: number | null;
  taxAmount?: number | null;
  currency?: string;
  validityDays?: number;
  incoterms?: string;
  originCountry?: string;
  commercialSummaryText?: string;
  commercialOfferNote?: string;
  paymentTerms?: string;
  deliveryTerms?: string;
  warrantyTerms?: string;
  packingTerms?: string;
  inspectionTerms?: string;
  issuerLegalName?: string;
  issuerAddress?: string;
  tradeLicense?: string;
  trn?: string;
  website?: string;
  billingEmail?: string;
  phone?: string;
  tagline?: string;
  manufacturingFacilityLabel?: string;
  documentContent?: z.infer<typeof documentSectionSchema>;
  quotationNumber?: string;
  subtotal?: number;
  grandTotal?: number;
};

export async function applySheetStepSave(
  options: {
    quotationId: number;
    existingDocumentContent: z.infer<typeof documentSectionSchema>;
    data: SheetStepSaveInput;
    nextWizardStep: number;
  },
  client: typeof prisma | Prisma.TransactionClient = prisma,
) {
  const updateData: Prisma.QuotationUpdateInput = { wizardStep: options.nextWizardStep };

  if (options.data.quotationNumber != null) {
    updateData.quotationNumber = options.data.quotationNumber;
  }
  if (options.data.subtotal != null) {
    updateData.subtotal = options.data.subtotal;
  }
  if (options.data.grandTotal != null) {
    updateData.grandTotal = options.data.grandTotal;
  }

  if (options.data.currency != null) {
    updateData.currency = options.data.currency;
  }
  if (options.data.taxPercent !== undefined) {
    updateData.taxPercent = options.data.taxPercent;
  }
  if (options.data.taxAmount !== undefined) {
    updateData.taxAmount = options.data.taxAmount;
  }
  if (options.data.validityDays != null) {
    updateData.validityDays = options.data.validityDays;
  }
  if (options.data.incoterms != null) {
    updateData.incoterms = options.data.incoterms;
  }
  if (options.data.originCountry != null) {
    updateData.originCountry = options.data.originCountry;
  }
  if (options.data.commercialSummaryText != null) {
    updateData.commercialSummaryText = options.data.commercialSummaryText;
  }
  if (options.data.commercialOfferNote != null) {
    updateData.commercialOfferNote = options.data.commercialOfferNote;
  }
  if (options.data.paymentTerms != null) {
    updateData.paymentTerms = options.data.paymentTerms;
  }
  if (options.data.deliveryTerms != null) {
    updateData.deliveryTerms = options.data.deliveryTerms;
  }
  if (options.data.warrantyTerms != null) {
    updateData.warrantyTerms = options.data.warrantyTerms;
  }
  if (options.data.packingTerms != null) {
    updateData.packingTerms = options.data.packingTerms;
  }
  if (options.data.inspectionTerms != null) {
    updateData.inspectionTerms = options.data.inspectionTerms;
  }

  const issuerPatch = quotationIssuerFieldsSchema.partial().safeParse(options.data);
  if (issuerPatch.success) {
    for (const [key, value] of Object.entries(issuerPatch.data)) {
      if (value !== undefined) {
        (updateData as Record<string, unknown>)[key] = value;
      }
    }
  }

  if (options.data.documentContent) {
    const patch = options.data.documentContent;
    const existing = options.existingDocumentContent;
    updateData.documentContent = {
      ...existing,
      ...patch,
      headingOverrides: {
        ...(existing.headingOverrides ?? {}),
        ...(patch.headingOverrides ?? {}),
      },
    };
  }

  if (options.data.lineItems) {
    const resolved = resolveDraftTax(
      options.data.lineItems,
      options.data.taxPercent,
      options.data.taxAmount,
    );
    updateData.subtotal = resolved.subtotal;
    updateData.grandTotal = resolved.grandTotal;
    updateData.taxAmount = resolved.taxAmount;
    updateData.taxPercent = resolved.taxPercent;
    const lineTotals = resolved.lineTotals;

    // `client` is either the module-level `prisma` singleton (no caller transaction in
    // progress — start one here) or a `Prisma.TransactionClient` the caller is already running
    // (a nested `$transaction` call on a TransactionClient is not supported) — run the same
    // three writes directly against it in that case, since they are already inside the
    // caller's atomic boundary.
    const run = async (tx: Prisma.TransactionClient | typeof prisma) => {
      await tx.quotationLineItem.deleteMany({ where: { quotationId: options.quotationId } });
      if (options.data.lineItems && options.data.lineItems.length > 0) {
        await tx.quotationLineItem.createMany({
          data: options.data.lineItems.map((row, index) => ({
            quotationId: options.quotationId,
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
      applyMoneyMinors(updateData);
      await tx.quotation.update({
        where: { id: options.quotationId },
        data: updateData,
      });
    };
    if (client === prisma) {
      await prisma.$transaction(run);
    } else {
      await run(client);
    }
    return;
  }

  if (
    (options.data.taxAmount !== undefined || options.data.taxPercent !== undefined) &&
    options.data.lineItems === undefined
  ) {
    const quotation = await client.quotation.findUniqueOrThrow({
      where: { id: options.quotationId },
      include: { lineItems: { orderBy: { sortOrder: "asc" } } },
    });
    const lineItems: QuotationLineItemInput[] = quotation.lineItems.map((row) => ({
      description: row.description,
      material: row.material,
      hsnCode: row.hsnCode,
      qty: row.qty,
      unit: row.unit,
      unitPrice: row.unitPrice,
    }));
    const resolved = resolveDraftTax(lineItems, options.data.taxPercent, options.data.taxAmount);
    updateData.subtotal = resolved.subtotal;
    updateData.grandTotal = resolved.grandTotal;
    updateData.taxAmount = resolved.taxAmount;
    updateData.taxPercent = resolved.taxPercent;
  }

  applyMoneyMinors(updateData);
  await client.quotation.update({
    where: { id: options.quotationId },
    data: updateData,
  });
}

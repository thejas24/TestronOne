import type { Lead } from "@prisma/client";
import type { DocumentSectionContent } from "@testron/shared";
import { getEntityByCode } from "../entity.js";
import {
  DEFAULT_ACCEPTANCE_BOILERPLATE,
  DEFAULT_BANK_DETAILS_TEXT,
  DEFAULT_STANDARD_TERMS_TEXT,
} from "../quotationPdfDefaults.js";
import type {
  QuotationPdfCompanyContent,
  QuotationPdfContext,
  QuotationRowWithLines,
} from "./types.js";

/**
 * Resolved PDF company block from the quotation snapshot.
 * Issuer scalars stay on the row. Bank/terms fall back to the issuing entity cache, then code defaults.
 */
export function resolvedPdfCompanyContent(
  quotation: QuotationRowWithLines,
): QuotationPdfCompanyContent {
  const documentContent = quotation.documentContent as DocumentSectionContent;
  const issuing = getEntityByCode(quotation.issuingEntityCode);

  return {
    paymentTerms: quotation.paymentTerms,
    deliveryTerms: quotation.deliveryTerms,
    warrantyTerms: quotation.warrantyTerms,
    packingTerms: quotation.packingTerms,
    inspectionTerms: quotation.inspectionTerms,
    defaultIncoterms: quotation.incoterms,
    defaultCurrency: quotation.currency,
    validityDays: quotation.validityDays,
    originCountry: quotation.originCountry,
    documentDefaults: documentContent,
    issuerLegalName: quotation.issuerLegalName ?? "",
    issuerAddress: quotation.issuerAddress ?? "",
    tradeLicense: quotation.tradeLicense ?? "",
    trn: quotation.trn ?? "",
    trnLabel: quotation.trnLabel?.trim() || "TRN",
    website: quotation.website ?? "",
    billingEmail: quotation.billingEmail ?? "",
    phone: quotation.phone ?? "",
    tagline: quotation.tagline ?? "",
    manufacturingFacilityLabel: quotation.manufacturingFacilityLabel ?? "",
    commercialSummaryText: quotation.commercialSummaryText ?? "",
    commercialOfferNote: quotation.commercialOfferNote ?? "",
    bankDetailsText:
      documentContent.bankDetailsText?.trim() ||
      issuing?.bankDetailsText?.trim() ||
      DEFAULT_BANK_DETAILS_TEXT,
    standardTermsText:
      documentContent.standardTermsText?.trim() ||
      issuing?.standardTermsText?.trim() ||
      DEFAULT_STANDARD_TERMS_TEXT,
    acceptanceBoilerplate:
      documentContent.acceptanceBoilerplate?.trim() || DEFAULT_ACCEPTANCE_BOILERPLATE,
    offerIntroHtml: documentContent.offerIntroHtml?.trim() ?? "",
  };
}

export function resolveQuotationPdfContext(options: {
  lead: Lead;
  quotation: QuotationRowWithLines;
  preparer: { name: string; jobTitle: string };
}): QuotationPdfContext {
  return {
    lead: options.lead,
    quotation: options.quotation,
    company: resolvedPdfCompanyContent(options.quotation),
    preparer: options.preparer,
  };
}

import type { Lead, Quotation, QuotationLineItem } from "@prisma/client";
import type { DocumentSectionContent } from "@testron/shared";

export type QuotationRowWithLines = Quotation & { lineItems: QuotationLineItem[] };

/**
 * Resolved PDF company block. Field names match the quotation snapshot plus
 * bank/terms from the quote document (with entity cache fallback). There is no
 * database id — content is assembled in memory for the renderer.
 */
export type QuotationPdfCompanyContent = {
  paymentTerms: string;
  deliveryTerms: string;
  warrantyTerms: string;
  packingTerms: string;
  inspectionTerms: string;
  defaultIncoterms: string;
  defaultCurrency: string;
  validityDays: number;
  originCountry: string;
  documentDefaults: DocumentSectionContent;
  issuerLegalName: string;
  issuerAddress: string;
  tradeLicense: string;
  trn: string;
  trnLabel: string;
  website: string;
  billingEmail: string;
  phone: string;
  tagline: string;
  manufacturingFacilityLabel: string;
  commercialSummaryText: string;
  commercialOfferNote: string;
  bankDetailsText: string;
  standardTermsText: string;
  acceptanceBoilerplate: string;
  offerIntroHtml: string;
};

export type QuotationPdfContext = {
  lead: Lead;
  quotation: QuotationRowWithLines;
  /** Resolved PDF content: quotation snapshot + bank/terms fallback. */
  company: QuotationPdfCompanyContent;
  preparer: { name: string; jobTitle: string };
};

export class QuotationPdfError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "QuotationPdfError";
  }
}

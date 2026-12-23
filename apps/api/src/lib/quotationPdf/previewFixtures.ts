import type { Lead } from "@prisma/client";
import {
  DEFAULT_ACCEPTANCE_BOILERPLATE,
  DEFAULT_BANK_DETAILS_TEXT,
  DEFAULT_COMMERCIAL_OFFER_NOTE,
  DEFAULT_COMMERCIAL_SUMMARY_TEXT,
  DEFAULT_DOCUMENT_DEFAULTS,
  DEFAULT_ISSUER_PROFILE,
  DEFAULT_STANDARD_TERMS_TEXT,
  INDIA_ISSUER_PROFILE,
} from "../quotationPdfDefaults.js";
import type {
  QuotationPdfCompanyContent,
  QuotationPdfContext,
  QuotationRowWithLines,
} from "./types.js";
import { resolveQuotationPdfContext } from "./context.js";

export type PreviewEntity = "uae" | "india";

const REFERENCE_DATE = new Date("2026-08-14T00:00:00.000Z");

const SHARED_COMMERCIAL_TERMS = {
  paymentTerms:
    "50% advance along with the purchase order; 50% before dispatch. Payment by bank transfer to the account stated below.",
  deliveryTerms:
    "10 weeks from receipt of confirmed purchase order, advance payment, and complete technical clarifications.",
  warrantyTerms:
    "6 (six) months from the date of delivery, covering manufacturing defects only. Warranty terms and the claim procedure are detailed in Clauses 13–15 of the Standard Terms & Conditions.",
  packingTerms:
    "Export-worthy packing (anti-corrosion protection, VCI wrapping, fumigated wooden cases) included unless stated otherwise in Section 3.",
  inspectionTerms:
    "Standard in-house inspection included. Third-party or witnessed inspection available on request at the Purchaser's cost.",
  validityDays: 15,
};

export function referenceLead(): Lead {
  return {
    id: 1,
    entityId: 1,
    companyId: 1,
    leadNumber: "LD-2026-0001",
    customerName: "Mohammed Abdul Basith",
    companyName: "Packaging Products Company",
    companyAddress: "Second Industrial Area Phase – 3, POB 351, Riyadh 11383, KSA",
    city: "Riyadh",
    state: "KSA",
    country: "KSA",
    contactPerson: "Mohammed Abdul Basith",
    contactPersonDesignation: "Procurement Manager",
    email: "b.mohamed@ppcksa.com",
    phone: "+966 11 265 0260",
    website: "",
    industryType: "Packaging",
    reference: "Direct",
    status: "quoted",
    ownerId: 1,
    notes: null,
    nextFollowUpAt: null,
    followUpTimezone: null,
    createdAt: REFERENCE_DATE,
    updatedAt: REFERENCE_DATE,
    openedAt: null,
    lostReason: null,
    lostReasonNotes: null,
    wonAt: null,
    lostAt: null,
    requirementTypes: "[]",
    source: "",
    dealValueMinor: null,
    dealCurrency: null,
  };
}

export function referenceQuotation(entity: PreviewEntity): QuotationRowWithLines {
  const currency = entity === "india" ? "INR" : "USD";
  const incoterms =
    entity === "india"
      ? "Incoterms® 2020: EXW – Bengaluru, India"
      : "Incoterms® 2020: FOB – Nhava Sheva Mumbai\nIncoterms® 2020: DAP – Second Industrial Area Phase – 3, POB 351, Riyadh 11383, KSA\nIncoterms® 2020: CIF – Jeddah Port, Saudi Arabia";

  return {
    id: 1,
    leadId: 1,
    quotationNumber: "TE-QTN-202608-140701",
    revision: 1,
    status: "released",
    currency,
    incoterms,
    validityDays: SHARED_COMMERCIAL_TERMS.validityDays,
    paymentTerms: SHARED_COMMERCIAL_TERMS.paymentTerms,
    deliveryTerms: SHARED_COMMERCIAL_TERMS.deliveryTerms,
    warrantyTerms: SHARED_COMMERCIAL_TERMS.warrantyTerms,
    packingTerms: SHARED_COMMERCIAL_TERMS.packingTerms,
    inspectionTerms: SHARED_COMMERCIAL_TERMS.inspectionTerms,
    originCountry: "India",
    documentContent: DEFAULT_DOCUMENT_DEFAULTS,
    commercialSummaryText: DEFAULT_COMMERCIAL_SUMMARY_TEXT,
    commercialOfferNote: DEFAULT_COMMERCIAL_OFFER_NOTE,
    ...(entity === "india" ? INDIA_ISSUER_PROFILE : DEFAULT_ISSUER_PROFILE),
    subtotal: 22932,
    taxAmount: 0,
    taxPercent: 0,
    grandTotal: 22932,
    subtotalMinor: null,
    taxAmountMinor: null,
    grandTotalMinor: null,
    preparedById: 1,
    releasedAt: REFERENCE_DATE,
    sentAt: REFERENCE_DATE,
    outcomeAt: null,
    outcomeReason: null,
    wizardStep: 0,
    issuingEntityCode: entity,
    trnLabel: "TRN",
    createdAt: REFERENCE_DATE,
    updatedAt: REFERENCE_DATE,
    lineItems: [
      {
        id: 1,
        quotationId: 1,
        sortOrder: 0,
        description:
          "Design & Engineering Charges – 3D Modelling, Drawings, Process Engineering, and Documentation",
        material: "Engineering Services",
        hsnCode: "998399",
        qty: 1,
        unit: "Job",
        unitPrice: 435,
        lineTotal: 435,
        unitPriceMinor: null,
        lineTotalMinor: null,
      },
      {
        id: 2,
        quotationId: 1,
        sortOrder: 1,
        description:
          "Spline Shaft Assembly – H13 Tool Steel, Hardened & Ground, with Keyway and Retaining Features",
        material: "H13 Tool Steel",
        hsnCode: "8483.10.99",
        qty: 2,
        unit: "Sets",
        unitPrice: 2256,
        lineTotal: 4512,
        unitPriceMinor: null,
        lineTotalMinor: null,
      },
      {
        id: 3,
        quotationId: 1,
        sortOrder: 2,
        description:
          "Screw Elements – Total Length 5,600 mm (Bi-Metallic / Tool Steel as per process requirement)",
        material: "A11 Tool Steel",
        hsnCode: "8477.90.00",
        qty: 5600,
        unit: "mm",
        unitPrice: 3.1,
        lineTotal: 17360,
        unitPriceMinor: null,
        lineTotalMinor: null,
      },
      {
        id: 4,
        quotationId: 1,
        sortOrder: 3,
        description: "Installation, Commissioning & Technical Support",
        material: "Engineering Services",
        hsnCode: "SAC 998739",
        qty: 1,
        unit: "Job",
        unitPrice: 550,
        lineTotal: 550,
        unitPriceMinor: null,
        lineTotalMinor: null,
      },
      {
        id: 5,
        quotationId: 1,
        sortOrder: 4,
        description: "Incoterms® 2020: FOB – Nhava Sheva Mumbai",
        material: "",
        hsnCode: "",
        qty: 0,
        unit: "",
        unitPrice: 0,
        lineTotal: 75,
        unitPriceMinor: null,
        lineTotalMinor: null,
      },
      {
        id: 6,
        quotationId: 1,
        sortOrder: 5,
        description:
          "Incoterms® 2020: DAP – Second Industrial Area Phase – 3, POB 351, Riyadh 11383, KSA\nIncoterms® 2020: CIF – Jeddah Port, Saudi Arabia",
        material: "",
        hsnCode: "",
        qty: 0,
        unit: "Refer Separate Document (DAP and CIF Quotes)",
        unitPrice: 0,
        lineTotal: 0,
        unitPriceMinor: null,
        lineTotalMinor: null,
      },
    ],
  };
}

export function uaePdfCompanyContent(): QuotationPdfCompanyContent {
  return {
    ...SHARED_COMMERCIAL_TERMS,
    defaultIncoterms:
      "Incoterms® 2020: FOB – Nhava Sheva Mumbai\nIncoterms® 2020: DAP – Customer site (Refer Attached Quote Document)\nIncoterms® 2020: CIF – Destination port (Refer Attached Quote Document)",
    defaultCurrency: "USD",
    originCountry: "India",
    documentDefaults: DEFAULT_DOCUMENT_DEFAULTS,
    ...DEFAULT_ISSUER_PROFILE,
    trnLabel: "TRN",
    commercialSummaryText: DEFAULT_COMMERCIAL_SUMMARY_TEXT,
    commercialOfferNote: DEFAULT_COMMERCIAL_OFFER_NOTE,
    bankDetailsText: DEFAULT_BANK_DETAILS_TEXT,
    standardTermsText: DEFAULT_STANDARD_TERMS_TEXT,
    acceptanceBoilerplate: DEFAULT_ACCEPTANCE_BOILERPLATE,
    offerIntroHtml: "",
  };
}

export function indiaPdfCompanyContent(): QuotationPdfCompanyContent {
  return {
    ...SHARED_COMMERCIAL_TERMS,
    defaultIncoterms: "Incoterms® 2020: EXW – Bengaluru, India",
    defaultCurrency: "INR",
    originCountry: "India",
    documentDefaults: DEFAULT_DOCUMENT_DEFAULTS,
    ...INDIA_ISSUER_PROFILE,
    trnLabel: "TRN",
    commercialSummaryText: DEFAULT_COMMERCIAL_SUMMARY_TEXT,
    commercialOfferNote: DEFAULT_COMMERCIAL_OFFER_NOTE,
    bankDetailsText: DEFAULT_BANK_DETAILS_TEXT,
    standardTermsText: DEFAULT_STANDARD_TERMS_TEXT,
    acceptanceBoilerplate: DEFAULT_ACCEPTANCE_BOILERPLATE,
    offerIntroHtml: "",
  };
}

export function referencePreparer(): { name: string; jobTitle: string } {
  return { name: "Thejas Dharmaraj", jobTitle: "Business Development Manager" };
}

export function referenceQuotationPdfContext(entity: PreviewEntity): QuotationPdfContext {
  return resolveQuotationPdfContext({
    lead: referenceLead(),
    quotation: referenceQuotation(entity),
    preparer: referencePreparer(),
  });
}

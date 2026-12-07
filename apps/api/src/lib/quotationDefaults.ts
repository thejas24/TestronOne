import type { EntityCode, QuotationEntityDefaults } from "@testron/shared";
import { defaultTaxPercent, ENTITY_CODES, isEntityCode } from "@testron/shared";
import { getEntityByCode, getEntityCodeById } from "./entity.js";
import {
  DEFAULT_COMMERCIAL_OFFER_NOTE,
  DEFAULT_COMMERCIAL_SUMMARY_TEXT,
  DEFAULT_DOCUMENT_DEFAULTS,
  DEFAULT_ISSUER_PROFILE,
  INDIA_ISSUER_PROFILE,
} from "./quotationPdfDefaults.js";

export type { QuotationEntityDefaults };

/** Shared commercial terms — identical on UAE and India seeds today. */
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
  commercialSummaryText: DEFAULT_COMMERCIAL_SUMMARY_TEXT,
  commercialOfferNote: DEFAULT_COMMERCIAL_OFFER_NOTE,
  documentContent: DEFAULT_DOCUMENT_DEFAULTS,
};

const GENERIC_COMMERCIAL = {
  currency: "USD",
  incoterms: "",
  originCountry: "",
};

const COMMERCIAL_BY_CODE: Record<string, typeof GENERIC_COMMERCIAL> = {
  uae: {
    currency: "USD",
    incoterms:
      "Incoterms® 2020: FOB – Nhava Sheva Mumbai\nIncoterms® 2020: DAP – Customer site (Refer Attached Quote Document)\nIncoterms® 2020: CIF – Destination port (Refer Attached Quote Document)",
    originCountry: "United Arab Emirates",
  },
  india: {
    currency: "INR",
    incoterms: "Incoterms® 2020: EXW – Bengaluru, India",
    originCountry: "India",
  },
};

/** Seed source for UAE/India backfill and field-by-field tests. Not the runtime loader. */
export const QUOTATION_ENTITY_DEFAULTS: Record<(typeof ENTITY_CODES)[number], QuotationEntityDefaults> = {
  uae: {
    ...SHARED_COMMERCIAL_TERMS,
    ...DEFAULT_ISSUER_PROFILE,
    trnLabel: "TRN",
    ...COMMERCIAL_BY_CODE.uae,
  },
  india: {
    ...SHARED_COMMERCIAL_TERMS,
    ...INDIA_ISSUER_PROFILE,
    trnLabel: "TRN",
    ...COMMERCIAL_BY_CODE.india,
  },
};

export function quotationDefaultsForEntity(code: EntityCode): QuotationEntityDefaults {
  const entity = getEntityByCode(code);
  if (!entity) {
    throw new Error(`No quotation defaults for entity ${code}`);
  }
  const commercial = COMMERCIAL_BY_CODE[code] ?? GENERIC_COMMERCIAL;
  return {
    ...SHARED_COMMERCIAL_TERMS,
    ...commercial,
    issuerLegalName: entity.legalName || entity.name,
    issuerAddress: entity.address,
    tradeLicense: entity.tradeLicense,
    trn: entity.trn,
    trnLabel: entity.trnLabel || "TRN",
    website: entity.website,
    billingEmail: entity.email,
    phone: entity.phone,
    tagline: DEFAULT_ISSUER_PROFILE.tagline,
    manufacturingFacilityLabel: DEFAULT_ISSUER_PROFILE.manufacturingFacilityLabel,
  };
}

/** Prisma-ready snapshot copied onto a quotation draft from entity code defaults. */
export function quotationDraftSnapshot(defaults: QuotationEntityDefaults, entityCode?: EntityCode) {
  return {
    currency: defaults.currency,
    incoterms: defaults.incoterms,
    validityDays: defaults.validityDays,
    originCountry: defaults.originCountry,
    paymentTerms: defaults.paymentTerms,
    deliveryTerms: defaults.deliveryTerms,
    warrantyTerms: defaults.warrantyTerms,
    packingTerms: defaults.packingTerms,
    inspectionTerms: defaults.inspectionTerms,
    commercialSummaryText: defaults.commercialSummaryText,
    commercialOfferNote: defaults.commercialOfferNote,
    issuerLegalName: defaults.issuerLegalName,
    issuerAddress: defaults.issuerAddress,
    tradeLicense: defaults.tradeLicense,
    trn: defaults.trn,
    trnLabel: defaults.trnLabel,
    website: defaults.website,
    billingEmail: defaults.billingEmail,
    phone: defaults.phone,
    tagline: defaults.tagline,
    manufacturingFacilityLabel: defaults.manufacturingFacilityLabel,
    documentContent: JSON.parse(JSON.stringify(defaults.documentContent)),
    taxPercent: defaultTaxPercent(entityCode ?? (defaults.originCountry === "India" ? "india" : "uae")),
  };
}

export function entityCodeById(entityId: number): EntityCode {
  const code = getEntityCodeById(entityId);
  if (!code || !isEntityCode(code)) {
    throw new Error(`Unknown entity id ${entityId}`);
  }
  return code;
}

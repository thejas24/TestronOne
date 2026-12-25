/**
 * SPEC-0019-ADD-001: master lists managed on the Masters page. Organisation-wide values
 * (MasterList rows with entityId null). Codes are permanent; labels can be renamed.
 */
export const MASTER_LIST_CATEGORIES = ["industry", "companyClassification", "leadSource", "lostReason", "registrationType", "make", "productCategory"] as const;
export type MasterListCategory = (typeof MASTER_LIST_CATEGORIES)[number];

export const MASTER_LIST_LABELS: Record<MasterListCategory, string> = {
  industry: "Industry",
  companyClassification: "Company classification",
  leadSource: "Lead source",
  lostReason: "Lost reason",
  registrationType: "Registration Types",
  make: "Makes",
  productCategory: "Product categories",
};

/** SPEC-0019-ADD-002: lists whose values may carry a country (kept in MasterList.metadata). Empty country = any country. */
export const COUNTRY_TAGGED_LISTS: readonly MasterListCategory[] = ["registrationType"];

export function isMasterListCategory(value: string): value is MasterListCategory {
  return (MASTER_LIST_CATEGORIES as readonly string[]).includes(value);
}

export type MasterListValue = { code: string; label: string; sortOrder: number; active: boolean; /** Country-tagged lists only; "" = any country. */ country?: string };

/** Source given automatically to a lead qualified from a website enquiry. */
export const WEBSITE_LEAD_SOURCE = "website";

/** Starting values approved by the owner on 2026-12-23 (SPEC-0019-OQ-001). Seeded once, missing rows only. */
export const MASTER_LIST_STARTER_VALUES: Record<MasterListCategory, ReadonlyArray<{ code: string; label: string; country?: string }>> = {
  industry: [
    { code: "plastics_compounding", label: "Plastics compounding" },
    { code: "masterbatch", label: "Masterbatch" },
    { code: "pipe_profile_extrusion", label: "Pipe and profile extrusion" },
    { code: "film_sheet", label: "Film and sheet" },
    { code: "recycling", label: "Recycling" },
    { code: "cable_wire", label: "Cable and wire" },
    { code: "packaging", label: "Packaging" },
    { code: "automotive", label: "Automotive" },
    { code: "chemicals", label: "Chemicals" },
    { code: "food_pharma", label: "Food and pharma" },
    { code: "research_education", label: "Research and education" },
    { code: "other", label: "Other" },
  ],
  companyClassification: [
    { code: "prospect", label: "Prospect" },
    { code: "customer", label: "Customer" },
    { code: "distributor", label: "Distributor" },
    { code: "oem", label: "OEM" },
    { code: "consultant", label: "Consultant" },
    { code: "supplier", label: "Supplier" },
    { code: "other", label: "Other" },
  ],
  leadSource: [
    { code: "website", label: "Website" },
    { code: "email", label: "Email" },
    { code: "phone", label: "Phone" },
    { code: "exhibition", label: "Exhibition or trade fair" },
    { code: "referral", label: "Referral" },
    { code: "existing_customer", label: "Existing customer" },
    { code: "distributor_agent", label: "Distributor or agent" },
    { code: "social", label: "LinkedIn or social media" },
    { code: "other", label: "Other" },
  ],
  lostReason: [
    { code: "competitor", label: "Competitor" },
    { code: "budget", label: "Budget" },
    { code: "no_response", label: "No response" },
    { code: "timing", label: "Timing" },
    { code: "other", label: "Other" },
    { code: "requirements_not_met", label: "Requirements not met" },
    { code: "project_cancelled", label: "Project cancelled" },
  ],
  // SPEC-0019-ADD-002 (owner 2026-12-23). Country-tagged; no country = any country.
  registrationType: [
    { code: "uae_trn", label: "TRN", country: "United Arab Emirates" },
    { code: "uae_trade_licence", label: "Trade Licence No", country: "United Arab Emirates" },
    { code: "in_gstin", label: "GSTIN (GST No)", country: "India" },
    { code: "in_pan", label: "PAN", country: "India" },
    { code: "in_cin", label: "CIN", country: "India" },
    { code: "sa_vat", label: "VAT No", country: "Saudi Arabia" },
    { code: "sa_cr", label: "CR No", country: "Saudi Arabia" },
    { code: "om_vat", label: "VAT No", country: "Oman" },
    { code: "om_cr", label: "CR No", country: "Oman" },
    { code: "qa_cr", label: "CR No", country: "Qatar" },
    { code: "tax_no", label: "Tax / VAT No" },
    { code: "company_reg_no", label: "Company Registration No" },
  ],
  // SPEC-0019-ADD-005: filled in by the owner (no starting values invented).
  make: [],
  productCategory: [],
};

/** Label for a stored code: the list label when known, else the fixed lost-reason label, else the code. */
export function masterLabel(values: readonly MasterListValue[] | undefined, code: string, fallback?: Record<string, string>): string {
  if (!code) return "";
  return values?.find((v) => v.code === code)?.label ?? fallback?.[code] ?? code;
}

/** Entity settings shown on the Masters page (EntityConfiguration). */
export type EntitySettings = {
  entityId: number;
  baseCurrency: string;
  timezone: string;
  financialYearStartMonth: number | null;
  defaultPaymentTerms: string;
  defaultDeliveryTerms: string;
  defaultWarrantyTerms: string;
  version: number;
  lastChangedAt: string | null;
  lastChangedBy: string | null;
};

export type NumberingRow = {
  documentType: string;
  prefix: string;
  suffix: string;
  padding: number;
  version: number;
  nextNumber: number;
  preview: string;
  /** SPEC-0018-ADD-001: the current period of a yearly or monthly series ("" when continuous). */
  periodKey: string;
};

export type CountryRow = { name: string; entityCode: string | null };
export type CountryMismatch = { kind: "company" | "lead" | "enquiry"; id: number; label: string; country: string };

/**
 * SPEC-0019-ADD-001: master lists managed on the Masters page. Organisation-wide values
 * (MasterList rows with entityId null). Codes are permanent; labels can be renamed.
 */
export const MASTER_LIST_CATEGORIES = ["industry", "companyClassification", "leadSource", "lostReason"] as const;
export type MasterListCategory = (typeof MASTER_LIST_CATEGORIES)[number];

export const MASTER_LIST_LABELS: Record<MasterListCategory, string> = {
  industry: "Industry",
  companyClassification: "Company classification",
  leadSource: "Lead source",
  lostReason: "Lost reason",
};

export function isMasterListCategory(value: string): value is MasterListCategory {
  return (MASTER_LIST_CATEGORIES as readonly string[]).includes(value);
}

export type MasterListValue = { code: string; label: string; sortOrder: number; active: boolean };

/** Source given automatically to a lead qualified from a website enquiry. */
export const WEBSITE_LEAD_SOURCE = "website";

/** Starting values approved by the owner on 2026-12-23 (SPEC-0019-OQ-001). Seeded once, missing rows only. */
export const MASTER_LIST_STARTER_VALUES: Record<MasterListCategory, ReadonlyArray<{ code: string; label: string }>> = {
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
};

export type CountryRow = { name: string; entityCode: string | null };
export type CountryMismatch = { kind: "company" | "lead" | "enquiry"; id: number; label: string; country: string };

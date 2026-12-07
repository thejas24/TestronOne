export const QUOTATION_SHEET_IDS = [
  "cover",
  "company_profile",
  "customer_quote",
  "commercial_offer",
  "commercial_terms",
  "why_testron",
  "standard_terms",
  "acceptance",
] as const;
export type QuotationSheetId = (typeof QUOTATION_SHEET_IDS)[number];

export const QUOTATION_HEADING_SOURCES = ["lead", "system", "template", "snapshot"] as const;
export type QuotationHeadingSource = (typeof QUOTATION_HEADING_SOURCES)[number];

export const QUOTATION_HEADING_MODES = ["hidden", "readonly", "editable"] as const;
export type QuotationHeadingMode = (typeof QUOTATION_HEADING_MODES)[number];

export function isQuotationHeadingMode(value: string): value is QuotationHeadingMode {
  return (QUOTATION_HEADING_MODES as readonly string[]).includes(value);
}

export function isQuotationHeadingSource(value: string): value is QuotationHeadingSource {
  return (QUOTATION_HEADING_SOURCES as readonly string[]).includes(value);
}

/** Every heading source can use hidden, show as-is, or show editable in the marker. */
export const HEADING_MODES_BY_SOURCE: Record<QuotationHeadingSource, readonly QuotationHeadingMode[]> =
  {
    lead: QUOTATION_HEADING_MODES,
    system: QUOTATION_HEADING_MODES,
    template: QUOTATION_HEADING_MODES,
    snapshot: QUOTATION_HEADING_MODES,
  };

export function headingModeAllowed(
  source: QuotationHeadingSource,
  mode: QuotationHeadingMode,
): boolean {
  return HEADING_MODES_BY_SOURCE[source].includes(mode);
}

export function assertHeadingMode(
  source: QuotationHeadingSource,
  mode: QuotationHeadingMode,
): void {
  if (!headingModeAllowed(source, mode)) {
    throw new Error(`Heading source "${source}" cannot use mode "${mode}".`);
  }
}

export type QuotationSheetHeading = {
  id: string;
  label: string;
  source: QuotationHeadingSource;
  /** Wizard behaviour that matches the Phase 30 field-group steps. */
  phase30Mode: QuotationHeadingMode;
};

export type QuotationSheetDef = {
  id: QuotationSheetId;
  page: number;
  title: string;
  shortTitle: string;
  headings: QuotationSheetHeading[];
};

function heading(
  id: string,
  label: string,
  source: QuotationHeadingSource,
  phase30Mode: QuotationHeadingMode,
): QuotationSheetHeading {
  assertHeadingMode(source, phase30Mode);
  return { id, label, source, phase30Mode };
}

/**
 * One row per visible PDF heading / block on the signed-off 8 sheets.
 * Modes describe wizard visibility, not whether the PDF prints the block.
 */
export const QUOTATION_SHEETS: QuotationSheetDef[] = [
  {
    id: "cover",
    page: 1,
    title: "Cover",
    shortTitle: "Cover",
    headings: [
      heading("cover.title", "QUOTATION title", "template", "hidden"),
      heading("cover.tagline", "Tagline", "snapshot", "hidden"),
      heading("cover.preparedFor", "Prepared For", "lead", "hidden"),
      heading("cover.quotationNumber", "Quotation Number", "system", "hidden"),
      heading("cover.date", "Date", "system", "hidden"),
      heading("cover.preparedBy", "Prepared By", "system", "hidden"),
      heading("cover.reference", "Reference", "lead", "hidden"),
      heading("cover.issuerLegalName", "Issuer legal name", "snapshot", "hidden"),
      heading("cover.issuerAddress", "Issuer address", "snapshot", "hidden"),
      heading("cover.tradeLicenseTrn", "Trade license / TRN", "snapshot", "hidden"),
      heading("cover.contacts", "Website / billing email / phone", "snapshot", "hidden"),
      heading("cover.confidential", "CONFIDENTIAL", "template", "hidden"),
    ],
  },
  {
    id: "company_profile",
    page: 2,
    title: "Company Profile",
    shortTitle: "Profile",
    headings: [
      heading("profile.about", "About Testron Engineering", "snapshot", "editable"),
      heading("profile.mission", "Mission", "snapshot", "editable"),
      heading("profile.vision", "Vision", "snapshot", "editable"),
      heading("profile.coreCompetencies", "Core Competencies", "snapshot", "editable"),
      heading("profile.manufacturingFacility", "Manufacturing Facility & Global Support", "snapshot", "editable"),
      heading("profile.industriesServed", "Industries Served", "snapshot", "editable"),
    ],
  },
  {
    id: "customer_quote",
    page: 3,
    title: "Customer Details & Quotation Information",
    shortTitle: "Quote info",
    headings: [
      heading("customer.companyName", "Customer Name", "lead", "readonly"),
      heading("customer.address", "Address", "lead", "readonly"),
      heading("customer.contactPerson", "Contact Person", "lead", "readonly"),
      heading("customer.emailPhone", "Email / Phone", "lead", "readonly"),
      heading("customer.reference", "Reference", "lead", "readonly"),
      heading("quote.quotationNumber", "Quotation Number", "system", "readonly"),
      heading("quote.quotationDate", "Quotation Date", "system", "readonly"),
      heading("quote.preparedBy", "Prepared By", "system", "readonly"),
      heading("quote.validity", "Validity", "snapshot", "editable"),
      heading("quote.currency", "Currency", "snapshot", "hidden"),
      heading("quote.incoterms", "Incoterms", "snapshot", "editable"),
      heading("quote.originCountry", "Country of Origin", "snapshot", "editable"),
      heading("quote.commercialSummary", "Commercial Summary", "snapshot", "editable"),
      heading("issuer.legalName", "Issuer legal name", "snapshot", "editable"),
      heading("issuer.tagline", "Tagline", "snapshot", "editable"),
      heading("issuer.address", "Issuer address", "snapshot", "editable"),
      heading("issuer.tradeLicense", "Trade license", "snapshot", "editable"),
      heading("issuer.trn", "TRN", "snapshot", "editable"),
      heading("issuer.website", "Website", "snapshot", "editable"),
      heading("issuer.billingEmail", "Billing email", "snapshot", "editable"),
      heading("issuer.phone", "Phone", "snapshot", "editable"),
      heading("issuer.manufacturingFacilityLabel", "Manufacturing facility label (footer)", "snapshot", "editable"),
    ],
  },
  {
    id: "commercial_offer",
    page: 4,
    title: "Commercial Offer",
    shortTitle: "Offer",
    headings: [
      heading("offer.intro", "Offer intro", "template", "hidden"),
      heading("offer.lineItems", "Line items", "snapshot", "editable"),
      heading("offer.currency", "Currency", "snapshot", "editable"),
      heading("offer.tax", "Tax %", "snapshot", "editable"),
      heading("offer.subtotal", "Subtotal", "system", "readonly"),
      heading("offer.grandTotal", "Grand total", "system", "readonly"),
      heading("offer.note", "Commercial offer note", "snapshot", "editable"),
    ],
  },
  {
    id: "commercial_terms",
    page: 5,
    title: "Commercial Terms",
    shortTitle: "Terms",
    headings: [
      heading("terms.delivery", "Delivery", "snapshot", "editable"),
      heading("terms.payment", "Payment Terms", "snapshot", "editable"),
      heading("terms.warranty", "Warranty", "snapshot", "editable"),
      heading("terms.packing", "Packing", "snapshot", "editable"),
      heading("terms.inspection", "Inspection", "snapshot", "editable"),
      heading("terms.incoterms", "Incoterms", "snapshot", "hidden"),
      heading("terms.originCountry", "Country of Origin", "snapshot", "hidden"),
      heading("terms.validity", "Validity", "snapshot", "hidden"),
      heading("terms.bankDetails", "Bank Details", "template", "hidden"),
    ],
  },
  {
    id: "why_testron",
    page: 6,
    title: "Why Testron Engineering",
    shortTitle: "Why Testron",
    headings: [
      heading("why.cards", "Why Testron cards", "snapshot", "editable"),
      heading("why.introClauses", "Standard Terms text", "template", "hidden"),
    ],
  },
  {
    id: "standard_terms",
    page: 7,
    title: "Standard Terms & Conditions",
    shortTitle: "Terms",
    headings: [
      heading("terms.middleClauses", "Standard Terms text (continued)", "template", "hidden"),
    ],
  },
  {
    id: "acceptance",
    page: 8,
    title: "Acceptance",
    shortTitle: "Acceptance",
    headings: [
      heading("terms.finalClause", "Standard Terms text (final clauses)", "template", "hidden"),
      heading("acceptance.boilerplate", "Acceptance boilerplate", "template", "hidden"),
      heading("acceptance.forIssuer", "For issuer (signature)", "system", "hidden"),
      heading("acceptance.acceptedBy", "Accepted by", "lead", "hidden"),
    ],
  },
];

export function listQuotationHeadings(): QuotationSheetHeading[] {
  return QUOTATION_SHEETS.flatMap((sheet) => sheet.headings);
}

export function quotationHeadingById(id: string): QuotationSheetHeading | undefined {
  return listQuotationHeadings().find((heading) => heading.id === id);
}

export function quotationSheetById(id: QuotationSheetId): QuotationSheetDef | undefined {
  return QUOTATION_SHEETS.find((sheet) => sheet.id === id);
}

export function phase30DefaultHeadingModes(): Record<string, QuotationHeadingMode> {
  return Object.fromEntries(
    listQuotationHeadings().map((heading) => [heading.id, heading.phase30Mode]),
  );
}

export function validateQuotationSheetCatalog(): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  const sheetIds = new Set<string>();

  if (QUOTATION_SHEETS.length !== QUOTATION_SHEET_IDS.length) {
    errors.push("QUOTATION_SHEETS does not list every QUOTATION_SHEET_IDS value.");
  }

  for (const sheet of QUOTATION_SHEETS) {
    if (sheetIds.has(sheet.id)) {
      errors.push(`Duplicate sheet id ${sheet.id}.`);
    }
    sheetIds.add(sheet.id);
    if (!QUOTATION_SHEET_IDS.includes(sheet.id)) {
      errors.push(`Unknown sheet id ${sheet.id}.`);
    }
    if (sheet.headings.length === 0) {
      errors.push(`Sheet ${sheet.id} has no headings.`);
    }
    for (const row of sheet.headings) {
      if (ids.has(row.id)) {
        errors.push(`Duplicate heading id ${row.id}.`);
      }
      ids.add(row.id);
      if (!headingModeAllowed(row.source, row.phase30Mode)) {
        errors.push(`Heading ${row.id} uses mode ${row.phase30Mode} with source ${row.source}.`);
      }
    }
  }

  for (const expected of QUOTATION_SHEET_IDS) {
    if (!sheetIds.has(expected)) {
      errors.push(`Missing sheet ${expected}.`);
    }
  }

  return errors;
}

export function validateHeadingModeMap(
  modes: Record<string, QuotationHeadingMode>,
): string[] {
  const errors: string[] = [];
  const headings = listQuotationHeadings();
  const known = new Set(headings.map((row) => row.id));

  for (const row of headings) {
    const mode = modes[row.id];
    if (mode == null) {
      errors.push(`Missing mode for heading ${row.id}.`);
      continue;
    }
    if (!headingModeAllowed(row.source, mode)) {
      errors.push(`Heading ${row.id} cannot use mode ${mode}.`);
    }
  }

  for (const id of Object.keys(modes)) {
    if (!known.has(id)) {
      errors.push(`Unknown heading id ${id}.`);
    }
  }

  return errors;
}

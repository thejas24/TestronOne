import {
  phase30DefaultHeadingModes,
  quotationHeadingById,
  quotationSheetById,
  QUOTATION_SHEETS,
  type QuotationHeadingMode,
  type QuotationSheetId,
} from "./quotationSheetCatalog.js";

export type WizardVisibleStepKind = "entity" | "sheet" | "review";

export type WizardVisibleStep = {
  index: number;
  kind: WizardVisibleStepKind;
  title: string;
  shortTitle: string;
  sheetId?: QuotationSheetId;
};

export type QuotationScalarFormKey =
  | "paymentTerms"
  | "deliveryTerms"
  | "warrantyTerms"
  | "packingTerms"
  | "inspectionTerms"
  | "incoterms"
  | "currency"
  | "validityDays"
  | "originCountry"
  | "taxAmount"
  | "commercialSummaryText"
  | "commercialOfferNote"
  | "issuerLegalName"
  | "issuerAddress"
  | "tradeLicense"
  | "trn"
  | "website"
  | "billingEmail"
  | "phone"
  | "tagline"
  | "manufacturingFacilityLabel";

export type QuotationDocumentFormKey =
  | "companyProfileAbout"
  | "companyProfileMission"
  | "companyProfileVision"
  | "coreCompetencies"
  | "manufacturingFacility"
  | "industriesServed"
  | "whyTestronPoints"
  | "whyTestronItems"
  | "bankDetailsText"
  | "standardTermsText"
  | "acceptanceBoilerplate"
  | "offerIntroHtml"
  | "confidentialNotice";

export type QuotationHeadingBinding =
  | { kind: "scalar"; key: QuotationScalarFormKey }
  | { kind: "document"; key: QuotationDocumentFormKey }
  | { kind: "lineItems" }
  | { kind: "whyTestron" }
  | { kind: "headingOverride"; headingId: string }
  | { kind: "quotationNumber" }
  | { kind: "subtotal" }
  | { kind: "grandTotal" };

/** Maps catalog heading ids to wizard form fields or display-only kinds. */
export const QUOTATION_HEADING_BINDINGS: Record<string, QuotationHeadingBinding> = {
  "cover.title": { kind: "headingOverride", headingId: "cover.title" },
  "cover.tagline": { kind: "scalar", key: "tagline" },
  "cover.preparedFor": { kind: "headingOverride", headingId: "cover.preparedFor" },
  "cover.quotationNumber": { kind: "quotationNumber" },
  "cover.date": { kind: "headingOverride", headingId: "cover.date" },
  "cover.preparedBy": { kind: "headingOverride", headingId: "cover.preparedBy" },
  "cover.reference": { kind: "headingOverride", headingId: "cover.reference" },
  "cover.issuerLegalName": { kind: "scalar", key: "issuerLegalName" },
  "cover.issuerAddress": { kind: "scalar", key: "issuerAddress" },
  "cover.tradeLicenseTrn": { kind: "scalar", key: "tradeLicense" },
  "cover.contacts": { kind: "scalar", key: "website" },
  "cover.confidential": { kind: "document", key: "confidentialNotice" },
  "profile.about": { kind: "document", key: "companyProfileAbout" },
  "profile.mission": { kind: "document", key: "companyProfileMission" },
  "profile.vision": { kind: "document", key: "companyProfileVision" },
  "profile.coreCompetencies": { kind: "document", key: "coreCompetencies" },
  "profile.manufacturingFacility": { kind: "document", key: "manufacturingFacility" },
  "profile.industriesServed": { kind: "document", key: "industriesServed" },
  "customer.companyName": { kind: "headingOverride", headingId: "customer.companyName" },
  "customer.address": { kind: "headingOverride", headingId: "customer.address" },
  "customer.contactPerson": { kind: "headingOverride", headingId: "customer.contactPerson" },
  "customer.emailPhone": { kind: "headingOverride", headingId: "customer.emailPhone" },
  "customer.reference": { kind: "headingOverride", headingId: "customer.reference" },
  "quote.quotationNumber": { kind: "quotationNumber" },
  "quote.quotationDate": { kind: "headingOverride", headingId: "quote.quotationDate" },
  "quote.preparedBy": { kind: "headingOverride", headingId: "quote.preparedBy" },
  "quote.validity": { kind: "scalar", key: "validityDays" },
  "quote.currency": { kind: "scalar", key: "currency" },
  "quote.incoterms": { kind: "scalar", key: "incoterms" },
  "quote.originCountry": { kind: "scalar", key: "originCountry" },
  "quote.commercialSummary": { kind: "scalar", key: "commercialSummaryText" },
  "issuer.legalName": { kind: "scalar", key: "issuerLegalName" },
  "issuer.tagline": { kind: "scalar", key: "tagline" },
  "issuer.address": { kind: "scalar", key: "issuerAddress" },
  "issuer.tradeLicense": { kind: "scalar", key: "tradeLicense" },
  "issuer.trn": { kind: "scalar", key: "trn" },
  "issuer.website": { kind: "scalar", key: "website" },
  "issuer.billingEmail": { kind: "scalar", key: "billingEmail" },
  "issuer.phone": { kind: "scalar", key: "phone" },
  "issuer.manufacturingFacilityLabel": { kind: "scalar", key: "manufacturingFacilityLabel" },
  "offer.intro": { kind: "document", key: "offerIntroHtml" },
  "offer.lineItems": { kind: "lineItems" },
  "offer.currency": { kind: "scalar", key: "currency" },
  "offer.tax": { kind: "scalar", key: "taxAmount" },
  "offer.subtotal": { kind: "subtotal" },
  "offer.grandTotal": { kind: "grandTotal" },
  "offer.note": { kind: "scalar", key: "commercialOfferNote" },
  "terms.delivery": { kind: "scalar", key: "deliveryTerms" },
  "terms.payment": { kind: "scalar", key: "paymentTerms" },
  "terms.warranty": { kind: "scalar", key: "warrantyTerms" },
  "terms.packing": { kind: "scalar", key: "packingTerms" },
  "terms.inspection": { kind: "scalar", key: "inspectionTerms" },
  "terms.incoterms": { kind: "scalar", key: "incoterms" },
  "terms.originCountry": { kind: "scalar", key: "originCountry" },
  "terms.validity": { kind: "scalar", key: "validityDays" },
  "terms.bankDetails": { kind: "document", key: "bankDetailsText" },
  "why.cards": { kind: "whyTestron" },
  "why.introClauses": { kind: "document", key: "standardTermsText" },
  "terms.middleClauses": { kind: "document", key: "standardTermsText" },
  "terms.finalClause": { kind: "document", key: "standardTermsText" },
  "acceptance.boilerplate": { kind: "document", key: "acceptanceBoilerplate" },
  "acceptance.forIssuer": { kind: "headingOverride", headingId: "acceptance.forIssuer" },
  "acceptance.acceptedBy": { kind: "headingOverride", headingId: "acceptance.acceptedBy" },
};

export function headingModeForLayout(
  layout: Record<string, QuotationHeadingMode>,
  headingId: string,
): QuotationHeadingMode {
  const stored = layout[headingId];
  if (stored) {
    return stored;
  }
  const heading = quotationHeadingById(headingId);
  return heading?.phase30Mode ?? "hidden";
}

export function headingIsShown(
  layout: Record<string, QuotationHeadingMode>,
  headingId: string,
): boolean {
  return headingModeForLayout(layout, headingId) !== "hidden";
}

export function headingIsEditable(
  layout: Record<string, QuotationHeadingMode>,
  headingId: string,
): boolean {
  return headingModeForLayout(layout, headingId) === "editable";
}

export function sheetHasShownHeading(
  sheetId: QuotationSheetId,
  layout: Record<string, QuotationHeadingMode>,
): boolean {
  const sheet = quotationSheetById(sheetId);
  if (!sheet) {
    return false;
  }
  return sheet.headings.some((row) => headingIsShown(layout, row.id));
}

export function editableHeadingIdsForSheet(
  sheetId: QuotationSheetId,
  layout: Record<string, QuotationHeadingMode>,
): string[] {
  const sheet = quotationSheetById(sheetId);
  if (!sheet) {
    return [];
  }
  return sheet.headings
    .filter((row) => headingIsEditable(layout, row.id))
    .map((row) => row.id);
}

export function buildWizardVisibleSteps(
  layout: Record<string, QuotationHeadingMode>,
  includeEntityStep: boolean,
): WizardVisibleStep[] {
  const steps: WizardVisibleStep[] = [];
  let index = 0;

  if (includeEntityStep) {
    steps.push({
      index,
      kind: "entity",
      title: "Issuing entity",
      shortTitle: "Entity",
    });
    index += 1;
  }

  for (const sheet of QUOTATION_SHEETS) {
    if (!sheetHasShownHeading(sheet.id, layout)) {
      continue;
    }
    steps.push({
      index,
      kind: "sheet",
      sheetId: sheet.id,
      title: sheet.title,
      shortTitle: sheet.shortTitle,
    });
    index += 1;
  }

  steps.push({
    index,
    kind: "review",
    title: "Review and create",
    shortTitle: "Review",
  });

  return steps;
}

export function reviewWizardStepIndex(steps: WizardVisibleStep[]): number {
  const review = steps.find((row) => row.kind === "review");
  return review?.index ?? Math.max(0, steps.length - 1);
}

export function resumeWizardStepIndex(
  wizardStep: number,
  steps: WizardVisibleStep[],
): number {
  const maxIndex = reviewWizardStepIndex(steps);
  if (!Number.isFinite(wizardStep)) {
    return 0;
  }
  return Math.min(Math.max(Math.trunc(wizardStep), 0), maxIndex);
}

/** First wizard step to show when opening a draft quotation. */
export function wizardStepOnOpen(
  wizardStep: number,
  steps: WizardVisibleStep[],
  leadStatus: string,
  quotationStatus: string,
  issuingEntityCode?: string,
): number {
  if (leadStatus === "quotation" && quotationStatus === "draft" && steps.length > 0) {
    const entityStep = steps.find((row) => row.kind === "entity");
    if (entityStep && !issuingEntityCode) {
      return entityStep.index;
    }
    return resumeWizardStepIndex(wizardStep, steps);
  }
  return resumeWizardStepIndex(wizardStep, steps);
}

export function canVisitWizardStepIndex(
  targetIndex: number,
  wizardStep: number,
): boolean {
  const maxReachable = Math.max(wizardStep, 0);
  return targetIndex <= maxReachable;
}

type LegacyWizardTarget = "entity" | "review" | QuotationSheetId;

function legacyWizardTarget(
  legacyStep: number,
  includeEntityStep: boolean,
): LegacyWizardTarget {
  if (includeEntityStep) {
    switch (legacyStep) {
      case 0:
        return "entity";
      case 1:
        return "commercial_offer";
      case 2:
        return "customer_quote";
      case 3:
        return "commercial_terms";
      case 4:
        return "company_profile";
      default:
        return "review";
    }
  }

  switch (legacyStep) {
    case 0:
    case 1:
      return "commercial_offer";
    case 2:
      return "customer_quote";
    case 3:
      return "commercial_terms";
    case 4:
      return "company_profile";
    default:
      return "review";
  }
}

/** Remap Phase 30 fixed step numbers (0–5) onto the layout-driven visible step list. */
export function mapLegacyWizardStep(
  legacyStep: number,
  layout: Record<string, QuotationHeadingMode>,
  includeEntityStep: boolean,
): number {
  if (legacyStep > 5) {
    const steps = buildWizardVisibleSteps(layout, includeEntityStep);
    return resumeWizardStepIndex(legacyStep, steps);
  }

  const target = legacyWizardTarget(legacyStep, includeEntityStep);
  const steps = buildWizardVisibleSteps(layout, includeEntityStep);

  if (target === "entity") {
    const entityIndex = steps.find((row) => row.kind === "entity")?.index;
    return entityIndex ?? 0;
  }

  if (target === "review") {
    return reviewWizardStepIndex(steps);
  }

  const sheetIndex = steps.find((row) => row.kind === "sheet" && row.sheetId === target)?.index;
  if (sheetIndex != null) {
    return sheetIndex;
  }

  return resumeWizardStepIndex(legacyStep, steps);
}

export function defaultWizardVisibleSteps(includeEntityStep: boolean): WizardVisibleStep[] {
  return buildWizardVisibleSteps(phase30DefaultHeadingModes(), includeEntityStep);
}

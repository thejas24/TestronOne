import type { QuotationWizardTemplateDefaults } from "@testron/shared";
import { getEntityByCode } from "./entity.js";
import {
  DEFAULT_ACCEPTANCE_BOILERPLATE,
  DEFAULT_BANK_DETAILS_TEXT,
  DEFAULT_STANDARD_TERMS_TEXT,
} from "./quotationPdfDefaults.js";

export function wizardTemplateDefaults(
  currency: string,
  issuingEntityCode?: string,
): QuotationWizardTemplateDefaults {
  const c = currency.trim() || "USD";
  const entity = issuingEntityCode ? getEntityByCode(issuingEntityCode) : undefined;
  return {
    coverTitle: "QUOTATION",
    confidentialNotice: "CONFIDENTIAL",
    bankDetailsText: entity?.bankDetailsText?.trim() || DEFAULT_BANK_DETAILS_TEXT,
    standardTermsText: entity?.standardTermsText?.trim() || DEFAULT_STANDARD_TERMS_TEXT,
    acceptanceBoilerplate: DEFAULT_ACCEPTANCE_BOILERPLATE,
    offerIntroHtml: `The following prices are quoted in ${c} on FOB basis. For DAP and CIF refer the separate document attached. Prices are exclusive of taxes and duties applicable in the country of destination.`,
  };
}

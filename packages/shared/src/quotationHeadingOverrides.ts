import type { DocumentSectionContent } from "./index.js";

/** Per-quotation display overrides keyed by catalog heading id (this lead only). */
export type QuotationHeadingOverrides = Record<string, string>;

export function getHeadingOverride(
  documentContent: DocumentSectionContent,
  headingId: string,
): string | undefined {
  const value = documentContent.headingOverrides?.[headingId]?.trim();
  return value || undefined;
}

export function effectiveHeadingText(
  documentContent: DocumentSectionContent,
  headingId: string,
  defaultText: string,
): string {
  const override = getHeadingOverride(documentContent, headingId);
  return override ?? defaultText;
}

export function mergeHeadingOverrides(
  existing: QuotationHeadingOverrides | undefined,
  patch: QuotationHeadingOverrides | undefined,
): QuotationHeadingOverrides | undefined {
  if (!patch || Object.keys(patch).length === 0) {
    return existing;
  }
  return { ...(existing ?? {}), ...patch };
}

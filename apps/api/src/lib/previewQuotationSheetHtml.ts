import { buildQuotationHtml } from "./quotationPdf/buildQuotationHtml.js";
import { measureTermsLayout } from "./quotationPdf/measureTermsLayout.js";
import {
  referenceQuotationPdfContext,
  type PreviewEntity,
} from "./quotationPdf/previewFixtures.js";

export function parsePreviewEntity(value: unknown): PreviewEntity | null {
  if (typeof value !== "string") {
    return null;
  }
  const code = value.trim().toLowerCase();
  if (code === "uae" || code === "india") {
    return code;
  }
  return null;
}

export async function buildReferenceQuotationPreviewHtml(
  entity: PreviewEntity,
): Promise<string> {
  const ctx = referenceQuotationPdfContext(entity);
  const metrics = await measureTermsLayout(ctx);
  return buildQuotationHtml(ctx, metrics);
}

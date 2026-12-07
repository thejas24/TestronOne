import type { Lead } from "@prisma/client";
import { resolveQuotationPdfContext } from "./quotationPdf/context.js";
import { buildQuotationHtml } from "./quotationPdf/buildQuotationHtml.js";
import { renderHtmlToPdf } from "./quotationPdf/htmlRenderer.js";
import { measureTermsLayout } from "./quotationPdf/measureTermsLayout.js";
import { QuotationPdfError, type QuotationRowWithLines } from "./quotationPdf/types.js";

export { QuotationPdfError };

export async function generateQuotationPdf(
  lead: Lead,
  quotation: QuotationRowWithLines,
  preparer: { name: string; jobTitle: string },
): Promise<Buffer> {
  const ctx = resolveQuotationPdfContext({ lead, quotation, preparer });
  const metrics = await measureTermsLayout(ctx);
  const html = buildQuotationHtml(ctx, metrics);
  return renderHtmlToPdf(html);
}

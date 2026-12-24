import type { Page } from "puppeteer-core";
import { layoutQuotePages, QUOTE_PAGE_CSS, type QuotePageSpec } from "@testron/shared/quotation";
import { withPdfPage } from "./htmlRenderer.js";
import { QuotationPdfError } from "./types.js";

/**
 * SPEC-0005-ADD-002: prints a quotation. The page spec (shared buildQuotePages) is laid out by the
 * same layoutQuotePages the wizard preview uses, run inside the print browser, then printed to A4.
 *
 * Nothing is fetched while printing: every request except inline data: URIs is aborted, the tab is
 * offline, and a Content-Security-Policy allows only inline styles and data: images and fonts.
 * The page holds no script of its own; all text in the spec is escaped by buildQuotePages.
 */
const LAYOUT_SOURCE = layoutQuotePages.toString();

const escapeTitle = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function quotePrintHtml(title: string): string {
  return (
    `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">` +
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'">` +
    `<title>${escapeTitle(title)}</title><style>${QUOTE_PAGE_CSS}</style></head>` +
    `<body><div class="pages" id="pages"></div><div id="probe" aria-hidden="true" style="position:absolute;left:-9999px;top:0;visibility:hidden"></div></body></html>`
  );
}

type Prepared = { pageCount: number; blocked: string[] };

async function preparePage(page: Page, spec: QuotePageSpec, title: string, timeoutMs: number): Promise<Prepared> {
  const blocked: string[] = [];
  page.setDefaultTimeout(timeoutMs);
  await page.setOfflineMode(true);
  await page.setRequestInterception(true);
  page.on("request", (request) => {
    const url = request.url();
    if (url.startsWith("data:")) {
      void request.continue();
      return;
    }
    blocked.push(url.slice(0, 200));
    void request.abort("blockedbyclient");
  });
  await page.setViewport({ width: 900, height: 1200 });
  await page.setContent(quotePrintHtml(title), { waitUntil: "load", timeout: timeoutMs });
  // Code bundlers can wrap functions in a __name() helper; give the page a harmless one.
  await page.evaluate("globalThis.__name = globalThis.__name || ((f) => f); undefined");
  const pageCount = (await page.evaluate(
    `(() => {
      const layout = (${LAYOUT_SOURCE});
      const result = layout(${JSON.stringify(spec)}, document.getElementById("probe"));
      document.getElementById("probe").remove();
      document.getElementById("pages").innerHTML = result.pages.join("");
      return result.pages.length;
    })()`,
  )) as number;
  await page.evaluate(`Promise.all(Array.from(document.images).map((i) => i.decode().catch(() => null))).then(() => document.fonts.ready).then(() => undefined)`);
  return { pageCount, blocked };
}

export type RenderedQuotePdf = { pdf: Buffer; pageCount: number; blocked: string[] };

export async function renderQuotePdf(spec: QuotePageSpec, title: string): Promise<RenderedQuotePdf> {
  try {
    return await withPdfPage(async (page, timeoutMs) => {
      const { pageCount, blocked } = await preparePage(page, spec, title, timeoutMs);
      const pdf = await page.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true, margin: { top: "0", right: "0", bottom: "0", left: "0" }, timeout: timeoutMs });
      return { pdf: Buffer.from(pdf), pageCount, blocked };
    });
  } catch (cause) {
    if (cause instanceof QuotationPdfError) throw cause;
    throw new QuotationPdfError(cause instanceof Error ? cause.message : "Failed to render the quotation PDF");
  }
}

/** PNG images of each page plus the page text, for tests and the visual comparison with the POC. */
export async function renderQuotePageImages(spec: QuotePageSpec, title: string): Promise<{ images: Buffer[]; texts: string[]; blocked: string[] }> {
  return withPdfPage(async (page, timeoutMs) => {
    const { blocked } = await preparePage(page, spec, title, timeoutMs);
    const handles = await page.$$("#pages > .pg");
    const images: Buffer[] = [];
    const texts: string[] = [];
    for (const h of handles) {
      images.push(Buffer.from(await h.screenshot({ type: "png" })));
      texts.push(((await h.evaluate((el) => (el as HTMLElement).innerText)) as string) ?? "");
    }
    return { images, texts, blocked };
  });
}

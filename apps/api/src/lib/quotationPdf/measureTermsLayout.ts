import type { Page } from "puppeteer-core";
import {
  acceptanceBlockHtml,
  loadTemplateCss,
  standardTermsClauseHtml,
  termsSectionHeadHtml,
} from "./buildQuotationHtml.js";
import { parseStandardTermsClauses, type TermsLayoutMetrics } from "./format.js";
import { getQuotationPdfBrowser } from "./htmlRenderer.js";
import type { QuotationPdfContext } from "./types.js";

const MEASURE_TIMEOUT_MS = 15000;

/**
 * Evaluated as a string rather than a function: bundlers and `tsx` rewrite inline
 * callbacks (adding helpers such as `__name`) which are undefined in the page.
 */
const MEASURE_SCRIPT = `(() => {
  var PX_TO_MM = 25.4 / 96;
  function heightWithMargin(el) {
    var marginBottom = parseFloat(getComputedStyle(el).marginBottom) || 0;
    return (el.getBoundingClientRect().height + marginBottom) * PX_TO_MM;
  }
  var clauseEls = document.querySelectorAll('#measure-terms > .terms-clause');
  var acceptanceEl = document.querySelector('#measure-acceptance > .acceptance-block');
  var sectionHeadEl = document.querySelector('#measure-section-head > .section-block');
  var heights = [];
  for (var i = 0; i < clauseEls.length; i++) {
    heights.push(heightWithMargin(clauseEls[i]));
  }
  return {
    clauseHeightsMm: heights,
    acceptanceBlockMm: acceptanceEl
      ? acceptanceEl.getBoundingClientRect().height * PX_TO_MM
      : 0,
    sectionHeadMm: sectionHeadEl ? heightWithMargin(sectionHeadEl) : 0
  };
})()`;

/**
 * Lays the clauses out one per column-width block inside the real sheet chrome, so
 * every rendered height reflects the production font, line-height and margins.
 * `column-count: 1` at half width measures each clause exactly as it will appear
 * in the two-column flow.
 */
function measurementHtml(ctx: QuotationPdfContext, clausesHtml: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><style>${loadTemplateCss()}</style></head>
<body>
  <div class="page sheet sheet-p6">
    <div class="sheet-body">
      <div class="sheet-body-inner">
        <div id="measure-section-head">${termsSectionHeadHtml()}</div>
        <div class="terms-columns" id="measure-terms" style="column-count:1;width:calc((100% - 6mm) / 2)">
          ${clausesHtml}
        </div>
        <div id="measure-acceptance">${acceptanceBlockHtml(ctx)}</div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

/**
 * Measures the rendered height of every standard-terms clause and of the acceptance
 * block for this quotation.
 *
 * Returns `null` when measurement is not possible (no Chromium, timeout, empty
 * terms). Callers must then fall back to the character estimator — a failed
 * measurement should never fail PDF generation.
 */
export async function measureTermsLayout(
  ctx: QuotationPdfContext,
): Promise<TermsLayoutMetrics | null> {
  const clauses = parseStandardTermsClauses(ctx.company.standardTermsText);
  if (clauses.length === 0) {
    return null;
  }

  let page: Page | null = null;

  try {
    const browser = await getQuotationPdfBrowser();
    page = await browser.newPage();
    await page.setContent(measurementHtml(ctx, clauses.map(standardTermsClauseHtml).join("")), {
      waitUntil: "load",
      timeout: MEASURE_TIMEOUT_MS,
    });

    const measured = (await page.evaluate(MEASURE_SCRIPT)) as TermsLayoutMetrics;

    const positiveFinite = (value: number) => Number.isFinite(value) && value > 0;
    if (
      measured.clauseHeightsMm.length !== clauses.length ||
      !measured.clauseHeightsMm.every(positiveFinite) ||
      !positiveFinite(measured.acceptanceBlockMm) ||
      !positiveFinite(measured.sectionHeadMm)
    ) {
      return null;
    }

    return measured;
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : String(cause);
    console.warn(`Terms layout measurement failed; using estimated heights (${message})`);
    return null;
  } finally {
    await page?.close().catch(() => undefined);
  }
}

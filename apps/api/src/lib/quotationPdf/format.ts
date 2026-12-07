import type { DocumentSectionContent, WhyTestronItem } from "@testron/shared";

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function formatAmount(amount: number, currency: string): string {
  const formatted = amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${formatted} ${currency}`;
}

export function formatQty(qty: number): string {
  return qty.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

export function formatCoverDate(value = new Date()): string {
  const day = value.getDate();
  const month = value.toLocaleDateString("en-GB", { month: "long" });
  const year = value.getFullYear();
  const ordinal =
    day % 10 === 1 && day % 100 !== 11
      ? "st"
      : day % 10 === 2 && day % 100 !== 12
        ? "nd"
        : day % 10 === 3 && day % 100 !== 13
          ? "rd"
          : "th";
  return `${day}${ordinal} ${month} ${year}`;
}

export function formatHeaderDate(): string {
  const now = new Date();
  const day = String(now.getDate()).padStart(2, "0");
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const year = now.getFullYear();
  return `${day}-${month}-${year}`;
}

export function whyTestronItems(content: DocumentSectionContent): WhyTestronItem[] {
  if (content.whyTestronItems && content.whyTestronItems.length > 0) {
    return content.whyTestronItems;
  }
  return content.whyTestronPoints
    .filter((point) => point.trim())
    .map((point) => ({ title: point.trim(), body: "" }));
}

export function preparerLine(preparer: { name: string; jobTitle: string }): string {
  return preparer.jobTitle.trim()
    ? `${preparer.name}, ${preparer.jobTitle}`
    : preparer.name;
}

export function contactLine(
  contactPerson: string,
  contactPersonDesignation: string,
  separator = ", ",
): string {
  return contactPersonDesignation.trim()
    ? `${contactPerson}${separator}${contactPersonDesignation}`
    : contactPerson;
}

export function paragraphsHtml(text: string): string {
  return escapeHtml(text)
    .split(/\n\n+/)
    .map((block) => `<p>${block.replace(/\n/g, "<br>")}</p>`)
    .join("");
}

/** Reference p2: second paragraph begins at "All prices…". */
/** Reference p3: bold lead on FOB / separate DAP/CIF document. */
export function offerIntroHtml(currency: string): string {
  const c = escapeHtml(currency);
  return `<p class="offer-intro"><strong>The following prices are quoted in ${c} on FOB basis. For DAP and CIF refer the separate document attached.</strong> Prices are exclusive of taxes and duties applicable in the country of destination.</p>`;
}

export function commercialOfferNoteHtml(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) {
    return "";
  }
  const blocks = trimmed.split(/\n\n+/).map((block) => block.trim()).filter(Boolean);
  const html = blocks
    .map((block) => {
      const body = escapeHtml(block).replace(/\n/g, "<br>").replace(/^Note:/, "<strong>Note:</strong>");
      return `<p>${body}</p>`;
    })
    .join("");
  return `<div class="commercial-offer-note body-text">${html}</div>`;
}

export function formatTaxAmount(amount: number): string {
  return amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function multilineDetailValueHtml(text: string): string {
  return escapeHtml(text)
    .split(/\n/)
    .filter((line, index, lines) => line.trim() || index < lines.length - 1)
    .join("<br>");
}

export function validityDetailHtml(validityDays: number): string {
  return `<strong>This offer is valid for ${validityDays} days from the quotation date unless extended in writing.</strong>`;
}

export function parseBankDetailsForDetailTable(text: string): {
  fields: Array<{ label: string; value: string }>;
  footerNote: string;
} {
  const trimmed = text.trim();
  if (!trimmed) {
    return { fields: [], footerNote: "" };
  }

  const blocks = trimmed.split(/\n\n+/).map((block) => block.trim()).filter(Boolean);
  const tableBlock = blocks[0] ?? "";
  const footerNote = blocks.slice(1).join("\n\n").trim();

  const fields = tableBlock
    .split(/\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const match = line.match(/^(.+?)\s*[—–-]\s*(.+)$/);
      if (match) {
        return { label: match[1].trim(), value: match[2].trim() };
      }
      return { label: line, value: "" };
    });

  return { fields, footerNote };
}

/** Generic placeholder line used before order confirmation (italic in PDF). */
export function isBankDetailsPlaceholderValue(value: string): boolean {
  return /bank details will be stated on the order confirmation/i.test(value.trim());
}

export type StandardTermsClause = {
  title: string;
  body: string;
};

export const WHY_TESTRON_ICONS = [
  "◉",
  "▣",
  "◆",
  "⊕",
  "▸",
  "⇄",
  "○",
  "▤",
  "✓",
] as const;

export function parseStandardTermsClauses(text: string): StandardTermsClause[] {
  const trimmed = text.trim();
  if (!trimmed) {
    return [];
  }

  return trimmed
    .split(/\n\n+/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      const newline = block.indexOf("\n");
      const heading = newline >= 0 ? block.slice(0, newline).trim() : block;
      const body = newline >= 0 ? block.slice(newline + 1).trim() : "";
      const match = heading.match(/^(\d+)\.\s*(.+)$/);
      const title = match ? `${match[1]}. ${match[2].trim()}` : heading;
      return { title, body };
    });
}

export function whyTestronBodyHtml(body: string): string {
  return escapeHtml(body).replace(
    /100% dimensional/g,
    '<span class="why-highlight">100% dimensional</span>',
  );
}

/**
 * Height a clause batch occupies in the two-column terms block.
 *
 * `.terms-columns` uses `column-count: 2` with the default `column-fill: balance`
 * and no definite height, so Chromium splits the clauses into two columns of as
 * equal height as possible. `break-inside: avoid` on `.terms-clause` means only
 * whole clauses move, which makes the rendered height the best sequential split:
 * `min over k of max(sum of first k, sum of the rest)`.
 */
export function balancedColumnHeightMm(heightsMm: number[]): number {
  if (heightsMm.length === 0) {
    return 0;
  }
  const total = heightsMm.reduce((sum, height) => sum + height, 0);
  let best = total;
  let prefix = 0;
  for (const height of heightsMm) {
    prefix += height;
    best = Math.min(best, Math.max(prefix, total - prefix));
  }
  return best;
}

/** @deprecated Rendering uses `column-count: 2`; kept for the reference-layout tests. */
export function distributeTermsClausesToColumns<T>(clauses: T[]): { left: T[]; right: T[] } {
  if (clauses.length === 0) {
    return { left: [], right: [] };
  }
  const leftCount = clauses.length === 1 ? 1 : Math.floor(clauses.length / 2);
  return {
    left: clauses.slice(0, leftCount),
    right: clauses.slice(leftCount),
  };
}

/** Printable body height inside a margined sheet page (matches quotation.css). */
export const TERMS_SHEET_BODY_HEIGHT_MM = 297 - 20.32 - 28 - 22;

/** `6. Standard Terms & Conditions` head above the clauses on the first terms page. */
export const TERMS_SECTION_HEAD_HEIGHT_MM = 6.6;

/** Slack below the last clause so sub-pixel rounding can never clip text. */
export const TERMS_PACK_SLACK_MM = 2;

/**
 * Budget multiplier applied when clause heights are estimated rather than measured.
 * The estimator cannot model word wrapping, so the fallback deliberately
 * under-fills pages instead of risking clipped clauses.
 */
export const TERMS_ESTIMATED_BUDGET_FACTOR = 0.8;

/** Acceptance block height used when a measured value is unavailable. */
export const FALLBACK_ACCEPTANCE_BLOCK_MM = 39;

/** Reference TE-QTN: intro clauses on page 6 below Why Testron. */
export const TERMS_REFERENCE_INTRO_COUNT = 6;

/** Reference TE-QTN: middle page ends before this clause index (1-based clause 24). */
export const TERMS_REFERENCE_MIDDLE_END = 24;

const TERMS_TITLE_HEIGHT_MM = 3.6;
const TERMS_LINE_HEIGHT_MM = 4;
const TERMS_CLAUSE_GAP_MM = 2.5;
const TERMS_HALF_COLUMN_CHARS = 38;
/** Rough scale vs an 8pt two-column render; only used when measurement is unavailable. */
const TERMS_RENDER_HEIGHT_SCALE = 0.62;

/**
 * Character-count approximation of a clause's rendered height. Cannot account for
 * word wrapping, so it is a fallback for callers without a browser (HTML preview,
 * unit tests). The PDF path measures real heights — see `measureTermsLayout`.
 */
export function estimateTermsClauseHeightMm(clause: StandardTermsClause): number {
  const lines = Math.max(1, Math.ceil(clause.body.length / TERMS_HALF_COLUMN_CHARS));
  const raw =
    TERMS_TITLE_HEIGHT_MM + lines * TERMS_LINE_HEIGHT_MM + TERMS_CLAUSE_GAP_MM;
  return raw * TERMS_RENDER_HEIGHT_SCALE;
}

/** Real geometry measured in Chromium for one quotation's terms content. */
export type TermsLayoutMetrics = {
  /** Rendered height of each clause, in clause order, at two-column width. */
  clauseHeightsMm: number[];
  /** Rendered height of the acceptance block (boilerplate + signature grid). */
  acceptanceBlockMm: number;
  /** Rendered height of the `6. Standard Terms & Conditions` head. */
  sectionHeadMm: number;
};

export type StandardTermsPagePlan = {
  /** Clause batches for the dedicated terms pages (`sheet-p6`). */
  termPages: StandardTermsClause[][];
  /** Trailing clauses that fit above the acceptance block on the final page. */
  acceptanceClauses: StandardTermsClause[];
  /** Clauses taller than a full column — they would clip and need author attention. */
  oversizedClauseTitles: string[];
};

/**
 * Packs clause heights into pages, never splitting a clause. Page 0 is shorter
 * because it carries the section head.
 */
export function paginateTermsByHeights(
  heightsMm: number[],
  firstPageBudgetMm: number,
  continuationPageBudgetMm: number,
): number[][] {
  const pages: number[][] = [];
  let current: number[] = [];

  const budgetFor = (pageIndex: number) =>
    (pageIndex === 0 ? firstPageBudgetMm : continuationPageBudgetMm) - TERMS_PACK_SLACK_MM;

  for (let index = 0; index < heightsMm.length; index += 1) {
    const trial = [...current, index];
    const trialHeight = balancedColumnHeightMm(trial.map((i) => heightsMm[i]!));
    if (trialHeight > budgetFor(pages.length) && current.length > 0) {
      pages.push(current);
      current = [index];
      continue;
    }
    current = trial;
  }

  if (current.length > 0) {
    pages.push(current);
  }

  return pages;
}

/**
 * Decides how the standard terms are distributed across their own pages, and
 * whether the trailing clauses can share the acceptance page.
 *
 * Pass `metrics` from `measureTermsLayout` for exact geometry; `null` falls back
 * to the character estimator.
 */
export function planStandardTermsPages(
  clauses: StandardTermsClause[],
  metrics: TermsLayoutMetrics | null,
): StandardTermsPagePlan {
  if (clauses.length === 0) {
    return { termPages: [], acceptanceClauses: [], oversizedClauseTitles: [] };
  }

  const measured = metrics !== null && metrics.clauseHeightsMm.length === clauses.length;
  const heights = measured
    ? metrics!.clauseHeightsMm
    : clauses.map(estimateTermsClauseHeightMm);
  const acceptanceMm = measured ? metrics!.acceptanceBlockMm : FALLBACK_ACCEPTANCE_BLOCK_MM;
  const sectionHeadMm = measured ? metrics!.sectionHeadMm : TERMS_SECTION_HEAD_HEIGHT_MM;
  const budgetFactor = measured ? 1 : TERMS_ESTIMATED_BUDGET_FACTOR;

  const firstBudget = (TERMS_SHEET_BODY_HEIGHT_MM - sectionHeadMm) * budgetFactor;
  const continuationBudget = TERMS_SHEET_BODY_HEIGHT_MM * budgetFactor;

  const batches = paginateTermsByHeights(heights, firstBudget, continuationBudget);
  const termPages = batches.map((batch) => batch.map((index) => clauses[index]!));

  const oversizedClauseTitles = clauses
    .filter((_, index) => heights[index]! > continuationBudget - TERMS_PACK_SLACK_MM)
    .map((clause) => clause.title);

  // Keep at least one dedicated terms page so the wizard's `.sheet-p6` preview
  // selector always resolves; only merge the tail when a page can be saved.
  // Estimated heights are not trustworthy enough to risk crowding the signatures.
  let acceptanceClauses: StandardTermsClause[] = [];
  if (measured && termPages.length >= 2) {
    const lastBatch = batches[batches.length - 1]!;
    const lastHeight = balancedColumnHeightMm(lastBatch.map((i) => heights[i]!));
    if (lastHeight + acceptanceMm <= continuationBudget - TERMS_PACK_SLACK_MM) {
      acceptanceClauses = termPages.pop()!;
    }
  }

  return { termPages, acceptanceClauses, oversizedClauseTitles };
}


export function planStandardTermsFromText(
  text: string,
  metrics: TermsLayoutMetrics | null,
): StandardTermsPagePlan {
  return planStandardTermsPages(parseStandardTermsClauses(text), metrics);
}

/**
 * Reference TE-QTN layout: clauses 1–6 on page 6, 7–24 on page 7, 25 + acceptance on page 8.
 * Uses fixed split points matching the signed-off reference PDF (rendered heights fit at 8pt two-column).
 */
export function paginateTermsClausesReferenceLayout(
  clauses: StandardTermsClause[],
): StandardTermsClause[][] {
  if (clauses.length === 0) {
    return [];
  }

  const intro = clauses.slice(0, TERMS_REFERENCE_INTRO_COUNT);
  const middle = clauses.slice(TERMS_REFERENCE_INTRO_COUNT, TERMS_REFERENCE_MIDDLE_END);
  const finalClauses = clauses.slice(TERMS_REFERENCE_MIDDLE_END);

  const pages: StandardTermsClause[][] = [];
  if (intro.length > 0) {
    pages.push(intro);
  }
  if (middle.length > 0) {
    pages.push(middle);
  }
  if (finalClauses.length > 0) {
    pages.push(finalClauses);
  }

  return pages;
}

export function commercialSummaryHtml(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) {
    return "";
  }

  const blocks = trimmed.split(/\n\n+/).map((block) => block.trim()).filter(Boolean);
  if (blocks.length >= 2) {
    return blocks
      .map((block) => `<p>${escapeHtml(block).replace(/\n/g, "<br>")}</p>`)
      .join("");
  }

  const splitAtAllPrices = trimmed.match(/^([\s\S]+?)\s*(All prices[\s\S]*)$/i);
  if (splitAtAllPrices?.[1]?.trim() && splitAtAllPrices[2]?.trim()) {
    return `<p>${escapeHtml(splitAtAllPrices[1].trim())}</p><p>${escapeHtml(
      splitAtAllPrices[2].trim(),
    )}</p>`;
  }

  return paragraphsHtml(trimmed);
}

function competencyBulletItem(text: string): string {
  return `<div class="competency-item"><span class="bullet-mark" aria-hidden="true">▪</span><span class="bullet-text">${escapeHtml(text)}</span></div>`;
}

/** Reference p1: paired rows in two columns with cyan square bullets. */
export function coreCompetenciesHtml(text: string): string {
  const items = text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (items.length === 0) {
    return "";
  }
  const rows = [];
  for (let index = 0; index < items.length; index += 2) {
    const left = competencyBulletItem(items[index]);
    const right = items[index + 1]
      ? competencyBulletItem(items[index + 1])
      : '<div class="competency-item"></div>';
    rows.push(`<div class="competency-row">${left}${right}</div>`);
  }
  return `<div class="competency-grid">${rows.join("")}</div>`;
}

/** Reference p1: inline list with bold middle-dot separators. */
export function industriesServedHtml(text: string): string {
  const normalized = text.trim();
  if (!normalized) {
    return "";
  }
  const parts = normalized
    .split(/\s*[•·]\s*/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length <= 1) {
    return `<p class="industries-served">${escapeHtml(normalized)}</p>`;
  }
  const inner = parts
    .map((part) => escapeHtml(part))
    .join('<span class="industry-sep"> • </span>');
  return `<p class="industries-served">${inner}</p>`;
}

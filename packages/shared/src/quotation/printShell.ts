/**
 * SPEC-0005-ADD-002: the empty page the quotation is laid out in, by the print browser and by the
 * wizard's live preview alike. It holds no script. Its Content-Security-Policy allows only inline
 * styles and data: images and fonts, so nothing is ever fetched while a quotation is shown.
 */
import { QUOTE_PAGE_CSS } from "./pageCss.js";

export const QUOTE_PAGE_CSP = "default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'";

const escapeTitle = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The page skeleton: #pages receives the laid-out pages, #probe is used to measure them. */
export function quotePrintHtml(title: string, extraCss = ""): string {
  return (
    `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">` +
    `<meta http-equiv="Content-Security-Policy" content="${QUOTE_PAGE_CSP}">` +
    `<title>${escapeTitle(title)}</title><style>${QUOTE_PAGE_CSS}${extraCss}</style></head>` +
    `<body><div class="pages" id="pages"></div><div id="probe" aria-hidden="true" style="position:absolute;left:-9999px;top:0;visibility:hidden"></div></body></html>`
  );
}

/**
 * SPEC-0005-ADD-002 Phase 3, dev only: side-by-side page images of the handover POC's quotation
 * (the code that printed reference/pdf/quotation-from-TE-QF-*.pdf) and ours, for the same sample
 * requirement form. No database. Writes PNG sheets to the folder given.
 *
 *   npx tsx scripts/quote-pdf-compare.ts <out-folder> [TE-QF-001-sample-1.json ...]
 *
 * The POC page is loaded from the repo fixtures with every non-file request (its web font) blocked,
 * so both sides print with the same installed fonts.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { buildQuotePages, quoteStateFromForm, type FormCode } from "@testron/shared/quotation";
import { closeQuotationPdfBrowser, withPdfPage } from "../src/lib/quotationPdf/htmlRenderer.js";
import { renderQuotePageImages } from "../src/lib/quotationPdf/quotePdf.js";
import { POC_FIXTURES, POC_TODAY, sampleAnswers, sampleMasters } from "../tests/support/pocQuoteSamples.js";

const out = process.argv[2];
if (!out) {
  console.error("Usage: npx tsx scripts/quote-pdf-compare.ts <out-folder> [sample.json ...]");
  process.exit(1);
}
const files = process.argv.slice(3).length ? process.argv.slice(3) : ["TE-QF-001-sample-1.json", "TE-QF-002-sample-1.json", "TE-QF-004-sample-1.json", "TE-QF-005-sample-1.json"];
const PREPARED_BY = "Sample Preparer";

// The POC's own stateFromForm (reference/load-poc.js), run inside the POC page.
const loadPoc = readFileSync(join(POC_FIXTURES, "reference", "load-poc.js"), "utf8");
const pick = (re: RegExp) => {
  const m = re.exec(loadPoc);
  if (!m) throw new Error(`load-poc.js changed: ${re}`);
  return m[0];
};
const POC_STATE_SRC = [pick(/const NAMES = \{[^\n]*\};/), pick(/function stateFromForm\([\s\S]*?\n\}\n/)].join("\n");

async function pocPages(code: string, answers: Record<string, string>): Promise<Buffer[]> {
  return withPdfPage(async (page, timeoutMs) => {
    page.setDefaultTimeout(timeoutMs);
    await page.setRequestInterception(true);
    page.on("request", (r) => void (r.url().startsWith("file:") || r.url().startsWith("data:") ? r.continue() : r.abort("blockedbyclient")));
    await page.setViewport({ width: 1400, height: 1200 });
    const url = pathToFileURL(join(POC_FIXTURES, "poc", "index.html")).href;
    await page.goto(url, { waitUntil: "load" });
    await page.evaluate(
      `(() => { const TODAY = ${JSON.stringify(POC_TODAY)}; ${POC_STATE_SRC}
        const S = stateFromForm(${JSON.stringify(code)}, ${JSON.stringify(answers)});
        S.f.by = ${JSON.stringify(PREPARED_BY)}; S.step = 0; S.view = "q";
        localStorage.setItem("testron-quote-v3", JSON.stringify(S)); })()`,
    );
    await page.goto(url, { waitUntil: "load" });
    await page.waitForSelector("#right .sheet .pg");
    await page.evaluate("document.fonts.ready.then(() => new Promise((r) => setTimeout(r, 300)))");
    const sheets = await page.$$("#right .sheet");
    const images: Buffer[] = [];
    for (const s of sheets) images.push(Buffer.from(await s.screenshot({ type: "png" })));
    await page.evaluate('localStorage.removeItem("testron-quote-v3")');
    return images;
  });
}

async function ourPages(code: string, answers: Record<string, string>): Promise<Buffer[]> {
  const S = quoteStateFromForm(code as FormCode, answers, { today: POC_TODAY });
  const f = S.f;
  const built = buildQuotePages({
    state: S,
    settings: { currency: f.currency || "USD", discountPercent: f.discount || "0", charges: [], place: "uae_export" },
    number: "TE-QTN-202612-0001",
    revision: 0,
    date: POC_TODAY,
    validityDays: f.validity || "30",
    reference: f.reference || "",
    preparedBy: PREPARED_BY,
    customer: { name: f.customer || "", address: f.address || "", contact: f.contact || "", email: f.email || "", phone: f.phone || "" },
    masters: sampleMasters("uae"),
    models: {},
    signatory: null,
    draft: true,
  });
  return (await renderQuotePageImages(built.spec, code)).images;
}

async function sideBySide(name: string, left: Buffer[], right: Buffer[]) {
  const rows = Math.max(left.length, right.length);
  const cell = (b: Buffer | undefined, label: string) => (b ? `<figure><img src="data:image/png;base64,${b.toString("base64")}"><figcaption>${label}</figcaption></figure>` : "<figure></figure>");
  await withPdfPage(async (page) => {
    for (let i = 0; i < rows; i += 3) {
      let body = "";
      for (let j = i; j < Math.min(i + 3, rows); j++) body += cell(left[j], `POC page ${j + 1}`) + cell(right[j], `Ours page ${j + 1}`);
      await page.setViewport({ width: 2 * 400 + 30, height: 600 });
      await page.setContent(`<style>body{margin:0;padding:8px;background:#777;display:grid;grid-template-columns:400px 400px;gap:10px}figure{margin:0}img{width:400px;display:block}figcaption{font:12px sans-serif;color:#fff}</style>${body}`);
      const png = await page.screenshot({ type: "png", fullPage: true });
      writeFileSync(join(out as string, `compare-${name}-${String(i / 3 + 1).padStart(2, "0")}.png`), png);
    }
  });
}

async function main() {
  mkdirSync(out as string, { recursive: true });
  for (const file of files) {
    const code = /TE-QF-(\d{3})/.exec(file)?.[1];
    if (!code) throw new Error(`Not a sample file name: ${file}`);
    const answers = sampleAnswers(file);
    const poc = await pocPages(code, answers);
    const ours = await ourPages(code, answers);
    const name = file.replace(/\.json$/, "");
    await sideBySide(name, poc, ours);
    console.log(`${name}: POC ${poc.length} pages, ours ${ours.length} pages`);
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => closeQuotationPdfBrowser());

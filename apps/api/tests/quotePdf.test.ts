/**
 * SPEC-0005-ADD-002 Phase 3: the quotation PDF. Renders real pages in the print browser (skipped
 * when no Chrome/Chromium is installed) and checks what the customer reads: tax lines per place of
 * supply, the DRAFT mark and no signature on drafts, the contents page, the revision history,
 * escaping, and that nothing is fetched while printing.
 *
 * Set QUOTE_PDF_OUT to a folder to also write each page as a PNG and the PDFs, for a visual check.
 */
import { accessSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import {
  applyHouseDefaults,
  buildQuotePages,
  computeTax,
  formValuesToAnswers,
  quotePdfFileName,
  quoteStateFromForm,
  quoteStateFromLead,
  SET_ROW,
  type CommercialSettings,
  type QuotePagesInput,
  type QuoteState,
} from "@testron/shared/quotation";
import { closeQuotationPdfBrowser } from "../src/lib/quotationPdf/htmlRenderer.js";
import { renderQuotePageImages, renderQuotePdf } from "../src/lib/quotationPdf/quotePdf.js";
import { POC_TODAY, sampleAnswers, sampleMasters } from "./support/pocQuoteSamples.js";

function chromeAvailable(): boolean {
  const paths = [process.env.CHROMIUM_PATH, "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/google-chrome", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"];
  return paths.some((p) => {
    if (!p) return false;
    try {
      accessSync(p);
      return true;
    } catch {
      return false;
    }
  });
}

const OUT = process.env.QUOTE_PDF_OUT;
const MODEL = { name: "TSE 40/48", summary: [["Screw diameter", "40 mm"], ["L/D", "48"], ["Main motor", "37 kW"]] as Array<[string, string]>, spec: [["Screw diameter", "40 mm"], ["L/D ratio", "48"], ["Barrels", "12"]] as Array<[string, string]> };

function priceMachine(S: QuoteState, rate: string) {
  const q = S.q.machine;
  if (!q) throw new Error("no machine part");
  applyHouseDefaults("machine", q);
  q.gp[SET_ROW] = rate;
  q.ex = q.ex.map((e) => [e[0], e[1], e[2], e[3], e[4], "50000"]);
}

function baseInput(S: QuoteState, settings: CommercialSettings, entity: "uae" | "india", over: Partial<QuotePagesInput> = {}): QuotePagesInput {
  return {
    state: S,
    settings,
    number: "",
    revision: 0,
    date: POC_TODAY,
    validityDays: "30",
    reference: "Enquiry by email",
    preparedBy: "Sample Preparer",
    customer: { name: "Sample Polymers Ltd", address: "Plot 1, Sample Estate\nPune, Maharashtra", contact: "A. Buyer, Purchase", email: "buyer@example.com", phone: "+00 0000 0000", taxLabel: entity === "india" ? "GSTIN" : "TRN", taxId: "SAMPLE-TAX-ID" },
    masters: sampleMasters(entity),
    models: { machine: MODEL },
    signatory: { name: "Sample Signatory", title: "Director" },
    draft: true,
    ...over,
  };
}

const uaeMachine = (): QuotePagesInput => {
  const S = quoteStateFromForm("001", sampleAnswers("TE-QF-001-sample-1.json"), { today: POC_TODAY });
  priceMachine(S, "350000");
  return baseInput(S, { currency: "AED", discountPercent: "0", charges: [], place: "uae_domestic" }, "uae");
};

const indiaCombined = (over: Partial<QuotePagesInput> = {}): QuotePagesInput => {
  const answers = { machinery: formValuesToAnswers("machinery", sampleAnswers("TE-QF-001-sample-1.json")), spares: formValuesToAnswers("spares", sampleAnswers("TE-QF-002-sample-1.json")) };
  const S = quoteStateFromLead(["machinery", "spares"], answers, { today: POC_TODAY });
  priceMachine(S, "4300000");
  const sp = S.q.spares;
  if (!sp) throw new Error("no spares part");
  applyHouseDefaults("spares", sp);
  return baseInput(
    S,
    {
      currency: "INR",
      discountPercent: "5",
      charges: [
        { label: "Packing and forwarding", mode: "amount", amount: "25000" },
        { label: "Transport", mode: "extra_at_actual", amount: "" },
      ],
      place: "india_same_state",
    },
    "india",
    over,
  );
};

/** Rates for every spares line, so the combined offer is complete. */
function priceSpares(input: QuotePagesInput) {
  const sp = input.state.q.spares;
  if (!sp) return;
  const pages = buildQuotePages(input);
  for (const r of pages.offer.parts.find((p) => p.type === "spares")?.rows ?? []) if (r.k) sp.pr[r.k] = "12500";
  sp.ex = sp.ex.map((e) => [e[0], e[1], e[2], e[3], e[4], "20000"]);
}

async function render(name: string, input: QuotePagesInput) {
  const built = buildQuotePages(input);
  const shot = await renderQuotePageImages(built.spec, name);
  if (OUT) {
    mkdirSync(OUT, { recursive: true });
    shot.images.forEach((png, i) => writeFileSync(join(OUT, `${name}-p${String(i + 1).padStart(2, "0")}.png`), png));
    const pdf = await renderQuotePdf(built.spec, name);
    writeFileSync(join(OUT, `${name}.pdf`), pdf.pdf);
  }
  return { built, ...shot };
}

describe.skipIf(!chromeAvailable())("SPEC-0005-ADD-002 quotation PDF", () => {
  afterAll(async () => {
    await closeQuotationPdfBrowser();
  });

  it("prints an India quotation with CGST + SGST for a customer in Karnataka, one combined price table", async () => {
    const input = indiaCombined();
    priceSpares(input);
    const { built, texts, blocked } = await render("india-karnataka", input);
    expect(blocked).toEqual([]);
    expect(built.offer.missingRates).toBe(0);
    expect(built.offer.tax.lines.map((l) => l.label)).toEqual(["CGST @ 9%", "SGST @ 9%"]);
    const all = texts.join("\n");
    expect(all).toContain("CGST @ 9%");
    expect(all).toContain("SGST @ 9%");
    expect(all).not.toContain("IGST");
    // The printed grand total is the computed one.
    const grand = built.document.totals.at(-1);
    expect(grand?.strong).toBe(true);
    expect(all).toContain(grand?.text ?? "missing");
    expect(all).toContain(built.document.totalInWords);
    // Both parts, each under its own heading, and the model's heading from the model's own name.
    expect(all).toContain("Machinery: Bill of Materials & Scope of Supply");
    expect(all).toContain("Spares: Bill of Materials");
    expect(all).toContain("TSE 40/48 Specification");
    expect(all).toContain("Component Makes");
  }, 120_000);

  it("prints a UAE quotation with VAT, and the PDF has the pages that were laid out", async () => {
    const input = uaeMachine();
    const { built, texts, blocked } = await render("uae-domestic", input);
    expect(blocked).toEqual([]);
    expect(built.offer.tax.lines.map((l) => l.label)).toEqual(["VAT @ 5%"]);
    expect(texts.join("\n")).toContain("VAT @ 5%");
    expect(texts.join("\n")).toContain(`Grand total (AED)`);
    const pdf = await renderQuotePdf(built.spec, "uae");
    expect(pdf.blocked).toEqual([]);
    expect(pdf.pageCount).toBe(texts.length);
    const doc = await PDFDocument.load(pdf.pdf);
    expect(doc.getPageCount()).toBe(texts.length);
    const { width, height } = doc.getPage(0).getSize();
    expect(Math.round(width)).toBe(595); // A4 in points
    expect(Math.round(height)).toBe(842);
  }, 120_000);

  it("marks every draft page DRAFT and never prints a signature on a draft", async () => {
    const { texts } = await render("draft", uaeMachine());
    for (const t of texts) expect(t).toContain("DRAFT");
    const all = texts.join("\n");
    expect(all).toContain("Draft, not for signature");
    expect(all).not.toContain("Sample Signatory");
  }, 120_000);

  it("an approved print carries the number and signatory and no DRAFT mark", async () => {
    const input = { ...uaeMachine(), draft: false, number: "TE-UAE-QTN-2026-12-0001" };
    const { texts } = await render("final", input);
    for (const t of texts) expect(t).not.toContain("DRAFT");
    const all = texts.join("\n");
    expect(all).toContain("TE-UAE-QTN-2026-12-0001");
    expect(all).toContain("Sample Signatory, Director");
  }, 120_000);

  it("the contents page gives the page each section starts on", async () => {
    const { built, texts } = await render("toc", uaeMachine());
    const toc = texts[1] ?? "";
    expect(toc).toContain("Contents");
    const rows = [...toc.matchAll(/^(\d+)\t(.+?)\t(\d+)$/gm)].map((m) => ({ no: Number(m[1]), title: m[2] ?? "", page: Number(m[3]) }));
    expect(rows.length).toBe(built.spec.sections.length);
    for (const r of rows) {
      const page = texts[r.page - 1] ?? "";
      expect(page, `section ${r.no} ${r.title} on page ${r.page}`).toContain(`${r.no}.${r.title}`);
    }
  }, 120_000);

  it("escapes every text: markup in a customer name prints as text and fetches nothing", async () => {
    const evil = '<img src="https://attacker.example/x.png" onerror="alert(1)">Acme & Sons';
    const input = uaeMachine();
    input.customer = { ...input.customer, name: evil, address: "<script>alert(1)</script>" };
    input.reference = '"><iframe src="https://attacker.example/">';
    const { built, texts, blocked } = await render("escape", input);
    expect(blocked).toEqual([]);
    const html = [built.spec.cover, built.spec.shell, ...built.spec.sections.flatMap((s) => s.blocks.map((b) => JSON.stringify(b)))].join("");
    expect(html).not.toContain("<img src=\"https://attacker");
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<iframe");
    expect(texts.join("\n")).toContain(evil);
  }, 120_000);

  it("from Rev 1 adds a Revision History page, without old prices by default", async () => {
    const input = {
      ...uaeMachine(),
      revision: 1,
      number: "TE-UAE-QTN-2026-12-0001",
      changes: [
        { area: "Price", kind: "changed" as const, item: "Grand total", field: "amount", from: "100.00 AED", to: "90.00 AED" },
        { area: "Calculated values", kind: "changed" as const, item: "Internal sample value", field: "value", from: "1", to: "2" },
        { area: "Bill of materials", kind: "added" as const, item: "Melt pump", field: "line", from: "", to: "1 set, To suit", part: "New / custom machinery" },
      ],
    };
    const { texts } = await render("rev1", input);
    const all = texts.join("\n");
    expect(all).toContain("Revision History");
    expect(all).toContain("TE-UAE-QTN-2026-12-0001 Rev 1");
    expect(all).toContain("now 90.00 AED");
    expect(all).not.toContain("100.00 AED");
    expect(all).not.toContain("Internal sample value"); // internal calculated values are not printed
    expect(all).toContain("Melt pump");
  }, 120_000);
});

describe("SPEC-0005-ADD-002 quotation pages (no browser)", () => {
  it("names the file <number>_Rev<n>_<Customer>.pdf with safe characters only", () => {
    expect(quotePdfFileName("TE-IN-QTN-2026-12-0001", 2, "Acme / Sons & Co.")).toBe("TE-IN-QTN-2026-12-0001_Rev2_Acme_Sons_Co.pdf");
    expect(quotePdfFileName("", 0, "")).toBe("Draft_Rev0_Customer.pdf");
  });

  it("the printed tax lines are the engine's: IGST for another Indian state", () => {
    const input = indiaCombined();
    input.settings = { ...input.settings, place: "india_other_state" };
    const built = buildQuotePages(input);
    expect(built.offer.tax.lines.map((l) => l.label)).toEqual(["IGST @ 18%"]);
    expect(built.offer.tax).toEqual(computeTax(built.offer.beforeTaxMinor, "india_other_state"));
    const offer = built.spec.sections.find((s) => s.key === "offer");
    expect(JSON.stringify(offer)).toContain("IGST @ 18%");
  });

  it("drafts keep the number blank as Draft and leave the signatory out of the data", () => {
    const built = buildQuotePages(uaeMachine());
    expect(built.document.number).toBe("Draft");
    expect(built.document.signatory).toBeNull();
    expect(built.spec.shell).toContain('class="dm"');
  });

  it("fills {{offerSection}} with the number of the Commercial Offer section", () => {
    const input = uaeMachine();
    input.masters.clauses = { ...input.masters.clauses, summary: "Prices are in Section {{offerSection}}." };
    const built = buildQuotePages(input);
    const n = built.spec.sections.findIndex((s) => s.key === "offer") + 1;
    expect(JSON.stringify(built.spec.sections.find((s) => s.key === "customer"))).toContain(`Prices are in Section ${n}.`);
  });
});

/** CHG-000080: charges the customer pays are printed as exclusions on the Commercial Terms page. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildQuotePages, formValuesToAnswers, quotePagesInputFrom, quoteStateFromAnswers, type QuoteDocContext, type QuoteState } from "../src/quotation/index.js";

const EXPECTED = join(__dirname, "fixtures", "quotation-poc", "reference", "expected");
const answers = () => formValuesToAnswers("machinery", (JSON.parse(readFileSync(join(EXPECTED, "TE-QF-001-sample-1.json"), "utf8")) as { answers: Record<string, string> }).answers);
const ctx = (): QuoteDocContext => ({
  issuing: "india", number: "", revision: 0, currency: "INR", enquiryRef: "", creatorName: "Quote Maker",
  customer: { name: "Example Customer", address: "1 Example Street", contact: "", email: "", phone: "", country: "India", state: "Karnataka", taxLabel: "GSTIN" },
  masters: {}, unconfirmedMasters: [], requirement: null,
});
const pages = (S: QuoteState) => JSON.stringify(buildQuotePages(quotePagesInputFrom(ctx(), S, { draft: true })));
const withCharges = (inco: string, modes: [string, string][]): QuoteState => {
  const S = quoteStateFromAnswers("machine", answers(), { today: "2026-12-27" });
  S.q.machine!.t = { ...S.q.machine!.t, inco };
  S.doc = { ...S.doc, charges: modes.map(([label, mode]) => ({ label, mode: mode as "by_customer", amount: "" })) };
  return S;
};

describe("customer-paid charges in the exclusions", () => {
  it("names each customer-paid charge with the Incoterm place", () => {
    const text = pages(withCharges("FOB – Nhava Sheva Mumbai", [["Packing", "included"], ["Freight", "by_customer"], ["Insurance", "by_customer"]]));
    expect(text).toContain("Freight and insurance from Nhava Sheva Mumbai: by the customer, not included in this offer.");
  });
  it("parts with different places leave the place out", () => {
    const S = withCharges("FOB – Nhava Sheva Mumbai", [["Freight", "by_customer"]]);
    const sp = quoteStateFromAnswers("spares", undefined, { today: "2026-12-27" });
    S.q.spares = { ...sp.q.spares!, t: { ...sp.q.spares!.t, inco: "FOB – Chennai" } };
    const text = pages(S);
    expect(text).toContain("Freight: by the customer, not included in this offer.");
    expect(text).not.toContain("Freight from");
  });
  it("packing and other charges never get the place", () => {
    const text = pages(withCharges("FOB – Nhava Sheva Mumbai", [["Packing", "by_customer"], ["Freight", "by_customer"]]));
    expect(text).toContain("Freight from Nhava Sheva Mumbai: by the customer, not included in this offer. Packing: by the customer, not included in this offer.");
  });
  it("a destination (D) term or an unknown Incoterm gives no place", () => {
    expect(pages(withCharges("DAP – Jebel Ali", [["Freight", "by_customer"]]))).toContain("Freight: by the customer, not included in this offer.");
    const text = pages(withCharges("Ex-Works Pune", [["Freight", "by_customer"]]));
    expect(text).toContain("Freight: by the customer, not included in this offer.");
    expect(text).not.toContain("from Ex-Works Pune");
  });
  it("a services-only quotation prints no exclusion", () => {
    const S = quoteStateFromAnswers("service", undefined, { today: "2026-12-27" });
    S.doc = { ...S.doc, charges: [{ label: "Freight", mode: "by_customer", amount: "" }] };
    expect(pages(S)).not.toContain("by the customer, not included");
  });
  it("prints nothing when Testron pays everything", () => {
    expect(pages(withCharges("CIF – Jebel Ali", [["Freight", "included"], ["Insurance", "included"]]))).not.toContain("by the customer, not included");
  });
});

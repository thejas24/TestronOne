/**
 * SPEC-0005-ADD-002 Phase 1: what the port adds to the POC: tax by place of supply, the amount in
 * words, one combined offer across parts, review checks, the document's single source for the
 * model name, and rule tables that cannot leak between quotations.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  amountInWords,
  applyHouseDefaults,
  buildQuoteDocument,
  canApprove,
  combineParts,
  computeTax,
  DEFAULT_CHARGES,
  DEFAULT_RULE_TABLES,
  diffQuoteRevisions,
  formatMinor,
  formValuesToAnswers,
  freshPart,
  halfPercent,
  lineAmountMinor,
  placeOfSupply,
  quoteStateFromAnswers,
  quoteStateFromForm,
  quoteStateFromLead,
  reviewChecks,
  snapshotPart,
  snapshotQuote,
  type CommercialSettings,
  type QuoteState,
  type RuleTables,
} from "../src/quotation/index.js";

const EXPECTED = join(__dirname, "fixtures", "quotation-poc", "reference", "expected");
const TODAY = "2026-12-23";
const sample = (name: string) => (JSON.parse(readFileSync(join(EXPECTED, name), "utf8")) as { answers: Record<string, string> }).answers;
const lakh = (n: number) => n * 100_000 * 100; // rupees in lakh -> paise

/** One machine part, priced as one set (house layout). */
function machineQuote(setRate: string): QuoteState {
  const q = applyHouseDefaults("machine", freshPart("machine", { out: 200, rpm: 600 }));
  q.gp.set = setRate;
  q.ex = [];
  return { type: "machine", m: { doDi: "1.55", torqueLimit: "11.3", rules: DEFAULT_RULE_TABLES }, q: { machine: q }, f: { rev: "0", currency: "INR", discount: "0", tax: "0", validity: "30" } };
}
const india = (place: CommercialSettings["place"], extra: Partial<CommercialSettings> = {}): CommercialSettings => ({ currency: "INR", discountPercent: "0", charges: [], place, ...extra });

describe("SPEC-0005-ADD-002 tax by place of supply", () => {
  it("chooses the regime from the issuing company and the customer's country and state", () => {
    expect(placeOfSupply("india", { country: "India", state: "Karnataka" })).toBe("india_same_state");
    expect(placeOfSupply("india", { country: "india", state: " ka " })).toBe("india_same_state");
    expect(placeOfSupply("india", { country: "India", state: "Maharashtra" })).toBe("india_other_state");
    expect(placeOfSupply("india", { country: "India", state: "" })).toBe("unknown");
    expect(placeOfSupply("india", { country: "United Arab Emirates", state: "Dubai" })).toBe("india_export");
    expect(placeOfSupply("uae", { country: "United Arab Emirates", state: "Sharjah" })).toBe("uae_domestic");
    expect(placeOfSupply("uae", { country: "Oman", state: "Muscat" })).toBe("uae_export");
    expect(placeOfSupply("uae", { country: "", state: "" })).toBe("unknown");
  });

  it("splits GST in the home state, charges IGST elsewhere in India, zero-rates exports, VAT in the UAE", () => {
    const net = lakh(43);
    expect(computeTax(net, "india_same_state")).toEqual({ place: "india_same_state", taxMinor: lakh(7.74), lines: [{ label: "CGST @ 9%", percent: "9", amountMinor: lakh(3.87) }, { label: "SGST @ 9%", percent: "9", amountMinor: lakh(3.87) }] });
    expect(computeTax(net, "india_other_state").lines).toEqual([{ label: "IGST @ 18%", percent: "18", amountMinor: lakh(7.74) }]);
    expect(computeTax(net, "india_export")).toMatchObject({ taxMinor: 0, lines: [{ label: "Export – zero-rated", amountMinor: 0 }] });
    expect(computeTax(100_000_00, "uae_domestic").lines).toEqual([{ label: "VAT @ 5%", percent: "5", amountMinor: 5_000_00 }]);
    expect(computeTax(100_000_00, "uae_export")).toMatchObject({ taxMinor: 0 });
    expect(computeTax(100_000_00, "unknown")).toEqual({ place: "unknown", lines: [], taxMinor: 0 });
    expect([halfPercent("18"), halfPercent("5"), halfPercent("12.5")]).toEqual(["9", "2.5", "6.25"]);
  });
});

describe("SPEC-0005-ADD-002 money in words and figures", () => {
  it("writes INR in lakh and crore, other currencies in thousands and millions", () => {
    expect(amountInWords(lakh(35), "INR")).toBe("Rupees Thirty Five Lakh Only");
    expect(amountInWords(lakh(50.74), "INR")).toBe("Rupees Fifty Lakh Seventy Four Thousand Only");
    expect(amountInWords(100_00_00_000 * 100, "INR")).toBe("Rupees One Hundred Crore Only");
    expect(amountInWords(123_456_789, "USD")).toBe("US Dollars One Million Two Hundred Thirty Four Thousand Five Hundred Sixty Seven and Cents Eighty Nine Only");
    expect(amountInWords(1_250_50, "AED")).toBe("UAE Dirhams One Thousand Two Hundred Fifty and Fils Fifty Only");
    expect(amountInWords(0, "INR")).toBe("Rupees Zero Only");
    expect(formatMinor(lakh(50.74), "INR")).toBe("50,74,000.00");
    expect(formatMinor(123_456_789, "USD")).toBe("1,234,567.89");
  });

  it("multiplies decimal quantities and rates exactly", () => {
    expect(lineAmountMinor("5600", "3.15")).toBe(17_640_00);
    expect(lineAmountMinor("0.1", "0.2")).toBe(2); // 0.02, where floats give 0.020000000000000004
    expect(lineAmountMinor("3", "33.335")).toBe(100_01); // 100.005 rounds half up
    expect(lineAmountMinor("2", "abc")).toBe(0);
  });
});

describe("SPEC-0005-ADD-002 one combined offer", () => {
  it("a machine priced at 43,00,000 totals from that price, so a total of 35,00,000 cannot appear", () => {
    const { offer } = combineParts(machineQuote("43,00,000"), india("india_same_state"));
    expect(offer.parts).toHaveLength(1);
    expect(offer.goodsMinor).toBe(lakh(43));
    expect(offer.beforeTaxMinor).toBe(lakh(43));
    expect(offer.totalMinor).toBe(lakh(50.74));
    expect(offer.totalInWords).toBe("Rupees Fifty Lakh Seventy Four Thousand Only");
    expect(offer.missingRates).toBe(0);
  });

  it("discount applies to goods only; charges are added after it and taxed with it", () => {
    const charges = [{ label: "Transport", mode: "amount" as const, amount: "25,000" }, ...DEFAULT_CHARGES.slice(0, 1)];
    const { offer } = combineParts(machineQuote("10,00,000"), india("india_other_state", { discountPercent: "10", charges }));
    expect(offer.discountMinor).toBe(lakh(1));
    expect(offer.chargesMinor).toBe(lakh(0.25));
    expect(offer.beforeTaxMinor).toBe(lakh(9.25));
    expect(offer.tax.taxMinor).toBe(lakh(1.665));
    expect(offer.totalMinor).toBe(lakh(10.915));
    expect(offer.charges.map((c) => c.text)).toEqual(["25,000.00 INR", "Extra at actual"]);
  });

  it("builds one quotation with a part per requirement type, from the lead's stored answers", () => {
    const answers = { machinery: formValuesToAnswers("machinery", sample("TE-QF-001-sample-1.json")), spares: formValuesToAnswers("spares", sample("TE-QF-002-sample-1.json")) };
    const S = quoteStateFromLead(["spares", "machinery"], answers, { today: TODAY });
    expect(Object.keys(S.q)).toEqual(["machine", "spares"]);
    // Each part is exactly what it would be on its own.
    const alone = quoteStateFromForm("002", sample("TE-QF-002-sample-1.json"), { today: TODAY });
    expect(snapshotPart(S, 1, "spares").lines).toEqual(snapshotPart(alone).lines);
    const { offer } = combineParts(S, india("india_export", { currency: "USD" }));
    expect(offer.parts.map((p) => p.type)).toEqual(["machine", "spares"]);
    expect(offer.missingRates).toBeGreaterThan(0); // nothing priced yet
  });

  it("starts a part with no form from the default inputs and says so", () => {
    const S = quoteStateFromAnswers("service", undefined, { today: TODAY });
    expect(S.q.service?.notes).toEqual([{ t: "No requirement form was filled. Enter the inputs in the wizard.", ok: false }]);
    expect(S.q.service?.form).toBeNull();
    expect(S.q.service?.v.kind).toBe("Preventive maintenance");
  });

  it("prices machines as one set with an a), b), c) list and spares line by line", () => {
    const S = machineQuote("1");
    const row = combineParts(S, india("india_export")).offer.parts[0]?.rows[0];
    expect(row).toMatchObject({ k: "set", q: 1, u: "Set", h: "8477.20.00" });
    expect(row?.s.split("\n").slice(0, 2)).toEqual(["a) Extruder", "b) Feeding and venting"]);
    expect(applyHouseDefaults("spares", freshPart("spares")).mode).toBe("item");
    expect(applyHouseDefaults("service", freshPart("service")).mode).toBe("group");
  });

  it("lists what changed between revisions once per quotation, with the part named", () => {
    const answers = { machinery: formValuesToAnswers("machinery", sample("TE-QF-001-sample-1.json")), spares: formValuesToAnswers("spares", sample("TE-QF-002-sample-1.json")) };
    const settings = india("india_export", { currency: "USD" });
    const S = quoteStateFromLead(["machinery", "spares"], answers, { today: TODAY });
    const r0 = snapshotQuote(S, settings);
    const S1 = quoteStateFromLead(["machinery"], answers, { today: TODAY }, {});
    S1.f.rev = "1";
    const m = S1.q.machine;
    if (m) m.v.out = 450;
    S1.f.customer = "Changed Customer";
    const r1 = snapshotQuote(S1, { ...settings, discountPercent: "5" }, 2);
    const d = diffQuoteRevisions(r0, r1);
    expect(d.changes.filter((c) => c.area === "Parts")).toEqual([{ area: "Parts", kind: "removed", item: "Machinery spares", field: "part", from: "Machinery spares", to: "" }]);
    expect(d.changes.filter((c) => c.area === "Customer")).toHaveLength(1);
    expect(d.changes.find((c) => c.item === "Required output (kg/hr)")).toMatchObject({ part: "New / custom machinery", from: "400", to: "450" });
    expect(d.changes.find((c) => c.item === "Discount")).toMatchObject({ from: "0", to: "5" });
    expect(d.changes[0]).toMatchObject({ area: "Requirement", from: "1", to: "2" });
    expect(diffQuoteRevisions(r0, r0).count).toBe(0);
  });
});

describe("SPEC-0005-ADD-002 review checks", () => {
  const good = { customer: { name: "Sample Polymers", address: "Plot 12", country: "India", state: "Karnataka" }, unconfirmedMasters: [], bankDetailsArePlaceholders: false, signatory: "Signatory" };

  it("passes a complete quotation and blocks each missing piece", () => {
    const { offer, derived } = combineParts(machineQuote("43,00,000"), india("india_same_state"));
    expect(canApprove(reviewChecks({ ...good, offer, derived, models: { machine: "TSE 40/48" } }))).toBe(true);
    const issues = reviewChecks({ offer, derived, models: {}, customer: { name: "", address: "", country: "", state: "" }, unconfirmedMasters: ["Bank details"], bankDetailsArePlaceholders: true, signatory: "" });
    expect(issues.filter((i) => i.blocking).map((i) => i.code)).toEqual(["no_model", "no_customer", "no_address", "unconfirmed_masters", "bank_placeholders", "no_signatory"]);
  });

  it("blocks missing rates and an unknown place of supply; rule warnings do not block", () => {
    const { offer, derived } = combineParts(machineQuote(""), india("unknown"));
    const issues = reviewChecks({ ...good, offer, derived, models: { machine: "TSE 40/48" }, uncheckedNotes: { machine: 2 } });
    expect(issues.filter((i) => i.blocking).map((i) => i.code)).toEqual(["missing_rates", "no_place_of_supply"]);
    expect(issues.find((i) => i.code === "unchecked_notes")).toMatchObject({ blocking: false, message: "2 notes from the requirement form not yet checked." });
  });
});

describe("SPEC-0005-ADD-002 document", () => {
  const doc = (model: string, revision = 0, draft = false) =>
    buildQuoteDocument({
      number: "TE-IN-QTN-202612-0001",
      revision,
      date: TODAY,
      validity: "1 Month",
      reference: "Enquiry by email",
      customer: { name: "Sample Polymers", address: "Plot 12", contact: "A. Sample" },
      models: { machine: { name: model, summary: [["Output", "200 kg/hr"]], spec: [["Screw diameter", "40 mm"]] } },
      offer: combineParts(machineQuote("43,00,000"), india("india_same_state")).offer,
      draft,
      signatory: { name: "Signatory", title: "Proprietor" },
    });

  it("names the selected model in the subject, summary, specification heading and price row", () => {
    for (const model of ["TSE 40/48", "TSE 65/44"]) {
      const d = doc(model);
      expect(d.subject).toBe(`Quotation for ${model}`);
      expect(d.models[0]?.summary[0]).toEqual(["Model", model]);
      expect(d.models[0]?.specHeading).toBe(`${model} Specification`);
      expect(d.priceRows[0]?.description.startsWith(model)).toBe(true);
    }
  });

  it("computes every total line and marks revisions and drafts", () => {
    const d = doc("TSE 40/48");
    expect(d.totals).toEqual([{ label: "Total", text: "43,00,000.00" }, { label: "CGST @ 9%", text: "3,87,000.00" }, { label: "SGST @ 9%", text: "3,87,000.00" }, { label: "Grand total (INR)", text: "50,74,000.00", strong: true }]);
    expect(d.totalInWords).toBe("Rupees Fifty Lakh Seventy Four Thousand Only");
    expect(doc("TSE 40/48", 1).subject).toBe("Quotation for TSE 40/48 (Revised Quotation)");
    expect(doc("TSE 40/48", 0, true).signatory).toBeNull();
    expect(doc("TSE 40/48").signatory).toEqual({ name: "Signatory", title: "Proprietor" });
  });
});

describe("SPEC-0005-ADD-002 rule tables are per quotation", () => {
  it("two quotations with different rule tables, run in turn, do not affect each other", () => {
    const before = JSON.stringify(DEFAULT_RULE_TABLES);
    const heavier: RuleTables = { ...DEFAULT_RULE_TABLES, P: { ...DEFAULT_RULE_TABLES.P, "CaCO3 / talc filled compound": [0.3, 1, 1] } };
    const a = quoteStateFromForm("001", sample("TE-QF-001-sample-1.json"), { today: TODAY });
    const b = quoteStateFromForm("001", sample("TE-QF-001-sample-1.json"), { today: TODAY, rules: heavier });
    const a1 = snapshotPart(a);
    const b1 = snapshotPart(b);
    const a2 = snapshotPart(a);
    expect(a2).toEqual(a1);
    expect(a1.lines.find((l) => l.key === "motor")?.reason).toContain("× 0.16 kWh/kg");
    expect(b1.lines.find((l) => l.key === "motor")?.reason).toContain("× 0.3 kWh/kg");
    expect(JSON.stringify(DEFAULT_RULE_TABLES)).toBe(before);
  });

  it("warns instead of failing when a material is not in the rule tables", () => {
    const q = freshPart("machine", { poly: "Unknown polymer", out: 100 });
    const S: QuoteState = { type: "machine", m: { doDi: "1.55", torqueLimit: "11.3", rules: DEFAULT_RULE_TABLES }, q: { machine: q }, f: { rev: "0", currency: "USD", discount: "0", tax: "0" } };
    expect(snapshotPart(S).warnings[0]).toBe('"Unknown polymer" is not in the material rule tables. Choose the material in Inputs.');
  });
});

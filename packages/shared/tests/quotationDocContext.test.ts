/**
 * SPEC-0005-ADD-002 Phase 4: the pieces the wizard and the printed PDF share: the document context
 * turned into page input, the annexure of requirement answers, the bank placeholder check and the
 * model-versus-inputs warning.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  bankDetailsArePlaceholders,
  buildQuotePages,
  formValuesToAnswers,
  modelMismatch,
  modelSize,
  quoteAnnex,
  quotePagesInputFrom,
  quotePlace,
  quoteReview,
  quoteSignatories,
  quoteStateFromAnswers,
  requirementAnnex,
  type DerivedPart,
  type QuoteDocContext,
  type QuoteState,
} from "../src/quotation/index.js";

const EXPECTED = join(__dirname, "fixtures", "quotation-poc", "reference", "expected");
const TODAY = "2026-12-24";
const sample = (name: string) => (JSON.parse(readFileSync(join(EXPECTED, name), "utf8")) as { answers: Record<string, string> }).answers;

const BANK = { beneficiary: "Testron Engineering FZC LLC", bankName: "Example Bank", accountNumber: "0123456789", iban: "AE070331234567890123456", swift: "EXAMAEAD" };

function ctx(over: Partial<QuoteDocContext> = {}): QuoteDocContext {
  return {
    issuing: "uae",
    number: "",
    revision: 0,
    currency: "AED",
    enquiryRef: "",
    creatorName: "Quote Maker",
    customer: { name: "Example Customer LLC", address: "1 Example Street", contact: "A Buyer", email: "buyer@example.com", phone: "+000", country: "United Arab Emirates", state: "Dubai", taxLabel: "TRN" },
    masters: {
      bank: BANK,
      signatories: { people: [{ name: "Signer One", title: "Director", signature: "data:image/png;base64,AAAA" }] },
      machine_models: { models: [{ model: "TSE 40/48", summary: "Screw diameter | 40 mm", spec: "L/D | 48" }] },
    },
    unconfirmedMasters: [],
    requirement: null,
    ...over,
  };
}

const machineAnswers = () => formValuesToAnswers("machinery", sample("TE-QF-001-sample-1.json"));

describe("requirement annexure", () => {
  it("lists only answered questions, under the form's own code and sections", () => {
    const a = requirementAnnex("machine", machineAnswers());
    expect(a).not.toBeNull();
    expect(a!.code).toBe("TE-QF-001");
    expect(a!.sections.length).toBeGreaterThan(0);
    const rows = a!.sections.flatMap((s) => s.rows);
    expect(rows.length).toBeGreaterThan(5);
    for (const [label, text] of rows) {
      expect(label.trim()).not.toBe("");
      expect(text.trim()).not.toBe("");
      expect(text.trim()).not.toMatch(/^n\/?a$/i);
    }
  });

  it("is null when nothing was answered", () => {
    expect(requirementAnnex("machine", undefined)).toBeNull();
    expect(requirementAnnex("spares", {})).toBeNull();
  });

  it("is printed only when the part's annexure page is switched on", () => {
    const answers = machineAnswers();
    const S = quoteStateFromAnswers("machine", answers, { today: TODAY });
    const c = ctx({ requirement: { machinery: answers } });
    expect(quoteAnnex(c, S).machine?.code).toBe("TE-QF-001");
    const titles = (s: QuoteState) => buildQuotePages(quotePagesInputFrom(c, s, { draft: true })).spec.sections.map((p) => p.title);
    expect(titles(S)).not.toContain("Annexure: Requirement Record");
    S.q.machine!.on.annex = true;
    expect(titles(S)).toContain("Annexure: Requirement Record");
  });
});

describe("bank details", () => {
  it("count as placeholders while missing, incomplete or holding placeholder text", () => {
    expect(bankDetailsArePlaceholders(undefined)).toBe(true);
    expect(bankDetailsArePlaceholders({ beneficiary: "Testron" })).toBe(true);
    expect(bankDetailsArePlaceholders({ ...BANK, iban: "To be confirmed" })).toBe(true);
    expect(bankDetailsArePlaceholders({ ...BANK, accountNumber: "XXXXXXXX" })).toBe(true);
    expect(bankDetailsArePlaceholders({ ...BANK, swift: "TBA" })).toBe(true);
    expect(bankDetailsArePlaceholders(BANK)).toBe(false);
  });
});

describe("machine model against the inputs", () => {
  const D = (d: string, ld: string) => ({ g: { x: { d, ld } } }) as unknown as DerivedPart;
  const model = { name: "TSE 40/48", summary: [], spec: [] };

  it("reads the screw size from the model name", () => {
    expect(modelSize("TSE 40/48")).toEqual({ d: 40, ld: 48 });
    expect(modelSize("TSE 120/60")).toEqual({ d: 120, ld: 60 });
    expect(modelSize("Custom line")).toBeNull();
  });

  it("warns only when both sizes are known and differ", () => {
    expect(modelMismatch(model, D("40", "48"))).toBeNull();
    expect(modelMismatch(model, D("35", "48"))).toMatch(/TSE 40\/48 has a 40 mm screw at L\/D 48, but the inputs work out 35 mm at L\/D 48/);
    expect(modelMismatch(model, D("40", "44"))).not.toBeNull();
    expect(modelMismatch(model, D("", "48"))).toBeNull();
    expect(modelMismatch({ ...model, name: "Custom line" }, D("35", "48"))).toBeNull();
  });
});

describe("page input from the document context", () => {
  it("takes the customer's place from the quote's override, else the Company record", () => {
    const S = quoteStateFromAnswers("spares", undefined, { today: TODAY });
    expect(quotePlace(ctx(), S)).toEqual({ country: "United Arab Emirates", state: "Dubai" });
    S.doc = { place: { country: "Oman", state: "" } };
    expect(quotePlace(ctx(), S)).toEqual({ country: "Oman", state: "Dubai" });
    expect(quotePagesInputFrom(ctx(), S, { draft: true }).settings.place).not.toBe(quotePagesInputFrom(ctx(), quoteStateFromAnswers("spares", undefined, { today: TODAY }), { draft: true }).settings.place);
  });

  it("prints a signatory only when the chosen name is in the master, and never its images", () => {
    const S = quoteStateFromAnswers("spares", undefined, { today: TODAY });
    expect(quoteSignatories(ctx())).toEqual([{ name: "Signer One", title: "Director" }]);
    S.doc = { signatory: "Someone Else" };
    expect(quotePagesInputFrom(ctx(), S, { draft: true }).signatory).toBeNull();
    S.doc = { signatory: "Signer One" };
    expect(quotePagesInputFrom(ctx(), S, { draft: false }).signatory).toEqual({ name: "Signer One", title: "Director" });
  });

  it("uses the quote's enquiry reference before the wizard's, and the creator as the default preparer", () => {
    const S = quoteStateFromAnswers("spares", undefined, { today: TODAY }, { reference: "Wizard ref" });
    expect(quotePagesInputFrom(ctx(), S, { draft: true })).toMatchObject({ reference: "Wizard ref", preparedBy: "Quote Maker", draft: true });
    expect(quotePagesInputFrom(ctx({ enquiryRef: "Trade fair" }), S, { draft: true }).reference).toBe("Trade fair");
  });

  it("gives each part's own Incoterm basis when the parts differ", () => {
    const S = quoteStateFromAnswers("machine", machineAnswers(), { today: TODAY });
    const spares = quoteStateFromAnswers("spares", undefined, { today: TODAY });
    S.q.spares = spares.q.spares!;
    S.q.machine!.t.inco = "FOB Jebel Ali";
    S.q.spares!.t.inco = "EXW Ajman";
    const html = JSON.stringify(buildQuotePages(quotePagesInputFrom(ctx(), S, { draft: true })).spec);
    expect(html).toContain("on FOB basis for Machinery and EXW basis for Spares.");
    S.q.spares!.t.inco = "FOB Jebel Ali";
    expect(JSON.stringify(buildQuotePages(quotePagesInputFrom(ctx(), S, { draft: true })).spec)).toContain("on FOB basis.");
  });
});

describe("review", () => {
  it("adds a non-blocking warning when the chosen model does not match the inputs", () => {
    const S = quoteStateFromAnswers("machine", machineAnswers(), { today: TODAY });
    const D = buildQuotePages(quotePagesInputFrom(ctx(), S, { draft: true })).derived.machine!;
    const size = `${D.g.x.d}/${D.g.x.ld}`;
    S.doc = { models: { machine: size === "40/48" ? "TSE 50/44" : "TSE 40/48" } };
    const c = ctx({ masters: { ...ctx().masters, machine_models: { models: [{ model: "TSE 40/48", summary: "", spec: "" }, { model: "TSE 50/44", summary: "", spec: "" }] } } });
    const mismatch = quoteReview(c, S).find((i) => i.code === "model_mismatch");
    expect(mismatch).toMatchObject({ blocking: false, part: "machine" });
    S.doc = { models: { machine: `TSE ${size}` } };
    const same = ctx({ masters: { ...ctx().masters, machine_models: { models: [{ model: `TSE ${size}`, summary: "", spec: "" }] } } });
    expect(quoteReview(same, S).some((i) => i.code === "model_mismatch")).toBe(false);
  });

  it("blocks on placeholder bank details", () => {
    const S = quoteStateFromAnswers("spares", undefined, { today: TODAY });
    const codes = (c: QuoteDocContext) => quoteReview(c, S).filter((i) => i.blocking).map((i) => i.code);
    expect(codes(ctx({ masters: { ...ctx().masters, bank: { ...BANK, iban: "placeholder" } } }))).toContain("bank_placeholders");
    expect(codes(ctx())).not.toContain("bank_placeholders");
  });
});

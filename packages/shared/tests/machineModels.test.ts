/**
 * SPEC-0005-ADD-003 / SPEC-0012-ADD-003: loading a catalogue machine model into a quotation.
 * Synthetic data only.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  addModelLine,
  buildQuotePages,
  derivePart,
  formValuesToAnswers,
  loadModel,
  makeRowsOf,
  modelDiff,
  modelSize,
  quotePagesInputFrom,
  quoteStateFromAnswers,
  suggestModels,
  unloadModel,
  type CatalogueModel,
  type ModelLineProduct,
  type QuoteDocContext,
  type QuoteState,
} from "../src/quotation/index.js";

const EXPECTED = join(__dirname, "fixtures", "quotation-poc", "reference", "expected");
const answers = () => formValuesToAnswers("machinery", (JSON.parse(readFileSync(join(EXPECTED, "TE-QF-001-sample-1.json"), "utf8")) as { answers: Record<string, string> }).answers);
const state = (): QuoteState => quoteStateFromAnswers("machine", answers(), { today: "2026-12-25" });
const ruleKeys = (S: QuoteState) => derivePart(S, "machine").all.filter((l) => l.src !== "man").map((l) => l.key);

const model: CatalogueModel = {
  id: 7, code: "TSE-40", name: "TSE 40/48", description: "", industryCodes: ["food"], summary: "Screw diameter | 40 mm", spec: "L/D | 48\nMain motor | 55 kW", confirmed: true, active: true, version: 3,
  lines: [
    { id: 1, position: 1, grp: "Extruder", productId: 11, item: "Gearbox", spec: "Twin screw, 55 kW", qty: "1", unit: "no.", optional: false, note: "" },
    { id: 2, position: 2, grp: "Extruder", productId: 12, item: "Base frame", spec: "Fabricated", qty: "1", unit: "set", optional: false, note: "" },
    { id: 3, position: 3, grp: "Downstream", productId: null, item: "Strand pelletiser", spec: "", qty: "1", unit: "no.", optional: true, note: "" },
  ],
};
const products = new Map<number, ModelLineProduct>([
  [11, { id: 11, code: "GBX-55", source: "bought_in", make: "Example Gears", model: "EG-55", assembly: "Drive" }],
  [12, { id: 12, code: "BF-40", source: "in_house", make: "", model: "", assembly: "" }],
]);

const ctx = (): QuoteDocContext => ({
  issuing: "uae", number: "", revision: 0, currency: "AED", enquiryRef: "", creatorName: "Quote Maker",
  customer: { name: "Example Customer LLC", address: "1 Example Street", contact: "", email: "", phone: "", country: "United Arab Emirates", state: "Dubai", taxLabel: "TRN" },
  masters: { component_makes: { makes: [{ assembly: "Old", item: "Old item", make: "Old make" }] } },
  unconfirmedMasters: [], requirement: null,
});

describe("loading a machine model", () => {
  it("puts the model's lines in the BOM in their groups, linked to products, and the rule lines out of scope", () => {
    const S = state();
    const keys = ruleKeys(S);
    expect(keys.length).toBeGreaterThan(3);
    S.q.machine = loadModel(S.q.machine!, model, products, keys);
    const D = derivePart(S, "machine");
    expect(D.lines.map((l) => [l.grp, l.item])).toEqual([["Extruder", "Gearbox"], ["Extruder", "Base frame"]]);
    expect(D.none.length).toBe(keys.length);
    expect(S.q.machine.pl).toEqual({ "mm-1": 11, "mm-2": 12 });
    expect(S.q.machine.mm).toMatchObject({ id: 7, version: 3, name: "TSE 40/48" });
    // The optional line is offered, not added.
    expect(modelDiff(S.q.machine, model).optional.map((l) => l.id)).toEqual([3]);
  });

  it("prints the model sheet and a make table built from the BOM's bought-in lines", () => {
    const S = state();
    S.q.machine = loadModel(S.q.machine!, model, products, ruleKeys(S));
    expect(makeRowsOf(S.q.machine)).toEqual([{ assembly: "Drive", item: "Gearbox", make: "Example Gears EG-55" }]);
    const text = JSON.stringify(buildQuotePages(quotePagesInputFrom(ctx(), S, { draft: true })));
    expect(text).toContain("Example Gears EG-55");
    expect(text).toContain("TSE 40/48 Specification");
    expect(text).not.toContain("Old make");
  });

  it("marks changes from the model, and reloading brings the model back while hand-added lines stay", () => {
    const S = state();
    const keys = ruleKeys(S);
    let part = loadModel(S.q.machine!, model, products, keys);
    part = { ...part, e: { "mm-1": { qty: { b: "1", v: "2" } } }, add: [...part.add, { key: "hand", item: "Spare screen", spec: "", m: "none", moc: "Not applicable", qty: 4, unit: "no." }] };
    part = addModelLine(part, model.lines[2]!);
    const diff = modelDiff(part, model);
    expect(diff.changed).toEqual([{ lineId: 1, item: "Gearbox", fields: [{ field: "qty", from: "1", to: "2" }] }]);
    expect(diff.optional).toEqual([]);
    const reloaded = loadModel(part, { ...model, version: 4, lines: model.lines.slice(1) }, products, keys);
    expect(reloaded.add.map((x) => x.key)).toEqual(["hand", "mm-2"]);
    expect(reloaded.e["mm-1"]).toBeUndefined();
    expect(reloaded.mm?.version).toBe(4);
  });

  it("unloading gives the rule-built BOM back exactly, form evidence included", () => {
    const S = state();
    const before = derivePart(S, "machine").lines.map((l) => l.key);
    const sp = structuredClone(S.q.machine!.sp);
    S.q.machine = unloadModel(loadModel(S.q.machine!, model, products, ruleKeys(S)));
    expect(derivePart(S, "machine").lines.map((l) => l.key)).toEqual(before);
    expect(S.q.machine.mm).toBeNull();
    expect(S.q.machine.sp).toEqual(sp);
  });

  it("a scope the user chose for a rule line is kept", () => {
    const S = state();
    const keys = ruleKeys(S);
    S.q.machine!.sp[keys[0]!] = { s: "C", src: "you", e: "Customer supplies", chk: true };
    S.q.machine = loadModel(S.q.machine!, model, products, keys);
    expect(S.q.machine.sp[keys[0]!]?.s).toBe("C");
    expect(unloadModel(S.q.machine).sp[keys[0]!]?.s).toBe("C");
  });
});

describe("suggestModels", () => {
  it("puts the lead's industry first, then the model matching the rule size; inactive models are left out", () => {
    const list = [
      { name: "TSE 50/40", industryCodes: ["plastics"], active: true },
      { name: "TSE 40/48", industryCodes: ["food"], active: true },
      { name: "TSE 30/40", industryCodes: ["food"], active: true },
      { name: "TSE 40/48 old", industryCodes: ["food"], active: false },
    ];
    const out = suggestModels(list, "food", { d: 40, ld: 48 }, modelSize);
    expect(out.map((o) => [o.model.name, o.forIndustry, o.matchesRules])).toEqual([
      ["TSE 40/48", true, true],
      ["TSE 30/40", true, false],
      ["TSE 50/40", false, false],
    ]);
  });
});

describe("make changes", () => {
  it("a changed make on a catalogue line is listed in the revision change list; nothing changes without one", async () => {
    const { diffPartRevisions, snapshotPart } = await import("../src/quotation/index.js");
    const S = state();
    S.q.machine = loadModel(S.q.machine!, model, products, ruleKeys(S));
    const before = snapshotPart(S, 1, "machine");
    expect(diffPartRevisions(before, snapshotPart(S, 1, "machine")).changes).toEqual([]);
    const next = structuredClone(S);
    next.q.machine!.add = next.q.machine!.add.map((x) => (x.key === "mm-1" ? { ...x, mk: "Other Gears OG-55" } : x));
    const changes = diffPartRevisions(before, snapshotPart(next, 1, "machine")).changes;
    expect(changes).toEqual([expect.objectContaining({ area: "Bill of materials", item: "Gearbox", field: "make", from: "Example Gears EG-55", to: "Other Gears OG-55" })]);
  });
});

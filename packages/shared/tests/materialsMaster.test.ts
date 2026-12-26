/**
 * CHG-000074: the Materials master and polymer-table materials by name. Synthetic data only.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_RULE_TABLES,
  MATERIALS,
  builtInMaterialRows,
  derivePart,
  formValuesToAnswers,
  isRuleTables,
  materialName,
  materialsOf,
  quoteStateFromAnswers,
  unknownRuleMaterials,
  validateMasterContent,
  type QuoteState,
  type RuleTables,
} from "../src/quotation/index.js";

const EXPECTED = join(__dirname, "fixtures", "quotation-poc", "reference", "expected");
const answers = () => formValuesToAnswers("machinery", (JSON.parse(readFileSync(join(EXPECTED, "TE-QF-001-sample-1.json"), "utf8")) as { answers: Record<string, string> }).answers);
const state = (): QuoteState => quoteStateFromAnswers("machine", answers(), { today: "2026-12-26" });

/** The default tables with every screw and barrel position written as its name. */
const named = (): RuleTables => ({
  ...DEFAULT_RULE_TABLES,
  P: Object.fromEntries(Object.entries(DEFAULT_RULE_TABLES.P).map(([k, r]) => [k, [r[0], materialName("screw", r[1]), materialName("barrel", r[2])] as const])),
});
const bom = (S: QuoteState) => derivePart(S, "machine").all.map((l) => [l.key, l.moc, l.mocs.join("|")].join(" "));

describe("materials master", () => {
  it("gives the same BOM with names as with the old positions, for every polymer", () => {
    for (const poly of Object.keys(DEFAULT_RULE_TABLES.P)) {
      const a = state();
      a.q.machine!.v.poly = poly;
      const b = structuredClone(a);
      b.m.rules = named();
      expect(bom(b)).toEqual(bom(a));
    }
  });

  it("built-in rows read back as the built-in lists", () => {
    const lists = materialsOf({ materials: builtInMaterialRows() })!;
    expect(lists.barrel).toEqual([...MATERIALS.barrel]);
    expect(materialsOf({ materials: [] })).toBeUndefined();
  });

  it("offers only materials in use, and moves a rule's retired choice to the first in use", () => {
    const rows = builtInMaterialRows().map((r) => (r.type === "shaft" && r.name === "EN 24" ? { ...r, active: "no" } : r));
    rows.push({ type: "barrel", name: "Bimetallic liner, premium", active: "yes" });
    const S = state();
    S.m.materials = materialsOf({ materials: rows });
    const D = derivePart(S, "machine");
    const shaft = D.all.find((l) => l.key === "sh")!;
    expect(shaft.mocs).not.toContain("EN 24");
    expect(shaft.moc).toBe("EN 19");
    expect(D.all.find((l) => l.key === "bf")!.mocs).toContain("Bimetallic liner, premium");
  });

  it("accepts material names in the rule tables and reports names missing from the master", () => {
    const t = named();
    expect(isRuleTables(t)).toBe(true);
    expect(unknownRuleMaterials(t, undefined)).toEqual([]);
    const lists = materialsOf({ materials: builtInMaterialRows().filter((r) => r.name !== "D2 tool steel") });
    expect(unknownRuleMaterials(t, lists).some((x) => x.endsWith(": D2 tool steel"))).toBe(true);
    expect(isRuleTables({ ...t, P: { X: [0.2, "", 0] } })).toBe(false);
  });

  it("finds a retired material behind an old position number too", () => {
    const lists = materialsOf({ materials: builtInMaterialRows().map((r) => (r.name === "D2 tool steel" ? { ...r, active: "no" } : r)) });
    expect(unknownRuleMaterials(DEFAULT_RULE_TABLES, lists).some((x) => x.endsWith(": D2 tool steel"))).toBe(true);
  });

  it("refuses a type with every material retired", () => {
    const rows = [{ type: "seal", name: "PTFE", active: "no" }];
    expect(validateMasterContent("materials", { materials: rows }).ok).toBe(false);
  });

  it("warns when a rule's material was retired, until the user chooses one", () => {
    const S = state();
    S.m.materials = materialsOf({ materials: builtInMaterialRows().map((r) => (r.name === "EN 24" ? { ...r, active: "no" } : r)) });
    expect(derivePart(S, "machine").g.fl.some((m) => m.startsWith("Screw shaft: EN 24"))).toBe(true);
    S.q.machine!.e.sh = { moc: { v: "EN 19", b: "EN 19" } };
    expect(derivePart(S, "machine").g.fl.some((m) => m.startsWith("Screw shaft: EN 24"))).toBe(false);
  });

  it("refuses the same material twice under one type", () => {
    const r = validateMasterContent("materials", { materials: [{ type: "die", name: "SS 316L", active: "yes" }, { type: "die", name: "ss 316l", active: "yes" }] });
    expect(r.ok).toBe(false);
  });
});

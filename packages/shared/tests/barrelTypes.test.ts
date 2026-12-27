/**
 * CHG-000082: own barrel types in Masters → Suggestion rules. Synthetic data only.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  barrelBehaviour,
  barrelPurposes,
  barrelTypesOf,
  derivePart,
  emptyMasterContent,
  formValuesToAnswers,
  isRuleTables,
  quoteStateFromAnswers,
  ruleOptionsOf,
  validateMasterContent,
  withBarrelRules,
  type QuoteState,
} from "../src/quotation/index.js";

const EXPECTED = join(__dirname, "fixtures", "quotation-poc", "reference", "expected");
const answers = () => formValuesToAnswers("machinery", (JSON.parse(readFileSync(join(EXPECTED, "TE-QF-001-sample-1.json"), "utf8")) as { answers: Record<string, string> }).answers);
const LINED = { t: "Closed with liner", item: "Lined closed barrel", as: "Closed" as const };
const TWIN = { t: "Twin side feed", item: "Twin side-feed barrel", as: "Side" as const };
const state = (): QuoteState => {
  const S = quoteStateFromAnswers("machine", answers(), { today: "2026-12-27" });
  S.m.rules = { ...withBarrelRules(S.m.rules), BT: [LINED, TWIN] };
  Object.assign(S.q.machine!.v, { side: 1, vac: "No", ld: 40, d: 40 });
  return S;
};
const rulesContent = (rows: Array<Record<string, string>>) => ({ ...emptyMasterContent("rules"), barrelTypes: rows });

describe("barrel types master", () => {
  it("saves own types and refuses built-in names, duplicates and half-filled rows", () => {
    const ok = validateMasterContent("rules", rulesContent([{ name: "Closed with liner", item: "Lined closed barrel", as: "Closed", active: "yes" }, { name: "", item: "", as: "", active: "" }]));
    expect(ok.ok && (ok.value.barrelTypes as unknown[]).length).toBe(1);
    for (const name of ["Closed", "vacuum vent", "Feed"]) expect(validateMasterContent("rules", rulesContent([{ name, item: "X", as: "Closed", active: "yes" }])).ok, name).toBe(false);
    expect(validateMasterContent("rules", rulesContent([{ name: "A", item: "X", as: "Closed", active: "" }, { name: "a", item: "Y", as: "Vent", active: "" }])).ok).toBe(false);
    expect(validateMasterContent("rules", rulesContent([{ name: "A", item: "", as: "Closed", active: "" }])).ok).toBe(false);
    expect(validateMasterContent("rules", rulesContent([{ name: "__proto__", item: "X", as: "Closed", active: "" }])).ok).toBe(false);
  });

  it("puts the types in use into the rule tables, even when the JSON tables are empty", () => {
    const { rules } = ruleOptionsOf(rulesContent([{ name: "Closed with liner", item: "Lined closed barrel", as: "Closed", active: "yes" }, { name: "Old", item: "Old barrel", as: "Vent", active: "no" }]));
    expect(rules?.BT).toEqual([LINED, { t: "Old", item: "Old barrel", as: "Vent", off: true }]);
    expect(barrelTypesOf(rules).map((x) => x.t)).not.toContain("Old");
    expect(isRuleTables({ ...rules, BT: [{ t: "Closed", item: "X", as: "Closed" }] })).toBe(false);
    expect(isRuleTables({ ...rules, BT: [LINED, { ...LINED, t: "closed WITH liner" }] })).toBe(false);
    expect(rules?.P).toBeTruthy();
    expect(isRuleTables(rules)).toBe(true);
    expect(isRuleTables({ ...rules, BT: [{ t: "X", item: "Y", as: "Other" }] })).toBe(false);
    expect(ruleOptionsOf(emptyMasterContent("rules")).rules).toBeUndefined();
  });

  it("lists the built-ins first and knows what each type behaves like", () => {
    expect(barrelTypesOf({ BT: [LINED] }).map((x) => x.t)).toEqual(["Closed", "Vent", "Side", "Vac", "Closed with liner"]);
    expect(barrelBehaviour("Closed with liner", { BT: [LINED] })).toBe("Closed");
    expect(barrelBehaviour("Gone", { BT: [] })).toBe("Closed");
    expect(barrelBehaviour("Vac", null)).toBe("Vac");
  });
});

describe("barrel layouts with own types", () => {
  it("gives an own type its own BOM line and counts it like its behaviour", () => {
    const S = state();
    const q = S.q.machine!;
    q.bl = [{ t: "Feed", len: 4 }, { t: "Closed", len: 4 }, { t: "Vent", len: 4 }, { t: "Twin side feed", len: 4 }, { t: "Closed with liner", len: 4 }, ...Array.from({ length: 5 }, () => ({ t: "Closed", len: 4 }))];
    q.blLd = 40;
    const D = derivePart(S, "machine");
    expect(D.g.x.custom).toBe(true);
    expect(D.all.find((l) => l.key === "bx-closed_with_liner")).toMatchObject({ item: "Lined closed barrel", qty: 1 });
    expect(D.all.find((l) => l.key === "bx-twin_side_feed")).toMatchObject({ item: "Twin side-feed barrel", qty: 1 });
    expect(D.all.some((l) => l.key === "bs")).toBe(false);
    expect(D.all.find((l) => l.key === "bc")?.qty).toBe(6);
    expect(D.g.strip[3]).toMatchObject({ t: "Twin side feed", k: "Side", c: "k" });
    expect(D.g.strip[4]?.k).toBe("Closed");
    expect(barrelPurposes(D.g.strip)[3]).toEqual(["side", "Side feeding", "Twin side feed"]);
  });

  it("drops a layout whose own side-feed type no longer matches the side feeders", () => {
    const S = state();
    const q = S.q.machine!;
    q.v.side = 0;
    q.bl = [{ t: "Feed", len: 4 }, { t: "Twin side feed", len: 4 }, ...Array.from({ length: 8 }, () => ({ t: "Closed", len: 4 }))];
    q.blLd = 40;
    expect(derivePart(S, "machine").g.x.custom).toBe(false);
  });

  it("warns when the last barrel does not behave like a closed one, and not for a lined closed one", () => {
    const S = state();
    const q = S.q.machine!;
    q.v.side = 0;
    q.bl = [{ t: "Feed", len: 4 }, ...Array.from({ length: 8 }, () => ({ t: "Closed", len: 4 })), { t: "Closed with liner", len: 4 }];
    q.blLd = 40;
    expect(derivePart(S, "machine").g.fl.some((x) => x.startsWith("The last barrel is not closed"))).toBe(false);
  });
});

describe("own barrel types after the master changes", () => {
  const layout = (S: QuoteState) => {
    const q = S.q.machine!;
    q.v.side = 0;
    q.bl = [{ t: "Feed", len: 4 }, { t: "Closed with liner", len: 4 }, ...Array.from({ length: 8 }, () => ({ t: "Closed", len: 4 }))];
    q.blLd = 40;
  };

  it("keeps a retired type's barrels in the BOM and counted as before", () => {
    const S = state();
    S.m.rules.BT = [TWIN, { ...LINED, off: true }];
    layout(S);
    const D = derivePart(S, "machine");
    expect(D.all.find((l) => l.key === "bx-closed_with_liner")).toMatchObject({ item: "Lined closed barrel", qty: 1 });
    expect(D.all.find((l) => l.key === "bc")?.qty).toBe(8);
  });

  it("keeps a removed type's barrels as a plain barrel line", () => {
    const S = state();
    S.m.rules.BT = [];
    layout(S);
    const D = derivePart(S, "machine");
    expect(D.all.find((l) => l.key === "bx-closed_with_liner")).toMatchObject({ item: "Closed with liner barrel", qty: 1 });
  });

  it("keeps each type's BOM line key when another type is removed", () => {
    const S = state();
    S.m.rules.BT = [LINED];
    layout(S);
    expect(derivePart(S, "machine").all.some((l) => l.key === "bx-closed_with_liner")).toBe(true);
  });
});

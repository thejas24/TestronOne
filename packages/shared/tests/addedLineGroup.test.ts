/**
 * CHG-000073: a product added from the item list can be put in any BOM group of its part.
 * Synthetic data only.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { derivePart, formValuesToAnswers, quoteStateFromAnswers, type AddedLine, type QuoteState } from "../src/quotation/index.js";

const EXPECTED = join(__dirname, "fixtures", "quotation-poc", "reference", "expected");
const answers = () => formValuesToAnswers("machinery", (JSON.parse(readFileSync(join(EXPECTED, "TE-QF-001-sample-1.json"), "utf8")) as { answers: Record<string, string> }).answers);
const state = (): QuoteState => quoteStateFromAnswers("machine", answers(), { today: "2026-12-26" });
const line = (key: string, g?: string): AddedLine => ({ key, item: `Item ${key}`, spec: "", m: "none", moc: "Bought-out item", qty: 1, unit: "no.", ...(g ? { g } : {}) });

describe("added line BOM group", () => {
  it("goes to Additional items when no group is set", () => {
    const S = state();
    S.q.machine!.add.push(line("cat-a"));
    const D = derivePart(S, "machine");
    expect(D.lines.find((l) => l.key === "cat-a")?.grp).toBe("Additional items");
    expect(D.groups.at(-1)).toBe("Additional items");
  });

  it("joins an existing group, at its end, without adding a group", () => {
    const S = state();
    const before = derivePart(S, "machine").groups;
    S.q.machine!.add.push(line("cat-b", "Extruder"));
    const D = derivePart(S, "machine");
    expect(D.groups).toEqual(before);
    const extruder = D.lines.filter((l) => l.grp === "Extruder");
    expect(extruder.at(-1)?.key).toBe("cat-b");
    expect(D.groups).not.toContain("Additional items");
  });

  it("stays supplied in a group the scope preset leaves out once the user's choice is recorded", () => {
    const S = state();
    const q = S.q.machine!;
    q.pre = "extruder";
    q.add.push(line("cat-c", "Feeding and venting"));
    expect(derivePart(S, "machine").none.some((l) => l.key === "cat-c")).toBe(true);
    q.sp["cat-c"] = { s: "T", src: "you", e: "", chk: false };
    expect(derivePart(S, "machine").lines.some((l) => l.key === "cat-c")).toBe(true);
  });
});

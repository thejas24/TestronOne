/**
 * CHG-000075: barrel layouts of mixed lengths and heaters by length. Synthetic data only.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_RULE_TABLES,
  derivePart,
  diffPartRevisions,
  snapshotPart,
  formValuesToAnswers,
  isRuleTables,
  quoteStateFromAnswers,
  suggestBarrels,
  withBarrelRules,
  type QuoteState,
} from "../src/quotation/index.js";

const EXPECTED = join(__dirname, "fixtures", "quotation-poc", "reference", "expected");
const answers = () => formValuesToAnswers("machinery", (JSON.parse(readFileSync(join(EXPECTED, "TE-QF-001-sample-1.json"), "utf8")) as { answers: Record<string, string> }).answers);
const older = (): QuoteState => quoteStateFromAnswers("machine", answers(), { today: "2026-12-26" });
const current = (): QuoteState => {
  const S = older();
  S.m.rules = withBarrelRules(S.m.rules);
  const q = S.q.machine!;
  q.v.side = 0;
  q.v.vac = "No";
  q.v.ld = 40;
  q.v.d = 40;
  return S;
};
const lens = (s: ReturnType<typeof suggestBarrels>) => s?.map((b) => b.len);
const sum = (s: ReturnType<typeof suggestBarrels>) => (s ?? []).reduce((a, b) => a + b.len, 0);

describe("suggested barrel layout", () => {
  it("is all 4D when the L/D allows it", () => {
    for (const ld of [32, 36, 40, 44, 48, 52, 60]) {
      const s = suggestBarrels(ld, 0, false);
      expect(s?.every((b) => b.len === 4), String(ld)).toBe(true);
      expect(s?.length).toBe(ld / 4);
    }
  });

  it("makes up other L/D values with as many 4D barrels as possible", () => {
    expect(lens(suggestBarrels(42, 0, false))).toEqual([4, 4, 4, 4, 4, 4, 4, 4, 6, 4]);
    expect(sum(suggestBarrels(46, 0, false))).toBe(46);
    expect(sum(suggestBarrels(41, 0, false))).toBe(41);
    for (let ld = 16; ld <= 80; ld++) {
      const s = suggestBarrels(ld, 0, false);
      expect(sum(s), String(ld)).toBe(ld);
      expect([4, 6]).toContain(s![0]!.len);
      expect([2, 4]).toContain(s!.at(-1)!.len);
    }
  });

  it("keeps the feed first and places side feed and vacuum as before", () => {
    const s = suggestBarrels(40, 1, true)!;
    expect(s.map((b) => b.t)).toEqual(["Feed", "Closed", "Vent", "Side", "Closed", "Closed", "Closed", "Closed", "Vac", "Closed"]);
  });
});

describe("machine BOM with barrel rules", () => {
  it("leaves drafts made before the barrel rules unchanged", () => {
    const S = older();
    expect(S.m.rules.BL).toBeUndefined();
    const D = derivePart(S, "machine");
    expect(D.all.find((l) => l.key === "ht")?.spec).toMatch(/kW per barrel/);
    expect(D.g.block).toBeUndefined();
  });

  it("counts heaters by length: 40 L/D, all 4D, is 36 heaters and 9 kW", () => {
    const D = derivePart(current(), "machine");
    const ht = D.all.find((l) => l.key === "ht")!;
    expect(ht.qty).toBe(36);
    expect(ht.spec).toBe("250 W, for 4D barrels (4 per barrel)");
    expect(D.g.x.hk).toBe(9);
    expect(D.all.find((l) => l.key === "sv")?.qty).toBe(9);
    expect(D.all.find((l) => l.key === "bf")?.spec).toBe("40 mm, 4D (160 mm), water cooled");
    expect(D.all.find((l) => l.key === "bc")?.qty).toBe(9);
  });

  it("lists mixed lengths as their own lines, with no heaters on 1D barrels", () => {
    const S = current();
    S.q.machine!.bl = [{ t: "Feed", len: 6 }, ...Array.from({ length: 7 }, () => ({ t: "Closed", len: 4 })), { t: "Closed", len: 1 }, { t: "Closed", len: 1 }, { t: "Closed", len: 4 }];
    const D = derivePart(S, "machine");
    expect(D.g.block).toBeUndefined();
    expect(D.all.find((l) => l.key === "bf")?.spec).toBe("40 mm, 6D (240 mm), water cooled");
    expect(D.all.find((l) => l.key === "bc-1")?.qty).toBe(2);
    expect(D.all.find((l) => l.key === "bc")?.qty).toBe(8);
    expect(D.all.find((l) => l.key === "ht")?.qty).toBe(32);
    expect(D.all.some((l) => l.key === "ht-1")).toBe(false);
    expect(D.all.find((l) => l.key === "sv")?.qty).toBe(10);
    expect(D.g.strip.map((c) => c.len)).toEqual([6, 4, 4, 4, 4, 4, 4, 4, 1, 1, 4]);
  });

  it("stops the quotation when the layout breaks the rules", () => {
    const S = current();
    S.q.machine!.bl = [{ t: "Feed", len: 2 }, ...Array.from({ length: 9 }, () => ({ t: "Closed", len: 4 })), { t: "Closed", len: 6 }];
    S.q.machine!.blLd = 40;
    const block = derivePart(S, "machine").g.block ?? [];
    expect(block.some((b) => b.includes("add up to 44D"))).toBe(true);
    expect(block.some((b) => b.startsWith("Barrel 1 (feed) is 2D"))).toBe(true);
    expect(block.some((b) => b.startsWith("The last barrel is 6D"))).toBe(true);
  });

  it("sets aside a layout edited for another L/D, with a warning, instead of blocking", () => {
    const S = current();
    S.q.machine!.bl = Array.from({ length: 10 }, (_, i) => ({ t: i ? "Closed" : "Feed", len: 4 }));
    S.q.machine!.blLd = 40;
    S.q.machine!.v.ld = 48;
    const D = derivePart(S, "machine");
    expect(D.g.block).toBeUndefined();
    expect(D.g.x.custom).toBe(false);
    expect(D.g.strip).toHaveLength(12);
    expect(D.g.fl.some((m) => m.includes("40D but the L/D is now 48"))).toBe(true);
  });

  it("ignores malformed layout entries instead of failing", () => {
    const S = current();
    S.q.machine!.bl = ["Feed", null, {}, { t: "Closed", len: "x" }] as unknown as string[];
    expect(() => derivePart(S, "machine")).not.toThrow();
  });

  it("does not report a barrel change between an older 4D revision and the same layout now", () => {
    const S = current();
    const now = snapshotPart(S);
    const old = { ...now, barrels: now.barrels };
    delete (old as { barrelLengths?: number[] }).barrelLengths;
    expect(now.barrelLengths).toEqual(Array.from({ length: 10 }, () => 4));
    expect(diffPartRevisions(old, now).changes.some((c) => /Barrel/.test(c.item))).toBe(false);
    const six = structuredClone(now);
    six.barrelLengths = [6, 4, 4, 4, 4, 4, 4, 4, 2, 4];
    expect(diffPartRevisions(old, six).changes.some((c) => c.item === "Barrel lengths")).toBe(true);
  });

  it("reads an older types-only layout as 4D barrels", () => {
    const S = current();
    S.q.machine!.bl = ["Feed", "Closed", "Closed", "Closed", "Closed", "Closed", "Closed", "Closed", "Closed", "Closed"];
    const D = derivePart(S, "machine");
    expect(D.g.block).toBeUndefined();
    expect(D.g.x.custom).toBe(true);
    expect(D.all.find((l) => l.key === "bc")?.qty).toBe(9);
  });

  it("accepts the barrel keys in the rule tables", () => {
    expect(isRuleTables(withBarrelRules(DEFAULT_RULE_TABLES))).toBe(true);
    expect(isRuleTables({ ...withBarrelRules(DEFAULT_RULE_TABLES), BL: { feed: [], middle: [4], last: [4] } })).toBe(false);
  });
});

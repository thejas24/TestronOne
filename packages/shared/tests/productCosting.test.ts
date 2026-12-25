/**
 * SPEC-0012-ADD-002 / SPEC-0005-ADD-003: product custom fields and the internal cost and margin of
 * a quotation. Synthetic data only.
 */
import { describe, expect, it } from "vitest";
import { validateProductCustomValues, type ProductFieldDefinition } from "../src/index.js";
import { catalogueReviewIssues, computeCosting, linkedProductIds, productCostMinor, type CostingProduct, type QuotePages } from "../src/quotation/index.js";

type Built = Pick<QuotePages, "offer" | "derived">;

/** A priced quotation with the given parts: goods per part and the Testron BOM lines. */
function built(currency: string, parts: Array<{ type: "machine" | "spares"; goods: number; lines: Array<[string, number | string]> }>, discountMinor = 0, chargesMinor = 0): Built {
  const goods = parts.reduce((s, p) => s + p.goods, 0);
  return {
    offer: {
      currency,
      parts: parts.map((p) => ({ type: p.type, name: p.type, rows: [], goodsMinor: p.goods, missingRates: 0 })),
      goodsMinor: goods,
      discountPercent: "0",
      discountMinor,
      charges: [],
      chargesMinor,
      beforeTaxMinor: goods - discountMinor + chargesMinor,
      tax: { place: "export", lines: [], taxMinor: 0 },
      totalMinor: goods - discountMinor + chargesMinor,
      missingRates: 0,
      totalInWords: "",
    },
    derived: Object.fromEntries(parts.map((p) => [p.type, { lines: p.lines.map(([key, qty]) => ({ key, item: `Item ${key}`, qty, unit: "no." })) }])),
  } as unknown as Built;
}

const product = (id: number, costs: Record<string, number>, over: Partial<CostingProduct> = {}): CostingProduct => ({
  id, code: `P-${id}`, description: `Product ${id}`, source: "bought_in", make: "Make A", model: "M1", costs, confirmed: true, active: true, ...over,
});

describe("computeCosting", () => {
  it("set price with discount and charges: charges are left out on both sides, the discount comes off the price", () => {
    const b = built("INR", [{ type: "machine", goods: 1_000_000_00, lines: [["a", 2], ["b", 1]] }], 50_000_00, 25_000_00);
    const c = computeCosting(b, { machine: { a: 1, b: 2 } }, new Map([[1, product(1, { INR: 200_000 })], [2, product(2, { INR: 350_000.5 })]]));
    expect(c.total.priceMinor).toBe(950_000_00);
    expect(c.total.costMinor).toBe(2 * 200_000_00 + 350_000_50);
    expect(c.total.marginMinor).toBe(950_000_00 - 750_000_50);
    expect(c.total.marginPercent).toBe(21.1);
    expect(c.complete).toBe(true);
  });

  it("a loss shows a negative margin", () => {
    const c = computeCosting(built("AED", [{ type: "spares", goods: 1000_00, lines: [["x", 3]] }]), { spares: { x: 7 } }, new Map([[7, product(7, { AED: 400 })]]));
    expect(c.total.marginMinor).toBe(-200_00);
    expect(c.total.marginPercent).toBe(-20);
  });

  it("lines with no product, or no cost in the quote currency, count as unknown and are never converted", () => {
    const c = computeCosting(
      built("USD", [{ type: "spares", goods: 500_00, lines: [["x", 1], ["y", 1], ["z", 2]] }]),
      { spares: { x: 1, y: 2 } },
      new Map([[1, product(1, { USD: 100 })], [2, product(2, { INR: 9000 })]]),
    );
    const byKey = Object.fromEntries(c.parts[0]!.lines.map((l) => [l.key, l]));
    expect(byKey.x?.costMinor).toBe(100_00);
    expect(byKey.y?.missing).toBe("no_cost");
    expect(byKey.z?.missing).toBe("no_product");
    expect(c.total.costMinor).toBe(100_00);
    expect(c.total.unknownLines).toBe(2);
    expect(c.complete).toBe(false);
  });

  it("decimal quantities are costed exactly, in minor units", () => {
    const c = computeCosting(built("INR", [{ type: "spares", goods: 0, lines: [["q", "1.5"]] }]), { spares: { q: 3 } }, new Map([[3, product(3, { INR: 33.33 })]]));
    expect(c.parts[0]!.lines[0]!.costMinor).toBe(5000); // 1.5 × 33.33 = 49.995 → 50.00
    expect(c.total.marginPercent).toBeNull();
  });

  it("two parts share the discount by their goods, with no rounding lost", () => {
    const c = computeCosting(
      built("INR", [{ type: "machine", goods: 700_01, lines: [] }, { type: "spares", goods: 300_00, lines: [] }], 100_01),
      {},
      new Map(),
    );
    expect(c.parts.map((p) => p.priceMinor).reduce((a, b) => a + b, 0)).toBe(1000_01 - 100_01);
    expect(c.parts[0]!.priceMinor).toBe(700_01 - Math.floor((100_01 * 700_01) / 1000_01));
  });

  it("an unconfirmed linked product is a blocking review issue", () => {
    const c = computeCosting(built("INR", [{ type: "machine", goods: 1, lines: [["a", 1]] }]), { machine: { a: 4 } }, new Map([[4, product(4, { INR: 1 }, { confirmed: false })]]));
    const issues = catalogueReviewIssues(c);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ code: "product_unconfirmed", blocking: true, part: "machine" });
    expect(catalogueReviewIssues(computeCosting(built("INR", [{ type: "machine", goods: 1, lines: [["a", 1]] }]), { machine: { a: 4 } }, new Map([[4, product(4, { INR: 1 })]])))).toEqual([]);
  });

  it("helpers: cost per currency and the linked ids", () => {
    expect(productCostMinor({ inr: 12.5 } as Record<string, number>, "INR")).toBeNull();
    expect(productCostMinor({ INR: 12.5 }, "inr")).toBe(1250);
    expect(linkedProductIds({ machine: { a: 1, b: 2 }, spares: { c: 2, d: -1 } })).toEqual([1, 2]);
  });
});

const def = (over: Partial<ProductFieldDefinition>): ProductFieldDefinition => ({ id: 1, key: "k", label: "K", type: "text", options: [], required: false, showInWizard: false, position: 1, active: true, ...over });

describe("validateProductCustomValues", () => {
  const defs = [
    def({ id: 1, key: "power", label: "Power", type: "number", required: true }),
    def({ id: 2, key: "grade", label: "Grade", type: "dropdown", options: ["A", "B"] }),
    def({ id: 3, key: "ce", label: "CE marked", type: "yes_no" }),
    def({ id: 4, key: "old", label: "Old field", type: "text", active: false }),
  ];

  it("accepts good values and fills an empty yes/no as no", () => {
    expect(validateProductCustomValues(defs, { power: "7.5", grade: "B" })).toEqual({ ok: true, values: { power: 7.5, grade: "B", ce: false } });
  });

  it("refuses a missing required value, a wrong type, an unknown option and an unknown field", () => {
    expect(validateProductCustomValues(defs, {})).toMatchObject({ ok: false, field: "power" });
    expect(validateProductCustomValues(defs, { power: "fast" })).toMatchObject({ ok: false, field: "power" });
    expect(validateProductCustomValues(defs, { power: 1, grade: "C" })).toMatchObject({ ok: false, field: "grade" });
    expect(validateProductCustomValues(defs, { power: 1, colour: "red" })).toMatchObject({ ok: false, field: "colour" });
    expect(validateProductCustomValues(defs, { power: 1, ce: "yes" })).toMatchObject({ ok: false, field: "ce" });
  });

  it("keeps the values of a removed field and refuses to change them", () => {
    expect(validateProductCustomValues(defs, { power: 2 }, { old: "kept" })).toEqual({ ok: true, values: { old: "kept", power: 2, ce: false } });
    expect(validateProductCustomValues(defs, { power: 2, old: "new" }, { old: "kept" })).toMatchObject({ ok: false, field: "old" });
  });
});

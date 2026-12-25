/**
 * SPEC-0005-ADD-004: quotations in a currency other than the entity's base currency.
 * Synthetic data only.
 */
import { describe, expect, it } from "vitest";
import {
  amountInWords,
  chargesInQuoteCurrency,
  computeCosting,
  fromBaseMinor,
  fromBaseText,
  isForeign,
  normalizeRate,
  productRateIn,
  toBaseMinor,
  type CostingProduct,
  type QuotePages,
} from "../src/quotation/index.js";

const USD = { base: "AED", currency: "USD", rate: "3.6725" };

describe("exchange rates", () => {
  it("normalizes a rate and refuses anything that is not a positive number with at most 6 decimals", () => {
    expect(normalizeRate(" 3.672500 ")).toBe("3.6725");
    expect(normalizeRate("04")).toBe("4");
    expect(normalizeRate("1,000.5")).toBe("1000.5");
    for (const bad of ["", "0", "0.000", "-1", "abc", "1.1234567", "1e3", "3.6.7"]) expect(normalizeRate(bad)).toBeNull();
  });

  it("converts between base and quote currency, rounding half up once", () => {
    expect(fromBaseMinor(3672_50, "3.6725")).toBe(1000_00);
    expect(fromBaseMinor(100_00, "3.6725")).toBe(27_23); // 27.229... → 27.23
    expect(toBaseMinor(1000_00, "3.6725")).toBe(3672_50);
    expect(toBaseMinor(1, "3.6725")).toBe(4); // 3.6725 fils → 4
    expect(fromBaseText("1250", "3.6725")).toBe("340.37");
  });

  it("is foreign only when the currencies differ", () => {
    expect(isForeign(USD)).toBe(true);
    expect(isForeign({ base: "AED", currency: "AED", rate: null })).toBe(false);
    expect(isForeign(null)).toBe(false);
  });

  it("a product's own rate in the quote currency wins; else its base rate is converted; else none", () => {
    expect(productRateIn({ USD: 300, AED: 1250 }, USD)).toEqual({ rate: "300", converted: false });
    expect(productRateIn({ AED: 1250 }, USD)).toEqual({ rate: "340.37", converted: true });
    expect(productRateIn({ AED: 1250 }, { ...USD, rate: null })).toBeNull();
    expect(productRateIn({ INR: 9000 }, USD)).toBeNull();
  });
});

describe("amount in words", () => {
  it("names the new currencies", () => {
    expect(amountInWords(1000_50, "USD")).toBe("US Dollars One Thousand and Cents Fifty Only");
    expect(amountInWords(250_00, "GBP")).toBe("Pounds Sterling Two Hundred Fifty Only");
    expect(amountInWords(12_00, "CAD")).toBe("Canadian Dollars Twelve Only");
    expect(amountInWords(5_00, "EUR")).toBe("Euros Five Only");
  });
});

describe("master charges in the quote currency", () => {
  it("converts the fixed amounts and the engineer day rate, and leaves the rest", () => {
    const content = { engineerDayRate: "1836.25", validityDays: "30", charges: [{ label: "Packing", mode: "amount", amount: "3672.5" }, { label: "Transport", mode: "extra_at_actual", amount: "" }] };
    const out = chargesInQuoteCurrency(content, USD);
    expect(out.engineerDayRate).toBe("500.00");
    expect(out.validityDays).toBe("30");
    expect(out.charges).toEqual([{ label: "Packing", mode: "amount", amount: "1000.00" }, { label: "Transport", mode: "extra_at_actual", amount: "" }]);
    expect(chargesInQuoteCurrency(content, { ...USD, rate: null })).toBe(content);
  });
});

describe("costing of a foreign-currency quotation", () => {
  const built = {
    offer: { currency: "USD", parts: [{ type: "spares", name: "spares", rows: [], goodsMinor: 2000_00, missingRates: 0 }], discountMinor: 0 },
    derived: { spares: { lines: [{ key: "a", item: "A", qty: 1, unit: "no." }, { key: "b", item: "B", qty: 2, unit: "no." }] } },
  } as unknown as Pick<QuotePages, "offer" | "derived">;
  const product = (id: number, costs: Record<string, number>): CostingProduct => ({ id, code: `P-${id}`, description: "", source: "bought_in", make: "", model: "", costs, confirmed: true, active: true });

  it("uses an own USD cost, converts an AED cost, and gives the totals in AED", () => {
    const c = computeCosting(built, { spares: { a: 1, b: 2 } }, new Map([[1, product(1, { USD: 500, AED: 9999 })], [2, product(2, { AED: 1836.25 })]]), USD);
    const [a, b] = c.parts[0]!.lines;
    expect(a!.unitCostMinor).toBe(500_00);
    expect(a!.converted).toBeUndefined();
    expect(b!.unitCostMinor).toBe(500_00);
    expect(b!.converted).toBe(true);
    expect(c.total.costMinor).toBe(1500_00);
    expect(c.total.marginMinor).toBe(500_00);
    expect(c.base).toEqual({ currency: "AED", rate: "3.6725", priceMinor: 7345_00, costMinor: 5508_75, marginMinor: 1836_25 });
  });

  it("without a rate, a base-only cost stays unknown and no base totals are given", () => {
    const c = computeCosting(built, { spares: { a: 1, b: 2 } }, new Map([[1, product(1, { USD: 500 })], [2, product(2, { AED: 1836.25 })]]), { ...USD, rate: null });
    expect(c.parts[0]!.lines[1]!.missing).toBe("no_cost");
    expect(c.base).toBeUndefined();
  });
});

describe("review fixes (SPEC-0005-ADD-004)", async () => {
  const { convertAmountText, isTwoDecimalCurrency } = await import("../src/quotation/fx.js");
  const { isDealCurrency } = await import("../src/deals.js");
  const aed = { base: "AED", currency: "AED", rate: null };
  const usd = { base: "AED", currency: "USD", rate: "3.6725" };
  const eur = { base: "AED", currency: "EUR", rate: "4" };

  it("converts typed amounts through the base currency", () => {
    expect(convertAmountText("3672.50", aed, usd)).toBe("1000.00");
    expect(convertAmountText("1000", usd, aed)).toBe("3672.50");
    expect(convertAmountText("1000", usd, eur)).toBe("918.13");
    expect(convertAmountText("", aed, usd)).toBe("");
    expect(convertAmountText("Extra at actual", aed, usd)).toBe("Extra at actual");
  });

  it("refuses currencies without 2 decimals for quotes and new deals", () => {
    expect(isTwoDecimalCurrency("USD")).toBe(true);
    expect(isTwoDecimalCurrency("JPY")).toBe(false);
    expect(isTwoDecimalCurrency("KWD")).toBe(false);
    expect(isDealCurrency("KWD")).toBe(false);
    expect(isDealCurrency("OMR")).toBe(true); // offered before this change, kept
    expect(isDealCurrency("CHF")).toBe(true);
    expect(amountInWords(125050, "OMR")).not.toContain("Baisa");
  });
});

describe("requested currency from the requirement form (CHG-000072)", async () => {
  const { formCurrencyCode } = await import("../src/quotation/formMapping.js");
  it("finds any 2-decimal ISO code in the answer", () => {
    expect(formCurrencyCode("USD")).toBe("USD");
    expect(formCurrencyCode("Price in gbp please")).toBe("GBP");
    expect(formCurrencyCode("CAD or USD")).toBe("CAD");
    expect(formCurrencyCode("KWD")).toBeNull();
    expect(formCurrencyCode("Dollars")).toBeNull();
    expect(formCurrencyCode("THE")).toBeNull();
  });
});

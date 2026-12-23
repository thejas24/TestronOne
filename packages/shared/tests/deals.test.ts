import { describe, expect, it } from "vitest";
import { DEAL_VALUE_MAX_MINOR, formatDealValue, isDealCurrency, minorToInput, parseDealValue } from "../src/deals.js";

describe("SPEC-0004-ADD-006 deal values", () => {
  it("parses amounts with separators and up to two decimals into minor units", () => {
    expect(parseDealValue("125,000.50")).toEqual({ ok: true, minor: 12_500_050 });
    expect(parseDealValue(" 125 000.5 ")).toEqual({ ok: true, minor: 12_500_050 });
    expect(parseDealValue("0")).toEqual({ ok: true, minor: 0 });
    expect(parseDealValue("007")).toEqual({ ok: true, minor: 700 });
    expect(parseDealValue("999999999999.99")).toEqual({ ok: true, minor: DEAL_VALUE_MAX_MINOR });
  });

  it("rejects empty, negative, three-decimal, non-numeric and too-large values", () => {
    for (const bad of ["", "-5", "1.234", "abc", "1e5", "1000000000000"]) {
      expect(parseDealValue(bad).ok).toBe(false);
    }
  });

  it("formats per currency and round-trips to the input box", () => {
    expect(formatDealValue(12_500_050, "AED")).toBe("AED 125,000.50");
    expect(formatDealValue(5, "INR")).toBe("INR 0.05");
    expect(minorToInput(12_500_050)).toBe("125000.50");
    expect(parseDealValue(minorToInput(4_000_000))).toEqual({ ok: true, minor: 4_000_000 });
  });

  it("accepts only listed currencies", () => {
    expect(isDealCurrency("AED")).toBe(true);
    expect(isDealCurrency("aed")).toBe(false);
    expect(isDealCurrency("XYZ")).toBe(false);
  });
});

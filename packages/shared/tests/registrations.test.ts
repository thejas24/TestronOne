import { describe, expect, it } from "vitest";
import { checkRegNumber, normaliseRegNumber, registrationTypesFor } from "../src/registrations.js";
import { MASTER_LIST_STARTER_VALUES } from "../src/masters.js";
import { findCountry } from "../src/countries.js";

describe("SPEC-0017-ADD-004 registration number formats", () => {
  it("normalises spaces, hyphens, dots, slashes and case", () => {
    expect(normaliseRegNumber(" 100-123 456.789/012 3 ")).toBe("1001234567890123");
    expect(normaliseRegNumber("27aapfu0939f1zv")).toBe("27AAPFU0939F1ZV");
  });

  it("checks the built-in formats and leaves other types free", () => {
    expect(checkRegNumber("uae_trn", "100 1234 5678 9003")).toBeNull();
    expect(checkRegNumber("uae_trn", "12345")).toMatch(/15 digits/);
    expect(checkRegNumber("in_gstin", "27AAPFU0939F1ZV")).toBeNull();
    expect(checkRegNumber("in_gstin", "27AAPFU0939F1Z")).toMatch(/GSTIN/);
    expect(checkRegNumber("in_pan", "aapfu0939f")).toBeNull();
    expect(checkRegNumber("in_pan", "AAPF0939F")).toMatch(/PAN/);
    expect(checkRegNumber("in_cin", "U74999MH2015PTC123456")).toBeNull();
    expect(checkRegNumber("in_cin", "X74999MH2015PTC123456")).toMatch(/CIN/);
    expect(checkRegNumber("sa_vat", "310123456700003")).toBeNull();
    expect(checkRegNumber("sa_vat", "210123456700003")).toMatch(/start and end with 3/);
    expect(checkRegNumber("uae_trade_licence", "CN-1234567")).toBeNull();
    expect(checkRegNumber("tax_no", "anything")).toBeNull();
    expect(checkRegNumber("tax_no", "   ")).toMatch(/Enter/);
    expect(checkRegNumber("tax_no", "x".repeat(51))).toMatch(/50/);
  });

  it("lists a country's own types first, then any-country types", () => {
    const values = MASTER_LIST_STARTER_VALUES.registrationType.map((v, i) => ({ ...v, sortOrder: i }));
    expect(registrationTypesFor(values, "United Arab Emirates").map((v) => v.code)).toEqual(["uae_trn", "uae_trade_licence", "tax_no", "company_reg_no"]);
    expect(registrationTypesFor(values, "Germany").map((v) => v.code)).toEqual(["tax_no", "company_reg_no"]);
    expect(registrationTypesFor(values, "").map((v) => v.code)).toEqual(["tax_no", "company_reg_no"]);
  });

  it("starter countries are names from the country list", () => {
    for (const v of MASTER_LIST_STARTER_VALUES.registrationType) if (v.country) expect(findCountry(v.country)?.name).toBe(v.country);
  });
});

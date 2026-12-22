import { describe, expect, it } from "vitest";
import {
  REQUIREMENT_FORMS,
  REQUIREMENT_TYPES,
  prefillAnswers,
  validateRequirementAnswers,
} from "../src/requirementForms.js";

const SECTION_IDS = {
  machinery: ["s01", "s02", "s03", "s04", "s05", "s06", "s07", "s08", "t01", "t02", "t03", "t04", "t05", "t06", "t07", "s09", "s10"],
  spares: Array.from({ length: 19 }, (_, i) => `s${String(i + 1).padStart(2, "0")}`),
  service: ["s01", "s02", "s03", "s04", "s05", "s06", "t01", "t02", "t03", "t04", "t05", "t06", "t07", "t08", "s07", "s08"],
  process_rd: ["s01", "s02", "s03", "s04", "s05", "s06", "s07", "t01", "t02", "t03", "t04", "t05", "t06", "t07", "t08", "t09", "s08", "s09"],
} as const;

describe("requirement form definitions", () => {
  it("covers every section of every PDF form", () => {
    for (const type of REQUIREMENT_TYPES) {
      expect(REQUIREMENT_FORMS[type].sections.map((s) => s.id), type).toEqual(SECTION_IDS[type]);
    }
  });

  it("has unique field ids inside each form and non-empty options", () => {
    for (const type of REQUIREMENT_TYPES) {
      const seen = new Set<string>();
      for (const section of REQUIREMENT_FORMS[type].sections) {
        for (const field of section.fields) {
          if (field.kind === "heading") continue;
          const key = field.id;
          expect(seen.has(key), `${type} duplicate ${key}`).toBe(false);
          seen.add(key);
          if (field.kind === "checks") expect(field.options.length).toBeGreaterThan(0);
        }
      }
    }
  });

  it("marks QF-002 sections 04 to 08 repeatable and the BOM as a 10-row table", () => {
    const spares = REQUIREMENT_FORMS.spares.sections;
    expect(spares.filter((s) => s.repeatable).map((s) => s.id)).toEqual(["s04", "s05", "s06", "s07", "s08"]);
    const bom = spares.find((s) => s.id === "s12")?.fields.find((f) => f.kind === "table");
    expect(bom && bom.kind === "table" && bom.rows).toBe(10);
    expect(bom && bom.kind === "table" && bom.columns).toEqual(["Description", "OEM part no.", "Drawing no.", "Dimensions", "Material", "Qty.", "Unit"]);
  });

  it("pre-fills section 01 from the lead and company", () => {
    const filled = prefillAnswers("machinery", { companyName: "Acme", contactName: "Jo", email: "a@b.c", phone: "1", website: "w", address: "Addr", country: "UAE" });
    expect(filled["company-name"]).toBe("Acme");
    expect(filled["address-and-country"]).toBe("Addr, UAE");
    expect(filled["email"]).toBe("a@b.c");
  });

  it("validates answers strictly against the allowed types", () => {
    expect(validateRequirementAnswers(["machinery"], { machinery: { "company-name": "x" } }).ok).toBe(true);
    expect(validateRequirementAnswers(["machinery"], { spares: {} }).ok).toBe(false);
    expect(validateRequirementAnswers(["machinery"], { machinery: { nope: "x" } }).ok).toBe(false);
    expect(validateRequirementAnswers(["spares"], { spares: { "@s04": [{ "element-description": "a" }] } }).ok).toBe(true);
    expect(validateRequirementAnswers(["spares"], { spares: { "@s03": [] } }).ok).toBe(false);
    expect(validateRequirementAnswers(["spares"], { spares: { "bill-of-materials": [["a", "b"]] } }).ok).toBe(true);
    expect(validateRequirementAnswers(["spares"], { spares: { "bill-of-materials": Array(11).fill([]) } }).ok).toBe(false);
  });
});

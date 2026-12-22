import { describe, expect, it } from "vitest";
import type { FormSection, RequirementFormDef } from "@testron/shared";
import { formProgress, percent, sectionProgress } from "./progress";

const plain: FormSection = {
  id: "s01", title: "01 Customer", optional: false, repeatable: false,
  fields: [
    { kind: "heading", id: "h", label: "Heading" },
    { kind: "text", id: "name", label: "Name" },
    { kind: "checks", id: "pick", label: "Pick", options: ["A", "B"] },
    { kind: "table", id: "bom", label: "BOM", columns: ["Part", "Qty"], rows: 2 },
  ],
};
const repeat: FormSection = {
  id: "s04", title: "04 Elements", optional: false, repeatable: true,
  fields: [{ kind: "text", id: "dia", label: "Diameter" }, { kind: "yesno", id: "worn", label: "Worn" }],
};
const schedule: FormSection = { id: "t01", title: "T01", optional: true, repeatable: false, fields: [{ kind: "text", id: "x", label: "X" }] };

describe("requirement form progress", () => {
  it("counts each non-heading field once and ignores blanks", () => {
    expect(sectionProgress(plain, {})).toEqual({ answered: 0, total: 3 });
    expect(sectionProgress(plain, { name: "  ", pick: [], bom: [["", ""], ["", ""]] })).toEqual({ answered: 0, total: 3 });
    expect(sectionProgress(plain, { name: "Alfa", pick: ["A"], bom: [["", ""], ["Screw", ""]] })).toEqual({ answered: 3, total: 3 });
  });

  it("counts a repeatable question as answered when any item has it", () => {
    expect(sectionProgress(repeat, { "@s04": [{ dia: "" }, { dia: "62" }] })).toEqual({ answered: 1, total: 2 });
  });

  it("leaves optional technical schedules out of the form total", () => {
    const def = { sections: [plain, schedule] } as unknown as RequirementFormDef;
    const p = formProgress(def, { name: "Alfa", x: "filled" });
    expect(p).toEqual({ answered: 1, total: 3 });
    expect(percent(p)).toBe(33);
    expect(percent({ answered: 0, total: 0 })).toBe(0);
  });
});

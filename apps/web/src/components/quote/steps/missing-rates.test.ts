import { describe, expect, it } from "vitest";
import { missingRows } from "./price-step";
import type { WizardCtx } from "./shared";

describe("CHG-000089: the missing-rates list", () => {
  it("lists rows and other charges without a rate, across parts, with ids that stay the same", () => {
    const w = {
      state: { q: { machine: {}, spares: {} } },
      built: {
        derived: {
          machine: { rows: [{ k: "set", d: "Machine", r: "", q: 1, u: "Set", n: 33 }, { x: 0, d: "Design charges", r: "", q: 1, u: "Job" }, { x: 1, d: "Paid charge", r: "50", q: 1, u: "Job" }, { x: 2, d: "No quantity", r: "", q: "0", u: "Job" }] },
          spares: { rows: [{ k: "a", d: "Heaters", r: "", q: 4, u: "nos." }, { k: "b", d: "Seals", r: "12", q: 2, u: "nos." }] },
          service: { rows: [{ k: "z", d: "Not in this quotation", r: "", q: 1, u: "job" }] },
        },
      },
    } as unknown as WizardCtx;
    expect(missingRows(w).map((m) => [m.id, m.d, m.detail])).toEqual([
      ["machine:set", "Machine", "33 lines"],
      ["machine:x0", "Design charges", "1 Job"],
      ["spares:a", "Heaters", "4 nos."],
    ]);
  });
});

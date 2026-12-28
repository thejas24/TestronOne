import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { blockingByStep, ISSUE_STEP } from "./review-issues";
import { IssueLink } from "./review-step";
import type { WizardCtx } from "./shared";

const SHARED = resolve(__dirname, "../../../../../../packages/shared/src/quotation");

describe("CHG-000088: review issues link to their step", () => {
  it("maps every issue code the engine can raise", () => {
    const codes = new Set<string>(["below_cost"]);
    for (const f of ["review.ts", "docContext.ts", "costing.ts"]) {
      const src = readFileSync(resolve(SHARED, f), "utf8");
      for (const m of src.matchAll(/(?:block|warn)\("([a-z_]+)"/g)) codes.add(m[1]!);
      for (const m of src.matchAll(/code: "([a-z_]+)"/g)) codes.add(m[1]!);
    }
    expect(codes.size).toBeGreaterThan(15);
    expect([...codes].filter((c) => !ISSUE_STEP[c])).toEqual([]);
  });

  it("counts blocking issues per step, not warnings or Masters items", () => {
    expect(blockingByStep([
      { code: "missing_rates", message: "", blocking: true },
      { code: "negative_total", message: "", blocking: true },
      { code: "charge_vs_incoterm", message: "", blocking: false },
      { code: "bank_placeholders", message: "", blocking: true },
      { code: "no_customer", message: "", blocking: true },
      { code: "something_new", message: "", blocking: true },
    ])).toEqual({ price: 2, customer: 1 });
  });

  it("opens the step and the issue's part", () => {
    const goStep = vi.fn();
    const setPart = vi.fn();
    const w = { goStep, setPart, state: { q: { machine: {}, spares: {} } } } as unknown as WizardCtx;
    render(<MemoryRouter><IssueLink w={w} issue={{ code: "missing_rates", message: "", blocking: true, part: "spares" }} /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "Go to Price" }));
    expect(setPart).toHaveBeenCalledWith("spares");
    expect(goStep).toHaveBeenCalledWith("price");
  });

  it("links Masters items to Masters and leaves unknown codes without a link", () => {
    const w = { goStep: vi.fn(), setPart: vi.fn(), state: { q: {} }, canOpenMasters: true } as unknown as WizardCtx;
    const { container } = render(<MemoryRouter><IssueLink w={w} issue={{ code: "bank_placeholders", message: "", blocking: true }} /><IssueLink w={w} issue={{ code: "something_new", message: "", blocking: true }} /></MemoryRouter>);
    expect(screen.getByRole("link", { name: "Open Masters" })).toHaveAttribute("href", "/masters");
    expect(container.querySelectorAll("a, button")).toHaveLength(1);
  });

  it("tells users who cannot open Masters that an Admin fixes it", () => {
    const w = { goStep: vi.fn(), setPart: vi.fn(), state: { q: {} }, canOpenMasters: false } as unknown as WizardCtx;
    render(<MemoryRouter><IssueLink w={w} issue={{ code: "unconfirmed_masters", message: "", blocking: true }} /></MemoryRouter>);
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText("An Admin fixes this in Masters.")).toBeInTheDocument();
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TestronExtruder } from "./testron-extruder";
import { renderWithProviders } from "@/test/render-with-providers";

// FE-DS.2C.1: "pause" swaps the <img> src to the static asset rather than trying to control an
// externally-embedded SVG's own CSS from the parent page (a browser isolation boundary the
// asset package's own integration notes call out) — this is what to actually verify, not the
// SVG's internal animation state, which this <img>-based approach makes unobservable from the
// parent page by design.
afterEach(() => {
  cleanup();
});

describe("TestronExtruder", () => {
  it("renders the running artwork by default and swaps to the static one when paused", async () => {
    // Needs TooltipProvider (the control is a Tooltip-wrapped icon button, FE-DS.2C refinement).
    render(renderWithProviders(<TestronExtruder />).tree);
    const img = screen.getByRole("presentation", { hidden: true }) as HTMLImageElement;
    expect(img.src).toContain("/testron-extruder-running.svg");

    await userEvent.click(screen.getByRole("button", { name: "Pause illustration" }));
    expect(img.src).toContain("/testron-extruder-static.svg");
    expect(screen.getByRole("button", { name: "Play illustration" })).toHaveAttribute("aria-pressed", "true");

    await userEvent.click(screen.getByRole("button", { name: "Play illustration" }));
    expect(img.src).toContain("/testron-extruder-running.svg");
  });

  it("defaults to the static artwork and disables the control when the system prefers reduced motion", () => {
    const matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)",
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    vi.stubGlobal("matchMedia", matchMedia);

    render(renderWithProviders(<TestronExtruder />).tree);
    const img = screen.getByRole("presentation", { hidden: true }) as HTMLImageElement;
    expect(img.src).toContain("/testron-extruder-static.svg");
    expect(screen.getByRole("button", { name: "Motion reduced by system" })).toBeDisabled();

    vi.unstubAllGlobals();
  });
});

import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { StatusBadge } from "./status-badge";

// FE-DS.2B: confirms the migration actually uses the corrected, theme-aware tokens
// (success/warning/danger/info/neutral -foreground/-surface) rather than the old plain
// --color-status-* tokens, and that every tone still renders a text label — color is never
// the only indicator (item 6 requirement).
describe("StatusBadge", () => {
  it.each([
    ["success", "success-foreground", "success-surface"],
    ["warning", "warning-foreground", "warning-surface"],
    ["danger", "danger-foreground", "danger-surface"],
    ["info", "info-foreground", "info-surface"],
    ["neutral", "neutral-foreground", "neutral-surface"],
  ] as const)("renders the %s tone with its corrected foreground/surface tokens and a text label", (tone, fgClass, bgClass) => {
    render(<StatusBadge tone={tone}>Active</StatusBadge>);
    const badge = screen.getByText("Active");
    expect(badge.className).toContain(fgClass);
    expect(badge.className).toContain(bgClass);
  });
});

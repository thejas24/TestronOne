import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { ChartLegendContent, ChartTooltipContent, type ChartConfig } from "./chart";

const config: ChartConfig = {
  a: { label: "Alpha", color: "var(--chart-1)" },
  b: { label: "Beta", color: "var(--chart-2)" },
};

describe("ChartTooltipContent", () => {
  it("shows the actual percentage share of the total, not just the raw count", () => {
    render(<ChartTooltipContent active payload={[{ name: "a", value: 3 }]} config={config} total={4} />);
    expect(screen.getByText("3 leads (75%)")).toBeInTheDocument();
  });

  it("renders nothing when inactive", () => {
    const { container } = render(<ChartTooltipContent active={false} payload={[{ name: "a", value: 3 }]} config={config} total={4} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("ChartLegendContent", () => {
  it("renders a long label in full, with no truncation class", () => {
    const longConfig: ChartConfig = { x: { label: "A Genuinely Long Status Label For Width Testing", color: "var(--chart-1)" } };
    render(<ChartLegendContent config={longConfig} counts={{ x: 1 }} total={1} />);
    const label = screen.getByText("A Genuinely Long Status Label For Width Testing");
    expect(label.className).not.toMatch(/truncate/);
  });
});

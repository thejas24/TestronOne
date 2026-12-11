import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Users } from "lucide-react";
import { ComingSoonPage } from "./coming-soon-page";

describe("ComingSoonPage", () => {
  it("shows the module title, planned phase and its own module icon", () => {
    const { container } = render(<ComingSoonPage title="Leads" plannedPhase="FE-0.3B" icon={Users} />);
    expect(screen.getByRole("heading", { name: "Leads" })).toBeInTheDocument();
    expect(screen.getByText("This module is planned for sprint FE-0.3B.")).toBeInTheDocument();
    expect(container.querySelector("svg")).toBeInTheDocument();
  });

  it("falls back to a generic message when no planned phase is given", () => {
    render(<ComingSoonPage title="Reports" />);
    expect(screen.getByText("This module is planned for a future sprint.")).toBeInTheDocument();
  });
});

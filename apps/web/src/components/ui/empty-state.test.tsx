import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Users } from "lucide-react";
import { EmptyState, LoadingState } from "./empty-state";

describe("EmptyState", () => {
  it("renders the title and optional description", () => {
    render(<EmptyState title="No leads yet" description="Create one to get started." />);
    expect(screen.getByText("No leads yet")).toBeInTheDocument();
    expect(screen.getByText("Create one to get started.")).toBeInTheDocument();
  });

  it("omits the description when none is given", () => {
    render(<EmptyState title="No leads yet" />);
    expect(screen.queryByText("Create one to get started.")).not.toBeInTheDocument();
  });

  // FE-DS.2C: the Coming Soon placeholder's module icon badge (coming-soon-page.tsx).
  it("renders the icon badge when an icon is given", () => {
    const { container } = render(<EmptyState title="Not available yet" icon={Users} />);
    expect(container.querySelector("svg")).toBeInTheDocument();
  });
});

describe("LoadingState", () => {
  it("announces loading via an accessible status role", () => {
    render(<LoadingState label="Loading leads…" />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading leads…");
  });
});

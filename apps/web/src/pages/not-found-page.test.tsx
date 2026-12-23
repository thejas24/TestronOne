import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { NoAccessPage, NotFoundPage } from "./not-found-page";

describe("NotFoundPage and NoAccessPage (CHG-000057)", () => {
  it("names the page with a level-1 heading and links back to the Dashboard", () => {
    render(<MemoryRouter><NotFoundPage /></MemoryRouter>);
    expect(screen.getByRole("heading", { level: 1, name: "Page not found" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Dashboard" })).toHaveAttribute("href", "/");
  });

  it("says plainly that the user has no access, without describing the page", () => {
    render(<MemoryRouter><NoAccessPage /></MemoryRouter>);
    expect(screen.getByRole("heading", { level: 1, name: "You do not have access to this page" })).toBeInTheDocument();
    expect(screen.getByText(/Ask an Admin if you need it/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Dashboard" })).toHaveAttribute("href", "/");
  });
});

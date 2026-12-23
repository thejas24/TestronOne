import { afterEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { Breadcrumb } from "./breadcrumb";
import { DataTable } from "./data-table";

type Row = { id: number; name: string };
const columns = [{ id: "name", header: "Name", cell: (r: Row) => r.name }];

function sizeScrollBox(scrollWidth: number, clientWidth: number) {
  const box = screen.getByRole("table").parentElement as HTMLDivElement;
  Object.defineProperty(box, "scrollWidth", { configurable: true, value: scrollWidth });
  Object.defineProperty(box, "clientWidth", { configurable: true, value: clientWidth });
  return box;
}

afterEach(() => { document.body.innerHTML = ""; });

describe("DataTable right-edge fade (CHG-000058)", () => {
  it("shows the fade while columns are off to the right and hides it at the end", () => {
    render(<DataTable label="People" columns={columns} rows={[{ id: 1, name: "Ana" }]} getRowId={(r) => String(r.id)} />);
    expect(screen.queryByTestId("table-more-right")).not.toBeInTheDocument();
    const box = sizeScrollBox(900, 600);
    fireEvent.scroll(box);
    expect(screen.getByTestId("table-more-right")).toBeInTheDocument();
    box.scrollLeft = 300;
    fireEvent.scroll(box);
    expect(screen.queryByTestId("table-more-right")).not.toBeInTheDocument();
  });
});

describe("Breadcrumb on tablets (CHG-000058)", () => {
  it("hides a record's own name below 1280 px but keeps a two-level trail whole", () => {
    const { unmount } = render(<MemoryRouter><Breadcrumb items={[{ label: "Testron ONE", to: "/" }, { label: "Leads", to: "/leads" }, { label: "TE-20261209" }]} /></MemoryRouter>);
    expect(screen.getByText("TE-20261209").parentElement).toHaveClass("hidden", "xl:flex");
    expect(screen.getByRole("link", { name: "Leads" }).parentElement).not.toHaveClass("hidden");
    unmount();
    render(<MemoryRouter><Breadcrumb items={[{ label: "Testron ONE", to: "/" }, { label: "Leads" }]} /></MemoryRouter>);
    expect(screen.getByText("Leads").parentElement).not.toHaveClass("hidden");
  });
});

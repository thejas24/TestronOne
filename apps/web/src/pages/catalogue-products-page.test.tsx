import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import type { Product } from "@testron/shared";
import { renderWithProviders, jsonResponse } from "@/test/render-with-providers";
import { sessionUserFixture } from "@/test/fixtures";
import { CatalogueProductsPage } from "./catalogue-products-page";

/** SPEC-0012-ADD-002: Catalogue → Products. Synthetic data only. */
afterEach(() => vi.unstubAllGlobals());

type Call = { url: string; method?: string; body?: string };
const base: Product = {
  id: 5, entityId: 1, code: "BRG-6205", description: "Bearing 6205", material: "Steel", hsnCode: "8482", unit: "pcs", prices: { AED: 150 }, active: true,
  source: "bought_in", makeCode: "skf", model: "6205-2RS", category: "", assembly: "Gearbox", customValues: {}, confirmed: false, costs: { AED: 90 },
};
const pump: Product = { ...base, id: 6, code: "GP-1", description: "Gear pump", source: "in_house", makeCode: "", model: "", prices: { AED: 1000 }, costs: { AED: 1200 }, confirmed: true };

function stub(calls: Call[] = []) {
  const me = sessionUserFixture({ role: "super_admin", activeEntityId: 1, modules: ["dashboard", "quotations"] });
  vi.stubGlobal("fetch", vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
    calls.push({ url, method: init?.method, body: init?.body as string | undefined });
    if (url === "/api/auth/me") return jsonResponse(200, { user: me });
    if (url.startsWith("/api/products/manage")) return jsonResponse(200, { products: [base, pump], total: 2, page: 1, pageSize: 50 });
    if (url.startsWith("/api/products/fields")) return jsonResponse(200, { fields: [{ id: 1, key: "power_kw", label: "Power (kW)", type: "number", options: [], required: true, showInWizard: true, position: 1, active: true }] });
    if (url.startsWith("/api/products/5/history")) return jsonResponse(200, { history: [{ at: "2026-12-25T08:00:00.000Z", by: "Owner", costsBefore: { AED: 80 }, costsAfter: { AED: 90 }, pricesBefore: { AED: 150 }, pricesAfter: { AED: 150 } }] });
    if (url.startsWith("/api/products/5") && init?.method === "PATCH") return jsonResponse(200, { product: base });
    if (url.startsWith("/api/master-lists/make")) return jsonResponse(200, { values: [{ code: "skf", label: "SKF", sortOrder: 1, active: true }] });
    if (url.startsWith("/api/master-lists/")) return jsonResponse(200, { values: [] });
    return jsonResponse(200, {});
  }));
}
const view = () => render(renderWithProviders(<Routes><Route path="/catalogue/products" element={<CatalogueProductsPage />} /></Routes>, { initialEntries: ["/catalogue/products"] }).tree);

describe("Catalogue → Products", () => {
  it("lists products with source, make and model, cost, selling rate and margin, and marks a loss", async () => {
    stub();
    view();
    const table = await screen.findByRole("table", { name: "Products" });
    const bearing = (await within(table).findByText("Bearing 6205")).closest("tr")!;
    expect(within(bearing).getByText("Bought in")).toBeInTheDocument();
    expect(within(bearing).getByText("SKF · 6205-2RS")).toBeInTheDocument();
    expect(within(bearing).getByText("Unconfirmed")).toBeInTheDocument();
    expect(within(bearing).getByText("40.0%")).toBeInTheDocument();
    const gp = within(table).getByText("Gear pump").closest("tr")!;
    expect(within(gp).getByText("In house")).toBeInTheDocument();
    const loss = within(gp).getByText("-20.0%");
    expect(loss.className).toMatch(/danger/);
    expect(screen.getByRole("link", { name: /Export CSV/ })).toHaveAttribute("href", "/api/products/export?entityId=1");
  });

  it("edits a product: the required custom field, cost and rate per currency, and confirming it", async () => {
    const calls: Call[] = [];
    stub(calls);
    view();
    await userEvent.click(await screen.findByRole("button", { name: "Edit BRG-6205" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByLabelText("Model")).toHaveValue("6205-2RS");
    const save = within(dialog).getByRole("button", { name: /Save Product/ });
    expect(save).toBeDisabled(); // Power (kW) is required.
    await userEvent.type(within(dialog).getByLabelText("Power (kW) *"), "7.5");
    const cost = within(dialog).getByLabelText("Cost in AED");
    await userEvent.clear(cost);
    await userEvent.type(cost, "95");
    await userEvent.click(within(dialog).getByLabelText(/Confirmed/));
    await userEvent.click(save);
    const patch = calls.find((c) => c.method === "PATCH");
    expect(patch?.url).toBe("/api/products/5?entityId=1");
    expect(JSON.parse(patch!.body!)).toMatchObject({ costs: { AED: 95 }, prices: { AED: 150 }, customValues: { power_kw: 7.5 }, confirmed: true, source: "bought_in", makeCode: "skf" });
  });

  it("shows the cost history", async () => {
    stub();
    view();
    await userEvent.click(await screen.findByRole("button", { name: "Cost history of BRG-6205" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/80 AED/)).toBeInTheDocument();
    expect(within(dialog).getAllByText(/90 AED/).length).toBeGreaterThan(0);
  });
});

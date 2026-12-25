import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import type { MachineModelView } from "@/api/machine-models";
import { renderWithProviders, jsonResponse } from "@/test/render-with-providers";
import { sessionUserFixture } from "@/test/fixtures";
import { CatalogueModelsPage } from "./catalogue-models-page";
import { CatalogueModelPage } from "./catalogue-model-page";

/** SPEC-0012-ADD-003: Catalogue → Machine Models. Synthetic data only. */
afterEach(() => vi.unstubAllGlobals());

type Call = { url: string; method?: string; body?: string };
const product = { id: 11, code: "GBX-55", description: "Gearbox 55 kW", source: "bought_in" as const, make: "Example Gears", model: "EG-55", assembly: "Drive", active: true, confirmed: true, costs: { AED: 100 }, prices: { AED: 150 } };
const model: MachineModelView = {
  id: 7, entityId: 1, code: "TSE-40", name: "TSE 40/48", description: "Food extruder", industryCodes: ["food"], summary: "", spec: "Main motor: 55 kW", confirmed: false, active: true, version: 3, updatedAt: "2026-12-25T08:00:00.000Z",
  lines: [
    { id: 1, position: 1, grp: "Extruder", productId: 11, item: "Gearbox", spec: "Twin screw", qty: "2", unit: "no.", optional: false, note: "", product },
    { id: 2, position: 2, grp: "Downstream", productId: null, item: "Strand pelletiser", spec: "", qty: "1", unit: "no.", optional: true, note: "" , product: null },
  ],
  standard: { currency: "AED", costMinor: 20_000, priceMinor: 30_000, marginMinor: 10_000, unknownLines: 0 },
};

function stub(calls: Call[] = []) {
  const me = sessionUserFixture({ role: "admin", activeEntityId: 1, modules: ["dashboard", "quotations"] });
  vi.stubGlobal("fetch", vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
    calls.push({ url, method: init?.method, body: init?.body as string | undefined });
    if (url === "/api/auth/me") return jsonResponse(200, { user: me });
    if (url.startsWith("/api/machine-models/7") && init?.method === "PATCH") return jsonResponse(200, { model: { ...model, version: 4 } });
    if (url.startsWith("/api/machine-models/7/history")) return jsonResponse(200, { history: [] });
    if (url.startsWith("/api/machine-models/7")) return jsonResponse(200, { model });
    if (url.startsWith("/api/machine-models")) return jsonResponse(200, { models: [model, { ...model, id: 8, code: "OLD", name: "Old model", active: false, industryCodes: [] }] });
    if (url.startsWith("/api/master-lists/industry")) return jsonResponse(200, { values: [{ code: "food", label: "Food processing", sortOrder: 1, active: true }] });
    if (url.startsWith("/api/master-lists/")) return jsonResponse(200, { values: [] });
    return jsonResponse(200, {});
  }));
}

describe("Catalogue → Machine Models", () => {
  it("lists active models by industry with the BOM count and the standard margin; inactive ones on request", async () => {
    stub();
    render(renderWithProviders(<Routes><Route path="/catalogue/models" element={<CatalogueModelsPage />} /></Routes>, { initialEntries: ["/catalogue/models"] }).tree);
    const section = (await screen.findByRole("heading", { name: /Food processing/ })).closest("section")!;
    expect(within(section).getByText("TSE 40/48")).toBeInTheDocument();
    expect(within(section).getByText(/2 BOM lines \(1 optional\)/)).toBeInTheDocument();
    expect(within(section).getByText("33.3%")).toBeInTheDocument();
    expect(within(section).getByText("Unconfirmed")).toBeInTheDocument();
    expect(screen.queryByText("Old model")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Show inactive \(1\)/ }));
    expect(await screen.findByText("Old model")).toBeInTheDocument();
  });

  it("edits the BOM: a quantity change shows the new standard cost and saves the lines with the version", async () => {
    const calls: Call[] = [];
    stub(calls);
    render(renderWithProviders(<Routes><Route path="/catalogue/models/:modelId" element={<CatalogueModelPage />} /></Routes>, { initialEntries: ["/catalogue/models/7"] }).tree);
    const table = await screen.findByRole("table", { name: "Bill of Materials" });
    expect(within(table).getByText(/GBX-55 · Example Gears EG-55/)).toBeInTheDocument();
    const qty = screen.getByLabelText("Quantity of line 1");
    await userEvent.clear(qty);
    await userEvent.type(qty, "3");
    const figures = screen.getByLabelText("Standard cost and margin");
    expect(within(figures).getByText("300 AED")).toBeInTheDocument();
    expect(screen.getByText("Unsaved changes")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Save Model/ }));
    const patch = calls.find((c) => c.method === "PATCH");
    expect(patch?.url).toBe("/api/machine-models/7?entityId=1");
    const sent = JSON.parse(patch!.body!);
    expect(sent.version).toBe(3);
    expect(sent.lines).toEqual([
      { grp: "Extruder", productId: 11, item: "Gearbox", spec: "Twin screw", qty: "3", unit: "no.", optional: false, note: "" },
      { grp: "Downstream", productId: null, item: "Strand pelletiser", spec: "", qty: "1", unit: "no.", optional: true, note: "" },
    ]);
  });
});

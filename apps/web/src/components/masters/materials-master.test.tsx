/** CHG-000081: Materials master: Bearings and own types, what changed since the last confirm, copy from the other company. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders, jsonResponse } from "@/test/render-with-providers";
import { QUOTE_MASTER_KINDS } from "@testron/shared/quotation";
import { QuotationMastersTab } from "./quotation-masters-tab";

afterEach(() => vi.unstubAllGlobals());

const by = { id: 9, name: "Owner" };
const profile = (id: number, name: string) => ({ profile: { id, code: id === 1 ? "uae" : "india", name, active: true } });
const version = (version: number, status: string, content: object) => ({ id: version, version, status, note: "", changedBy: by, createdAt: "2026-12-27T00:00:00.000Z", content });
const uaeNow = { materials: [{ type: "seal", name: "PTFE", active: "yes" }, { type: "bearing", name: "Roller bearing (SKF)", active: "yes" }], types: [] };
const uaeConfirmed = { materials: [{ type: "seal", name: "PTFE", active: "yes" }], types: [] };
const india = { materials: [{ type: "Gaskets", name: "Graphite gasket", active: "yes" }], types: [{ name: "Gaskets" }] };
const kinds = (content: object) => QUOTE_MASTER_KINDS.map((kind) => (kind === "materials" ? { kind, current: version(2, "unconfirmed", content), missing: [], versionCount: 2 } : { kind, current: null, missing: [], versionCount: 0 }));

function stub(calls: Array<{ url: string; method?: string; body?: string }>) {
  vi.stubGlobal("fetch", vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
    calls.push({ url, method: init?.method, body: init?.body as string | undefined });
    if (url === "/api/masters/entities") return jsonResponse(200, { canEdit: true, entities: [profile(1, "Testron UAE"), profile(2, "Testron India")] });
    if (url === "/api/quote-masters/1") return jsonResponse(200, { canEdit: true, entity: { id: 1, code: "uae", name: "Testron UAE" }, kinds: kinds(uaeNow) });
    if (url === "/api/quote-masters/2") return jsonResponse(200, { canEdit: true, entity: { id: 2, code: "india", name: "Testron India" }, kinds: kinds(india) });
    if (url === "/api/quote-masters/2/materials/versions") return jsonResponse(200, { versions: [version(3, "unconfirmed", { materials: [] }), { ...version(2, "confirmed", india) }] });
    if (url === "/api/quote-masters/1/materials/versions") return jsonResponse(200, { versions: [version(2, "unconfirmed", uaeNow), version(1, "confirmed", uaeConfirmed)] });
    if (url === "/api/quote-masters/1/materials" && init?.method === "PUT") return jsonResponse(200, { version: 3, status: "unconfirmed" });
    return jsonResponse(200, {});
  }));
}

describe("Materials master", () => {
  it("shows Bearings, what changed since the last confirm, and copies another company's list", async () => {
    const calls: Array<{ url: string; method?: string; body?: string }> = [];
    stub(calls);
    vi.stubGlobal("confirm", vi.fn(() => true));
    render(renderWithProviders(<QuotationMastersTab />).tree);
    await userEvent.click(await screen.findByRole("button", { name: /^Materials/ }));
    expect(await screen.findByText("Bearings (1)")).toBeInTheDocument();
    expect(await screen.findByText(/Changed since version 1/)).toBeInTheDocument();
    expect(screen.getByText(/Bearings: Roller bearing \(SKF\)/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Edit Materials" }));
    await userEvent.click(screen.getByRole("button", { name: "Copy materials from Testron India" }));
    expect(await screen.findByDisplayValue("Graphite gasket")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await vi.waitFor(() => expect(calls.some((c) => c.url === "/api/quote-masters/1/materials" && c.method === "PUT")).toBe(true));
    expect(JSON.parse(calls.find((c) => c.method === "PUT")!.body!).content).toMatchObject(india);
  });
});

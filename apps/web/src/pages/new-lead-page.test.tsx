import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { renderWithProviders, jsonResponse } from "@/test/render-with-providers";
import { sessionUserFixture } from "@/test/fixtures";
import { NewLeadPage } from "./new-lead-page";

afterEach(() => vi.unstubAllGlobals());

const company = (address: object | null) => ({
  company: { id: 5, reference: "TE-UAE-CMP-000005", legalName: "Alfa Plast LLC", tradingName: "", country: "United Arab Emirates", industry: "", classification: "prospect", ownerId: 1, ownerName: "O", archivedAt: null, version: 2,
    website: "", phone: "", email: "", archiveReason: null, createdAt: "", updatedAt: "", address, contacts: [], leadCount: 0, audit: [], permissions: { canEdit: true, canChangeOwner: true, canArchive: true, canMerge: true } },
});

function stub(addr: object | null, open = { openLeadsUnderCompany: [] as unknown[], openLeadsUnderCompanyTotal: 0 }, calls: { url: string; body?: string }[] = []) {
  vi.stubGlobal("fetch", vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
    calls.push({ url, body: init?.body as string | undefined });
    if (url === "/api/auth/me") return jsonResponse(200, { user: sessionUserFixture({ role: "admin", activeEntityId: 1 }) });
    if (url.startsWith("/api/companies/5")) return jsonResponse(200, company(addr));
    if (url.startsWith("/api/companies?")) return jsonResponse(200, { items: [{ id: 5, reference: "TE-UAE-CMP-000005", legalName: "Alfa Plast LLC", tradingName: "", country: "United Arab Emirates", industry: "", classification: "prospect", ownerId: 1, ownerName: "O", archivedAt: null, version: 2 }], total: 1, page: 1, pageSize: 25 });
    if (url.startsWith("/api/leads/duplicates")) return jsonResponse(200, open);
    if (url.startsWith("/api/leads/owners")) return jsonResponse(200, { owners: [{ id: 1, name: "Owner One" }] });
    if (url.startsWith("/api/leads?") && init?.method === "POST") return jsonResponse(201, { lead: { id: 9, leadNumber: "L-9" } });
    if (url.startsWith("/api/master-lists/leadSource")) return jsonResponse(200, { values: [{ code: "exhibition", label: "Exhibition or trade fair", sortOrder: 10, active: true }] });
    return jsonResponse(200, { values: [] });
  }));
}
const view = (initial = "/leads/new") => {
  const { tree } = renderWithProviders(<Routes><Route path="/leads/new" element={<NewLeadPage />} /><Route path="/companies/:id" element={<div>company-page</div>} /></Routes>, { initialEntries: [initial] });
  return render(tree);
};

describe("New lead with company picker", () => {
  it("search, pick a company, then create the lead with companyId and the chosen owner", async () => {
    const calls: { url: string; body?: string }[] = [];
    stub({ id: 1, line1: "Plot 1", line2: "", city: "Dubai", state: "Dubai", country: "", postalCode: "" }, undefined, calls);
    view();
    await userEvent.type(await screen.findByLabelText("Search companies"), "alfa");
    await userEvent.click(await screen.findByRole("button", { name: /Alfa Plast LLC/ }, { timeout: 3000 }));
    await userEvent.type(await screen.findByLabelText("Customer name"), "Acme");
    await userEvent.type(screen.getByLabelText("Contact person"), "Jo");
    await userEvent.type(screen.getByLabelText("Email"), "jo@example.com");
    await userEvent.type(screen.getByLabelText("Phone"), "123");
    await userEvent.selectOptions(await screen.findByLabelText("Owner"), "1");
    await screen.findByRole("option", { name: "Exhibition or trade fair" });
    await userEvent.selectOptions(screen.getByLabelText("Lead source"), "exhibition");
    await userEvent.click(screen.getByRole("button", { name: "Create lead" }));
    expect(await screen.findByText("company-page")).toBeInTheDocument();
    const post = calls.find((c) => c.url.startsWith("/api/leads?") && c.body);
    expect(JSON.parse(post!.body!)).toMatchObject({ companyId: 5, customerName: "Acme", ownerId: 1, source: "exhibition" });
  });

  it("shows the open-leads warning and blocks submit when the company has no address", async () => {
    stub(null, { openLeadsUnderCompany: [{ id: 3, leadNumber: "L-3", status: "new", ownerName: "Sam" }], openLeadsUnderCompanyTotal: 1 });
    view("/leads/new?companyId=5");
    expect(await screen.findByText(/already has 1 open lead/)).toBeInTheDocument();
    expect(screen.getByText(/no complete address/i)).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Create lead" })).toBeDisabled();
  });
});

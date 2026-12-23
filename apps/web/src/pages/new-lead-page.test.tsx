import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { renderWithProviders, jsonResponse } from "@/test/render-with-providers";
import { sessionUserFixture } from "@/test/fixtures";
import { NewLeadPage } from "./new-lead-page";

afterEach(() => vi.unstubAllGlobals());

const company = (address: object | null, leadCountryWarning: string | null = null) => ({
  company: { id: 5, reference: "TE-UAE-CMP-000005", legalName: "Alfa Plast LLC", tradingName: "", country: "United Arab Emirates", industry: "", classification: "prospect", ownerId: 1, ownerName: "O", archivedAt: null, version: 2,
    website: "", phone: "", email: "", archiveReason: null, createdAt: "", updatedAt: "", address, contacts: [], leadCount: 0, audit: [], leadCountryWarning, permissions: { canEdit: true, canChangeOwner: true, canArchive: true, canMerge: true } },
});

function stub(addr: object | null, open = { openLeadsUnderCompany: [] as unknown[], openLeadsUnderCompanyTotal: 0 }, calls: { url: string; body?: string }[] = [], warning: string | null = null) {
  vi.stubGlobal("fetch", vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
    calls.push({ url, body: init?.body as string | undefined });
    if (url === "/api/auth/me") return jsonResponse(200, { user: sessionUserFixture({ role: "admin", activeEntityId: 1 }) });
    if (url.startsWith("/api/companies?") && init?.method === "POST") return jsonResponse(201, company({ id: 1, line1: "Plot 9", line2: "", city: "Ajman", state: "Ajman", country: "United Arab Emirates", postalCode: "" }));
    if (url.startsWith("/api/companies/5")) return jsonResponse(200, company(addr, warning));
    if (url.startsWith("/api/companies?")) return jsonResponse(200, { items: [{ id: 5, reference: "TE-UAE-CMP-000005", legalName: "Alfa Plast LLC", tradingName: "", country: "United Arab Emirates", industry: "", classification: "prospect", ownerId: 1, ownerName: "O", archivedAt: null, version: 2 }], total: 1, page: 1, pageSize: 25 });
    if (url.startsWith("/api/leads/duplicates")) return jsonResponse(200, open);
    if (url.startsWith("/api/enquiries/4")) return jsonResponse(200, { enquiry: { id: 4, sourceName: "Web Visitor", sourceCompanyName: "Alfa Plast LLC", sourceEmail: "web@example.com", sourcePhone: "5", sourceCountry: "United Arab Emirates", rawPayload: {} } });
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
    await userEvent.type(await screen.findByLabelText("Customer Name"), "Acme");
    await userEvent.type(screen.getByLabelText("Contact Person"), "Jo");
    await userEvent.type(screen.getByLabelText("Email"), "jo@example.com");
    await userEvent.type(screen.getByLabelText("Phone"), "123");
    await userEvent.selectOptions(await screen.findByLabelText("Owner"), "1");
    await screen.findByRole("option", { name: "Exhibition or trade fair" });
    await userEvent.selectOptions(screen.getByLabelText("Lead Source"), "exhibition");
    // SPEC-0004-ADD-007: a manual lead needs at least one requirement.
    expect(screen.getByText("(choose at least one)")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create Lead" })).toBeDisabled();
    await userEvent.click(screen.getByRole("checkbox", { name: "Service / Maintenance" }));
    await userEvent.click(screen.getByRole("checkbox", { name: "Machinery" }));
    await userEvent.click(screen.getByRole("button", { name: "Create Lead" }));
    expect(await screen.findByText("company-page")).toBeInTheDocument();
    const post = calls.find((c) => c.url.startsWith("/api/leads?") && c.body);
    expect(JSON.parse(post!.body!)).toMatchObject({ companyId: 5, customerName: "Acme", ownerId: 1, source: "exhibition", requirementTypes: ["machinery", "service"] });
  });

  it("shows the open-leads warning; a company with no address only gets a note and the lead can still be created (SPEC-0004-ADD-008)", async () => {
    const calls: { url: string; body?: string }[] = [];
    stub(null, { openLeadsUnderCompany: [{ id: 3, leadNumber: "L-3", status: "new", ownerName: "Sam" }], openLeadsUnderCompanyTotal: 1 }, calls);
    view("/leads/new?companyId=5");
    expect(await screen.findByText(/already has 1 open lead/)).toBeInTheDocument();
    expect(screen.getByText(/checked when a quotation is made/)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Customer Name"), "Acme");
    await userEvent.type(screen.getByLabelText("Contact Person"), "Jo");
    await userEvent.type(screen.getByLabelText("Email"), "jo@example.com");
    await userEvent.type(screen.getByLabelText("Phone"), "123");
    await userEvent.selectOptions(await screen.findByLabelText("Owner"), "1");
    await userEvent.click(screen.getByRole("checkbox", { name: "Spares" }));
    expect(screen.getByRole("button", { name: "Create Lead" })).toBeEnabled();
    await userEvent.click(screen.getByRole("button", { name: "Create Lead" }));
    await vi.waitFor(() => expect(calls.some((c) => c.url.startsWith("/api/leads?") && c.body)).toBe(true));
  });

  it("SPEC-0004-ADD-010: a company whose country belongs to another office is flagged at once and Create Lead stays off", async () => {
    const calls: { url: string; body?: string }[] = [];
    stub({ id: 1, line1: "Plot 1", line2: "", city: "Pune", state: "Maharashtra", country: "India", postalCode: "" }, undefined, calls, "India leads belong to the India entity. Switch office or use a country for this office.");
    view("/leads/new?companyId=5");
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/India leads belong to the India entity/);
    expect(within(alert).getByRole("link", { name: "Open the company" })).toHaveAttribute("href", "/companies/5");
    await userEvent.type(screen.getByLabelText("Customer Name"), "Acme");
    await userEvent.type(screen.getByLabelText("Contact Person"), "Jo");
    await userEvent.selectOptions(await screen.findByLabelText("Owner"), "1");
    await userEvent.click(screen.getByRole("checkbox", { name: "Spares" }));
    expect(screen.getByRole("button", { name: "Create Lead" })).toBeDisabled();
    expect(calls.some((c) => c.url.startsWith("/api/leads?") && c.body)).toBe(false);
  });

  it("a company created here needs its address, which is sent with it, so the lead can be created straight away", async () => {
    const calls: { url: string; body?: string }[] = [];
    stub(null, undefined, calls);
    view();
    await userEvent.click(await screen.findByRole("button", { name: "New Company" }));
    expect(await screen.findByText(/address are needed for the lead/)).toBeInTheDocument();
    expect(screen.getByLabelText("Address Line 1")).toBeRequired();
    expect(screen.getByLabelText("City")).toBeRequired();
    expect(screen.getByLabelText("State")).toBeRequired();
    await userEvent.type(screen.getByLabelText("Company Name"), "Alfa Plast LLC");
    await userEvent.type(screen.getByLabelText("Country"), "United Arab Emirates");
    // SPEC-0017-ADD-003: with a country chosen, State lists that country's states.
    await userEvent.selectOptions(await screen.findByRole("combobox", { name: "State" }), "Ajman");
    await userEvent.type(screen.getByLabelText("City"), "Ajman");
    await userEvent.type(screen.getByLabelText("Address Line 1"), "Plot 9");
    await userEvent.click(screen.getByRole("button", { name: "Create Company" }));
    await screen.findByText(/TE-UAE-CMP-000005/, undefined, { timeout: 3000 });
    const post = calls.find((c) => c.url.startsWith("/api/companies?") && c.body);
    expect(JSON.parse(post!.body!).address).toMatchObject({ line1: "Plot 9", city: "Ajman", state: "Ajman", country: "United Arab Emirates" });
  });

  it("SPEC-0004-ADD-007: qualifying an enquiry shows the requirements as optional and creates without one", async () => {
    const calls: { url: string; body?: string }[] = [];
    stub({ id: 1, line1: "Plot 1", line2: "", city: "Dubai", state: "Dubai", country: "", postalCode: "" }, undefined, calls);
    view("/leads/new?companyId=5&enquiryId=4");
    expect(await screen.findByText("(optional)")).toBeInTheDocument();
    expect(await screen.findByLabelText("Customer Name")).toHaveValue("Web Visitor");
    await userEvent.selectOptions(await screen.findByLabelText("Owner"), "1");
    expect(screen.getByRole("checkbox", { name: "Spares" })).not.toBeChecked();
    await userEvent.click(screen.getByRole("button", { name: "Create Lead" }));
    await vi.waitFor(() => expect(calls.some((c) => c.url.startsWith("/api/leads?") && c.body)).toBe(true));
    expect(JSON.parse(calls.find((c) => c.url.startsWith("/api/leads?") && c.body)!.body!)).toMatchObject({ enquiryId: 4, requirementTypes: [] });
  });
});

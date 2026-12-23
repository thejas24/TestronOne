import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useLocation } from "react-router";
import { renderWithProviders, jsonResponse } from "@/test/render-with-providers";
import { sessionUserFixture } from "@/test/fixtures";
import { CompaniesPage } from "./companies-page";
import { CompanyDetailPage } from "./company-detail-page";

afterEach(() => vi.unstubAllGlobals());

const item = { id: 5, reference: "TE-UAE-CMP-000005", legalName: "Alfa Plast LLC", tradingName: "", country: "UAE", industry: "", classification: "prospect", ownerId: 1, ownerName: "Owner One", archivedAt: null, version: 3 };
const row = { ...item, openLeadCount: 0, leadCount: 0, mainContact: null, lastActivityAt: null };
const detail = (permissions: Partial<{ canEdit: boolean; canArchive: boolean; canMerge: boolean; canChangeOwner: boolean }>, archivedAt: string | null = null) => ({
  company: { ...item, archivedAt, archiveReason: archivedAt ? "dup" : null, website: "", phone: "", email: "", createdAt: "2026-01-01", updatedAt: "2026-01-01", address: null, contacts: [], registrations: [] as unknown[], leadCount: 0, audit: [] as unknown[],
    permissions: { canEdit: false, canArchive: false, canMerge: false, canChangeOwner: false, ...permissions } },
});

const business = { open: 0, won: 0, lost: 0, winRate: null, revenueWon: [], valueLost: [], wonWithoutValue: 0, lostWithoutValue: 0, ownLeadsOnly: false };
function stub(routes: Record<string, unknown>, role: "admin" | "sales" = "admin") {
  routes = { "/api/companies/5/business": business, ...routes };
  vi.stubGlobal("fetch", vi.fn().mockImplementation(async (url: string) => {
    if (url === "/api/auth/me") return jsonResponse(200, { user: sessionUserFixture({ role, activeEntityId: 1 }) });
    const key = Object.keys(routes).find((k) => url.startsWith(k));
    return key ? jsonResponse(200, routes[key]) : jsonResponse(200, { values: [] });
  }));
}

describe("Companies list", () => {
  it("lists companies and shows the duplicate warning with its reason while creating", async () => {
    stub({
      "/api/companies/duplicates": { matches: [{ id: 5, reference: "TE-UAE-CMP-000005", legalName: "Alfa Plast LLC", country: "UAE", archived: false, tier: "strong", reasons: ["Same name and country"] }] },
      "/api/companies?": { items: [row], total: 1, page: 1, pageSize: 25, countries: ["UAE"] },
    });
    const { tree } = renderWithProviders(<Routes><Route path="/" element={<CompaniesPage />} /></Routes>);
    render(tree);
    expect(await screen.findByText("TE-UAE-CMP-000005")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /new company/i }));
    await userEvent.type(screen.getByLabelText("Company Name"), "Alfa Plast L.L.C.");
    await userEvent.type(screen.getByLabelText("Country"), "UAE");
    expect(await screen.findByText(/possible duplicates/i, undefined, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.getByText(/Same name and country/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /create company/i })).toBeEnabled();
  });
});

describe("Company detail permissions", () => {
  const view = () => {
    const { tree } = renderWithProviders(<Routes><Route path="/companies/:id" element={<CompanyDetailPage />} /></Routes>, { initialEntries: ["/companies/5"] });
    return render(tree);
  };
  it("a user who cannot edit sees the values as text, no Edit buttons and no More menu", async () => {
    stub({ "/api/companies/5/leads": { leads: [] }, "/api/companies/5": detail({}) }, "sales");
    view();
    expect(await screen.findByText(/Only its owner or an Admin can edit it/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Alfa Plast LLC" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^edit/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /add contact/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /more/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Company Name")).not.toBeInTheDocument();
  });
  it("an admin finds Archive and Merge in the More menu, and Edit opens the details form; Cancel closes it", async () => {
    stub({ "/api/companies/5/leads": { leads: [] }, "/api/companies/5": detail({ canEdit: true, canArchive: true, canMerge: true }) });
    view();
    await userEvent.click(await screen.findByRole("button", { name: /more/i }));
    expect(await screen.findByRole("menuitem", { name: "Archive" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /merge into/i })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByRole("button", { name: "Edit company details" }));
    expect(screen.getByLabelText("Company Name")).toHaveValue("Alfa Plast LLC");
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByLabelText("Company Name")).not.toBeInTheDocument();
  });
  it("an archived company is read-only and offers Restore in the More menu", async () => {
    stub({ "/api/companies/5/leads": { leads: [] }, "/api/companies/5": detail({ canEdit: true, canArchive: true, canMerge: true }, "2026-02-01") });
    view();
    await userEvent.click(await screen.findByRole("button", { name: /more/i }));
    expect(await screen.findByRole("menuitem", { name: "Restore" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: /merge/i })).not.toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("button", { name: "Edit company details" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /new lead/i })).not.toBeInTheDocument();
  });
});

describe("Companies list redesign (SPEC-0017-ADD-002)", () => {
  const rich = {
    ...item, industry: "film_sheet", classification: "customer", openLeadCount: 2, leadCount: 5,
    mainContact: { name: "Ali Hassan", email: "ali@example.com", phone: "+971 5" },
    lastActivityAt: new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString(),
  };
  const masters: Record<string, unknown> = {
    industry: { values: [{ code: "film_sheet", label: "Film and sheet", sortOrder: 1, active: true }] },
    companyClassification: { values: [{ code: "customer", label: "Customer", sortOrder: 1, active: true }] },
  };
  function stubList(items: unknown[], role: "admin" | "sales" = "admin") {
    const calls: string[] = [];
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async (url: string) => {
      if (url === "/api/auth/me") return jsonResponse(200, { user: sessionUserFixture({ role, activeEntityId: 1 }) });
      if (url.startsWith("/api/companies?")) { calls.push(url); return jsonResponse(200, { items, total: items.length, page: 1, pageSize: 25, countries: ["Oman", "UAE"] }); }
      if (url.startsWith("/api/leads/owners")) return jsonResponse(200, { owners: [{ id: 1, name: "Owner One" }] });
      const m = url.match(/^\/api\/master-lists\/(\w+)/);
      if (m) return jsonResponse(200, masters[m[1]!] ?? { values: [] });
      return jsonResponse(200, {});
    }));
    return calls;
  }
  function Probe() { return <output data-testid="search">{useLocation().search}</output>; }
  const open = (entry = "/") =>
    render(renderWithProviders(
      <Routes>
        <Route path="/" element={<><CompaniesPage /><Probe /></>} />
        <Route path="/companies/:id" element={<p>Company page</p>} />
      </Routes>, { initialEntries: [entry] }).tree);

  it("shows Masters labels, the main contact, lead counts and last activity; a row click opens the company", async () => {
    stubList([rich]);
    open();
    const table = await screen.findByRole("table", { name: "Companies" });
    expect(await within(table).findByText(/Film and sheet/)).toBeInTheDocument();
    expect(within(table).getByText(/Customer/)).toBeInTheDocument();
    expect(within(table).queryByText(/film_sheet/)).not.toBeInTheDocument();
    expect(within(table).getByText("Ali Hassan")).toHaveAttribute("title", "Ali Hassan · +971 5 · ali@example.com");
    expect(within(table).getByRole("link", { name: "2 open of 5 leads for Alfa Plast LLC" })).toHaveAttribute("href", "/leads?companyId=5");
    expect(within(table).getByText("3 days ago")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Filter by owner" })).toBeInTheDocument();
    expect(screen.getByText("Showing 1–1 of 1 company")).toBeInTheDocument();
    await userEvent.click(within(table).getByText("UAE"));
    expect(await screen.findByText("Company page")).toBeInTheDocument();
  });

  it("sort headers and filters go to the server and the address; Clear filters resets them", async () => {
    const calls = stubList([rich]);
    open("/?industry=film_sheet");
    await screen.findByRole("table", { name: "Companies" });
    expect(calls[0]).toContain("industry=film_sheet");
    const leadsHeader = () => screen.getByRole("columnheader", { name: /Leads/ });
    expect(leadsHeader()).toHaveAttribute("aria-sort", "none");
    await userEvent.click(within(leadsHeader()).getByRole("button"));
    await waitFor(() => expect(calls.at(-1)).toContain("sort=leads"));
    expect(leadsHeader()).toHaveAttribute("aria-sort", "ascending");
    await userEvent.click(within(leadsHeader()).getByRole("button"));
    await waitFor(() => expect(calls.at(-1)).toContain("sort=-leads"));
    expect(leadsHeader()).toHaveAttribute("aria-sort", "descending");
    expect(screen.getByTestId("search").textContent).toContain("sort=-leads");
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Filter by country" }), "Oman");
    await waitFor(() => expect(calls.at(-1)).toContain("country=Oman"));
    expect(screen.getByTestId("search").textContent).toContain("country=Oman");
    await userEvent.click(screen.getAllByRole("button", { name: "Clear Filters" })[0]!);
    await waitFor(() => expect(calls.at(-1)).not.toContain("country="));
    expect(calls.at(-1)).not.toContain("industry=");
    expect(screen.getByTestId("search").textContent).not.toContain("industry=");
  });

  it("Sales: no Owner filter; nothing matching shows an empty state with Clear filters", async () => {
    stubList([], "sales");
    open("/?country=Oman");
    expect(await screen.findByText("No companies match these filters")).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Filter by owner" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Clear Filters" }).length).toBeGreaterThan(0);
  });

  it("on a phone: cards with contact, leads and last activity; filters in a dialog", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: true, media: query, addEventListener: () => {}, removeEventListener: () => {} }));
    stubList([rich]);
    open();
    const cards = await screen.findByRole("list", { name: "Companies" });
    expect(within(cards).getByText("Ali Hassan")).toBeInTheDocument();
    expect(within(cards).getByRole("link", { name: "2 open of 5 leads for Alfa Plast LLC" })).toBeInTheDocument();
    expect(within(cards).getByText("3 days ago")).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Filter by country" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Filters" }));
    expect(await screen.findByRole("combobox", { name: "Filter by country" })).toBeInTheDocument();
  });
});

describe("New Company form and State lists (SPEC-0017-ADD-003)", () => {
  const openDialog = async () => {
    stub({ "/api/companies?": { items: [], total: 0, page: 1, pageSize: 25, countries: [] }, "/api/companies/duplicates": { matches: [] } });
    render(renderWithProviders(<Routes><Route path="/" element={<CompaniesPage />} /></Routes>).tree);
    await userEvent.click(await screen.findByRole("button", { name: /new company/i }));
    return screen.findByRole("dialog", { name: "New Company" });
  };

  it("has Company, Contact Details and Address sections, Company Name first and the actions in the footer", async () => {
    const dialog = await openDialog();
    expect(within(dialog).getAllByRole("region").map((r) => r.getAttribute("aria-label"))).toEqual(["Company", "Contact Details", "Address", "Tax and Registration"]);
    const labels = [...dialog.querySelectorAll("label")].map((l) => l.textContent);
    expect(labels.slice(0, 2)).toEqual(["Company Name", "Trading Name"]);
    expect(labels.indexOf("Country")).toBeLessThan(labels.indexOf("State"));
    expect(within(dialog).getByRole("button", { name: "Create Company" })).toHaveAttribute("form", "create-company-form");
    expect(within(dialog).getByRole("button", { name: "Close" })).toBeInTheDocument();
  });

  it("State is a text box until a country with states is chosen; UAE lists its 7 emirates; India replaces them and clears the choice", async () => {
    const dialog = await openDialog();
    expect(within(dialog).getByRole("textbox", { name: "State" })).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText("Country"), "United Arab Emirates");
    const state = await within(dialog).findByRole("combobox", { name: "State" });
    expect([...(state as HTMLSelectElement).options].slice(1).map((o) => o.value)).toEqual(["Abu Dhabi", "Ajman", "Dubai", "Fujairah", "Ras al Khaimah", "Sharjah", "Umm Al Quwain"]);
    await userEvent.selectOptions(state, "Dubai");
    await userEvent.clear(within(dialog).getByLabelText("Country"));
    await userEvent.type(within(dialog).getByLabelText("Country"), "India");
    const india = await within(dialog).findByRole("combobox", { name: "State" });
    expect(india).toHaveValue("");
    expect([...(india as HTMLSelectElement).options].map((o) => o.value)).toContain("Kerala");
    await userEvent.clear(within(dialog).getByLabelText("Country"));
    await userEvent.type(within(dialog).getByLabelText("Country"), "Svalbard and Jan Mayen");
    expect(await within(dialog).findByRole("textbox", { name: "State" })).toBeInTheDocument();
  });

  it("on the company page a stored state that is not in the list stays selected", async () => {
    const base = detail({ canEdit: true });
    const withAddress = { company: { ...base.company, address: { id: 1, line1: "Plot 9", line2: "", city: "Dubai", state: "Old Emirate Name", country: "United Arab Emirates", postalCode: "" } } };
    stub({ "/api/companies/5/leads": { leads: [] }, "/api/companies/5": withAddress });
    render(renderWithProviders(<Routes><Route path="/companies/:id" element={<CompanyDetailPage />} /></Routes>, { initialEntries: ["/companies/5"] }).tree);
    expect(await screen.findByText("Plot 9")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Edit address" }));
    const state = await screen.findByRole("combobox", { name: "State" });
    expect(state).toHaveValue("Old Emirate Name");
    expect(screen.getByRole("option", { name: "Old Emirate Name (not in list)" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save Address" })).toBeInTheDocument();
  });
});

describe("Tax and Registration numbers (SPEC-0017-ADD-004)", () => {
  const types = { values: [
    { code: "uae_trn", label: "TRN", sortOrder: 10, active: true, country: "United Arab Emirates" },
    { code: "uae_trade_licence", label: "Trade Licence No", sortOrder: 20, active: true, country: "United Arab Emirates" },
    { code: "in_gstin", label: "GSTIN (GST No)", sortOrder: 30, active: true, country: "India" },
    { code: "tax_no", label: "Tax / VAT No", sortOrder: 40, active: true, country: "" },
  ] };
  type Call = { url: string; method: string; body: unknown };
  function stubWith(routes: Record<string, unknown>, calls: Call[], onWrite: (c: Call) => unknown) {
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      if (url === "/api/auth/me") return jsonResponse(200, { user: sessionUserFixture({ role: "admin", activeEntityId: 1 }) });
      if (method !== "GET") { const c = { url, method, body: init?.body ? JSON.parse(String(init.body)) : undefined }; calls.push(c); return jsonResponse(200, onWrite(c)); }
      if (url.startsWith("/api/master-lists/registrationType")) return jsonResponse(200, types);
      const key = Object.keys(routes).find((k) => url.startsWith(k));
      return key ? jsonResponse(200, routes[key]) : jsonResponse(200, { values: [] });
    }));
  }
  const typeOptions = (el: HTMLElement) => [...(el as HTMLSelectElement).options].map((o) => o.textContent);

  it("New Company: types follow the country, a bad TRN blocks Create, and the numbers are sent with the company", async () => {
    const calls: Call[] = [];
    stubWith({ "/api/companies?": { items: [], total: 0, page: 1, pageSize: 25, countries: [] }, "/api/companies/duplicates": { matches: [] } }, calls, () => ({ company: { ...detail({}).company, id: 9 } }));
    render(renderWithProviders(<Routes><Route path="/" element={<CompaniesPage />} /><Route path="/companies/:id" element={<p>opened</p>} /></Routes>).tree);
    await userEvent.click(await screen.findByRole("button", { name: /new company/i }));
    const dialog = await screen.findByRole("dialog", { name: "New Company" });
    await userEvent.type(within(dialog).getByLabelText("Company Name"), "Gulf Polymers LLC");
    await userEvent.type(within(dialog).getByLabelText("Country"), "United Arab Emirates");
    await userEvent.click(within(dialog).getByRole("button", { name: "Add Number" }));
    const type = within(dialog).getByLabelText("Type");
    await waitFor(() => expect(typeOptions(type)).toEqual(["Choose a type", "TRN", "Trade Licence No", "Tax / VAT No (any country)"]));
    await userEvent.selectOptions(type, "uae_trn");
    await userEvent.type(within(dialog).getByLabelText("Number"), "12345");
    expect(within(dialog).getByText("A UAE TRN is 15 digits.")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Create Company" })).toBeDisabled();
    await userEvent.clear(within(dialog).getByLabelText("Number"));
    await userEvent.type(within(dialog).getByLabelText("Number"), "100123456789003");
    await userEvent.click(within(dialog).getByRole("button", { name: "Create Company" }));
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]!.body).toMatchObject({ legalName: "Gulf Polymers LLC", country: "United Arab Emirates", registrations: [{ type: "uae_trn", number: "100123456789003", expiresAt: null }] });
  });

  it("company page: lists numbers with an Expired badge, warns about a number on another company, and confirms before removing", async () => {
    const calls: Call[] = [];
    const base = detail({ canEdit: true }).company;
    const company = { ...base, country: "United Arab Emirates", registrations: [
      { id: 1, type: "uae_trn", number: "100123456789003", country: "United Arab Emirates", expiresAt: null },
      { id: 2, type: "uae_trade_licence", number: "CN-778899", country: "United Arab Emirates", expiresAt: "2020-01-31" },
    ] };
    stubWith({
      "/api/companies/duplicates": { matches: [{ id: 8, reference: "TE-UAE-CMP-000008", legalName: "Other Holder LLC", country: "United Arab Emirates", archived: false, tier: "strong", reasons: ["Same TRN"] }] },
      "/api/companies/5/leads": { leads: [] }, "/api/companies/5/business": business, "/api/companies/5": { company },
    }, calls, () => ({ company: { ...company, registrations: company.registrations.slice(0, 1) } }));
    render(renderWithProviders(<Routes><Route path="/companies/:id" element={<CompanyDetailPage />} /></Routes>, { initialEntries: ["/companies/5"] }).tree);
    const list = await screen.findByRole("list", { name: "Tax and registration numbers" });
    await waitFor(() => expect(within(list).getByText("TRN")).toBeInTheDocument());
    expect(within(list).getByText("Trade Licence No")).toBeInTheDocument();
    expect(within(list).getByText("Expired")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Add Number" }));
    const form = screen.getByRole("form", { name: "Add number" });
    expect(typeOptions(within(form).getByLabelText("Type"))).not.toContain("GSTIN (GST No)");
    await userEvent.selectOptions(within(form).getByLabelText("Type"), "tax_no");
    await userEvent.type(within(form).getByLabelText("Number"), "100 123 456 789 003");
    expect(await within(form).findByText(/already on another company/, undefined, { timeout: 3000 })).toBeInTheDocument();
    expect(within(form).getByText("Other Holder LLC (TE-UAE-CMP-000008)")).toBeInTheDocument();
    await userEvent.click(within(form).getByRole("button", { name: "Cancel" }));
    await userEvent.click(within(list).getByRole("button", { name: "Remove Trade Licence No" }));
    const confirm = await screen.findByRole("dialog", { name: "Remove Number" });
    expect(calls).toHaveLength(0);
    await userEvent.click(within(confirm).getByRole("button", { name: "Remove" }));
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]).toMatchObject({ method: "DELETE", body: { expectedVersion: 3 } });
    expect(calls[0]!.url).toContain("/api/companies/5/registrations/2");
  });
});

describe("Company page layout and Business With Us (SPEC-0017-ADD-006, ADD-005)", () => {
  type Call = { url: string; method: string; body: unknown };
  function stubAll(routes: Record<string, unknown>, calls: Call[] = [], role: "admin" | "sales" = "admin", onWrite: (c: Call) => unknown = () => ({}), modules: string[] = ["dashboard"]) {
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      if (url === "/api/auth/me") return jsonResponse(200, { user: sessionUserFixture({ role, activeEntityId: 1, modules: modules as never }) });
      if (method !== "GET") { const c = { url, method, body: init?.body ? JSON.parse(String(init.body)) : undefined }; calls.push(c); return jsonResponse(200, onWrite(c)); }
      const key = Object.keys(routes).find((k) => url.startsWith(k));
      return key ? jsonResponse(200, routes[key]) : jsonResponse(200, { values: [] });
    }));
  }
  function Probe() { return <output data-testid="search">{useLocation().search}</output>; }
  const open = (entry = "/companies/5") => render(renderWithProviders(<Routes><Route path="/companies/:id" element={<><CompanyDetailPage /><Probe /></>} /></Routes>, { initialEntries: [entry] }).tree);
  const rich = { ...detail({ canEdit: true }).company, email: "sales@alfa.example", phone: "+971 4 123 4567", website: "alfa.example", leadCount: 1,
    contacts: [{ id: 1, name: "Ali Hassan", role: "Buyer", department: "", email: "ali@alfa.example", phone: "+971 50 1", isPrimary: true, active: true }] };

  it("header links, tabs kept in the address, and the leads and history tabs", async () => {
    stubAll({
      "/api/companies/5/business": business,
      "/api/companies/5/leads": { leads: [{ id: 9, leadNumber: "TE-20261209", status: "new", ownerId: 1, ownerName: "Owner One", createdAt: "2026-01-31T10:00:00Z", requirementTypes: [] }] },
      "/api/companies/5": { company: { ...rich, audit: [{ id: 1, editedBy: 1, editKind: "registration", changes: {}, createdAt: "2026-02-01T08:00:00Z" }] } },
    });
    open();
    const summary = await screen.findByRole("list", { name: "Company summary" });
    expect(within(summary).getByRole("link", { name: "sales@alfa.example" })).toHaveAttribute("href", "mailto:sales@alfa.example");
    expect(within(summary).getByRole("link", { name: "+971 4 123 4567" })).toHaveAttribute("href", "tel:+97141234567");
    expect(within(summary).getByRole("link", { name: "alfa.example" })).toHaveAttribute("href", "https://alfa.example");
    expect(screen.getByRole("tab", { name: /overview/i })).toHaveAttribute("aria-selected", "true");
    await userEvent.click(screen.getByRole("tab", { name: /leads/i }));
    expect(screen.getByTestId("search")).toHaveTextContent("?tab=leads");
    expect(await screen.findByRole("link", { name: "TE-20261209" })).toHaveAttribute("href", "/leads/9");
    expect(screen.getByText("31 Jan 2026")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: /history/i }));
    expect(within(screen.getByRole("list", { name: "Company history" })).getByText("Tax and Registration")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: /overview/i }));
    expect(screen.getByTestId("search")).toHaveTextContent(/^$/);
  });

  it("opens straight on a tab from the address", async () => {
    stubAll({ "/api/companies/5/business": business, "/api/companies/5/leads": { leads: [] }, "/api/companies/5": { company: rich } });
    open("/companies/5?tab=history");
    expect(await screen.findByRole("tab", { name: /history/i })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("No changes recorded yet.")).toBeInTheDocument();
  });

  it("contacts show links; Add Contact opens a dialog that sends the contact", async () => {
    const calls: Call[] = [];
    stubAll({ "/api/companies/5/business": business, "/api/companies/5/leads": { leads: [] }, "/api/companies/5": { company: rich } }, calls, "admin", () => ({ company: rich }));
    open();
    const contacts = await screen.findByRole("list", { name: "Contacts" });
    expect(within(contacts).getByText("Ali Hassan")).toBeInTheDocument();
    expect(within(contacts).getByRole("link", { name: "ali@alfa.example" })).toHaveAttribute("href", "mailto:ali@alfa.example");
    await userEvent.click(screen.getByRole("button", { name: /add contact/i }));
    const dialog = await screen.findByRole("dialog", { name: "Add Contact" });
    expect(within(dialog).getByRole("button", { name: "Save Contact" })).toBeDisabled();
    await userEvent.type(within(dialog).getByLabelText("Name"), "Sara Khan");
    await userEvent.type(within(dialog).getByLabelText("Role"), "Plant Manager");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save Contact" }));
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]).toMatchObject({ method: "POST", body: { expectedVersion: 3, name: "Sara Khan", role: "Plant Manager", email: "", phone: "" } });
    expect(calls[0]!.url).toContain("/api/companies/5/contacts");
  });

  it("Business With Us: per-currency totals, win rate, the no-value note and links to the filtered leads", async () => {
    stubAll({
      "/api/companies/5/business": { open: 2, won: 3, lost: 1, winRate: 0.75, revenueWon: [{ currency: "AED", amountMinor: 125_000_050, deals: 2 }, { currency: "USD", amountMinor: 4_000_000, deals: 1 }], valueLost: [], wonWithoutValue: 0, lostWithoutValue: 1, ownLeadsOnly: true },
      "/api/companies/5/leads": { leads: [] }, "/api/companies/5": { company: rich },
    }, [], "sales", () => ({}), ["dashboard", "leads", "companies"]);
    open();
    const won = await screen.findByRole("list", { name: "Revenue Won" });
    expect(within(won).getByText("AED 1,250,000.50")).toBeInTheDocument();
    expect(within(won).getByText("USD 40,000.00")).toBeInTheDocument();
    expect(screen.getByText("75%")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /leads/i })).toHaveTextContent("2 open");
    expect(screen.getByText("1 lost deal has no value recorded")).toBeInTheDocument();
    expect(screen.getByText("Based on the leads you can see.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /won\s*3/i })).toHaveAttribute("href", "/leads?companyId=5&status=won");
  });

  it("Business With Us: win rate shows a dash with no closed deals", async () => {
    stubAll({ "/api/companies/5/business": { ...business, open: 1 }, "/api/companies/5/leads": { leads: [] }, "/api/companies/5": { company: rich } });
    open();
    expect(await screen.findByText("No won or lost deals yet.")).toBeInTheDocument();
    expect(screen.getByText("—", { selector: "span.text-xl" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /open\s*1/i })).not.toBeInTheDocument();
  });
});

describe("Company owner change (CHG-000058)", () => {
  type Call = { url: string; method: string; body: unknown };
  function stubOwner(company: unknown, calls: Call[]) {
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      if (url === "/api/auth/me") return jsonResponse(200, { user: sessionUserFixture({ role: "admin", activeEntityId: 1 }) });
      if (method !== "GET") { calls.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : undefined }); return jsonResponse(200, { company }); }
      if (url.startsWith("/api/leads/owners")) return jsonResponse(200, { owners: [{ id: 1, name: "Owner One" }, { id: 2, name: "Owner Two" }] });
      if (url.startsWith("/api/companies/5/business")) return jsonResponse(200, business);
      if (url.startsWith("/api/companies/5")) return jsonResponse(200, { company });
      return jsonResponse(200, { values: [] });
    }));
  }
  const open = () => render(renderWithProviders(<Routes><Route path="/companies/:id" element={<CompanyDetailPage />} /></Routes>, { initialEntries: ["/companies/5"] }).tree);

  it("shows the owner as text; Change opens a dialog that saves only on Save, with a note", async () => {
    const calls: Call[] = [];
    stubOwner(detail({ canEdit: true, canChangeOwner: true }).company, calls);
    open();
    const summary = await screen.findByRole("list", { name: "Company summary" });
    expect(within(summary).getByText("Owner One")).toBeInTheDocument();
    expect(within(summary).queryByRole("combobox")).not.toBeInTheDocument();
    await userEvent.click(within(summary).getByRole("button", { name: "Change company owner" }));
    const dialog = await screen.findByRole("dialog", { name: "Change Owner" });
    const save = within(dialog).getByRole("button", { name: "Save" });
    expect(save).toBeDisabled();
    await within(dialog).findByRole("option", { name: "Owner Two" });
    await userEvent.selectOptions(within(dialog).getByLabelText("Owner"), "2");
    expect(within(dialog).getByText(/Owner Two becomes the owner and can edit this company/)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(calls).toHaveLength(0);
    await userEvent.click(within(summary).getByRole("button", { name: "Change company owner" }));
    const again = await screen.findByRole("dialog", { name: "Change Owner" });
    await within(again).findByRole("option", { name: "Owner Two" });
    await userEvent.selectOptions(within(again).getByLabelText("Owner"), "2");
    await userEvent.click(within(again).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]).toMatchObject({ method: "PATCH", body: { expectedVersion: 3, ownerId: 2 } });
  });

  it("has no Change button without the owner permission", async () => {
    stubOwner(detail({ canEdit: true }).company, []);
    open();
    const summary = await screen.findByRole("list", { name: "Company summary" });
    expect(within(summary).getByText("Owner One")).toBeInTheDocument();
    expect(within(summary).queryByRole("button", { name: "Change company owner" })).not.toBeInTheDocument();
  });
});

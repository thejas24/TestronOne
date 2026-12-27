import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { renderWithProviders, jsonResponse } from "@/test/render-with-providers";
import { sessionUserFixture } from "@/test/fixtures";
import { MastersPage } from "./masters-page";

/** SPEC-0019-ADD-001: Masters page. */
afterEach(() => vi.unstubAllGlobals());

type Call = { url: string; method?: string; body?: string };
const entity = {
  profile: { id: 1, code: "uae", name: "Testron UAE", active: true, legalName: "Testron FZE", address: "", tradeLicense: "", trn: "", trnLabel: "TRN", website: "", email: "", phone: "", standardTermsText: "", bankDetailsText: "" },
  countries: ["United Arab Emirates", "Oman"],
  settings: { entityId: 1, baseCurrency: "AED", timezone: "Asia/Dubai", financialYearStartMonth: 1, defaultPaymentTerms: "", defaultDeliveryTerms: "", defaultWarrantyTerms: "", version: 2, lastChangedAt: null, lastChangedBy: null },
  numbering: [{ documentType: "company", prefix: "TE-AE-CMP-", suffix: "", padding: 6, version: 1, nextNumber: 42, preview: "TE-AE-CMP-000042", periodKey: "" }],
};
const industries = [
  { code: "recycling", label: "Recycling", sortOrder: 10, active: true },
  { code: "old", label: "Old trade", sortOrder: 20, active: false },
];

const regTypes = [
  { code: "uae_trn", label: "TRN", sortOrder: 10, active: true, country: "United Arab Emirates" },
  { code: "tax_no", label: "Tax / VAT No", sortOrder: 20, active: true, country: "" },
];

const by = { id: 9, name: "Owner" };
function quoteMasters(role: "super_admin" | "admin") {
  const kinds: Array<{ kind: string; current: unknown; missing: string[]; versionCount: number }> = ["company", "bank", "signatories", "machine_models", "component_makes", "clauses", "charges", "tax", "rules"].map((kind) => ({ kind, current: null, missing: [], versionCount: 0 }));
  kinds[1] = { kind: "bank", current: { id: 3, version: 1, status: "unconfirmed", note: "Seeded", changedBy: by, createdAt: "2026-12-24T00:00:00.000Z", content: { beneficiary: "Testron", bankName: "", bankAddress: "", branch: "", accountNumber: "", iban: "", swift: "", ifsc: "", currency: "", note: "" } }, missing: ["Bank", "Account number"], versionCount: 1 };
  kinds[7] = { kind: "tax", current: { id: 4, version: 2, status: "confirmed", note: "Confirmed", changedBy: by, createdAt: "2026-12-24T00:00:00.000Z", content: { gstPercent: "18", homeState: "Karnataka", homeStateAliases: "KA", indiaExportWording: "Export", vatPercent: "5", uaeExportWording: "Zero-rated" } }, missing: [], versionCount: 2 };
  return { canEdit: role === "super_admin", entity: { id: 1, code: "uae", name: "Testron UAE" }, kinds };
}

function stub(role: "super_admin" | "admin", calls: Call[] = []) {
  const me = sessionUserFixture({ role, activeEntityId: 1, modules: ["dashboard", "leads"] });
  vi.stubGlobal("fetch", vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
    calls.push({ url, method: init?.method, body: init?.body as string | undefined });
    if (url === "/api/auth/me") return jsonResponse(200, { user: me });
    if (url === "/api/masters/entities") return jsonResponse(200, { canEdit: role === "super_admin", entities: [entity] });
    if (url.startsWith("/api/masters/entities/1/numbering/")) return jsonResponse(200, { version: 2 });
    if (url === "/api/masters/countries") return jsonResponse(200, { countries: [{ name: "Oman", entityCode: "uae" }, { name: "India", entityCode: "india" }] });
    if (url === "/api/masters/countries/mismatches") return jsonResponse(200, { total: 1, mismatches: [{ kind: "company", id: 7, label: "Acme", country: "uae" }] });
    if (url.startsWith("/api/master-lists/industry") && init?.method && init.method !== "GET") return jsonResponse(200, { value: industries[0] });
    if (url.startsWith("/api/master-lists/industry")) return jsonResponse(200, { values: industries });
    if (url.startsWith("/api/master-lists/registrationType") && init?.method && init.method !== "GET") return jsonResponse(201, { value: regTypes[0] });
    if (url.startsWith("/api/master-lists/registrationType")) return jsonResponse(200, { values: regTypes });
    if (url.startsWith("/api/master-lists/")) return jsonResponse(200, { values: [] });
    if (url === "/api/quote-masters/1") return jsonResponse(200, quoteMasters(role));
    if (url === "/api/quote-masters/1/exchange-rates") return jsonResponse(200, { baseCurrency: "AED", rates: [{ id: 1, currency: "USD", rate: "3.6725", active: true, updatedAt: "2026-12-25T00:00:00.000Z", updatedBy: by }] });
    if (url.startsWith("/api/quote-masters/1/exchange-rates/") && init?.method === "PUT") return jsonResponse(200, { currency: "EUR", rate: "4.05", active: true, updatedAt: "2026-12-25T00:00:00.000Z" });
    if (url.startsWith("/api/quote-masters/1/")) return jsonResponse(200, { version: 2, status: "unconfirmed" });
    return jsonResponse(200, {});
  }));
}
const view = () => render(renderWithProviders(<Routes><Route path="/masters" element={<MastersPage />} /></Routes>, { initialEntries: ["/masters"] }).tree);

describe("Masters page", () => {
  it("shows entity details read only to an Admin, with no numbering edit", async () => {
    stub("admin");
    view();
    expect(await screen.findByText(/Read only/)).toBeInTheDocument();
    // View first: values are shown as text; an Admin gets no Edit buttons.
    expect(screen.getByText("Testron FZE")).toBeInTheDocument();
    expect(screen.getByText("AED")).toBeInTheDocument();
    expect(screen.queryByLabelText("Legal Name")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Edit / })).not.toBeInTheDocument();
    expect(screen.getByText("TE-AE-CMP-000042")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();
  });

  it("lets a Super Admin change a numbering prefix after confirming, sending the version", async () => {
    const calls: Call[] = [];
    stub("super_admin", calls);
    vi.spyOn(window, "confirm").mockReturnValue(true);
    view();
    await userEvent.click(await screen.findByRole("button", { name: "Edit" }));
    const prefix = screen.getByLabelText("Prefix");
    await userEvent.clear(prefix);
    await userEvent.type(prefix, "AE-C-");
    expect(screen.getByText("AE-C-000042")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    const sent = calls.find((c) => c.url === "/api/masters/entities/1/numbering/company")!;
    expect(sent.method).toBe("PUT");
    expect(JSON.parse(sent.body!)).toEqual({ prefix: "AE-C-", suffix: "", padding: 6, expectedVersion: 1 });
  });

  it("list editor adds a value with a derived code, and retires and restores values", async () => {
    const calls: Call[] = [];
    stub("admin", calls);
    view();
    await userEvent.click(await screen.findByRole("tab", { name: "Lists" }));
    const list = await screen.findByRole("list", { name: "Industry" });
    expect(within(list).queryByText("Old trade")).not.toBeInTheDocument();
    await userEvent.click(screen.getByText("Retired (1)"));
    const retired = screen.getByRole("list", { name: "Retired Industry" });
    expect(within(retired).getByText("Old trade")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Add Value" }));
    await userEvent.type(screen.getByLabelText("Add a Value", { selector: "#add-industry" }), "Food & Pharma");
    await userEvent.click(within(screen.getByLabelText("Add a Value", { selector: "#add-industry" }).closest("form")!).getByRole("button", { name: "Add" }));
    const created = calls.find((c) => c.url === "/api/master-lists/industry" && c.method === "POST")!;
    expect(JSON.parse(created.body!)).toEqual({ code: "food_pharma", label: "Food & Pharma", sortOrder: 30 });
    await userEvent.click(within(retired).getByRole("button", { name: "Restore" }));
    const restored = calls.find((c) => c.url === "/api/master-lists/industry/old" && c.method === "PATCH")!;
    expect(JSON.parse(restored.body!)).toEqual({ active: true });
  });

  it("SPEC-0019-ADD-002: Registration Types show their country; a new type sends its country and a country-prefixed code", async () => {
    const calls: Call[] = [];
    stub("admin", calls);
    view();
    await userEvent.click(await screen.findByRole("tab", { name: "Lists" }));
    await userEvent.click(await screen.findByRole("button", { name: /Registration Types/ }));
    const list = await screen.findByRole("list", { name: "Registration Types" });
    expect(within(list).getByText("United Arab Emirates")).toBeInTheDocument();
    expect(within(list).getByText("Any country")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Add Value" }));
    await userEvent.type(screen.getByLabelText("Add a Value", { selector: "#add-registrationType" }), "VAT No");
    await userEvent.type(screen.getByLabelText("Country (blank = any)"), "Oman");
    await userEvent.click(within(screen.getByLabelText("Add a Value", { selector: "#add-registrationType" }).closest("form")!).getByRole("button", { name: "Add" }));
    const created = calls.find((c) => c.url === "/api/master-lists/registrationType" && c.method === "POST")!;
    expect(JSON.parse(created.body!)).toEqual({ code: "oman_vat_no", label: "VAT No", sortOrder: 30, country: "Oman" });
  });

  it("lists countries with their entity and the records to correct", async () => {
    stub("admin");
    view();
    await userEvent.click(await screen.findByRole("tab", { name: "Countries" }));
    expect(await screen.findByText("Oman")).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Acme" })).toHaveAttribute("href", "/companies/7");
    expect(screen.getByText('"uae"')).toBeInTheDocument();
  });

  it("SPEC-0019-ADD-003: three tabs in the address; one list at a time with counts; countries summarised per office", async () => {
    stub("admin");
    view();
    expect(await screen.findByText("Identity")).toBeInTheDocument();
    expect(screen.getByText("uae")).toBeInTheDocument();
    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual(["Entities", "Lists", "Countries", "Quotations", "Products", "Exchange Rates"]);
    // One entity: no entity picker.
    expect(screen.queryByRole("group", { name: "Entity" })).not.toBeInTheDocument();
    // Counted from the country list (Oman is UAE), not the entity rows (which also hold routing spellings).
    expect(await screen.findByText("1 country routes enquiries and leads here.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /View in Countries/ }));
    expect(await screen.findByText("1 of 2")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Countries" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("button", { name: /^uae/i })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(screen.getByRole("button", { name: /All offices/ }));
    expect(screen.getByText("2 of 2")).toBeInTheDocument();
    expect(screen.getByText("1 record")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "Lists" }));
    const nav = await screen.findByRole("navigation", { name: "Lists" });
    expect(within(nav).getByRole("button", { name: /Industry/ })).toHaveAttribute("aria-current", "true");
    expect(await screen.findByText("· 1 active")).toBeInTheDocument();
    await userEvent.click(within(nav).getByRole("button", { name: /Lead source/ }));
    expect(await screen.findByRole("list", { name: "Lead source" })).toBeInTheDocument();
  });

  it("SPEC-0019-ADD-003: a Super Admin edits one profile card and only its changed fields are sent; Cancel discards", async () => {
    const calls: Call[] = [];
    stub("super_admin", calls);
    view();
    await userEvent.click(await screen.findByRole("button", { name: "Edit Contact" }));
    await userEvent.type(screen.getByLabelText("Phone"), "+971 4 000");
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByLabelText("Phone")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Edit Identity" }));
    const legal = screen.getByLabelText("Legal Name");
    await userEvent.clear(legal);
    await userEvent.type(legal, "Testron FZE LLC");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await vi.waitFor(() => expect(calls.some((c) => c.url === "/api/entities/1" && c.method === "PATCH")).toBe(true));
    expect(JSON.parse(calls.find((c) => c.url === "/api/entities/1")!.body!)).toEqual({ legalName: "Testron FZE LLC" });
  });

  it("SPEC-0019-ADD-004: the Quotations tab lists each master with its status; Admin reads only", async () => {
    stub("admin");
    render(renderWithProviders(<Routes><Route path="/masters" element={<MastersPage />} /></Routes>, { initialEntries: ["/masters"] }).tree);
    await userEvent.click(await screen.findByRole("tab", { name: "Quotations" }));
    const nav = await screen.findByRole("navigation", { name: "Quotation masters" });
    expect(within(nav).getByRole("button", { name: /Tax/ })).toHaveTextContent("Confirmed");
    expect(within(nav).getByRole("button", { name: /Bank details/ })).toHaveTextContent("Unconfirmed");
    expect(within(nav).getByRole("button", { name: /Signatories/ })).toHaveTextContent("Not set");
    expect(screen.getByText(/Only a Super Admin can change quotation masters/)).toBeInTheDocument();
    await userEvent.click(within(nav).getByRole("button", { name: /Bank details/ }));
    expect(await screen.findByText(/Still needed: Bank, Account number/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Edit Bank details/ })).not.toBeInTheDocument();
  });

  it("CHG-000079: masters are grouped, retired ones hidden, the warning names only what blocks approval, each says where it is used", async () => {
    stub("admin");
    render(renderWithProviders(<Routes><Route path="/masters" element={<MastersPage />} /></Routes>, { initialEntries: ["/masters"] }).tree);
    await userEvent.click(await screen.findByRole("tab", { name: "Quotations" }));
    const nav = await screen.findByRole("navigation", { name: "Quotation masters" });
    expect(within(nav).getAllByRole("heading").map((h) => h.textContent)).toEqual(["Printed on the quotation", "Prices and terms", "How the wizard suggests"]);
    expect(within(nav).queryByRole("button", { name: /Machine models/ })).not.toBeInTheDocument();
    // Only the set-but-Unconfirmed bank blocks approval; a never-set master uses the built-in values.
    expect(screen.getByText(/1 master needs confirming/)).toHaveTextContent("Bank details");
    expect(screen.getByText(/Not set up, so quotations use the built-in values/)).toHaveTextContent("Signatories");
    expect(screen.getByText(/Not set up, so quotations use the built-in values/)).not.toHaveTextContent("Machine models");
    expect(screen.getByText(/Printed letterhead, footer/)).toBeInTheDocument();
    await userEvent.click(within(nav).getByRole("button", { name: "Show retired masters" }));
    expect(within(nav).getByRole("button", { name: /Machine models/ })).toBeInTheDocument();
  });

  it("SPEC-0019-ADD-004: a Super Admin saves a master as a new version and cannot confirm one with required details missing", async () => {
    const calls: Call[] = [];
    stub("super_admin", calls);
    render(renderWithProviders(<Routes><Route path="/masters" element={<MastersPage />} /></Routes>, { initialEntries: ["/masters"] }).tree);
    await userEvent.click(await screen.findByRole("tab", { name: "Quotations" }));
    const nav = await screen.findByRole("navigation", { name: "Quotation masters" });
    await userEvent.click(within(nav).getByRole("button", { name: /Bank details/ }));
    expect(await screen.findByRole("button", { name: "Confirm" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Edit Bank details" }));
    await userEvent.type(screen.getByLabelText("Bank *"), "Mashreq");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await vi.waitFor(() => expect(calls.some((c) => c.url === "/api/quote-masters/1/bank" && c.method === "PUT")).toBe(true));
    const body = JSON.parse(calls.find((c) => c.url === "/api/quote-masters/1/bank")!.body!);
    expect(body).toMatchObject({ expectedVersion: 1, content: { beneficiary: "Testron", bankName: "Mashreq" } });
  });

  it("SPEC-0019-ADD-006: Exchange Rates lists each rate against the base currency; Admin reads only; a Super Admin adds one", async () => {
    stub("admin");
    const first = view();
    await userEvent.click(await screen.findByRole("tab", { name: "Exchange Rates" }));
    expect(await screen.findByText("1 USD = 3.6725 AED")).toBeInTheDocument();
    expect(screen.getByText(/Only a Super Admin can change exchange rates/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add Currency" })).not.toBeInTheDocument();
    first.unmount();
    vi.unstubAllGlobals();
    const calls: Call[] = [];
    stub("super_admin", calls);
    view();
    await userEvent.click(await screen.findByRole("tab", { name: "Exchange Rates" }));
    await userEvent.click(await screen.findByRole("button", { name: "Add Currency" }));
    await userEvent.type(screen.getByLabelText("Currency"), "USD");
    expect(screen.getByText("Already in the list")).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText("Currency"));
    await userEvent.type(screen.getByLabelText("Currency"), "EUR");
    await userEvent.type(screen.getByLabelText(/1 EUR = \? AED/), "4.05");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await vi.waitFor(() => expect(calls.some((c) => c.url === "/api/quote-masters/1/exchange-rates/EUR" && c.method === "PUT")).toBe(true));
    expect(JSON.parse(calls.find((c) => c.url === "/api/quote-masters/1/exchange-rates/EUR")!.body!)).toEqual({ rate: "4.05", active: true });
  });
});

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
  numbering: [{ documentType: "company", prefix: "TE-AE-CMP-", suffix: "", padding: 6, version: 1, nextNumber: 42, preview: "TE-AE-CMP-000042" }],
};
const industries = [
  { code: "recycling", label: "Recycling", sortOrder: 10, active: true },
  { code: "old", label: "Old trade", sortOrder: 20, active: false },
];

const regTypes = [
  { code: "uae_trn", label: "TRN", sortOrder: 10, active: true, country: "United Arab Emirates" },
  { code: "tax_no", label: "Tax / VAT No", sortOrder: 20, active: true, country: "" },
];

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
    return jsonResponse(200, {});
  }));
}
const view = () => render(renderWithProviders(<Routes><Route path="/masters" element={<MastersPage />} /></Routes>, { initialEntries: ["/masters"] }).tree);

describe("Masters page", () => {
  it("shows entity details read only to an Admin, with no numbering edit", async () => {
    stub("admin");
    view();
    expect(await screen.findByText(/Read only/)).toBeInTheDocument();
    expect(screen.getByLabelText("Legal Name")).toBeDisabled();
    expect(screen.getByLabelText("Base Currency")).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Save Details" })).not.toBeInTheDocument();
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
    await userEvent.click(await screen.findByRole("tab", { name: "Company Lists" }));
    const list = await screen.findByRole("list", { name: "Industry" });
    expect(within(list).getByText("Old trade")).toBeInTheDocument();
    expect(within(list).getByText("Retired")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Add a Value", { selector: "#add-industry" }), "Food & Pharma");
    await userEvent.click(within(screen.getByLabelText("Add a Value", { selector: "#add-industry" }).closest("form")!).getByRole("button", { name: "Add" }));
    const created = calls.find((c) => c.url === "/api/master-lists/industry" && c.method === "POST")!;
    expect(JSON.parse(created.body!)).toEqual({ code: "food_pharma", label: "Food & Pharma", sortOrder: 30 });
    await userEvent.click(within(list).getByRole("button", { name: "Restore" }));
    const restored = calls.find((c) => c.url === "/api/master-lists/industry/old" && c.method === "PATCH")!;
    expect(JSON.parse(restored.body!)).toEqual({ active: true });
  });

  it("SPEC-0019-ADD-002: Registration Types show their country; a new type sends its country and a country-prefixed code", async () => {
    const calls: Call[] = [];
    stub("admin", calls);
    view();
    await userEvent.click(await screen.findByRole("tab", { name: "Company Lists" }));
    const list = await screen.findByRole("list", { name: "Registration Types" });
    expect(within(list).getByText("United Arab Emirates")).toBeInTheDocument();
    expect(within(list).getByText("Any country")).toBeInTheDocument();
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
});

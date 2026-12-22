import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { renderWithProviders, jsonResponse } from "@/test/render-with-providers";
import { sessionUserFixture } from "@/test/fixtures";
import { CompaniesPage } from "./companies-page";
import { CompanyDetailPage } from "./company-detail-page";

afterEach(() => vi.unstubAllGlobals());

const item = { id: 5, reference: "TE-UAE-CMP-000005", legalName: "Alfa Plast LLC", tradingName: "", country: "UAE", industry: "", classification: "prospect", ownerId: 1, ownerName: "Owner One", archivedAt: null, version: 3 };
const detail = (permissions: Partial<{ canEdit: boolean; canArchive: boolean; canMerge: boolean; canChangeOwner: boolean }>, archivedAt: string | null = null) => ({
  company: { ...item, archivedAt, archiveReason: archivedAt ? "dup" : null, website: "", phone: "", email: "", createdAt: "2026-01-01", updatedAt: "2026-01-01", address: null, contacts: [], leadCount: 0, audit: [],
    permissions: { canEdit: false, canArchive: false, canMerge: false, canChangeOwner: false, ...permissions } },
});

function stub(routes: Record<string, unknown>, role: "admin" | "sales" = "admin") {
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
      "/api/companies?": { items: [item], total: 1, page: 1, pageSize: 25 },
    });
    const { tree } = renderWithProviders(<Routes><Route path="/" element={<CompaniesPage />} /></Routes>);
    render(tree);
    expect(await screen.findByText("TE-UAE-CMP-000005")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /new company/i }));
    await userEvent.type(screen.getByLabelText("Legal name"), "Alfa Plast L.L.C.");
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
  it("a user who cannot edit sees read-only fields and no archive or merge", async () => {
    stub({ "/api/companies/5/leads": { leads: [] }, "/api/companies/5": detail({}) }, "sales");
    view();
    expect(await screen.findByLabelText("Legal name")).toBeDisabled();
    expect(screen.queryByRole("button", { name: /archive/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /merge/i })).not.toBeInTheDocument();
  });
  it("an admin sees archive and merge", async () => {
    stub({ "/api/companies/5/leads": { leads: [] }, "/api/companies/5": detail({ canEdit: true, canArchive: true, canMerge: true }) });
    view();
    expect(await screen.findByRole("button", { name: "Archive" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /merge into/i })).toBeInTheDocument();
    expect(screen.getByLabelText("Legal name")).toBeEnabled();
  });
  it("an archived company is read-only and offers restore", async () => {
    stub({ "/api/companies/5/leads": { leads: [] }, "/api/companies/5": detail({ canEdit: true, canArchive: true, canMerge: true }, "2026-02-01") });
    view();
    expect(await screen.findByRole("button", { name: "Restore" })).toBeInTheDocument();
    expect(screen.getByLabelText("Legal name")).toBeDisabled();
  });
});

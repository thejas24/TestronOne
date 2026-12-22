import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { jsonResponse, renderWithProviders } from "@/test/render-with-providers";
import { sessionUserFixture } from "@/test/fixtures";
import { LeadDetailPage } from "./lead-detail-page";
import { PublicFormPage } from "./public-form-page";

afterEach(() => vi.unstubAllGlobals());

const none = { status: "not_sent", expiresAt: null, firstOpenedAt: null, submittedAt: null, updatedAt: null, answers: {} };
const baseLead = {
  id: 7, leadNumber: "TE-1", companyId: 5, company: { id: 5, reference: "TE-UAE-CMP-000005", legalName: "Alfa Plast LLC" }, customerName: "Alfa", companyName: "Alfa Plast LLC",
  contactPerson: "Jo", contactPersonDesignation: "", email: "jo@example.com", phone: "1", status: "new", allowedTransitions: [], ownerId: 1, owner: { id: 1, name: "Owner One" },
  createdAt: "2026-12-01T00:00:00Z", activities: [], documents: [], nextFollowUpAt: null,
};

describe("lead Requirements card", () => {
  it("saves ticked types and creates a link that is shown once for copying", async () => {
    const calls: { url: string; method?: string; body?: string }[] = [];
    let types: string[] = [];
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      calls.push({ url, method: init?.method, body: init?.body as string | undefined });
      if (url === "/api/auth/me") return jsonResponse(200, { user: sessionUserFixture({ role: "admin", activeEntityId: 1 }) });
      if (url.startsWith("/api/leads/owners")) return jsonResponse(200, { owners: [] });
      if (url.startsWith("/api/leads/7/requirement-types")) { types = JSON.parse(init!.body as string).types; return jsonResponse(200, { lead: { ...baseLead, requirementTypes: types, requirement: none } }); }
      if (url.startsWith("/api/leads/7/requirement-request")) return jsonResponse(200, { lead: { ...baseLead, requirementTypes: types, requirement: { ...none, status: "sent", expiresAt: "2027-01-20T00:00:00Z" } }, token: "tok_abcdefghijklmnopqrstuvwxyz0123456789ABC" });
      if (url.startsWith("/api/leads/7")) return jsonResponse(200, { lead: { ...baseLead, requirementTypes: types, requirement: none } });
      return jsonResponse(200, {});
    }));
    render(renderWithProviders(<Routes><Route path="/leads/:id" element={<LeadDetailPage />} /></Routes>, { initialEntries: ["/leads/7"] }).tree);
    const user = userEvent.setup();
    await screen.findByText("Requirements");
    expect(screen.getByRole("button", { name: "Create customer link" })).toBeDisabled();
    await user.click(screen.getByRole("checkbox", { name: /Machinery/ }));
    await user.click(screen.getByRole("checkbox", { name: /Spares/ }));
    await user.click(screen.getByRole("button", { name: "Save types" }));
    await waitFor(() => expect(calls.some((c) => c.url.startsWith("/api/leads/7/requirement-types") && c.body === JSON.stringify({ types: ["machinery", "spares"] }))).toBe(true));
    await user.click(await screen.findByRole("button", { name: "Create customer link" }));
    const box = await screen.findByLabelText("Customer link");
    expect((box as HTMLInputElement).value).toContain("/form/tok_abcdefghijklmnopqrstuvwxyz0123456789ABC");
    // Copy-ready email carries the link and the ticked forms.
    const email = (await screen.findByLabelText("Ready-to-send email")) as HTMLTextAreaElement;
    expect(email.value).toContain("/form/tok_abcdefghijklmnopqrstuvwxyz0123456789ABC");
    expect(email.value).toContain("- Machinery");
    expect(email.value).toContain("- Spares");
    expect(screen.getByRole("button", { name: "Copy email" })).toBeInTheDocument();
  }, 30_000);
});

describe("public customer form", () => {
  function stubPublic(status = 200) {
    const calls: { url: string; method?: string; body?: string; credentials?: RequestCredentials }[] = [];
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      calls.push({ url, method: init?.method, body: init?.body as string | undefined, credentials: init?.credentials });
      if (status !== 200) return jsonResponse(404, { error: "This link is no longer available. Please contact Testron for a new one." });
      if (url.endsWith("/submit")) return jsonResponse(200, { ok: true });
      if (init?.method === "PUT") return jsonResponse(200, { ok: true, savedAt: "now" });
      return jsonResponse(200, { form: { status: "sent", readOnly: false, types: ["machinery", "service"], answers: { machinery: { "company-name": "Alfa Plast LLC" }, service: {} }, expiresAt: "2027-01-20T00:00:00Z", submittedAt: null } });
    }));
    return calls;
  }
  const open = () => render(renderWithProviders(<Routes><Route path="/form/:token" element={<PublicFormPage />} /></Routes>, { initialEntries: ["/form/tok_abcdefghijklmnopqrstuvwxyz"] }).tree);

  it("shows a tab per ticked type with section 01 pre-filled, and sends no credentials", async () => {
    const calls = stubPublic();
    open();
    expect(await screen.findByRole("tab", { name: /^Machinery/ })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /^Service/ })).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: /^Spares/ })).not.toBeInTheDocument();
    expect((await screen.findAllByLabelText("Company name"))[0]).toHaveValue("Alfa Plast LLC");
    expect(calls[0]?.credentials).toBe("omit");
    // Overall progress bar counts the pre-filled company name; section list is present.
    const bar = screen.getByRole("progressbar", { name: "Overall progress" });
    expect(Number(bar.getAttribute("aria-valuenow"))).toBeGreaterThan(0);
    expect(screen.getByRole("navigation", { name: "Sections" })).toBeInTheDocument();
    expect(screen.getByLabelText("Go to section")).toBeInTheDocument();
    // Expand all / Collapse all act on every section of the open form.
    const details = () => [...document.querySelectorAll("details")];
    await userEvent.setup().click(screen.getByRole("button", { name: "Collapse all" }));
    expect(details().every((d) => !d.open)).toBe(true);
    await userEvent.setup().click(screen.getByRole("button", { name: "Expand all" }));
    expect(details().every((d) => d.open)).toBe(true);
    await userEvent.setup().click(screen.getByRole("tab", { name: /^Service/ }));
    expect(await screen.findByText(/TE-QF-004/)).toBeInTheDocument();
  }, 30_000);

  it("saves a draft and submits after confirmation, then locks the form", async () => {
    const calls = stubPublic();
    vi.stubGlobal("confirm", () => true);
    open();
    const user = userEvent.setup();
    await screen.findByRole("tab", { name: /^Machinery/ });
    await user.type(screen.getAllByLabelText("Project location")[0]!, "Dubai");
    await user.click(screen.getByRole("button", { name: "Save now" }));
    await waitFor(() => expect(calls.some((c) => c.method === "PUT" && c.body?.includes("Dubai"))).toBe(true));
    await user.click(screen.getByRole("button", { name: "Submit requirements" }));
    expect(await screen.findByText(/Your requirements have been submitted/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Submit requirements" })).not.toBeInTheDocument();
  }, 30_000);

  it("shows one generic message for an unavailable link", async () => {
    stubPublic(404);
    open();
    expect(await screen.findByRole("alert")).toHaveTextContent("This link is no longer available.");
  });
});

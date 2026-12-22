import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { renderWithProviders, jsonResponse } from "@/test/render-with-providers";
import { sessionUserFixture } from "@/test/fixtures";
import { LeadsPage } from "./leads-page";
import { LeadDetailPage } from "./lead-detail-page";

afterEach(() => vi.unstubAllGlobals());

const company = { id: 5, reference: "TE-UAE-CMP-000005", legalName: "Alfa Plast LLC", country: "United Arab Emirates", archived: false };
const lead = { id: 7, leadNumber: "TE-1", companyId: 5, company, customerName: "Acme", companyName: "Alfa Plast LLC", companyAddress: "Plot 1", city: "Dubai", state: "Dubai", country: "United Arab Emirates",
  contactPerson: "Jo", contactPersonDesignation: "", email: "jo@example.com", phone: "1", status: "new", allowedTransitions: ["contacted", "lost"], ownerId: 1, owner: { id: 1, name: "Owner One" }, createdAt: "2026-12-01T00:00:00Z", activities: [], requirementTypes: [], requirement: { status: "not_sent", expiresAt: null, firstOpenedAt: null, submittedAt: null, updatedAt: null, answers: {} }, documents: [{ id: 3, originalName: "quote.pdf", description: "Rev A", mimeType: "application/pdf", size: 2048, createdAt: "2026-12-02T00:00:00Z", uploader: { id: 1, name: "Owner One" } }], nextFollowUpAt: null };

function stub(role: string, calls: { url: string; body?: string }[] = []) {
  vi.stubGlobal("fetch", vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
    calls.push({ url, body: init?.body as string | undefined });
    if (url === "/api/auth/me") return jsonResponse(200, { user: sessionUserFixture({ role: role as never, activeEntityId: 1 }) });
    if (url.startsWith("/api/leads/owners")) return jsonResponse(200, { owners: [] });
    if (url.startsWith("/api/master-lists/leadSource")) return jsonResponse(200, { values: [{ code: "referral", label: "Referral", sortOrder: 10, active: true }, { code: "fax", label: "Fax", sortOrder: 20, active: false }] });
    if (url.startsWith("/api/leads/7/company")) return jsonResponse(200, { lead });
    if (url.startsWith("/api/leads/7")) return jsonResponse(200, { lead });
    if (url.startsWith("/api/leads?")) return jsonResponse(200, { leads: [lead], total: 1, page: 1, perPage: 25 });
    if (url.startsWith("/api/companies?")) return jsonResponse(200, { items: [{ id: 6, reference: "TE-UAE-CMP-000006", legalName: "Beta Co", archivedAt: null }], total: 1, page: 1, pageSize: 25 });
    return jsonResponse(200, {});
  }));
}
const view = (el: React.ReactElement, path: string, initial: string) => render(renderWithProviders(<Routes><Route path={path} element={el} /></Routes>, { initialEntries: [initial] }).tree);

describe("Leads list and detail", () => {
  it("list shows the company reference and name on each row and passes the company filter", async () => {
    const calls: { url: string }[] = [];
    stub("sales", calls);
    view(<LeadsPage />, "/leads", "/leads?companyId=5");
    expect(await screen.findByText("Alfa Plast LLC")).toBeInTheDocument();
    expect(screen.getByText("TE-UAE-CMP-000005")).toBeInTheDocument();
    expect(calls.some((c) => c.url.startsWith("/api/leads?") && c.url.includes("companyId=5"))).toBe(true);
  });

  it("filters the list by lead source, including retired sources (SPEC-0019-ADD-001)", async () => {
    const calls: { url: string }[] = [];
    stub("sales", calls);
    view(<LeadsPage />, "/leads", "/leads");
    await screen.findByText("Alfa Plast LLC");
    expect(await screen.findByRole("option", { name: "Fax (retired)" })).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("Lead source"), "referral");
    await vi.waitFor(() => expect(calls.some((c) => c.url.startsWith("/api/leads?") && c.url.includes("source=referral"))).toBe(true));
  });

  it("on a phone the list shows one card per lead with the same links (SPEC-0009-ADD-001 R3)", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(max-width: 767px)", media: query, addEventListener: () => {}, removeEventListener: () => {} }));
    stub("sales");
    view(<LeadsPage />, "/leads", "/leads");
    const cards = await screen.findByRole("list", { name: "Leads" });
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(within(cards).getByRole("link", { name: "TE-1" })).toHaveAttribute("href", "/leads/7");
    expect(within(cards).getByRole("link", { name: "Alfa Plast LLC" })).toHaveAttribute("href", "/companies/5");
    expect(within(cards).getByText("Owner One")).toBeInTheDocument();
  });

  it("detail has no editable company fields and hides the move button from Sales", async () => {
    stub("sales");
    view(<LeadDetailPage />, "/leads/:id", "/leads/7");
    expect(await screen.findByText(/TE-UAE-CMP-000005 · Alfa Plast LLC/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Change company" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/company name/i)).not.toBeInTheDocument();
  });

  it("admin moves the lead with a reason", async () => {
    const calls: { url: string; body?: string }[] = [];
    stub("admin", calls);
    view(<LeadDetailPage />, "/leads/:id", "/leads/7");
    await userEvent.click(await screen.findByRole("button", { name: "Change company" }));
    await userEvent.type(screen.getByLabelText("Find company"), "beta");
    await userEvent.click(await screen.findByRole("button", { name: /Beta Co/ }, { timeout: 3000 }));
    await userEvent.type(screen.getByLabelText("Reason"), "Merged account");
    await userEvent.click(screen.getByRole("button", { name: "Move lead" }));
    await vi.waitFor(() => expect(calls.some((c) => c.url.startsWith("/api/leads/7/company") && c.body)).toBe(true));
    expect(JSON.parse(calls.find((c) => c.url.startsWith("/api/leads/7/company"))!.body!)).toEqual({ companyId: 6, reason: "Merged account" });
  });

  it("changes status (lost needs a reason) and adds a note", async () => {
    const calls: { url: string; body?: string }[] = [];
    stub("sales", calls);
    view(<LeadDetailPage />, "/leads/:id", "/leads/7");
    await userEvent.selectOptions(await screen.findByLabelText("New status"), "lost");
    expect(screen.getByRole("button", { name: "Update status" })).toBeDisabled();
    await userEvent.selectOptions(screen.getByLabelText("Lost reason"), "budget");
    await userEvent.click(screen.getByRole("button", { name: "Update status" }));
    await vi.waitFor(() => expect(calls.some((c) => c.url.startsWith("/api/leads/7/status"))).toBe(true));
    expect(JSON.parse(calls.find((c) => c.url.startsWith("/api/leads/7/status"))!.body!)).toEqual({ status: "lost", lostReason: "budget" });
    await userEvent.type(screen.getByLabelText("Add note"), "Called");
    await userEvent.click(screen.getByRole("button", { name: "Add" }));
    await vi.waitFor(() => expect(calls.some((c) => c.url.startsWith("/api/leads/7/activities"))).toBe(true));
  });

  it("schedules a follow-up and lists, uploads and deletes documents", async () => {
    const calls: { url: string; body?: string; method?: string }[] = [];
    stub("sales", calls);
    vi.stubGlobal("confirm", () => true);
    view(<LeadDetailPage />, "/leads/:id", "/leads/7");
    expect(await screen.findByRole("link", { name: "Download quote.pdf" })).toHaveAttribute("href", expect.stringContaining("/api/leads/7/documents/3/download"));
    await userEvent.type(screen.getByLabelText("Follow-up date and time"), "2026-12-30T10:00");
    await userEvent.click(screen.getByRole("button", { name: "Schedule" }));
    await vi.waitFor(() => expect(calls.some((c) => c.url.startsWith("/api/leads/7/follow-up"))).toBe(true));
    expect(JSON.parse(calls.find((c) => c.url.startsWith("/api/leads/7/follow-up"))!.body!).nextFollowUpAt).toMatch(/^2026-12-30T/);
    let sent = new FormData();
    let finish: () => void = () => undefined;
    class FakeXhr {
      upload: { onprogress?: (e: unknown) => void } = {}; onload?: () => void; onerror?: () => void; status = 201; responseText = JSON.stringify({ lead }); statusText = "";
      withCredentials = false; open(_m: string, url: string) { calls.push({ url }); } setRequestHeader() {}
      send(fd: FormData) { sent = fd; this.upload.onprogress?.({ lengthComputable: true, loaded: 50, total: 100 }); finish = () => this.onload?.(); }
    }
    vi.stubGlobal("XMLHttpRequest", FakeXhr);
    await userEvent.upload(screen.getByLabelText("Choose file"), new File(["x"], "anything.exe", { type: "application/x-msdownload" }));
    await userEvent.clear(screen.getByLabelText("Name"));
    await userEvent.type(screen.getByLabelText("Name"), "Site drawing rev B");
    await userEvent.type(screen.getByLabelText("Details"), "Signed by customer");
    await userEvent.click(screen.getByRole("button", { name: "Upload" }));
    expect(await screen.findByText("50%")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "50");
    expect(screen.getByLabelText("Name")).toBeDisabled();
    expect(sent.get("displayName")).toBe("Site drawing rev B");
    expect(sent.get("details")).toBe("Signed by customer");
    finish();
    await vi.waitFor(() => expect(screen.queryByRole("progressbar")).not.toBeInTheDocument());
    expect(calls.some((c) => c.url.startsWith("/api/leads/7/documents?"))).toBe(true);
    expect(screen.getByText("Rev A")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Edit quote.pdf" }));
    await userEvent.clear(screen.getByLabelText("Details"));
    await userEvent.type(screen.getByLabelText("Details"), "Rev B");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await vi.waitFor(() => expect(calls.some((c) => c.url.startsWith("/api/leads/7/documents/3") && c.body?.includes("Rev B"))).toBe(true));
    await userEvent.click(screen.getByRole("button", { name: "Delete quote.pdf" }));
    await vi.waitFor(() => expect(calls.some((c) => c.url.startsWith("/api/leads/7/documents/3"))).toBe(true));
  });
});

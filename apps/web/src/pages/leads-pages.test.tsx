import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { allowedTransitions } from "@testron/shared";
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

  it("SPEC-0004-ADD-005: reads follow-up, form and status from the address, sends them, and Clear Filters resets them", async () => {
    const calls: { url: string }[] = [];
    stub("admin", calls);
    view(<LeadsPage />, "/leads", "/leads?followUp=overdue&form=submitted&status=new");
    await screen.findByText("Alfa Plast LLC");
    const sent = calls.filter((c) => c.url.startsWith("/api/leads?")).at(-1)!.url;
    expect(sent).toContain("followUp=overdue");
    expect(sent).toContain("form=submitted");
    expect(sent).toContain("status=new");
    expect(sent).toMatch(/timezone=/);
    expect(screen.getByLabelText("Follow-up")).toHaveValue("overdue");
    expect(screen.getByLabelText("Requirement form")).toHaveValue("submitted");
    expect(screen.getByLabelText("Status")).toHaveValue("new");
    await userEvent.click(screen.getByRole("button", { name: "Clear Filters" }));
    expect(screen.getByLabelText("Follow-up")).toHaveValue("");
    expect(screen.getByLabelText("Status")).toHaveValue("");
    const last = calls.filter((c) => c.url.startsWith("/api/leads?")).at(-1)!.url;
    expect(last).not.toContain("followUp");
    expect(last).not.toContain("form=");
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

  it("CHG-000046: rows show requirement names, an overdue follow-up, the deal value and new activity; the company filter shows as a chip", async () => {
    const row = { ...lead, unread: true, requirementTypes: ["machinery", "service"], nextFollowUpAt: "2020-01-05T09:00:00Z", dealValueMinor: 12_500_050, dealCurrency: "USD", updatedAt: "2026-12-20T00:00:00Z" };
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async (url: string) => {
      if (url === "/api/auth/me") return jsonResponse(200, { user: sessionUserFixture({ role: "sales" as never, activeEntityId: 1 }) });
      if (url.startsWith("/api/leads?")) return jsonResponse(200, { leads: [row], total: 1, page: 1, perPage: 25 });
      return jsonResponse(200, { values: [] });
    }));
    view(<LeadsPage />, "/leads", "/leads?companyId=5");
    await screen.findByText("USD 125,000.50");
    const table = screen.getByRole("table", { name: "Leads" });
    expect(within(table).getByText("Machinery, Service / Maintenance")).toBeInTheDocument();
    expect(within(table).getByText("Overdue:")).toBeInTheDocument();
    expect(within(table).getByText("USD 125,000.50")).toBeInTheDocument();
    expect(within(table).getByText("New activity")).toBeInTheDocument();
    expect(screen.getByText(/Company: Alfa Plast LLC/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Clear Company Filter" }));
    expect(screen.queryByText(/Company: Alfa Plast LLC/)).not.toBeInTheDocument();
  });

  it("CHG-000047: column headers sort on the server; Updated is the default; deal value and requirements do not sort", async () => {
    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (url === "/api/auth/me") return jsonResponse(200, { user: sessionUserFixture({ role: "sales" as never, activeEntityId: 1 }) });
      if (url.startsWith("/api/leads?")) return jsonResponse(200, { leads: [lead], total: 1, page: 1, perPage: 25 });
      return jsonResponse(200, { values: [] });
    });
    vi.stubGlobal("fetch", fetchMock);
    const leadUrls = () => fetchMock.mock.calls.map((c) => String(c[0])).filter((u) => u.startsWith("/api/leads?"));
    view(<LeadsPage />, "/leads", "/leads");
    const table = await screen.findByRole("table", { name: "Leads" });
    const header = (name: string) => within(table).getByRole("columnheader", { name: new RegExp(`^${name}`) });
    expect(header("Updated")).toHaveAttribute("aria-sort", "descending");
    expect(header("Company")).toHaveAttribute("aria-sort", "none");
    expect(header("Deal Value")).not.toHaveAttribute("aria-sort");
    expect(header("Requirements")).not.toHaveAttribute("aria-sort");
    expect(leadUrls().every((u) => !u.includes("sort="))).toBe(true);
    await userEvent.click(within(header("Company")).getByRole("button"));
    await waitFor(() => expect(leadUrls().at(-1)).toContain("sort=company"));
    expect(header("Company")).toHaveAttribute("aria-sort", "ascending");
    await userEvent.click(within(header("Company")).getByRole("button"));
    await waitFor(() => expect(leadUrls().at(-1)).toContain("sort=-company"));
    await userEvent.click(within(header("Status")).getByRole("button"));
    await waitFor(() => expect(leadUrls().at(-1)).toContain("sort=status"));
    await userEvent.click(within(header("Updated")).getByRole("button"));
    await userEvent.click(within(header("Updated")).getByRole("button"));
    await waitFor(() => expect(leadUrls().at(-1)).not.toContain("sort="));
    expect(header("Updated")).toHaveAttribute("aria-sort", "descending");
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
    // CHG-000043: the More menu offers Other Leads to everyone, Change Company to admins only.
    await userEvent.click(screen.getByRole("button", { name: /More/ }));
    expect(await screen.findByRole("menuitem", { name: "Other Leads of This Company" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: /Change Company/ })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/company name/i)).not.toBeInTheDocument();
    // Sales sees the owner as text, not a select.
    expect(screen.queryByLabelText("Owner")).not.toBeInTheDocument();
  });

  it("CHG-000043: header shows lead number / contact person; contact is read first, Edit opens the form; no form codes", async () => {
    const calls: { url: string; body?: string }[] = [];
    stub("sales", calls);
    view(<LeadDetailPage />, "/leads/:id", "/leads/7");
    expect(await screen.findByRole("heading", { level: 1, name: /^TE-1\s*\/\s*Jo$/ })).toBeInTheDocument();
    expect(screen.queryByText(/TE-QF-/)).not.toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Service / Maintenance" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Process Development" })).toBeInTheDocument();
    // Save Forms appears only once the ticks change.
    expect(screen.queryByRole("button", { name: "Save Forms" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("checkbox", { name: "Spares" }));
    expect(screen.getByRole("button", { name: "Save Forms" })).toBeInTheDocument();
    // Contact: read-only first.
    expect(screen.queryByLabelText("Contact Person")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Edit contact" }));
    await userEvent.clear(screen.getByLabelText("Contact Person"));
    await userEvent.type(screen.getByLabelText("Contact Person"), "Joanna");
    await userEvent.click(screen.getByRole("button", { name: "Save Contact" }));
    await vi.waitFor(() => expect(calls.some((c) => c.url.startsWith("/api/leads/7?") && c.body?.includes("Joanna"))).toBe(true));
  });

  it("CHG-000057: lead source and owner are read first; Edit, then Save sends only what changed; Cancel sends nothing", async () => {
    const calls: { url: string; body?: string }[] = [];
    stub("admin", calls);
    const base = (globalThis.fetch as unknown as (u: string, i?: RequestInit) => Promise<Response>);
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.startsWith("/api/leads/owners")) return jsonResponse(200, { owners: [{ id: 1, name: "Owner One" }, { id: 2, name: "Owner Two" }] });
      return base(url, init);
    }));
    view(<LeadDetailPage />, "/leads/:id", "/leads/7");
    await screen.findByRole("heading", { level: 1, name: /^TE-1/ });
    // Read first: no dropdowns until Edit.
    expect(screen.queryByLabelText("Lead Source")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Owner")).not.toBeInTheDocument();
    expect(screen.getByText("Owner One", { selector: "dd" })).toBeInTheDocument();
    const patches = () => calls.filter((c) => c.url.startsWith("/api/leads/7?") && c.body);
    // Cancel sends nothing.
    await userEvent.click(screen.getByRole("button", { name: "Edit lead source and owner" }));
    await userEvent.selectOptions(await screen.findByLabelText("Lead Source"), "referral");
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(patches()).toHaveLength(0);
    // Save is off until something changes; then only the changed fields go.
    await userEvent.click(screen.getByRole("button", { name: "Edit lead source and owner" }));
    const save = screen.getByRole("button", { name: "Save" });
    expect(save).toBeDisabled();
    await userEvent.selectOptions(screen.getByLabelText("Lead Source"), "referral");
    await vi.waitFor(() => expect(screen.getByRole("option", { name: "Owner Two" })).toBeInTheDocument());
    await userEvent.selectOptions(screen.getByLabelText("Owner"), "2");
    expect(screen.getByText(/The lead moves to Owner Two/)).toBeInTheDocument();
    await userEvent.click(save);
    await vi.waitFor(() => expect(patches()).toHaveLength(1));
    const body = JSON.parse(patches()[0]!.body!);
    expect(body).toMatchObject({ source: "referral", ownerId: 2 });
  });

  it("CHG-000057: Sales edits the lead source but has no owner choice", async () => {
    const calls: { url: string; body?: string }[] = [];
    stub("sales", calls);
    view(<LeadDetailPage />, "/leads/:id", "/leads/7");
    await userEvent.click(await screen.findByRole("button", { name: "Edit lead source and owner" }));
    expect(screen.getByLabelText("Lead Source")).toBeInTheDocument();
    expect(screen.queryByLabelText("Owner")).not.toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("Lead Source"), "referral");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await vi.waitFor(() => expect(calls.some((c) => c.url.startsWith("/api/leads/7?") && c.body)).toBe(true));
    const body = JSON.parse(calls.find((c) => c.url.startsWith("/api/leads/7?") && c.body)!.body!);
    expect(body.source).toBe("referral");
    expect(body).not.toHaveProperty("ownerId");
  });

  it("admin moves the lead with a reason", async () => {
    const calls: { url: string; body?: string }[] = [];
    stub("admin", calls);
    view(<LeadDetailPage />, "/leads/:id", "/leads/7");
    await userEvent.click(await screen.findByRole("button", { name: /More/ }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Change Company…" }));
    await userEvent.type(screen.getByLabelText("Find Company"), "beta");
    await userEvent.click(await screen.findByRole("button", { name: /Beta Co/ }, { timeout: 3000 }));
    await userEvent.type(screen.getByLabelText("Reason"), "Merged account");
    await userEvent.click(screen.getByRole("button", { name: "Move Lead" }));
    await vi.waitFor(() => expect(calls.some((c) => c.url.startsWith("/api/leads/7/company") && c.body)).toBe(true));
    expect(JSON.parse(calls.find((c) => c.url.startsWith("/api/leads/7/company"))!.body!)).toEqual({ companyId: 6, reason: "Merged account" });
  });

  it("changes status (lost needs a reason) and adds a note", async () => {
    const calls: { url: string; body?: string }[] = [];
    stub("sales", calls);
    view(<LeadDetailPage />, "/leads/:id", "/leads/7");
    await userEvent.click(await screen.findByRole("button", { name: "Update Status" }));
    await userEvent.selectOptions(await screen.findByLabelText("New status"), "lost");
    expect(screen.getByRole("button", { name: "Save Status" })).toBeDisabled();
    await userEvent.selectOptions(screen.getByLabelText("Lost reason"), "budget");
    await userEvent.click(screen.getByRole("button", { name: "Save Status" }));
    await vi.waitFor(() => expect(calls.some((c) => c.url.startsWith("/api/leads/7/status"))).toBe(true));
    expect(JSON.parse(calls.find((c) => c.url.startsWith("/api/leads/7/status"))!.body!)).toEqual({ status: "lost", lostReason: "budget", dealValue: "", dealCurrency: "AED" });
    await userEvent.type(screen.getByLabelText("Add note"), "Called");
    await userEvent.click(screen.getByRole("button", { name: "Add" }));
    await vi.waitFor(() => expect(calls.some((c) => c.url.startsWith("/api/leads/7/activities"))).toBe(true));
  });

  it("CHG-000060: Update Status never offers Won or Quotation Released; Lost checks its optional estimated value", async () => {
    expect(allowedTransitions("quotation")).toEqual(["follow_up_scheduled", "lost"]);
    expect(allowedTransitions("quotation_released")).toEqual(["quotation", "lost"]);
    const calls: { url: string; body?: string; method?: string }[] = [];
    const current = { ...lead, status: "quotation_released", allowedTransitions: allowedTransitions("quotation_released"), dealValueMinor: null, dealCurrency: null };
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      calls.push({ url, body: init?.body as string | undefined, method: init?.method });
      if (url === "/api/auth/me") return jsonResponse(200, { user: sessionUserFixture({ role: "admin", activeEntityId: 1 }) });
      if (url.startsWith("/api/leads/7")) return jsonResponse(200, { lead: current });
      return jsonResponse(200, { values: [], owners: [] });
    }));
    view(<LeadDetailPage />, "/leads/:id", "/leads/7");
    await userEvent.click(await screen.findByRole("button", { name: "Update Status" }));
    const select = await screen.findByLabelText("New status");
    expect(within(select).queryByRole("option", { name: "Won" })).toBeNull();
    expect(within(select).getAllByRole("option").map((o) => o.textContent)).toEqual(["Change status to…", "Quotation", "Lost"]);
    await userEvent.selectOptions(select, "lost");
    expect(screen.getByLabelText("Lost reason")).toBeInTheDocument();
    expect(screen.queryByLabelText("Deal Value")).toBeNull();
    const update = screen.getByRole("button", { name: "Save Status" });
    expect(screen.getByLabelText("Currency")).toHaveValue("AED");
    await userEvent.type(screen.getByLabelText("Estimated Deal Value (optional)"), "12.345");
    expect(screen.getByText(/up to 2 decimals/)).toBeInTheDocument();
    expect(update).toBeDisabled();
  });

  it("SPEC-0004-ADD-006: a won lead shows its deal value and can correct it", async () => {
    const calls: { url: string; body?: string; method?: string }[] = [];
    const current: Record<string, unknown> = { ...lead, status: "won", allowedTransitions: [], dealValueMinor: 12_500_050, dealCurrency: "USD" };
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      calls.push({ url, body: init?.body as string | undefined, method: init?.method });
      if (url === "/api/auth/me") return jsonResponse(200, { user: sessionUserFixture({ role: "admin", activeEntityId: 1 }) });
      if (url.startsWith("/api/leads/7/deal-value")) return jsonResponse(200, { lead: current });
      if (url.startsWith("/api/leads/7")) return jsonResponse(200, { lead: current });
      return jsonResponse(200, { values: [], owners: [] });
    }));
    view(<LeadDetailPage />, "/leads/:id", "/leads/7");
    expect(await screen.findByTestId("deal-value")).toHaveTextContent(/Deal Value:\s*USD 125,000\.50/);
    await userEvent.click(within(screen.getByTestId("deal-value")).getByRole("button", { name: /edit/i }));
    const form = screen.getByRole("form", { name: "Edit deal value" });
    expect(within(form).getByLabelText("Deal Value")).toHaveValue("125000.50");
    await userEvent.clear(within(form).getByLabelText("Deal Value"));
    expect(within(form).getByRole("button", { name: "Save Value" })).toBeDisabled();
    await userEvent.type(within(form).getByLabelText("Deal Value"), "130000");
    await userEvent.click(within(form).getByRole("button", { name: "Save Value" }));
    await vi.waitFor(() => expect(calls.some((c) => c.url.startsWith("/api/leads/7/deal-value"))).toBe(true));
    expect(JSON.parse(calls.find((c) => c.url.startsWith("/api/leads/7/deal-value"))!.body!)).toEqual({ dealValue: "130000", dealCurrency: "USD" });
  });

  it("SPEC-0004-ADD-015: a closed lead hides its edits from Sales; a Super Admin reopens it with a reason", async () => {
    const calls: { url: string; body?: string; method?: string }[] = [];
    let role: "sales" | "super_admin" = "sales";
    const current: Record<string, unknown> = { ...lead, status: "won", allowedTransitions: [], dealValueMinor: 12_500_050, dealCurrency: "USD" };
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      calls.push({ url, body: init?.body as string | undefined, method: init?.method });
      if (url === "/api/auth/me") return jsonResponse(200, { user: sessionUserFixture({ role: role as never, activeEntityId: 1 }) });
      if (url.startsWith("/api/leads/7/reopen")) return jsonResponse(200, { lead: { ...current, status: "quotation_released" } });
      if (url.startsWith("/api/leads/7")) return jsonResponse(200, { lead: current });
      return jsonResponse(200, { values: [], owners: [] });
    }));
    const first = view(<LeadDetailPage />, "/leads/:id", "/leads/7");
    expect(await screen.findByText(/This lead is won and closed/)).toBeInTheDocument();
    expect(within(screen.getByTestId("deal-value")).queryByRole("button", { name: /edit/i })).toBeNull();
    expect(screen.queryByRole("button", { name: "Edit contact" })).toBeNull();
    expect(screen.queryByLabelText("Follow-up date and time")).toBeNull();
    first.unmount();
    role = "super_admin";
    view(<LeadDetailPage />, "/leads/:id", "/leads/7");
    await screen.findByText(/This lead is won and closed/);
    await userEvent.click(screen.getByText("More"));
    await userEvent.click(await screen.findByText("Reopen Lead…"));
    const dialog = await screen.findByRole("dialog");
    const go = within(dialog).getByRole("button", { name: /Reopen Lead/ });
    expect(go).toBeDisabled();
    await userEvent.type(within(dialog).getByLabelText("Reason"), "Order cancelled");
    await userEvent.click(go);
    await vi.waitFor(() => expect(calls.some((c) => c.url.startsWith("/api/leads/7/reopen"))).toBe(true));
    expect(JSON.parse(calls.find((c) => c.url.startsWith("/api/leads/7/reopen"))!.body!)).toEqual({ reason: "Order cancelled" });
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

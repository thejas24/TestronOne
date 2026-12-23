import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { jsonResponse, renderWithProviders } from "@/test/render-with-providers";
import { sessionUserFixture } from "@/test/fixtures";
import { LeadDetailPage } from "./lead-detail-page";
import { LeadRequirementsPage } from "./lead-requirements-page";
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
    expect(screen.getByRole("button", { name: "Create Customer Link" })).toBeDisabled();
    await user.click(screen.getByRole("checkbox", { name: /Machinery/ }));
    await user.click(screen.getByRole("checkbox", { name: /Spares/ }));
    expect(screen.getByRole("button", { name: "Create Customer Link" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Save Forms" }));
    await waitFor(() => expect(calls.some((c) => c.url.startsWith("/api/leads/7/requirement-types") && c.body === JSON.stringify({ types: ["machinery", "spares"] }))).toBe(true));
    await user.click(await screen.findByRole("button", { name: "Create Customer Link" }));
    const box = await screen.findByLabelText("Customer link");
    expect((box as HTMLInputElement).value).toContain("/form/tok_abcdefghijklmnopqrstuvwxyz0123456789ABC");
    // Copy-ready email carries the link and the ticked forms.
    const email = (await screen.findByLabelText("Ready-to-Send Email")) as HTMLTextAreaElement;
    expect(email.value).toContain("/form/tok_abcdefghijklmnopqrstuvwxyz0123456789ABC");
    expect(email.value).toContain("- Machinery");
    expect(email.value).toContain("- Spares");
    expect(screen.getByRole("button", { name: "Copy Email" })).toBeInTheDocument();
  }, 30_000);

  it("PDF route: download link, email text, upload preview, then apply with replace", async () => {
    const calls: { url: string; method?: string; body?: unknown }[] = [];
    const preview = {
      fileName: "filled.pdf",
      rows: [
        { type: "machinery", section: "02 Project & application", label: "Target output (kg/hr)", current: "900", incoming: "1200", state: "different" },
        { type: "machinery", section: "02 Project & application", label: "Project location", current: "", incoming: "Abu Dhabi", state: "new" },
      ],
      counts: { new: 1, same: 0, different: 1 },
      unknownFields: ["machinery.s02.old-question"],
      skipped: [],
      ignoredTypes: ["service"],
      warnings: [],
    };
    const lead = { ...baseLead, requirementTypes: ["machinery"], requirement: none };
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      calls.push({ url, method: init?.method, body: init?.body });
      if (url === "/api/auth/me") return jsonResponse(200, { user: sessionUserFixture({ role: "admin", activeEntityId: 1 }) });
      if (url.startsWith("/api/leads/owners")) return jsonResponse(200, { owners: [] });
      if (url.startsWith("/api/leads/7/requirement-pdf/preview")) return jsonResponse(200, { preview });
      if (url.startsWith("/api/leads/7/requirement-pdf/apply")) return jsonResponse(200, { lead, applied: { filled: 1, replaced: 1 } });
      if (url.startsWith("/api/leads/7")) return jsonResponse(200, { lead });
      return jsonResponse(200, {});
    }));
    render(renderWithProviders(<Routes><Route path="/leads/:id" element={<LeadDetailPage />} /></Routes>, { initialEntries: ["/leads/7"] }).tree);
    const user = userEvent.setup();
    const link = await screen.findByRole("link", { name: /Download PDF form/ });
    expect(link.getAttribute("href")).toBe("/api/leads/7/requirement-pdf?entityId=1");

    await user.click(screen.getByRole("button", { name: /PDF email text/ }));
    const email = (await screen.findByLabelText("PDF email")) as HTMLTextAreaElement;
    expect(email.value).toContain("attached requirements form");
    expect(email.value).toContain("- Machinery");
    await user.click(screen.getByRole("button", { name: "Done" }));

    await user.click(screen.getByRole("button", { name: /Upload Filled PDF/ }));
    const file = new File(["%PDF-1.7"], "filled.pdf", { type: "application/pdf" });
    await user.upload(await screen.findByLabelText("Filled PDF"), file);
    await screen.findByText("Abu Dhabi");
    const previewCall = calls.find((c) => c.url.startsWith("/api/leads/7/requirement-pdf/preview"))!;
    expect(previewCall.method).toBe("POST");
    expect((previewCall.body as FormData).get("file")).toBeInstanceOf(File);
    expect(screen.getByText("Kept (already answered)")).toBeInTheDocument();
    expect(screen.getByText(/Service \/ Maintenance are in the PDF but that form is not ticked/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Apply 1 answer" })).toBeEnabled();

    await user.click(screen.getByRole("checkbox", { name: /Replace answers already given \(1\)/ }));
    expect(screen.getByText("Will replace")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Apply 2 answers" }));
    await waitFor(() => expect(calls.some((c) => c.url.startsWith("/api/leads/7/requirement-pdf/apply"))).toBe(true));
    const body = calls.find((c) => c.url.startsWith("/api/leads/7/requirement-pdf/apply"))!.body as FormData;
    expect(body.get("replace")).toBe("true");
    expect(body.get("markSubmitted")).toBe("false");
    await waitFor(() => expect(screen.queryByLabelText("Filled PDF")).not.toBeInTheDocument());
  }, 30_000);

  it("PDF route: a file already in Documents is flagged in the preview; applying again is allowed", async () => {
    const preview = {
      fileName: "filled.pdf",
      rows: [{ type: "machinery", section: "02 Project & application", label: "Project location", current: "Abu Dhabi", incoming: "Abu Dhabi", state: "same" }],
      counts: { new: 0, same: 1, different: 0 },
      unknownFields: [],
      skipped: [],
      ignoredTypes: [],
      warnings: [],
      alreadyUploaded: { fileName: "filled.pdf", uploadedAt: "2026-12-20T08:00:00.000Z" },
    };
    const lead = { ...baseLead, requirementTypes: ["machinery"], requirement: none };
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async (url: string) => {
      if (url === "/api/auth/me") return jsonResponse(200, { user: sessionUserFixture({ role: "admin", activeEntityId: 1 }) });
      if (url.startsWith("/api/leads/owners")) return jsonResponse(200, { owners: [] });
      if (url.startsWith("/api/leads/7/requirement-pdf/preview")) return jsonResponse(200, { preview });
      if (url.startsWith("/api/leads/7")) return jsonResponse(200, { lead });
      return jsonResponse(200, {});
    }));
    render(renderWithProviders(<Routes><Route path="/leads/:id" element={<LeadDetailPage />} /></Routes>, { initialEntries: ["/leads/7"] }).tree);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: /Upload Filled PDF/ }));
    await user.upload(await screen.findByLabelText("Filled PDF"), new File(["%PDF-1.7"], "filled.pdf", { type: "application/pdf" }));
    expect(await screen.findByText(/This exact file is already in Documents/)).toBeInTheDocument();
    expect(screen.getByText(/no second copy is saved/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Apply 0 answers" })).toBeEnabled();
  }, 30_000);
});

describe("lead requirements page (CHG-000043, SPEC-0004-ADD-004)", () => {
  const answersLead = (status = "in_progress") => ({
    ...baseLead,
    requirementTypes: ["machinery", "spares"],
    requirement: { ...none, status, expiresAt: "2027-01-20T00:00:00Z", firstOpenedAt: "2026-12-20T08:00:00Z", answers: { machinery: { "company-name": "Alfa Plast LLC", "target-output-kg-hr": "500" } } },
  });
  function stubPage(lead: unknown, calls: { url: string; method?: string; body?: string }[]) {
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      calls.push({ url, method: init?.method, body: init?.body as string | undefined });
      if (url === "/api/auth/me") return jsonResponse(200, { user: sessionUserFixture({ role: "admin", activeEntityId: 1 }) });
      if (url.startsWith("/api/leads/owners")) return jsonResponse(200, { owners: [] });
      if (url.startsWith("/api/leads/7")) return jsonResponse(200, { lead });
      return jsonResponse(200, {});
    }));
  }
  const page = (initial: string) => render(renderWithProviders(
    <Routes>
      <Route path="/leads/:id/requirements" element={<LeadRequirementsPage />} />
      <Route path="/leads/:id" element={<div>lead-page</div>} />
    </Routes>, { initialEntries: [initial] }).tree);

  it("the lead card links each form to the answers page", async () => {
    stubPage(answersLead(), []);
    render(renderWithProviders(<Routes><Route path="/leads/:id" element={<LeadDetailPage />} /></Routes>, { initialEntries: ["/leads/7"] }).tree);
    expect(await screen.findByRole("link", { name: "Open Machinery answers" })).toHaveAttribute("href", "/leads/7/requirements?form=machinery");
    expect(screen.getByRole("link", { name: /Review All Answers/ })).toHaveAttribute("href", "/leads/7/requirements");
  }, 30_000);

  it("summary lists only answered questions, counts the rest, and the back link returns to the lead", async () => {
    stubPage(answersLead(), []);
    page("/leads/7/requirements");
    expect(await screen.findByRole("link", { name: /TE-1 \/ Jo/ })).toHaveAttribute("href", "/leads/7");
    const summary = await screen.findByTestId("answer-summary");
    expect(within(summary).getByText("500")).toBeInTheDocument();
    expect(within(summary).getByText("Alfa Plast LLC")).toBeInTheDocument();
    expect(within(summary).queryByRole("textbox")).not.toBeInTheDocument();
    expect(within(summary).getAllByText(/not answered/).length).toBeGreaterThan(0);
    await userEvent.setup().click(screen.getByRole("tab", { name: /Spares/ }));
    expect(await screen.findByText("No answers yet")).toBeInTheDocument();
  }, 30_000);

  it("Edit Answers saves only the questions staff changed, so the customer's other answers are kept", async () => {
    const calls: { url: string; method?: string; body?: string }[] = [];
    stubPage(answersLead(), calls);
    page("/leads/7/requirements?form=machinery&mode=edit");
    const user = userEvent.setup();
    const save = await screen.findByRole("button", { name: "Save Answers" });
    expect(save).toBeDisabled();
    await user.type(screen.getAllByLabelText("Project location")[0]!, "Sharjah");
    expect(screen.getByText("Unsaved changes")).toBeInTheDocument();
    await user.click(save);
    await waitFor(() => expect(calls.some((c) => c.url.startsWith("/api/leads/7/requirement-request/answers"))).toBe(true));
    const body = JSON.parse(calls.find((c) => c.url.startsWith("/api/leads/7/requirement-request/answers"))!.body!);
    expect(body).toEqual({ answers: { machinery: { "project-location": "Sharjah" } }, markSubmitted: false });
  }, 30_000);

  it("Save and Mark Submitted sends markSubmitted, and is off for a revoked link", async () => {
    const calls: { url: string; method?: string; body?: string }[] = [];
    stubPage(answersLead(), calls);
    const first = page("/leads/7/requirements?mode=edit");
    await userEvent.setup().click(await screen.findByRole("button", { name: "Save and Mark Submitted" }));
    await waitFor(() => expect(calls.some((c) => c.url.startsWith("/api/leads/7/requirement-request/answers"))).toBe(true));
    expect(JSON.parse(calls.find((c) => c.url.startsWith("/api/leads/7/requirement-request/answers"))!.body!).markSubmitted).toBe(true);
    first.unmount();
    stubPage(answersLead("revoked"), []);
    page("/leads/7/requirements?mode=edit");
    expect(await screen.findByRole("button", { name: "Save and Mark Submitted" })).toBeDisabled();
  }, 30_000);
});

describe("public customer form", () => {
  function stubPublic(status = 200, extra: Record<string, unknown> = {}) {
    const calls: { url: string; method?: string; body?: string; credentials?: RequestCredentials }[] = [];
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      calls.push({ url, method: init?.method, body: init?.body as string | undefined, credentials: init?.credentials });
      if (status !== 200) return jsonResponse(404, { error: "This link is no longer available. Please contact Testron for a new one." });
      if (url.endsWith("/submit")) return jsonResponse(200, { ok: true });
      if (init?.method === "PUT") return jsonResponse(200, { ok: true, savedAt: "now" });
      return jsonResponse(200, { form: { status: "sent", readOnly: false, types: ["machinery", "service"], answers: { machinery: { "company-name": "Alfa Plast LLC" }, service: {} }, expiresAt: "2027-01-20T00:00:00Z", submittedAt: null, ...extra } });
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
    expect(screen.getByLabelText("Go to Section")).toBeInTheDocument();
    // Expand all / Collapse all act on every section of the open form.
    const details = () => [...document.querySelectorAll("details")];
    await userEvent.setup().click(screen.getByRole("button", { name: "Collapse All" }));
    expect(details().every((d) => !d.open)).toBe(true);
    await userEvent.setup().click(screen.getByRole("button", { name: "Expand All" }));
    expect(details().every((d) => d.open)).toBe(true);
    await userEvent.setup().click(screen.getByRole("tab", { name: /^Service/ }));
    expect(await screen.findByRole("heading", { name: "Service, Maintenance & Refurbishment Requirements" })).toBeInTheDocument();
    expect(screen.queryByText(/TE-QF-/)).not.toBeInTheDocument();
  }, 30_000);

  it("saves a draft and submits after confirmation, then locks the form", async () => {
    const calls = stubPublic();
    open();
    const user = userEvent.setup();
    await screen.findByRole("tab", { name: /^Machinery/ });
    // CHG-000055: a welcome card with the link expiry, and progress in numbers.
    expect(screen.getByText("Open until 20 Jan 2027")).toBeInTheDocument();
    expect(screen.getByText(/^1 of \d+ answered · \d+%$/)).toBeInTheDocument();
    await user.type(screen.getAllByLabelText("Project location")[0]!, "Dubai");
    await user.click(screen.getByRole("button", { name: "Save Now" }));
    await waitFor(() => expect(calls.some((c) => c.method === "PUT" && c.body?.includes("Dubai"))).toBe(true));
    expect(await screen.findByText(/^Saved at /)).toBeInTheDocument();
    // A dialog, not the browser pop-up: Keep Editing sends nothing.
    await user.click(screen.getByRole("button", { name: "Submit Requirements" }));
    const dialog = await screen.findByRole("dialog", { name: "Submit your requirements?" });
    expect(within(dialog).getByText(/Machinery/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Keep Editing" }));
    expect(calls.some((c) => c.url.endsWith("/submit"))).toBe(false);
    await user.click(screen.getByRole("button", { name: "Submit Requirements" }));
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Submit" }));
    expect(await screen.findByText(/Your requirements have been submitted/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Submit Requirements" })).not.toBeInTheDocument();
  }, 30_000);

  it("SPEC-0004-ADD-004: sends only the questions the customer changed, plus pre-filled tabs in full the first time", async () => {
    const calls = stubPublic(200, {
      answers: { machinery: { "company-name": "Alfa Plast LLC" }, service: { "company-name": "Alfa Plast LLC" } },
      prefilled: ["service"],
    });
    open();
    const user = userEvent.setup();
    await screen.findByRole("tab", { name: /^Machinery/ });
    await user.type(screen.getAllByLabelText("Project location")[0]!, "Dubai");
    await user.click(screen.getByRole("button", { name: "Save Now" }));
    await waitFor(() => expect(calls.some((c) => c.method === "PUT")).toBe(true));
    const first = JSON.parse(calls.find((c) => c.method === "PUT")!.body!);
    expect(first).toEqual({ answers: { machinery: { "project-location": "Dubai" }, service: { "company-name": "Alfa Plast LLC" } } });
    await user.type(screen.getAllByLabelText("Project location")[0]!, " Marina");
    await user.click(screen.getByRole("button", { name: "Save Now" }));
    await waitFor(() => expect(calls.filter((c) => c.method === "PUT").length).toBe(2));
    const second = JSON.parse(calls.filter((c) => c.method === "PUT")[1]!.body!);
    expect(second).toEqual({ answers: { machinery: { "project-location": "Dubai Marina" } } });
  }, 30_000);

  it("shows one generic message for an unavailable link", async () => {
    stubPublic(404);
    open();
    expect(await screen.findByRole("alert")).toHaveTextContent("This link is no longer available.");
    expect(screen.getByRole("heading", { name: "This form cannot be opened" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Submit Requirements" })).not.toBeInTheDocument();
  });
});

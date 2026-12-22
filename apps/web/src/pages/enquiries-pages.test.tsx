import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { renderWithProviders, jsonResponse } from "@/test/render-with-providers";
import { sessionUserFixture } from "@/test/fixtures";
import { EnquiriesPage } from "./enquiries-page";
import { EnquiryDetailPage } from "./enquiry-detail-page";

afterEach(() => vi.unstubAllGlobals());

const row = { id: 4, sourceName: "Asha", sourceCompanyName: "Inbox Plast LLC", sourceEmail: "a@x.test", sourcePhone: "1", sourceCountry: "UAE", status: "new", submittedAt: "2026-12-01T00:00:00Z", handledAt: null, handledByName: null, closeReason: null, qualifiedLeadId: null, companyId: null };
function stub(calls: { url: string; body?: string }[] = []) {
  vi.stubGlobal("fetch", vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
    calls.push({ url, body: init?.body as string | undefined });
    if (url === "/api/auth/me") return jsonResponse(200, { user: sessionUserFixture({ role: "sales", activeEntityId: 1 }) });
    if (url.startsWith("/api/enquiries/4/reject")) return jsonResponse(200, { ok: true });
    if (url.startsWith("/api/enquiries/4")) return jsonResponse(200, { enquiry: { ...row, rawPayload: { company: "Inbox Plast LLC", message: "Need an extruder" } }, suggestions: [{ id: 9, reference: "TE-UAE-CMP-000009", legalName: "Inbox Plast L.L.C.", country: "UAE", archived: false, tier: "strong", reasons: ["same name"] }] });
    if (url.startsWith("/api/enquiries?")) return jsonResponse(200, { items: [row], total: 1, page: 1, pageSize: 25 });
    return jsonResponse(200, {});
  }));
}
const view = (el: React.ReactElement, path: string, initial: string) => render(renderWithProviders(<Routes><Route path={path} element={el} /><Route path="/enquiries" element={<div>inbox</div>} /></Routes>, { initialEntries: [initial] }).tree);

describe("Enquiry inbox", () => {
  it("lists New enquiries by default and links to the detail", async () => {
    const calls: { url: string }[] = [];
    stub(calls);
    view(<EnquiriesPage />, "/enquiries", "/enquiries");
    expect(await screen.findByRole("link", { name: "Asha" })).toHaveAttribute("href", "/enquiries/4");
    expect(calls.some((c) => c.url.includes("status=new"))).toBe(true);
  });

  it("detail shows what was submitted, suggests a company and qualifies through the lead form", async () => {
    stub();
    view(<EnquiryDetailPage />, "/enquiries/:id", "/enquiries/4");
    expect(await screen.findByText("Need an extruder")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Use this company" })).toHaveAttribute("href", "/leads/new?enquiryId=4&companyId=9");
    expect(screen.getByRole("link", { name: "Qualify into a lead" })).toHaveAttribute("href", "/leads/new?enquiryId=4");
  });

  it("rejecting needs a note for Other and sends the reason", async () => {
    const calls: { url: string; body?: string }[] = [];
    stub(calls);
    view(<EnquiryDetailPage />, "/enquiries/:id", "/enquiries/4");
    await userEvent.click(await screen.findByRole("button", { name: "Reject" }));
    await userEvent.selectOptions(screen.getByLabelText("Reason"), "other");
    expect(screen.getByRole("button", { name: "Reject enquiry" })).toBeDisabled();
    await userEvent.type(screen.getByLabelText(/Note/), "Wrong region");
    await userEvent.click(screen.getByRole("button", { name: "Reject enquiry" }));
    await vi.waitFor(() => expect(calls.some((c) => c.url.startsWith("/api/enquiries/4/reject"))).toBe(true));
    expect(JSON.parse(calls.find((c) => c.url.startsWith("/api/enquiries/4/reject"))!.body!)).toEqual({ reason: "other", note: "Wrong region" });
    expect(await screen.findByText("inbox")).toBeInTheDocument();
  });
});

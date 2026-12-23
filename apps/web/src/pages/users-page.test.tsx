import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { renderWithProviders, jsonResponse } from "@/test/render-with-providers";
import { sessionUserFixture } from "@/test/fixtures";
import { UsersPage } from "./users-page";

afterEach(() => vi.unstubAllGlobals());

const users = [
  { id: 1, name: "Sam Super", email: "sam@x.test", role: "super_admin", jobTitle: "", mustChangePassword: false, active: true },
  { id: 2, name: "Ada Admin", email: "ada@x.test", role: "admin", jobTitle: "", mustChangePassword: false, active: true },
  { id: 4, name: "Other Admin", email: "other@x.test", role: "admin", jobTitle: "", mustChangePassword: false, active: true },
  { id: 3, name: "Sally Sales", email: "sally@x.test", role: "sales", jobTitle: "", mustChangePassword: false, active: true },
  { id: 5, name: "Ina Inactive", email: "ina@x.test", role: "sales", jobTitle: "", mustChangePassword: false, active: false },
];
const entities = [{ id: 1, code: "uae", name: "Testron UAE" }, { id: 2, code: "india", name: "Testron India" }];
const permRow = (id: number, role: string, modules: string[]) => ({ id, name: "", email: "", role, active: true, entityIds: [1], entities: [entities[0]], modules });

function stub(role: "super_admin" | "admin", calls: { url: string; method?: string; body?: string }[] = []) {
  const me = sessionUserFixture({ id: role === "super_admin" ? 1 : 2, role, activeEntityId: 1, modules: ["dashboard", "leads", "users", "reports"] });
  vi.stubGlobal("fetch", vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
    calls.push({ url, method: init?.method, body: init?.body as string | undefined });
    if (url === "/api/auth/me") return jsonResponse(200, { user: me });
    if (url === "/api/users" && init?.method === "POST") return jsonResponse(201, { user: { ...users[2], id: 9, name: "New Person", email: "new@x.test" }, temporaryPassword: "Abcd-Temp-2345" });
    if (url === "/api/users") return jsonResponse(200, { users: role === "admin" ? users.filter((u) => u.role !== "super_admin") : users });
    if (url.startsWith("/api/permissions/users/3")) return jsonResponse(200, { user: permRow(3, "sales", ["dashboard", "leads", "reports"]) });
    if (url.startsWith("/api/permissions/users")) return jsonResponse(200, { users: [permRow(3, "sales", ["dashboard", "leads"])], entities });
    if (url.startsWith("/api/permissions/audit")) return jsonResponse(200, { entries: [] });
    return jsonResponse(200, {});
  }));
}
const view = () => render(renderWithProviders(<Routes><Route path="/users" element={<UsersPage />} /></Routes>, { initialEntries: ["/users"] }).tree);

describe("Users page", () => {
  it("lists users and filters by role", async () => {
    stub("super_admin");
    view();
    expect(await screen.findByRole("button", { name: "Sally Sales" })).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("Filter by role"), "admin");
    expect(screen.queryByRole("button", { name: "Sally Sales" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ada Admin" })).toBeInTheDocument();
  });

  it("creates a user without a password field and shows the generated password once", async () => {
    const calls: { url: string; method?: string; body?: string }[] = [];
    stub("admin", calls);
    view();
    await userEvent.click(await screen.findByRole("button", { name: /New User/ }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).queryByLabelText(/password/i)).not.toBeInTheDocument();
    // Admin may only pick Sales or Billing (G1).
    expect(within(dialog).getAllByRole("option").map((o) => o.textContent)).toEqual(["Sales", "Billing"]);
    await userEvent.type(within(dialog).getByLabelText("Name"), "New Person");
    await userEvent.type(within(dialog).getByLabelText("Email"), "new@x.test");
    await userEvent.click(within(dialog).getByRole("button", { name: "Create User" }));
    expect(await screen.findByTestId("temporary-password")).toHaveTextContent("Abcd-Temp-2345");
    const sent = calls.find((c) => c.url === "/api/users" && c.method === "POST")!;
    expect(JSON.parse(sent.body!)).toEqual({ name: "New Person", email: "new@x.test", role: "sales" });
    await userEvent.click(screen.getByRole("button", { name: "I Have Saved It" }));
    expect(screen.queryByTestId("temporary-password")).not.toBeInTheDocument();
  });

  it("Admin sees no entity controls, no history tab, and cannot manage an Admin row", async () => {
    stub("admin");
    view();
    await userEvent.click(await screen.findByRole("button", { name: "Sally Sales" }));
    expect(await screen.findByText("Access")).toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: /Testron UAE/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Permission History" })).not.toBeInTheDocument();
    // View first: granted modules as a summary, no checkboxes until Edit Access.
    expect(within(screen.getByRole("list", { name: "Granted modules" })).getByText("Leads")).toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Edit Access" }));
    // grantable modules: users, masters and quotation_sheets are never tickable for an Admin
    expect(screen.getByRole("checkbox", { name: "Users" })).toBeDisabled();
    expect(screen.getByRole("checkbox", { name: "Reports" })).toBeEnabled();
    await userEvent.click(screen.getByRole("button", { name: "Other Admin" }));
    expect(await screen.findByText(/Only a Super Admin can manage Admin/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /More/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit details" })).not.toBeInTheDocument();
  });

  it("Super Admin changes entities and must give a reason before saving access", async () => {
    const calls: { url: string; method?: string; body?: string }[] = [];
    stub("super_admin", calls);
    view();
    await userEvent.click(await screen.findByRole("button", { name: "Sally Sales" }));
    await userEvent.click(await screen.findByRole("button", { name: "Edit Access" }));
    await userEvent.click(await screen.findByRole("checkbox", { name: /Testron India/ }));
    const save = screen.getByRole("button", { name: "Save Access" });
    expect(save).toBeDisabled();
    await userEvent.type(screen.getByLabelText(/Reason/), "Covers India accounts");
    await userEvent.click(save);
    await vi.waitFor(() => expect(calls.some((c) => c.method === "PUT")).toBe(true));
    expect(JSON.parse(calls.find((c) => c.method === "PUT")!.body!)).toEqual({ entityIds: [1, 2], modules: ["dashboard", "leads"], reason: "Covers India accounts" });
    expect(screen.getByRole("tab", { name: "Permission History" })).toBeInTheDocument();
  });

  // SPEC-0002-ADD-004
  it("only a Super Admin gets Delete user, only on a deactivated user, and it confirms before deleting", async () => {
    stub("admin");
    const first = view();
    await userEvent.click(await screen.findByRole("button", { name: "Ina Inactive" }));
    await userEvent.click(await screen.findByRole("button", { name: /More/ }));
    expect(await screen.findByRole("menuitem", { name: "Activate" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Delete User" })).not.toBeInTheDocument();
    first.unmount();
    vi.unstubAllGlobals();

    const calls: { url: string; method?: string; body?: string }[] = [];
    stub("super_admin", calls);
    view();
    await userEvent.click(await screen.findByRole("button", { name: "Sally Sales" }));
    await userEvent.click(await screen.findByRole("button", { name: /More/ }));
    expect(await screen.findByRole("menuitem", { name: "Deactivate" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Delete User" })).not.toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByRole("button", { name: "Ina Inactive" }));
    await userEvent.click(await screen.findByRole("button", { name: /More/ }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Delete User" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/every enquiry assigned to them, moves to you/)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete User" }));
    await vi.waitFor(() => expect(calls.some((c) => c.method === "DELETE" && c.url === "/api/users/5")).toBe(true));
  });

  it("SPEC-0002-ADD-006: the table shows roles, entity chips and module counts, highlights the chosen user, and history lists changes", async () => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async (url: string) => {
      if (url === "/api/auth/me") return jsonResponse(200, { user: sessionUserFixture({ id: 1, role: "super_admin", activeEntityId: 1, modules: ["users"] }) });
      if (url === "/api/users") return jsonResponse(200, { users });
      if (url.startsWith("/api/permissions/users")) return jsonResponse(200, { users: [permRow(3, "sales", ["dashboard", "leads"])], entities });
      if (url.startsWith("/api/permissions/audit")) return jsonResponse(200, { entries: [
        { id: 1, occurredAt: "2026-12-20T10:00:00Z", actorUserId: 1, targetUserId: 3, entityId: null, scope: "module", action: "grant", subject: "reports", previousValue: { granted: false }, newValue: { granted: true }, reason: "Monthly reports" },
        { id: 2, occurredAt: "2026-12-20T09:00:00Z", actorUserId: 1, targetUserId: 3, entityId: 1, scope: "entity", action: "revoke", subject: "uae", previousValue: { granted: true }, newValue: { granted: false }, reason: null },
        { id: 3, occurredAt: "2026-12-19T09:00:00Z", actorUserId: 1, targetUserId: 99, entityId: null, scope: "user", action: "revoke", subject: "account deleted", previousValue: { email: "gone@x.test", role: "admin" }, newValue: { deleted: true }, reason: null },
      ] });
      return jsonResponse(200, {});
    }));
    view();
    await screen.findByRole("button", { name: "Sally Sales" });
    const table = screen.getByRole("table", { name: "Users" });
    const sally = within(table).getByRole("button", { name: "Sally Sales" }).closest("tr")!;
    expect(within(sally).getByText("Sales")).toBeInTheDocument();
    expect(within(sally).getByText("UAE")).toBeInTheDocument();
    expect(within(sally).getByText("2 of 8")).toBeInTheDocument();
    expect(within(within(table).getByRole("button", { name: "Sam Super" }).closest("tr")!).getAllByText("All").length).toBeGreaterThan(0);
    expect(screen.getByRole("heading", { name: "Users · 5" })).toBeInTheDocument();
    await userEvent.click(within(sally).getByRole("button", { name: "Sally Sales" }));
    expect(sally).toHaveAttribute("data-state", "selected");
    expect(await screen.findByRole("heading", { level: 2, name: "Sally Sales" })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Search users"), "zzz");
    expect(await screen.findByText("No users found")).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole("button", { name: "Clear Filters" })[0]!);
    expect(await within(screen.getByRole("table", { name: "Users" })).findByRole("button", { name: "Ada Admin" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "Permission History" }));
    const history = await screen.findByRole("table", { name: "Permission history" });
    expect(await within(history).findByText("Monthly reports")).toBeInTheDocument();
    expect(within(history).getByText("Granted Reports module")).toBeInTheDocument();
    expect(within(history).getByText("Removed UAE entity")).toBeInTheDocument();
    expect(within(history).getByText("Deleted account (Admin)")).toBeInTheDocument();
    expect(within(history).getByText("gone@x.test")).toBeInTheDocument();
    expect(within(history).queryByText(/granted":/)).not.toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("Filter history by user"), "99");
    expect(within(history).queryByText("Granted Reports module")).not.toBeInTheDocument();
    expect(within(history).getByText("Deleted account (Admin)")).toBeInTheDocument();
  });

  it("SPEC-0002-ADD-006: details are read first; Edit opens the form and Cancel closes it without saving", async () => {
    const calls: { url: string; method?: string; body?: string }[] = [];
    stub("super_admin", calls);
    view();
    await userEvent.click(await screen.findByRole("button", { name: "Sally Sales" }));
    expect(screen.queryByLabelText("Email")).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole("button", { name: "Edit details" }));
    await userEvent.clear(screen.getByLabelText("Name"));
    await userEvent.type(screen.getByLabelText("Name"), "Changed");
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByLabelText("Name")).not.toBeInTheDocument();
    expect(calls.some((c) => c.method === "PATCH")).toBe(false);
    await userEvent.click(screen.getByRole("button", { name: "Edit details" }));
    expect(screen.getByLabelText("Name")).toHaveValue("Sally Sales");
  });
});

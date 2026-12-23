import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { renderWithProviders, jsonResponse } from "@/test/render-with-providers";
import { sessionUserFixture } from "@/test/fixtures";
import { Shell } from "./shell";
import { ProtectedRoute } from "./protected-route";

const SIDEBAR_STORAGE_KEY = "testron-one:sidebar-collapsed";

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

function renderShell(user: ReturnType<typeof sessionUserFixture>) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      if (url === "/api/auth/me") return jsonResponse(200, { user });
      if (url === "/api/auth/logout" && init?.method === "POST") return jsonResponse(200, { ok: true });
      return jsonResponse(404, { error: "not found" });
    }),
  );
  const { tree } = renderWithProviders(
    <Routes>
      <Route path="/login" element={<div>login-page</div>} />
      <Route
        element={
          <ProtectedRoute>
            <Shell />
          </ProtectedRoute>
        }
      >
        <Route path="/" element={<div>dashboard-content</div>} />
        <Route path="/change-password" element={<div>change-password-page</div>} />
        <Route path="/profile" element={<div>profile-page</div>} />
        <Route path="/leads" element={<div>leads-coming-soon</div>} />
      </Route>
    </Routes>,
  );
  return render(tree);
}

describe("Shell navigation", () => {
  // SPEC-0009-ADD-001 R1: below 1024 px the same items open from a menu button.
  it("menu button opens a panel with the same permission-filtered items and closes on navigation", async () => {
    renderShell(sessionUserFixture({ role: "sales", modules: ["dashboard", "leads"] }));
    await screen.findByText("dashboard-content");
    const sidebar = screen.getByRole("navigation", { name: "Primary" });
    const sidebarItems = within(sidebar).getAllByRole("link").map((a) => a.getAttribute("aria-label"));
    await userEvent.click(screen.getByRole("button", { name: "Open menu" }));
    const panel = await screen.findByRole("navigation", { name: "Menu" });
    expect(within(panel).getAllByRole("link").map((a) => a.getAttribute("aria-label"))).toEqual(sidebarItems);
    expect(within(panel).queryByRole("link", { name: "Masters" })).not.toBeInTheDocument();
    await userEvent.click(within(panel).getByRole("link", { name: "Leads" }));
    expect(await screen.findByText("leads-coming-soon")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("navigation", { name: "Menu" })).not.toBeInTheDocument());
  });

  it("menu closes with Escape and returns focus to the menu button", async () => {
    renderShell(sessionUserFixture({ role: "admin", modules: ["dashboard"] }));
    await screen.findByText("dashboard-content");
    const button = screen.getByRole("button", { name: "Open menu" });
    await userEvent.click(button);
    await screen.findByRole("navigation", { name: "Menu" });
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("navigation", { name: "Menu" })).not.toBeInTheDocument());
    expect(button).toHaveFocus();
  });

  it("shows only the nav items the user's modules grant", async () => {
    renderShell(sessionUserFixture({ role: "admin", modules: ["dashboard"] }));
    await screen.findByText("dashboard-content");
    expect(screen.getByRole("link", { name: /Dashboard/ })).toBeInTheDocument();
    expect(screen.queryByText("Leads")).not.toBeInTheDocument();
    expect(screen.queryByText("Users")).not.toBeInTheDocument();
  });

  // FE-DS.2C: nav-config.ts's NAV_GROUPS headings — a group heading must render only when at
  // least one of its items survived the same module-grant filter the test above covers.
  it("only shows a group heading when the user has at least one authorized item in it", async () => {
    renderShell(sessionUserFixture({ role: "sales", modules: ["dashboard", "leads"] }));
    await screen.findByText("dashboard-content");
    expect(screen.getByText("Overview")).toBeInTheDocument();
    expect(screen.getByText("Sales & CRM")).toBeInTheDocument();
    expect(screen.queryByText("Insights")).not.toBeInTheDocument();
    expect(screen.queryByText("Administration")).not.toBeInTheDocument();
  });

  // SPEC-0019-ADD-001: Masters is shown by role (admin tier), not by module grant.
  it("shows Masters to an Admin without the masters module and hides it from Sales even with it", async () => {
    const first = renderShell(sessionUserFixture({ role: "admin", modules: ["dashboard"] }));
    await screen.findByText("dashboard-content");
    expect(screen.getByRole("link", { name: /Masters/ })).toBeInTheDocument();
    expect(screen.getByText("Administration")).toBeInTheDocument();
    first.unmount();
    renderShell(sessionUserFixture({ role: "sales", modules: ["dashboard", "leads", "masters"] }));
    await screen.findByText("dashboard-content");
    expect(screen.queryByRole("link", { name: /Masters/ })).not.toBeInTheDocument();
  });

  it("super_admin sees every module, with not-yet-implemented ones labeled but still navigable", async () => {
    renderShell(sessionUserFixture({ role: "super_admin" }));
    await screen.findByText("dashboard-content");
    const leadsLink = screen.getByRole("link", { name: /Leads/ });
    expect(leadsLink).toBeInTheDocument();
    expect(leadsLink).not.toHaveAttribute("aria-disabled");
    expect(screen.getAllByText("Soon").length).toBeGreaterThan(0);
  });

  it("navigates an authorized-but-unimplemented module to its Coming Soon page", async () => {
    renderShell(sessionUserFixture({ role: "super_admin" }));
    await screen.findByText("dashboard-content");
    await userEvent.click(screen.getByRole("link", { name: /Leads/ }));
    await screen.findByText("leads-coming-soon");
  });

  it("logs out via the confirmation dialog and returns to the login page", async () => {
    renderShell(sessionUserFixture());
    await screen.findByText("dashboard-content");
    await userEvent.click(screen.getByText("Admin"));
    await userEvent.click(screen.getByRole("menuitem", { name: "Log Out" }));
    await userEvent.click(screen.getByRole("button", { name: "Log Out" }));
    await waitFor(() => expect(screen.getByText("login-page")).toBeInTheDocument());
  });

  // FE-DS.2B closure: the logout confirmation dialog now has a Radix Dialog.Description
  // ("You will need to sign in again to continue."), wired to Content via aria-describedby so
  // assistive tech announces it, instead of Radix's default "Missing Description" dev warning.
  it("associates the logout dialog's supporting text as its accessible description", async () => {
    renderShell(sessionUserFixture());
    await screen.findByText("dashboard-content");
    await userEvent.click(screen.getByText("Admin"));
    await userEvent.click(screen.getByRole("menuitem", { name: "Log Out" }));
    const dialog = screen.getByRole("dialog");
    const describedById = dialog.getAttribute("aria-describedby");
    expect(describedById).toBeTruthy();
    const description = document.getElementById(describedById!);
    expect(description).toHaveTextContent("You will need to sign in again to continue.");
  });

  it("offers a voluntary Change password option from the user menu", async () => {
    renderShell(sessionUserFixture());
    await screen.findByText("dashboard-content");
    await userEvent.click(screen.getByLabelText("Open user menu"));
    await userEvent.click(screen.getByRole("menuitem", { name: "Change Password" }));
    await waitFor(() => expect(screen.getByText("change-password-page")).toBeInTheDocument());
  });

  it("shows a persistent, clearly identifiable profile button with an avatar, name, role and chevron", async () => {
    renderShell(sessionUserFixture({ name: "Priya Sharma", role: "admin" }));
    await screen.findByText("dashboard-content");
    const trigger = screen.getByLabelText("Open user menu");
    expect(trigger).toBeInTheDocument();
    expect(trigger).toHaveTextContent("Priya Sharma");
    expect(trigger).toHaveTextContent("Admin");
    expect(trigger.querySelector("svg")).toBeTruthy();
  });

  it("navigates to the My Profile page from the user menu", async () => {
    renderShell(sessionUserFixture());
    await screen.findByText("dashboard-content");
    await userEvent.click(screen.getByLabelText("Open user menu"));
    await userEvent.click(screen.getByRole("menuitem", { name: "My Profile" }));
    await waitFor(() => expect(screen.getByText("profile-page")).toBeInTheDocument());
  });
});

describe("Sidebar collapsed-state persistence", () => {
  it("defaults to expanded when no preference is stored", async () => {
    renderShell(sessionUserFixture());
    await screen.findByText("dashboard-content");
    expect(screen.getByRole("button", { name: "Collapse sidebar" })).toBeInTheDocument();
  });

  it("persists a collapsed preference across a remount (simulating a page refresh)", async () => {
    const { unmount } = renderShell(sessionUserFixture());
    await screen.findByText("dashboard-content");
    await userEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    expect(window.localStorage.getItem(SIDEBAR_STORAGE_KEY)).toBe("true");
    unmount();
    cleanup();

    renderShell(sessionUserFixture());
    await screen.findByText("dashboard-content");
    expect(screen.getByRole("button", { name: "Expand sidebar" })).toBeInTheDocument();
  });

  it("persists an expanded preference across a remount after collapsing then expanding again", async () => {
    const { unmount } = renderShell(sessionUserFixture());
    await screen.findByText("dashboard-content");
    await userEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    await userEvent.click(screen.getByRole("button", { name: "Expand sidebar" }));
    expect(window.localStorage.getItem(SIDEBAR_STORAGE_KEY)).toBe("false");
    unmount();
    cleanup();

    renderShell(sessionUserFixture());
    await screen.findByText("dashboard-content");
    expect(screen.getByRole("button", { name: "Collapse sidebar" })).toBeInTheDocument();
  });

  it("restores the collapsed state from storage on initial mount, before any user interaction", async () => {
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, "true");
    renderShell(sessionUserFixture());
    await screen.findByText("dashboard-content");
    expect(screen.getByRole("button", { name: "Expand sidebar" })).toBeInTheDocument();
  });

  it("keeps the collapsed preference when navigating between routes", async () => {
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, "true");
    renderShell(sessionUserFixture());
    await screen.findByText("dashboard-content");
    await userEvent.click(screen.getByLabelText("Open user menu"));
    await userEvent.click(screen.getByRole("menuitem", { name: "My Profile" }));
    await waitFor(() => expect(screen.getByText("profile-page")).toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Expand sidebar" })).toBeInTheDocument();
  });

  it("falls back to the expanded default when the stored preference is invalid", async () => {
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, "not-a-boolean");
    renderShell(sessionUserFixture());
    await screen.findByText("dashboard-content");
    expect(screen.getByRole("button", { name: "Collapse sidebar" })).toBeInTheDocument();
  });
});

describe("Logout confirmation dialog", () => {
  it("closes the profile dropdown as soon as Log out is selected", async () => {
    renderShell(sessionUserFixture());
    await screen.findByText("dashboard-content");
    await userEvent.click(screen.getByLabelText("Open user menu"));
    await userEvent.click(screen.getByRole("menuitem", { name: "Log Out" }));
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Log Out?" })).toBeInTheDocument();
  });

  it("cancels without logging out and restores focus to the profile menu trigger", async () => {
    renderShell(sessionUserFixture());
    await screen.findByText("dashboard-content");
    await userEvent.click(screen.getByLabelText("Open user menu"));
    await userEvent.click(screen.getByRole("menuitem", { name: "Log Out" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByText("dashboard-content")).toBeInTheDocument();
    expect(screen.queryByText("login-page")).not.toBeInTheDocument();
    const trigger = screen.getByLabelText("Open user menu").closest("button");
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("closes via Escape without logging out", async () => {
    renderShell(sessionUserFixture());
    await screen.findByText("dashboard-content");
    await userEvent.click(screen.getByLabelText("Open user menu"));
    await userEvent.click(screen.getByRole("menuitem", { name: "Log Out" }));
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Log Out?" })).not.toBeInTheDocument());
    expect(screen.getByText("dashboard-content")).toBeInTheDocument();
  });

  it("keeps Cancel as a neutral action and Log out as a destructive one", async () => {
    renderShell(sessionUserFixture());
    await screen.findByText("dashboard-content");
    await userEvent.click(screen.getByLabelText("Open user menu"));
    await userEvent.click(screen.getByRole("menuitem", { name: "Log Out" }));
    const dialog = screen.getByRole("dialog", { name: "Log Out?" });
    // FE-DS.2B: Button migrated to semantic tokens (bg-secondary/bg-destructive), replacing the
    // previous hardcoded bg-neutral-100/bg-status-danger literals — same visual intent (a
    // neutral Cancel, a destructive Log out), new token names.
    expect(within(dialog).getByRole("button", { name: "Cancel" }).className).toContain("bg-secondary");
    expect(within(dialog).getByRole("button", { name: "Log Out" }).className).toContain("bg-destructive");
  });
});

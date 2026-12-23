import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { Outlet, Route, Routes } from "react-router";
import { renderWithProviders, jsonResponse } from "@/test/render-with-providers";
import { sessionUserFixture } from "@/test/fixtures";
import { ModuleRoute } from "./router";
import { ProtectedRoute } from "./protected-route";
import type { NavItem } from "./nav-config";
import { Users } from "lucide-react";

afterEach(() => {
  vi.unstubAllGlobals();
});

const leadsItem: NavItem = { label: "Leads", path: "/leads", module: "leads", icon: Users, group: "Sales & CRM", implemented: false };

function renderModuleRoute(user: ReturnType<typeof sessionUserFixture>) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation(async (url: string) => {
      if (url === "/api/auth/me") return jsonResponse(200, { user });
      return jsonResponse(404, { error: "not found" });
    }),
  );
  const { tree } = renderWithProviders(
    <Routes>
      <Route
        element={
          <ProtectedRoute>
            <Outlet />
          </ProtectedRoute>
        }
      >
        <Route path="/" element={<div>dashboard-content</div>} />
        <Route
          path="/leads"
          element={
            <ModuleRoute item={leadsItem}>
              <div>leads-coming-soon</div>
            </ModuleRoute>
          }
        />
      </Route>
    </Routes>,
    { initialEntries: ["/leads"] },
  );
  return render(tree);
}

describe("ModuleRoute", () => {
  it("renders the placeholder for a user whose modules grant it", async () => {
    renderModuleRoute(sessionUserFixture({ role: "admin", modules: ["dashboard", "leads"] }));
    await screen.findByText("leads-coming-soon");
  });

  it("shows a no-access page for a module the user is not granted, even via a direct URL", async () => {
    renderModuleRoute(sessionUserFixture({ role: "admin", modules: ["dashboard"] }));
    expect(await screen.findByRole("heading", { level: 1, name: "You do not have access to this page" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Dashboard" })).toHaveAttribute("href", "/");
    expect(screen.queryByText("leads-coming-soon")).not.toBeInTheDocument();
  });

  it("grants a super_admin access regardless of the explicit modules list", async () => {
    renderModuleRoute(sessionUserFixture({ role: "super_admin", modules: [] }));
    await screen.findByText("leads-coming-soon");
  });
});

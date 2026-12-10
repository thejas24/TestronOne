import { Navigate } from "react-router";
import { createBrowserRouter } from "react-router";
import type { ReactNode } from "react";
import { ProtectedRoute } from "./protected-route";
import { Shell } from "./shell";
import { LoginPage } from "@/pages/login-page";
import { ForgotPasswordPage } from "@/pages/forgot-password-page";
import { ChangePasswordPage } from "@/pages/change-password-page";
import { DashboardPage } from "@/pages/dashboard-page";
import { ProfilePage } from "@/pages/profile-page";
import { ComingSoonPage } from "@/pages/coming-soon-page";
import { NAV_ITEMS, type NavItem } from "./nav-config";
import { usePermissions } from "@/context/use-permissions";

/**
 * Client-side convenience only (same caveat as ProtectedRoute) — gates a placeholder route
 * by the same module grant the sidebar link is filtered by (correction 04), so direct URL
 * navigation or a page refresh can't reach a module the signed-in user isn't authorized for.
 * The backend's own module-authorization checks on the module's real endpoints remain the
 * actual boundary once that module is implemented.
 */
export function ModuleRoute({ item, children }: { item: NavItem; children: ReactNode }) {
  const { hasModule } = usePermissions();
  if (!hasModule(item.module)) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

// Route table mirrors FRONTEND_ARCHITECTURE_PLAN.md section 9: every path below exists in
// NAV_ITEMS. An authorized-but-unimplemented module routes to a clearly-labeled Coming Soon
// placeholder (reachable from the sidebar, see shell.tsx); a module the user isn't granted
// stays unreachable, by sidebar filtering and by ModuleRoute on direct URL navigation.
export const router = createBrowserRouter([
  { path: "/login", element: <LoginPage /> },
  { path: "/forgot-password", element: <ForgotPasswordPage /> },
  {
    path: "/change-password",
    element: (
      <ProtectedRoute>
        <ChangePasswordPage />
      </ProtectedRoute>
    ),
  },
  {
    element: (
      <ProtectedRoute>
        <Shell />
      </ProtectedRoute>
    ),
    children: [
      { path: "/", element: <DashboardPage /> },
      { path: "/profile", element: <ProfilePage /> },
      ...NAV_ITEMS.filter((item) => !item.implemented).map((item) => ({
        path: item.path,
        element: (
          <ModuleRoute item={item}>
            <ComingSoonPage title={item.label} plannedPhase={item.plannedPhase} />
          </ModuleRoute>
        ),
      })),
    ],
  },
]);

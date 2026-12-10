import { Navigate } from "react-router";
import { createBrowserRouter, type RouteObject } from "react-router";
import type { ReactNode } from "react";
import { ProtectedRoute } from "./protected-route";
import { Shell } from "./shell";
import { LoginPage } from "@/pages/login-page";
import { ForgotPasswordPage } from "@/pages/forgot-password-page";
import { ChangePasswordPage } from "@/pages/change-password-page";
import { DashboardPage } from "@/pages/dashboard-page";
import { ProfilePage } from "@/pages/profile-page";
import { ComingSoonPage } from "@/pages/coming-soon-page";
import { lazy, Suspense } from "react";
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

// FE-DS.2A/independent-audit-correction: the entire dev-only route — including the
// `lazy(() => import(...))` call site itself, not just the route object referencing it — lives
// inside this `if (import.meta.env.DEV)` block. Vite replaces `import.meta.env.DEV` with the
// literal `false` during a production build and esbuild dead-code-eliminates the whole
// unreachable `if (false) { ... }` block, import() call included, BEFORE Rollup's
// module-graph/code-splitting pass ever runs — so in a clean production build there is no
// import() specifier left anywhere pointing at dev-design-system-page.tsx, and no chunk for it
// is emitted at all. (A prior version of this file put only the *route object* behind the DEV
// check while calling `lazy(() => import(...))` unconditionally at module scope; that was
// insufficient — Rollup's code-splitting still discovers and emits a chunk for any
// statically-visible `import()` call site regardless of whether the branch that uses it is
// reachable, since chunk-graph discovery happens ahead of dead-code elimination for that
// specific case. Verified by inspecting `apps/web/dist/assets/` after a build: no
// `dev-design-system-page-*.js` file of any kind is present with this structure, where the
// prior structure always emitted one.)
let devOnlyRoutes: RouteObject[] = [];
if (import.meta.env.DEV) {
  const DevDesignSystemPage = lazy(() =>
    import("@/pages/dev-design-system-page").then((m) => ({ default: m.DevDesignSystemPage })),
  );
  const DevDesignVisionPage = lazy(() =>
    import("@/pages/dev-design-vision-page").then((m) => ({ default: m.DevDesignVisionPage })),
  );
  devOnlyRoutes = [
    {
      path: "/dev/design-system",
      element: (
        <Suspense fallback={null}>
          <DevDesignSystemPage />
        </Suspense>
      ),
    },
    {
      path: "/dev/design-vision",
      element: (
        <Suspense fallback={null}>
          <DevDesignVisionPage />
        </Suspense>
      ),
    },
  ];
}

// Route table mirrors FRONTEND_ARCHITECTURE_PLAN.md section 9: every path below exists in
// NAV_ITEMS. An authorized-but-unimplemented module routes to a clearly-labeled Coming Soon
// placeholder (reachable from the sidebar, see shell.tsx); a module the user isn't granted
// stays unreachable, by sidebar filtering and by ModuleRoute on direct URL navigation.
export const router = createBrowserRouter([
  ...devOnlyRoutes,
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

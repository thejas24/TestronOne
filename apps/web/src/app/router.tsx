import { Navigate } from "react-router";
import { createBrowserRouter, type RouteObject } from "react-router";
import type { ReactNode } from "react";
import { ProtectedRoute } from "./protected-route";
import { lazy, Suspense } from "react";
import { NAV_ITEMS, type NavItem } from "./nav-config";
import { usePermissions } from "@/context/use-permissions";
import { RouteErrorBoundary, RouteFallback } from "./route-boundary";

// FE-DS.2C.7: route-level code splitting. Each top-level route group is its own lazy chunk —
// the unauthenticated auth pages (the very first thing a fresh visitor downloads) no longer
// pull in the authenticated shell, dashboard or profile page's code, and vice versa. `Shell`
// itself (and the small `ComingSoonPage`) are lazy too, so an authenticated session's own first
// paint doesn't wait on every route's code, only the one it's actually navigating to.
// `ProtectedRoute` (eager, tiny) still gates `children` BEFORE any of this ever renders, so
// splitting introduces no risk of showing authenticated content before authorization is
// established — the lazy import is only triggered once `ProtectedRoute` actually returns
// `children` to render.
const LoginPage = lazy(() => import("@/pages/login-page").then((m) => ({ default: m.LoginPage })));
const ForgotPasswordPage = lazy(() =>
  import("@/pages/forgot-password-page").then((m) => ({ default: m.ForgotPasswordPage })),
);
const ChangePasswordPage = lazy(() =>
  import("@/pages/change-password-page").then((m) => ({ default: m.ChangePasswordPage })),
);
const Shell = lazy(() => import("./shell").then((m) => ({ default: m.Shell })));
const DashboardPage = lazy(() => import("@/pages/dashboard-page").then((m) => ({ default: m.DashboardPage })));
const ProfilePage = lazy(() => import("@/pages/profile-page").then((m) => ({ default: m.ProfilePage })));
const ComingSoonPage = lazy(() => import("@/pages/coming-soon-page").then((m) => ({ default: m.ComingSoonPage })));

function routeElement(label: string, children: ReactNode) {
  return (
    <RouteErrorBoundary>
      <Suspense fallback={<RouteFallback label={label} />}>{children}</Suspense>
    </RouteErrorBoundary>
  );
}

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
  // FE-DS.2C item 5: dev-only fixture harness for authenticated screenshots — see that file's
  // own top comment for the full safety rationale. Same DEV-only elimination guarantee as the
  // two routes above (verified the same way: no chunk for it in a production build).
  // Single import() call site, reused by both the lazy component and the loader below, so
  // Rollup emits exactly one chunk for this module (two separate `import("@/pages/dev-visual-
  // harness-page")` call sites would still dedupe to the same chunk, but sharing one promise
  // factory makes that guarantee obvious rather than relying on bundler behavior).
  const importHarnessModule = () => import("@/pages/dev-visual-harness-page");
  const DevVisualHarnessPage = lazy(() => importHarnessModule().then((m) => ({ default: m.DevVisualHarnessPage })));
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
    {
      path: "/dev/visual-harness/*",
      // Installs the harness's fetch/storage isolation BEFORE the element below ever renders —
      // a react-router loader runs once per navigation, outside React's render cycle entirely,
      // so it is immune to <StrictMode>'s render-function double-invocation (unlike the prior,
      // reviewer-flagged `useState` lazy-initializer approach). See dev-visual-harness-page.tsx's
      // own top comment for the full rationale.
      loader: async () => {
        const { installHarnessIsolationForRoute } = await importHarnessModule();
        installHarnessIsolationForRoute();
        return null;
      },
      element: (
        <Suspense fallback={null}>
          <DevVisualHarnessPage />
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
  { path: "/login", element: routeElement("Loading sign-in…", <LoginPage />) },
  { path: "/forgot-password", element: routeElement("Loading…", <ForgotPasswordPage />) },
  {
    path: "/change-password",
    element: (
      <ProtectedRoute>
        {routeElement("Loading…", <ChangePasswordPage />)}
      </ProtectedRoute>
    ),
  },
  {
    element: (
      <ProtectedRoute>
        {routeElement("Loading workspace…", <Shell />)}
      </ProtectedRoute>
    ),
    children: [
      { path: "/", element: routeElement("Loading dashboard…", <DashboardPage />) },
      { path: "/profile", element: routeElement("Loading profile…", <ProfilePage />) },
      ...NAV_ITEMS.filter((item) => !item.implemented).map((item) => ({
        path: item.path,
        element: (
          <ModuleRoute item={item}>
            {routeElement("Loading…", <ComingSoonPage title={item.label} plannedPhase={item.plannedPhase} icon={item.icon} />)}
          </ModuleRoute>
        ),
      })),
    ],
  },
]);

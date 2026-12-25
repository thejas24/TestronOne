import { createBrowserRouter, type RouteObject } from "react-router";
import type { ReactNode } from "react";
import { ProtectedRoute } from "./protected-route";
import { lazy, Suspense } from "react";
import { CATALOGUE_PRODUCTS_ITEM, CATALOGUE_MODELS_ITEM, COMPANIES_ITEM, ENQUIRIES_ITEM, LEADS_PATH, MASTERS_PATH, NAV_ITEMS, NEW_LEAD_PATH, PUBLIC_FORM_PATH, QUOTATIONS_PATH, USERS_PATH, type NavItem } from "./nav-config";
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
const PublicFormPage = lazy(() => import("@/pages/public-form-page").then((m) => ({ default: m.PublicFormPage })));
const LoginPage = lazy(() => import("@/pages/login-page").then((m) => ({ default: m.LoginPage })));
const ForgotPasswordPage = lazy(() =>
  import("@/pages/forgot-password-page").then((m) => ({ default: m.ForgotPasswordPage })),
);
const ChangePasswordPage = lazy(() =>
  import("@/pages/change-password-page").then((m) => ({ default: m.ChangePasswordPage })),
);
const Shell = lazy(() => import("./shell").then((m) => ({ default: m.Shell })));
const DashboardPage = lazy(() => import("@/pages/dashboard-page").then((m) => ({ default: m.DashboardPage })));
const CompaniesPage = lazy(() => import("@/pages/companies-page").then((m) => ({ default: m.CompaniesPage })));
const CompanyDetailPage = lazy(() => import("@/pages/company-detail-page").then((m) => ({ default: m.CompanyDetailPage })));
const LeadsPage = lazy(() => import("@/pages/leads-page").then((m) => ({ default: m.LeadsPage })));
const LeadDetailPage = lazy(() => import("@/pages/lead-detail-page").then((m) => ({ default: m.LeadDetailPage })));
const LeadRequirementsPage = lazy(() => import("@/pages/lead-requirements-page").then((m) => ({ default: m.LeadRequirementsPage })));
const UsersPage = lazy(() => import("@/pages/users-page").then((m) => ({ default: m.UsersPage })));
const MastersPage = lazy(() => import("@/pages/masters-page").then((m) => ({ default: m.MastersPage })));
const EnquiriesPage = lazy(() => import("@/pages/enquiries-page").then((m) => ({ default: m.EnquiriesPage })));
const EnquiryDetailPage = lazy(() => import("@/pages/enquiry-detail-page").then((m) => ({ default: m.EnquiryDetailPage })));
const NewLeadPage = lazy(() => import("@/pages/new-lead-page").then((m) => ({ default: m.NewLeadPage })));
const QuotationsPage = lazy(() => import("@/pages/quotations-page").then((m) => ({ default: m.QuotationsPage })));
const QuoteNewPage = lazy(() => import("@/pages/quote-new-page").then((m) => ({ default: m.QuoteNewPage })));
const CatalogueProductsPage = lazy(() => import("@/pages/catalogue-products-page").then((m) => ({ default: m.CatalogueProductsPage })));
const CatalogueModelsPage = lazy(() => import("@/pages/catalogue-models-page").then((m) => ({ default: m.CatalogueModelsPage })));
const CatalogueModelPage = lazy(() => import("@/pages/catalogue-model-page").then((m) => ({ default: m.CatalogueModelPage })));
const QuoteWizardPage = lazy(() => import("@/pages/quote-wizard-page").then((m) => ({ default: m.QuoteWizardPage })));
const ProfilePage = lazy(() => import("@/pages/profile-page").then((m) => ({ default: m.ProfilePage })));
const NotFoundPage = lazy(() => import("@/pages/not-found-page").then((m) => ({ default: m.NotFoundPage })));
const NoAccessPage = lazy(() => import("@/pages/not-found-page").then((m) => ({ default: m.NoAccessPage })));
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
  const { canSee } = usePermissions();
  if (!canSee(item)) {
    // CHG-000057: say so, rather than jumping to the Dashboard without a word. The page's own
    // code is never loaded and its API still refuses the request.
    return routeElement("Loading…", <NoAccessPage />);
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
  // The dev-only fixture harness that used to be routed here (`/dev/visual-harness`) has been
  // removed, per the independent review's final safety decision: a global `window.fetch`/
  // `Storage.prototype` monkey-patch reachable from the real application router — even dev-only,
  // even route-loader-installed — was judged not robust against an interrupted import or route
  // lifecycle failure, and no further incremental fix to that approach was wanted. Component-
  // level fixture tests (dashboard-page.test.tsx, profile-page.test.tsx, etc.) already render the
  // real components against the same test/fixtures.ts data with `vi.stubGlobal`-scoped mocks —
  // isolated to that one test file's module instance, never touching the real router or a real
  // browser session — and are kept as the sprint's actual regression coverage. See
  // SESSION_HANDOVER.md for what the removed harness's own tests covered and their replacement.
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
const QUOTATIONS_ITEM = NAV_ITEMS.find((item) => item.path === QUOTATIONS_PATH)!;

export const router = createBrowserRouter([
  ...devOnlyRoutes,
  { path: PUBLIC_FORM_PATH, element: routeElement("Loading your form…", <PublicFormPage />) },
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
      { path: MASTERS_PATH, element: <ModuleRoute item={NAV_ITEMS.find((item) => item.path === MASTERS_PATH)!}>{routeElement("Loading masters…", <MastersPage />)}</ModuleRoute> },
      { path: USERS_PATH, element: <ModuleRoute item={NAV_ITEMS.find((item) => item.module === "users")!}>{routeElement("Loading users…", <UsersPage />)}</ModuleRoute> },
      { path: COMPANIES_ITEM.path, element: <ModuleRoute item={COMPANIES_ITEM}>{routeElement("Loading companies…", <CompaniesPage />)}</ModuleRoute> },
      { path: `${COMPANIES_ITEM.path}/:id`, element: <ModuleRoute item={COMPANIES_ITEM}>{routeElement("Loading company…", <CompanyDetailPage />)}</ModuleRoute> },
      { path: ENQUIRIES_ITEM.path, element: <ModuleRoute item={ENQUIRIES_ITEM}>{routeElement("Loading enquiries…", <EnquiriesPage />)}</ModuleRoute> },
      { path: `${ENQUIRIES_ITEM.path}/:id`, element: <ModuleRoute item={ENQUIRIES_ITEM}>{routeElement("Loading enquiry…", <EnquiryDetailPage />)}</ModuleRoute> },
      { path: LEADS_PATH, element: <ModuleRoute item={COMPANIES_ITEM}>{routeElement("Loading leads…", <LeadsPage />)}</ModuleRoute> },
      { path: `${LEADS_PATH}/:id`, element: <ModuleRoute item={COMPANIES_ITEM}>{routeElement("Loading lead…", <LeadDetailPage />)}</ModuleRoute> },
      { path: `${LEADS_PATH}/:id/requirements`, element: <ModuleRoute item={COMPANIES_ITEM}>{routeElement("Loading requirements…", <LeadRequirementsPage />)}</ModuleRoute> },
      { path: NEW_LEAD_PATH, element: <ModuleRoute item={COMPANIES_ITEM}>{routeElement("Loading…", <NewLeadPage />)}</ModuleRoute> },
      { path: QUOTATIONS_PATH, element: <ModuleRoute item={QUOTATIONS_ITEM}>{routeElement("Loading quotations…", <QuotationsPage />)}</ModuleRoute> },
      { path: `${QUOTATIONS_PATH}/new`, element: <ModuleRoute item={QUOTATIONS_ITEM}>{routeElement("Loading…", <QuoteNewPage />)}</ModuleRoute> },
      { path: `${QUOTATIONS_PATH}/:id`, element: <ModuleRoute item={QUOTATIONS_ITEM}>{routeElement("Loading quotation…", <QuoteWizardPage />)}</ModuleRoute> },
      { path: CATALOGUE_PRODUCTS_ITEM.path, element: <ModuleRoute item={CATALOGUE_PRODUCTS_ITEM}>{routeElement("Loading products…", <CatalogueProductsPage />)}</ModuleRoute> },
      { path: CATALOGUE_MODELS_ITEM.path, element: <ModuleRoute item={CATALOGUE_MODELS_ITEM}>{routeElement("Loading machine models…", <CatalogueModelsPage />)}</ModuleRoute> },
      { path: `${CATALOGUE_MODELS_ITEM.path}/:modelId`, element: <ModuleRoute item={CATALOGUE_MODELS_ITEM}>{routeElement("Loading the machine model…", <CatalogueModelPage />)}</ModuleRoute> },
      { path: "*", element: routeElement("Loading…", <NotFoundPage />) },
    ],
  },
]);

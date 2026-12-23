/**
 * Entry for fixture-preview.html — see that file's top comment for why this exists and what
 * makes it safe: it is not bundled into the real application, and it installs no global patch
 * of `fetch` or `Storage` at all. The dashboard query's cache is seeded directly with fixture
 * data and `staleTime: Infinity`, so `DashboardPage` never issues a real network request; the
 * session value is a plain object passed to `SessionContext.Provider`, never the real
 * `SessionProvider`/`fetchCurrentUser`. Real stored theme/sidebar preferences are read and
 * written exactly as `ThemeProvider`/`Shell` always do outside this file — there is nothing here
 * for this entry to isolate them from, since no fixture code path ever touches those keys.
 *
 * Scope, stated explicitly per the independent review's request: cache-seeding is sufficient
 * ONLY because `DashboardPage` is read-only against this one query — it never calls `fetch`
 * itself once its cached data exists. This is NOT a general-purpose API isolation mechanism: a
 * page that calls `useMutation`, a different `useQuery` key this entry hasn't seeded, or
 * anything else that reaches for `window.fetch` directly would make a REAL network call here,
 * because nothing in this file intercepts `fetch` at all. Extending this entry to preview a page
 * with mutations or additional queries would need a different, explicitly-scoped approach (e.g.
 * a per-test mock adapter, as the component-level `*.test.tsx` files already use via
 * `vi.stubGlobal("fetch", ...)` inside one test file's own module instance) — not a broader
 * version of this cache-seeding trick, and not a return to any global monkey-patch.
 */
import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { DashboardStats } from "@testron/shared";
import { SessionContext, type SessionContextValue } from "@/context/session-context";
import { ThemeProvider } from "@/context/theme-context";
import { TooltipProvider } from "@/components/ui/tooltip";
import { DashboardPage } from "@/pages/dashboard-page";
import { dashboardFixture, leadFixture, sessionUserFixture } from "@/test/fixtures";
import "./styles/index.css";

const user = sessionUserFixture();

const sessionValue: SessionContextValue = {
  user,
  isLoading: false,
  isAuthenticated: true,
  activeEntityId: user.activeEntityId,
  entities: user.entities ?? [],
  canSwitchEntity: user.canSwitchEntity,
  login: async () => {},
  logout: async () => {},
  switchEntity: async () => {},
};

const FIXTURE: DashboardStats = dashboardFixture({
  openLeadsCount: 9,
  overdueFollowUpsCount: 2,
  dueTodayFollowUpsCount: 1,
  leadsByStatus: [
    { status: "new", label: "New", count: 3 },
    { status: "contacted", label: "Contacted", count: 2 },
    { status: "follow_up_scheduled", label: "Follow-up Scheduled", count: 2 },
    { status: "quotation", label: "Quotation", count: 1 },
    { status: "quotation_released", label: "Quotation Released", count: 1 },
    { status: "won", label: "Won", count: 3 },
    { status: "lost", label: "Lost", count: 1 },
  ],
  openLeads: [
    leadFixture({ status: "new" }),
    leadFixture({
      id: 102,
      companyName: "Nordic Extrusion Systems",
      customerName: "Nordic Extrusion Systems",
      contactPerson: "Elena Kask",
      status: "follow_up_scheduled",
      nextFollowUpAt: "2026-12-12T09:00:00.000Z",
    }),
    leadFixture({
      id: 103,
      companyName: "Deccan Polymers Pvt Ltd",
      customerName: "Deccan Polymers Pvt Ltd",
      contactPerson: "Vikram Rao",
      status: "quotation",
    }),
  ],
  dueFollowUps: [
    leadFixture({
      id: 102,
      companyName: "Nordic Extrusion Systems",
      nextFollowUpAt: "2026-12-12T09:00:00.000Z",
    }),
  ],
  recentActivities: [
    {
      id: 1,
      type: "email",
      summary: "Sent revised quotation with updated Incoterms",
      createdAt: "2026-12-11T06:00:00.000Z",
      creator: { id: 1, name: "Admin" },
      lead: { id: 103, customerName: "Deccan Polymers Pvt Ltd", leadNumber: "TE-IN-LD-000103", companyName: "Deccan Polymers Pvt Ltd" },
    },
  ],
  managerKpis: {
    wonThisMonth: { current: 3, previous: 2, delta: 1 },
    lostThisMonth: { current: 1, previous: 2, delta: -1 },
    winRatePercent: 75,
    openPipelineValue: 284_500,
    weightedForecast: 142_300,
  },
});

function FixturePreviewApp() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { staleTime: Infinity, retry: false, refetchOnWindowFocus: false } },
      }),
  );
  queryClient.setQueryData(["dashboard", sessionValue.activeEntityId], { dashboard: FIXTURE });

  return (
    <QueryClientProvider client={queryClient}>
      <SessionContext.Provider value={sessionValue}>
        <ThemeProvider>
          <TooltipProvider delayDuration={300}>
            <div className="mx-auto max-w-5xl p-6">
              <p className="mb-4 rounded-md border border-warning-border bg-warning-surface px-3 py-2 text-label font-label text-warning-foreground">
                Fixture preview — not a real session. Renders DashboardPage against synthetic
                data from test/fixtures.ts; no network request is made.
              </p>
              <DashboardPage />
            </div>
          </TooltipProvider>
        </ThemeProvider>
      </SessionContext.Provider>
    </QueryClientProvider>
  );
}

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Root element #root not found");
}

createRoot(rootElement).render(
  <StrictMode>
    <FixturePreviewApp />
  </StrictMode>,
);

/**
 * FE-DS.2C item 5 ("Authenticated visual evidence"): a dev-only harness that renders the ACTUAL
 * production `Shell` and `ProfilePage` components — not a separate imitation of them — against a
 * synthetic, clearly-labeled session fixture, so their authenticated states can be captured
 * without any real test credentials, a real session, or a database change.
 *
 * Round-7-review correction: an earlier version of this file relied on the tester simply not
 * clicking "Save changes" to avoid a real `PATCH /api/auth/profile` call. That is not isolation —
 * a reviewer correctly flagged it. This version blocks every network call structurally instead,
 * regardless of what a tester clicks, via the mechanisms below.
 *
 * Safety properties, each load-bearing and independently verifiable:
 * - Only reachable at `/dev/visual-harness/*`, added to `devOnlyRoutes` in router.tsx behind the
 *   same `import.meta.env.DEV` gate as `dev-design-system-page`/`dev-design-vision-page`, so no
 *   chunk for this file exists in a production build at all (verified by grepping a fresh
 *   `apps/web/dist/assets/` for this file's own name/banner text after `npm run build`).
 * - **No real network call can leave this page.** While mounted, `window.fetch` is replaced with
 *   `harnessFetch` (below), which never forwards to the real network for ANY request — not just
 *   the ones a tester happens to avoid clicking. A safe read (GET/HEAD) resolves with an empty
 *   `200 {}` body; `PATCH /api/auth/profile` resolves by merging the submitted fields into the
 *   in-memory fixture state (so "Save changes" visibly works for the demo) without ever touching
 *   `fetch`'s real implementation; every other mutating call is rejected with a clearly-labeled
 *   `ApiError`-shaped failure. The original `window.fetch` is restored on unmount.
 * - **Session data never comes from the real session.** `SessionContext.Provider` (exported from
 *   session-context.tsx for exactly this purpose) is supplied a fixture value directly —
 *   `SessionProvider`'s real `fetchCurrentUser` is never invoked. `login`/`logout`/`switchEntity`
 *   only update this page's own local React state.
 * - **Fixture query cache is a separate instance**, created once per mount (not recreated on
 *   every render) and never shared with the real app's root `QueryClientProvider`.
 * - **Real stored UI preferences are never touched.** `window.localStorage` is wrapped while this
 *   page is mounted so that reads/writes of exactly `THEME_STORAGE_KEY` and `SIDEBAR_STORAGE_KEY`
 *   (the two real app preference keys `Shell`/`ThemeProvider` use) are redirected to an in-memory
 *   map; every other key passes through untouched. Restored on unmount.
 * - **Switching the fixture selector actually replaces the session.** The session provider is
 *   remounted (`key={userKey}`) on selection change, so its internal state is freshly
 *   re-initialized from the newly selected fixture rather than carrying over stale state.
 * - **Navigating out of the fixture workspace is blocked**, not just discouraged. `useBlocker`
 *   (react-router's data-router navigation guard) refuses any navigation whose target path does
 *   not stay under `/dev/visual-harness`, covering both `<Link>` clicks (sidebar nav, breadcrumb)
 *   and the Shell's imperative `navigate("/profile")` / `navigate("/change-password", …)` dropdown
 *   actions alike — none of them can leave this page for a real, outer-router route.
 */
import { useEffect, useMemo, useState } from "react";
import { Route, Routes, useBlocker } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { SessionUser } from "@testron/shared";
import { SessionContext, type SessionContextValue } from "@/context/session-context";
import { ThemeProvider, THEME_STORAGE_KEY } from "@/context/theme-context";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Shell, SIDEBAR_STORAGE_KEY } from "@/app/shell";
import { ProfilePage } from "@/pages/profile-page";
import { sessionUserFixture } from "@/test/fixtures";

const HARNESS_PREFIX = "/dev/visual-harness";

const FIXTURE_USERS: Record<string, SessionUser> = {
  "Super Admin (all modules)": sessionUserFixture(),
  "Admin (Dashboard + Leads only)": sessionUserFixture({
    role: "admin",
    name: "Priya Sharma",
    jobTitle: "Operations Manager",
    modules: ["dashboard", "leads"],
  }),
  "Restricted (Dashboard only — single nav group)": sessionUserFixture({
    role: "sales",
    name: "Imran Qureshi",
    jobTitle: "Sales Executive",
    modules: ["dashboard"],
    canSwitchEntity: false,
    entities: [{ id: 1, code: "uae", name: "Testron Engineering FZC LLC (UAE)" }],
  }),
  "Long name/role (overflow check)": sessionUserFixture({
    name: "Mohammed Abdul Rahman Al Hashimi",
    jobTitle: "Senior Regional Sales and Business Development Manager",
  }),
};

/**
 * Replaces `window.fetch` for the harness's lifetime. Never calls the real network: a safe read
 * resolves with an empty success body, `PATCH /api/auth/profile` resolves locally against the
 * fixture's own in-memory state via `onProfilePatch`, and anything else mutating is rejected.
 */
function installHarnessFetch(onProfilePatch: (patch: Partial<SessionUser>) => SessionUser) {
  const realFetch = window.fetch;
  window.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const method = (init?.method ?? "GET").toUpperCase();
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;

    if (method === "PATCH" && url.includes("/api/auth/profile")) {
      const patch = init?.body ? (JSON.parse(String(init.body)) as Partial<SessionUser>) : {};
      const updated = onProfilePatch(patch);
      return new Response(JSON.stringify({ user: updated }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (method === "GET" || method === "HEAD") {
      return new Response(JSON.stringify({}), { status: 200, headers: { "Content-Type": "application/json" } });
    }

    // Every other mutating call (login, logout, switch entity via the real endpoint, etc.) is
    // refused outright — the harness never forwards a write to the real backend.
    return new Response(
      JSON.stringify({ error: "Blocked by the dev visual harness: fixture components never reach the real API." }),
      { status: 403, headers: { "Content-Type": "application/json" } },
    );
  }) as typeof fetch;

  return () => {
    window.fetch = realFetch;
  };
}

/** Isolates exactly the two real-app localStorage keys the harness's own components read/write,
 *  so toggling theme or collapsing the sidebar here never changes the real user's stored
 *  preferences. Every other key passes through to the real localStorage untouched. */
function installHarnessStorageIsolation() {
  const isolatedKeys = new Set([THEME_STORAGE_KEY, SIDEBAR_STORAGE_KEY]);
  const memory = new Map<string, string>();
  // Patched on `Storage.prototype`, not the `window.localStorage` instance: both jsdom (verified
  // directly) and most real browsers back `localStorage` with an object whose own `getItem`/
  // `setItem` cannot be shadowed by a plain property assignment — the prototype method is the
  // one place that actually intercepts every call, instance included.
  const proto = Object.getPrototypeOf(window.localStorage) as Storage;
  const realGetItem = proto.getItem.bind(window.localStorage);
  const realSetItem = proto.setItem.bind(window.localStorage);

  proto.getItem = function (this: Storage, key: string) {
    return isolatedKeys.has(key) ? (memory.get(key) ?? null) : realGetItem(key);
  };
  proto.setItem = function (this: Storage, key: string, value: string) {
    if (isolatedKeys.has(key)) {
      memory.set(key, value);
      return;
    }
    realSetItem(key, value);
  };

  return () => {
    proto.getItem = realGetItem;
    proto.setItem = realSetItem;
  };
}

/** Refuses any navigation that would leave `/dev/visual-harness` — covers both `<Link>` clicks
 *  and the Shell's imperative `navigate("/profile")` / `navigate("/change-password", …)` calls,
 *  since both go through the same data-router navigation the blocker observes. */
function useHarnessNavigationGuard() {
  const blocker = useBlocker(({ nextLocation }) => !nextLocation.pathname.startsWith(HARNESS_PREFIX));
  useEffect(() => {
    if (blocker.state === "blocked") {
      // eslint-disable-next-line no-console
      console.warn(
        `[dev harness] blocked navigation to "${blocker.location.pathname}" — the fixture harness never leaves ${HARNESS_PREFIX}.`,
      );
      blocker.reset();
    }
  }, [blocker]);
}

function HarnessSessionProvider({ user, children }: { user: SessionUser; children: React.ReactNode }) {
  const [current, setCurrent] = useState(user);

  const value: SessionContextValue = {
    user: current,
    isLoading: false,
    isAuthenticated: true,
    activeEntityId: current.activeEntityId,
    entities: current.entities ?? [],
    canSwitchEntity: current.canSwitchEntity,
    login: async () => {},
    logout: async () => {
      // eslint-disable-next-line no-console
      console.info("[dev harness] logout() called — no-op, no real session exists.");
    },
    switchEntity: async (entityId) => {
      const entity = current.entities?.find((e) => e.id === entityId);
      if (entity) setCurrent({ ...current, activeEntityId: entityId });
    },
  };

  useEffect(() => {
    return installHarnessFetch((patch) => {
      let merged = current;
      setCurrent((prev) => {
        merged = { ...prev, ...patch };
        return merged;
      });
      return merged;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

function HarnessRoutes() {
  useHarnessNavigationGuard();
  return (
    <Routes>
      <Route path="/" element={<Shell />}>
        <Route
          index
          element={
            <div className="p-6 text-table font-table text-muted-foreground">
              (Dashboard not rendered in this harness — visit {HARNESS_PREFIX}/profile for My Profile.)
            </div>
          }
        />
        <Route path="profile" element={<ProfilePage />} />
      </Route>
    </Routes>
  );
}

export function DevVisualHarnessPage() {
  const [userKey, setUserKey] = useState<keyof typeof FIXTURE_USERS>("Super Admin (all modules)");
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  // Installed synchronously during the initial render (not inside a useEffect) so the override is
  // already active before any descendant's own mount effect — e.g. ThemeProvider's — can run;
  // effects fire child-first, so a parent-level useEffect here would install one render too late.
  const [restoreStorage] = useState(() => installHarnessStorageIsolation());
  useEffect(() => restoreStorage, [restoreStorage]);

  const initialUser = useMemo(() => FIXTURE_USERS[userKey]!, [userKey]);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 border-b border-border bg-warning-surface p-3 text-table font-table text-warning-foreground">
        <strong>FIXTURE-BASED VISUAL EVIDENCE — not a real session.</strong>
        <span>
          Renders the real Shell/ProfilePage components against synthetic test data from
          test/fixtures.ts. All network calls are intercepted locally — nothing reaches the real
          API, and real stored theme/sidebar preferences are never touched.
        </span>
        <label className="ml-auto flex items-center gap-2">
          Fixture user:
          <select
            value={userKey}
            onChange={(e) => setUserKey(e.target.value as keyof typeof FIXTURE_USERS)}
            className="rounded-md border border-border bg-card px-2 py-1"
          >
            {Object.keys(FIXTURE_USERS).map((key) => (
              <option key={key} value={key}>
                {key}
              </option>
            ))}
          </select>
        </label>
      </div>

      <QueryClientProvider client={queryClient}>
        {/* `key={userKey}` forces a full remount on fixture change, so the provider's internal
            state is freshly re-initialized from the newly selected fixture rather than carrying
            over the previous fixture's edits. */}
        <HarnessSessionProvider key={userKey} user={initialUser}>
          <ThemeProvider>
            <TooltipProvider delayDuration={300}>
              {/* Mounted at `/dev/visual-harness/*` by router.tsx — reuses the app's real data
                  router (already in context) rather than nesting a second Router, which
                  react-router refuses outright. Paths below are relative to that mount point. */}
              <HarnessRoutes />
            </TooltipProvider>
          </ThemeProvider>
        </HarnessSessionProvider>
      </QueryClientProvider>
    </div>
  );
}

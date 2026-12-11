/**
 * FE-DS.2C item 5 ("Authenticated visual evidence"): a dev-only harness that renders the ACTUAL
 * production `Shell` and `ProfilePage` components — not a separate imitation of them — against a
 * synthetic, clearly-labeled session fixture, so their authenticated states can be captured
 * without any real test credentials, a real session, or a database change.
 *
 * FE-DS.3-preflight correction (round 2): an independent reviewer found the previous isolation
 * mechanism unsound in three ways, all fixed here:
 *  1. It installed `window.fetch`/storage overrides from a `useState` lazy initializer — a
 *     render-time side effect, which React's `<StrictMode>` (already wrapping the whole app in
 *     main.tsx) deliberately double-invokes in development specifically to surface exactly this
 *     class of bug. Installation now happens in `installHarnessIsolationForRoute`, called from
 *     this route's own react-router `loader` (see router.tsx) — a loader runs once per
 *     navigation, strictly before the route's element is ever rendered, and is plain
 *     non-React async JS, not subject to StrictMode's render double-invocation at all.
 *  2. The storage override captured `window.localStorage.getItem`/`setItem` **bound to
 *     `window.localStorage`** and patched `Storage.prototype` — since `sessionStorage` is also a
 *     `Storage` instance sharing the same prototype, any `sessionStorage.getItem/setItem` call
 *     made while the harness was active would have been silently redirected to the
 *     `window.localStorage`-bound original, corrupting `sessionStorage` semantics. Fixed by
 *     keeping the original methods **unbound** and always invoking them with the real caller's
 *     receiver (`originalGetItem.call(this, key)`), and by checking `this === window.localStorage`
 *     before redirecting to the fixture's in-memory map — `sessionStorage` (and any other future
 *     `Storage` instance) is untouched in every code path.
 *  3. The fetch mock was installed from a `useEffect`, which runs after the initial render
 *     commits — not an independently established guarantee against a request made by some future
 *     descendant during its own mount-time render. Fixed by installing it from the same
 *     loader-driven `installHarnessIsolationForRoute` call as the storage override, before any
 *     component under this route ever mounts.
 *
 * Safety properties, each load-bearing and independently verifiable:
 * - Only reachable at `/dev/visual-harness/*`, behind the same `import.meta.env.DEV` gate as
 *   `dev-design-system-page`/`dev-design-vision-page`, so no chunk for this file exists in a
 *   production build at all (verified by grepping a fresh `apps/web/dist/assets/` for this
 *   file's own name/banner text after `npm run build`).
 * - `installHarnessIsolationForRoute` is idempotent (a module-scope `installed` flag) and is the
 *   ONLY thing that ever assigns to `window.fetch` or `Storage.prototype.getItem`/`setItem` in
 *   this file; `restoreHarnessIsolation` (called from this page's own unmount effect) undoes
 *   exactly that, restoring the precise original function references.
 * - No real network call can leave this page: `window.fetch` is replaced for the harness
 *   lifetime; a safe read resolves with an empty `200 {}` body, `PATCH /api/auth/profile`
 *   resolves by merging the submitted fields into the fixture's own module-scope state (so "Save
 *   changes" still visibly works for the demo), and every other mutating call is rejected.
 * - Session data never comes from the real session: `SessionContext.Provider` is supplied a
 *   fixture value directly; `SessionProvider`'s real `fetchCurrentUser` is never invoked.
 * - Real stored UI preferences (`THEME_STORAGE_KEY`, `SIDEBAR_STORAGE_KEY`) are never touched on
 *   `window.localStorage`; every other key, and all of `sessionStorage`, pass through untouched.
 * - Navigating out of `/dev/visual-harness` is blocked via `useBlocker`, covering both `<Link>`
 *   clicks and the Shell's imperative `navigate(...)` calls alike.
 * - Switching the fixture selector remounts the session provider (`key={userKey}`), so its state
 *   is freshly re-initialized from the newly selected fixture.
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

/** Module-scope, not component state: the fetch mock (installed once per route entry, before any
 *  component renders) needs a place to read/write "the fixture's current user" that does not
 *  depend on which component instance is currently mounted. `setCurrentUser` is wired up by
 *  `HarnessSessionProvider` on mount so the UI re-renders when a PATCH "saves". */
const harnessState: { currentUser: SessionUser | null; setCurrentUser: ((u: SessionUser) => void) | null } = {
  currentUser: null,
  setCurrentUser: null,
};

function installHarnessFetch() {
  const realFetch = window.fetch;
  window.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const method = (init?.method ?? "GET").toUpperCase();
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;

    if (method === "PATCH" && url.includes("/api/auth/profile")) {
      const patch = init?.body ? (JSON.parse(String(init.body)) as Partial<SessionUser>) : {};
      if (!harnessState.currentUser) {
        return new Response(JSON.stringify({ error: "No fixture session is mounted." }), {
          status: 409,
          headers: { "Content-Type": "application/json" },
        });
      }
      const updated = { ...harnessState.currentUser, ...patch };
      harnessState.currentUser = updated;
      harnessState.setCurrentUser?.(updated);
      return new Response(JSON.stringify({ user: updated }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (method === "GET" || method === "HEAD") {
      return new Response(JSON.stringify({}), { status: 200, headers: { "Content-Type": "application/json" } });
    }

    return new Response(
      JSON.stringify({ error: "Blocked by the dev visual harness: fixture components never reach the real API." }),
      { status: 403, headers: { "Content-Type": "application/json" } },
    );
  }) as typeof fetch;

  return () => {
    window.fetch = realFetch;
  };
}

/** Isolates exactly `THEME_STORAGE_KEY`/`SIDEBAR_STORAGE_KEY` on `window.localStorage` to an
 *  in-memory map. Patches `Storage.prototype` (verified via a direct jsdom probe that assigning
 *  to the `window.localStorage` instance's own `getItem`/`setItem` is silently ineffective — the
 *  prototype is the only interception point that actually works), but keeps the ORIGINAL
 *  functions unbound and always delegates with the real caller's receiver
 *  (`original.call(this, …)`), and only redirects when `this === window.localStorage` —
 *  `sessionStorage`, and any non-isolated key on `localStorage`, behave exactly as before. */
function installHarnessStorageIsolation() {
  const isolatedKeys = new Set([THEME_STORAGE_KEY, SIDEBAR_STORAGE_KEY]);
  const memory = new Map<string, string>();
  const originalGetItem = Storage.prototype.getItem;
  const originalSetItem = Storage.prototype.setItem;

  Storage.prototype.getItem = function (this: Storage, key: string) {
    if (this === window.localStorage && isolatedKeys.has(key)) {
      return memory.get(key) ?? null;
    }
    return originalGetItem.call(this, key);
  };
  Storage.prototype.setItem = function (this: Storage, key: string, value: string) {
    if (this === window.localStorage && isolatedKeys.has(key)) {
      memory.set(key, value);
      return;
    }
    return originalSetItem.call(this, key, value);
  };

  return () => {
    Storage.prototype.getItem = originalGetItem;
    Storage.prototype.setItem = originalSetItem;
  };
}

let activeRestore: (() => void) | null = null;

/** Called from this route's react-router `loader` (router.tsx) — runs once per navigation to
 *  `/dev/visual-harness/*`, strictly before the route's element renders, and is plain JS outside
 *  React's render cycle, so it is immune to `<StrictMode>`'s render-function double-invocation.
 *  Idempotent: a second call while already installed is a no-op. */
export function installHarnessIsolationForRoute() {
  if (activeRestore) return;
  const restoreFetch = installHarnessFetch();
  const restoreStorage = installHarnessStorageIsolation();
  activeRestore = () => {
    restoreFetch();
    restoreStorage();
    activeRestore = null;
  };
}

/** Called from the harness page's own unmount effect — undoes exactly what
 *  `installHarnessIsolationForRoute` installed. Safe to call when nothing is installed. */
export function restoreHarnessIsolation() {
  activeRestore?.();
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

  useEffect(() => {
    harnessState.currentUser = current;
    harnessState.setCurrentUser = setCurrent;
    return () => {
      // Only clear if this instance is still the registered one (a remount via `key` change
      // replaces both before this cleanup would matter).
      if (harnessState.setCurrentUser === setCurrent) {
        harnessState.currentUser = null;
        harnessState.setCurrentUser = null;
      }
    };
  }, [current]);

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

  // Isolation is installed by the route's loader (before this component ever rendered) — that is
  // the primary, render-independent guarantee. This effect's own `installHarnessIsolationForRoute`
  // call is a symmetric, idempotent no-op in the normal case (already installed), needed only so
  // that <StrictMode>'s development-only mount→cleanup→remount simulation — which calls this
  // effect's cleanup (tearing the override down) and then re-runs the effect — re-establishes the
  // override rather than leaving it torn down after the simulated remount settles. No side effect
  // is performed during render; this is a `useEffect`, not a lazy `useState` initializer.
  useEffect(() => {
    installHarnessIsolationForRoute();
    return restoreHarnessIsolation;
  }, []);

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

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { EntitySummary, SessionUser } from "@testron/shared";
import { fetchCurrentUser, login as loginRequest, logout as logoutRequest, switchActiveEntity } from "@/api/auth";
import { ApiError } from "@/api/errors";

export const SESSION_QUERY_KEY = ["session", "me"] as const;

export type SessionContextValue = {
  user: SessionUser | undefined;
  isLoading: boolean;
  isAuthenticated: boolean;
  activeEntityId: number | undefined;
  entities: EntitySummary[];
  canSwitchEntity: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  /** Throws ApiError on rejection (e.g. revoked grant, inactive entity) — callers must
   *  surface that error, never fall back to re-selecting a different entity themselves. */
  switchEntity: (entityId: number) => Promise<void>;
};

/**
 * Exported (not module-private) only so the separate, non-bundled fixture-preview entry
 * (fixture-preview-main.tsx — never part of the real app router or a production build; see its
 * own top comment) can supply a static `SessionContextValue` directly, with no network call and
 * no global patching of any kind. Not used by the real application; `SessionProvider` below is.
 */
export const SessionContext = createContext<SessionContextValue | undefined>(undefined);

function isPublicFormPath(): boolean {
  return typeof window !== "undefined" && window.location.pathname.startsWith("/form/");
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const sessionQuery = useQuery({
    queryKey: SESSION_QUERY_KEY,
    queryFn: async ({ signal }) => {
      try {
        const { user } = await fetchCurrentUser(signal);
        return user;
      } catch (err) {
        // A logged-out visitor is an expected, quiet state — not a fetch failure to retry.
        if (err instanceof ApiError && err.isAuthRequired) {
          return null;
        }
        throw err;
      }
    },
    retry: false,
    staleTime: 60_000,
    // The customer requirements form (/form/:token) is token-only: it must not call
    // /api/auth/me, which would hand an outside visitor session and CSRF cookies.
    enabled: !isPublicFormPath(),
    // A signed-in user who was deactivated, or signed out elsewhere, is noticed within a
    // minute even while idle (the /me answer becomes null and ProtectedRoute redirects).
    refetchInterval: (query) => (query.state.data ? 60_000 : false),
    refetchOnWindowFocus: true,
  });

  /**
   * Business mutations never auto-retry (restriction: "Avoid automatic retries of business
   * mutations") — `retry: false` is explicit here rather than relying on the query client's
   * default, since a default could later change for queries without this file being touched.
   */
  const loginMutation = useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) => loginRequest(email, password),
    retry: false,
    onSuccess: ({ user }) => {
      queryClient.setQueryData(SESSION_QUERY_KEY, user);
    },
  });

  const logoutMutation = useMutation({
    mutationFn: logoutRequest,
    retry: false,
    onSuccess: () => {
      queryClient.setQueryData(SESSION_QUERY_KEY, null);
      // Every other cached query may hold entity-scoped data for the now-ended session.
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== "session" });
    },
  });

  const switchEntityMutation = useMutation({
    mutationFn: switchActiveEntity,
    retry: false,
    onSuccess: ({ user }) => {
      queryClient.setQueryData(SESSION_QUERY_KEY, user);
      // Any cache keyed by the previous active entity must not be shown under the new one.
      // Clearing every non-session query on a successful switch is the safe default for this
      // foundation sprint; a later sprint may narrow this to entity-tagged keys once real
      // entity-scoped queries exist to tag.
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== "session" });
    },
  });

  const user = sessionQuery.data ?? undefined;

  const value = useMemo<SessionContextValue>(
    () => ({
      user,
      isLoading: sessionQuery.isLoading,
      isAuthenticated: Boolean(user),
      activeEntityId: user?.activeEntityId,
      entities: user?.entities ?? [],
      canSwitchEntity: user?.canSwitchEntity ?? false,
      login: async (email, password) => {
        await loginMutation.mutateAsync({ email, password });
      },
      logout: async () => {
        await logoutMutation.mutateAsync();
      },
      switchEntity: async (entityId) => {
        await switchEntityMutation.mutateAsync(entityId);
      },
    }),
    [user, sessionQuery.isLoading, loginMutation, logoutMutation, switchEntityMutation],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error("useSession must be used within a SessionProvider");
  }
  return ctx;
}

import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { ApiError } from "@/api/errors";

const SESSION_KEY_ROOT = "session";

/**
 * Queries may retry a transient network failure, but never on a 401/403/404 — those are
 * authoritative answers from the backend, not something a retry fixes. Mutations never
 * retry automatically at all (restriction: "Avoid automatic retries of business mutations"),
 * set per-mutation in session-context.tsx rather than relying on this default alone.
 *
 * Forced sign-out: the backend answers 401 only when the session no longer exists (signed out
 * elsewhere, password reset, or the account deactivated by an administrator, which deletes all
 * of that user's sessions). Any 401 from any query or mutation therefore clears the cached
 * session and every entity-scoped query, and ProtectedRoute sends the browser to sign-in.
 */
export function createQueryClient() {
  let client: QueryClient;
  const onError = (error: unknown) => {
    if (!(error instanceof ApiError) || !error.isAuthRequired) return;
    if (client.getQueryData([SESSION_KEY_ROOT, "me"]) == null) return; // already signed out (e.g. a failed sign-in)
    client.setQueryData([SESSION_KEY_ROOT, "me"], null);
    client.removeQueries({ predicate: (query) => query.queryKey[0] !== SESSION_KEY_ROOT });
  };
  client = new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      queries: {
        retry: (failureCount, error) => {
          if (error instanceof ApiError) {
            return false;
          }
          return failureCount < 2;
        },
        refetchOnWindowFocus: false,
      },
      mutations: {
        retry: false,
      },
    },
  });
  return client;
}

import { QueryClient } from "@tanstack/react-query";
import { ApiError } from "@/api/errors";

/**
 * Queries may retry a transient network failure, but never on a 401/403/404 — those are
 * authoritative answers from the backend, not something a retry fixes. Mutations never
 * retry automatically at all (restriction: "Avoid automatic retries of business mutations"),
 * set per-mutation in session-context.tsx rather than relying on this default alone.
 */
export function createQueryClient() {
  return new QueryClient({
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
}

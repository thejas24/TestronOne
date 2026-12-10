import { apiRequest } from "./http";

/** GET /api/health — unauthenticated, used only to prove the /api proxy reaches the backend. */
export function fetchHealth(signal?: AbortSignal) {
  return apiRequest<{ ok: boolean }>("/api/health", { signal });
}

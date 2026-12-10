import type { SessionUser } from "@testron/shared";
import { apiRequest } from "./http";

/** Mirrors apps/api/src/routes/auth.ts exactly — no new/invented endpoint. */
export function fetchCurrentUser(signal?: AbortSignal) {
  return apiRequest<{ user: SessionUser }>("/api/auth/me", { signal });
}

export function login(email: string, password: string) {
  return apiRequest<{ user: SessionUser }>("/api/auth/login", {
    method: "POST",
    body: { email, password },
  });
}

export function logout() {
  return apiRequest<{ ok: true }>("/api/auth/logout", { method: "POST" });
}

/**
 * Switches the session's active entity. On rejection (403 — e.g. a revoked grant or an
 * inactive entity, per Sprint 0.2E.2/0.2E.3) the caller must surface the error as-is and must
 * NOT fall back to silently selecting a different entity — matches the backend's own explicit-
 * rejection behavior (requireEntity.ts) and this sprint's restriction against silent substitution.
 */
export function switchActiveEntity(entityId: number) {
  return apiRequest<{ user: SessionUser }>("/api/auth/entity", {
    method: "PATCH",
    body: { entityId },
  });
}

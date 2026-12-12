import type { DashboardStats } from "@testron/shared";
import { apiRequest } from "./http";

/**
 * Mirrors apps/api/src/routes/dashboard.ts's GET / exactly — timezone is required.
 *
 * CRM-P0-SEC (REQ-SEC-01): `entityId` is the caller's own captured intended entity (from
 * `useSession().activeEntityId` at the moment the query was created — see dashboard-page.tsx's
 * queryKey, which is tagged with the same value), not read from any mutable global here. The
 * backend now requires this explicit parameter on every entity-scoped business request; there
 * is no longer a session-default fallback for this route.
 */
export function fetchDashboard(timezone: string, entityId: number, signal?: AbortSignal) {
  return apiRequest<{ dashboard: DashboardStats }>(
    `/api/dashboard?timezone=${encodeURIComponent(timezone)}&entityId=${entityId}`,
    { signal },
  );
}

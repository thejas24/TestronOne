import type { DashboardStats } from "@testron/shared";
import { apiRequest } from "./http";

/** Mirrors apps/api/src/routes/dashboard.ts's GET / exactly — timezone is required. */
export function fetchDashboard(timezone: string, signal?: AbortSignal) {
  return apiRequest<{ dashboard: DashboardStats }>(`/api/dashboard?timezone=${encodeURIComponent(timezone)}`, { signal });
}

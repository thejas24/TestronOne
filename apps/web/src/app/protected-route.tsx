import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";
import { useSession } from "@/context/session-context";
import { LoadingState } from "@/components/ui/empty-state";

/**
 * Client-side convenience only — restores the session from the existing cookie via
 * GET /api/auth/me on refresh, and redirects when there is none. The backend's own
 * requireAuth/requireFreshPassword middleware remains the actual authorization boundary
 * (matches FRONTEND_ARCHITECTURE_PLAN.md section 9) — this never substitutes for it.
 */
export function ProtectedRoute({ children }: { children: ReactNode }) {
  const session = useSession();
  const location = useLocation();

  if (session.isLoading) {
    return <LoadingState label="Restoring session…" />;
  }

  if (!session.isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (session.user?.mustChangePassword && location.pathname !== "/change-password") {
    return <Navigate to="/change-password" replace />;
  }

  return <>{children}</>;
}

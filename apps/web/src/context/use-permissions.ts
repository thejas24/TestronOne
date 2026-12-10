import type { AppModule } from "@testron/shared";
import { userHasModule } from "@testron/shared";
import { useSession } from "./session-context";

/**
 * Client-side convenience only — a UX guard to hide/disable nav and actions a user cannot
 * use. The backend's requireAuth/requireRole/requireModule/requireEntity chain remains the
 * actual authorization boundary; this hook must never be treated as one (matches the
 * architecture plan's routing-guard note, section 9).
 */
export function usePermissions() {
  const { user } = useSession();

  return {
    hasModule: (module: AppModule) => (user ? userHasModule(user, module) : false),
    isSuperAdmin: user?.role === "super_admin",
    role: user?.role,
  };
}

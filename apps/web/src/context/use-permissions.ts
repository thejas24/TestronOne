import type { AppModule, Role } from "@testron/shared";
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

  const hasModule = (module: AppModule) => (user ? userHasModule(user, module) : false);
  return {
    hasModule,
    /** A nav item with `roles` is shown by role alone (SPEC-0019-ADD-001: Masters is admin tier). */
    canSee: (item: { module: AppModule; roles?: readonly Role[]; rolesAndModule?: boolean }) =>
      item.roles ? (user ? item.roles.includes(user.role) && (!item.rolesAndModule || hasModule(item.module)) : false) : hasModule(item.module),
    isSuperAdmin: user?.role === "super_admin",
    role: user?.role,
  };
}

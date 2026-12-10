import type { AppModule } from "@testron/shared";
import { LayoutDashboard, Users, Bell, FileText, BarChart3, Package, UserCog } from "lucide-react";

export type NavItem = {
  label: string;
  path: string;
  module: AppModule;
  icon: typeof LayoutDashboard;
  /** False = page not built yet this sprint — an authorized user still reaches a Coming Soon
   *  placeholder (correction 04: unfinished is not unauthorized), shown with a "Soon" badge,
   *  never as if the module itself worked. */
  implemented: boolean;
  /** Sprint this module is planned for, per FRONTEND_ARCHITECTURE_PLAN.md's sprint-wise
   *  deliverables table — shown on its Coming Soon placeholder. Omitted only for Dashboard,
   *  which is already implemented. */
  plannedPhase?: string;
};

/**
 * One entry per module this project's module-grant system recognizes (@testron/shared's
 * APP_MODULES) — filtered at render time by userHasModule, so a user never sees a nav entry
 * for a module they don't have, implemented or not.
 */
export const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", path: "/", module: "dashboard", icon: LayoutDashboard, implemented: true },
  { label: "Leads", path: "/leads", module: "leads", icon: Users, implemented: false, plannedPhase: "FE-0.3B" },
  { label: "Reminders", path: "/reminders", module: "reminders", icon: Bell, implemented: false, plannedPhase: "FE-0.3B" },
  { label: "Quotations", path: "/quotations", module: "quotations", icon: FileText, implemented: false, plannedPhase: "FE-0.3D" },
  { label: "Reports", path: "/reports", module: "reports", icon: BarChart3, implemented: false, plannedPhase: "FE-0.3E" },
  { label: "Masters", path: "/masters", module: "quotation_sheets", icon: Package, implemented: false, plannedPhase: "FE-0.3C" },
  { label: "Users", path: "/users", module: "users", icon: UserCog, implemented: false, plannedPhase: "FE-0.3C" },
];

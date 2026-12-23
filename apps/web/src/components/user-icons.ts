import {
  BarChart3, Bell, FileSpreadsheet, FileText, LayoutDashboard, Package, Receipt, ShieldCheck, ShieldHalf, UserCog, UserRound, Users,
  type LucideIcon,
} from "lucide-react";
import type { AppModule, Role } from "@testron/shared";

/** One icon per role and per module, shared by the Users page and My Profile (CHG-000052). */
export const ROLE_ICONS: Record<Role, LucideIcon> = { super_admin: ShieldCheck, admin: ShieldHalf, sales: UserRound, billing: Receipt };
export const MODULE_ICONS: Record<AppModule, LucideIcon> = {
  dashboard: LayoutDashboard, leads: Users, reminders: Bell, reports: BarChart3, quotations: FileText, users: UserCog, quotation_sheets: FileSpreadsheet, masters: Package,
};

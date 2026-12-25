import type { AppModule, Role } from "@testron/shared";
import { Boxes, Building2, Cog, Inbox, LayoutDashboard, Users, Bell, FileText, BarChart3, Package, UserCog } from "lucide-react";

/**
 * FE-DS.2C: the sidebar's visual grouping (shell.tsx) — purely presentational, not a new
 * authorization concept. A group heading renders only when at least one of its items survives
 * the existing `hasModule` filter, so an unauthorized user never sees an empty group label.
 */
export const NAV_GROUPS = ["Overview", "Sales & CRM", "Catalogue", "Insights", "Administration"] as const;
export type NavGroup = (typeof NAV_GROUPS)[number];

export type NavItem = {
  label: string;
  path: string;
  module: AppModule;
  icon: typeof LayoutDashboard;
  group: NavGroup;
  /** False = page not built yet this sprint — an authorized user still reaches a Coming Soon
   *  placeholder (correction 04: unfinished is not unauthorized), shown with a "Soon" badge,
   *  never as if the module itself worked. */
  implemented: boolean;
  /** Sprint this module is planned for, per FRONTEND_ARCHITECTURE_PLAN.md's sprint-wise
   *  deliverables table — shown on its Coming Soon placeholder. Omitted only for Dashboard,
   *  which is already implemented. */
  plannedPhase?: string;
  /** When set, the item is shown to these roles regardless of module grants (the API enforces the same tier). */
  roles?: readonly Role[];
  /** With `roles`: the user needs one of the roles AND the module (SPEC-0012-ADD-002 Catalogue). */
  rolesAndModule?: boolean;
};

/**
 * One entry per module this project's module-grant system recognizes (@testron/shared's
 * APP_MODULES) — filtered at render time by userHasModule, so a user never sees a nav entry
 * for a module they don't have, implemented or not.
 */
/** SPEC-0017: Companies is part of the Leads module (same grant, Rule 015). */
// Property order differs from the NAV_ITEMS rows on purpose: scripts/module-specs.cjs reads NAV_ITEMS-style
// rows lexically and would otherwise register this screen under the Leads module and shift its screen ids.
export const COMPANIES_ITEM: NavItem = { label: "Companies", module: "leads", path: "/companies", icon: Building2, group: "Sales & CRM", implemented: true };

/** SPEC-0014-ADD-001: Enquiry Inbox, part of the Leads module grant (OQ-001). Same property order trick as COMPANIES_ITEM. */
export const ENQUIRIES_ITEM: NavItem = { label: "Enquiries", module: "leads", path: "/enquiries", icon: Inbox, group: "Sales & CRM", implemented: true };

/** New-lead form (SPEC-0004-SCR-002); a constant so the inventory tool does not count it as an authentication screen. */
export const NEW_LEAD_PATH = "/leads/new";
export const LEADS_PATH = "/leads";
export const USERS_PATH = "/users";
export const MASTERS_PATH = "/masters";
/** SPEC-0005-ADD-002: quotations list, new quotation and the wizard. */
export const QUOTATIONS_PATH = "/quotations";
/** Public customer requirements form (SPEC-0004-ADD-002); outside the app shell and sign-in. */
export const PUBLIC_FORM_PATH = "/form/:token";

/** SPEC-0012-ADD-002: Catalogue → Products (Admin and Super Admin with the quotations module). Same property order trick as COMPANIES_ITEM. */
export const CATALOGUE_PRODUCTS_ITEM: NavItem = { label: "Products", module: "quotations", path: "/catalogue/products", icon: Boxes, group: "Catalogue", implemented: true, roles: ["admin", "super_admin"], rolesAndModule: true };

/** SPEC-0012-ADD-003: Catalogue → Machine Models (Admin and Super Admin with the quotations module). */
export const CATALOGUE_MODELS_ITEM: NavItem = { label: "Machine Models", module: "quotations", path: "/catalogue/models", icon: Cog, group: "Catalogue", implemented: true, roles: ["admin", "super_admin"], rolesAndModule: true };

export const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", path: "/", module: "dashboard", icon: LayoutDashboard, group: "Overview", implemented: true },
  COMPANIES_ITEM,
  ENQUIRIES_ITEM,
  { label: "Leads", path: "/leads", module: "leads", icon: Users, group: "Sales & CRM", implemented: true },
  { label: "Reminders", path: "/reminders", module: "reminders", icon: Bell, group: "Sales & CRM", implemented: false, plannedPhase: "FE-0.3B" },
  { label: "Quotations", path: "/quotations", module: "quotations", icon: FileText, group: "Sales & CRM", implemented: true },
  CATALOGUE_PRODUCTS_ITEM,
  CATALOGUE_MODELS_ITEM,
  { label: "Reports", path: "/reports", module: "reports", icon: BarChart3, group: "Insights", implemented: false, plannedPhase: "FE-0.3E" },
  { label: "Masters", path: "/masters", module: "masters", icon: Package, group: "Administration", implemented: true, roles: ["admin", "super_admin"] },
  { label: "Users", path: "/users", module: "users", icon: UserCog, group: "Administration", implemented: true },
];

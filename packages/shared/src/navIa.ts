export const USER_ADMIN_TABS = ["accounts", "access"] as const;
export type UserAdminTab = (typeof USER_ADMIN_TABS)[number];

export const USER_ADMIN_TAB_LABELS: Record<UserAdminTab, string> = {
  accounts: "Accounts",
  access: "Access",
};

export function isUserAdminTab(value: string): value is UserAdminTab {
  return (USER_ADMIN_TABS as readonly string[]).includes(value);
}

export const MASTERS_PATHS = [
  "/masters",
  "/quotation-sheets",
  "/products",
  "/entities",
] as const;

export type MastersDestinationId = "quotation_sheets" | "products" | "entities";

export type MastersDestination = {
  id: MastersDestinationId;
  label: string;
  description: string;
  path: string;
  visible: boolean;
};

/** Minimal session fields for nav IA helpers (structurally compatible with SessionUser). */
export type NavIaUser = {
  role: "admin" | "sales" | "billing" | "super_admin";
  modules: readonly string[];
};

function userHasQuotationSheets(user: NavIaUser): boolean {
  return user.role === "super_admin" || user.modules.includes("quotation_sheets");
}

export function canSeeMastersNav(user: NavIaUser): boolean {
  return userHasQuotationSheets(user) || user.role === "super_admin";
}

export function canSeeUsersAccessTab(user: NavIaUser): boolean {
  return user.role === "super_admin";
}

export function isMastersPath(pathname: string): boolean {
  const path = pathname.replace(/\/$/, "") || "/";
  return (MASTERS_PATHS as readonly string[]).includes(path);
}

export function mastersDestinationsForUser(user: NavIaUser): MastersDestination[] {
  const sheetsVisible = userHasQuotationSheets(user);
  const entitiesVisible = user.role === "super_admin";

  return [
    {
      id: "quotation_sheets",
      label: "Quotation sheets",
      description: "Layout templates and heading bindings for quotation PDFs.",
      path: "/quotation-sheets",
      visible: sheetsVisible,
    },
    {
      id: "products",
      label: "Products",
      description: "Entity product catalog for quotation line items.",
      path: "/products",
      visible: sheetsVisible,
    },
    {
      id: "entities",
      label: "Entities",
      description: "Legal entities, defaults, and multi-office settings.",
      path: "/entities",
      visible: entitiesVisible,
    },
  ];
}

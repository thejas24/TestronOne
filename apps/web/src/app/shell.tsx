import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchEnquiryCount } from "@/api/enquiries";
import { Link, Outlet, useLocation, useNavigate } from "react-router";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ChevronDown, ChevronLeft, ChevronRight, KeyRound, LogOut, Menu, Moon, Sun, UserCircle, X } from "lucide-react";
import { ROLE_LABELS } from "@testron/shared";
import { useSession } from "@/context/session-context";
import { usePermissions } from "@/context/use-permissions";
import { useTheme } from "@/context/theme-context";
import { COMPANIES_ITEM, ENQUIRIES_ITEM, NAV_GROUPS, NAV_ITEMS, NEW_LEAD_PATH, type NavItem } from "./nav-config";
import { EntitySelector } from "./entity-selector";
import { StatusBadge } from "@/components/ui/status-badge";
import { Breadcrumb, type BreadcrumbItem } from "@/components/ui/breadcrumb";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";

const DETAIL_LABELS: Record<string, string> = { "/leads": "Lead", "/companies": "Company", "/enquiries": "Enquiry", "/quotations": "Quotation", "/catalogue/models": "Machine Model" };
const DETAIL_QUERY_KEYS: Record<string, string> = { "/leads": "lead", "/companies": "company", "/enquiries": "enquiry" };

/** Reads the record the detail page has already loaded, so the breadcrumb shows e.g. the lead
 *  number instead of a generic "Lead". It only subscribes to the query cache: it must NOT
 *  register a second useQuery observer on the page's key, because a second observer without the
 *  page's queryFn can become the one the query fetches with, and the page then fails to load. */
function useDetailLabel(pathname: string): string | undefined {
  const qc = useQueryClient();
  const [, base, rawId] = pathname.split("/");
  const keyName = DETAIL_QUERY_KEYS[`/${base ?? ""}`];
  const id = Number(rawId);
  const active = keyName !== undefined && Number.isInteger(id) && id > 0;
  const subscribe = useCallback((onChange: () => void) => qc.getQueryCache().subscribe(onChange), [qc]);
  const data = useSyncExternalStore(subscribe, () => (active ? qc.getQueryData([keyName, id]) : undefined)) as
    | { lead?: { leadNumber?: string }; company?: { legalName?: string }; enquiry?: { sourceName?: string } }
    | undefined;
  if (!active) return undefined;
  return data?.lead?.leadNumber ?? data?.company?.legalName ?? data?.enquiry?.sourceName ?? undefined;
}

/** Home > section > page. Detail pages (`/leads/12`) get their section as a link and the
 *  record's own label (lead number, company or enquirer name), never a generic "Page". */
function buildBreadcrumb(pathname: string, detailLabel?: string): BreadcrumbItem[] {
  const home: BreadcrumbItem = { label: "Testron ONE", to: "/" };
  if (pathname === "/profile") return [home, { label: "My Profile" }];
  const sections = [...NAV_ITEMS, COMPANIES_ITEM, ENQUIRIES_ITEM];
  const exact = sections.find((item) => item.path === pathname);
  if (exact) return [home, { label: exact.label }];
  // The longest section path the page sits under, so two-level sections (/catalogue/models/1) match too.
  const section = sections
    .filter((item) => item.path !== "/" && pathname.startsWith(`${item.path}/`))
    .sort((x, y) => y.path.length - x.path.length)[0];
  const base = section?.path ?? "";
  if (!section) return [home, { label: "Page Not Found" }];
  const label = pathname === NEW_LEAD_PATH ? "New lead" : pathname === "/quotations/new" ? "New Quotation" : (detailLabel || DETAIL_LABELS[base] || "Details");
  return [home, { label: section.label, to: section.path }, { label }];
}

// UI preference only (desktop sidebar), never a credential or session value — same pattern as
// theme-context.tsx, separate key so it never collides with it. Deliberately distinct from any
// future temporary mobile-drawer open/closed state, which would not belong in localStorage.
export const SIDEBAR_STORAGE_KEY = "testron-one:sidebar-collapsed";

function readStoredCollapsed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
  } catch {
    // localStorage unavailable (disabled, private-browsing quota, etc.) — fall back to the
    // documented default (expanded) rather than letting the error surface to the user.
    return false;
  }
}

type NavGroupItems = { group: string; items: NavItem[] }[];

/** The grouped nav, shared by the desktop sidebar and the phone/tablet slide-out panel
 *  (SPEC-0009-ADD-001 R1): both get the same permission-filtered items. */
function NavList({ groups, collapsed, pathname, enquiryNew, onNavigate, label = "Primary" }: {
  groups: NavGroupItems; collapsed: boolean; pathname: string; enquiryNew: number; onNavigate?: () => void; label?: string;
}) {
  return (
    <nav aria-label={label} className="flex-1 space-y-3 overflow-y-auto p-2">
      {groups.map(({ group, items }) => (
        <div key={group}>
          {!collapsed ? (
            <p className="px-2 pb-1 text-supporting font-supporting uppercase tracking-wide text-muted-foreground">
              {group}
            </p>
          ) : (
            <div role="separator" aria-label={group} className="mx-2 mb-1 border-t border-border first:mt-0" />
          )}
          <div className="space-y-0.5">
            {items.map((item) => {
              const Icon = item.icon;
              const isActive = item.path === pathname;
              const link = (
                <Link
                  key={item.path}
                  to={item.path}
                  aria-current={isActive ? "page" : undefined}
                  onClick={onNavigate}
                  aria-label={item.label}
                  className={cn(
                    "flex items-center gap-2 rounded-md border-l-2 px-[calc(0.5rem-2px)] py-1.5 text-nav font-nav transition-colors duration-[var(--motion-duration-hover)]",
                    collapsed ? "justify-center" : null,
                    isActive
                      ? "border-primary bg-accent text-brand-foreground"
                      : "border-transparent text-foreground hover:bg-accent/60",
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {!collapsed ? (
                    <span className="flex-1 truncate text-left">{item.label}</span>
                  ) : null}
                  {!collapsed && item.path === "/enquiries" && enquiryNew > 0 ? <StatusBadge tone="info">{enquiryNew} new</StatusBadge> : null}
                  {!collapsed && !item.implemented ? <StatusBadge tone="neutral">Soon</StatusBadge> : null}
                </Link>
              );
              if (!collapsed) return link;
              return (
                <Tooltip key={item.path} delayDuration={300}>
                  <TooltipTrigger asChild>{link}</TooltipTrigger>
                  <TooltipContent side="right">{item.label}</TooltipContent>
                </Tooltip>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

export function Shell() {
  const [collapsed, setCollapsed] = useState(readStoredCollapsed);
  const [logoutOpen, setLogoutOpen] = useState(false);
  // Below 1024 px the sidebar is a slide-out panel (SPEC-0009-ADD-001 R1). Never stored.
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const userMenuTriggerRef = useRef<HTMLButtonElement>(null);
  // Only a cancellation (Escape, backdrop-adjacent close, or the Cancel button) calls this —
  // a confirmed logout navigates to /login instead, where this trigger no longer exists. Focus
  // restoration itself now happens in Dialog's onCloseAutoFocus (see dialog.tsx) via
  // `restoreFocusRef`, not here — Radix's FocusScope was still trapping focus inside the
  // dialog at the moment this handler ran, silently reverting a `.focus()` call made here.
  function cancelLogout() {
    setLogoutOpen(false);
  }
  const session = useSession();
  const { hasModule, canSee } = usePermissions();
  const enquiryCount = useQuery({
    queryKey: ["enquiry-count", session.activeEntityId],
    queryFn: ({ signal }) => fetchEnquiryCount(session.activeEntityId!, signal),
    enabled: session.activeEntityId !== undefined && hasModule("leads"),
    refetchInterval: 60_000,
  });
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(collapsed));
    } catch {
      // Unavailable localStorage degrades to a session-only preference, not an error.
    }
  }, [collapsed]);

  const visibleNav = NAV_ITEMS.filter((item) => canSee(item));
  // FE-DS.2C: purely presentational grouping (nav-config.ts's NAV_GROUPS order) — a group
  // heading renders only when at least one of its items survived the hasModule filter above, so
  // an unauthorized user never sees an empty "Administration" label with nothing under it.
  const groupedNav = NAV_GROUPS.map((group) => ({
    group,
    items: visibleNav.filter((item) => item.group === group),
  })).filter((g) => g.items.length > 0);
  useEffect(() => setMenuOpen(false), [location.pathname]);
  const detailLabel = useDetailLabel(location.pathname);
  const breadcrumbItems = buildBreadcrumb(location.pathname, detailLabel);

  return (
    <div className="flex min-h-screen bg-background">
      <aside
        className={cn(
          "hidden shrink-0 flex-col border-r border-border bg-card transition-[width] lg:flex duration-[var(--motion-duration-dialog)] ease-[var(--motion-ease-decelerate)]",
          collapsed ? "w-14" : "w-56",
        )}
      >
        <div className={cn("flex items-center border-b border-border", collapsed ? "justify-center py-3" : "flex-col gap-1 px-3 py-4")}>
          {collapsed ? (
            <img src="/testron-logo.svg" alt="Testron" className="h-8 w-auto" />
          ) : (
            <>
              {/* 171px: correction 04 increased from 142.5px (20% increase) */}
              <img src="/testron-logo.svg" alt="Testron" className="w-[171px] max-w-full h-auto" />
              <span className="text-nav font-nav text-foreground">Testron ONE</span>
            </>
          )}
        </div>

        <NavList groups={groupedNav} collapsed={collapsed} pathname={location.pathname} enquiryNew={enquiryCount.data?.new ?? 0} />

        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="flex items-center justify-center gap-1.5 border-t border-border p-2 text-nav font-nav text-muted-foreground transition-colors duration-[var(--motion-duration-hover)] hover:bg-accent/60"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" aria-hidden="true" /> : <ChevronLeft className="h-4 w-4" aria-hidden="true" />}
          {!collapsed ? "Collapse" : null}
        </button>
      </aside>

      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        <header className="flex h-12 items-center justify-between gap-2 border-b border-border bg-card px-2 sm:gap-3 sm:px-4">
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            aria-expanded={menuOpen}
            className="rounded-md p-1.5 text-foreground transition-colors duration-[var(--motion-duration-hover)] hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <div className="min-w-0 flex-1 overflow-hidden">
            <div className="hidden sm:block">
              <Breadcrumb items={breadcrumbItems} />
            </div>
            <p className="truncate text-label font-label text-foreground sm:hidden">{breadcrumbItems[breadcrumbItems.length - 1]?.label}</p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            <EntitySelector />

            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
                  className="rounded-md p-1.5 text-muted-foreground transition-colors duration-[var(--motion-duration-hover)] hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {theme === "dark" ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
                </button>
              </TooltipTrigger>
              <TooltipContent>{theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}</TooltipContent>
            </Tooltip>

            <DropdownMenu
              triggerRef={userMenuTriggerRef}
              trigger={
                <span
                  aria-label="Open user menu"
                  className="flex items-center gap-2 rounded-full border border-border bg-card py-1 pl-1 pr-2 text-nav font-nav text-foreground transition-colors duration-[var(--motion-duration-hover)] hover:bg-accent/60 sm:pr-3"
                >
                  <Avatar name={session.user?.name ?? "?"} />
                  <span className="hidden min-w-0 max-w-[10rem] flex-col items-start leading-tight sm:flex">
                    {/* `title` keeps the full name reachable (hover/long-press) when `truncate`
                        visually clips it — confirmed with the "Long name/role" harness fixture. */}
                    <span className="w-full truncate text-label font-label" title={session.user?.name}>
                      {session.user?.name}
                    </span>
                    <span
                      className="w-full truncate text-supporting font-supporting text-muted-foreground"
                      title={session.user ? ROLE_LABELS[session.user.role] : undefined}
                    >
                      {session.user ? ROLE_LABELS[session.user.role] : ""}
                    </span>
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                </span>
              }
            >
              <DropdownMenuItem onSelect={() => navigate("/profile")}>
                <UserCircle className="h-4 w-4" aria-hidden="true" />
                My Profile
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => navigate("/change-password", { state: { from: location.pathname } })}>
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                Change Password
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={() => setLogoutOpen(true)}>
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Log Out
              </DropdownMenuItem>
            </DropdownMenu>
          </div>
        </header>

        <main className="min-w-0 flex-1 p-3 sm:p-6">
          <Outlet />
        </main>
      </div>

      <DialogPrimitive.Root open={menuOpen} onOpenChange={setMenuOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay
            className="fixed inset-0 z-50 bg-black/50 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 lg:hidden"
            style={{ animationDuration: "var(--motion-duration-dialog)" }}
          />
          <DialogPrimitive.Content
            aria-describedby={undefined}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              menuButtonRef.current?.focus();
            }}
            className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r border-border bg-card shadow-lg focus:outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:slide-in-from-left data-[state=closed]:slide-out-to-left lg:hidden"
            style={{ animationDuration: "var(--motion-duration-dialog)" }}
          >
            <div className="flex items-center justify-between border-b border-border px-3 py-3">
              <div className="flex items-center gap-2">
                <img src="/testron-logo.svg" alt="" className="h-8 w-auto" />
                <DialogPrimitive.Title className="text-nav font-nav text-foreground">Testron ONE</DialogPrimitive.Title>
              </div>
              <DialogPrimitive.Close
                aria-label="Close menu"
                className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </DialogPrimitive.Close>
            </div>
            <NavList groups={groupedNav} collapsed={false} pathname={location.pathname} enquiryNew={enquiryCount.data?.new ?? 0} onNavigate={() => setMenuOpen(false)} label="Menu" />
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      <Dialog
        open={logoutOpen}
        onClose={cancelLogout}
        title="Log Out?"
        description="You will need to sign in again to continue."
        restoreFocusRef={userMenuTriggerRef}
      >
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" size="sm" onClick={cancelLogout}>
            Cancel
          </Button>
          <Button variant="destructive" size="sm" onClick={() => session.logout()}>
            Log Out
          </Button>
        </div>
      </Dialog>
    </div>
  );
}

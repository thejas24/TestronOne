import { useEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router";
import { ChevronDown, ChevronLeft, ChevronRight, KeyRound, LogOut, Moon, Sun, UserCircle } from "lucide-react";
import { ROLE_LABELS } from "@testron/shared";
import { useSession } from "@/context/session-context";
import { usePermissions } from "@/context/use-permissions";
import { useTheme } from "@/context/theme-context";
import { NAV_ITEMS } from "./nav-config";
import { EntitySelector } from "./entity-selector";
import { StatusBadge } from "@/components/ui/status-badge";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";

// UI preference only (desktop sidebar), never a credential or session value — same pattern as
// theme-context.tsx, separate key so it never collides with it. Deliberately distinct from any
// future temporary mobile-drawer open/closed state, which would not belong in localStorage.
const SIDEBAR_STORAGE_KEY = "testron-one:sidebar-collapsed";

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

export function Shell() {
  const [collapsed, setCollapsed] = useState(readStoredCollapsed);
  const [logoutOpen, setLogoutOpen] = useState(false);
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
  const { hasModule } = usePermissions();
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

  const visibleNav = NAV_ITEMS.filter((item) => hasModule(item.module));
  const currentNav = NAV_ITEMS.find((item) => item.path === location.pathname);
  const breadcrumbLabel = location.pathname === "/profile" ? "My Profile" : (currentNav?.label ?? "Page");

  return (
    <div className="flex min-h-screen bg-neutral-50">
      <aside
        className={cn(
          "flex flex-col border-r border-neutral-200 bg-neutral-0 transition-[width] duration-150",
          collapsed ? "w-14" : "w-56",
        )}
      >
        <div className={cn("flex items-center border-b border-neutral-200", collapsed ? "justify-center py-3" : "flex-col gap-1 px-3 py-4")}>
          {collapsed ? (
            <img src="/testron-logo.svg" alt="Testron" className="h-8 w-auto" />
          ) : (
            <>
              {/* 171px: correction 04 increased from 142.5px (20% increase) */}
              <img src="/testron-logo.svg" alt="Testron" className="w-[171px] max-w-full h-auto" />
              <span className="text-sm font-semibold text-neutral-800">Testron ONE</span>
            </>
          )}
        </div>

        <nav aria-label="Primary" className="flex-1 space-y-0.5 p-2">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const isActive = item.path === location.pathname;
            const content = (
              <>
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {!collapsed ? (
                  <span className="flex-1 truncate text-left">{item.label}</span>
                ) : null}
                {!collapsed && !item.implemented ? <StatusBadge tone="neutral">Soon</StatusBadge> : null}
              </>
            );
            return (
              <Link
                key={item.path}
                to={item.path}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm",
                  isActive ? "bg-testron-blue-50 text-testron-blue-700" : "text-neutral-800 hover:bg-neutral-100",
                )}
              >
                {content}
              </Link>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="flex items-center justify-center gap-1.5 border-t border-neutral-200 p-2 text-sm text-neutral-600 hover:bg-neutral-100"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" aria-hidden="true" /> : <ChevronLeft className="h-4 w-4" aria-hidden="true" />}
          {!collapsed ? "Collapse" : null}
        </button>
      </aside>

      <div className="flex min-h-screen flex-1 flex-col">
        <header className="flex h-12 items-center justify-between gap-3 border-b border-neutral-200 bg-neutral-0 px-4">
          <div className="min-w-0 flex-1 overflow-hidden">
            <Breadcrumb items={[{ label: "Testron ONE", to: "/" }, { label: breadcrumbLabel }]} />
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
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
                  className="flex items-center gap-2 rounded-full border border-neutral-200 bg-neutral-0 py-1 pl-1 pr-2 text-sm text-neutral-800 hover:bg-neutral-100 sm:pr-3"
                >
                  <Avatar name={session.user?.name ?? "?"} />
                  <span className="hidden flex-col items-start leading-tight sm:flex">
                    <span className="truncate text-xs font-medium">{session.user?.name}</span>
                    <span className="truncate text-[11px] text-neutral-500">
                      {session.user ? ROLE_LABELS[session.user.role] : ""}
                    </span>
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-neutral-500" aria-hidden="true" />
                </span>
              }
            >
              <DropdownMenuItem onSelect={() => navigate("/profile")}>
                <UserCircle className="h-4 w-4" aria-hidden="true" />
                My Profile
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => navigate("/change-password", { state: { from: location.pathname } })}>
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                Change password
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setLogoutOpen(true)}>
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Log out
              </DropdownMenuItem>
            </DropdownMenu>
          </div>
        </header>

        <main className="flex-1 p-6">
          <Outlet />
        </main>
      </div>

      <Dialog
        open={logoutOpen}
        onClose={cancelLogout}
        title="Log out?"
        description="You will need to sign in again to continue."
        restoreFocusRef={userMenuTriggerRef}
      >
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" size="sm" onClick={cancelLogout}>
            Cancel
          </Button>
          <Button variant="destructive" size="sm" onClick={() => session.logout()}>
            Log out
          </Button>
        </div>
      </Dialog>
    </div>
  );
}

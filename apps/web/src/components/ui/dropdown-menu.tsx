/**
 * FE-DS.2B migration (item 9): official Radix `DropdownMenu` primitive replaces the hand-rolled
 * version. Radix provides, natively: full keyboard activation (Enter/Space opens), arrow-key
 * navigation between items, Escape handling, outside-click dismissal, selection-closes-menu
 * (its own `onSelect` already closes after firing — no more manual close-context hack),
 * accessible roles/names, focus restoration to the trigger on close, and correct z-index
 * layering via Portal. Public API (`trigger`, `children`, `align`, `triggerRef` on
 * `DropdownMenu`; `onSelect`, `children`, `disabled` on `DropdownMenuItem`) is unchanged — the
 * one real consumer, shell.tsx's user menu, needs no changes. Entrance/exit animation via
 * `tw-animate-css` + Radix's `Presence`, smooth deceleration only.
 */
import type { ReactNode, RefObject } from "react";
import * as DropdownMenuPrimitive from "@radix-ui/react-dropdown-menu";
import { cn } from "@/lib/cn";

export function DropdownMenu({
  trigger,
  children,
  align = "end",
  triggerRef,
}: {
  trigger: ReactNode;
  children: ReactNode;
  align?: "start" | "end";
  triggerRef?: RefObject<HTMLButtonElement | null>;
}) {
  return (
    <DropdownMenuPrimitive.Root>
      <DropdownMenuPrimitive.Trigger
        ref={triggerRef}
        className="inline-flex items-center gap-1 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {trigger}
      </DropdownMenuPrimitive.Trigger>
      <DropdownMenuPrimitive.Portal>
        <DropdownMenuPrimitive.Content
          align={align}
          sideOffset={4}
          className={cn(
            "z-20 min-w-[12rem] rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-floating",
            "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 data-[state=open]:zoom-in-95 data-[state=closed]:zoom-out-95",
          )}
          style={{ animationDuration: "var(--motion-duration-dropdown)", animationTimingFunction: "var(--motion-ease-decelerate)" }}
        >
          {children}
        </DropdownMenuPrimitive.Content>
      </DropdownMenuPrimitive.Portal>
    </DropdownMenuPrimitive.Root>
  );
}

/** FE-DS.2C: groups the destructive "Log out" item apart from the account-management items
 *  above it (My Profile, Change password) in shell.tsx's user menu. */
export function DropdownMenuSeparator() {
  return <DropdownMenuPrimitive.Separator className="my-1 h-px bg-border" />;
}

export function DropdownMenuItem({
  onSelect,
  children,
  disabled,
  variant = "default",
}: {
  onSelect: () => void;
  children: ReactNode;
  disabled?: boolean;
  /** FE-DS.2C: "destructive" tints the item (e.g. shell.tsx's "Log out") so it reads apart from
   *  ordinary account-management items without needing a separate component or extra prop surface
   *  for just one color — opt-in, default unchanged. */
  variant?: "default" | "destructive";
}) {
  return (
    <DropdownMenuPrimitive.Item
      disabled={disabled}
      onSelect={() => onSelect()}
      className={cn(
        "flex w-full cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-left text-table font-table outline-none transition-colors duration-[var(--motion-duration-hover)] data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50",
        variant === "destructive"
          ? "text-destructive focus:bg-destructive/10 focus:text-destructive"
          : "focus:bg-accent focus:text-accent-foreground",
      )}
    >
      {children}
    </DropdownMenuPrimitive.Item>
  );
}

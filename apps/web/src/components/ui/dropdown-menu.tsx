import { createContext, useContext, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { cn } from "@/lib/cn";

// Lets a DropdownMenuItem close its own menu once selected (correction 06: a selected item,
// e.g. "Log out", left the menu open and rendered behind whatever it triggered next).
const DropdownMenuCloseContext = createContext<() => void>(() => {});

/**
 * Minimal accessible dropdown — no @radix-ui dependency for this foundation sprint (restriction:
 * avoid unnecessary component libraries). Keyboard support: Escape closes and returns focus to
 * the trigger; click-outside closes. If a future sprint needs full roving-tabindex arrow-key
 * menu semantics, reach for @radix-ui/react-dropdown-menu then rather than hand-rolling more of it.
 */
export function DropdownMenu({
  trigger,
  children,
  align = "end",
  triggerRef: externalTriggerRef,
}: {
  trigger: ReactNode;
  children: ReactNode;
  align?: "start" | "end";
  /** Exposes the trigger button so a caller can restore focus to it after something the menu
   *  opened (e.g. a confirmation dialog) is dismissed — the menu item that was clicked is
   *  gone by then, since selecting it closes the menu. */
  triggerRef?: RefObject<HTMLButtonElement | null>;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const ownTriggerRef = useRef<HTMLButtonElement>(null);
  const triggerRef = externalTriggerRef ?? ownTriggerRef;

  useEffect(() => {
    if (!open) return;
    function onClick(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative inline-block">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1"
      >
        {trigger}
      </button>
      {open ? (
        <div
          role="menu"
          className={cn(
            "absolute z-10 mt-1 min-w-[12rem] rounded-md border border-neutral-200 bg-neutral-0 p-1 shadow-lg",
            align === "end" ? "right-0" : "left-0",
          )}
        >
          <DropdownMenuCloseContext.Provider value={() => setOpen(false)}>{children}</DropdownMenuCloseContext.Provider>
        </div>
      ) : null}
    </div>
  );
}

export function DropdownMenuItem({ onSelect, children, disabled }: { onSelect: () => void; children: ReactNode; disabled?: boolean }) {
  const close = useContext(DropdownMenuCloseContext);
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={() => {
        close();
        onSelect();
      }}
      className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm text-neutral-800 hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {children}
    </button>
  );
}

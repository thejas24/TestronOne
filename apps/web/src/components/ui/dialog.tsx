/**
 * FE-DS.2B migration (item 8): the official Radix `Dialog` primitive replaces the native
 * `<dialog>` element, while preserving every Correction 06 behavior Radix provides natively —
 * centered positioning, background-interaction prevention, scroll locking, Escape-to-close,
 * focus trapping and focus restoration to the trigger on close — plus REAL entrance/exit CSS
 * animation (via `tw-animate-css`'s `animate-in`/`animate-out` utilities driven by Radix's own
 * `data-state` attribute and its internal `Presence` component, which keeps the content mounted
 * until its exit animation/transition actually finishes — not transition classes around
 * immediately-unmounted content, the independent-audit-flagged anti-pattern). Smooth
 * deceleration only (`--motion-ease-decelerate`), no overshoot, per the brief. The dark overlay
 * stays a literal `black/50` scrim in both themes (unchanged from correction 06's reasoning: the
 * invertible `neutral-950` token would turn it into a light-grey wash in dark mode). Public API
 * (`open`, `onClose`, `title`, `children`, `className`) is unchanged for existing consumers.
 *
 * FE-DS.2B closure: added an optional `description` prop, rendered via Radix's own
 * `Dialog.Description` and wired to `Content` through its generated `aria-describedby`
 * automatically. When omitted, `aria-describedby` is set to `undefined` explicitly — Radix's own
 * documented way to suppress its "Missing Description" dev-console warning for a dialog that has
 * no supporting text, rather than leaving the warning in place or inventing text that isn't there.
 *
 * SPEC-0009-ADD-002: `size` (sm 384 px, the default and unchanged; md 512 px; lg 768 px) and an
 * optional `footer` that stays pinned at the bottom while the body scrolls. md and lg also get a
 * close button in the header.
 */
import type { ReactNode, RefObject } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  className,
  restoreFocusRef,
  size = "sm",
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Optional supporting text, associated via Radix's own aria-describedby. */
  description?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Who should regain focus once this dialog closes. Needed because Radix's own default
   *  close-autofocus restores focus to whatever was focused right before the dialog opened —
   *  here, a dropdown-menu item ("Log out") that has already unmounted (the dropdown itself
   *  closed first) by the time the dialog closes, so Radix's own restoration target is gone
   *  and focus would otherwise silently fall back to `<body>`. */
  restoreFocusRef?: RefObject<HTMLElement | null>;
  size?: "sm" | "md" | "lg";
  /** Actions pinned below the scrolling body (e.g. Cancel / Save). */
  footer?: ReactNode;
}) {
  const wide = size !== "sm";
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          className="fixed inset-0 z-50 bg-black/50 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0"
          style={{ animationDuration: "var(--motion-duration-dialog)" }}
        />
        <DialogPrimitive.Content
          {...(!description ? { "aria-describedby": undefined } : {})}
          onCloseAutoFocus={(event) => {
            if (restoreFocusRef?.current) {
              event.preventDefault();
              restoreFocusRef.current.focus();
            }
          }}
          className={cn(
            "fixed left-1/2 top-1/2 z-50 flex h-fit max-h-[85vh] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-lg border border-border bg-card shadow-floating",
            size === "lg" ? "max-w-3xl" : size === "md" ? "max-w-lg" : "max-w-sm",
            "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 data-[state=open]:zoom-in-95 data-[state=closed]:zoom-out-95",
            "focus-visible:outline-none",
            className,
          )}
          style={{
            animationDuration: "var(--motion-duration-dialog)",
            animationTimingFunction: "var(--motion-ease-decelerate)",
          }}
        >
          <div className={cn("flex items-start justify-between gap-3 px-5 pt-5", wide && "border-b border-border pb-4")}>
            <div className="min-w-0">
              <DialogPrimitive.Title className={cn("font-card-heading", wide ? "text-base font-semibold text-foreground" : "text-card-heading")}>{title}</DialogPrimitive.Title>
              {description ? (
                <DialogPrimitive.Description className="mt-1 text-table font-table text-muted-foreground">
                  {description}
                </DialogPrimitive.Description>
              ) : null}
            </div>
            {wide ? (
              <DialogPrimitive.Close aria-label="Close" className="rounded-sm p-1 text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <X className="h-4 w-4" aria-hidden="true" />
              </DialogPrimitive.Close>
            ) : null}
          </div>
          <div className={cn("min-h-0 flex-1 overflow-y-auto px-5 pb-5", wide ? "pt-4" : "pt-3")}>{children}</div>
          {footer ? <div className="flex flex-wrap justify-end gap-2 border-t border-border bg-card px-5 py-3">{footer}</div> : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

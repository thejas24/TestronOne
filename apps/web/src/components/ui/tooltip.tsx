/**
 * FE-DS.2B: new shared component — official Radix `Tooltip` primitive. Wired into shell.tsx's
 * icon-only theme-toggle button this sprint (item 9: "icon-only application controls should
 * have accessible names and appropriate tooltips" — it already had an `aria-label`, now also
 * gets a visible tooltip on hover/focus). `TooltipProvider` must wrap the app once (added to
 * `main.tsx`), not per-tooltip, per Radix's own guidance (shared delay timing).
 */
import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import { cn } from "@/lib/cn";

export const TooltipProvider = TooltipPrimitive.Provider;
export const Tooltip = TooltipPrimitive.Root;
export const TooltipTrigger = TooltipPrimitive.Trigger;

export function TooltipContent({
  className,
  sideOffset = 6,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Content>) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        sideOffset={sideOffset}
        className={cn(
          "z-50 rounded-md border border-border bg-popover px-2.5 py-1.5 text-label font-label text-popover-foreground shadow-floating",
          "data-[state=delayed-open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=delayed-open]:fade-in-0 data-[state=delayed-open]:zoom-in-95 data-[state=closed]:zoom-out-95",
          className,
        )}
        style={{ animationDuration: "var(--motion-duration-dropdown)", animationTimingFunction: "var(--motion-ease-decelerate)" }}
        {...props}
      />
    </TooltipPrimitive.Portal>
  );
}

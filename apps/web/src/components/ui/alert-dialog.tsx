/**
 * FE-DS.2B: official Radix `AlertDialog` primitive, added as a new reusable component (not yet
 * wired to an existing call site — shell.tsx's logout confirmation keeps using `Dialog` for now,
 * to avoid an unnecessary breaking change to that already-accepted call site this sprint; a
 * future sprint can switch it to this component, since an "are you sure?" confirmation is
 * semantically an alert dialog, not a plain dialog). Same Correction-06-preserving behavior as
 * `Dialog` (centered, background-interaction prevention, scroll lock, focus trap/restoration),
 * plus genuine enter/exit animation via `tw-animate-css` + Radix's `Presence`. `AlertDialogCancel`
 * composes `Button`'s existing `secondary` variant and `AlertDialogAction` composes `destructive`
 * via `asChild`, so both get the same visible focus ring / press feedback as every other button.
 */
import type { ComponentProps } from "react";
import * as AlertDialogPrimitive from "@radix-ui/react-alert-dialog";
import { cn } from "@/lib/cn";
import { Button } from "./button";

export const AlertDialog = AlertDialogPrimitive.Root;
export const AlertDialogTrigger = AlertDialogPrimitive.Trigger;

export function AlertDialogContent({ className, ...props }: ComponentProps<typeof AlertDialogPrimitive.Content>) {
  return (
    <AlertDialogPrimitive.Portal>
      <AlertDialogPrimitive.Overlay
        className="fixed inset-0 z-50 bg-black/50 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0"
        style={{ animationDuration: "var(--motion-duration-dialog)" }}
      />
      <AlertDialogPrimitive.Content
        className={cn(
          "fixed left-1/2 top-1/2 z-50 h-fit max-h-[85vh] w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-lg border border-border bg-card p-5 shadow-floating focus-visible:outline-none",
          "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 data-[state=open]:zoom-in-95 data-[state=closed]:zoom-out-95",
          className,
        )}
        style={{ animationDuration: "var(--motion-duration-dialog)", animationTimingFunction: "var(--motion-ease-decelerate)" }}
        {...props}
      />
    </AlertDialogPrimitive.Portal>
  );
}

export function AlertDialogTitle({ className, ...props }: ComponentProps<typeof AlertDialogPrimitive.Title>) {
  return <AlertDialogPrimitive.Title className={cn("text-card-heading font-card-heading", className)} {...props} />;
}

export function AlertDialogDescription({ className, ...props }: ComponentProps<typeof AlertDialogPrimitive.Description>) {
  return <AlertDialogPrimitive.Description className={cn("mt-1 text-table font-table text-muted-foreground", className)} {...props} />;
}

export function AlertDialogFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("mt-4 flex justify-end gap-2", className)} {...props} />;
}

export function AlertDialogCancel({ className, ...props }: ComponentProps<typeof AlertDialogPrimitive.Cancel>) {
  return (
    <AlertDialogPrimitive.Cancel asChild>
      <Button variant="secondary" size="sm" className={className} {...props} />
    </AlertDialogPrimitive.Cancel>
  );
}

export function AlertDialogAction({ className, ...props }: ComponentProps<typeof AlertDialogPrimitive.Action>) {
  return (
    <AlertDialogPrimitive.Action asChild>
      <Button variant="destructive" size="sm" className={className} {...props} />
    </AlertDialogPrimitive.Action>
  );
}

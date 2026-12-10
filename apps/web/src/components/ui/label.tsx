/**
 * FE-DS.2B migration: official Radix `Label` primitive (prevents text-selection on double-click,
 * and in conjunction with a Radix form control's `peer` class, supports `peer-disabled` styling)
 * — API-compatible with the previous plain `<label>` (same props, same `htmlFor` usage
 * throughout the app), restyled with semantic tokens.
 */
import type { ComponentProps } from "react";
import * as LabelPrimitive from "@radix-ui/react-label";
import { cn } from "@/lib/cn";

export function Label({ className, ...props }: ComponentProps<typeof LabelPrimitive.Root>) {
  return (
    <LabelPrimitive.Root
      data-slot="label"
      className={cn(
        "text-label font-label text-foreground select-none peer-disabled:cursor-not-allowed peer-disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

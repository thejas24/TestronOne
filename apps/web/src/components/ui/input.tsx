/**
 * FE-DS.2B migration: shadcn/ui New York `Input` structure — semantic tokens, visible
 * focus ring (`focus-visible:ring-2 focus-visible:ring-ring`), readable disabled state,
 * `data-slot` convention. Props/ref API unchanged (forwardRef + all native input attrs),
 * no breaking change to any consumer.
 */
import { forwardRef, type InputHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      data-slot="input"
      className={cn(
        "flex h-9 w-full rounded-md border border-input bg-card px-3 text-table font-table text-foreground shadow-subtle transition-colors duration-[var(--motion-duration-hover)]",
        "placeholder:text-muted-foreground",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-ring",
        "disabled:cursor-not-allowed disabled:opacity-50",
        "aria-invalid:border-destructive aria-invalid:ring-destructive/20",
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = "Input";

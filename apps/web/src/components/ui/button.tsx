/**
 * FE-DS.2B migration: official shadcn/ui New York `Button` structure (Radix `Slot` for
 * `asChild`, `data-slot` attribute, semantic-token classes, visible focus ring, readable
 * disabled state) — adapted to the application's EXISTING variant/size names
 * (primary/secondary/ghost/destructive, sm/md) rather than shadcn's defaults
 * (default/outline/link, sm/default/lg/icon), since every current call site in the app already
 * uses the old names (confirmed via a repo-wide grep before migrating) and renaming them would
 * be an unnecessary breaking change across every consumer. Semantic tokens (bg-primary,
 * bg-destructive, etc.) replace the previous hardcoded testron-blue-600 / status-danger literals.
 */
import type { ButtonHTMLAttributes } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/cn";

const buttonVariants = cva(
  // FE-DS.2B closure: `transition-colors` alone never animated `active:scale-[0.98]` — it
  // doesn't include `transform` as a transitioned property, so the press feedback snapped
  // instantly instead of easing. Listing the exact properties (not `transition-all`, which
  // would also transition layout-affecting properties like `width`/`height` unnecessarily)
  // fixes that while keeping the transition list intentional. The global
  // `prefers-reduced-motion` rule in index.css already collapses any `transition-duration` to
  // ~0, so this needs no separate reduced-motion handling of its own.
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-button font-button transition-[color,background-color,border-color,box-shadow,transform] duration-[var(--motion-duration-press)] ease-[var(--motion-ease-out)] disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:scale-[0.98] [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg]:size-4",
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-foreground shadow-subtle hover:bg-primary/90",
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        destructive: "bg-destructive text-white shadow-subtle hover:bg-destructive/90",
      },
      size: {
        sm: "h-8 px-3 gap-1.5",
        md: "h-9 px-4",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean };

export function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp data-slot="button" className={cn(buttonVariants({ variant, size }), className)} {...props} />
  );
}

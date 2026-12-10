/**
 * FE-DS.2B migration: restyled with semantic tokens (bg-card/border, subtle elevation) and the
 * shadcn `data-slot` convention. Existing `Card`/`CardHeading` API kept exactly as-is (3 real
 * consumers checked via grep: dashboard-page.tsx, dev-design-system-page.tsx) — no breaking
 * change to how either is used, even though shadcn's own Card also offers CardContent/
 * CardFooter/CardAction, which nothing here currently needs.
 */
import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="card"
      className={cn("rounded-lg border border-border bg-card p-4 text-card-foreground shadow-subtle", className)}
      {...props}
    />
  );
}

export function CardHeading({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3 data-slot="card-heading" className={cn("text-card-heading font-card-heading text-muted-foreground", className)} {...props} />
  );
}

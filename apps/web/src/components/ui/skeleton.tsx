/**
 * FE-DS.2B: semantic token (was bg-neutral-100 directly), data-slot convention. Already
 * `aria-hidden` (a loading region's accessible name/busy state belongs on the consumer's
 * wrapping element, e.g. dashboard-page.tsx's `aria-label="Loading dashboard"` container — kept
 * that way rather than duplicating `aria-hidden`/`role="status"` on every individual skeleton
 * bone). `animate-pulse` is a plain CSS animation, already collapsed by the global
 * `prefers-reduced-motion: reduce` rule in index.css — no separate handling needed here.
 */
import { cn } from "@/lib/cn";

export function Skeleton({ className }: { className?: string }) {
  return <div data-slot="skeleton" aria-hidden="true" className={cn("animate-pulse rounded-md bg-muted", className)} />;
}

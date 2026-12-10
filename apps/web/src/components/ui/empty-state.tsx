/**
 * FE-DS.2B migration (item 7): adds two new, fully OPTIONAL props — `illustration` (one of the
 * approved `EmptyStateIllustration` variants, FE-DS.2A's vector-first standard) and `action` (a
 * contextual call-to-action, typically a `<Button>`) — on top of the existing `title`/
 * `description` API. Every existing call site (confirmed via grep: dashboard-page.tsx's 3 usages,
 * all `title`-only or `title`+`description`) keeps working unchanged, since both new props
 * default to absent and render nothing. Restyled with semantic tokens; `LoadingState`'s spinner
 * now uses `border-t-primary` (was the literal `testron-blue-500`) and respects the global
 * reduced-motion rule like every other `animate-*` use in this app (no separate handling needed).
 */
import type { ReactNode } from "react";
import { EmptyStateIllustration, type EmptyStateVariant } from "@/components/illustrations/empty-state-illustration";

export function EmptyState({
  title,
  description,
  illustration,
  action,
}: {
  title: string;
  description?: string;
  illustration?: EmptyStateVariant;
  action?: ReactNode;
}) {
  return (
    <div role="status" className="flex flex-col items-center gap-2 rounded-md border border-dashed border-border p-8 text-center">
      {illustration ? <EmptyStateIllustration variant={illustration} className="h-16 w-16 text-muted-foreground" /> : null}
      <p className="text-card-heading font-card-heading">{title}</p>
      {description ? <p className="text-table font-table text-muted-foreground">{description}</p> : null}
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  );
}

export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className="flex items-center gap-2 p-6 text-table font-table text-muted-foreground">
      <span
        aria-hidden="true"
        className="h-4 w-4 animate-spin rounded-full border-2 border-border border-t-primary"
      />
      {label}
    </div>
  );
}

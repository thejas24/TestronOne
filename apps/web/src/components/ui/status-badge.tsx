/**
 * FE-DS.2B migration (item 6): the production StatusBadge now uses the independent-audit-
 * corrected, theme-aware `success/warning/danger/info/neutral` `-foreground`/`-surface`/
 * `-border` tokens (index.css) instead of the plain `--color-status-*` tokens, which measured
 * 2.70-3.88:1 against the dark card — below WCAG AA 4.5:1. Every tone now clears 4.5:1 in both
 * themes (verified live in-browser; see the delivered evidence ZIP's CONTRAST_VERIFICATION.md
 * equivalent for this migration). Color is never the only indicator: callers already pass a
 * text label as `children` (confirmed via grep — every call site renders a status word, e.g.
 * "New"/"Won"/"Overdue"), and this component itself never renders color alone.
 */
import { cn } from "@/lib/cn";

export type StatusTone = "success" | "warning" | "danger" | "info" | "neutral";

const TONE_CLASSES: Record<StatusTone, string> = {
  success: "bg-success-surface text-success-foreground border-success-border/30",
  warning: "bg-warning-surface text-warning-foreground border-warning-border/30",
  danger: "bg-danger-surface text-danger-foreground border-danger-border/30",
  info: "bg-info-surface text-info-foreground border-info-border/30",
  neutral: "bg-neutral-surface text-neutral-foreground border-neutral-border/30",
};

export function StatusBadge({ tone, children }: { tone: StatusTone; children: React.ReactNode }) {
  return (
    <span
      data-slot="status-badge"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-label font-label",
        TONE_CLASSES[tone],
      )}
    >
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />
      {children}
    </span>
  );
}

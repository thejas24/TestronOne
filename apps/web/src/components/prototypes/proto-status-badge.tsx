/**
 * Design Vision prototype-only status badge. Uses the independent-audit-corrected
 * success/warning/danger/info/neutral foreground+surface+border tokens (index.css), which are
 * verified ≥4.5:1 in both themes — unlike the existing production StatusBadge
 * (components/ui/status-badge.tsx), which still uses the uncorrected --color-status-* tokens.
 * This file is prototype-only scope: it does not replace or migrate the production component.
 */
import { cn } from "@/lib/cn";

export type ProtoTone = "success" | "warning" | "danger" | "info" | "neutral";

const TONE_CLASSES: Record<ProtoTone, string> = {
  success: "bg-success-surface text-success-foreground border-success-border/30",
  warning: "bg-warning-surface text-warning-foreground border-warning-border/30",
  danger: "bg-danger-surface text-danger-foreground border-danger-border/30",
  info: "bg-info-surface text-info-foreground border-info-border/30",
  neutral: "bg-neutral-surface text-neutral-foreground border-neutral-border/30",
};

export function ProtoStatusBadge({ tone, children }: { tone: ProtoTone; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-label font-label",
        TONE_CLASSES[tone],
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
      {children}
    </span>
  );
}

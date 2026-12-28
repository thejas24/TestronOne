import type { LucideIcon } from "lucide-react";
import { Database, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/cn";

/** A notice above the wizard steps, with an optional action button. */
export function Banner({ icon: Icon, tone = "warning", action, children }: { icon: LucideIcon; tone?: "warning" | "danger"; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Card className={cn("flex flex-wrap items-center gap-3 py-3", tone === "danger" ? "border-danger-border/40 bg-danger-surface text-danger-foreground" : "border-warning-border/40 bg-warning-surface text-warning-foreground")}>
      <Icon className="size-4 shrink-0" aria-hidden />
      <p className="min-w-0 flex-1 text-table">{children}</p>
      {action}
    </Card>
  );
}

/** CHG-000086: the masters a draft's own copy no longer matches, with Use Current Masters (any revision). */
export function MastersChangedBanner({ changed, disabled, onUse }: { changed: readonly string[]; disabled?: boolean; onUse: () => void }) {
  if (!changed.length) return null;
  return (
    <Banner icon={Database} action={<Button size="sm" variant="secondary" disabled={disabled} onClick={onUse}><RotateCcw aria-hidden />Use Current Masters</Button>}>
      Masters changed since this draft: {changed.join(" and ")}. This draft keeps its own copy until you use the current masters. Lines you edited stay as you set them.
    </Banner>
  );
}

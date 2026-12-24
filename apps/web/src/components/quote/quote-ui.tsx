import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/cn";

/** Small building blocks shared by the quotation wizard's steps. */

export const textareaClass =
  "w-full rounded-md border border-border bg-card px-3 py-2 text-table text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60";

export type SourceTag = "form" | "you" | "rule" | "tpl" | "man" | "opt" | "edited" | "master" | "company" | "calc";

const TAG_TEXT: Record<SourceTag, string> = {
  form: "From form",
  you: "You enter",
  rule: "Rule",
  tpl: "Template",
  man: "Added by you",
  opt: "Optional",
  edited: "Edited by you",
  master: "From masters",
  company: "From company",
  calc: "Calculated",
};

export function Tag({ kind, children }: { kind: SourceTag; children?: ReactNode }) {
  const mine = kind === "edited" || kind === "man" || kind === "you";
  return (
    <span className={cn("inline-flex shrink-0 items-center rounded px-1.5 py-px text-[11px] font-medium leading-4", mine ? "bg-warning-surface text-warning-foreground" : "bg-info-surface text-info-foreground")}>
      {children ?? TAG_TEXT[kind]}
    </span>
  );
}

/** A labelled field with an optional source tag and hint. */
export function WField({ id, label, tag, hint, children, className }: { id: string; label: string; tag?: SourceTag; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1", className)}>
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id}>{label}</Label>
        {tag ? <Tag kind={tag} /> : null}
      </div>
      {children}
      {hint ? <p className="text-label text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

/** A step's heading and one-line explanation. */
export function StepHead({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children?: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-brand-foreground"><Icon className="size-5" aria-hidden /></span>
      <div className="min-w-0">
        <h2 className="text-base font-semibold text-foreground">{title}</h2>
        {children ? <p className="mt-0.5 text-table text-muted-foreground">{children}</p> : null}
      </div>
    </div>
  );
}

/** A group of options shown as joined buttons (who supplies, price layout...). */
export function Segmented<T extends string>({ label, value, options, onChange, disabled }: { label: string; value: T; options: ReadonlyArray<readonly [T, string, LucideIcon?]>; onChange: (v: T) => void; disabled?: boolean }) {
  return (
    <div role="group" aria-label={label} className="inline-flex w-fit max-w-full flex-wrap rounded-md border border-border bg-muted/40 p-0.5">
      {options.map(([v, text, Icon]) => (
        <button
          key={v}
          type="button"
          disabled={disabled}
          aria-pressed={value === v}
          onClick={() => onChange(v)}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-[5px] px-2.5 py-1 text-label font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
            value === v && "bg-card text-foreground shadow-subtle",
          )}
        >
          {Icon ? <Icon className="size-3.5" aria-hidden /> : null}
          {text}
        </button>
      ))}
    </div>
  );
}

/** A warning or check line (amber), or a passed check (green). */
export function Flag({ ok, icon: Icon, children }: { ok?: boolean; icon: LucideIcon; children: ReactNode }) {
  return (
    <p className={cn("flex items-start gap-2 rounded-md border px-3 py-2 text-table", ok ? "border-success-border/30 bg-success-surface text-success-foreground" : "border-warning-border/30 bg-warning-surface text-warning-foreground")}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span className="min-w-0">{children}</span>
    </p>
  );
}

/** A figure in a small summary row. */
export function Stat({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-2 rounded-md border border-border px-3 py-2">
      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <div className="min-w-0">
        <p className="truncate text-label text-muted-foreground">{label}</p>
        <p className="truncate text-table font-semibold tabular-nums text-foreground">{value}</p>
      </div>
    </div>
  );
}

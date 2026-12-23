import { CheckCircle2, Circle, CircleDashed } from "lucide-react";
import { REQUIREMENT_FORMS, REQUIREMENT_TYPE_LABELS, type RequirementFormDef, type RequirementType, type TypeAnswers } from "@testron/shared";
import { selectClass } from "@/components/company-fields";
import type { StatusTone } from "@/components/ui/status-badge";
import { cn } from "@/lib/cn";
import { percent, sectionDomId, sectionProgress, type Progress } from "./progress";
import { REQUIREMENT_TYPE_ICONS } from "./type-icons";

/**
 * CHG-000043: layout pieces shared by the customer form (public-form-page) and the staff answers
 * page (lead-requirements-page), so the two look and behave the same.
 */

export const REQUIREMENT_STATUS_TONE: Record<string, StatusTone> = { not_sent: "neutral", sent: "info", in_progress: "warning", submitted: "success", revoked: "danger", expired: "danger" };

export function ProgressBar({ label, progress, className }: { label: string; progress: Progress; className?: string }) {
  const value = percent(progress);
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} className={cn("h-2.5 w-full overflow-hidden rounded-full bg-muted", className)}>
      <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${value}%` }} />
    </div>
  );
}

/** One tab per requirement form, with its icon and % answered. */
export function FormTabs({ types, active, progress, onSelect }: {
  types: readonly RequirementType[];
  active: RequirementType;
  progress: Partial<Record<RequirementType, Progress>>;
  onSelect: (t: RequirementType) => void;
}) {
  return (
    <div role="tablist" aria-label="Forms" className="flex flex-wrap gap-2">
      {types.map((t) => {
        const Icon = REQUIREMENT_TYPE_ICONS[t];
        const selected = t === active;
        return (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onSelect(t)}
            className={cn(
              "flex items-center gap-2 rounded-lg border px-3 py-2 text-table transition-colors",
              selected ? "border-primary bg-primary/10 font-semibold text-foreground" : "border-border bg-card hover:bg-muted",
            )}
          >
            <Icon className={cn("size-4", selected ? "text-brand-foreground" : "text-muted-foreground")} aria-hidden />
            {REQUIREMENT_TYPE_LABELS[t]}
            <span className="text-label font-normal text-muted-foreground">{percent(progress[t] ?? { answered: 0, total: 0 })}%</span>
          </button>
        );
      })}
    </div>
  );
}

/** Heading for the open form: its icon and title. */
export function FormTitle({ type }: { type: RequirementType }) {
  const Icon = REQUIREMENT_TYPE_ICONS[type];
  return (
    <h2 className="flex items-center gap-2 text-body font-semibold">
      <span className="flex size-8 items-center justify-center rounded-md bg-primary/10 text-brand-foreground"><Icon className="size-4" aria-hidden /></span>
      {REQUIREMENT_FORMS[type].title}
    </h2>
  );
}

/** Section list for the open form: answered ticks, click to open and jump to a section. A select
 *  on small screens, a sticky list beside the form on wide screens. */
export function SectionNav({ def, answers }: { def: RequirementFormDef; answers: TypeAnswers }) {
  const jump = (sectionId: string) => {
    const el = document.getElementById(sectionDomId(def.code, sectionId)) as HTMLDetailsElement | null;
    if (!el) return;
    if (el.tagName === "DETAILS") el.open = true;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const rows = def.sections.map((section) => ({ section, p: sectionProgress(section, answers) }));
  return (
    <>
      <label className="flex flex-col gap-1 text-label font-medium lg:hidden">
        Go to Section
        <select className={selectClass} value="" onChange={(e) => { if (e.target.value) jump(e.target.value); }}>
          <option value="">Choose a section…</option>
          {rows.map(({ section, p }) => (
            <option key={section.id} value={section.id}>{section.title} ({p.answered}/{p.total})</option>
          ))}
        </select>
      </label>
      <nav aria-label="Sections" className="hidden lg:block">
        <ol className="sticky top-4 flex max-h-[calc(100vh-2rem)] flex-col gap-0.5 overflow-y-auto rounded-lg border border-border bg-card p-2">
          {rows.map(({ section, p }) => {
            const complete = p.total > 0 && p.answered === p.total;
            const started = p.answered > 0;
            const Icon = complete ? CheckCircle2 : started ? CircleDashed : Circle;
            return (
              <li key={section.id}>
                <button type="button" onClick={() => jump(section.id)} className="flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-label hover:bg-muted">
                  <Icon aria-hidden="true" className={`mt-0.5 h-4 w-4 shrink-0 ${complete ? "text-success-foreground" : started ? "text-brand-foreground" : "text-muted-foreground"}`} />
                  <span className="flex-1">
                    {section.title}
                    {section.optional ? <span className="block text-muted-foreground">Optional</span> : null}
                  </span>
                  <span className="shrink-0 text-muted-foreground">{p.answered}/{p.total}</span>
                  <span className="sr-only">{complete ? "complete" : started ? "started" : "not started"}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
}

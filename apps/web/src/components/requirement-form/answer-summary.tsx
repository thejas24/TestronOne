import { CheckCircle2, Circle, CircleDashed, Inbox } from "lucide-react";
import type { AnswerValue, FormField, FormSection, RequirementFormDef, TypeAnswers } from "@testron/shared";
import { sectionDomId, sectionProgress } from "./progress";

type Block = Record<string, AnswerValue>;
type Row = { kind: "heading"; label: string } | { kind: "answer"; field: FormField; value: AnswerValue };

const filled = (value: AnswerValue | undefined): value is AnswerValue => {
  if (value === undefined) return false;
  if (typeof value === "string") return value.trim().length > 0;
  return value.some((item) => (Array.isArray(item) ? item.some((cell) => cell.trim().length > 0) : item.trim().length > 0));
};

/** Answered questions of one block, with a heading shown only when something under it is answered. */
function rowsOf(fields: FormField[], values: Block): Row[] {
  const rows: Row[] = [];
  let heading: string | null = null;
  for (const field of fields) {
    if (field.kind === "heading") { heading = field.label; continue; }
    const value = values[field.id];
    if (!filled(value)) continue;
    if (heading) { rows.push({ kind: "heading", label: heading }); heading = null; }
    rows.push({ kind: "answer", field, value });
  }
  return rows;
}

function AnswerValueView({ field, value }: { field: FormField; value: AnswerValue }) {
  if (field.kind === "table") {
    const columns = field.columns;
    const rows = (value as string[][]).filter((r) => r.some((c) => c.trim()));
    return (
      <div className="overflow-x-auto">
        <table className="w-full min-w-[24rem] text-left text-label">
          <thead><tr>{columns.map((c) => <th key={c} className="border-b border-border px-2 py-1 font-medium text-muted-foreground">{c}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i}>{columns.map((c, j) => <td key={c} className="border-b border-border/60 px-2 py-1">{r[j] || "—"}</td>)}</tr>)}</tbody>
        </table>
      </div>
    );
  }
  if (Array.isArray(value)) return <span>{(value as string[]).join(", ")}</span>;
  return <span className="whitespace-pre-wrap break-words">{value}</span>;
}

function Rows({ rows }: { rows: Row[] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 md:grid-cols-2">
      {rows.map((r, i) => r.kind === "heading" ? (
        <p key={i} className="mt-1 text-label font-semibold uppercase tracking-wide text-muted-foreground md:col-span-2">{r.label}</p>
      ) : (
        <div key={i} className={`min-w-0 ${r.field.kind === "table" || r.field.kind === "textarea" ? "md:col-span-2" : ""}`}>
          <dt className="text-label text-muted-foreground">{r.field.label}</dt>
          <dd className="text-table font-medium text-foreground"><AnswerValueView field={r.field} value={r.value} /></dd>
        </div>
      ))}
    </dl>
  );
}

function SectionSummary({ formCode, section, answers }: { formCode: string; section: FormSection; answers: TypeAnswers }) {
  const p = sectionProgress(section, answers);
  const missing = p.total - p.answered;
  const complete = p.total > 0 && missing === 0;
  const Icon = complete ? CheckCircle2 : p.answered > 0 ? CircleDashed : Circle;
  const tone = complete ? "text-success-foreground" : p.answered > 0 ? "text-brand-foreground" : "text-muted-foreground";
  const blocks = section.repeatable ? ((answers[`@${section.id}`] as Block[] | undefined) ?? []) : [answers as Block];
  const perBlock = blocks.map((b) => rowsOf(section.fields, b));
  const header = (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <Icon className={`size-4 shrink-0 ${tone}`} aria-hidden />
      <h3 className="flex-1 text-table font-semibold">{section.title}</h3>
      {section.optional ? <span className="text-label text-muted-foreground">Optional</span> : null}
      <span className="text-label text-muted-foreground">{p.answered} of {p.total} answered{missing > 0 && p.answered > 0 ? ` · ${missing} not answered` : ""}</span>
    </div>
  );
  if (p.answered === 0) {
    return <section id={sectionDomId(formCode, section.id)} aria-label={section.title} className="scroll-mt-4 rounded-lg border border-dashed border-border px-4 py-2.5 opacity-80">{header}</section>;
  }
  return (
    <section id={sectionDomId(formCode, section.id)} aria-label={section.title} className="scroll-mt-4 rounded-lg border border-border bg-card px-4 py-3 shadow-subtle">
      {header}
      <div className="mt-3 flex flex-col gap-3 border-t border-border pt-3">
        {section.repeatable
          ? perBlock.map((rows, i) => rows.length ? (
            <div key={i} className="rounded-md border border-border/70 p-3">
              <p className="mb-2 text-label font-semibold text-muted-foreground">Item {i + 1}</p>
              <Rows rows={rows} />
            </div>
          ) : null)
          : <Rows rows={perBlock[0] ?? []} />}
      </div>
    </section>
  );
}

/** CHG-000043: read-only summary of one requirement form. Lists only the answered questions;
 *  sections with nothing answered shrink to one line. Text only, never rendered as HTML. */
export function AnswerSummary({ def, answers }: { def: RequirementFormDef; answers: TypeAnswers }) {
  const any = def.sections.some((s) => sectionProgress(s, answers).answered > 0);
  return (
    <div className="flex flex-col gap-3" data-testid="answer-summary">
      {!any ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border px-4 py-8 text-center">
          <Inbox className="size-6 text-muted-foreground" aria-hidden />
          <p className="text-table font-medium">No answers yet</p>
          <p className="text-label text-muted-foreground">The customer has not filled in this form yet. Use Edit Answers to fill it in yourself.</p>
        </div>
      ) : null}
      {def.sections.map((s) => <SectionSummary key={s.id} formCode={def.code} section={s} answers={answers} />)}
    </div>
  );
}

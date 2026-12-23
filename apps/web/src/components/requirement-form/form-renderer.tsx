import { useState } from "react";
import { CheckCircle2, Plus, Trash2 } from "lucide-react";
import { sectionDomId, sectionProgress } from "./progress";
import type { AnswerValue, FormField, FormSection, RequirementFormDef, TypeAnswers } from "@testron/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { selectClass } from "@/components/company-fields";

type Block = Record<string, AnswerValue>;

const textareaClass =
  "min-h-20 w-full rounded-md border border-border bg-card px-3 py-2 text-table text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** SPEC-0004-ADD-002: renders one requirement form. Used by the customer page and the staff card so they cannot drift. Text only: nothing is ever rendered as HTML. */
export function FormRenderer({ def, answers, onChange, readOnly = false }: {
  def: RequirementFormDef;
  answers: TypeAnswers;
  onChange: (next: TypeAnswers) => void;
  readOnly?: boolean;
}) {
  // Opening or closing the <details> elements directly fires their toggle event, which keeps
  // each section's own open state in step (see SectionView's onToggle).
  const setAll = (open: boolean) => (e: React.MouseEvent<HTMLButtonElement>) => {
    const root = e.currentTarget.closest("[data-form-renderer]");
    root?.querySelectorAll("details").forEach((d) => { d.open = open; });
  };
  return (
    <div className="flex flex-col gap-3" data-form-renderer="">
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={setAll(true)}>Expand All</Button>
        <Button type="button" variant="ghost" size="sm" onClick={setAll(false)}>Collapse All</Button>
      </div>
      {def.sections.map((section) => (
        <SectionView key={section.id} formCode={def.code} section={section} answers={answers} onChange={onChange} readOnly={readOnly} />
      ))}
    </div>
  );
}

function SectionView({ formCode, section, answers, onChange, readOnly }: {
  formCode: string; section: FormSection; answers: TypeAnswers; onChange: (next: TypeAnswers) => void; readOnly: boolean;
}) {
  const key = `@${section.id}`;
  const blocks = section.repeatable ? ((answers[key] as Block[] | undefined) ?? [{}]) : [];
  const setBlock = (index: number, next: Block) => {
    const copy = blocks.map((b, i) => (i === index ? next : b));
    onChange({ ...answers, [key]: copy });
  };
  const progress = sectionProgress(section, answers);
  const complete = progress.total > 0 && progress.answered === progress.total;
  // Decided once when the form opens: sections already fully answered start collapsed, so the
  // customer lands on what is left. Never collapsed automatically while someone is typing.
  const [open, setOpen] = useState(() => !section.optional && !complete);
  return (
    <details
      id={sectionDomId(formCode, section.id)}
      className="scroll-mt-4 rounded-lg border border-border bg-card"
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary className="flex cursor-pointer select-none flex-wrap items-center gap-x-2 gap-y-1 px-4 py-3 text-body font-semibold">
        <span className="flex-1">{section.title}</span>
        {section.optional ? <span className="text-label font-normal text-muted-foreground">Optional technical schedule</span> : null}
        <span className={`flex items-center gap-1 text-label font-normal ${complete ? "text-success-foreground" : "text-muted-foreground"}`}>
          {complete ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> : null}
          {progress.answered} of {progress.total} answered
        </span>
      </summary>
      <div className="flex flex-col gap-4 border-t border-border px-4 py-4">
        {section.repeatable ? (
          <>
            {blocks.map((block, index) => (
              <div key={index} className="rounded-md border border-border/70 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-label font-semibold text-muted-foreground">Item {index + 1}</p>
                  {!readOnly && blocks.length > 1 ? (
                    <Button type="button" variant="ghost" size="sm" aria-label={`Remove item ${index + 1}`} onClick={() => onChange({ ...answers, [key]: blocks.filter((_, i) => i !== index) })}>
                      <Trash2 className="h-4 w-4" aria-hidden="true" />Remove
                    </Button>
                  ) : null}
                </div>
                <FieldGrid idPrefix={`${formCode}-${section.id}-${index}`} fields={section.fields} values={block} onChange={(next) => setBlock(index, next)} readOnly={readOnly} />
              </div>
            ))}
            {!readOnly && blocks.length < 50 ? (
              <Button type="button" variant="secondary" size="sm" className="self-start" onClick={() => onChange({ ...answers, [key]: [...blocks, {}] })}>
                <Plus className="h-4 w-4" aria-hidden="true" />Add another item
              </Button>
            ) : null}
          </>
        ) : (
          <FieldGrid
            idPrefix={`${formCode}-${section.id}`}
            fields={section.fields}
            values={answers as Block}
            onChange={(next) => onChange({ ...answers, ...next })}
            readOnly={readOnly}
          />
        )}
      </div>
    </details>
  );
}

function FieldGrid({ idPrefix, fields, values, onChange, readOnly }: {
  idPrefix: string; fields: FormField[]; values: Block; onChange: (next: Block) => void; readOnly: boolean;
}) {
  const set = (id: string, value: AnswerValue) => onChange({ ...values, [id]: value });
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {fields.map((field) => {
        const id = `${idPrefix}-${field.id}`;
        if (field.kind === "heading") {
          return <h4 key={field.id} className="mt-2 text-body font-semibold md:col-span-2">{field.label}</h4>;
        }
        if (field.kind === "checks") {
          const selected = (values[field.id] as string[] | undefined) ?? [];
          return (
            <fieldset key={field.id} className="md:col-span-2">
              {field.label ? <legend className="mb-1 text-label font-medium">{field.label}</legend> : null}
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {field.options.map((option) => (
                  <label key={option} className="flex items-center gap-2 text-table">
                    <input
                      type="checkbox"
                      disabled={readOnly}
                      checked={selected.includes(option)}
                      onChange={(e) => set(field.id, e.target.checked ? [...selected, option] : selected.filter((o) => o !== option))}
                    />
                    {option}
                  </label>
                ))}
              </div>
            </fieldset>
          );
        }
        if (field.kind === "table") {
          const rows = (values[field.id] as string[][] | undefined) ?? [];
          return (
            <div key={field.id} className="overflow-x-auto md:col-span-2">
              <p className="mb-1 text-label font-medium">{field.label}</p>
              <table className="w-full min-w-[40rem] text-table">
                <thead><tr>{field.columns.map((c) => <th key={c} className="px-1 text-left text-label text-muted-foreground">{c}</th>)}</tr></thead>
                <tbody>
                  {Array.from({ length: field.rows }, (_, r) => (
                    <tr key={r}>
                      {field.columns.map((c, col) => (
                        <td key={c} className="p-0.5">
                          <Input
                            aria-label={`${field.label} row ${r + 1} ${c}`}
                            disabled={readOnly}
                            maxLength={500}
                            value={rows[r]?.[col] ?? ""}
                            onChange={(e) => {
                              const next = Array.from({ length: field.rows }, (_, i) => Array.from({ length: field.columns.length }, (_, j) => rows[i]?.[j] ?? ""));
                              next[r]![col] = e.target.value;
                              set(field.id, next);
                            }}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        const value = (values[field.id] as string | undefined) ?? "";
        const wide = field.kind === "textarea";
        return (
          <div key={field.id} className={`flex flex-col gap-1 ${wide ? "md:col-span-2" : ""}`}>
            <label htmlFor={id} className="text-label font-medium">{field.label}</label>
            {field.kind === "textarea" ? (
              <textarea id={id} className={textareaClass} disabled={readOnly} maxLength={10000} value={value} onChange={(e) => set(field.id, e.target.value)} />
            ) : field.kind === "yesno" ? (
              <select id={id} className={selectClass} disabled={readOnly} value={value} onChange={(e) => set(field.id, e.target.value)}>
                <option value="">Select…</option>
                <option value="Yes">Yes</option>
                <option value="No">No</option>
                <option value="N/A">N/A</option>
              </select>
            ) : (
              <Input id={id} disabled={readOnly} maxLength={1000} value={value} onChange={(e) => set(field.id, e.target.value)} />
            )}
          </div>
        );
      })}
    </div>
  );
}

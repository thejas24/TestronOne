/**
 * SPEC-0005-ADD-002 Phase 4: the annexure of requirement answers (POC "Annexure: Requirement
 * Record"). It lists every answered question of the lead's frozen requirement for one part, in the
 * form's own order, as plain text. Empty answers are left out. The pages escape everything.
 */
import { REQUIREMENT_FORMS, type AnswerValue, type FormField, type TypeAnswers } from "../requirementForms.js";
import { REQUIREMENT_OF_PART } from "./formFields.js";
import type { QuotePartType } from "./types.js";

export type AnnexSection = { title: string; rows: Array<[string, string]> };
export type RequirementAnnex = { code: string; revision: string; title: string; sections: AnnexSection[] };

const blank = (v: string) => !v.trim() || /^n\/?a$/i.test(v.trim());

/** One answer as text. Tables become one line per filled row: "Column: value; Column: value". */
function answerText(field: FormField, value: AnswerValue | undefined): string {
  if (value === undefined) return "";
  if (field.kind === "table") {
    const rows = Array.isArray(value) ? (value as unknown[]).filter(Array.isArray) as string[][] : [];
    return rows
      .filter((r) => r.some((c) => String(c ?? "").trim()))
      .map((r) => field.columns.map((c, i) => [c, String(r[i] ?? "").trim()] as const).filter(([, v]) => v).map(([c, v]) => `${c}: ${v}`).join("; "))
      .join("\n");
  }
  if (Array.isArray(value)) return (value as unknown[]).filter((x): x is string => typeof x === "string" && !blank(x)).join(", ");
  return typeof value === "string" && !blank(value) ? value.trim() : "";
}

function rowsOf(fields: readonly FormField[], answers: Record<string, unknown>): Array<[string, string]> {
  const rows: Array<[string, string]> = [];
  for (const f of fields) {
    if (f.kind === "heading") continue;
    const text = answerText(f, answers[f.id] as AnswerValue | undefined);
    // Some tick-box groups have no question text on the form; they still need a label in the table.
    if (text) rows.push([f.label.trim() || (f.kind === "checks" ? "Selected" : "Answer"), text]);
  }
  return rows;
}

/** The answered questions of one part's requirement form, or null when nothing was answered. */
export function requirementAnnex(part: QuotePartType, answers: TypeAnswers | undefined): RequirementAnnex | null {
  if (!answers) return null;
  const def = REQUIREMENT_FORMS[REQUIREMENT_OF_PART[part]];
  const sections: AnnexSection[] = [];
  for (const s of def.sections) {
    if (s.repeatable) {
      const blocks = answers[`@${s.id}`];
      const list = Array.isArray(blocks) ? (blocks as unknown[]).filter((b): b is Record<string, unknown> => !!b && typeof b === "object" && !Array.isArray(b)) : [];
      list.forEach((b, i) => {
        const rows = rowsOf(s.fields, b);
        if (rows.length) sections.push({ title: list.length > 1 ? `${s.title} (item ${i + 1})` : s.title, rows });
      });
    } else {
      const rows = rowsOf(s.fields, answers as Record<string, unknown>);
      if (rows.length) sections.push({ title: s.title, rows });
    }
  }
  return sections.length ? { code: def.code, revision: def.revision, title: def.title, sections } : null;
}

import type { AnswerValue, FormSection, RequirementFormDef, TypeAnswers } from "@testron/shared";

/** Answered / total for one section, one form, or several forms. */
export type Progress = { answered: number; total: number };

const isAnswered = (value: AnswerValue | undefined): boolean => {
  if (value === undefined) return false;
  if (typeof value === "string") return value.trim().length > 0;
  return value.some((item) => (Array.isArray(item) ? item.some((cell) => cell.trim().length > 0) : item.trim().length > 0));
};

/** Every non-heading field is one question. In a repeatable section a question counts as
 *  answered when any of its items has it filled in. */
export function sectionProgress(section: FormSection, answers: TypeAnswers): Progress {
  const questions = section.fields.filter((field) => field.kind !== "heading");
  const blocks = section.repeatable
    ? ((answers[`@${section.id}`] as Array<Record<string, AnswerValue>> | undefined) ?? [])
    : [answers as Record<string, AnswerValue>];
  const answered = questions.filter((field) => blocks.some((block) => isAnswered(block[field.id]))).length;
  return { answered, total: questions.length };
}

/** Optional technical schedules are left out of the totals: they are extra detail, so a
 *  customer who skips them is not shown as unfinished. */
export function formProgress(def: RequirementFormDef, answers: TypeAnswers): Progress {
  return def.sections
    .filter((section) => !section.optional)
    .map((section) => sectionProgress(section, answers))
    .reduce((sum, p) => ({ answered: sum.answered + p.answered, total: sum.total + p.total }), { answered: 0, total: 0 });
}

export const percent = (p: Progress) => (p.total === 0 ? 0 : Math.round((p.answered / p.total) * 100));

/** DOM id of a section's panel, shared by the renderer and the section list. */
export const sectionDomId = (formCode: string, sectionId: string) => `sec-${formCode}-${sectionId}`;

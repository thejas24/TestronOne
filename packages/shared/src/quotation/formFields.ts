/**
 * SPEC-0005-ADD-002: our stored requirement answers -> the TE-QF PDF field names the POC rules read.
 * Our forms (requirementForms.ts) list the same fields as the PDF forms, in the same order: a
 * text, text area or yes/no question is one PDF field, each tick-box option is one, and each
 * table cell is one. So the n-th field of our form is the n-th PDF field. A test locks this.
 * The wizard never reads a PDF: requirements come from the lead (owner decision 2026-12-24).
 */
import { REQUIREMENT_FORMS, type RequirementType, type TypeAnswers, type AnswerValue } from "../requirementForms.js";
import type { QuotePartType } from "./types.js";

export type FormCode = "001" | "002" | "004" | "005";

export const FORM_CODE_OF: Record<RequirementType, FormCode> = { machinery: "001", spares: "002", service: "004", process_rd: "005" };
export const REQUIREMENT_OF_CODE: Record<FormCode, RequirementType> = { "001": "machinery", "002": "spares", "004": "service", "005": "process_rd" };
/** Which quotation part each requirement type becomes. */
export const PART_OF_REQUIREMENT: Record<RequirementType, QuotePartType> = { machinery: "machine", spares: "spares", service: "service", process_rd: "rnd" };
export const REQUIREMENT_OF_PART: Record<QuotePartType, RequirementType> = { machine: "machinery", spares: "spares", service: "service", rnd: "process_rd" };

/** PDF field names in form order, as ranges ("001_1-136" is 001_1 .. 001_136). Generated from the POC's form-fields.js. */
const NAME_RANGES: Record<FormCode, string> = {
  "001": "001_1-136,additional_1_1_0-13,additional_1_2_0-14,additional_1_3_0-12,additional_1_4_0-13,additional_1_5_0-12,additional_1_6_0-13,additional_1_7_0-13,001_137-166",
  "002": "f0001-777",
  "004": "004_1-108,additional_4_1_0-13,additional_4_2_0-13,additional_4_3_0-13,additional_4_4_0-12,additional_4_5_0-11,additional_4_6_0-13,additional_4_7_0-12,additional_4_8_0-13,004_109-138",
  "005": "005_1-114,additional_5_1_0-12,additional_5_2_0-14,additional_5_3_0-13,additional_5_4_0-13,additional_5_5_0-13,additional_5_6_0-12,additional_5_7_0-13,additional_5_8_0-13,additional_5_9_0-13,005_115-144",
};

/** All PDF field names of a form, in order. */
export function pdfFieldNames(code: FormCode): string[] {
  const out: string[] = [];
  for (const token of NAME_RANGES[code].split(",")) {
    const m = /^(.*?)(\d+)-(\d+)$/.exec(token);
    if (!m) {
      out.push(token);
      continue;
    }
    const [, prefix = "", from = "", to = ""] = m;
    for (let n = Number(from); n <= Number(to); n++) out.push(prefix + String(n).padStart(from.length > 1 && from.startsWith("0") ? from.length : 1, "0"));
  }
  return out;
}

/** One PDF field and where its answer lives in our form. */
export type FieldAtom = {
  name: string;
  sectionId: string;
  sectionTitle: string;
  repeatable: boolean;
  fieldId: string;
  kind: "text" | "check" | "cell";
  /** Question label, or the option text for a tick box. */
  label: string;
  option?: string;
  row?: number;
  col?: number;
};

const atomCache = new Map<RequirementType, FieldAtom[]>();

/** Our form flattened to PDF fields, each with its PDF name. Throws if the counts ever differ. */
export function formAtoms(type: RequirementType): FieldAtom[] {
  const cached = atomCache.get(type);
  if (cached) return cached;
  const names = pdfFieldNames(FORM_CODE_OF[type]);
  const atoms: FieldAtom[] = [];
  const at = (a: Omit<FieldAtom, "name">) => atoms.push({ ...a, name: names[atoms.length] ?? "" });
  for (const s of REQUIREMENT_FORMS[type].sections) {
    const base = { sectionId: s.id, sectionTitle: s.title, repeatable: s.repeatable };
    for (const f of s.fields) {
      if (f.kind === "heading") continue;
      if (f.kind === "checks") for (const o of f.options) at({ ...base, fieldId: f.id, kind: "check", label: o, option: o });
      else if (f.kind === "table") for (let r = 0; r < f.rows; r++) f.columns.forEach((c, ci) => at({ ...base, fieldId: f.id, kind: "cell", label: c, row: r, col: ci }));
      else at({ ...base, fieldId: f.id, kind: "text", label: f.label });
    }
  }
  if (atoms.length !== names.length) throw new Error(`Form ${type} has ${atoms.length} fields but TE-QF-${FORM_CODE_OF[type]} has ${names.length}.`);
  atomCache.set(type, atoms);
  return atoms;
}

/** Option text of a tick box, by PDF name (the POC read these labels from the PDF). */
export function checkLabel(type: RequirementType, name: string): string {
  return formAtoms(type).find((a) => a.name === name)?.label ?? "";
}

function cellOf(value: AnswerValue | undefined, row: number, col: number): string {
  return Array.isArray(value) && Array.isArray(value[row]) ? String((value[row] as string[])[col] ?? "") : "";
}

export type FormValues = { code: FormCode; vals: Record<string, string>; notes: string[] };

/**
 * The lead's answers for one requirement type as PDF field values: filled text (trimmed), "Yes"
 * for ticked boxes, nothing for blanks, as the POC's PDF reader gave them. A repeatable section
 * maps its first entry; further entries are listed in `notes` so a person checks them.
 */
export function answersToFormValues(type: RequirementType, answers: TypeAnswers | undefined): FormValues {
  const vals: Record<string, string> = {};
  const notes: string[] = [];
  const a = answers ?? {};
  const blockCount = new Map<string, number>();
  for (const atom of formAtoms(type)) {
    let source: Record<string, unknown> = a;
    if (atom.repeatable) {
      const blocks = a[`@${atom.sectionId}`];
      const list = Array.isArray(blocks) ? (blocks as Array<Record<string, AnswerValue>>) : [];
      blockCount.set(atom.sectionTitle, list.length);
      source = list[0] ?? {};
    }
    const value = source[atom.fieldId] as AnswerValue | undefined;
    let text = "";
    if (atom.kind === "check") text = Array.isArray(value) && (value as unknown[]).includes(atom.option) ? "Yes" : "";
    else if (atom.kind === "cell") text = cellOf(value, atom.row ?? 0, atom.col ?? 0).trim();
    else text = typeof value === "string" ? value.trim() : "";
    if (text) vals[atom.name] = text;
  }
  for (const [title, n] of blockCount) if (n > 1) notes.push(`"${title}" has ${n} entries. The suggestions use the first one only. Check the others in the requirement.`);
  return { code: FORM_CODE_OF[type], vals, notes };
}

/** The reverse: PDF field values -> our stored answers. Used to bring the POC's sample forms into our format. */
export function formValuesToAnswers(type: RequirementType, vals: Record<string, string>): TypeAnswers {
  const out: TypeAnswers = {};
  const blocks = new Map<string, Record<string, AnswerValue>>();
  for (const atom of formAtoms(type)) {
    const value = vals[atom.name];
    if (value === undefined || value === "") continue;
    let target: Record<string, AnswerValue> = out as Record<string, AnswerValue>;
    if (atom.repeatable) {
      const block = blocks.get(atom.sectionId) ?? {};
      blocks.set(atom.sectionId, block);
      target = block;
    }
    if (atom.kind === "check") {
      const list = (target[atom.fieldId] as string[] | undefined) ?? [];
      if (value === "Yes" && atom.option !== undefined) target[atom.fieldId] = [...list, atom.option];
    } else if (atom.kind === "cell") {
      const table = ((target[atom.fieldId] as string[][] | undefined) ?? []).map((r) => [...r]);
      const row = atom.row ?? 0;
      const col = atom.col ?? 0;
      while (table.length <= row) table.push([]);
      const cells = table[row] as string[];
      while (cells.length < col) cells.push("");
      cells[col] = value;
      target[atom.fieldId] = table;
    } else target[atom.fieldId] = value;
  }
  for (const [id, block] of blocks) out[`@${id}`] = [block];
  return out;
}

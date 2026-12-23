import {
  PDFCheckBox,
  PDFDocument,
  PDFDropdown,
  PDFRadioGroup,
  PDFTextField,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFForm,
  type PDFPage,
} from "pdf-lib";
import {
  MAX_REPEAT_BLOCKS,
  MAX_TEXT,
  MAX_TEXTAREA,
  REQUIREMENT_FORMS,
  REQUIREMENT_FORM_DISCLAIMER,
  REQUIREMENT_PDF_REPEAT_COPIES,
  REQUIREMENT_TYPES,
  REQUIREMENT_TYPE_LABELS,
  isRequirementType,
  type AnswerValue,
  type FormField,
  type FormSection,
  type RequirementAnswers,
  type RequirementPdfPreview,
  type RequirementPdfRow,
  type RequirementPdfRowState,
  type RequirementType,
  type TypeAnswers,
} from "@testron/shared";

/**
 * SPEC-0004-ADD-003: the requirements form as a fillable PDF, and reading a filled one back.
 *
 * Field names are hierarchical (one group per form and section, which keeps pdf-lib fast on
 * the 1,300-field spares form): `<type>.<sectionId>.<fieldId>` for a question, `.o<i>` for a
 * checkbox option, `.r<row>c<col>` for a table cell; a repeatable section's copies are
 * `<type>.<sectionId>-item<n>`. A hidden read-only field carries the lead number and form
 * revisions so an upload can be checked against the lead it is applied to.
 *
 * Reading only takes form field values: no script runs, nothing is rendered, no link followed.
 */

export const PDF_META_FIELD = "testron_meta";
const CELL_MAX = 500;
const CHOICE_PLACEHOLDER = "Select";
const YESNO_CHOICES = ["Yes", "No", "N/A"];

type PdfMeta = { v: 1; lead: string; forms: Partial<Record<RequirementType, string>> };

export class RequirementPdfError extends Error {
  constructor(
    message: string,
    readonly status = 422,
  ) {
    super(message);
  }
}

// ---------------------------------------------------------------- names

const sectionBase = (type: RequirementType, sectionId: string) => `${type}.${sectionId}`;
const repeatBase = (type: RequirementType, sectionId: string, block: number) => `${type}.${sectionId}-item${block}`;
const fieldName = (base: string, id: string) => `${base}.${id}`;
const optionName = (base: string, id: string, i: number) => `${base}.${id}.o${i}`;
const cellName = (base: string, id: string, r: number, c: number) => `${base}.${id}.r${r}c${c}`;
const formRef = (type: RequirementType) => `${REQUIREMENT_FORMS[type].code}/${REQUIREMENT_FORMS[type].revision}`;

// ---------------------------------------------------------------- text helpers

/** Standard PDF fonts cover Windows-1252 only; anything else is shown as "?" in the PDF. */
function makeSanitizer(font: PDFFont) {
  const supported = new Set(font.getCharacterSet());
  return (text: string) =>
    Array.from(text.replace(/\r\n?/g, "\n").replace(/\t/g, " "))
      .map((ch) => (ch === "\n" || supported.has(ch.codePointAt(0) ?? 0) ? ch : "?"))
      .join("");
}

/** The same replacement without a font, used to recognise an unchanged pre-filled answer. */
const WIN_ANSI_EXTRA = new Set("€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ".split("").map((c) => c.codePointAt(0)!));
function winAnsi(text: string): string {
  return Array.from(text.replace(/\r\n?/g, "\n").replace(/\t/g, " "))
    .map((ch) => {
      const cp = ch.codePointAt(0) ?? 0;
      return ch === "\n" || (cp >= 0x20 && cp <= 0x7e) || (cp >= 0xa0 && cp <= 0xff) || WIN_ANSI_EXTRA.has(cp) ? ch : "?";
    })
    .join("");
}

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const lines: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) <= width || !line) {
        line = next;
      } else {
        lines.push(line);
        line = word;
      }
    }
    lines.push(line);
  }
  return lines;
}

// ---------------------------------------------------------------- generation

const A4: [number, number] = [595.28, 841.89];
const MARGIN = 40;
const WIDTH = A4[0] - MARGIN * 2;
const INK = rgb(0.12, 0.14, 0.18);
const MUTED = rgb(0.42, 0.45, 0.5);
const BAR = rgb(0.12, 0.23, 0.4);
const FIELD_BG = rgb(0.96, 0.97, 0.99);
const FIELD_BORDER = rgb(0.7, 0.74, 0.8);

class Layout {
  page!: PDFPage;
  y = 0;
  private header = "";
  constructor(
    readonly doc: PDFDocument,
    readonly form: PDFForm,
    readonly font: PDFFont,
    readonly bold: PDFFont,
    readonly clean: (s: string) => string,
  ) {}

  startForm(header: string) {
    this.header = header;
    this.newPage();
  }

  newPage() {
    this.page = this.doc.addPage(A4);
    this.y = A4[1] - MARGIN;
    this.page.drawText(this.clean(this.header), { x: MARGIN, y: this.y, size: 7.5, font: this.font, color: MUTED });
    this.y -= 16;
  }

  ensure(height: number) {
    if (this.y - height < MARGIN + 14) this.newPage();
  }

  paragraph(text: string, opts: { size?: number; bold?: boolean; color?: ReturnType<typeof rgb>; width?: number; gap?: number } = {}) {
    const size = opts.size ?? 9;
    const font = opts.bold ? this.bold : this.font;
    const lines = wrap(this.clean(text), font, size, opts.width ?? WIDTH);
    for (const line of lines) {
      this.ensure(size + 3);
      this.page.drawText(line, { x: MARGIN, y: this.y - size, size, font, color: opts.color ?? INK });
      this.y -= size + 3;
    }
    this.y -= opts.gap ?? 2;
  }

  sectionBar(title: string) {
    this.ensure(48);
    this.y -= 6;
    this.page.drawRectangle({ x: MARGIN, y: this.y - 18, width: WIDTH, height: 18, color: BAR });
    this.page.drawText(this.clean(title), { x: MARGIN + 6, y: this.y - 13, size: 10, font: this.bold, color: rgb(1, 1, 1) });
    this.y -= 26;
  }

  labelLines(label: string, width = WIDTH) {
    return wrap(this.clean(label), this.font, 8.5, width);
  }

  drawLabel(lines: string[], x = MARGIN) {
    for (const line of lines) {
      this.page.drawText(line, { x, y: this.y - 8.5, size: 8.5, font: this.font, color: INK });
      this.y -= 11;
    }
  }

  box() {
    return { backgroundColor: FIELD_BG, borderColor: FIELD_BORDER, borderWidth: 0.6, font: this.font, textColor: INK };
  }
}

function asString(v: AnswerValue | undefined): string {
  return typeof v === "string" ? v : "";
}

function addField(l: Layout, base: string, field: FormField, value: AnswerValue | undefined) {
  const { form, clean } = l;
  switch (field.kind) {
    case "heading": {
      l.ensure(56);
      l.y -= 4;
      l.paragraph(field.label, { size: 9.5, bold: true });
      return;
    }
    case "text": {
      // Label on the left, box on the right: keeps the long forms to a reasonable page count.
      const labelW = 190;
      const lines = l.labelLines(field.label, labelW);
      const rowH = Math.max(lines.length * 11, 16);
      l.ensure(rowH + 6);
      const top = l.y;
      l.drawLabel(lines);
      const tf = form.createTextField(fieldName(base, field.id));
      tf.setMaxLength(MAX_TEXT);
      const text = clean(asString(value));
      if (text) tf.setText(text);
      tf.addToPage(l.page, { x: MARGIN + labelW + 10, y: top - 16, width: WIDTH - labelW - 10, height: 16, ...l.box() });
      tf.setFontSize(9);
      l.y = top - rowH - 6;
      return;
    }
    case "textarea": {
      const lines = l.labelLines(field.label);
      const h = 50;
      l.ensure(lines.length * 11 + h + 8);
      l.drawLabel(lines);
      const tf = form.createTextField(fieldName(base, field.id));
      tf.enableMultiline();
      tf.setMaxLength(MAX_TEXTAREA);
      const text = clean(asString(value));
      if (text) tf.setText(text);
      tf.addToPage(l.page, { x: MARGIN, y: l.y - h - 1, width: WIDTH, height: h, ...l.box() });
      tf.setFontSize(9);
      l.y -= h + 8;
      return;
    }
    case "yesno": {
      const lines = l.labelLines(field.label, WIDTH - 120);
      const h = Math.max(lines.length * 11, 16);
      l.ensure(h + 8);
      const top = l.y;
      l.drawLabel(lines);
      const dd = form.createDropdown(fieldName(base, field.id));
      dd.addOptions([CHOICE_PLACEHOLDER, ...YESNO_CHOICES]);
      const current = asString(value);
      dd.select(YESNO_CHOICES.includes(current) ? current : CHOICE_PLACEHOLDER);
      dd.addToPage(l.page, { x: MARGIN + WIDTH - 110, y: top - 16, width: 110, height: 15, ...l.box() });
      dd.setFontSize(8.5);
      l.y = top - h - 8;
      return;
    }
    case "checks": {
      if (field.label) {
        const lines = l.labelLines(field.label);
        l.ensure(lines.length * 11 + 16);
        l.drawLabel(lines);
      }
      const selected = Array.isArray(value) ? (value as string[]) : [];
      const cols = field.options.every((o) => o.length <= 28) ? 3 : 2;
      const colW = WIDTH / cols;
      for (let i = 0; i < field.options.length; i += cols) {
        const row = field.options.slice(i, i + cols);
        const wrapped = row.map((o) => wrap(clean(o), l.font, 8.5, colW - 18));
        const h = Math.max(...wrapped.map((w) => w.length)) * 10.5 + 3;
        l.ensure(h);
        row.forEach((option, j) => {
          const index = i + j;
          const x = MARGIN + j * colW;
          const cb = form.createCheckBox(optionName(base, field.id, index));
          cb.addToPage(l.page, { x, y: l.y - 10, width: 9, height: 9, backgroundColor: FIELD_BG, borderColor: FIELD_BORDER, borderWidth: 0.6, textColor: INK });
          if (selected.includes(option)) cb.check();
          wrapped[j]!.forEach((line, k) => {
            l.page.drawText(line, { x: x + 13, y: l.y - 8.5 - k * 10.5, size: 8.5, font: l.font, color: INK });
          });
        });
        l.y -= h;
      }
      l.y -= 5;
      return;
    }
    case "table": {
      const table = Array.isArray(value) ? (value as string[][]) : [];
      const colW = WIDTH / field.columns.length;
      const heads = field.columns.map((c) => wrap(clean(c), l.bold, 7.5, colW - 4));
      const headH = Math.max(...heads.map((h) => h.length)) * 9 + 3;
      const lines = field.label ? l.labelLines(field.label) : [];
      l.ensure(lines.length * 11 + headH + 16 * 2);
      l.drawLabel(lines);
      const drawHead = () => {
        heads.forEach((h, c) => h.forEach((line, k) => l.page.drawText(line, { x: MARGIN + c * colW + 2, y: l.y - 7.5 - k * 9, size: 7.5, font: l.bold, color: MUTED })));
        l.y -= headH;
      };
      drawHead();
      for (let r = 0; r < field.rows; r += 1) {
        if (l.y - 16 < MARGIN + 14) {
          l.newPage();
          drawHead();
        }
        for (let c = 0; c < field.columns.length; c += 1) {
          const tf = form.createTextField(cellName(base, field.id, r, c));
          tf.setMaxLength(CELL_MAX);
          const text = clean(table[r]?.[c] ?? "");
          if (text) tf.setText(text);
          tf.addToPage(l.page, { x: MARGIN + c * colW, y: l.y - 15, width: colW, height: 15, ...l.box() });
          tf.setFontSize(7.5);
        }
        l.y -= 15;
      }
      l.y -= 8;
      return;
    }
  }
}

export type RequirementPdfInput = {
  leadNumber: string;
  companyName: string;
  types: RequirementType[];
  /** Current answers per type (already pre-filled where nothing was answered). */
  answers: RequirementAnswers;
};

export async function generateRequirementPdf(input: RequirementPdfInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`Requirements ${input.leadNumber}`);
  doc.setAuthor("Testron Engineering");
  doc.setCreator("Testron ONE");
  doc.setProducer("Testron ONE");
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const form = doc.getForm();
  const clean = makeSanitizer(font);
  const l = new Layout(doc, form, font, bold, clean);
  const meta: PdfMeta = { v: 1, lead: input.leadNumber, forms: Object.fromEntries(input.types.map((t) => [t, formRef(t)])) };

  for (const [index, type] of input.types.entries()) {
    const def = REQUIREMENT_FORMS[type];
    const answers = (input.answers[type] ?? {}) as TypeAnswers;
    l.startForm(`Testron Engineering  |  ${def.code} Rev ${def.revision}  |  ${def.title}  |  Lead ${input.leadNumber}`);
    if (index === 0) {
      const tf = form.createTextField(PDF_META_FIELD);
      tf.setText(JSON.stringify(meta));
      tf.addToPage(l.page, { x: 0, y: 0, width: 1, height: 1, hidden: true, borderWidth: 0 });
      tf.enableReadOnly();
    }
    l.paragraph(def.title, { size: 15, bold: true, gap: 2 });
    l.paragraph(`${def.code}  Rev ${def.revision}   |   ${input.companyName}   |   Our reference ${input.leadNumber}`, { size: 9, color: MUTED, gap: 6 });
    l.paragraph(
      "Please fill in the fields in this PDF with any PDF reader (Adobe Acrobat Reader, Microsoft Edge, Chrome, Preview), save the file and email it back to us. Please do not print and scan it: we read the filled-in fields directly. Leave a question empty if it does not apply. Sections marked optional can be skipped.",
      { size: 8.5, color: MUTED, gap: 4 },
    );
    for (const sec of def.sections) {
      l.sectionBar(sec.optional ? `${sec.title} (optional)` : sec.title);
      if (sec.repeatable) {
        const blocks = (answers[`@${sec.id}`] as Array<Record<string, AnswerValue>> | undefined) ?? [];
        l.paragraph(`Space for ${REQUIREMENT_PDF_REPEAT_COPIES} items below. For more items, please email the details or ask us for the online form.`, { size: 8, color: MUTED });
        for (let b = 1; b <= REQUIREMENT_PDF_REPEAT_COPIES; b += 1) {
          l.ensure(40);
          l.paragraph(`Item ${b}`, { size: 9.5, bold: true, color: BAR });
          const block = blocks[b - 1] ?? {};
          for (const field of sec.fields) addField(l, repeatBase(type, sec.id, b), field, block[field.id]);
        }
      } else {
        for (const field of sec.fields) addField(l, sectionBase(type, sec.id), field, answers[field.id] as AnswerValue | undefined);
      }
    }
    l.y -= 6;
    l.paragraph(REQUIREMENT_FORM_DISCLAIMER, { size: 7.5, color: MUTED });
  }

  const pages = doc.getPages();
  pages.forEach((page, i) => {
    page.drawText(`Page ${i + 1} of ${pages.length}`, { x: A4[0] - MARGIN - 60, y: MARGIN - 18, size: 7.5, font, color: MUTED });
  });
  form.updateFieldAppearances(font);
  // pdf-lib yields to the event loop every 50 objects by default, which costs seconds on a large form.
  return doc.save({ updateFieldAppearances: false, objectsPerTick: 1000 });
}

// ---------------------------------------------------------------- reading

export type PdfFieldValue = string | boolean;

export type ReadPdf = { meta: PdfMeta | null; values: Map<string, PdfFieldValue> };

export async function readRequirementPdf(bytes: Uint8Array): Promise<ReadPdf> {
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(bytes, { updateMetadata: false, parseSpeed: 1000 });
  } catch (cause) {
    const name = cause instanceof Error ? cause.name : "";
    throw new RequirementPdfError(
      name === "EncryptedPDFError" ? "This PDF is password-protected. Ask the customer to send it without a password." : "This file could not be read as a PDF.",
    );
  }
  const values = new Map<string, PdfFieldValue>();
  let fields: ReturnType<PDFForm["getFields"]>;
  try {
    fields = doc.getForm().getFields();
  } catch {
    throw new RequirementPdfError("The form fields in this PDF could not be read.");
  }
  for (const field of fields) {
    const name = field.getName();
    try {
      if (field instanceof PDFTextField) values.set(name, field.getText() ?? "");
      else if (field instanceof PDFCheckBox) values.set(name, field.isChecked());
      else if (field instanceof PDFDropdown) values.set(name, field.getSelected()[0] ?? "");
      else if (field instanceof PDFRadioGroup) values.set(name, field.getSelected() ?? "");
    } catch {
      values.set(name, "");
    }
  }
  let meta: PdfMeta | null = null;
  const rawMeta = values.get(PDF_META_FIELD);
  values.delete(PDF_META_FIELD);
  if (typeof rawMeta === "string") {
    try {
      const parsed = JSON.parse(rawMeta) as Partial<PdfMeta>;
      if (parsed && parsed.v === 1 && typeof parsed.lead === "string" && parsed.forms && typeof parsed.forms === "object") meta = parsed as PdfMeta;
    } catch {
      meta = null;
    }
  }
  return { meta, values };
}

// ---------------------------------------------------------------- interpreting

type Interpreted = {
  answers: RequirementAnswers;
  unknownFields: string[];
  skipped: Array<{ label: string; reason: string }>;
  ignoredTypes: RequirementType[];
};

function shortLabel(field: FormField) {
  return field.label || (field.kind === "checks" ? field.options.slice(0, 2).join(" / ") : field.id);
}

/** Turns PDF field values into answers for the lead's ticked forms. Empty answers are left out. */
export function interpretPdfValues(values: Map<string, PdfFieldValue>, allowedTypes: readonly RequirementType[]): Interpreted {
  const remaining = new Map(values);
  const answers: RequirementAnswers = {};
  const skipped: Interpreted["skipped"] = [];
  const ignored = new Set<RequirementType>();

  const take = (name: string) => {
    const v = remaining.get(name);
    remaining.delete(name);
    return v;
  };
  const takeText = (name: string) => {
    const v = take(name);
    return typeof v === "string" ? v.replace(/\r\n?/g, "\n") : "";
  };

  const readField = (base: string, field: FormField, where: string): AnswerValue | undefined => {
    const label = `${where}${shortLabel(field)}`;
    switch (field.kind) {
      case "heading":
        return undefined;
      case "text":
      case "textarea": {
        const v = takeText(fieldName(base, field.id));
        if (!v.trim()) return undefined;
        const max = field.kind === "text" ? MAX_TEXT : MAX_TEXTAREA;
        if (v.length > max) {
          skipped.push({ label, reason: `Longer than ${max} characters` });
          return undefined;
        }
        return v.trim();
      }
      case "yesno": {
        const v = takeText(fieldName(base, field.id)).trim();
        if (!v || v === CHOICE_PLACEHOLDER) return undefined;
        if (!YESNO_CHOICES.includes(v)) {
          skipped.push({ label, reason: `"${v.slice(0, 40)}" is not Yes, No or N/A` });
          return undefined;
        }
        return v;
      }
      case "checks": {
        const picked = field.options.filter((_o, i) => take(optionName(base, field.id, i)) === true);
        return picked.length ? picked : undefined;
      }
      case "table": {
        const rows: string[][] = [];
        for (let r = 0; r < field.rows; r += 1) {
          const row = field.columns.map((_c, c) => {
            const v = takeText(cellName(base, field.id, r, c)).trim();
            if (v.length > CELL_MAX) {
              skipped.push({ label: `${label}, row ${r + 1}`, reason: `A cell is longer than ${CELL_MAX} characters` });
              return "";
            }
            return v;
          });
          rows.push(row);
        }
        while (rows.length && rows[rows.length - 1]!.every((c) => !c)) rows.pop();
        return rows.length ? rows : undefined;
      }
    }
  };

  for (const type of REQUIREMENT_TYPES) {
    const prefix = `${type}.`;
    const present = [...remaining.keys()].some((k) => k.startsWith(prefix));
    if (!present) continue;
    if (!allowedTypes.includes(type)) {
      const hasValue = [...remaining.entries()].some(([k, v]) => k.startsWith(prefix) && (v === true || (typeof v === "string" && v.trim() && v !== CHOICE_PLACEHOLDER)));
      for (const k of [...remaining.keys()]) if (k.startsWith(prefix)) remaining.delete(k);
      if (hasValue) ignored.add(type);
      continue;
    }
    const def = REQUIREMENT_FORMS[type];
    const typed: TypeAnswers = {};
    for (const sec of def.sections) {
      if (sec.repeatable) {
        const marker = `${type}.${sec.id}-item`;
        const numbers = new Set<number>();
        for (const k of remaining.keys()) {
          if (!k.startsWith(marker)) continue;
          const n = Number(k.slice(marker.length).split(".")[0]);
          if (Number.isInteger(n) && n >= 1 && n <= MAX_REPEAT_BLOCKS) numbers.add(n);
        }
        const max = Math.max(0, ...numbers);
        const blocks: Array<Record<string, AnswerValue>> = [];
        for (let b = 1; b <= max; b += 1) {
          const block: Record<string, AnswerValue> = {};
          for (const field of sec.fields) {
            const v = readField(repeatBase(type, sec.id, b), field, `Item ${b}: `);
            if (v !== undefined) block[field.id] = v;
          }
          blocks.push(block);
        }
        while (blocks.length && Object.keys(blocks[blocks.length - 1]!).length === 0) blocks.pop();
        if (blocks.length) typed[`@${sec.id}`] = blocks;
      } else {
        for (const field of sec.fields) {
          const v = readField(sectionBase(type, sec.id), field, "");
          if (v !== undefined) typed[field.id] = v;
        }
      }
    }
    if (Object.keys(typed).length) answers[type] = typed;
  }

  return { answers, unknownFields: [...remaining.keys()].sort().slice(0, 100), skipped, ignoredTypes: [...ignored] };
}

// ---------------------------------------------------------------- comparing and merging

function isEmpty(v: AnswerValue | undefined): boolean {
  if (v === undefined) return true;
  if (typeof v === "string") return v.trim() === "";
  if (v.length === 0) return true;
  return (v as unknown[]).every((x) => (Array.isArray(x) ? x.every((c) => !String(c).trim()) : !String(x).trim()));
}

function canonical(v: AnswerValue | undefined, ansi = false): string {
  const s = (x: string) => (ansi ? winAnsi(x) : x).replace(/\r\n?/g, "\n").trim();
  if (v === undefined) return "";
  if (typeof v === "string") return s(v);
  if (v.every((x) => typeof x === "string")) return JSON.stringify((v as string[]).map(s));
  const rows = (v as string[][]).map((r) => r.map(s));
  while (rows.length && rows[rows.length - 1]!.every((c) => !c)) rows.pop();
  return JSON.stringify(rows.map((r) => { const c = [...r]; while (c.length && !c[c.length - 1]) c.pop(); return c; }));
}

function display(field: FormField, v: AnswerValue | undefined): string {
  if (isEmpty(v)) return "";
  let text: string;
  if (typeof v === "string") text = v;
  else if (field.kind === "table") text = (v as string[][]).filter((r) => r.some((c) => c.trim())).map((r) => r.filter(Boolean).join(" / ")).join("; ");
  else text = (v as string[]).join(", ");
  return text.length > 300 ? `${text.slice(0, 297)}...` : text;
}

function stateOf(current: AnswerValue | undefined, incoming: AnswerValue): RequirementPdfRowState {
  if (isEmpty(current)) return "new";
  const inc = canonical(incoming);
  return inc === canonical(current) || inc === canonical(current, true) ? "same" : "different";
}

type Unit = { section: FormSection; field: FormField; block: number | null };

/**
 * Compares the PDF answers with the current answers, question by question (for a repeatable
 * section, item by item). With `replace` false only empty questions are filled.
 */
export function mergePdfAnswers(current: RequirementAnswers, incoming: RequirementAnswers, replace: boolean) {
  const rows: RequirementPdfRow[] = [];
  const merged: RequirementAnswers = {};
  for (const type of REQUIREMENT_TYPES) {
    const inc = incoming[type];
    if (!inc) continue;
    const def = REQUIREMENT_FORMS[type];
    const cur = (current[type] ?? {}) as TypeAnswers;
    const out: TypeAnswers = { ...cur };
    let changed = false;
    const units: Unit[] = [];
    for (const section of def.sections) for (const field of section.fields) if (field.kind !== "heading") units.push({ section, field, block: null });

    for (const { section, field } of units) {
      if (section.repeatable) continue;
      const value = inc[field.id] as AnswerValue | undefined;
      if (value === undefined) continue;
      const before = cur[field.id] as AnswerValue | undefined;
      const state = stateOf(before, value);
      rows.push({ type, section: section.title, label: shortLabel(field), current: display(field, before), incoming: display(field, value), state });
      if (state === "new" || (state === "different" && replace)) {
        out[field.id] = value;
        changed = true;
      }
    }
    for (const section of def.sections) {
      if (!section.repeatable) continue;
      const key = `@${section.id}`;
      const incBlocks = inc[key] as Array<Record<string, AnswerValue>> | undefined;
      if (!incBlocks?.length) continue;
      const curBlocks = (cur[key] as Array<Record<string, AnswerValue>> | undefined) ?? [];
      const outBlocks = curBlocks.map((b) => ({ ...b }));
      incBlocks.forEach((block, i) => {
        const target = outBlocks[i] ?? {};
        for (const field of section.fields) {
          const value = block[field.id];
          if (field.kind === "heading" || value === undefined) continue;
          const before = curBlocks[i]?.[field.id];
          const state = stateOf(before, value);
          rows.push({ type, section: section.title, label: `Item ${i + 1}: ${shortLabel(field)}`, current: display(field, before), incoming: display(field, value), state });
          if (state === "new" || (state === "different" && replace)) {
            target[field.id] = value;
            changed = true;
          }
        }
        while (outBlocks.length < i) outBlocks.push({});
        outBlocks[i] = target;
      });
      out[key] = outBlocks;
    }
    if (changed) merged[type] = out;
  }
  const counts: Record<RequirementPdfRowState, number> = { new: 0, same: 0, different: 0 };
  for (const r of rows) counts[r.state] += 1;
  return { rows, counts, merged };
}

/** Checks that the PDF belongs to this lead and was generated by the app. */
export function checkPdfMeta(read: ReadPdf, leadNumber: string): string[] {
  if (read.values.size === 0 && !read.meta) {
    throw new RequirementPdfError("No form fields were found in this PDF. If it was printed and scanned, or is an older form, upload it to Documents and enter the answers by hand.");
  }
  if (!read.meta) {
    throw new RequirementPdfError("This PDF was not made by Testron ONE. Only the PDF downloaded from this lead can be read automatically. Upload it to Documents and enter the answers by hand.");
  }
  if (read.meta.lead !== leadNumber) {
    throw new RequirementPdfError(`This PDF was made for lead ${read.meta.lead.slice(0, 40)}, not ${leadNumber}. Upload it on that lead instead.`, 409);
  }
  const warnings: string[] = [];
  for (const [type, ref] of Object.entries(read.meta.forms)) {
    if (isRequirementType(type) && ref !== formRef(type)) {
      warnings.push(`The ${REQUIREMENT_TYPE_LABELS[type]} form in this PDF is ${String(ref).slice(0, 30)}; the current form is ${formRef(type)}. Questions that no longer exist are listed as not recognised.`);
    }
  }
  return warnings;
}

export function buildPreview(fileName: string, current: RequirementAnswers, read: ReadPdf, allowedTypes: readonly RequirementType[], warnings: string[]): RequirementPdfPreview {
  const interpreted = interpretPdfValues(read.values, allowedTypes);
  const { rows, counts } = mergePdfAnswers(current, interpreted.answers, false);
  return {
    fileName,
    rows,
    counts,
    unknownFields: interpreted.unknownFields,
    skipped: interpreted.skipped,
    ignoredTypes: interpreted.ignoredTypes,
    warnings,
    alreadyUploaded: null,
  };
}

/**
 * SPEC-0019-ADD-004 / SPEC-0005-ADD-002: quotation masters per issuing entity. Each kind is a
 * record of fields; a "rows" field holds a list (signatories, models, clauses...). Every value is
 * text (numbers as decimal text, as the engine uses them), so one generic editor and one
 * validator serve every kind. Stored versioned and insert-only (QuoteMasterVersion).
 */
import { DEFAULT_TAX_SETTINGS, type TaxSettings } from "./quoteTax.js";
import { DEFAULT_CHARGES, type QuoteCharge } from "./combine.js";
import type { MachineModel } from "./document.js";
import { BARREL_BEHAVIOURS, DEFAULT_BARREL_RULES, reservedBarrelTypeName, DEFAULT_RULE_TABLES, MATERIAL_KINDS, MATERIAL_KIND_LABELS, MATERIALS, materialName, type MaterialKind } from "./rules.js";
import type { BarrelType, MaterialLists, RuleMasters, RuleTables } from "./types.js";
import { incotermRows } from "./incoterms.js";

export const QUOTE_MASTER_KINDS = ["company", "bank", "signatories", "machine_models", "component_makes", "clauses", "charges", "tax", "rules", "materials", "incoterms"] as const;

/**
 * SPEC-0019-ADD-005: kinds moved to the catalogue (Catalogue → Machine Models, and makes from the
 * BOM products). Their versions stay readable for revisions already issued; no new versions.
 */
export const RETIRED_QUOTE_MASTER_KINDS: readonly string[] = ["machine_models", "component_makes"];
export type QuoteMasterKind = (typeof QUOTE_MASTER_KINDS)[number];

export function isQuoteMasterKind(value: unknown): value is QuoteMasterKind {
  return typeof value === "string" && (QUOTE_MASTER_KINDS as readonly string[]).includes(value);
}

export type MasterFieldType = "text" | "textarea" | "decimal" | "integer" | "select" | "json" | "rows";

export type MasterField = {
  key: string;
  label: string;
  type: MasterFieldType;
  /** Longest text accepted (characters). */
  max?: number;
  required?: boolean;
  hint?: string;
  options?: ReadonlyArray<readonly [string, string]>;
  /** For "rows": the columns of each row (no nested rows). */
  columns?: readonly MasterField[];
  maxRows?: number;
  /** CHG-000081: a row whose cell here is empty is dropped on save (an unused line in the editor). */
  dropIfEmpty?: boolean;
};

export type MasterKindDef = { kind: QuoteMasterKind; label: string; description: string; fields: readonly MasterField[] };

const t = (key: string, label: string, max = 200, extra: Partial<MasterField> = {}): MasterField => ({ key, label, type: "text", max, ...extra });
const ta = (key: string, label: string, max = 4000, extra: Partial<MasterField> = {}): MasterField => ({ key, label, type: "textarea", max, ...extra });
const dec = (key: string, label: string, extra: Partial<MasterField> = {}): MasterField => ({ key, label, type: "decimal", max: 20, ...extra });
const int = (key: string, label: string, extra: Partial<MasterField> = {}): MasterField => ({ key, label, type: "integer", max: 9, ...extra });
const rows = (key: string, label: string, columns: MasterField[], maxRows = 100, extra: Partial<MasterField> = {}): MasterField => ({ key, label, type: "rows", columns, maxRows, ...extra });

/**
 * CHG-000079: how Masters → Quotations groups the masters, and where each one takes effect.
 * Text for the screen only; nothing reads it to build a quotation.
 */
export const QUOTE_MASTER_GROUPS: ReadonlyArray<{ label: string; kinds: readonly QuoteMasterKind[] }> = [
  { label: "Printed on the quotation", kinds: ["company", "bank", "signatories", "clauses"] },
  { label: "Prices and terms", kinds: ["charges", "tax", "incoterms"] },
  { label: "How the wizard suggests", kinds: ["rules", "materials"] },
];

export const QUOTE_MASTER_USED_IN: Record<QuoteMasterKind, string> = {
  company: "Printed letterhead, footer and the company profile pages.",
  bank: "Printed terms page. Approval is blocked while the required details are missing.",
  signatories: "The signatory choice in the wizard and the printed sign-off.",
  clauses: "The standard texts and the terms and conditions pages of the printed quotation.",
  charges: "Starting values of a new quotation: validity, delivery, payment, warranty and the charges in the wizard Price step and printed price page. Freight and insurance lines follow the Incoterm chosen on the quotation.",
  tax: "GST or VAT on the wizard Price step totals and the printed price page.",
  rules: "The wizard Inputs, BOM and Drawing steps: suggested model, BOM lines, materials and barrel layout.",
  materials: "The material dropdowns of BOM lines in the wizard, and the polymer table in Suggestion rules.",
  incoterms: "The Incoterm card of the wizard Terms step, the printed terms page, and the freight and insurance charge lines.",
  machine_models: "Only quotations issued before models moved to Catalogue → Machine Models.",
  component_makes: "Only quotations issued before makes moved to Catalogue → Products.",
};

const LINES_HINT = "One per line as: Label | Value";

export const QUOTE_MASTER_DEFS: Record<QuoteMasterKind, MasterKindDef> = {
  company: {
    kind: "company",
    label: "Company and letterhead",
    description: "The issuing company as printed on the letterhead, footer and company profile pages.",
    fields: [
      t("legalName", "Legal name", 200, { required: true }),
      t("registrationLabel", "Registration label", 40, { hint: "GSTIN or TRN" }),
      t("registrationNumber", "Registration number", 60),
      ta("address", "Address", 1000),
      t("state", "State", 100, { hint: "Decides CGST + SGST or IGST for India" }),
      t("country", "Country", 100),
      t("phone", "Phone", 60),
      t("email", "Email", 200),
      t("website", "Website", 200),
      ta("footer", "Footer", 500),
      int("maxDia", "Largest screw diameter (mm)", { hint: "Used as {{maxDia}} in the profile text" }),
      ta("about", "About us", 4000),
      ta("mission", "Mission", 2000),
      ta("vision", "Vision", 2000),
      ta("competencies", "Core competencies", 4000, { hint: "One per line" }),
      ta("facility", "Manufacturing facility", 4000),
      ta("industries", "Industries served", 2000),
      rows("why", "Why Testron", [t("icon", "Icon", 4), t("title", "Title", 120), ta("text", "Text", 1000)], 12),
    ],
  },
  bank: {
    kind: "bank",
    label: "Bank details",
    description: "Printed on every quotation. A quotation cannot be approved while these are missing.",
    fields: [
      t("beneficiary", "Beneficiary", 200, { required: true }),
      t("bankName", "Bank", 200, { required: true }),
      t("bankAddress", "Bank address", 300),
      t("branch", "Branch", 200),
      t("accountNumber", "Account number", 60, { required: true }),
      t("iban", "IBAN", 60),
      t("swift", "SWIFT / BIC", 20),
      t("ifsc", "IFSC", 20),
      t("currency", "Account currency", 10),
      ta("note", "Note", 500),
    ],
  },
  signatories: {
    kind: "signatories",
    label: "Signatories",
    description: "Who signs issued quotations. Signature and stamp images come with the PDF phase.",
    fields: [rows("people", "Signatories", [t("name", "Name", 120, { required: true }), t("title", "Title", 120), t("phone", "Phone", 60), t("email", "Email", 200)], 10)],
  },
  machine_models: {
    kind: "machine_models",
    label: "Machine models",
    description: "Models offered in machine quotations: the one-row summary and the specification sheet.",
    fields: [
      rows(
        "models",
        "Models",
        [t("model", "Model", 60, { required: true, hint: "e.g. TSE 40/48" }), t("description", "Description", 300), ta("summary", "Summary row", 2000, { hint: LINES_HINT }), ta("spec", "Specification sheet", 8000, { hint: LINES_HINT })],
        60,
      ),
    ],
  },
  component_makes: {
    kind: "component_makes",
    label: "Component makes",
    description: "Makes printed in the make tables per assembly (extruder, panels, gearbox, feeder...).",
    fields: [rows("makes", "Makes", [t("assembly", "Assembly", 80, { required: true }), t("item", "Item", 160, { required: true }), t("make", "Make", 200)], 300)],
  },
  clauses: {
    kind: "clauses",
    label: "Clauses and terms",
    description: "Standard texts and the terms and conditions. {{offerSection}} and {{maxDia}} are filled in.",
    fields: [
      ta("summary", "Offer summary", 2000),
      ta("offerNote", "Price note", 2000),
      ta("siteNote", "Erection and commissioning note", 2000),
      ta("packing", "Packing", 1000, { hint: "Printed wording only; the packing price is a line in Commercial terms and charges" }),
      ta("inspection", "Inspection", 1000),
      rows(
        "terms",
        "Terms and conditions",
        [
          t("title", "Title", 200, { required: true }),
          ta("text", "Text", 6000, { required: true }),
          { key: "appliesTo", label: "Applies to", type: "select", options: [["all", "All quotations"], ["machine", "Machinery"], ["spares", "Spares"], ["service", "Service"], ["rnd", "R&D"]] },
        ],
        60,
      ),
    ],
  },
  charges: {
    kind: "charges",
    label: "Commercial terms and charges",
    description: "Starting values for each new quotation; every quotation can change them.",
    fields: [
      int("validityDays", "Validity (days)"),
      t("delivery", "Delivery", 300, { hint: "e.g. 12–14 weeks from the advance" }),
      ta("payment", "Payment terms", 1000),
      int("warrantyMachineMonths", "Warranty, machinery (months)"),
      int("warrantySparesMonths", "Warranty, spares (months)"),
      dec("engineerDayRate", "Service engineer day rate"),
      int("trialDays", "Trial days included"),
      rows(
        "charges",
        "Charges",
        [
          t("label", "Charge", 120, { required: true }),
          { key: "mode", label: "Shown as", type: "select", options: [["extra_at_actual", "Extra at actual"], ["amount", "Amount"], ["included", "Included"], ["by_customer", "By customer"]] },
          dec("amount", "Amount"),
          { key: "type", label: "Cost type", type: "select", options: [["packing", "Packing"], ["freight", "Freight / transport"], ["insurance", "Insurance"], ["other", "Other"]], hint: "Freight and insurance follow the Incoterm chosen on a quotation" },
        ],
        10,
      ),
    ],
  },
  tax: {
    kind: "tax",
    label: "Tax",
    description: "GST (India) and VAT (UAE) rates and the wording for exports.",
    fields: [
      dec("gstPercent", "GST %"),
      t("homeState", "India home state", 100),
      t("homeStateAliases", "Other spellings of the home state", 200, { hint: "Comma separated, e.g. KA" }),
      t("indiaExportWording", "India export wording", 200),
      dec("vatPercent", "VAT %"),
      t("uaeExportWording", "UAE export wording", 200),
    ],
  },
  rules: {
    kind: "rules",
    label: "Suggestion rules",
    description: "The rules the wizard uses to suggest a model, BOM and materials from the requirement form.",
    fields: [
      dec("doDi", "Do/Di ratio"),
      dec("torqueLimit", "Torque limit (Nm/cm³)"),
      { key: "tables", label: "Rule tables (JSON)", type: "json", max: 200000 },
      // CHG-000082: own barrel types, offered after the built-in Closed, Atmospheric vent, Side feed and Vacuum vent.
      rows(
        "barrelTypes",
        "Other barrel types",
        [
          t("name", "Name on screen", 40, { required: true, hint: "e.g. Closed with liner" }),
          t("item", "BOM line name", 80, { required: true, hint: "e.g. Lined closed barrel" }),
          { key: "as", label: "Counts and draws like", type: "select", required: true, options: BARREL_BEHAVIOURS.map(([v, l]) => [v, l] as const) },
          { key: "active", label: "In use", type: "select", options: [["yes", "Yes"], ["no", "No, retired"]] },
        ],
        20,
      ),
    ],
  },
  incoterms: {
    kind: "incoterms",
    label: "Incoterms",
    description: "The Incoterms a quotation can use, what each means (printed with the offer), and who pays freight and insurance under it. Empty, the eleven Incoterms® 2020 rules are used.",
    fields: [
      t("goodsDefault", "Default for machinery and spares (code)", 3, { hint: "e.g. FOB; leave empty to choose on each quotation" }),
      t("goodsPlace", "Default place for machinery and spares", 120, { hint: "e.g. Nhava Sheva Mumbai" }),
      t("serviceDefault", "Default for service and process development (code)", 3, { hint: "NA for Not applicable" }),
      t("servicePlace", "Default place for service and process development", 120),
      rows(
        "terms",
        "Incoterms",
        [
          t("code", "Code", 3, { required: true, hint: "Three letters, e.g. CIF; NA for Not applicable" }),
          t("name", "Name", 80, { required: true }),
          ta("meaning", "What it means (printed)", 600),
          t("place", "Place is the…", 60, { hint: "e.g. Port of loading" }),
          { key: "freight", label: "Main freight paid by", type: "select", options: [["testron", "Testron"], ["customer", "Customer"]] },
          { key: "insurance", label: "Insurance paid by", type: "select", options: [["testron", "Testron"], ["customer", "Customer"]] },
          { key: "active", label: "In use", type: "select", options: [["yes", "Yes"], ["no", "No, retired"]] },
        ],
        30,
      ),
    ],
  },
  materials: {
    kind: "materials",
    label: "Materials",
    description: "The materials a BOM line can be made of, by type. Empty, the built-in list is used. The polymer table in Suggestion rules picks the screw and barrel material from these.",
    fields: [
      rows(
        "materials",
        "Materials",
        [
          // CHG-000081: a built-in type key, or the name of one of the "Other material types" below.
          t("type", "Type", 40, { required: true }),
          t("name", "Name", 80, { required: true, dropIfEmpty: true }),
          { key: "active", label: "In use", type: "select", options: [["yes", "Yes"], ["no", "No, retired"]] },
        ],
        200,
      ),
      rows("types", "Other material types", [t("name", "Type name", 40, { required: true, hint: "e.g. Gaskets; its materials are listed under it" })], 20),
    ],
  },
};

export type MasterRow = Record<string, string>;
export type MasterContent = Record<string, string | MasterRow[]>;

const DECIMAL = /^-?\d{1,12}(\.\d{1,6})?$/;
const INTEGER = /^\d{1,9}$/;

function checkValue(field: MasterField, raw: unknown, where: string): string {
  if (raw === undefined || raw === null) raw = "";
  if (typeof raw !== "string") throw new Error(`${where}: must be text`);
  const value = field.type === "textarea" || field.type === "json" ? raw.replace(/\r\n/g, "\n") : raw.trim();
  if (field.max && value.length > field.max) throw new Error(`${where}: at most ${field.max} characters`);
  if (!value) return "";
  if (field.type === "decimal" && !DECIMAL.test(value)) throw new Error(`${where}: enter a number`);
  if (field.type === "integer" && !INTEGER.test(value)) throw new Error(`${where}: enter a whole number`);
  if (field.type === "select" && !field.options?.some(([v]) => v === value)) throw new Error(`${where}: choose one of the options`);
  if (field.type === "json") {
    try {
      const parsed: unknown = JSON.parse(value);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("not an object");
    } catch {
      throw new Error(`${where}: must be a JSON object`);
    }
  }
  return value;
}

/**
 * Validates and normalises a master's content against its definition: unknown keys are refused,
 * text is trimmed, numbers are checked. Required fields may stay empty while a master is being
 * set up; `missingRequired` reports them (review checks block approval on them).
 */
export function validateMasterContent(kind: QuoteMasterKind, input: unknown): { ok: true; value: MasterContent } | { ok: false; error: string } {
  const def = QUOTE_MASTER_DEFS[kind];
  if (!input || typeof input !== "object" || Array.isArray(input)) return { ok: false, error: "Invalid content" };
  const source = input as Record<string, unknown>;
  const known = new Set(def.fields.map((f) => f.key));
  const unknown = Object.keys(source).find((k) => !known.has(k));
  if (unknown) return { ok: false, error: `Unknown field: ${unknown}` };
  const out: MasterContent = {};
  try {
    for (const field of def.fields) {
      if (field.type !== "rows") {
        out[field.key] = checkValue(field, source[field.key], field.label);
        continue;
      }
      const list = source[field.key] ?? [];
      if (!Array.isArray(list)) throw new Error(`${field.label}: must be a list`);
      if (list.length > (field.maxRows ?? 100)) throw new Error(`${field.label}: at most ${field.maxRows ?? 100} rows`);
      const columns = field.columns ?? [];
      const colKeys = new Set(columns.map((c) => c.key));
      const rowsOut: MasterRow[] = [];
      list.forEach((row, i) => {
        if (!row || typeof row !== "object" || Array.isArray(row)) throw new Error(`${field.label} row ${i + 1}: invalid`);
        const extra = Object.keys(row).find((k) => !colKeys.has(k));
        if (extra) throw new Error(`${field.label} row ${i + 1}: unknown field ${extra}`);
        const r: MasterRow = {};
        for (const c of columns) r[c.key] = checkValue(c, (row as Record<string, unknown>)[c.key], `${field.label} row ${i + 1}, ${c.label}`);
        // CHG-000081: a row with nothing typed in its required cells is dropped. A half-filled Materials row is
        // refused, so that master can't be saved in a state Confirm refuses; other masters still save a half-filled
        // row and Confirm lists it (missingRequired).
        const required = columns.filter((c) => c.required);
        const empty = required.filter((c) => !String(r[c.key] ?? "").trim());
        const typed = columns.some((c) => c.type !== "select" && String(r[c.key] ?? "").trim());
        if (required.length && empty.length === required.length && !typed) return;
        if (columns.some((c) => c.dropIfEmpty && !String(r[c.key] ?? "").trim())) return;
        if (empty.length && (kind === "materials" || field.key === "barrelTypes")) throw new Error(`${field.label} row ${i + 1}: ${empty.map((c) => c.label).join(", ")} is required`);
        rowsOut.push(r);
      });
      out[field.key] = rowsOut;
    }
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  if (kind === "rules" && out.tables && !isRuleTables(JSON.parse(out.tables as string))) {
    return { ok: false, error: "Rule tables (JSON): needs P (polymer → [kWh per kg, screw material, barrel material]), CAP and HK (diameter → number); optional BL (feed, middle, last: lengths in D), HPB (length → heaters), HW (watts per heater), DHW (adapter, head watts)" };
  }
  if (kind === "rules") {
    const seen = new Set<string>();
    for (const r of (out.barrelTypes as MasterRow[] | undefined) ?? []) {
      const n = (r.name ?? "").trim();
      if (reservedBarrelTypeName(n)) return { ok: false, error: `Other barrel types: "${n}" is a built-in barrel type or a reserved name` };
      if (seen.has(n.toLowerCase())) return { ok: false, error: `Other barrel types: "${n}" is listed twice` };
      seen.add(n.toLowerCase());
    }
  }
  if (kind === "incoterms") {
    const terms = (out.terms as MasterRow[] | undefined) ?? [];
    const codes = new Set<string>();
    for (const r of terms) {
      const code = (r.code ?? "").trim().toUpperCase();
      if (!/^[A-Z]{3}$/.test(code) && code !== "NA") return { ok: false, error: `Incoterms: "${r.code}" must be three letters (or NA)` };
      if (codes.has(code)) return { ok: false, error: `Incoterms: ${code} is listed twice` };
      codes.add(code);
      r.code = code;
    }
    const active = new Set(incotermRows(out).filter((r) => r.active).map((r) => r.code));
    for (const key of ["goodsDefault", "serviceDefault"] as const) {
      const v = String(out[key] ?? "").trim().toUpperCase();
      out[key] = v;
      if (v && !active.has(v)) return { ok: false, error: `Incoterms: the default ${v} is not in the list, or is retired` };
    }
  }
  if (kind === "materials") {
    const custom = new Set<string>();
    for (const r of (out.types as MasterRow[] | undefined) ?? []) {
      const n = (r.name ?? "").trim();
      const clash = MATERIAL_KINDS.some((k) => k === n.toLowerCase() || MATERIAL_KIND_LABELS[k].toLowerCase() === n.toLowerCase()) || n.toLowerCase() === "none";
      if (clash) return { ok: false, error: `Materials: "${n}" is already a built-in material type` };
      if (n === "__proto__" || n === "prototype" || n in Object.prototype) return { ok: false, error: `Materials: "${n}" can't be used as a type name` };
      if (custom.has(n.toLowerCase())) return { ok: false, error: `Materials: the type "${n}" is listed twice` };
      custom.add(n.toLowerCase());
      r.name = n;
    }
    for (const r of (out.materials as MasterRow[] | undefined) ?? []) {
      const t = (r.type ?? "").trim();
      const builtIn = (MATERIAL_KINDS as readonly string[]).includes(t);
      const own = ((out.types as MasterRow[] | undefined) ?? []).find((x) => x.name!.toLowerCase() === t.toLowerCase());
      if (!builtIn && !own) return { ok: false, error: `Materials: "${r.name}" has the type "${t}", which is not a material type` };
      r.type = builtIn ? t : own!.name!;
    }
    const usedTypes = new Set(((out.materials as MasterRow[] | undefined) ?? []).map((r) => r.type));
    const idle = ((out.types as MasterRow[] | undefined) ?? []).find((x) => !usedTypes.has(x.name));
    if (idle) return { ok: false, error: `Materials: add at least one material under "${idle.name}", or remove the type` };
    const seen = new Set<string>();
    for (const r of (out.materials as MasterRow[] | undefined) ?? []) {
      const key = `${r.type}|${(r.name ?? "").toLowerCase()}`;
      if (r.name && seen.has(key)) return { ok: false, error: `Materials: "${r.name}" is listed twice under ${MATERIAL_KIND_LABELS[r.type as MaterialKind] ?? r.type}` };
      seen.add(key);
    }
    const listed = (out.materials as MasterRow[] | undefined) ?? [];
    for (const k of materialKindsOf(out)) {
      const ofKind = listed.filter((r) => r.type === k);
      if (ofKind.length && !ofKind.some((r) => r.active !== "no")) return { ok: false, error: `Materials: keep at least one ${materialKindLabel(k).toLowerCase()} material in use, or remove them all to use the built-in list` };
    }
  }
  return { ok: true, value: out };
}

const isNumberMap = (v: unknown) => !!v && typeof v === "object" && !Array.isArray(v) && Object.values(v).every((n) => typeof n === "number" && Number.isFinite(n));

/** The shape the suggestion rules read: P (three numbers per material group), CAP and HK. */
export function isRuleTables(value: unknown): value is RuleTables {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const v = value as Record<string, unknown>;
  const P = v.P;
  const isRef = (r: unknown) => (typeof r === "number" && Number.isInteger(r) && r >= 0) || (typeof r === "string" && r.trim() !== "" && r.length <= 80);
  const pOk = !!P && typeof P === "object" && !Array.isArray(P) && Object.values(P).every((t) => Array.isArray(t) && t.length === 3 && typeof t[0] === "number" && Number.isFinite(t[0]) && isRef(t[1]) && isRef(t[2]));
  const lens = (l: unknown) => Array.isArray(l) && l.length > 0 && l.every((n) => typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 20);
  const BL = v.BL as Record<string, unknown> | undefined;
  const blOk = BL === undefined || (!!BL && typeof BL === "object" && lens(BL.feed) && lens(BL.middle) && lens(BL.last) && Object.keys(BL).every((k) => ["feed", "middle", "last"].includes(k)));
  const hpbOk = v.HPB === undefined || (isNumberMap(v.HPB) && Object.values(v.HPB as object).every((n) => Number.isInteger(n) && n >= 0));
  const hwOk = v.HW === undefined || (typeof v.HW === "number" && Number.isFinite(v.HW) && v.HW > 0);
  const D = v.DHW as Record<string, unknown> | undefined;
  const dOk = D === undefined || (!!D && typeof D === "object" && Object.entries(D).every(([k, n]) => ["adapter", "head"].includes(k) && typeof n === "number" && Number.isFinite(n) && n >= 0));
  const txt = (s: unknown, max: number) => typeof s === "string" && s.trim() !== "" && s.length <= max;
  const btOk = v.BT === undefined || (Array.isArray(v.BT) && v.BT.length <= 20 && v.BT.every((b) => !!b && typeof b === "object" && txt(b.t, 40) && txt(b.item, 80) && BARREL_BEHAVIOURS.some(([x]) => x === b.as) && Object.keys(b).every((k) => ["t", "item", "as", "off"].includes(k)) && (b.off === undefined || b.off === true)) && v.BT.every((b, i, a) => !reservedBarrelTypeName(b.t) && a.findIndex((x) => x.t.trim().toLowerCase() === b.t.trim().toLowerCase()) === i));
  return pOk && isNumberMap(v.CAP) && isNumberMap(v.HK) && blOk && hpbOk && hwOk && dOk && btOk && Object.keys(v).every((k) => ["P", "CAP", "HK", "BL", "HPB", "HW", "DHW", "BT"].includes(k));
}

/** Required fields (and required row cells) still empty — shown on the Masters page and blocking approval. */
export function missingRequired(kind: QuoteMasterKind, content: MasterContent): string[] {
  const missing: string[] = [];
  for (const field of QUOTE_MASTER_DEFS[kind].fields) {
    const value = content[field.key];
    if (field.type === "rows") {
      (Array.isArray(value) ? value : []).forEach((row, i) => {
        for (const c of field.columns ?? []) if (c.required && !row[c.key]) missing.push(`${field.label} row ${i + 1}: ${c.label}`);
      });
    } else if (field.required && !value) {
      missing.push(field.label);
    }
  }
  return missing;
}

/** An empty content object for a kind (every field present). */
export function emptyMasterContent(kind: QuoteMasterKind): MasterContent {
  return Object.fromEntries(QUOTE_MASTER_DEFS[kind].fields.map((f) => [f.key, f.type === "rows" ? [] : ""]));
}

/** "Label | Value" lines → pairs (blank lines dropped). */
export function labelValueLines(text: string): Array<[string, string]> {
  return text
    .split("\n")
    .map((line) => line.split("|"))
    .filter((parts) => parts[0]?.trim())
    .map((parts) => [parts[0]!.trim(), parts.slice(1).join("|").trim()]);
}

const textOf = (c: MasterContent | null | undefined, key: string) => (typeof c?.[key] === "string" ? (c[key] as string) : "");
const rowsOf = (c: MasterContent | null | undefined, key: string) => (Array.isArray(c?.[key]) ? (c[key] as MasterRow[]) : []);

/** Tax settings from the tax master, falling back to the defaults field by field. */
export function taxSettingsOf(content: MasterContent | null | undefined): TaxSettings {
  const d = DEFAULT_TAX_SETTINGS;
  const aliases = textOf(content, "homeStateAliases");
  return {
    gstPercent: textOf(content, "gstPercent") || d.gstPercent,
    homeState: textOf(content, "homeState") || d.homeState,
    homeStateAliases: aliases ? aliases.split(",").map((a) => a.trim()).filter(Boolean) : d.homeStateAliases,
    indiaExportWording: textOf(content, "indiaExportWording") || d.indiaExportWording,
    vatPercent: textOf(content, "vatPercent") || d.vatPercent,
    uaeExportWording: textOf(content, "uaeExportWording") || d.uaeExportWording,
  };
}

/** Machine models for the document builder. */
export function machineModelsOf(content: MasterContent | null | undefined): MachineModel[] {
  return rowsOf(content, "models").map((r) => ({ name: r.model ?? "", summary: labelValueLines(r.summary ?? ""), spec: labelValueLines(r.spec ?? "") }));
}

/** Starting charges for a new quotation. */
export function chargesOf(content: MasterContent | null | undefined): QuoteCharge[] {
  const list = rowsOf(content, "charges");
  if (!list.length) return DEFAULT_CHARGES.map((c) => ({ ...c }));
  return list.map((r) => ({ label: r.label ?? "", mode: (r.mode as QuoteCharge["mode"]) || "extra_at_actual", amount: r.amount ?? "", ...(r.type ? { type: r.type } : {}) }));
}

/** Rule tables and limits for the suggestion engine, or undefined to use the built-in defaults. */
export function ruleOptionsOf(content: MasterContent | null | undefined): { rules?: RuleTables; masters?: RuleMasters } {
  const tables = textOf(content, "tables");
  let rules: RuleTables | undefined;
  if (tables) {
    try {
      const parsed: unknown = JSON.parse(tables);
      rules = isRuleTables(parsed) ? parsed : undefined;
    } catch {
      rules = undefined;
    }
  }
  // CHG-000082: own barrel types in use go into the tables a draft copies, so its layout keeps working after the master changes.
  const BT: BarrelType[] = rowsOf(content, "barrelTypes")
    .filter((r) => r.name && r.item && BARREL_BEHAVIOURS.some(([x]) => x === r.as))
    .map((r) => ({ t: r.name!, item: r.item!, as: r.as as BarrelType["as"], ...(r.active === "no" ? { off: true as const } : {}) }));
  // Retired types stay in the tables (marked off), so a draft refreshed with Use Current Masters still counts them.
  if (BT.length) rules = { ...(rules ?? DEFAULT_RULE_TABLES), BT };
  const doDi = textOf(content, "doDi");
  const torqueLimit = textOf(content, "torqueLimit");
  return { rules, masters: doDi && torqueLimit ? { doDi, torqueLimit } : undefined };
}

/**
 * CHG-000074: the Materials master's active names by type, or undefined (built-in lists) when the
 * master is empty. A type with no rows at all keeps its built-in list (saving a type with every
 * row retired is refused).
 */
export function materialsOf(content: MasterContent | null | undefined): MaterialLists | undefined {
  const list = rowsOf(content, "materials");
  if (!list.length) return undefined;
  const out: Record<string, string[]> = Object.create(null) as Record<string, string[]>;
  for (const kind of materialKindsOf(content)) {
    const ofKind = list.filter((r) => r.type === kind);
    const names = ofKind.filter((r) => r.active !== "no" && r.name).map((r) => r.name!);
    out[kind] = ofKind.length && names.length ? names : [...(Object.hasOwn(MATERIALS, kind) ? (MATERIALS as Record<string, readonly string[]>)[kind]! : [])];
  }
  return out;
}

/** CHG-000081: the built-in material types, then the master's own ("Other material types"). */
export function materialKindsOf(content: MasterContent | null | undefined): string[] {
  return [...MATERIAL_KINDS, ...rowsOf(content, "types").map((r) => (r.name ?? "").trim()).filter(Boolean)];
}

/** A material type's name on screen: the built-in label, or the master's own type name. */
export const materialKindLabel = (kind: string): string =>
  Object.hasOwn(MATERIAL_KIND_LABELS, kind) ? (MATERIAL_KIND_LABELS as Record<string, string>)[kind]! : kind === "none" ? "Other (bought-out)" : String(kind);

/** The built-in lists as Materials master rows, to start the master from. */
export function builtInMaterialRows(): MasterRow[] {
  return MATERIAL_KINDS.flatMap((type) => MATERIALS[type].map((name) => ({ type, name, active: "yes" })));
}

/** Polymer-table materials missing from the materials lists (built-in when none are given), as "polymer: name". */
export function unknownRuleMaterials(rules: RuleTables, lists: MaterialLists | undefined): string[] {
  const have = (kind: "screw" | "barrel") => new Set<string>(lists?.[kind] ?? MATERIALS[kind]);
  const out: string[] = [];
  for (const [poly, row] of Object.entries(rules.P)) {
    for (const [kind, ref] of [["screw", row[1]], ["barrel", row[2]]] as const) {
      const name = materialName(kind, ref);
      if (!name) out.push(`${poly}: ${kind} no. ${String(ref)}`);
      else if (!have(kind).has(name)) out.push(`${poly}: ${name}`);
    }
  }
  return out;
}

/**
 * CHG-000075: rule tables for a new or refreshed draft: the owner's barrel length and heater rules
 * fill in whatever the tables do not set. Drafts and revisions made earlier keep their own tables
 * (without these keys), so their barrels stay 4D with the older heater count.
 */
export function withBarrelRules(tables: RuleTables): RuleTables {
  return { ...tables, BL: tables.BL ?? DEFAULT_BARREL_RULES.BL, HPB: tables.HPB ?? DEFAULT_BARREL_RULES.HPB, HW: tables.HW ?? DEFAULT_BARREL_RULES.HW };
}

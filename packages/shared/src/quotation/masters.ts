/**
 * SPEC-0019-ADD-004 / SPEC-0005-ADD-002: quotation masters per issuing entity. Each kind is a
 * record of fields; a "rows" field holds a list (signatories, models, clauses...). Every value is
 * text (numbers as decimal text, as the engine uses them), so one generic editor and one
 * validator serve every kind. Stored versioned and insert-only (QuoteMasterVersion).
 */
import { DEFAULT_TAX_SETTINGS, type TaxSettings } from "./quoteTax.js";
import { DEFAULT_CHARGES, type QuoteCharge } from "./combine.js";
import type { MachineModel } from "./document.js";
import type { RuleMasters, RuleTables } from "./types.js";

export const QUOTE_MASTER_KINDS = ["company", "bank", "signatories", "machine_models", "component_makes", "clauses", "charges", "tax", "rules"] as const;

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
};

export type MasterKindDef = { kind: QuoteMasterKind; label: string; description: string; fields: readonly MasterField[] };

const t = (key: string, label: string, max = 200, extra: Partial<MasterField> = {}): MasterField => ({ key, label, type: "text", max, ...extra });
const ta = (key: string, label: string, max = 4000, extra: Partial<MasterField> = {}): MasterField => ({ key, label, type: "textarea", max, ...extra });
const dec = (key: string, label: string, extra: Partial<MasterField> = {}): MasterField => ({ key, label, type: "decimal", max: 20, ...extra });
const int = (key: string, label: string, extra: Partial<MasterField> = {}): MasterField => ({ key, label, type: "integer", max: 9, ...extra });
const rows = (key: string, label: string, columns: MasterField[], maxRows = 100, extra: Partial<MasterField> = {}): MasterField => ({ key, label, type: "rows", columns, maxRows, ...extra });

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
      ta("packing", "Packing", 1000),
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
          { key: "mode", label: "Shown as", type: "select", options: [["extra_at_actual", "Extra at actual"], ["amount", "Amount"], ["included", "Included"]] },
          dec("amount", "Amount"),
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
    fields: [dec("doDi", "Do/Di ratio"), dec("torqueLimit", "Torque limit (Nm/cm³)"), { key: "tables", label: "Rule tables (JSON)", type: "json", max: 200000 }],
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
      out[field.key] = list.map((row, i) => {
        if (!row || typeof row !== "object" || Array.isArray(row)) throw new Error(`${field.label} row ${i + 1}: invalid`);
        const extra = Object.keys(row).find((k) => !colKeys.has(k));
        if (extra) throw new Error(`${field.label} row ${i + 1}: unknown field ${extra}`);
        const r: MasterRow = {};
        for (const c of columns) r[c.key] = checkValue(c, (row as Record<string, unknown>)[c.key], `${field.label} row ${i + 1}, ${c.label}`);
        return r;
      });
    }
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  if (kind === "rules" && out.tables && !isRuleTables(JSON.parse(out.tables as string))) {
    return { ok: false, error: "Rule tables (JSON): needs P (material → three numbers), CAP and HK (diameter → number)" };
  }
  return { ok: true, value: out };
}

const isNumberMap = (v: unknown) => !!v && typeof v === "object" && !Array.isArray(v) && Object.values(v).every((n) => typeof n === "number" && Number.isFinite(n));

/** The shape the suggestion rules read: P (three numbers per material group), CAP and HK. */
export function isRuleTables(value: unknown): value is RuleTables {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const v = value as Record<string, unknown>;
  const P = v.P;
  const pOk = !!P && typeof P === "object" && !Array.isArray(P) && Object.values(P).every((t) => Array.isArray(t) && t.length === 3 && t.every((n) => typeof n === "number" && Number.isFinite(n)));
  return pOk && isNumberMap(v.CAP) && isNumberMap(v.HK) && Object.keys(v).every((k) => k === "P" || k === "CAP" || k === "HK");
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
  return list.map((r) => ({ label: r.label ?? "", mode: (r.mode as QuoteCharge["mode"]) || "extra_at_actual", amount: r.amount ?? "" }));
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
  const doDi = textOf(content, "doDi");
  const torqueLimit = textOf(content, "torqueLimit");
  return { rules, masters: doDi && torqueLimit ? { doDi, torqueLimit } : undefined };
}

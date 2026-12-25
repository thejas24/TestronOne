/**
 * SPEC-0005-ADD-003 / SPEC-0012-ADD-003: catalogue machine models in a quotation. Pure code.
 *
 * Loading a model adds its BOM lines to the part as lines of their own groups (keys "mm-<line id>"),
 * linked to their products, and sets the rule-built lines to "not supplied" so the BOM is the
 * model's; each can be ticked back. Optional model lines start out of the quote. The model's name,
 * summary and specification are copied into the part (ModelRef), so an issued revision never
 * changes when the model is edited later; "Reapply" brings a newer version in after a preview.
 */
import type { AddedLine, ModelRef, PartState, ScopeEvidence } from "./types.js";
import type { MasterRow } from "./masters.js";

export type CatalogueModelLine = {
  id: number;
  position: number;
  grp: string;
  productId: number | null;
  item: string;
  spec: string;
  qty: string;
  unit: string;
  optional: boolean;
  note: string;
};

export type CatalogueModel = {
  id: number;
  code: string;
  name: string;
  description: string;
  industryCodes: string[];
  summary: string;
  spec: string;
  confirmed: boolean;
  active: boolean;
  version: number;
  lines: CatalogueModelLine[];
};

/** What loading a line needs to know about its product. */
export type ModelLineProduct = { id: number; code: string; source: "in_house" | "bought_in"; make: string; model: string; assembly: string };

export const DEFAULT_MODEL_GROUP = "Bill of materials";
export const modelLineKey = (lineId: number): string => `mm-${lineId}`;
const MODEL_SRC = "model";

export const modelRefOf = (m: CatalogueModel): ModelRef => ({ id: m.id, code: m.code, name: m.name, version: m.version, summary: m.summary, spec: m.spec });

/** Display text of a linked product, as the wizard shows it. */
export function modelProductText(p: ModelLineProduct): string {
  return [p.code, p.source === "bought_in" ? [p.make, p.model].filter(Boolean).join(" ") || "Bought in" : "In house"].join(" · ");
}

/** The quotation line for one model line. */
export function modelLineAdded(line: CatalogueModelLine, product?: ModelLineProduct): AddedLine {
  const bought = product?.source === "bought_in";
  return {
    key: modelLineKey(line.id),
    item: line.item,
    spec: line.spec,
    m: "none",
    moc: bought ? "Bought-out item" : "Not applicable",
    qty: line.qty || "1",
    unit: line.unit || "no.",
    g: line.grp || DEFAULT_MODEL_GROUP,
    ml: line.id,
    ...(bought ? { mk: [product.make, product.model].filter(Boolean).join(" ") } : {}),
    ...(product?.assembly ? { as: product.assembly } : {}),
  };
}

function withoutModel(part: PartState): PartState {
  const keep = part.add.filter((x) => !x.ml);
  const gone = new Set(part.add.filter((x) => x.ml).map((x) => x.key));
  const strip = <T>(r: Record<string, T> | undefined) => (r ? Object.fromEntries(Object.entries(r).filter(([k]) => !gone.has(k))) : r);
  const sp: Record<string, ScopeEvidence> = {};
  for (const [k, v] of Object.entries(part.sp)) {
    if (gone.has(k)) continue;
    if (v.src !== MODEL_SRC) sp[k] = v;
    else if (v.was) sp[k] = v.was;
  }
  const next: PartState = { ...part, add: keep, sp, e: strip(part.e) ?? {}, pr: strip(part.pr) ?? {} };
  if (part.pl) next.pl = strip(part.pl);
  if (part.pd) next.pd = strip(part.pd);
  return next;
}

/** Adds one model line (and its product link) to the part. */
export function addModelLine(part: PartState, line: CatalogueModelLine, product?: ModelLineProduct): PartState {
  const key = modelLineKey(line.id);
  if (part.add.some((x) => x.key === key)) return part;
  const next: PartState = { ...part, add: [...part.add, modelLineAdded(line, product)] };
  if (line.productId != null && product) {
    next.pl = { ...(part.pl ?? {}), [key]: product.id };
    next.pd = { ...(part.pd ?? {}), [key]: modelProductText(product) };
  }
  return next;
}

/**
 * Loads (or reloads) a model into the part: model lines replaced by the model's non-optional
 * lines; the rule-built lines (ruleKeys) set to "not supplied" unless the user chose their scope.
 * Lines the user added by hand stay.
 */
export function loadModel(part: PartState, model: CatalogueModel, products: Map<number, ModelLineProduct>, ruleKeys: string[]): PartState {
  let next = withoutModel(part);
  for (const line of [...model.lines].sort((a, b) => a.position - b.position)) {
    if (line.optional) continue;
    next = addModelLine(next, line, line.productId != null ? products.get(line.productId) : undefined);
  }
  const sp: Record<string, ScopeEvidence> = { ...next.sp };
  // The user's own scope choices ("you") stay; form and text evidence is set aside until the model goes.
  for (const k of ruleKeys) {
    const was = sp[k];
    if (was?.src === "you") continue;
    sp[k] = { s: "N", src: MODEL_SRC, e: `Not in the ${model.name} BOM`, chk: true, ...(was ? { was } : {}) };
  }
  return { ...next, sp, mm: modelRefOf(model) };
}

/** Takes the model out: its lines go, the rule-built lines come back. */
export function unloadModel(part: PartState): PartState {
  const next = withoutModel(part);
  next.mm = null;
  return next;
}

export type ModelLineChange = { lineId: number; item: string; fields: Array<{ field: "item" | "spec" | "qty" | "unit" | "group" | "product"; from: string; to: string }> };
export type ModelDiff = {
  /** Model lines (not optional) that are not in the part. */
  missing: CatalogueModelLine[];
  /** Optional model lines not in the part. */
  optional: CatalogueModelLine[];
  /** Part lines whose model line is gone from the model. */
  removed: AddedLine[];
  /** Part lines that differ from their model line. */
  changed: ModelLineChange[];
};

/** How the part differs from the model: for "Changed from model" markers and the Reapply preview. */
export function modelDiff(part: PartState, model: CatalogueModel): ModelDiff {
  const inPart = new Map(part.add.filter((x) => x.ml).map((x) => [x.ml as number, x]));
  const ids = new Set(model.lines.map((l) => l.id));
  const out: ModelDiff = { missing: [], optional: [], removed: part.add.filter((x) => x.ml && !ids.has(x.ml)), changed: [] };
  for (const line of model.lines) {
    const x = inPart.get(line.id);
    if (!x) {
      (line.optional ? out.optional : out.missing).push(line);
      continue;
    }
    const edit = part.e[x.key] ?? {};
    const val = (f: "item" | "spec" | "qty" | "unit", base: string | number) => String(edit[f]?.v ?? base);
    const fields: ModelLineChange["fields"] = [];
    const cmp = (field: ModelLineChange["fields"][number]["field"], from: string, to: string) => {
      if (from !== to) fields.push({ field, from, to });
    };
    cmp("item", line.item, val("item", x.item));
    cmp("spec", line.spec, val("spec", x.spec));
    cmp("qty", line.qty || "1", val("qty", x.qty));
    cmp("unit", line.unit || "no.", val("unit", x.unit));
    cmp("group", line.grp || DEFAULT_MODEL_GROUP, x.g || DEFAULT_MODEL_GROUP);
    cmp("product", line.productId == null ? "" : String(line.productId), part.pl?.[x.key] == null ? "" : String(part.pl[x.key]));
    if (fields.length) out.changed.push({ lineId: line.id, item: line.item, fields });
  }
  return out;
}

/** Make table rows from the part's bought-in lines that Testron supplies, grouped by assembly. */
export function makeRowsOf(part: PartState): MasterRow[] {
  return part.add
    .filter((x) => x.mk !== undefined && (part.sp[x.key]?.s ?? "T") === "T")
    .map((x) => ({ assembly: x.as || x.g || DEFAULT_MODEL_GROUP, item: String(part.e[x.key]?.item?.v ?? x.item), make: x.mk ?? "" }));
}

/**
 * Orders models for a lead: those for its industry first; within that, the one whose size
 * matches the rule-built size is marked. Inactive models are left out.
 */
export function suggestModels<M extends { industryCodes: string[]; name: string; active: boolean }>(
  models: M[],
  industry: string,
  size: { d: number; ld: number } | null,
  sizeOf: (name: string) => { d: number; ld: number } | null,
): Array<{ model: M; forIndustry: boolean; matchesRules: boolean }> {
  return models
    .filter((m) => m.active)
    .map((model) => {
      const s = sizeOf(model.name);
      return { model, forIndustry: !!industry && model.industryCodes.includes(industry), matchesRules: !!size && !!s && s.d === size.d && s.ld === size.ld };
    })
    .sort((a, b) => Number(b.forIndustry) - Number(a.forIndustry) || Number(b.matchesRules) - Number(a.matchesRules) || a.model.name.localeCompare(b.model.name));
}

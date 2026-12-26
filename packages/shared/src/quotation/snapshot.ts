/**
 * SPEC-0005-ADD-002: starting a part from a lead's requirement, and the storable snapshot of a
 * revision (port of the POC's reference/load-poc.js). The snapshot is what the revision change
 * list compares and what an issued revision keeps.
 */
import type { RequirementAnswers, RequirementType, TypeAnswers } from "../requirementForms.js";
import { derivePart, freshPart } from "./engine.js";
import { answersToFormValues, FORM_CODE_OF, type FormCode, REQUIREMENT_OF_PART } from "./formFields.js";
import { FORM_META, mapFormValues, type FormMapping } from "./formMapping.js";
import { DEFAULT_RULE_MASTERS, DEFAULT_RULE_TABLES, inputFields } from "./rules.js";
import { QUOTE_PART_TYPES, type InputValue, type PartState, type QuoteFields, type QuotePartType, type QuoteState, type RuleMasters, type RuleTables, type Supply } from "./types.js";

/** Names for customer-supplied items the rules have no line for (POC load-poc NAMES). */
const CUSTOMER_ITEM_NAMES: Record<string, string> = { ht: "Barrel heaters", tc: "Thermocouples", sh: "Screw shafts", br: "Barrels", cv: "Screw elements", di: "Die", oil: "Gearbox oil", gs: "Seal kit", kv: "Pelletizer knives", lp: "Liquid dosing pump", sf: "Side feeder", vp: "Vacuum pump", wb: "Water bath", ak: "Air knife", pe: "Pelletizer", vs: "Classifier", fi: "Filler or additive" };

/** CHG-000077: inco is the company's default Incoterm for the part; an Incoterm read from the form still wins. */
export type StartOptions = { today: string; rules?: RuleTables; masters?: RuleMasters; inco?: (type: QuotePartType) => string };

/** Default quotation-level fields (POC S.f). Number, currency and tax are set by the app. */
export function defaultQuoteFields(today: string): QuoteFields {
  return { qno: "", rev: "0", date: today, validity: "30", currency: "USD", by: "", discount: "0", tax: "0", subject: "" };
}

/** Puts a form mapping into a fresh part (POC useForm), without the customer-item fix-up. */
function partFromMapping(code: FormCode, vals: Record<string, string>, m: FormMapping, rules: RuleTables, inco?: string): PartState {
  const q = freshPart(m.type, m.v, rules);
  if (inco !== undefined) q.t.inco = inco;
  Object.assign(q.x, m.x);
  Object.assign(q.t, m.t);
  Object.assign(q, { sp: m.sp, notes: m.notes, from: m.from, rows: m.rows, fb: m.fb, deliver: m.deliver, pre: m.pre || "line", dates: m.dates, form: { code, date: vals[code === "002" ? "f0001" : code + "_1"] || "", filled: m.filled } });
  return q;
}

/**
 * A quotation state with one part started from form values (POC load-poc stateFromForm).
 * Customer supply mentioned in free text for an item the rules have no line for becomes an
 * "Additional items" line marked Customer, so it shows in the scope.
 */
export function quoteStateFromForm(code: FormCode, vals: Record<string, string>, opts: StartOptions, fields: Partial<QuoteFields> = {}): QuoteState {
  const rules = opts.rules ?? DEFAULT_RULE_TABLES;
  const masters = opts.masters ?? DEFAULT_RULE_MASTERS;
  const m = mapFormValues(code, vals, opts.today, rules);
  const q = partFromMapping(code, vals, m, rules, opts.inco?.(m.type));
  const base = defaultQuoteFields(opts.today);
  const f: QuoteFields = { ...base, ...stripUndefined(fields), ...m.f };
  const S: QuoteState = { type: m.type, m: { ...masters, rules }, q: { [m.type]: q }, f };
  const have = derivePart(S).all.map((l) => l.key);
  for (const k of Object.keys(q.sp)) {
    const e = q.sp[k];
    const name = CUSTOMER_ITEM_NAMES[k];
    if (e && e.s === "C" && e.src === "text" && !have.includes(k) && name) {
      q.add.push({ key: "cx-" + k, item: name, spec: "To suit the machine", m: "none", moc: "Not applicable", qty: 1, unit: "set" });
      q.sp["cx-" + k] = e;
      delete q.sp[k];
    }
  }
  return S;
}

function stripUndefined(o: Partial<QuoteFields>): QuoteFields {
  return Object.fromEntries(Object.entries(o).filter((e): e is [string, string] => e[1] !== undefined));
}

/**
 * Starts a part from the lead's stored answers for one requirement type. With no answers (nothing
 * is required before quoting) the part starts from the default inputs, marked as having no form.
 */
export function quoteStateFromAnswers(type: QuotePartType, answers: TypeAnswers | undefined, opts: StartOptions, fields: Partial<QuoteFields> = {}): QuoteState {
  const reqType = REQUIREMENT_OF_PART[type];
  const { code, vals, notes } = answersToFormValues(reqType, answers);
  if (!Object.keys(vals).length) {
    const rules = opts.rules ?? DEFAULT_RULE_TABLES;
    const q = freshPart(type, {}, rules);
    if (opts.inco) q.t.inco = opts.inco(type);
    q.notes = [{ t: "No requirement form was filled. Enter the inputs in the wizard.", ok: false }];
    q.form = null;
    return { type, m: { ...(opts.masters ?? DEFAULT_RULE_MASTERS), rules }, q: { [type]: q }, f: { ...defaultQuoteFields(opts.today), ...stripUndefined(fields) } };
  }
  const S = quoteStateFromForm(code, vals, opts, fields);
  const q = S.q[type];
  if (q) q.notes = [...notes.map((t) => ({ t, ok: false })), ...(q.notes ?? [])];
  return S;
}

export { FORM_CODE_OF, FORM_META };

export type SnapshotLine = { key: string; group: string; item: string; specification: string; material: string; qty: number; unit: string; supply: Supply; source: string; reason: string; /** SPEC-0005-ADD-003: make and model of a bought-in catalogue line. */ make?: string };
export type SnapshotRow = { key: string; description: string; hsn: string; qty: number; unit: string; rate: string; amountMinor: number };
export type PartSnapshot = {
  type: QuotePartType;
  revision: number;
  requirementVersion: number;
  customer: Record<string, string>;
  inputs: Record<string, { label: string; value?: InputValue }>;
  lines: SnapshotLine[];
  barrels: string[] | null;
  /** CHG-000075: each barrel's length in D; absent on snapshots made before (every barrel 4D). */
  barrelLengths?: number[];
  calculated: Array<{ name: string; value: string }>;
  warnings: string[];
  sections: Array<{ title: string; text: string }>;
  offer: {
    currency: string;
    pending: boolean;
    rows: SnapshotRow[];
    discountPercent: number;
    taxPercent: number;
    totalsMinor: { goods: number; freight: number; subtotal: number; discount: number; tax: number; total: number };
    missingRates: number;
  };
  terms: Record<string, string | undefined>;
};

const asText = (v: string | string[] | undefined): string => (Array.isArray(v) ? v.join(", ") : (v ?? ""));

/** Plain, storable copy of everything a revision says about one part (POC snapshot). */
export function snapshotPart(S: QuoteState, requirementVersion = 1, type: QuotePartType = S.type): PartSnapshot {
  const D = derivePart(S, type);
  const makes = new Map((S.q[type]?.add ?? []).filter((x) => x.mk !== undefined).map((x) => [x.key, x.mk ?? ""]));
  const f = D.f;
  const term = (k: string) => (f[k] === undefined ? undefined : asText(f[k]));
  const snap: PartSnapshot = {
    type: D.type,
    revision: Number(asText(f.rev)),
    requirementVersion,
    customer: Object.fromEntries(["customer", "address", "contact", "email", "phone", "reference"].map((k) => [k, asText(f[k]) || ""])),
    inputs: Object.fromEntries(inputFields(D.type).map((x) => [x.id, { label: x.label, value: D.v[x.id] }])),
    lines: D.all.map((l) => ({ key: l.key, group: l.grp, item: l.item, specification: l.spec, material: l.moc, qty: Number(l.qty), unit: l.unit, supply: l.sp, source: l.src, reason: l.why, make: makes.get(l.key) })),
    barrels: D.type === "machine" ? D.g.strip.map((s) => s.t) : null,
    ...(D.type === "machine" && D.g.strip.some((s) => s.len !== undefined) ? { barrelLengths: D.g.strip.map((s) => s.len ?? 4) } : {}),
    calculated: D.g.calc.map((c) => ({ name: c[0], value: String(c[1]) })),
    warnings: D.g.fl,
    sections: D.sec.map((s) => ({ title: s.t, text: s.x })),
    offer: {
      currency: asText(f.currency),
      pending: D.pending,
      rows: D.rows.map((r) => ({ key: r.x !== undefined ? "charge-" + r.x : (r.k ?? ""), description: r.d, hsn: r.h, qty: Number(r.q), unit: r.u, rate: r.r, amountMinor: r.a })),
      discountPercent: Number(asText(f.discount)),
      taxPercent: Number(asText(f.tax)),
      totalsMinor: { goods: D.tot.goods, freight: D.tot.fr, subtotal: D.tot.sub, discount: D.tot.dis, tax: D.tot.tax, total: D.tot.total },
      missingRates: D.tot.miss,
    },
    terms: { deliveryWeeks: term("weeks"), advancePercent: term("p1"), secondPercent: term("p2"), secondDue: term("ev2"), thirdPercent: term("p3"), thirdDue: term("ev3"), warrantyMonths: term("warranty"), incoterms: term("inco"), origin: term("origin"), validityDays: term("validity") },
  };
  // Same as the POC: a JSON round trip drops undefined values and NaN becomes null.
  return JSON.parse(JSON.stringify(snap)) as PartSnapshot;
}

/**
 * One combined quotation for a lead: a part for each requirement type, in the fixed part order,
 * each started from the lead's answers (or from defaults when that form is empty). Customer fields
 * read from the forms are only a starting point: the app fills them from the company record.
 */
export function quoteStateFromLead(types: readonly RequirementType[], answers: RequirementAnswers, opts: StartOptions, fields: Partial<QuoteFields> = {}): QuoteState {
  const parts = QUOTE_PART_TYPES.filter((t) => types.includes(REQUIREMENT_OF_PART[t]));
  if (!parts.length) throw new Error("The lead has no requirement type to quote for.");
  const states = parts.map((t) => quoteStateFromAnswers(t, answers[REQUIREMENT_OF_PART[t]], opts, fields));
  const first = states[0] as QuoteState;
  const f: QuoteFields = { ...first.f };
  for (const s of states.slice(1)) for (const [k, v] of Object.entries(s.f)) if (!f[k] && v) f[k] = v;
  return { type: first.type, m: first.m, q: Object.assign({}, ...states.map((s) => s.q)), f };
}

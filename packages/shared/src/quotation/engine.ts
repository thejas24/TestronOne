/**
 * SPEC-0005-ADD-002: quotation state -> BOM, sections and offer (port of the POC's poc/engine.js).
 * Pure: no database, screen or clock. Differences from the POC: no shared tables are written,
 * and money is exact integer minor units (decimal.ts) instead of floats.
 */
import { isBlank, lineAmountMinor, parseDecimal, percentOfMinor, toMinor } from "./decimal.js";
import { PART_FORMATS } from "./formats.js";
import { MATERIALS, generatePart, inputFields } from "./rules.js";
import type { Deliverables, GenLine, GenResult, Inputs, PartState, QuoteFields, QuotePartType, QuoteState, RuleTables, ScopeEvidence, Supply } from "./types.js";

/** A BOM line after edits and supply are applied. */
export type DerivedLine = Omit<GenLine, "qty"> & {
  qty: number | string;
  /** [field, rule value] where the rule now gives another value than the one the user kept. */
  old: Array<[string, string | number]>;
  ed?: boolean;
  ev: ScopeEvidence | null;
  sp: Supply;
};

/** One row of the price table. `k` for BOM groups or lines, `x` for extra charges. */
export type PriceRow = { k?: string; x?: number; g?: string; d: string; s: string; n?: number; m: string; h: string; q: number | string; u: string; r: string; a: number };

export type Section = { t: string; b: string; x: string; ed: boolean; stale: boolean };

export type Totals = { goods: number; fr: number; sub: number; dp: number; dis: number; tax: number; total: number; miss: number };

export type DrawingPart = { ok: boolean; show: boolean; text: string; def: string; cust: boolean };
export type Drawing = { p: Record<string, DrawingPart>; nums: boolean; dim: boolean; cap: string; strand: boolean };

export type DerivedPart = {
  type: QuotePartType;
  f: Record<string, string | string[]>;
  v: Inputs;
  g: GenResult;
  all: DerivedLine[];
  lines: DerivedLine[];
  cust: DerivedLine[];
  none: DerivedLine[];
  at: (key: string) => Supply;
  groups: string[];
  sec: Section[];
  rows: PriceRow[];
  dr: Drawing | null;
  form: PartState["form"] | null;
  frows: Array<[string, string]>;
  fb: boolean;
  on: Record<string, boolean>;
  pending: boolean;
  ok: boolean;
  gantt: Array<[string, number, number]>;
  tot: Totals;
};

/** Row key of the one-price "set" layout; its rate is kept in PartState.gp under this key. */
export const SET_ROW = "set";

/**
 * House defaults from the owner's quotes (2026-12-24): machines are priced as one set with an
 * a), b), c) list, spares line by line. Other parts keep the POC's group layout.
 */
export function applyHouseDefaults(type: QuotePartType, q: PartState): PartState {
  if (type === "machine") q.mode = "set";
  if (type === "spares") q.mode = "item";
  return q;
}

const EDITABLE = ["item", "spec", "moc", "qty", "unit"] as const;
type Editable = (typeof EDITABLE)[number];

/** A new part with the default inputs, merged with `v` (POC ENGINE.fresh). */
export function freshPart(type: QuotePartType, v: Inputs = {}, rules?: RuleTables): PartState {
  const t = PART_FORMATS[type];
  const defaults = Object.fromEntries(inputFields(type, rules).map((f) => [f.id, Array.isArray(f.default) ? [...f.default] : f.default]));
  return {
    v: { ...defaults, ...v },
    x: Object.fromEntries(t.extra.map((e) => [e[0], e[2]])),
    e: {},
    se: {},
    sp: {},
    pre: "line",
    add: [],
    pr: {},
    hs: {},
    gp: {},
    mode: "group",
    ex: t.ex.map((l) => [...l]),
    t: { ...t.term },
    on: { toc: type === "machine" },
    pending: true,
    ok: false,
  };
}

/** HSN or SAC code suggested for a row (POC rule; to be confirmed per item in Masters). */
export function suggestHsn(type: QuotePartType, l: DerivedLine | null, group: string): string {
  if (type === "machine" && group === "Extruder" && !l) return "8477.20.00";
  if (type === "spares") {
    const byKey: Record<string, string> = { sh: "8483.10.99", cv: "8477.90.00", kn: "8477.90.00", ot: "8477.90.00", tip: "8477.90.00", br: "8477.90.00" };
    return (l ? byKey[l.key] : group === "Requested spares" ? "8477.90.00" : "") || "To confirm";
  }
  return group === "Services" || (type === "service" && group === "Manpower") ? "SAC 998739" : "To confirm";
}

/** Equipment in the machine drawing: [part, label, BOM key or barrel kind it needs]. */
export const DRAWING_PARTS: ReadonlyArray<[string, string, string]> = [["motor", "Main motor", "motor"], ["gear", "Gearbox", "gear"], ["feed", "Main feeder", "mf"], ["liq", "Liquid dosing", "lp"], ["vent", "Vent", "Vent"], ["side", "Side feeder", "sf"], ["vac", "Vacuum", "Vac"], ["screen", "Screen changer", "sc"], ["die", "Die", "di"], ["pel", "Pelletizer", "pel"]];

function drawing(q: PartState, g: GenResult, lines: DerivedLine[]): Drawing {
  const d = q.dr ?? {};
  const has = (k: string) => lines.some((l) => l.key === k && l.sp !== "N");
  const cust = (k: string) => lines.some((l) => l.key === k && l.sp === "C");
  const on = (t: string) => g.strip.some((s) => (s.k ?? s.t) === t);
  const p: Record<string, DrawingPart> = {};
  for (const [k, l, need] of DRAWING_PARTS) {
    const ok = need === "Vent" || need === "Vac" ? on(need) : need === "pel" ? has("pe") || (has("di") && q.v.pel !== "Strand") : has(need);
    p[k] = { ok, show: ok && (d.show?.[k] ?? k !== "pel"), text: d.text?.[k] ?? l, def: l, cust: cust(need === "Vac" ? "vp" : need === "pel" ? "pe" : need) };
  }
  return { p, nums: d.nums !== false, dim: d.dim !== false, cap: d.cap || "General arrangement", strand: q.v.pel === "Strand" };
}

/** Starting scopes for a machine: [label, groups set to Not needed]. */
export const SCOPE_PRESETS: Record<string, [string, string[]]> = {
  line: ["Complete line", []],
  extruder: ["Extruder only", ["Feeding and venting", "Die and downstream"]],
  extfeed: ["Extruder with feeding", ["Die and downstream"]],
  extdown: ["Extruder with downstream", ["Feeding and venting"]],
};

const starts = (k: QuotePartType, q: PartState, l: DerivedLine): Supply =>
  l.src === "opt" || (k === "machine" && (SCOPE_PRESETS[q.pre || "line"]?.[1] ?? []).includes(l.grp) && !["vp", "sf", "di"].includes(l.key)) ? "N" : "T";

const deliverOf = (q: PartState): Deliverables | null => (q.deliver && q.deliver.a.length ? q.deliver : null);

const CUSTOMER_ITEM_CONDITIONS: Record<QuotePartType, string[]> = {
  machine: ["Drawings and technical data to be shared before design freeze", "Items needed for assembly must reach our works on the agreed date", "Delay or mismatch may change the delivery date and price"],
  spares: ["Drawings or samples to be shared before manufacture", "Delay or mismatch may change the delivery date and price"],
  service: ["Items must be ready at site before the visit starts", "Delay or mismatch may change the visit dates and price"],
  rnd: ["Material must reach our works before the agreed trial date, with data sheets", "Delay or a different grade may change the trial dates and price"],
};

/** Text and warnings that depend on who supplies what. Changes g.S and g.fl. */
function scope(k: QuotePartType, g: GenResult, at: (key: string) => Supply, all: DerivedLine[], cust: DerivedLine[], dv: Deliverables | null, safe: string[] | null) {
  const S = g.S;
  const nm = (y: string) => all.find((l) => l.key === y)?.item.toLowerCase();
  const fl = g.fl;
  if (k === "machine") {
    S["Scope of supply"] = ["Design, manufacture and assembly of items listed", ...(at("fat") === "T" ? ["Factory acceptance test at our works"] : ["No-load trial at our works"]), "Operation and maintenance manual", ...(at("in") === "T" ? ["Supervision of erection and commissioning"] : []), ...(at("tr") === "T" ? ["Operator training"] : []), ...(at("sat") === "T" ? ["Site acceptance test"] : [])];
    S.Exclusions = ["Civil work and foundations", "Power cabling up to the panel", ...(at("ch") === "N" ? ["Chiller and cooling tower"] : []), ...(at("cmp") === "N" ? ["Air compressor"] : []), "Unloading at site and raw material for trials", ...(at("in") !== "T" ? ["Installation and commissioning"] : [])];
    if (at("motor") === "C") S["Technical specification"] = (S["Technical specification"] ?? []).map((x) => (/^Main motor/.test(x) ? x + ", supplied by customer" : x));
    for (const y of ["motor", "gear", "lube", "coup", "sh", "el", "fr", "bf", "bc", "dr", "cp", "il"]) if (at(y) === "N" && all.some((l) => l.key === y)) fl.push(`The machine cannot run without the ${nm(y)}, but it is marked Not needed. Choose Testron or Customer.`);
    if (g.strip.some((s) => (s.k ?? s.t) === "Vac") && at("vp") === "N") fl.push("There is a vacuum vent barrel, but nobody supplies the vacuum pump.");
    if (g.strip.some((s) => (s.k ?? s.t) === "Side") && at("sf") === "N") fl.push("There is a side-feed barrel, but nobody supplies the side feeder.");
    if (at("pe") === "T" && at("wb") === "N") fl.push("Testron supplies the strand pelletizer, but nobody supplies the water bath.");
    if (at("pe") === "T" && at("di") === "N") fl.push("Testron supplies the pelletizer, but nobody supplies the strand die.");
  }
  if (k === "spares" && at("in") === "T") S.Exclusions = (S.Exclusions ?? []).filter((x) => !/^Fitting/.test(x));
  if (dv) S[dv.t] = dv.a;
  if (safe) S["Safety conditions"] = safe;
  if (cust.length) S["Conditions for customer-supplied items"] = ["Items must match the required specification listed", ...CUSTOMER_ITEM_CONDITIONS[k], "Testron warranty does not cover customer-supplied items"];
}

/** Clamps a discount percent to 0..100, keeping its exact text. */
export function clampPercent(value: unknown): string {
  const d = parseDecimal(value);
  if (!d || d.units <= 0n) return "0";
  if (d.units > 100n * 10n ** BigInt(d.scale)) return "100";
  const digits = d.units.toString().padStart(d.scale + 1, "0");
  return d.scale ? `${digits.slice(0, -d.scale)}.${digits.slice(-d.scale)}` : digits;
}

/** Works out one part of the quotation (POC ENGINE.derive, for S.type). */
export function derivePart(S: QuoteState, type: QuotePartType = S.type): DerivedPart {
  const k = type;
  const q = S.q[k];
  if (!q) throw new Error(`The quotation has no ${k} part.`);
  const xs = q.x;
  const g = generatePart(k, q.v, { rules: S.m.rules, masters: S.m, barrels: q.bl ?? null, barrelsLd: q.blLd ?? null, formBom: q.fb ?? null, extra: xs });
  const all: DerivedLine[] = [
    ...g.L.map((l) => ({ ...l, old: [], ev: null, sp: "T" as Supply })),
    ...q.add.map((x) => ({ key: x.key, grp: x.g || "Additional items", item: x.item, spec: x.spec, mocs: S.m.materials?.[x.m]?.length ? S.m.materials[x.m]! : (Object.hasOwn(MATERIALS, x.m) && MATERIALS[x.m as keyof typeof MATERIALS].length ? MATERIALS[x.m as keyof typeof MATERIALS] : MATERIALS.none), moc: x.moc, qty: x.qty, unit: x.unit, src: "man", why: x.ml ? "From the machine model BOM" : "Added by you from the item list", old: [], ev: null, sp: "T" as Supply })),
  ];
  // A user's edit wins over the rule. If the rule later gives another value, the line keeps the edit and is marked.
  for (const l of all) {
    const e = q.e[l.key];
    if (!e) continue;
    for (const f of Object.keys(e)) {
      if (!(EDITABLE as readonly string[]).includes(f)) continue;
      const field = f as Editable;
      const edit = e[f];
      if (!edit) continue;
      if (l.src !== "man" && String(edit.b) !== String(l[field])) l.old.push([field, l[field]]);
      if (field === "qty") l.qty = edit.v;
      else l[field] = String(edit.v);
      l.ed = true;
    }
  }
  // CHG-000074: a retired-material warning goes once the user has chosen that line's material.
  // Keyed by line, so two lines with the same name (4D and 6D closed barrels) are told apart.
  g.fl = [...g.fl, ...Object.entries(g.retired ?? {}).filter(([key]) => !q.e[key]?.moc).map(([, m]) => m)];
  for (const l of all) {
    const e = q.sp[l.key];
    l.ev = e ?? null;
    l.sp = e?.s ?? (l.moc === "Customer supply" ? "C" : starts(k, q, l));
    if (l.sp === "T" && l.moc === "Customer supply") l.moc = "Bought-out item";
  }
  const lines = all.filter((l) => l.sp === "T");
  const cust = all.filter((l) => l.sp === "C");
  const none = all.filter((l) => l.sp === "N");
  const at = (y: string): Supply => all.find((l) => l.key === y)?.sp ?? "N";
  const groups = [...new Set(lines.map((l) => l.grp))];
  const safe = Array.isArray(xs._safe) ? xs._safe : null;
  scope(k, g, at, all, cust, deliverOf(q), safe);
  // Materials on the specification page follow the BOM, including edits.
  if (k === "machine") {
    const mats: Array<[string, string]> = [["Screw shafts", "sh"], ["Screw elements", "el"], ["Barrels", "bc"], ["Main feeder", "mf"]];
    g.S["Materials of construction"] = mats.flatMap(([n, y]) => {
      const l = all.find((z) => z.key === y);
      return l && l.sp !== "N" ? [`${n}: ${l.sp === "C" ? "Customer supply" : l.moc}`] : [];
    });
  }
  const sec: Section[] = Object.entries(g.S).map(([t, a]) => {
    const b = a.join("\n");
    const e = q.se[t];
    return { t, b, x: e ? e.v : b, ed: !!e, stale: !!e && e.b !== b };
  });
  const letter = (i: number) => String.fromCharCode(65 + i);
  const rows: PriceRow[] =
    q.mode === "item"
      ? lines.map((l) => ({ k: l.key, g: l.grp, d: l.item, s: l.spec, m: l.moc === "Not applicable" ? "Service" : l.moc, h: q.hs[l.key] ?? suggestHsn(k, l, l.grp), q: l.qty, u: l.unit, r: q.pr[l.key] ?? "", a: 0 }))
      : q.mode === "set"
      ? // House layout (owner's quotes): the plant at "1 set", its BOM groups listed a), b), c).
        [{ k: SET_ROW, d: PART_FORMATS[k].name, s: groups.map((G, i) => `${String.fromCharCode(97 + i)}) ${G}`).join("\n"), n: lines.length, m: "As per BOM", h: q.hs[SET_ROW] ?? suggestHsn(k, null, groups[0] ?? ""), q: 1, u: "Set", r: q.gp[SET_ROW] ?? "", a: 0 }]
      : groups.map((G, i) => ({ k: G, d: `${G} (BOM ${letter(i)})`, s: "", n: lines.filter((l) => l.grp === G).length, m: "As per BOM", h: q.hs["g:" + G] ?? suggestHsn(k, null, G), q: 1, u: "Lot", r: q.gp[G] ?? "", a: 0 }));
  q.ex.forEach((e, i) => rows.push({ x: i, d: e[0], s: "", m: e[1], h: e[2], q: e[3], u: e[4], r: e[5], a: 0 }));
  const tot = offerTotals(rows, q.t.freight, S.f.discount, S.f.tax);
  const tf = { ...S.f, ...xs, ...q.t };
  return {
    type: k,
    f: tf,
    v: q.v,
    g,
    all,
    lines,
    cust,
    none,
    at,
    groups,
    sec,
    rows,
    dr: k === "machine" ? drawing(q, g, all) : null,
    form: q.form ?? null,
    frows: q.rows ?? [],
    fb: !!q.fb,
    on: q.on,
    pending: q.pending,
    ok: q.ok,
    gantt: PART_FORMATS[k].gantt,
    tot,
  };
}

/**
 * Prices the rows (sets each row's amount) and totals them, in minor units: goods, plus freight,
 * less the discount on goods only, then tax on the net. A blank rate is "not priced yet": it adds
 * nothing and counts as missing. Rounding is half up, once per amount.
 */
export function offerTotals(rows: Array<{ q: number | string; r: string; a: number }>, freight: unknown, discountPercent: unknown, taxPercent: unknown): Totals {
  let goods = 0;
  let miss = 0;
  for (const r of rows) {
    if (isBlank(r.r)) {
      r.a = 0;
      if (parseDecimal(r.q)?.units) miss++;
      continue;
    }
    r.a = lineAmountMinor(r.q, r.r);
    goods += r.a;
  }
  const fr = toMinor(freight);
  const dpText = clampPercent(discountPercent);
  const dis = percentOfMinor(goods, dpText);
  const net = goods + fr - dis;
  const tax = percentOfMinor(net, taxPercent);
  return { goods, fr, sub: goods + fr, dp: Number(dpText), dis, tax, total: net + tax, miss };
}

/** Purpose of each barrel in a layout, for the drawing: [kind, purpose, opening]. */
export function barrelPurposes(st: ReadonlyArray<{ t: string; k?: string }>): Array<[string, string, string]> {
  const n = st.length;
  const as = (s: { t: string; k?: string }) => s.k ?? s.t;
  const v = st.findIndex((s) => as(s) === "Vent");
  const cut = v > 0 ? v : Math.round(n * 0.4);
  // CHG-000082: an own barrel type is drawn like the type it behaves like, with its own name as the opening.
  return st.map((s, i) => {
    const p: [string, string, string] = as(s) === "Feed" ? ["feed", "Main feeding", "Feed opening"]
      : as(s) === "Vent" ? ["vent", "Atmospheric venting", "Open vent"]
      : as(s) === "Side" ? ["side", "Side feeding", "Side-feed opening"]
      : as(s) === "Vac" ? ["vac", "Vacuum degassing", "Vacuum vent"]
      : ["close", i === n - 1 ? "Pressure build-up" : i < cut ? "Conveying and melting" : "Mixing and dispersion", "Closed"];
    if (s.k) p[2] = s.t;
    return p;
  });
}

export type { QuoteFields };

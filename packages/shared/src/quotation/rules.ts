/**
 * SPEC-0005-ADD-002: generation rules, ported from the handover POC (poc/rules.js).
 * Quantities, limits and energy values are the POC's samples until Testron confirms its own in
 * Masters. Differences from the POC: rule tables and masters are passed in (the POC overwrote
 * shared tables on every run), and an unknown material gives a warning instead of a crash.
 * Expressions are kept as in the POC so the generated text matches it character for character.
 */
import type { CalcRow, FormBomRow, GenLine, GenResult, InputField, InputOption, Inputs, InputValue, BarrelSpec, MaterialLists, MaterialRef, QuotePartType, RuleMasters, RuleTables, StripCell } from "./types.js";

/**
 * Built-in material lists, and the starting rows of the Materials master. New names are only ever
 * added at the end: older polymer tables point at screw and barrel materials by position.
 * CHG-000074: screw, barrel and shaft grades added from extruder makers' literature (Coperion,
 * Reifenhäuser, Husyca, voestalpine Böhler, Kennametal) and spline-shaft catalogues.
 */
export const MATERIALS = {
  screw: ["EN 41B, nitrided", "D2 tool steel", "M2 high speed steel", "PM-HIP tool steel", "SS 316L", "Nickel alloy", "38CrMoAl (1.8509), nitrided", "34CrAlNi7-10 (1.8550), nitrided", "CPM 10V powder tool steel", "Hastelloy C276"],
  barrel: ["EN 41B, nitrided", "Bimetallic liner, wear grade", "Bimetallic liner, corrosion grade", "PM-HIP liner", "SS 316L", "38CrMoAl (1.8509), nitrided", "34CrAlNi7-10 (1.8550), nitrided liner", "CPM 10V liner", "WPR-29 HIP liner", "Stellite-coated liner"],
  shaft: ["EN 24", "EN 19", "17-4 PH stainless", "Maraging steel", "34CrNiMo6 (1.6582)", "AISI 4340"],
  body: ["Mild steel, powder coated", "SS 304", "SS 316", "SS 316L", "Cast iron"],
  die: ["Tool steel, hardened", "Tool steel, hard chrome plated", "SS 316L", "Nickel alloy"],
  heat: ["Cast aluminium", "Cast bronze", "Ceramic band", "Cartridge, SS sheath"],
  seal: ["Nitrile (NBR)", "Viton (FKM)", "PTFE", "Copper"],
  knife: ["Tool steel", "Tungsten carbide", "Stellite tipped"],
  // CHG-000081: no built-in bearings; the Materials master supplies them.
  bearing: [],
  none: ["Bought-out item", "As per maker", "Customer supply", "Not applicable"],
} as const satisfies Record<string, readonly string[]>;
const M = MATERIALS;

/** CHG-000074: the material types the Materials master holds ("none" stays built in: the rules read its names). */
export const MATERIAL_KINDS = ["screw", "barrel", "shaft", "body", "die", "heat", "seal", "knife", "bearing"] as const;
export type MaterialKind = (typeof MATERIAL_KINDS)[number];
export const MATERIAL_KIND_LABELS: Record<MaterialKind, string> = { screw: "Screw elements", barrel: "Barrels", shaft: "Screw shafts", body: "Bodies and frames", die: "Dies and heads", heat: "Heaters", seal: "Seals", knife: "Pelletizer knives", bearing: "Bearings" };

/** A polymer table entry's screw or barrel material: its name, or (older tables) its position in the built-in list. */
export function materialName(kind: "screw" | "barrel", ref: MaterialRef | undefined): string {
  if (typeof ref === "string") return ref;
  return (typeof ref === "number" ? MATERIALS[kind][ref] : undefined) ?? "";
}

/**
 * Gives each generated line the Materials master's list for its type. A material the rules chose
 * that the master no longer has becomes the list's first; a material from the customer's form
 * (not a built-in name) is kept as written.
 */
function withMaterialLists(L: GenLine[], lists: MaterialLists | undefined, retired: Record<string, string>): GenLine[] {
  if (!lists) return L;
  return L.map((l) => {
    const kind = MATERIAL_KINDS.find((k) => MATERIALS[k] === l.mocs);
    const list = kind ? lists[kind] : undefined;
    if (!kind || !list || !list.length) return l;
    const builtIn = (MATERIALS[kind] as readonly string[]).includes(l.moc);
    if (list.includes(l.moc) || !builtIn) return { ...l, mocs: list };
    const moc = list[0] ?? l.moc;
    retired[l.key] = (`${l.item}: ${l.moc} is no longer in the Materials master, so ${moc} is shown. Choose the material in Bill of Materials.`);
    return { ...l, mocs: list, moc };
  });
}

/** The POC's sample rule tables. Seeded into Masters as Unconfirmed. */
export const DEFAULT_RULE_TABLES: RuleTables = {
  P: {
    "PP / PE compound": [0.18, 0, 0],
    "Colour masterbatch": [0.24, 1, 0],
    "CaCO3 / talc filled compound": [0.16, 1, 1],
    "Glass filled PA / PBT": [0.22, 3, 3],
    "Flame retardant compound (halogenated)": [0.2, 5, 2],
    "ABS / PC blend": [0.22, 0, 0],
    "TPE / TPU": [0.24, 0, 0],
    "Biodegradable (PLA / PBAT)": [0.2, 4, 4],
    "Food or pharma grade": [0.2, 4, 4],
  },
  CAP: { 20: 15, 27: 50, 32: 90, 40: 200, 52: 450, 65: 900, 75: 1400, 95: 2800 },
  HK: { 20: 0.8, 27: 1.2, 32: 1.6, 40: 2.5, 52: 4, 65: 6, 75: 8, 95: 12 },
};

/** The POC's sample machine masters (gearbox Do/Di and specific torque limit). */
export const DEFAULT_RULE_MASTERS: RuleMasters = { doDi: "1.55", torqueLimit: "11.3" };

/** Screw diameters the rules know (mm). */
export const SCREW_DIAMETERS = [20, 27, 32, 40, 52, 65, 75, 95] as const;
const D: readonly number[] = SCREW_DIAMETERS;
const MOTORS = [5.5, 7.5, 11, 15, 18.5, 22, 30, 37, 45, 55, 75, 90, 110, 132, 160, 200, 250, 315, 400, 500, 630, 800, 1000];
export const LD_RATIOS = [32, 36, 40, 44, 48, 52, 60] as const;

/** POC `num`: a non-negative number, 0 when not a number. */
const num = (v: unknown): number => Math.max(0, Number(v) || 0);
const up = Math.ceil;
const str = (v: InputValue | undefined): string => String(v ?? "");
const list = (v: InputValue | undefined): string[] => (Array.isArray(v) ? v : []);

/** Heater kW per barrel for a diameter, or for the nearest known diameter. */
function hkw(HK: RuleTables["HK"], d: number): number {
  return HK[d] ?? HK[D.reduce((a, b) => (Math.abs(b - d) < Math.abs(a - d) ? b : a))] ?? 0;
}

/** Nearest value in a list (POC `near`). */
export function nearest(values: readonly number[], n: number): number {
  return values.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a));
}

type Field = [id: string, label: string, kind: InputField["kind"], options: readonly InputOption[], dflt: InputValue, help: string, lead?: 1];
const toField = ([id, label, kind, options, dflt, help, lead]: Field): InputField => ({ id, label, kind, options, default: dflt, help, lead: lead === 1 });

/** The inputs asked for each part, in order. Material options follow the rule tables in use. */
export function inputFields(type: QuotePartType, rules: RuleTables = DEFAULT_RULE_TABLES): InputField[] {
  const PN = Object.keys(rules.P);
  const mm: Array<readonly [number, string]> = D.map((d) => [d, `${d} mm`] as const);
  const LD = [...LD_RATIOS];
  const fields: Record<QuotePartType, Field[]> = {
    machine: [
      ["poly", "Material to be processed", "sel", PN, "Colour masterbatch", "Decides motor power and screw/barrel metallurgy", 1],
      ["out", "Required output (kg/hr)", "num", [], 150, "Decides screw size, motor and strands"],
      ["d", "Screw diameter", "sel", [["auto", "Suggest from output"], ...mm], "auto", "Leave on suggest, or fix it yourself"],
      ["ld", "L/D ratio", "sel", LD, 40, "Decides process length and barrel count"],
      ["rpm", "Screw speed (rpm)", "num", [], 600, "Used for the torque check"],
      ["kw", "Main motor (kW)", "num", [], "", "Leave blank to calculate it"],
      ["side", "Side feeders", "sel", [0, 1, 2], 1, "Adds a feeder and a side-feed barrel each"],
      ["liq", "Liquid dosing", "sel", ["No", "Yes"], "No", "Adds pump and injection nozzle"],
      ["vac", "Vacuum venting", "sel", ["Yes", "No"], "Yes", "Adds vent barrel, pump and trap"],
      ["pel", "Pelletizing method", "sel", ["Strand", "Die-face, air cooled", "Water ring", "Underwater"], "Strand", "Decides the downstream line"],
      ["auto", "Control system", "sel", ["PLC with touch screen", "PLC with recipe and data logging", "Basic panel with PID controllers"], "PLC with touch screen", "Decides the control panel"],
    ],
    // POC: spares and service take diameter and L/D as free numbers.
    spares: [
      ["ser", "Machine model or serial no.", "txt", [], "Sample machine 01", "Later this will fetch size and history", 1],
      ["d", "Screw diameter", "num", [], 40, "Decides the size of every part"],
      ["ld", "L/D ratio", "num", [], 40, "Decides length and element count"],
      ["poly", "Material being processed", "sel", PN, "CaCO3 / talc filled compound", "Suggests the metallurgy", 1],
      ["wear", "Wear level", "sel", ["Light", "Medium", "Heavy"], "Medium", "Light 30%, medium 60%, heavy 100% of screw length"],
      ["nb", "Barrels to replace", "num", [], 3, "Used only if Barrels is ticked"],
      ["parts", "Parts needed", "chk", ["Screw elements", "Shafts", "Barrels", "Heaters", "Thermocouples", "Die and nozzles", "Pelletizer knives", "Gearbox seals"], ["Screw elements", "Shafts", "Barrels"], "", 1],
    ],
    service: [
      ["kind", "Service type", "sel", ["Breakdown visit", "Preventive maintenance", "Annual contract (AMC)", "Installation and commissioning", "Gearbox or machine overhaul"], "Preventive maintenance", "Decides base days and checklist", 1],
      ["ser", "Machine model or serial no.", "txt", [], "Sample machine 01", "Later this will fetch machine history"],
      ["d", "Screw diameter", "num", [], 65, "65 mm and above adds one day"],
      ["age", "Machine age (years)", "num", [], 6, "Above 5 years adds an alignment check"],
      ["vis", "Visits", "num", [], 1, "For an AMC, visits per year"],
      ["loc", "Site location", "sel", ["Local", "Other state", "Overseas"], "Other state", "Decides travel days"],
      ["area", "Areas to attend", "chk", ["Gearbox", "Screws and barrels", "Heating and cooling", "Electrical and control", "Vacuum system", "Pelletizer"], ["Gearbox", "Screws and barrels", "Electrical and control"], "", 1],
    ],
    rnd: [
      ["poly", "Material", "sel", PN, "Biodegradable (PLA / PBAT)", "Suggests screw metallurgy for the trial", 1],
      ["goal", "Target result", "txt", [], "Uniform dispersion with stable pellets", "Written into the objective", 1],
      ["fil", "Filler or additive (%)", "num", [], 20, "Splits the raw material quantity"],
      ["tri", "Number of trials", "num", [], 5, "Multiplies material, time and tests"],
      ["bat", "Batch per trial (kg)", "num", [], 25, "Decides material and running time"],
      ["d", "Trial extruder", "sel", mm.slice(0, 4), 27, "Decides trial throughput"],
      ["rm", "Raw material supplied by", "sel", ["Customer", "Testron"], "Customer", "Customer supply is marked as not charged"],
      ["rep", "Report", "sel", ["Detailed report with recommendations", "Summary report"], "Detailed report with recommendations", "Sets reporting days"],
      ["tests", "Tests on each trial", "chk", ["Melt flow index", "Tensile", "Impact", "Ash content", "Moisture", "Dispersion check", "DSC"], ["Melt flow index", "Tensile", "Dispersion check"], "", 1],
    ],
  };
  return fields[type].map(toField);
}

/** Display names of the four parts. */
export const PART_NAMES: Record<QuotePartType, string> = {
  machine: "New / custom machinery",
  spares: "Machinery spares",
  service: "Service and maintenance",
  rnd: "Process development / R&D",
};

/** Lines a customer may or may not want: they start as Not needed. */
export const OPTIONAL_LINE_KEYS: ReadonlySet<string> = new Set(["ldr", "vst", "mp", "cv", "ch", "cmp", "sat", "rsp", "trn"]);

type Line = [key: string, grp: string, item: string, spec: string, mocs: readonly string[], moc: string, qty: number, unit: string, src: string, why: string];
const line = ([key, grp, item, spec, mocs, moc, qty, unit, src, why]: Line): GenLine => ({ key, grp, item, spec, mocs, moc, qty, unit, src, why });

/** Rule tables entry for a material, or the first entry with a warning when the material is not in the tables. */
function material(P: RuleTables["P"], poly: string, fl: string[]): readonly [number, MaterialRef, MaterialRef] {
  const p = P[poly];
  if (p) return p;
  fl.push(`"${poly}" is not in the material rule tables. Choose the material in Inputs.`);
  return [0, 0, 0];
}

export type GenContext = { rules: RuleTables; masters: RuleMasters; barrels?: ReadonlyArray<string | BarrelSpec> | null; barrelsLd?: number | null; formBom?: FormBomRow[] | null; extra?: Record<string, string | string[]> };

// ---------------------------------------------------------------- CHG-000075: barrel layout

/** The owner's barrel rules (2026-12-26): feed 4D or 6D, never heated; middle 1D, 4D or 6D; last 2D or 4D; 250 W heaters by length. */
export const DEFAULT_BARREL_RULES: Required<Pick<RuleTables, "BL" | "HPB" | "HW">> = {
  BL: { feed: [4, 6], middle: [1, 4, 6], last: [2, 4] },
  HPB: { "1": 0, "2": 2, "4": 4, "6": 6 },
  HW: 250,
};

/** CHG-000082: the four built-in barrel types after the feed, with their names on screen. */
export const BARREL_BEHAVIOURS: ReadonlyArray<readonly [type: "Closed" | "Vent" | "Side" | "Vac", label: string]> = [["Closed", "Closed"], ["Vent", "Atmospheric vent"], ["Side", "Side feed"], ["Vac", "Vacuum vent"]];

/** CHG-000082: the built-in type a barrel counts as: itself for Feed and the four built-ins, an own type's "behaves like", else Closed. */
export function barrelBehaviour(t: string, rules?: Pick<RuleTables, "BT"> | null): string {
  if (t === "Feed" || BARREL_BEHAVIOURS.some(([b]) => b === t)) return t;
  return rules?.BT?.find((b) => b.t === t)?.as ?? "Closed";
}

/** CHG-000082: barrel types offered after the feed: the four built-ins, then the company's own in use. */
export function barrelTypesOf(rules?: Pick<RuleTables, "BT"> | null): Array<{ t: string; label: string; as: string }> {
  return [...BARREL_BEHAVIOURS.map(([t, label]) => ({ t, label, as: t })), ...(rules?.BT ?? []).filter((b) => !b.off).map((b) => ({ t: b.t, label: b.t, as: b.as }))];
}

/** CHG-000082: a BOM line key for an own barrel type, from its name, so it stays with the type when the list changes. */
export function barrelTypeKey(t: string): string {
  return "bx-" + (t.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "type");
}

/** CHG-000082: a built-in barrel type name, Feed or a name reserved by JavaScript objects; own types can't use these. */
export function reservedBarrelTypeName(n: string): boolean {
  const l = n.trim().toLowerCase();
  return l === "feed" || BARREL_BEHAVIOURS.some(([v, label]) => v.toLowerCase() === l || label.toLowerCase() === l) || n === "__proto__" || n === "prototype" || n in Object.prototype;
}

const cellColour = (t: string) => (t === "Feed" || t === "Side" ? "k" : t === "Closed" ? "" : "o");

/** A layout entry as written by any version: a bare type (older drafts, 4D) or type and length. */
export function barrelSpecs(bl: ReadonlyArray<string | BarrelSpec>): BarrelSpec[] {
  const out: BarrelSpec[] = [];
  for (const b of bl as ReadonlyArray<unknown>) {
    if (typeof b === "string") out.push({ t: b, len: 4 });
    else if (b && typeof b === "object" && typeof (b as BarrelSpec).t === "string" && Number.isInteger((b as BarrelSpec).len) && (b as BarrelSpec).len > 0) out.push({ t: (b as BarrelSpec).t, len: (b as BarrelSpec).len });
  }
  return out;
}

/** Preference order for a position: 4D first, then the rest from long to short. */
const prefer = (list: readonly number[]) => [...list].sort((a, b) => (a === 4 ? -1 : b === 4 ? 1 : b - a));

/** Middle lengths making `rest` exactly: the fewest barrels that are not 4D, then as many 4D as possible. Null when none. */
function middleFill(rest: number, lens: readonly number[]): number[] | null {
  type Best = { four: number; count: number; take: number[] } | null;
  const best: Best[] = Array.from({ length: rest + 1 }, () => null);
  best[0] = { four: 0, count: 0, take: [] };
  for (let r = 1; r <= rest; r++) {
    for (const l of lens) {
      const prev = r - l >= 0 ? best[r - l] : null;
      if (!prev) continue;
      const cand = { four: prev.four + (l === 4 ? 1 : 0), count: prev.count + 1, take: [...prev.take, l] };
      const cur = best[r];
      const odd = (b: { four: number; count: number }) => b.count - b.four;
      if (!cur || odd(cand) < odd(cur) || (odd(cand) === odd(cur) && cand.four > cur.four)) best[r] = cand;
    }
  }
  const got = best[rest];
  // 4D barrels first, the odd lengths just before the last barrel.
  return got ? [...got.take].sort((a, b) => (a === 4 ? -1 : b === 4 ? 1 : b - a)) : null;
}

/** Barrel types by position, as the rules have always placed them (vent and side feed at 3 and 4, vacuum before the last). */
function placeTypes(n: number, side: number, vac: boolean): string[] {
  const t: string[] = Array.from({ length: n }, (_, i) => (i ? "Closed" : "Feed"));
  if (side && n > 4) {
    t[2] = "Vent";
    t[3] = "Side";
  }
  if (side > 1 && n > 6) t[5] = "Side";
  if (vac && n > 2) t[n - 2] = "Vac";
  return t;
}

/**
 * The suggested layout for an L/D: feed and last barrel 4D where they can be, the middle filled
 * with as many 4D as possible, other allowed lengths only to make up the rest. Null when the
 * allowed lengths cannot make the L/D exactly.
 */
export function suggestBarrels(ld: number, side: number, vac: boolean, rules: Pick<RuleTables, "BL"> = DEFAULT_BARREL_RULES): BarrelSpec[] | null {
  const BL = rules.BL ?? DEFAULT_BARREL_RULES.BL;
  // Only the L/D range the wizard allows is solved: a huge value must not tie up the server.
  if (!Number.isInteger(ld) || ld < 16 || ld > 80) return null;
  for (const f of prefer(BL.feed)) {
    for (const l of prefer(BL.last)) {
      const rest = ld - f - l;
      if (rest < 0) continue;
      const mid = middleFill(rest, BL.middle);
      if (!mid) continue;
      const lens = [f, ...mid, l];
      const types = placeTypes(lens.length, side, vac);
      return lens.map((len, i) => ({ t: types[i]!, len }));
    }
  }
  return null;
}

export type BarrelLayout = {
  cells: BarrelSpec[];
  /** True when the user's own layout is used. */
  custom: boolean;
  /** Total heating in kW: barrel heaters, plus the die heaters when set. */
  kw: number;
  heaters: number;
  why: string;
  heatWhy: string;
  fl: string[];
  /** Layout problems that stop submission: lengths that do not add up, or a length not allowed at its position. */
  block: string[];
};

const lengthsText = (cells: BarrelSpec[]) => {
  const count = new Map<number, number>();
  for (const c of cells) count.set(c.len, (count.get(c.len) ?? 0) + 1);
  return [...count].sort((a, b) => b[0] - a[0]).map(([len, k]) => `${k} × ${len}D`).join(" + ");
};

/** The layout a machine uses: the user's while it still matches the side feeds and vacuum, else the suggested one. */
export function barrelLayout(ld: number, side: number, vac: boolean, rules: RuleTables, edited: ReadonlyArray<string | BarrelSpec> | null | undefined, editedFor?: number | null): BarrelLayout {
  const BL = rules.BL ?? DEFAULT_BARREL_RULES.BL;
  const HPB = rules.HPB ?? DEFAULT_BARREL_RULES.HPB;
  const HW = rules.HW ?? DEFAULT_BARREL_RULES.HW;
  const fl: string[] = [];
  const block: string[] = [];
  if (!Number.isInteger(ld) || ld < 16 || ld > 80) block.push(`The L/D must be a whole number from 16 to 80 (now ${Number.isFinite(ld) ? ld : "blank"}).`);
  let cells: BarrelSpec[] | null = null;
  let custom = false;
  const validLd = Number.isInteger(ld) && ld >= 16 && ld <= 80;
  if (edited && edited.length) {
    const mine = barrelSpecs(edited.slice(0, 100));
    const ct = (t: string) => mine.filter((c) => barrelBehaviour(c.t, rules) === t).length;
    const total = mine.reduce((s, c) => s + c.len, 0);
    // A layout edited for this L/D is kept while you finish it (Review blocks until it adds up); one made for another L/D is set aside.
    const forThis = editedFor != null ? editedFor === ld : total === ld;
    if (mine.length && ct("Side") === side && (ct("Vac") > 0) === vac && forThis) {
      cells = mine;
      custom = true;
    } else fl.push(total !== ld ? `Your edited barrel layout is ${total}D but the L/D is now ${ld}, so the suggested layout is used. Edit it again on the Drawing step, or reset it there.` : "Your edited barrel layout no longer fits the side feeders and vacuum venting in the inputs, so the suggested layout is used. Edit it again on the Drawing step, or reset it there.");
  }
  if (!cells) {
    cells = validLd ? suggestBarrels(ld, side, vac, rules) : [{ t: "Feed", len: BL.feed[0] ?? 4 }];
    if (!cells) {
      block.push(`${ld} L/D can't be made from the allowed barrel lengths. Set the barrels yourself on the Drawing step.`);
      cells = [{ t: "Feed", len: BL.feed[0] ?? 4 }];
    }
  }
  const total = cells.reduce((s, c) => s + c.len, 0);
  if (total !== ld) block.push(`The barrels add up to ${total}D, but the L/D is ${ld}. Change the barrel lengths so they add up to ${ld}D.`);
  const first = cells[0];
  if (first && !BL.feed.includes(first.len)) block.push(`Barrel 1 (feed) is ${first.len}D. It can only be ${BL.feed.map((l) => l + "D").join(" or ")}.`);
  const last = cells.length > 1 ? cells[cells.length - 1] : undefined;
  if (last && !BL.last.includes(last.len)) block.push(`The last barrel is ${last.len}D. It can only be ${BL.last.map((l) => l + "D").join(" or ")}.`);
  cells.slice(1, -1).forEach((c, i) => {
    if (!BL.middle.includes(c.len)) block.push(`Barrel ${i + 2} is ${c.len}D. Middle barrels can be ${BL.middle.map((l) => l + "D").join(", ")}.`);
  });
  if (cells.length > 1 && barrelBehaviour(cells[cells.length - 1]!.t, rules) !== "Closed") fl.push("The last barrel is not closed. It is normally closed to build pressure before the die.");
  const heaters = cells.slice(1).reduce((s, c) => s + (HPB[String(c.len)] ?? 0), 0);
  const dieW = (rules.DHW?.adapter ?? 0) + (rules.DHW?.head ?? 0);
  const kw = (heaters * HW + dieW) / 1000;
  return {
    cells,
    custom,
    kw,
    heaters,
    why: `${custom ? "Your layout" : "Suggested"}: ${lengthsText(cells)} = ${total}D`,
    heatWhy: `${heaters} barrel heaters × ${HW} W${dieW ? ` + ${dieW} W die adapter and head` : " (die adapter and head heaters not included: set their watts in Suggestion rules)"}`,
    fl,
    block,
  };
}

const BARREL_KINDS: ReadonlyArray<readonly [type: string, key: string, item: string]> = [
  ["Feed", "bf", "Feed barrel"], ["Closed", "bc", "Closed barrel"], ["Side", "bs", "Side-feed barrel"], ["Vent", "ba", "Atmospheric vent barrel"], ["Vac", "bv", "Vacuum vent barrel"],
];

/** Replaces the 4D barrel, heater and valve lines with ones counted from the layout, by type and length. */
function barrelLines(L: GenLine[], lay: BarrelLayout, d: number, bm: string, rules: RuleTables): GenLine[] {
  const HPB = rules.HPB ?? DEFAULT_BARREL_RULES.HPB;
  const HW = rules.HW ?? DEFAULT_BARREL_RULES.HW;
  const why = lay.custom ? "Counted from your barrel layout" : "Counted from the suggested barrel layout";
  const barrels: GenLine[] = [];
  // Own types, then any type in the layout that the tables no longer list (removed from the master), as a plain barrel line.
  const own = (rules.BT ?? []).map((b) => [b.t, barrelTypeKey(b.t), b.item] as const);
  const known = new Set([...BARREL_KINDS, ...own].map((k) => k[0]));
  const gone = [...new Set(lay.cells.map((c) => c.t).filter((t) => !known.has(t)))].map((t) => [t, barrelTypeKey(t), `${t} barrel`] as const);
  const kinds = [...BARREL_KINDS, ...own, ...gone];
  for (const [t, key, item] of kinds) {
    const lens = [...new Set(lay.cells.filter((c) => c.t === t).map((c) => c.len))].sort((a, b) => (a === 4 ? -1 : b === 4 ? 1 : b - a));
    for (const len of lens) {
      const qty = lay.cells.filter((c) => c.t === t && c.len === len).length;
      const spec = `${d} mm, ${len}D (${d * len} mm)${t === "Feed" ? ", water cooled" : ""}`;
      barrels.push(line([len === 4 || t === "Feed" ? key : `${key}-${len}`, "Extruder", item, spec, MATERIALS.barrel, bm, qty, "no.", "rule", t === "Feed" ? "Barrel 1, cooling only" : why]));
    }
  }
  const heaters: GenLine[] = [];
  const heated = lay.cells.slice(1);
  for (const len of [...new Set(heated.map((c) => c.len))].sort((a, b) => (a === 4 ? -1 : b === 4 ? 1 : b - a))) {
    const per = HPB[String(len)] ?? 0;
    const k = heated.filter((c) => c.len === len).length;
    if (!per) continue;
    heaters.push(line([len === 4 ? "ht" : `ht-${len}`, "Electrical and control", "Barrel heater", `${HW} W, for ${len}D barrels (${per} per barrel)`, MATERIALS.heat, MATERIALS.heat[0], per * k, "nos.", "rule", `${per} per ${len}D barrel × ${k} barrels; total heating ${lay.kw.toLocaleString("en-US")} kW`]));
  }
  // Barrels go where the feed barrel was, heaters where the heater line was.
  const out: GenLine[] = [];
  for (const l of L) {
    if (l.key === "bf") out.push(...barrels);
    else if (l.key === "ht") out.push(...heaters);
    else if (!["bc", "bs", "ba", "bv"].includes(l.key)) out.push(l.key === "sv" ? { ...l, qty: heated.length, why: "One per barrel after the feed barrel" } : l);
  }
  return out;
}

function machine(v: Inputs, ctx: GenContext): GenResult {
  const { P, CAP, HK } = ctx.rules;
  const guard: string[] = [];
  const o = num(v.out), d = str(v.d) === "auto" ? (D.find((x) => (CAP[x] ?? -Infinity) >= o) || 95) : Number(v.d), ld = Number(v.ld), len = d * ld,
    p = material(P, str(v.poly), guard), need = (o * p[0]) / 0.85, mot = num(v.kw) || MOTORS.find((x) => x >= need) || 1000, side = Number(v.side),
    vac = str(v.vac) === "Yes", rpm = num(v.rpm), tq = rpm ? Math.round((9550 * mot) / (2 * rpm)) : 0, st = up(o / 10) || 1;
  // CHG-000075: with barrel length rules the barrels follow a layout (yours, or the suggested one); without, every barrel is 4D.
  const lay = ctx.rules.BL ? barrelLayout(ld, side, vac, ctx.rules, ctx.barrels, ctx.barrelsLd) : null;
  const n = lay ? lay.cells.length : ld / 4, z = n + 1, hk = lay ? lay.kw : (n - 1) * hkw(HK, d) + 2;
  let L: GenLine[] = [];
  const a = (...x: Line) => L.push(line(x));
  const sm = materialName("screw", p[1]), bm = materialName("barrel", p[2]), closed = n - 1 - side - (side ? 1 : 0) - (vac ? 1 : 0);
  const A = "Extruder", B = "Feeding and venting", C = "Die and downstream", E = "Electrical and control", K = "Tools and start-up spares";
  a("motor", A, "Main drive motor", mot + " kW AC motor", M.none, "Bought-out item", 1, "no.", "rule", `${o} kg/hr × ${p[0]} kWh/kg ÷ 0.85 = ${need.toFixed(1)} kW, ${num(v.kw) ? `motor size fixed at ${mot} kW` : `next standard size ${mot} kW`}`);
  a("gear", A, "Twin output gearbox", `For ${d} mm screws, ${tq || "—"} Nm per shaft`, M.none, "Bought-out item", 1, "no.", "rule", `9550 × ${mot} kW ÷ (2 shafts × ${rpm} rpm)`);
  a("lube", A, "Gearbox lubrication and cooling unit", "Pump, filter, oil cooler", M.none, "Bought-out item", 1, "set", "tpl", "Standard with every machine");
  a("coup", A, "Safety coupling", "Torque limiting, motor to gearbox", M.none, "Bought-out item", 1, "no.", "tpl", "Standard with every machine");
  a("bf", A, "Feed barrel", `${d} mm, 4D (${d * 4} mm), water cooled`, M.barrel, bm, 1, "no.", "rule", "One per machine, always barrel 1");
  a("bc", A, "Closed barrel", `${d} mm, 4D (${d * 4} mm)`, M.barrel, bm, closed, "no.", "rule", `${ld} L/D ÷ 4D = ${n} barrels, less ${n - closed} feed, side-feed and vent barrels`);
  if (side) {
    a("bs", A, "Side-feed barrel", `${d} mm, 4D`, M.barrel, bm, side, "no.", "rule", "One for each side feeder");
    a("ba", A, "Atmospheric vent barrel", `${d} mm, 4D`, M.barrel, bm, 1, "no.", "rule", "Lets air out before the side feed");
  }
  if (vac) a("bv", A, "Vacuum vent barrel", `${d} mm, 4D`, M.barrel, bm, 1, "no.", "rule", "Added because vacuum venting is Yes");
  a("sh", A, "Screw shaft", `For ${len} mm process length, splined`, M.shaft, M.shaft[0], 2, "nos.", "rule", "Two shafts for a twin screw machine");
  a("el", A, "Screw element set", `Conveying, kneading and mixing, ${d} mm, ${len} mm per shaft`, M.screw, sm, 1, "set", "rule", `${str(v.poly)} suggests ${sm}`);
  a("fr", A, "Base frame and guards", "Fabricated, with safety interlock", M.body, M.body[0], 1, "set", "tpl", "Standard with every machine");
  a("mf", B, "Main feeder", "Gravimetric twin screw, " + o + " kg/hr", M.body, "SS 304", 1, "no.", "rule", "Sized to full line output");
  if (side) a("sf", B, "Side feeder", `Twin screw, for ${d} mm machine`, M.body, "SS 304", side, "no.", "rule", "As entered");
  if (str(v.liq) === "Yes") a("lp", B, "Liquid dosing pump", "With injection nozzle and piping", M.body, "SS 316", 1, "set", "rule", "Added because liquid dosing is Yes");
  if (vac) a("vp", B, "Vacuum pump with trap", "Water ring pump, condensate pot", M.none, "Bought-out item", 1, "set", "rule", "Added because vacuum venting is Yes");
  a("sc", C, "Screen changer", "Manual slide plate", M.die, M.die[0], 1, "no.", "tpl", "Standard; change if hydraulic is needed");
  const pel = str(v.pel);
  if (pel === "Strand") {
    a("di", C, "Strand die", st + " holes, 4 mm", M.die, M.die[1], 1, "no.", "rule", `${o} kg/hr ÷ 10 kg/hr per strand`);
    a("wb", C, "Strand water bath", "4 m, with guide rollers", M.body, "SS 304", 1, "no.", "rule", "Needed for strand pelletizing");
    a("ak", C, "Air knife", "Strand dryer with blower", M.none, "Bought-out item", 1, "no.", "rule", "Needed for strand pelletizing");
    a("pe", C, "Strand pelletizer", st + " strands, variable speed", M.knife, M.knife[1], 1, "no.", "rule", "Matched to strand count");
  } else {
    a("di", C, pel + " pelletizing head", "For " + o + " kg/hr, with die plate and knives", M.die, M.die[0], 1, "set", "rule", "Pelletizing method entered");
    if (pel === "Die-face, air cooled") a("cy", C, "Air conveying and cyclone", "Blower, ducting, cyclone", M.body, "SS 304", 1, "set", "rule", "Cools and conveys pellets");
    else a("cd", C, "Centrifugal dryer and water tank", "With pump and filter", M.body, "SS 304", 1, "set", "rule", "Separates pellets from water");
  }
  a("vs", C, "Vibro classifier", "Two deck", M.body, "SS 304", 1, "no.", "tpl", "Standard downstream item");
  a("ht", E, "Barrel heater", hkw(HK, d) + " kW per barrel", M.heat, M.heat[0], n - 1, "set", "rule", `${n} barrels less the feed barrel`);
  a("tc", E, "Thermocouple", "J type, bayonet", M.none, "Bought-out item", z + 1, "nos.", "rule", `${n - 1} barrel + 2 die zones + 1 melt`);
  a("sv", E, "Cooling solenoid valve", "One per heated barrel", M.none, "Bought-out item", n - 1, "nos.", "rule", "Matches heated barrels");
  a("dr", E, "Main motor drive (VFD)", mot + " kW", M.none, "Bought-out item", 1, "no.", "rule", "Matches main motor");
  a("cp", E, "Control panel", `${str(v.auto)}, ${z} temperature zones`, M.body, M.body[0], 1, "no.", "rule", "Control system entered");
  let strip: StripCell[] = Array.from({ length: n }, (_, i) => ({ t: i ? "Closed" : "Feed", c: i ? "" : "k" }));
  if (side) {
    strip[2] = { t: "Vent", c: "o" };
    strip[3] = { t: "Side", c: "k" };
  }
  if (side > 1) strip[5] = { t: "Side", c: "k" };
  if (vac) strip[n - 2] = { t: "Vac", c: "o" };
  if (lay) strip = lay.cells.map((c) => { const k = barrelBehaviour(c.t, ctx.rules); return { t: c.t, ...(k !== c.t ? { k } : {}), c: cellColour(k), len: c.len }; });
  const fl: string[] = [...guard, ...(lay?.fl ?? [])];
  if (!o) fl.push("Enter the required output.");
  if (num(v.kw) && num(v.kw) < need) fl.push(`The ${mot} kW motor is below the ${need.toFixed(1)} kW this output needs.`);
  if (!rpm) fl.push("Enter the screw speed to calculate torque.");
  if (o > (CAP[d] ?? Infinity)) fl.push(`${o} kg/hr is above the ${CAP[d]} kg/hr sample limit for a ${d} mm screw. Choose a larger size or check with engineering.`);
  const calc: CalcRow[] = [
    ["Screw diameter", d + " mm", str(v.d) === "auto" ? "Smallest size whose sample limit covers the output" : "Fixed by you"],
    ["Process length", len.toLocaleString("en-IN") + " mm", `${d} mm × ${ld} L/D`],
    lay ? ["Barrels", n, lay.why] : ["Barrels", n, `${ld} L/D ÷ 4D per barrel`],
    ...(lay ? [["Barrel heating", `${lay.kw.toLocaleString("en-US")} kW`, lay.heatWhy] as CalcRow] : []),
    ["Main motor", mot + " kW", `${o} × ${p[0]} ÷ 0.85 = ${need.toFixed(1)} kW needed${num(v.kw) ? ", size fixed in the inputs" : ", rounded up to a standard motor"}`],
    ["Torque per shaft", tq + " Nm", `9550 × ${mot} ÷ (2 × ${rpm})`],
    ["Screw metallurgy", sm, "From the material to be processed"],
  ];
  const x: GenResult["x"] = { d, ld, n, len, mot, tq, rpm, o, z, hk, sm, bm, side, vac, st };

  // POC "added when merged": an edited barrel layout replaces the generated one while it still fits.
  const bl = lay ? null : ctx.barrels;
  if (lay) {
    x.custom = lay.custom;
    L = barrelLines(L, lay, d, bm, ctx.rules);
  } else if (bl !== undefined && bl !== null) {
    const types = bl.map((y) => (typeof y === "string" ? y : y.t));
    const ct = (t: string) => types.filter((y) => y === t).length;
    const custom = bl.length === n && ct("Side") === side && (ct("Vac") > 0) === vac;
    x.custom = custom;
    if (!custom) fl.push("Your edited barrel layout no longer fits the inputs, so the generated layout is used. Edit it again in the Drawing step, or reset it there.");
    else {
      strip = types.map((t) => ({ t, c: cellColour(t) }));
      const W = "Counted from your barrel layout";
      const at = L.findIndex((l) => l.key === "bc");
      L = L.filter((l) => !["bc", "bs", "ba", "bv"].includes(l.key));
      const kinds: Array<[string, string, string]> = [["bc", "Closed barrel", "Closed"], ["bs", "Side-feed barrel", "Side"], ["ba", "Atmospheric vent barrel", "Vent"], ["bv", "Vacuum vent barrel", "Vac"]];
      L.splice(at, 0, ...kinds.filter((y) => ct(y[2])).map((y) => line([y[0], "Extruder", y[1], `${d} mm, 4D${y[0] === "bc" ? ` (${d * 4} mm)` : ""}`, M.barrel, bm, ct(y[2]), "no.", "rule", W])));
      if (types[types.length - 1] !== "Closed") fl.push("The last barrel is not closed. It is normally closed to build pressure before the die.");
    }
  }
  a("ldr", B, "Vacuum loader", "For the main hopper", M.none, "Bought-out item", 1, "no.", "opt", "Optional item");
  a("vst", B, "Vent stuffer", "Twin screw, for vent barrel", M.body, "SS 304", 1, "no.", "opt", "Optional item");
  a("mp", C, "Melt pump", "Gear type, with drive and pressure control", M.die, M.die[0], 1, "no.", "opt", "Optional item");
  a("cv", C, "Pellet conveying and packing", "Blower, silo and bagging station", M.body, "SS 304", 1, "set", "opt", "Optional item");
  a("il", E, "Safety interlocks", "Melt pressure, torque, lube oil, emergency stops", M.none, "Bought-out item", 1, "set", "tpl", "Standard with every machine");
  a("cb", E, "Cables and trays", "Within machine battery limits", M.none, "Bought-out item", 1, "lot", "tpl", "Standard with every machine");
  a("xt", K, "Screw extraction tool", `For ${d} mm screws`, M.body, M.body[0], 1, "set", "tpl", "Standard with every machine");
  a("su", K, "Start-up spares kit", "Heaters, thermocouples, seals, fuses", M.none, "Bought-out item", 1, "set", "tpl", "Standard with every machine");
  a("rsp", K, "Recommended two-year spares package", "Item list submitted with the order drawings", M.none, "As per maker", 1, "set", "opt", "Optional item");
  a("ch", "Utilities", "Chiller", "Capacity as per cooling load", M.none, "Bought-out item", 1, "no.", "opt", "Optional item");
  a("cmp", "Utilities", "Air compressor", "6 bar, clean and dry", M.none, "Bought-out item", 1, "no.", "opt", "Optional item");
  a("fat", "Services", "Factory acceptance test", "At Bengaluru works", M.none, "Not applicable", 1, "job", "tpl", "Standard with every machine");
  a("in", "Services", "Installation supervision and commissioning", "At customer site", M.none, "Not applicable", 1, "job", "tpl", "Standard with every machine");
  a("tr", "Services", "Operator training", "At customer site", M.none, "Not applicable", 1, "job", "tpl", "Standard with every machine");
  a("sat", "Services", "Site acceptance test", "At customer site", M.none, "Not applicable", 1, "job", "opt", "Optional item");
  // Cross-check of motor size against the gearbox torque rating
  const k = Number(ctx.masters.doDi) || 1.55, c = (d + d / k) / 2, sp = tq / (c / 10) ** 3;
  x.c = c;
  x.sp = sp;
  calc.splice(5, 0, ["Specific torque", sp.toFixed(1) + " Nm/cm³", `${tq} Nm ÷ (${(c / 10).toFixed(2)} cm centre distance)³, gearbox master limit ${ctx.masters.torqueLimit}`]);
  if (sp > Number(ctx.masters.torqueLimit)) fl.push(`Specific torque ${sp.toFixed(1)} Nm/cm³ is above the gearbox limit of ${ctx.masters.torqueLimit}. Use a larger screw, higher speed or smaller motor.`);
  const shaft = L.find((l) => l.key === "sh");
  const S: Record<string, string[]> = {
    "Technical specification": [`Screw diameter: ${d} mm`, `Do/Di ratio: ${k}`, `Centre distance: ${c.toFixed(1)} mm`, `L/D ratio: ${ld}`, `Process length: ${len.toLocaleString("en-US")} mm`, "Shaft rotation: Co-rotating, intermeshing", `Maximum screw speed: ${rpm} rpm`, `Main motor: ${mot} kW`, `Torque per shaft: ${tq} Nm`, `Output: ${o} kg/hr on ${str(v.poly)}, subject to formulation`, `Temperature zones: ${z}`, ...(lay ? [`Barrel heating: ${lay.kw.toLocaleString("en-US")} kW installed`] : []), `Pelletizing: ${pel}`, `Control system: ${str(v.auto)}`],
    "Materials of construction": [`Screw shafts: ${shaft?.moc ?? ""}`, `Screw elements: ${sm}`, `Barrels: ${bm}`],
    "Utilities required": [`Main motor and barrel heating: About ${Math.round(mot + hk)} kW (other drives extra)`, "Cooling water: Flow to be confirmed with the layout drawing", "Compressed air: 6 bar, clean and dry"],
    "Scope of supply": ["Design, manufacture and assembly of items listed", "No-load trial at our works", "Operation and maintenance manual", "Supervision of erection and commissioning"],
    Exclusions: ["Civil work and foundations", "Power cabling up to the panel", "Cooling tower, chiller and compressor", "Unloading at site and raw material for trials"],
  };
  return { x, L, fl, ...(lay?.block.length ? { block: lay.block } : {}), strip, cap: `Barrel layout, ${n} barrels, material flows left to right`, calc, S };
}

function spares(v: Inputs, ctx: GenContext): GenResult {
  const { P, HK } = ctx.rules;
  const guard: string[] = [];
  const wear: Record<string, number> = { Light: 0.3, Medium: 0.6, Heavy: 1 };
  const parts = list(v.parts);
  const d = Number(v.d), ld = Number(v.ld), n = up(ld / 4), pc = wear[str(v.wear)] ?? NaN, p = material(P, str(v.poly), guard), has = (x: string) => parts.includes(x), nb = num(v.nb),
    tot = 2 * up(ld * pc), kn = 2 * Math.round(tot * 0.125), ot = 2 * Math.round(tot * 0.05), cv = tot - kn - ot, sm = materialName("screw", p[1]), bm = materialName("barrel", p[2]), G = "Requested spares", H = "Suggested with these";
  let L: GenLine[] = [];
  const a = (...x: Line) => L.push(line(x));
  if (has("Screw elements")) {
    a("cv", G, "Conveying element", `${d} mm, average 1D length`, M.screw, sm, cv, "nos.", "rule", "About 65% of the elements replaced");
    a("kn", G, "Kneading block", `${d} mm, 5 disc`, M.screw, sm, kn, "nos.", "rule", "About 25% of the elements replaced");
    a("ot", G, "Mixing and reverse element", `${d} mm`, M.screw, sm, ot, "nos.", "rule", "About 10% of the elements replaced");
    a("tip", H, "Screw tip", `${d} mm`, M.screw, sm, 2, "nos.", "rule", "Normally changed with elements");
  }
  if (has("Shafts")) {
    a("sh", G, "Screw shaft", `For ${d * ld} mm process length`, M.shaft, M.shaft[0], 2, "nos.", "rule", "Always supplied as a pair");
    a("ss", H, "Shaft seal set", `For ${d} mm shaft`, M.seal, M.seal[1], 1, "set", "rule", "Must be changed when shafts are removed");
  }
  if (has("Barrels") && nb) {
    a("br", G, "Barrel", `${d} mm, 4D (${d * 4} mm)`, M.barrel, bm, nb, "nos.", "rule", "Number entered");
    a("bb", H, "Barrel bolt and dowel set", "High tensile", M.none, "Bought-out item", nb, "set", "rule", "One set for each barrel");
  }
  if (has("Heaters")) a("ht", G, "Barrel heater", hkw(HK, d) + " kW", M.heat, M.heat[0], n - 1, "set", "rule", `${n} barrels less the feed barrel`);
  if (has("Thermocouples")) a("tc", G, "Thermocouple", "J type, bayonet", M.none, "Bought-out item", n + 2, "nos.", "rule", "All barrel, die and melt points");
  if (has("Die and nozzles")) a("di", G, "Die plate", "Hole count to be confirmed", M.die, M.die[1], 1, "no.", "tpl", "Confirm against the existing die drawing");
  if (has("Pelletizer knives")) a("kv", G, "Pelletizer rotor and bed knife", "To match the machine", M.knife, M.knife[1], 1, "set", "tpl", "Rotor and bed knife supplied together");
  if (has("Gearbox seals")) a("gs", G, "Gearbox seal kit", `For ${d} mm machine`, M.seal, M.seal[1], 1, "set", "tpl", "Standard kit");
  let fl: string[] = [...guard];
  if (!L.length) fl.push("Tick at least one part.");
  if (has("Barrels") && !nb) fl.push("Enter how many barrels to replace.");
  if (nb > n) fl.push(`This machine has only ${n} barrels.`);
  if (str(v.wear) === "Heavy" && !has("Shafts")) fl.push("Wear is heavy but shafts are not ticked. Check the shafts for twist or spline wear.");
  const k = has("Screw elements") ? Math.round(10 * pc) : 0;
  let strip: StripCell[] = Array.from({ length: 10 }, (_, i) => ({ t: i < k ? "New" : "Keep", c: i < k ? "k" : "o" }));
  let cap = "Share of screw length being replaced";
  let calc: CalcRow[] = [
    ["Elements to replace", has("Screw elements") ? tot + " nos." : "None", `2 shafts × ${ld} L/D × ${pc * 100}%, average 1D each`],
    ["Suggested screw metallurgy", sm, "From the material being processed"],
    ["Suggested barrel metallurgy", bm, "From the material being processed"],
    ["Matching items added", L.filter((x) => x.grp === H).length, "Parts normally changed together"],
  ];
  const S: Record<string, string[]> = {
    "Technical notes": [`Spares for ${str(v.ser) || "machine to be confirmed"}, ${d} mm, L/D ${ld}`, "Dimensions to be confirmed against drawing or old sample", "Metallurgy suggested for " + str(v.poly)],
    "Customer to provide": ["Machine serial number and photo of name plate", "Existing screw configuration, if elements are ordered", "Old sample or drawing for non-standard parts"],
    Delivery: ["Lead time: as stated in Commercial Terms", "Packing: rust-preventive oil and wooden box"],
    Exclusions: ["Fitting at site unless quoted separately", "Return of old parts"],
  };
  // POC "added when merged": rows from the customer's own BOM replace the wear estimate when given.
  const fb = ctx.formBom;
  if (fb && fb.length) {
    const mat = (t: string): readonly string[] => (/shaft/i.test(t) ? M.shaft : /barrel|liner/i.test(t) ? M.barrel : /element|block|screw/i.test(t) ? M.screw : M.none);
    const bar = (x: FormBomRow) => Number(((x.dim || "").match(/\bL\s*=?\s*(\d+(?:\.\d+)?)/i) ?? [])[1] || 0);
    const units: Record<string, string> = { pieces: "nos.", pairs: "pairs", sets: "sets" };
    const rows = fb.map((x, i) => line(["fb" + i, "Requested spares", x.d, [x.dim, x.oem && "OEM " + x.oem, x.dr && "Drg " + x.dr].filter(Boolean).join(", "), mat(x.d), x.m || (mat(x.d)[0] ?? ""), x.q, units[String(x.u).toLowerCase()] || x.u, "form", `Customer form, BOM item ${i + 1}`]));
    const more = L.filter((l) => l.grp === "Suggested with these").map((l) => ({ ...l, src: "opt" }));
    L = [...rows, ...more];
    const len = fb.reduce((s, x) => s + (/element|block/i.test(x.d) && !/shaft/i.test(x.d) ? bar(x) * x.q : 0), 0);
    const want = Number(ctx.extra?._len) || 0;
    fl = [...guard];
    if (want && len && want !== len) fl.push(`Element lengths in the BOM add up to ${len} mm, but the form says ${want} mm.`);
    strip = [];
    cap = "Quantities come from the customer’s own BOM";
    calc = [["BOM items from the form", rows.length, "Section 12 of the form"], ...(len ? [["Total element length", len.toLocaleString("en-US") + " mm", want ? `Form total ${want.toLocaleString("en-US")} mm` : "Length × quantity, both shafts"] as CalcRow] : []), ["Matching items to offer", more.length, "Off until chosen in Scope"]];
  }
  a("in", "Services", "Installation supervision and commissioning", "At customer site", M.none, "Not applicable", 1, "job", "tpl", "Standard with spares; switch off for supply only");
  return { x: {}, L, fl, strip, cap, calc, S };
}

function service(v: Inputs, ctx: GenContext): GenResult {
  const { HK } = ctx.rules;
  const base: Record<string, number> = { "Breakdown visit": 2, "Preventive maintenance": 2, "Annual contract (AMC)": 2, "Installation and commissioning": 6, "Gearbox or machine overhaul": 7 };
  const travel: Record<string, number> = { Local: 0, "Other state": 2, Overseas: 4 };
  const kind = str(v.kind), loc = str(v.loc), ar = list(v.area);
  const d = Number(v.d), big = d >= 65 ? 1 : 0, b = base[kind] ?? NaN, ex = up(Math.max(0, ar.length - 1) / 2), days = b + ex + big, vis = Math.max(1, Math.round(num(v.vis))),
    tr = travel[loc] ?? NaN, age = num(v.age) > 5, has = (x: string) => ar.includes(x), A = "Manpower", B = "Travel and stay", C = "Consumables and likely spares", N = M.none, na = "Not applicable", men = has("Electrical and control") ? 3 : 2;
  const L: GenLine[] = [];
  const a = (...x: Line) => L.push(line(x));
  a("se", A, "Service engineer", "Mechanical, senior", N, na, days * vis, "days", "rule", `${b} base + ${ex} for areas + ${big} for size = ${days} days × ${vis} visit(s)`);
  a("te", A, "Technician", "Fitter", N, na, days * vis, "days", "rule", "Works with the engineer");
  if (has("Electrical and control")) a("ee", A, "Electrical engineer", "Drives, PLC and heating", N, na, up(days / 2) * vis, "days", "rule", "Half the site days, as electrical is ticked");
  a("ta", B, "Travel, return", loc, N, na, men * vis, "trips", "rule", `${men} people × ${vis} visit(s)`);
  if (tr) {
    a("td", B, "Travel days", "Charged per person", N, na, tr * men * vis, "days", "rule", `${tr} days × ${men} people × ${vis}`);
    a("st", B, "Boarding and lodging", "Per person per day", N, na, (men === 3 ? 2 * days + up(days / 2) : 2 * days) * vis, "days", "rule", "Total site days of the team");
  }
  if (has("Gearbox")) {
    a("oil", C, "Gearbox oil", "Grade and quantity as per gearbox plate", N, "As per maker", vis, "fill", "rule", "Gearbox ticked");
    a("gs", C, "Gearbox seal kit", `For ${d} mm machine`, M.seal, M.seal[1], 1, "set", "rule", "Kept ready, charged if used");
  }
  if (has("Heating and cooling")) {
    a("ht", C, "Barrel heater", hkw(HK, d) + " kW", M.heat, M.heat[0], 2, "nos.", "rule", "Kept ready, charged if used");
    a("tc", C, "Thermocouple", "J type", N, "Bought-out item", 4, "nos.", "rule", "Kept ready, charged if used");
  }
  if (has("Vacuum system")) a("vs", C, "Vacuum pump seal kit", "To match pump", M.seal, M.seal[1], 1, "set", "rule", "Vacuum system ticked");
  if (has("Pelletizer")) a("kv", C, "Pelletizer knife set", "To match machine", M.knife, M.knife[1], 1, "set", "rule", "Pelletizer ticked");
  a("cs", C, "Cleaning and consumable kit", "Anti-seize, cleaning compound, gaskets", N, "Bought-out item", vis, "set", "tpl", "One for each visit");
  const chk: Record<string, string> = {
    Gearbox: "Gearbox: oil condition, noise, temperature, backlash, seals",
    "Screws and barrels": `Screws and barrels: wear measurement, ${d} mm bore, clearances`,
    "Heating and cooling": "Heating and cooling: heater load, thermocouples, solenoid valves",
    "Electrical and control": "Electrical: drive parameters, interlocks, panel tightness",
    "Vacuum system": "Vacuum system: pump, trap and line leakage",
    Pelletizer: "Pelletizer: knife gap and sharpness",
  };
  const strip: StripCell[] = [];
  for (let i = 0; i < tr / 2; i++) strip.push({ t: "Travel", c: "o" });
  for (let i = 0; i < days; i++) strip.push({ t: "Site", c: "k" });
  for (let i = 0; i < tr / 2; i++) strip.push({ t: "Travel", c: "o" });
  a("trn", "Services", "Operator training", "During the visit", M.none, "Not applicable", 1, "job", "opt", "Optional item");
  return {
    x: {},
    L,
    fl: [...(ar.length ? [] : ["Tick at least one area."]), ...(kind.includes("AMC") && vis < 2 ? ["An annual contract normally has more than one visit."] : [])],
    strip,
    cap: "Days for one visit",
    calc: [
      ["Site days per visit", days, `${b} base for ${kind.toLowerCase()} + ${ex} for ${ar.length} areas + ${big} for size`],
      ["Travel days per person", tr, "From site location, both ways"],
      ["Team", men + " people", men === 3 ? "Engineer, technician and electrical engineer" : "Engineer and technician"],
      ["Visits", vis, "As entered"],
    ],
    S: {
      "Work checklist": [...ar.map((x) => chk[x] ?? x), ...(age ? ["Alignment: shaft and barrel check, as the machine is over 5 years old"] : []), "Handover: trial run with customer material and signed service report"],
      "Customer to provide": ["Machine cleaned and available for the full visit", "Lifting equipment and helpers", "Power, water, air and material for the trial"],
      "Terms for this service": ["Days are estimated; extra days charged at actuals", "Spares charged only if used", "Waiting time due to site readiness is chargeable"],
      Exclusions: ["Repair of parts not listed", "Civil and utility work"],
    },
  };
}

function rnd(v: Inputs, ctx: GenContext): GenResult {
  const { P, CAP } = ctx.rules;
  const guard: string[] = [];
  const tests = list(v.tests), rep = str(v.rep), poly = str(v.poly);
  const n = Math.round(num(v.tri)), b = num(v.bat), d = Number(v.d), f = Math.min(100, num(v.fil)), thr = (CAP[d] ?? NaN) * 0.5, h = b / thr + 2, dy = up((n * h) / 8), q = up(n * b * 1.15),
    fq = Math.round((q * f) / 100), td = tests.length ? up((n * tests.length) / 6) + 1 : 0, rd = rep[0] === "D" ? 3 : 1, cu = str(v.rm) === "Customer", mo = cu ? "Customer supply" : "Bought-out item",
    A = "Raw material", B = "Trials", C = "Testing and report", N = M.none, na = "Not applicable";
  const p = material(P, poly, guard);
  const L: GenLine[] = [];
  const a = (...x: Line) => L.push(line(x));
  a("bp", A, "Base polymer", poly, N, mo, q - fq, "kg", "rule", `${n} trials × ${b} kg + 15% for start-up and purging, less filler`);
  if (fq) a("fi", A, "Filler or additive", "Grade to be confirmed", N, mo, fq, "kg", "rule", f + "% of total material");
  a("pu", A, "Purging compound", "For cleaning between trials", N, "Bought-out item", n * 2, "kg", "rule", "2 kg for each trial");
  a("ex", B, "Trial extruder time", `${d} mm lab line`, M.screw, materialName("screw", p[1]), dy, "days", "rule", `${n} × (${b} kg ÷ ${thr} kg/hr + 2 hr set-up) ÷ 8 hr`);
  a("en", B, "Process engineer", "Runs trials and records settings", N, na, dy, "days", "rule", "Same as extruder days");
  a("op", B, "Operator", "Feeding and pelletizing", N, na, dy, "days", "rule", "Same as extruder days");
  tests.forEach((t) => a("t" + t, C, t + " test", "Per sample", N, na, n, "tests", "rule", "One for each trial"));
  a("re", C, rep, "Settings, results and observations", N, na, 1, "no.", "tpl", "Included in every project");
  a("sa", C, "Sample packing and dispatch", "Labelled by trial", N, "Bought-out item", n, "nos.", "rule", "One sample for each trial");
  const days = ([["Prep", 2, "o"], ["Trial", dy, "k"], ["Test", td, ""], ["Report", rd, "o"]] as Array<[string, number, string]>).filter((x) => x[1]);
  const total = days.reduce((s, x) => s + x[1], 0);
  const fl: string[] = [...guard];
  if (!n || !b) fl.push("Enter the number of trials and batch size.");
  if (num(v.fil) > 60) fl.push("Filler is above 60%. Check feeding and torque with engineering.");
  if (!tests.length) fl.push("No tests ticked. Results will be visual only.");
  return {
    x: { days: total },
    L,
    fl,
    strip: days.map((x) => ({ t: x[0], n: x[1], c: x[2], g: Math.max(x[1], 1.4) })),
    cap: "Working days for the project",
    calc: [
      ["Raw material", q + " kg", `${n} × ${b} kg + 15%`],
      ["Extruder days", dy, `${thr} kg/hr at half of sample capacity, plus 2 hr set-up per trial`],
      ["Tests", n * tests.length, `${n} trials × ${tests.length} tests`],
      ["Total duration", total + " working days", "Preparation, trials, testing and report"],
    ],
    S: {
      Objective: ["Target result: " + (str(v.goal) || "To be entered"), "Material: " + poly],
      "Trial plan": [`${n} trials of ${b} kg each on the ${d} mm line`, "Trial 1 sets the base condition", "Later trials change screw speed, temperature or formulation one at a time"],
      Deliverables: [rep, "Pellet samples from each trial", "Recommended process settings"],
      "Terms for this project": ["Results depend on the material supplied", "A specific result is not guaranteed", "Confidentiality as per agreement"],
      "Customer to provide": [cu ? "Raw material with safety and technical data sheets" : "Approval of raw material grades", "Target values and acceptable limits"],
    },
  };
}

const GENERATORS: Record<QuotePartType, (v: Inputs, ctx: GenContext) => GenResult> = { machine, spares, service, rnd };

/** Runs the rules for one part. Pure: the same inputs and tables always give the same result. */
export function generatePart(type: QuotePartType, inputs: Inputs, ctx: GenContext): GenResult {
  const g = GENERATORS[type](inputs, ctx);
  const retired: Record<string, string> = {};
  const L = withMaterialLists(g.L, ctx.masters.materials, retired);
  // Retired-material warnings go in retired only: derivePart adds those whose line material is not chosen yet.
  return { ...g, L, retired };
}

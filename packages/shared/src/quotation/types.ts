/** SPEC-0005-ADD-002: shared types of the quotation engine (ported from the handover POC). */

/** One part of a combined quotation. POC names: machine = new machinery, rnd = process development. */
export const QUOTE_PART_TYPES = ["machine", "spares", "service", "rnd"] as const;
export type QuotePartType = (typeof QUOTE_PART_TYPES)[number];

/** Who supplies a line: Testron, the Customer, or Not needed. */
export type Supply = "T" | "C" | "N";

export type InputValue = string | number | string[];
export type Inputs = Record<string, InputValue>;

export type InputOption = string | number | readonly [string | number, string];

/** One input the wizard asks for a part (POC rules field tuple). */
export type InputField = {
  id: string;
  label: string;
  kind: "sel" | "num" | "txt" | "chk";
  options: readonly InputOption[];
  default: InputValue;
  help: string;
  /** Shown on the lead summary. */
  lead: boolean;
};

/** Material choices per material list ("screw", "barrel", ...). */
export type MaterialLists = Record<string, readonly string[]>;

/** CHG-000074: a screw or barrel material in the polymer table: its name, or (older tables) its position in the built-in list. */
export type MaterialRef = number | string;

/** Tables the rules read. Super Admin edits them in Masters (POC: P, CAP, HK). */
export type RuleTables = {
  /** Material group -> [kWh per kg, screw material, barrel material]. */
  P: Record<string, readonly [number, MaterialRef, MaterialRef]>;
  /** Screw diameter (mm) -> sample output limit (kg/hr). */
  CAP: Record<string, number>;
  /** Screw diameter (mm) -> heater kW per barrel (older tables; drafts made before CHG-000075). */
  HK: Record<string, number>;
  /**
   * CHG-000075: barrel lengths in D allowed by position. Present, the barrels follow the layout
   * (mixed lengths, heaters by length); absent (older drafts and issued revisions), every barrel is
   * 4D with HK heaters, as before.
   */
  BL?: BarrelLengthRules;
  /** CHG-000075: heaters per barrel, by its length in D (e.g. "4": 4). */
  HPB?: Record<string, number>;
  /** CHG-000075: watts per barrel heater. */
  HW?: number;
  /** CHG-000075: die adapter and die head heater watts, added to the total heating when set. */
  DHW?: { adapter?: number; head?: number };
  /** CHG-000082: the company's own barrel types, each counted and drawn like one of the four built-in ones. */
  BT?: BarrelType[];
};

/** CHG-000082: an own barrel type: its name (on screen and in the layout), its BOM line name and the built-in type it behaves like. */
export type BarrelType = { t: string; item: string; as: "Closed" | "Vent" | "Side" | "Vac"; /** Retired: still counted and listed for layouts that use it, no longer offered. */ off?: true };

/** CHG-000075: lengths (in D) a barrel may have at each position. Barrel 1 is the feed (never heated). */
export type BarrelLengthRules = { feed: number[]; middle: number[]; last: number[] };

/** CHG-000075: one barrel of a layout: its type and its length in D. */
export type BarrelSpec = { t: string; len: number };

/** Values from the masters that the machine rules read (POC: MASTERS.doDi and torqueLimit). */
export type RuleMasters = {
  doDi: string;
  torqueLimit: string;
  /** CHG-000074: the Materials master's active lists by type (screw, barrel, ...); absent means the built-in lists. */
  materials?: MaterialLists;
};

/** A generated BOM line before supply is decided. */
export type GenLine = {
  key: string;
  grp: string;
  item: string;
  spec: string;
  mocs: readonly string[];
  moc: string;
  qty: number;
  unit: string;
  /** rule | tpl | opt | form | man */
  src: string;
  why: string;
};

export type StripCell = { t: string; /** CHG-000082: the built-in type an own barrel type behaves like. */ k?: string; c: string; n?: number; g?: number; /** CHG-000075: barrel length in D (machine layouts). */ len?: number };

/** [name, value, how it was worked out] */
export type CalcRow = [string, string | number, string];

export type GenResult = {
  x: Record<string, number | string | boolean>;
  L: GenLine[];
  fl: string[];
  /** CHG-000075: problems that stop submission and approval (a barrel layout that does not fit the rules). */
  block?: string[];
  /** Retired-material warnings by line key (shown until that line's material is chosen). */
  retired?: Record<string, string>;
  strip: StripCell[];
  cap: string;
  calc: CalcRow[];
  S: Record<string, string[]>;
};

/** One row of the customer's own spares BOM (TE-QF-002 section 12). */
export type FormBomRow = { d: string; oem: string; dr: string; dim: string; m: string; q: number; u: string };

/** Who supplies a line, and why the wizard thinks so. */
export type ScopeEvidence = {
  s: Supply;
  src: string;
  e: string;
  chk: boolean;
  /** SPEC-0005-ADD-003: the evidence a loaded model set aside, given back when it is taken out. */
  was?: ScopeEvidence;
};

export type Note = { t: string; ok: boolean };

export type Deliverables = { t: string; a: string[] };

/** A user's edit of one BOM field: b = rule value when edited, v = value now. */
export type LineEdit = Record<string, { b: string | number; v: string | number }>;

/** A line added by hand from the item list. */
export type AddedLine = {
  key: string;
  item: string;
  spec: string;
  m: string;
  moc: string;
  qty: number | string;
  unit: string;
  /** SPEC-0005-ADD-003: BOM group (a machine model line keeps its model group). */
  g?: string;
  /** The machine model line this came from. */
  ml?: number;
  /** Make and model printed in the make table; set by the server from the linked product. */
  mk?: string;
  /** Assembly the make table groups this line under; set by the server. */
  as?: string;
};

/** SPEC-0005-ADD-003: the machine model a part was built from, as it was when loaded. */
export type ModelRef = { id: number; code: string; name: string; version: number; summary: string; spec: string };

/** [description, material, HSN/SAC, qty, unit, rate] */
export type ExtraCharge = [string, string, string, string, string, string];

/** One part of a quotation as the wizard edits it (POC: S.q[type]). */
export type PartState = {
  v: Inputs;
  x: Record<string, string | string[]>;
  e: Record<string, LineEdit>;
  se: Record<string, { b: string; v: string }>;
  sp: Record<string, ScopeEvidence>;
  pre: string;
  add: AddedLine[];
  pr: Record<string, string>;
  hs: Record<string, string>;
  gp: Record<string, string>;
  /** group: one row per BOM group (POC default); item: line by line; set: one price for the part with an a), b), c) list. */
  mode: "group" | "item" | "set";
  ex: ExtraCharge[];
  t: Record<string, string>;
  on: Record<string, boolean>;
  pending: boolean;
  ok: boolean;
  /** Edited barrel layout: types only (older drafts, each 4D) or, from CHG-000075, type and length. */
  bl?: Array<string | BarrelSpec>;
  /** CHG-000075: the L/D the barrel layout was edited for; a different L/D sets the layout aside. */
  blLd?: number;
  fb?: FormBomRow[] | null;
  dr?: { show?: Record<string, boolean>; text?: Record<string, string>; nums?: boolean; dim?: boolean; cap?: string };
  notes?: Note[];
  from?: Record<string, number>;
  rows?: Array<[string, string]>;
  deliver?: Deliverables | null;
  dates?: { deadline: string; delivery: string };
  form?: { code: string; date: string; filled: number } | null;
  /** SPEC-0005-ADD-003: BOM line key → catalogue product id (internal; drives cost and make). */
  pl?: Record<string, number>;
  /** Display text of each linked product (code · source · make model), for the wizard only. */
  pd?: Record<string, string>;
  /** The catalogue machine model loaded into this part. */
  mm?: ModelRef | null;
};

/** Quotation-level fields (POC: S.f). */
export type QuoteFields = Record<string, string>;

/**
 * Letter-level choices the wizard makes for the whole quotation (SPEC-0005-ADD-002). All optional:
 * a value left out falls back to the masters (charges) or stays unset (model, signatory), and the
 * review checks block approval until a needed one is chosen.
 */
export type QuoteChoices = {
  /** Machine model name from the machine-models master, per part. */
  models?: Partial<Record<QuotePartType, string>>;
  /** Packing, transport, insurance: an amount, "Extra at actual" or included. */
  charges?: Array<{ label: string; mode: "amount" | "extra_at_actual" | "included" | "by_customer"; amount: string; type?: string }>;
  /** Signatory name from the signatories master. */
  signatory?: string;
  /** The customer's state and country for tax, when the company record has to be overridden. */
  place?: { state?: string; country?: string };
  /** From Rev 1: the short customer summary of what changed, printed on the Revision History page. */
  summary?: string;
};

export type QuoteState = {
  type: QuotePartType;
  m: RuleMasters & { rules: RuleTables };
  q: Partial<Record<QuotePartType, PartState>>;
  f: QuoteFields;
  doc?: QuoteChoices;
};

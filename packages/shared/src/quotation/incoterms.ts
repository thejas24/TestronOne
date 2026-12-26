/**
 * CHG-000077: Incoterms from the Incoterms master (per company), chosen per part on the Terms step.
 * A part keeps its Incoterm as one text, "FOB – Nhava Sheva Mumbai", so older drafts, snapshots
 * and the change list read as before; the code and place are read back from it. Pure code.
 */
import type { QuoteCharge } from "./combine.js";
import type { MasterContent, MasterRow } from "./masters.js";
import type { QuotePartType } from "./types.js";

export type Payer = "testron" | "customer";

/** One Incoterm as the master holds it. `code` "NA" is "Not applicable (services)". */
export type IncotermRow = { code: string; name: string; meaning: string; place: string; freight: Payer; insurance: Payer; active: boolean };

export const NOT_APPLICABLE_CODE = "NA";
export const NOT_APPLICABLE_TEXT = "Not applicable (services)";

/** The eleven Incoterms® 2020 rules, in the order of the ICC publication, and Not applicable. */
export const DEFAULT_INCOTERMS: IncotermRow[] = [
  { code: "EXW", name: "Ex Works", place: "Place of pick-up", freight: "customer", insurance: "customer", active: true, meaning: "The goods are made available at the named place. The buyer arranges and pays for loading, export clearance, transport and insurance." },
  { code: "FCA", name: "Free Carrier", place: "Place of handover", freight: "customer", insurance: "customer", active: true, meaning: "We clear the goods for export and hand them to the buyer's carrier at the named place, where the risk passes to the buyer." },
  { code: "CPT", name: "Carriage Paid To", place: "Place of destination", freight: "testron", insurance: "customer", active: true, meaning: "We pay the carriage to the named place. The risk passes to the buyer when the goods are handed to the first carrier." },
  { code: "CIP", name: "Carriage and Insurance Paid To", place: "Place of destination", freight: "testron", insurance: "testron", active: true, meaning: "We pay the carriage and insure the goods to the named place. The risk passes to the buyer when the goods are handed to the first carrier." },
  { code: "DAP", name: "Delivered at Place", place: "Place of destination", freight: "testron", insurance: "testron", active: true, meaning: "We deliver the goods, ready for unloading, at the named place. The buyer pays for unloading and for import clearance, duties and taxes." },
  { code: "DPU", name: "Delivered at Place Unloaded", place: "Place of destination", freight: "testron", insurance: "testron", active: true, meaning: "We deliver and unload the goods at the named place. The buyer pays for import clearance, duties and taxes." },
  { code: "DDP", name: "Delivered Duty Paid", place: "Place of destination", freight: "testron", insurance: "testron", active: true, meaning: "We deliver the goods at the named place, cleared for import, with duties and taxes paid. The buyer pays for unloading." },
  { code: "FAS", name: "Free Alongside Ship", place: "Port of loading", freight: "customer", insurance: "customer", active: true, meaning: "We place the goods, cleared for export, alongside the buyer's vessel at the named port, where the risk passes to the buyer." },
  { code: "FOB", name: "Free On Board", place: "Port of loading", freight: "customer", insurance: "customer", active: true, meaning: "We load the goods, cleared for export, on board the buyer's vessel at the named port, where the risk passes to the buyer. Sea freight and insurance are by the buyer." },
  { code: "CFR", name: "Cost and Freight", place: "Port of destination", freight: "testron", insurance: "customer", active: true, meaning: "We pay the sea freight to the named port. The risk passes to the buyer once the goods are on board at the port of loading." },
  { code: "CIF", name: "Cost, Insurance and Freight", place: "Port of destination", freight: "testron", insurance: "testron", active: true, meaning: "We pay the sea freight and insure the goods to the named port. The risk passes to the buyer once the goods are on board at the port of loading." },
  { code: NOT_APPLICABLE_CODE, name: NOT_APPLICABLE_TEXT, place: "", freight: "customer", insurance: "customer", active: true, meaning: "" },
];

/** Defaults when the company has no Incoterms master yet: India keeps its usual FOB Nhava Sheva; the UAE has none (owner, 2026-12-26). */
const BUILT_IN_DEFAULTS: Record<string, { goods: string; goodsPlace: string }> = {
  india: { goods: "FOB", goodsPlace: "Nhava Sheva Mumbai" },
  uae: { goods: "", goodsPlace: "" },
};

const GOODS_PARTS: readonly QuotePartType[] = ["machine", "spares"];

const rowsOf = (c: MasterContent | null | undefined, key: string): MasterRow[] => (Array.isArray(c?.[key]) ? (c[key] as MasterRow[]) : []);
const textOf = (c: MasterContent | null | undefined, key: string): string => (typeof c?.[key] === "string" ? (c[key] as string) : "");

/** The master's Incoterms (active and retired), or the built-in list when the master has none. */
export function incotermRows(content: MasterContent | null | undefined): IncotermRow[] {
  const list = rowsOf(content, "terms");
  if (!list.length) return DEFAULT_INCOTERMS.map((r) => ({ ...r }));
  const out: IncotermRow[] = list.map((r) => ({
    code: (r.code ?? "").trim().toUpperCase(),
    name: r.name ?? "",
    meaning: r.meaning ?? "",
    place: r.place ?? "",
    freight: r.freight === "testron" ? "testron" : "customer",
    insurance: r.insurance === "testron" ? "testron" : "customer",
    active: r.active !== "no",
  }));
  // Not applicable (services) is always known, even when the master leaves it out.
  if (!out.some((r) => r.code === NOT_APPLICABLE_CODE)) out.push({ ...DEFAULT_INCOTERMS.find((r) => r.code === NOT_APPLICABLE_CODE)! });
  return out;
}

/** True once the company has saved an Incoterms master: its default fields then apply, even when empty. */
const isSaved = (c: MasterContent | null | undefined): boolean => !!c && ["terms", "goodsDefault", "goodsPlace", "serviceDefault", "servicePlace"].some((k) => k in c);

/** The built-in list as master rows, to start the master from. */
export function builtInIncotermRows(): MasterRow[] {
  return DEFAULT_INCOTERMS.map((r) => ({ code: r.code, name: r.name, meaning: r.meaning, place: r.place, freight: r.freight, insurance: r.insurance, active: "yes" }));
}

/** The Incoterm text as a part keeps it. */
export function composeIncoterm(code: string, place: string): string {
  if (code === NOT_APPLICABLE_CODE) return NOT_APPLICABLE_TEXT;
  if (!code) return "";
  return place.trim() ? `${code} – ${place.trim()}` : code;
}

/** Reads a part's Incoterm text back: its row (when the code is known), and the place. */
export function parseIncoterm(textIn: string, rows: IncotermRow[]): { code: string; place: string; row: IncotermRow | null } {
  const text = (textIn ?? "").replace(/^\s+/, "");
  if (!text) return { code: "", place: "", row: null };
  if (/^Not applicable/i.test(text)) return { code: NOT_APPLICABLE_CODE, place: "", row: rows.find((r) => r.code === NOT_APPLICABLE_CODE) ?? null };
  const m = text.match(/^([A-Za-z]{3})\b[\s,–-]*(.*)$/);
  const code = m ? m[1]!.toUpperCase() : "";
  const row = rows.find((r) => r.code === code) ?? null;
  // The place keeps a trailing space so it can be typed word by word; composeIncoterm trims it.
  return row ? { code, place: (m?.[2] ?? "").replace(/^\s+/, ""), row } : { code: "", place: text, row: null };
}

/** A new part's Incoterm: the master's default for goods or services, else the built-in one for the company. */
export function defaultIncoterm(content: MasterContent | null | undefined, issuing: string, part: QuotePartType): string {
  const goods = GOODS_PARTS.includes(part);
  const hasMaster = isSaved(content);
  if (!goods) return composeIncoterm(hasMaster ? textOf(content, "serviceDefault") || NOT_APPLICABLE_CODE : NOT_APPLICABLE_CODE, hasMaster ? textOf(content, "servicePlace") : "");
  if (hasMaster) return composeIncoterm(textOf(content, "goodsDefault"), textOf(content, "goodsPlace"));
  const d = BUILT_IN_DEFAULTS[issuing];
  return d ? composeIncoterm(d.goods, d.goodsPlace) : "";
}

/** Freight (transport) or insurance charge, by its master type or, failing that, its label. */
export function chargeCostType(c: Pick<QuoteCharge, "label"> & { type?: string }): "packing" | "freight" | "insurance" | "other" {
  if (c.type === "packing" || c.type === "freight" || c.type === "insurance" || c.type === "other") return c.type;
  if (/insur/i.test(c.label)) return "insurance";
  if (/transport|freight|shipping|carriage/i.test(c.label)) return "freight";
  if (/packing/i.test(c.label)) return "packing";
  return "other";
}

/**
 * The charges set to match an Incoterm: freight and insurance Testron pays become Included (an
 * amount already typed stays); those the customer pays become By customer. Others are unchanged.
 */
export function chargesForIncoterm(charges: QuoteCharge[], row: IncotermRow): QuoteCharge[] {
  if (row.code === NOT_APPLICABLE_CODE) return charges;
  return charges.map((c) => {
    const t = chargeCostType(c);
    if (t !== "freight" && t !== "insurance") return c;
    const payer = t === "freight" ? row.freight : row.insurance;
    // An amount someone typed is never wiped; the review points out the clash instead.
    if (c.mode === "amount") return c;
    if (payer === "customer") return { ...c, mode: "by_customer", amount: "" };
    return { ...c, mode: "included", amount: "" };
  });
}

/** Charges that say the opposite of the Incoterm (for the review warning). */
export function chargesAgainstIncoterm(charges: QuoteCharge[], row: IncotermRow): string[] {
  if (row.code === NOT_APPLICABLE_CODE) return [];
  const out: string[] = [];
  for (const c of charges) {
    const t = chargeCostType(c);
    if (t !== "freight" && t !== "insurance") continue;
    const payer = t === "freight" ? row.freight : row.insurance;
    if (payer === "customer" && (c.mode === "included" || c.mode === "amount")) out.push(`${c.label} is in our price, but under ${row.code} the buyer pays it.`);
    if (payer === "testron" && c.mode === "by_customer") out.push(`${c.label} is marked By customer, but under ${row.code} we pay it.`);
  }
  return out;
}

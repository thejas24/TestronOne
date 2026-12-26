/**
 * SPEC-0005-ADD-002: one combined quotation per lead (owner decision 2026-12-24), with a part per
 * requirement type. The parts' priced rows form one table; discount, charges and tax are worked out
 * once for the whole quotation:
 *   goods (all parts) - discount on goods + charges (packing, transport, insurance) = before tax
 *   before tax + tax (place of supply) = total
 * A part's own freight field (POC) is not used here; charges are quotation-level.
 */
import { amountInWords, toMinor, percentOfMinor } from "./decimal.js";
import { clampPercent, derivePart, type DerivedPart, type PriceRow } from "./engine.js";
import { PART_NAMES } from "./rules.js";
import { computeTax, DEFAULT_TAX_SETTINGS, type PlaceOfSupply, type TaxResult, type TaxSettings } from "./quoteTax.js";
import { diffPartRevisions, moneyText, type Change } from "./revisionDiff.js";
import { snapshotPart, type PartSnapshot } from "./snapshot.js";
import { QUOTE_PART_TYPES, type QuotePartType, type QuoteState } from "./types.js";

/** A quotation-level charge: an amount, "Extra at actual", included in the price, or (CHG-000077) by the customer. */
export type QuoteCharge = { label: string; mode: "amount" | "extra_at_actual" | "included" | "by_customer"; amount: string; /** CHG-000077: packing, freight, insurance or other (from the charges master). */ type?: string };

/** Starting charges, as in the owner's quotes. */
export const DEFAULT_CHARGES: QuoteCharge[] = [
  { label: "Packing and forwarding", mode: "extra_at_actual", amount: "", type: "packing" },
  { label: "Transport", mode: "extra_at_actual", amount: "", type: "freight" },
  { label: "Insurance", mode: "extra_at_actual", amount: "", type: "insurance" },
];

export type CommercialSettings = {
  currency: string;
  discountPercent: string;
  charges: QuoteCharge[];
  place: PlaceOfSupply;
  tax?: TaxSettings;
};

export type OfferPart = { type: QuotePartType; name: string; rows: PriceRow[]; goodsMinor: number; missingRates: number };
export type OfferCharge = { label: string; text: string; amountMinor: number };

export type CombinedOffer = {
  currency: string;
  parts: OfferPart[];
  goodsMinor: number;
  discountPercent: string;
  discountMinor: number;
  charges: OfferCharge[];
  chargesMinor: number;
  /** Goods less discount plus charges: the taxable amount, and the deal value when the customer approves. */
  beforeTaxMinor: number;
  tax: TaxResult;
  totalMinor: number;
  missingRates: number;
  totalInWords: string;
};

/** The parts a quotation holds, in a fixed order. */
export function quoteParts(S: QuoteState): QuotePartType[] {
  return QUOTE_PART_TYPES.filter((t) => S.q[t]);
}

/** Prices every part and combines them into one offer. */
export function combineParts(S: QuoteState, settings: CommercialSettings): { offer: CombinedOffer; derived: Partial<Record<QuotePartType, DerivedPart>> } {
  const derived: Partial<Record<QuotePartType, DerivedPart>> = {};
  const parts: OfferPart[] = quoteParts(S).map((type) => {
    const D = derivePart(S, type);
    derived[type] = D;
    return { type, name: PART_NAMES[type], rows: D.rows, goodsMinor: D.tot.goods, missingRates: D.tot.miss };
  });
  const goods = parts.reduce((s, p) => s + p.goodsMinor, 0);
  const discountPercent = clampPercent(settings.discountPercent);
  const discount = percentOfMinor(goods, discountPercent);
  const charges: OfferCharge[] = settings.charges.map((c) => {
    if (c.mode === "amount") {
      const amountMinor = toMinor(c.amount);
      return { label: c.label, text: moneyText(amountMinor, settings.currency), amountMinor };
    }
    return { label: c.label, text: c.mode === "included" ? "Included" : c.mode === "by_customer" ? "By customer" : "Extra at actual", amountMinor: 0 };
  });
  const chargesMinor = charges.reduce((s, c) => s + c.amountMinor, 0);
  const beforeTax = goods - discount + chargesMinor;
  const tax = computeTax(beforeTax, settings.place, settings.tax ?? DEFAULT_TAX_SETTINGS);
  const total = beforeTax + tax.taxMinor;
  return {
    derived,
    offer: {
      currency: settings.currency,
      parts,
      goodsMinor: goods,
      discountPercent,
      discountMinor: discount,
      charges,
      chargesMinor,
      beforeTaxMinor: beforeTax,
      tax,
      totalMinor: total,
      missingRates: parts.reduce((s, p) => s + p.missingRates, 0),
      totalInWords: total >= 0 ? amountInWords(total, settings.currency) : "",
    },
  };
}

/** A storable copy of a whole revision: each part's snapshot and the combined offer. */
export type QuoteSnapshot = {
  revision: number;
  requirementVersion: number;
  parts: PartSnapshot[];
  offer: Omit<CombinedOffer, "parts"> & { parts: Array<Omit<OfferPart, "rows">> };
};

export function snapshotQuote(S: QuoteState, settings: CommercialSettings, requirementVersion = 1): QuoteSnapshot {
  const { offer } = combineParts(S, settings);
  const parts = quoteParts(S).map((t) => snapshotPart(S, requirementVersion, t));
  const snap: QuoteSnapshot = {
    revision: Number(S.f.rev ?? 0),
    requirementVersion,
    parts,
    offer: { ...offer, parts: offer.parts.map(({ rows: _rows, ...p }) => p) },
  };
  return JSON.parse(JSON.stringify(snap)) as QuoteSnapshot;
}

export type QuoteChange = Change & { part?: string };
export type QuoteDiff = { fromRevision: number; toRevision: number; count: number; sameCurrency: boolean; totalChangeMinor: number | null; changes: QuoteChange[] };

/** Part-level price lines that the combined offer reports once, at quotation level. */
const QUOTE_LEVEL_PRICE = new Set(["Grand total", "Discount", "Tax", "Freight", "Currency"]);

/**
 * What changed between two revisions of a combined quotation: parts added or removed, each part's
 * own changes (tagged with the part), then the quotation-level price. Customer and requirement
 * changes are listed once, not once per part.
 */
export function diffQuoteRevisions(prev: QuoteSnapshot, next: QuoteSnapshot): QuoteDiff {
  const out: QuoteChange[] = [];
  const seen = new Set<string>();
  const A = new Map(prev.parts.map((p) => [p.type, p]));
  const B = new Map(next.parts.map((p) => [p.type, p]));
  if (prev.requirementVersion !== next.requirementVersion) out.push({ area: "Requirement", kind: "changed", item: "Requirement document", field: "version", from: String(prev.requirementVersion), to: String(next.requirementVersion) });
  for (const type of QUOTE_PART_TYPES) {
    const a = A.get(type), b = B.get(type);
    if (!a && !b) continue;
    if (!a || !b) {
      out.push({ area: "Parts", kind: b ? "added" : "removed", item: PART_NAMES[type], field: "part", from: a ? PART_NAMES[type] : "", to: b ? PART_NAMES[type] : "" });
      continue;
    }
    for (const c of diffPartRevisions({ ...a, requirementVersion: 0 }, { ...b, requirementVersion: 0 }).changes) {
      if (c.area === "Price" && QUOTE_LEVEL_PRICE.has(c.item)) continue;
      // Customer details and validity belong to the whole quotation: list them once.
      if (c.area === "Customer" || (c.area === "Commercial terms" && c.item === "Validity (days)")) {
        const key = JSON.stringify(c);
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(c);
        continue;
      }
      out.push({ ...c, part: PART_NAMES[type] });
    }
  }
  const p = prev.offer, n = next.offer, cur = p.currency !== n.currency;
  const money = (minor: number, c: string) => moneyText(minor, c);
  if (cur) out.push({ area: "Price", kind: "changed", item: "Currency", field: "value", from: p.currency, to: n.currency });
  if (p.discountPercent !== n.discountPercent) out.push({ area: "Price", kind: "changed", item: "Discount", field: "percent", from: p.discountPercent, to: n.discountPercent });
  const C = new Map(p.charges.map((c) => [c.label, c])), D = new Map(n.charges.map((c) => [c.label, c]));
  for (const label of new Set([...C.keys(), ...D.keys()])) {
    const a = C.get(label), b = D.get(label);
    if (a?.text !== b?.text) out.push({ area: "Price", kind: !a ? "added" : !b ? "removed" : "changed", item: label, field: "amount", from: a?.text ?? "", to: b?.text ?? "" });
  }
  const taxText = (t: TaxResult) => t.lines.map((l) => l.label).join(", ") || "None";
  if (taxText(p.tax) !== taxText(n.tax)) out.push({ area: "Price", kind: "changed", item: "Tax", field: "basis", from: taxText(p.tax), to: taxText(n.tax) });
  if (cur || p.totalMinor !== n.totalMinor) out.push({ area: "Price", kind: "changed", item: "Grand total", field: "amount", from: money(p.totalMinor, p.currency), to: money(n.totalMinor, n.currency) });
  return { fromRevision: prev.revision, toRevision: next.revision, count: out.length, sameCurrency: !cur, totalChangeMinor: cur ? null : n.totalMinor - p.totalMinor, changes: out };
}

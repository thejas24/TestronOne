/**
 * SPEC-0005-ADD-002: what the quotation document says, from one source. The subject, the model
 * summary row and the specification heading all take the model's name from the same place, and
 * every total is computed, so the copy errors found in the manual quotes (a heading naming another
 * model, a total that disagrees with the price) cannot happen. The PDF (Phase 3) renders this.
 */
import type { CombinedOffer } from "./combine.js";
import { formatMinor, isBlank, toMinor } from "./decimal.js";
import { SET_ROW } from "./engine.js";
import type { QuotePartType } from "./types.js";

/** A machine model from the masters: its name, the one-row summary, and the spec sheet. */
export type MachineModel = { name: string; summary: Array<[string, string]>; spec: Array<[string, string]> };

export type DocumentInput = {
  number: string;
  revision: number;
  date: string;
  validity: string;
  reference: string;
  /** Typed subject; when blank one is made from the models and parts. */
  subject?: string;
  customer: { name: string; address: string; contact: string; taxId?: string };
  models: Partial<Record<QuotePartType, MachineModel | null>>;
  offer: CombinedOffer;
  /** Draft previews carry a DRAFT mark and never a signature. */
  draft: boolean;
  signatory?: { name: string; title: string } | null;
};

export type DocumentPriceRow = { part: QuotePartType; no: string; description: string; detail: string[]; hsn: string; qty: string; unit: string; rate: string; amount: string };

export type QuoteDocument = {
  draft: boolean;
  number: string;
  revisionLabel: string;
  date: string;
  validity: string;
  reference: string;
  subject: string;
  customer: DocumentInput["customer"];
  models: Array<{ part: QuotePartType; name: string; summary: Array<[string, string]>; specHeading: string; spec: Array<[string, string]> }>;
  currency: string;
  priceRows: DocumentPriceRow[];
  totals: Array<{ label: string; text: string; strong?: boolean }>;
  totalInWords: string;
  signatory: { name: string; title: string } | null;
};

/** "TSE 40/48 Specification" — always from the model's own name. */
export const specHeading = (model: MachineModel): string => `${model.name} Specification`;

export function buildQuoteDocument(input: DocumentInput): QuoteDocument {
  const { offer } = input;
  const cur = offer.currency;
  const money = (minor: number) => formatMinor(minor, cur);
  const models = offer.parts.flatMap((p) => {
    const m = input.models[p.type];
    return m ? [{ part: p.type, name: m.name, summary: [["Model", m.name] as [string, string], ...m.summary], specHeading: specHeading(m), spec: m.spec }] : [];
  });
  const subjectItems = offer.parts.map((p) => input.models[p.type]?.name ?? p.name);
  const base = input.subject?.trim() || `Quotation for ${subjectItems.join(", ")}`;
  const subject = input.revision > 0 && !/\(Revised Quotation\)$/.test(base) ? `${base} (Revised Quotation)` : base;
  const priceRows: DocumentPriceRow[] = [];
  let n = 0;
  for (const p of offer.parts)
    for (const r of p.rows) {
      n++;
      const model = input.models[p.type];
      const description = r.k === SET_ROW && model ? `${model.name} ${p.name}` : r.d;
      priceRows.push({
        part: p.type,
        no: String(n),
        description,
        detail: [r.s, ...(r.m && r.m !== "As per BOM" ? [r.m] : [])].join("\n").split("\n").filter(Boolean),
        hsn: r.h,
        qty: String(r.q),
        unit: r.u,
        rate: isBlank(r.r) ? "—" : money(toMinor(r.r)),
        amount: isBlank(r.r) ? "—" : money(r.a),
      });
    }
  const totals: QuoteDocument["totals"] = [{ label: "Total", text: money(offer.goodsMinor) }];
  if (offer.discountMinor > 0) totals.push({ label: `Discount @ ${offer.discountPercent}%`, text: `- ${money(offer.discountMinor)}` });
  for (const c of offer.charges) totals.push({ label: c.label, text: c.amountMinor ? money(c.amountMinor) : c.text });
  if (offer.discountMinor > 0 || offer.chargesMinor > 0) totals.push({ label: "Total before tax", text: money(offer.beforeTaxMinor) });
  for (const t of offer.tax.lines) totals.push({ label: t.label, text: money(t.amountMinor) });
  totals.push({ label: `Grand total (${cur})`, text: money(offer.totalMinor), strong: true });
  return {
    draft: input.draft,
    number: input.number || "Draft",
    revisionLabel: `Rev ${input.revision}`,
    date: input.date,
    validity: input.validity,
    reference: input.reference,
    subject,
    customer: input.customer,
    models,
    currency: cur,
    priceRows,
    totals,
    totalInWords: offer.totalInWords,
    signatory: input.draft ? null : (input.signatory ?? null),
  };
}

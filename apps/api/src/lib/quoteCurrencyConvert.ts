import type { Prisma } from "@prisma/client";
import { convertAmountText, linkedProductIds, productRateIn, QUOTE_PART_TYPES, type QuoteFx, type QuoteState } from "@testron/shared/quotation";
import { parseProductPrices } from "./products.js";

/**
 * SPEC-0005-ADD-004: moves a draft's amounts to a new currency or rate, inside the same transaction
 * as the currency change. Every typed amount (line rates, group and set prices, extra charges, the
 * letter's charges) is converted through the base currency; a line linked to a catalogue product
 * then takes the product's own rate in the new currency when it has one.
 */
export async function convertDraftAmounts(tx: Prisma.TransactionClient, entityId: number, state: QuoteState, from: QuoteFx, to: QuoteFx): Promise<{ state: QuoteState; changed: number }> {
  const next: QuoteState = structuredClone(state);
  let changed = 0;
  const conv = (text: string) => {
    const out = convertAmountText(text, from, to);
    if (out !== text) changed += 1;
    return out;
  };
  for (const t of QUOTE_PART_TYPES) {
    const part = next.q?.[t];
    if (!part) continue;
    for (const key of Object.keys(part.pr ?? {})) part.pr[key] = conv(part.pr[key] ?? "");
    for (const key of Object.keys(part.gp ?? {})) part.gp[key] = conv(part.gp[key] ?? "");
    for (const row of part.ex ?? []) row[5] = conv(row[5] ?? "");
  }
  for (const charge of next.doc?.charges ?? []) {
    if (charge.mode === "amount") charge.amount = conv(charge.amount);
  }

  const links = Object.fromEntries(QUOTE_PART_TYPES.filter((t) => next.q?.[t]?.pl).map((t) => [t, next.q[t]!.pl!]));
  const ids = linkedProductIds(links);
  if (ids.length) {
    const products = await tx.product.findMany({ where: { entityId, id: { in: ids } }, select: { id: true, prices: true } });
    const byId = new Map(products.map((p) => [p.id, parseProductPrices(p.prices)]));
    for (const t of QUOTE_PART_TYPES) {
      const part = next.q?.[t];
      if (!part?.pl) continue;
      for (const [key, id] of Object.entries(part.pl)) {
        const r = productRateIn(byId.get(id), to);
        if (r && part.pr[key] !== r.rate) {
          part.pr[key] = r.rate;
          changed += 1;
        }
      }
    }
  }
  next.f = { ...next.f, currency: to.currency };
  return { state: next, changed };
}

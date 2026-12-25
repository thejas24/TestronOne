/**
 * SPEC-0005-ADD-003: the internal cost and margin of a quotation (Admin and Super Admin only,
 * never printed). Pure code: the caller passes the priced pages and the linked products.
 *
 * Margin = price before tax (goods less discount, charges left out on both sides because
 * packing, transport and insurance pass through) minus the cost of the BOM lines Testron
 * supplies (quantity × the product's unit cost in the quote currency). SPEC-0005-ADD-004: when the
 * quote is in a foreign currency, a product's own cost in that currency wins, else its base-currency
 * cost is converted at the quote's rate; the totals are also given in the base currency. With no
 * rate, a product with no cost in the quote currency counts as unknown.
 * All money is integer minor units.
 */
import { lineAmountMinor, toMinor } from "./decimal.js";
import { fromBaseMinor, isForeign, toBaseMinor, type QuoteFx } from "./fx.js";
import type { QuotePages } from "./pages.js";
import type { QuotePartType } from "./types.js";

/** What the costing needs to know about a catalogue product. */
export type CostingProduct = {
  id: number;
  code: string;
  description: string;
  source: "in_house" | "bought_in";
  make: string;
  model: string;
  /** Currency code → unit cost in major units (as kept on the product). */
  costs: Record<string, number>;
  confirmed: boolean;
  active: boolean;
};

export type CostingMissing = "no_product" | "no_cost";

export type CostingLine = {
  key: string;
  item: string;
  quantity: string;
  unit: string;
  productId: number | null;
  productCode: string;
  source: "in_house" | "bought_in" | null;
  make: string;
  model: string;
  unitCostMinor: number | null;
  /** The unit cost was converted from the base currency (SPEC-0005-ADD-004). */
  converted?: boolean;
  costMinor: number | null;
  missing: CostingMissing | null;
  /** The linked product is still Unconfirmed (blocks approval). */
  unconfirmed: boolean;
};

export type CostingFigures = {
  /** Goods less this part's share of the discount; charges left out. */
  priceMinor: number;
  /** Cost of the lines whose cost is known. */
  costMinor: number;
  marginMinor: number;
  /** Margin as a share of the price, one decimal place; null when the price is 0. */
  marginPercent: number | null;
  /** Lines with no product or no cost in the quote currency. */
  unknownLines: number;
};

export type CostingPart = CostingFigures & { type: QuotePartType; lines: CostingLine[] };

export type QuoteCosting = {
  currency: string;
  parts: CostingPart[];
  total: CostingFigures;
  /** SPEC-0005-ADD-004: the totals in the entity's base currency at the quote's rate (foreign-currency quotes with a rate only). */
  base?: { currency: string; rate: string; priceMinor: number; costMinor: number; marginMinor: number };
  /** Every line has a cost: the margin is final. */
  complete: boolean;
};

/** Product links of a part: BOM line key → product id (PartState.pl). */
export type ProductLinks = Partial<Record<QuotePartType, Record<string, number>>>;

const figures = (priceMinor: number, costMinor: number, unknownLines: number): CostingFigures => {
  const marginMinor = priceMinor - costMinor;
  return { priceMinor, costMinor, marginMinor, marginPercent: priceMinor ? Math.round((marginMinor / priceMinor) * 1000) / 10 : null, unknownLines };
};

/** A product's unit cost in the currency, in minor units, or null when it has none. */
export function productCostMinor(costs: Record<string, number> | undefined, currency: string): number | null {
  const value = costs?.[currency.trim().toUpperCase()];
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? toMinor(String(value)) : null;
}

/** Splits the discount over the parts by their share of the goods, the rounding left on the last part. */
function discountShares(goods: number[], discount: number): number[] {
  const total = goods.reduce((s, g) => s + g, 0);
  if (!total || !discount) return goods.map(() => 0);
  const shares = goods.map((g) => Math.floor((discount * g) / total));
  shares[shares.length - 1] = (shares[shares.length - 1] ?? 0) + discount - shares.reduce((s, x) => s + x, 0);
  return shares;
}

/** The cost and margin of a priced quotation. */
export function computeCosting(built: Pick<QuotePages, "offer" | "derived">, links: ProductLinks, products: ReadonlyMap<number, CostingProduct>, fx?: QuoteFx | null): QuoteCosting {
  const currency = built.offer.currency;
  const rate = isForeign(fx) && fx.currency === currency ? fx.rate : null;
  const shares = discountShares(built.offer.parts.map((p) => p.goodsMinor), built.offer.discountMinor);
  const parts: CostingPart[] = built.offer.parts.map((offerPart, i) => {
    const derived = built.derived[offerPart.type];
    const partLinks = links[offerPart.type] ?? {};
    const lines: CostingLine[] = (derived?.lines ?? []).map((l) => {
      const productId = partLinks[l.key] ?? null;
      const product = productId != null ? products.get(productId) ?? null : null;
      const own = product ? productCostMinor(product.costs, currency) : null;
      const baseCost = product && own == null && rate && fx ? productCostMinor(product.costs, fx.base) : null;
      const unitCostMinor = own ?? (baseCost != null && rate ? fromBaseMinor(baseCost, rate) : null);
      const costMinor = unitCostMinor != null ? lineAmountMinor(l.qty, (unitCostMinor / 100).toFixed(2)) : null;
      return {
        key: l.key,
        item: l.item,
        quantity: String(l.qty),
        unit: l.unit,
        productId: product ? product.id : null,
        productCode: product?.code ?? "",
        source: product?.source ?? null,
        make: product?.make ?? "",
        model: product?.model ?? "",
        unitCostMinor,
        ...(own == null && unitCostMinor != null ? { converted: true } : {}),
        costMinor,
        missing: !product ? "no_product" : costMinor == null ? "no_cost" : null,
        unconfirmed: !!product && !product.confirmed,
      };
    });
    const cost = lines.reduce((s, l) => s + (l.costMinor ?? 0), 0);
    const unknown = lines.filter((l) => l.missing).length;
    return { type: offerPart.type, lines, ...figures(offerPart.goodsMinor - (shares[i] ?? 0), cost, unknown) };
  });
  const price = parts.reduce((s, p) => s + p.priceMinor, 0);
  const cost = parts.reduce((s, p) => s + p.costMinor, 0);
  const unknown = parts.reduce((s, p) => s + p.unknownLines, 0);
  const total = figures(price, cost, unknown);
  const base = rate && fx ? { currency: fx.base, rate, priceMinor: toBaseMinor(price, rate), costMinor: toBaseMinor(cost, rate), marginMinor: toBaseMinor(price, rate) - toBaseMinor(cost, rate) } : undefined;
  return { currency, parts, total, ...(base ? { base } : {}), complete: unknown === 0 && parts.some((p) => p.lines.length > 0) };
}

/** Ids of every product a quotation links to. */
export function linkedProductIds(links: ProductLinks): number[] {
  return [...new Set(Object.values(links).flatMap((m) => Object.values(m ?? {})))].filter((n) => Number.isInteger(n) && n > 0);
}

/** Review checks from the catalogue: a linked product that is still Unconfirmed blocks approval. */
export function catalogueReviewIssues(costing: QuoteCosting): Array<{ code: string; message: string; blocking: boolean; part?: QuotePartType }> {
  const issues: Array<{ code: string; message: string; blocking: boolean; part?: QuotePartType }> = [];
  for (const part of costing.parts) {
    const codes = [...new Set(part.lines.filter((l) => l.unconfirmed).map((l) => l.productCode))];
    if (codes.length) {
      issues.push({ code: "product_unconfirmed", part: part.type, blocking: true, message: `Confirm ${codes.length === 1 ? "product" : "products"} ${codes.join(", ")} in Catalogue → Products before this quotation is approved.` });
    }
  }
  return issues;
}

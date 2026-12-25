import type { Prisma } from "@prisma/client";
import { computeCosting, linkedProductIds, QUOTE_PART_TYPES, type CostingProduct, type ProductLinks, type QuoteCosting, type QuotePages, type QuoteState } from "@testron/shared/quotation";
import { parseProductPrices } from "./products.js";

/** BOM line → product links kept in each part of the draft (PartState.pl). */
export function productLinksOf(state: QuoteState): ProductLinks {
  const links: ProductLinks = {};
  for (const type of QUOTE_PART_TYPES) {
    const pl = state.q[type]?.pl;
    if (pl && typeof pl === "object") {
      links[type] = Object.fromEntries(Object.entries(pl).filter(([, v]) => Number.isInteger(v) && (v as number) > 0)) as Record<string, number>;
    }
  }
  return links;
}

/**
 * SPEC-0005-ADD-003: the cost and margin of a priced revision, worked out on the server from the
 * entity's own products (a link to another entity's product id simply finds nothing). The
 * browser never sends costs.
 */
export async function costingOf(tx: Prisma.TransactionClient, entityId: number, state: QuoteState, built: Pick<QuotePages, "offer" | "derived">): Promise<QuoteCosting> {
  const links = productLinksOf(state);
  const ids = linkedProductIds(links);
  const rows = ids.length ? await tx.product.findMany({ where: { entityId, id: { in: ids } } }) : [];
  const makes = await tx.masterList.findMany({ where: { category: "make", entityId: null }, select: { code: true, label: true } });
  const makeLabel = new Map(makes.map((m) => [m.code, m.label]));
  const products = new Map<number, CostingProduct>(
    rows.map((r) => [
      r.id,
      {
        id: r.id,
        code: r.code,
        description: r.description,
        source: r.source === "bought_in" ? "bought_in" : "in_house",
        make: r.makeCode ? makeLabel.get(r.makeCode) ?? r.makeCode : "",
        model: r.model,
        costs: parseProductPrices(r.costs),
        confirmed: r.confirmed,
        active: r.active,
      },
    ]),
  );
  return computeCosting(built, links, products);
}

/** Freezes the costing of a revision that has just been submitted (replaces an earlier one). */
export async function freezeCosting(tx: Prisma.TransactionClient, revision: { id: number; entityId: number }, costing: QuoteCosting, userId: number) {
  await tx.quoteRevisionCosting.create({
    data: {
      quoteRevisionId: revision.id,
      entityId: revision.entityId,
      currency: costing.currency,
      costing: costing as unknown as Prisma.InputJsonValue,
      priceMinor: BigInt(costing.total.priceMinor),
      costMinor: BigInt(costing.total.costMinor),
      marginMinor: BigInt(costing.total.marginMinor),
      unknownLines: costing.total.unknownLines,
      frozenById: userId,
    },
  });
}

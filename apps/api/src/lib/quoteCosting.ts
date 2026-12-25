import type { Prisma } from "@prisma/client";
import { computeCosting, linkedProductIds, QUOTE_PART_TYPES, type CostingProduct, type ProductLinks, type QuoteCosting, type QuoteFx, type QuotePages, type QuoteState } from "@testron/shared/quotation";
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
export async function costingOf(tx: Prisma.TransactionClient, entityId: number, state: QuoteState, built: Pick<QuotePages, "offer" | "derived">, fx?: QuoteFx | null): Promise<QuoteCosting> {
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
  return computeCosting(built, links, products, fx);
}

/** Freezes the costing of a revision that has just been submitted (replaces an earlier one). */
export async function freezeCosting(tx: Prisma.TransactionClient, revision: { id: number; entityId: number }, costing: QuoteCosting, userId: number) {
  await tx.quoteRevisionCosting.create({
    data: {
      quoteRevisionId: revision.id,
      entityId: revision.entityId,
      currency: costing.currency,
      exchangeRate: costing.base?.rate ?? null,
      costing: costing as unknown as Prisma.InputJsonValue,
      priceMinor: BigInt(costing.total.priceMinor),
      costMinor: BigInt(costing.total.costMinor),
      marginMinor: BigInt(costing.total.marginMinor),
      unknownLines: costing.total.unknownLines,
      frozenById: userId,
    },
  });
}

/**
 * SPEC-0005-ADD-003: on every draft save the server, not the browser, writes the make and assembly
 * of each catalogue-linked line (from the entity's own products), and drops a machine model that
 * is not the entity's. What the browser sent for them is ignored. Submit freezes the result.
 */
export async function fillCatalogueLines(tx: Prisma.TransactionClient, entityId: number, state: QuoteState): Promise<QuoteState> {
  const ids = linkedProductIds(productLinksOf(state));
  const rows = ids.length ? await tx.product.findMany({ where: { entityId, id: { in: ids } }, select: { id: true, source: true, makeCode: true, model: true, assembly: true } }) : [];
  const products = new Map(rows.map((r) => [r.id, r]));
  const labels = new Map((await tx.masterList.findMany({ where: { category: "make", entityId: null }, select: { code: true, label: true } })).map((m) => [m.code, m.label]));
  const q = { ...state.q };
  for (const type of QUOTE_PART_TYPES) {
    const part = q[type];
    if (!part || !Array.isArray(part.add)) continue;
    const add = part.add.map((line) => {
      const { mk: _mk, as: _as, ...rest } = line;
      const id = part.pl?.[line.key];
      const p = typeof id === "number" ? products.get(id) : undefined;
      if (!p) return rest;
      const make = p.source === "bought_in" ? [p.makeCode ? labels.get(p.makeCode) ?? p.makeCode : "", p.model].filter(Boolean).join(" ") : undefined;
      return { ...rest, ...(make !== undefined ? { mk: make } : {}), ...(p.assembly ? { as: p.assembly } : {}) };
    });
    let mm = part.mm ?? null;
    if (mm && !(Number.isInteger(mm.id) && (await tx.machineModel.findFirst({ where: { id: mm.id, entityId }, select: { id: true } })))) mm = null;
    q[type] = { ...part, add, mm };
  }
  return { ...state, q };
}

/** Review checks of the catalogue: Unconfirmed or unknown machine models, and bought-in lines with no make. */
export async function modelReviewIssues(tx: Prisma.TransactionClient, entityId: number, state: QuoteState, costing: QuoteCosting) {
  const issues: Array<{ code: string; message: string; blocking: boolean; part?: (typeof QUOTE_PART_TYPES)[number] }> = [];
  for (const type of QUOTE_PART_TYPES) {
    const mm = state.q[type]?.mm;
    if (!mm) continue;
    const model = Number.isInteger(mm.id) ? await tx.machineModel.findFirst({ where: { id: mm.id, entityId }, select: { confirmed: true, name: true } }) : null;
    if (!model) issues.push({ code: "model_unknown", part: type, blocking: true, message: `The machine model ${mm.name} is not in this entity's catalogue. Choose another model.` });
    else if (!model.confirmed) issues.push({ code: "model_unconfirmed", part: type, blocking: true, message: `Confirm machine model ${model.name} in Catalogue → Machine Models before this quotation is approved.` });
  }
  for (const part of costing.parts) {
    const items = [...new Set(part.lines.filter((l) => l.source === "bought_in" && !l.make.trim()).map((l) => l.item))];
    if (items.length) issues.push({ code: "bought_in_no_make", part: part.type, blocking: true, message: `Give a make to the bought-in ${items.length === 1 ? "line" : "lines"} ${items.join(", ")}: the make table would have a gap.` });
  }
  return issues;
}

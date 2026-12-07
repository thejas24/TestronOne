import type { Product } from "@testron/shared";

export function parseProductPrices(raw: unknown): Record<string, number> {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return {};
  }
  const prices: Record<string, number> = {};
  for (const [currency, value] of Object.entries(raw)) {
    if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
      prices[currency.trim().toUpperCase()] = value;
    }
  }
  return prices;
}

export function toProduct(row: {
  id: number;
  entityId: number;
  code: string;
  description: string;
  material: string;
  hsnCode: string;
  unit: string;
  prices: unknown;
  active: boolean;
}): Product {
  return {
    id: row.id,
    entityId: row.entityId,
    code: row.code,
    description: row.description,
    material: row.material,
    hsnCode: row.hsnCode,
    unit: row.unit,
    prices: parseProductPrices(row.prices),
    active: row.active,
  };
}

export function productPriceForCurrency(product: Product, currency: string): number | null {
  const price = product.prices[currency.trim().toUpperCase()];
  return price != null ? price : null;
}

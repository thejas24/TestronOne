import type { Prisma } from "@prisma/client";
import { PRODUCT_FIELD_TYPES, PRODUCT_SOURCES, type Product, type ProductCustomValue, type ProductFieldDefinition, type ProductFieldType, type ProductSource } from "@testron/shared";

/** Currency code → amount (major units), as kept in Product.prices and Product.costs. */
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

export function parseCustomValues(raw: unknown): Record<string, ProductCustomValue> {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return {};
  const values: Record<string, ProductCustomValue> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === "string" || typeof value === "boolean" || (typeof value === "number" && Number.isFinite(value))) values[key] = value;
  }
  return values;
}

type ProductRow = {
  id: number;
  entityId: number;
  code: string;
  description: string;
  material: string;
  hsnCode: string;
  unit: string;
  prices: unknown;
  active: boolean;
  source?: string;
  makeCode?: string;
  model?: string;
  category?: string;
  assembly?: string;
  costs?: unknown;
  customValues?: unknown;
  confirmed?: boolean;
  updatedAt?: Date;
};

const sourceOf = (v: unknown): ProductSource => ((PRODUCT_SOURCES as readonly unknown[]).includes(v) ? (v as ProductSource) : "in_house");

/**
 * A product as the API returns it. Costs are included only when `withCost` is set (Admin and
 * Super Admin, SPEC-0012-ADD-002); for anyone else the key is left out entirely. `wizardFields`
 * limits the custom values to the fields shown in the quotation wizard.
 */
export function toProduct(row: ProductRow, opts: { withCost?: boolean; wizardFields?: ReadonlySet<string> } = {}): Product {
  const custom = parseCustomValues(row.customValues);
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
    source: sourceOf(row.source),
    makeCode: row.makeCode ?? "",
    model: row.model ?? "",
    category: row.category ?? "",
    assembly: row.assembly ?? "",
    customValues: opts.wizardFields ? Object.fromEntries(Object.entries(custom).filter(([k]) => opts.wizardFields?.has(k))) : custom,
    confirmed: row.confirmed ?? false,
    ...(opts.withCost ? { costs: parseProductPrices(row.costs) } : {}),
    ...(row.updatedAt ? { updatedAt: row.updatedAt.toISOString() } : {}),
  };
}

export function productPriceForCurrency(product: Product, currency: string): number | null {
  const price = product.prices[currency.trim().toUpperCase()];
  return price != null ? price : null;
}

export function toFieldDefinition(row: { id: number; key: string; label: string; type: string; options: Prisma.JsonValue; required: boolean; showInWizard: boolean; position: number; active: boolean }): ProductFieldDefinition {
  return {
    id: row.id,
    key: row.key,
    label: row.label,
    type: ((PRODUCT_FIELD_TYPES as readonly string[]).includes(row.type) ? row.type : "text") as ProductFieldType,
    options: Array.isArray(row.options) ? row.options.filter((o): o is string => typeof o === "string") : [],
    required: row.required,
    showInWizard: row.showInWizard,
    position: row.position,
    active: row.active,
  };
}

/** Same amounts per currency (order ignored). */
export function sameMoneyMap(a: Record<string, number>, b: Record<string, number>): boolean {
  const ka = Object.keys(a).sort();
  const kb = Object.keys(b).sort();
  return ka.length === kb.length && ka.every((k, i) => k === kb[i] && a[k] === b[k]);
}

/** A field key from its label: lower case letters, digits and underscores, starting with a letter. */
export function fieldKeyOf(label: string): string {
  const key = label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);
  return /^[a-z]/.test(key) ? key : `f_${key}`.slice(0, 40);
}

/**
 * Minimal RFC 4180 CSV reader (quoted cells, doubled quotes, CRLF or LF, a leading BOM). Returns
 * rows of cells; blank lines are skipped.
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += c;
      continue;
    }
    if (c === '"' && cell === "") quoted = true;
    else if (c === ",") {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      if (row.some((x) => x.trim() !== "")) rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim() !== "")) rows.push(row);
  return rows;
}

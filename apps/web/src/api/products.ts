import type { Product, ProductCostHistoryEntry, ProductCustomValue, ProductFieldDefinition, ProductFieldType, ProductSource } from "@testron/shared";
import { apiRequest } from "./http";

/** SPEC-0012-ADD-002: the product catalogue (apps/api/src/routes/products.ts). Every call names the active entity. */

const q = (entityId: number) => `entityId=${entityId}`;

export type ProductStatusFilter = "active" | "inactive" | "unconfirmed" | "all";
export type ProductListFilters = { search?: string; source?: ProductSource | ""; make?: string; category?: string; status?: ProductStatusFilter; page?: number };
export type ProductList = { products: Product[]; total: number; page: number; pageSize: number };

export function fetchManagedProducts(entityId: number, f: ProductListFilters, signal?: AbortSignal) {
  const p = new URLSearchParams({ entityId: String(entityId) });
  for (const [k, v] of Object.entries(f)) if (v !== undefined && v !== "") p.set(k, String(v));
  return apiRequest<ProductList>(`/api/products/manage?${p.toString()}`, { signal });
}

export type ProductInput = {
  code: string;
  description: string;
  material?: string;
  hsnCode?: string;
  unit?: string;
  prices: Record<string, number>;
  costs?: Record<string, number>;
  active?: boolean;
  source?: ProductSource;
  makeCode?: string;
  model?: string;
  category?: string;
  assembly?: string;
  customValues?: Record<string, ProductCustomValue | null>;
  confirmed?: boolean;
};

export const createProduct = (entityId: number, body: ProductInput) =>
  apiRequest<{ product: Product }>(`/api/products?${q(entityId)}`, { method: "POST", body });

export const updateProduct = (entityId: number, id: number, body: Partial<ProductInput>) =>
  apiRequest<{ product: Product }>(`/api/products/${id}?${q(entityId)}`, { method: "PATCH", body });

export const deactivateProduct = (entityId: number, id: number) =>
  apiRequest<{ ok: true }>(`/api/products/${id}?${q(entityId)}`, { method: "DELETE" });

export const fetchProductHistory = (entityId: number, id: number, signal?: AbortSignal) =>
  apiRequest<{ history: ProductCostHistoryEntry[] }>(`/api/products/${id}/history?${q(entityId)}`, { signal });

export const productsExportUrl = (entityId: number) => `/api/products/export?${q(entityId)}`;

export type ProductImportRow = { row: number; code: string; action: "create" | "update" | "unchanged"; errors: string[] };
export type ProductImportResult = { rows: ProductImportRow[]; failed: number; applied: boolean };

export const importProducts = (entityId: number, csv: string, apply: boolean) =>
  apiRequest<ProductImportResult>(`/api/products/import?${q(entityId)}`, { method: "POST", body: { csv, apply } });

export const copyProduct = (entityId: number, id: number, targetEntityId: number) =>
  apiRequest<{ product: Product }>(`/api/products/${id}/copy?${q(entityId)}`, { method: "POST", body: { targetEntityId } });

/** The products a quotation draft links to, by id (costs only for Admin and Super Admin). */
export const fetchProductsByIds = (entityId: number, ids: number[], signal?: AbortSignal) =>
  apiRequest<{ products: Product[] }>(`/api/products?${q(entityId)}&ids=${ids.join(",")}`, { signal });

export const fetchProductFields = (entityId: number, signal?: AbortSignal) =>
  apiRequest<{ fields: ProductFieldDefinition[] }>(`/api/products/fields?${q(entityId)}`, { signal });

export type ProductFieldInput = { label: string; type: ProductFieldType; options?: string[]; required?: boolean; showInWizard?: boolean };

export const createProductField = (entityId: number, body: ProductFieldInput) =>
  apiRequest<{ field: ProductFieldDefinition }>(`/api/products/fields?${q(entityId)}`, { method: "POST", body });

export const updateProductField = (entityId: number, id: number, body: Partial<Omit<ProductFieldInput, "type">> & { active?: boolean }) =>
  apiRequest<{ field: ProductFieldDefinition }>(`/api/products/fields/${id}?${q(entityId)}`, { method: "PATCH", body });

export const orderProductFields = (entityId: number, ids: number[]) =>
  apiRequest<{ fields: ProductFieldDefinition[] }>(`/api/products/fields/order?${q(entityId)}`, { method: "POST", body: { ids } });

/** Starting currency of an entity's product rows (the other currencies are added per product). */
export const entityCurrency = (code: string | undefined) => (code === "india" ? "INR" : code === "uae" ? "AED" : "");

/** Margin as a share of the selling rate, one decimal place, or null. */
export function marginPercent(price: number | undefined, cost: number | undefined): number | null {
  if (price === undefined || cost === undefined || price <= 0) return null;
  return Math.round(((price - cost) / price) * 1000) / 10;
}

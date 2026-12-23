import type { MasterContent, QuoteMasterKind } from "@testron/shared/quotation";
import { apiRequest } from "./http";

/** SPEC-0019-ADD-004: quotation masters per entity (apps/api/src/routes/quoteMasters.ts). */

export type QuoteMasterVersionView = {
  id: number;
  version: number;
  status: "unconfirmed" | "confirmed";
  note: string;
  changedBy: { id: number; name: string };
  createdAt: string;
  content?: MasterContent;
};

export type QuoteMasterKindView = { kind: QuoteMasterKind; current: QuoteMasterVersionView | null; missing: string[]; versionCount: number };

export type QuoteMastersResponse = { canEdit: boolean; entity: { id: number; code: string; name: string }; kinds: QuoteMasterKindView[] };

export const fetchQuoteMasters = (entityId: number, signal?: AbortSignal) => apiRequest<QuoteMastersResponse>(`/api/quote-masters/${entityId}`, { signal });

export const fetchQuoteMasterVersions = (entityId: number, kind: QuoteMasterKind, signal?: AbortSignal) =>
  apiRequest<{ versions: QuoteMasterVersionView[] }>(`/api/quote-masters/${entityId}/${kind}/versions`, { signal });

export const saveQuoteMaster = (entityId: number, kind: QuoteMasterKind, body: { content: MasterContent; note?: string; expectedVersion: number }) =>
  apiRequest<{ version: number; status: string | null }>(`/api/quote-masters/${entityId}/${kind}`, { method: "PUT", body });

export const confirmQuoteMaster = (entityId: number, kind: QuoteMasterKind, expectedVersion: number) =>
  apiRequest<{ version: number; status: string | null }>(`/api/quote-masters/${entityId}/${kind}/confirm`, { method: "POST", body: { expectedVersion } });

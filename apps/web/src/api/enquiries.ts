import { apiRequest } from "./http";

/** Mirrors apps/api/src/routes/publicEnquiriesInbox.ts (SPEC-0014-ADD-001). */
export type EnquiryRow = {
  id: number; sourceName: string; sourceCompanyName: string; sourceEmail: string; sourcePhone: string; sourceCountry: string;
  status: "new" | "qualified" | "rejected"; submittedAt: string; handledAt: string | null; handledByName: string | null;
  closeReason: string | null; qualifiedLeadId: number | null; companyId: number | null;
};
export type EnquirySuggestion = { id: number; reference: string; legalName: string; country: string; archived: boolean; tier: "strong" | "possible"; reasons: string[] };
export type RejectReason = "spam" | "duplicate" | "not_relevant" | "other";
export const REJECT_REASON_LABELS: Record<RejectReason, string> = { spam: "Spam", duplicate: "Duplicate", not_relevant: "Not relevant", other: "Other" };

const q = (entityId: number, extra: Record<string, string | number | undefined> = {}) => {
  const p = new URLSearchParams({ entityId: String(entityId) });
  for (const [k, v] of Object.entries(extra)) if (v !== undefined && v !== "") p.set(k, String(v));
  return p.toString();
};

export const fetchEnquiries = (entityId: number, f: { status?: string; q?: string; page?: number }, signal?: AbortSignal) =>
  apiRequest<{ items: EnquiryRow[]; total: number; page: number; pageSize: number }>(`/api/enquiries?${q(entityId, f)}`, { signal });
export const fetchEnquiryCount = (entityId: number, signal?: AbortSignal) =>
  apiRequest<{ new: number }>(`/api/enquiries/count?${q(entityId)}`, { signal });
export const fetchEnquiry = (entityId: number, id: number, signal?: AbortSignal) =>
  apiRequest<{ enquiry: EnquiryRow & { rawPayload: Record<string, unknown> }; suggestions: EnquirySuggestion[] }>(`/api/enquiries/${id}?${q(entityId)}`, { signal });
export const rejectEnquiry = (entityId: number, id: number, body: { reason: RejectReason; note?: string }) =>
  apiRequest<{ ok: true }>(`/api/enquiries/${id}/reject?${q(entityId)}`, { method: "POST", body });

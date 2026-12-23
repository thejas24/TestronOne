import { ENQUIRY_OVERDUE_DAYS } from "@testron/shared";
import { apiRequest } from "./http";

/** Mirrors apps/api/src/routes/publicEnquiriesInbox.ts (SPEC-0014-ADD-001). */
export type EnquiryRow = {
  id: number; sourceName: string; sourceCompanyName: string; sourceEmail: string; sourcePhone: string; sourceCountry: string;
  status: "new" | "contacted" | "qualified" | "rejected";
  assignedTo: number | null; assignedToName: string | null; contactedAt: string | null; contactedByName: string | null; contactNote: string | null; submittedAt: string; handledAt: string | null; handledByName: string | null;
  closeReason: string | null; qualifiedLeadId: number | null; companyId: number | null;
};
export type EnquirySuggestion = { id: number; reference: string; legalName: string; country: string; archived: boolean; tier: "strong" | "possible"; reasons: string[] };
export type RejectReason = "spam" | "duplicate" | "not_relevant" | "other";
export const ENQUIRY_STATUS_LABELS: Record<EnquiryRow["status"], string> = { new: "New", contacted: "Contacted", qualified: "Qualified", rejected: "Rejected" };
export const ENQUIRY_STATUS_TONE = { new: "info", contacted: "warning", qualified: "success", rejected: "neutral" } as const satisfies Record<EnquiryRow["status"], string>;
export const REJECT_REASON_LABELS: Record<RejectReason, string> = { spam: "Spam", duplicate: "Duplicate", not_relevant: "Not relevant", other: "Other" };

const q = (entityId: number, extra: Record<string, string | number | undefined> = {}) => {
  const p = new URLSearchParams({ entityId: String(entityId) });
  for (const [k, v] of Object.entries(extra)) if (v !== undefined && v !== "") p.set(k, String(v));
  return p.toString();
};

export const fetchEnquiries = (entityId: number, f: { status?: string; q?: string; page?: number; mine?: string }, signal?: AbortSignal) =>
  apiRequest<{ items: EnquiryRow[]; total: number; page: number; pageSize: number }>(`/api/enquiries?${q(entityId, f)}`, { signal });
export const fetchEnquiryCount = (entityId: number, signal?: AbortSignal) =>
  apiRequest<{ new: number }>(`/api/enquiries/count?${q(entityId)}`, { signal });
export const fetchEnquiry = (entityId: number, id: number, signal?: AbortSignal) =>
  apiRequest<{ enquiry: EnquiryRow & { rawPayload: Record<string, unknown> }; suggestions: EnquirySuggestion[] }>(`/api/enquiries/${id}?${q(entityId)}`, { signal });
export const rejectEnquiry = (entityId: number, id: number, body: { reason: RejectReason; note?: string }) =>
  apiRequest<{ ok: true }>(`/api/enquiries/${id}/reject?${q(entityId)}`, { method: "POST", body });
export const markEnquiryContacted = (entityId: number, id: number, body: { note?: string }) =>
  apiRequest<{ ok: true }>(`/api/enquiries/${id}/contacted?${q(entityId)}`, { method: "POST", body });
export const assignEnquiry = (entityId: number, id: number, userId: number | null) =>
  apiRequest<{ ok: true }>(`/api/enquiries/${id}/assign?${q(entityId)}`, { method: "POST", body: { userId } });
/** One rule with the dashboard (SPEC-0011-ADD-001 R3). */
export const OVERDUE_DAYS = ENQUIRY_OVERDUE_DAYS;
export const isOverdue = (e: { status: string; submittedAt: string }) => e.status === "new" && Date.now() - new Date(e.submittedAt).getTime() > OVERDUE_DAYS * 86_400_000;
export const ageLabel = (iso: string) => {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  return days <= 0 ? "today" : days === 1 ? "1 day ago" : `${days} days ago`;
};

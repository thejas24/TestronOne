import type { Lead, LeadWorkspace } from "@testron/shared";
import { ApiError } from "./errors";
import { apiRequest, readCsrfCookie } from "./http";

/** Mirrors apps/api/src/routes/leads.ts: POST /, GET /owners, GET /duplicates (SPEC-0004-ADD-001 A11, A16). */
export type OwnerOption = { id: number; name: string };
export type OpenLead = { id: number; leadNumber: string; status: string; ownerName: string };

const q = (entityId: number, extra: Record<string, string | number | undefined> = {}) => {
  const p = new URLSearchParams({ entityId: String(entityId) });
  for (const [k, v] of Object.entries(extra)) if (v !== undefined && v !== "") p.set(k, String(v));
  return p.toString();
};

export const fetchLeadOwners = (entityId: number, signal?: AbortSignal) =>
  apiRequest<{ owners: OwnerOption[] }>(`/api/leads/owners?${q(entityId)}`, { signal });
export const fetchOpenLeadsUnderCompany = (entityId: number, companyId: number, signal?: AbortSignal) =>
  apiRequest<{ openLeadsUnderCompany: OpenLead[]; openLeadsUnderCompanyTotal: number }>(
    `/api/leads/duplicates?${q(entityId, { companyId })}`, { signal });
export const createLead = (entityId: number, body: Record<string, unknown>) =>
  apiRequest<{ lead: { id: number; leadNumber: string } }>(`/api/leads?${q(entityId)}`, { method: "POST", body });

/** SPEC-0004-ADD-001 A12-A15: list with company filter, detail with company, contact edit, company move. */
export type LeadListFilters = { search?: string; status?: string; ownerId?: string; requirementType?: string; source?: string; companyId?: number; page?: number; followUp?: string; form?: string; timezone?: string; sort?: string };
/** SPEC-0004-ADD-013: sortable list columns; "-" in the sort parameter means descending. */
export const LEAD_SORT_KEYS = ["lead", "company", "status", "followUp", "owner", "updated"] as const;
export const fetchLeads = (entityId: number, f: LeadListFilters, signal?: AbortSignal) =>
  apiRequest<{ leads: Lead[]; total: number; page: number; perPage: number }>(`/api/leads?${q(entityId, f)}`, { signal });
export const fetchLead = (entityId: number, id: number, signal?: AbortSignal) =>
  apiRequest<{ lead: LeadWorkspace }>(`/api/leads/${id}?${q(entityId)}`, { signal });
export const patchLead = (entityId: number, id: number, body: Record<string, unknown>) =>
  apiRequest<{ lead: Lead }>(`/api/leads/${id}?${q(entityId)}`, { method: "PATCH", body });
export const moveLeadCompany = (entityId: number, id: number, body: { companyId: number; reason: string }) =>
  apiRequest<{ lead: Lead }>(`/api/leads/${id}/company?${q(entityId)}`, { method: "POST", body });

export const changeLeadStatus = (entityId: number, id: number, body: Record<string, unknown>) =>
  apiRequest<{ lead: LeadWorkspace }>(`/api/leads/${id}/status?${q(entityId)}`, { method: "PATCH", body });
/** SPEC-0004-ADD-006: correct the deal value of a won or lost lead. */
/** SPEC-0004-ADD-015: Super Admin only; the lead goes back to the stage it had before it closed. */
export const reopenLead = (entityId: number, id: number, reason: string) =>
  apiRequest<{ lead: LeadWorkspace }>(`/api/leads/${id}/reopen?${q(entityId)}`, { method: "POST", body: { reason } });

export const setLeadDealValue = (entityId: number, id: number, body: { dealValue: string; dealCurrency: string }) =>
  apiRequest<{ lead: LeadWorkspace }>(`/api/leads/${id}/deal-value?${q(entityId)}`, { method: "PATCH", body });
export const addLeadActivity = (entityId: number, id: number, body: { type: string; summary: string }) =>
  apiRequest<{ lead: LeadWorkspace }>(`/api/leads/${id}/activities?${q(entityId)}`, { method: "POST", body });

export const setLeadFollowUp = (entityId: number, id: number, body: { nextFollowUpAt?: string; followUpTimezone?: string; clearNextFollowUp?: boolean }) =>
  apiRequest<{ lead: LeadWorkspace }>(`/api/leads/${id}/follow-up?${q(entityId)}`, { method: "PATCH", body });
/** XMLHttpRequest rather than fetch because fetch cannot report upload progress. Same CSRF header and credentials as apiRequest. */
export const uploadLeadDocument = (entityId: number, id: number, file: File, meta: { name?: string; details?: string }, onProgress?: (percent: number) => void) =>
  new Promise<{ lead: LeadWorkspace }>((resolve, reject) => {
    const formData = new FormData();
    if (meta.name?.trim()) formData.append("displayName", meta.name.trim());
    if (meta.details?.trim()) formData.append("details", meta.details.trim());
    formData.append("quoteDocument", file);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/leads/${id}/documents?${q(entityId)}`);
    xhr.withCredentials = true;
    const csrf = readCsrfCookie();
    if (csrf) xhr.setRequestHeader("X-CSRF-Token", csrf);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress?.(Math.min(100, Math.round((e.loaded / e.total) * 100))); };
    xhr.onerror = () => reject(new ApiError("The upload failed. Check your connection and try again.", 0));
    xhr.onload = () => {
      let payload: { error?: string; field?: string; lead?: LeadWorkspace } | undefined;
      try { payload = JSON.parse(xhr.responseText); } catch { payload = undefined; }
      if (xhr.status >= 200 && xhr.status < 300 && payload?.lead) resolve({ lead: payload.lead });
      else reject(new ApiError(payload?.error || xhr.statusText || "Upload failed", xhr.status, payload?.field));
    };
    xhr.send(formData);
  });
export const deleteLeadDocument = (entityId: number, id: number, documentId: number) =>
  apiRequest<{ lead: LeadWorkspace }>(`/api/leads/${id}/documents/${documentId}?${q(entityId)}`, { method: "DELETE" });
export const leadDocumentUrl = (entityId: number, id: number, documentId: number) =>
  `/api/leads/${id}/documents/${documentId}/download?${q(entityId)}`;

export const editLeadDocument = (entityId: number, id: number, documentId: number, body: { originalName?: string; description?: string }) =>
  apiRequest<{ lead: LeadWorkspace }>(`/api/leads/${id}/documents/${documentId}?${q(entityId)}`, { method: "PATCH", body });

import type { CompanyBusiness, RequirementType } from "@testron/shared";
import { apiRequest } from "./http";

/** Mirrors apps/api/src/routes/companies.ts and masterLists.ts (SPEC-0017-ADD-001). */
export type CompanyListItem = {
  id: number; reference: string; legalName: string; tradingName: string; country: string; industry: string;
  classification: string; ownerId: number; ownerName: string; archivedAt: string | null; version: number;
};
/** SPEC-0017-ADD-002: list rows also carry lead counts (only leads the user may see), the main contact and the latest lead activity. */
export type CompanyRow = CompanyListItem & {
  openLeadCount: number; leadCount: number; mainContact: { name: string; email: string; phone: string } | null; lastActivityAt: string | null;
};
export type CompanySort = "name" | "-name" | "country" | "-country" | "leads" | "-leads" | "activity" | "-activity";
export type CompanyAddress = { line1: string; line2: string; city: string; state: string; country: string; postalCode: string };
export type CompanyContact = { id: number; name: string; role: string; department: string; email: string; phone: string; isPrimary: boolean; active: boolean };
/** SPEC-0017-ADD-004: a tax or registration number; expiresAt is a YYYY-MM-DD date. */
export type Registration = { id: number; type: string; number: string; country: string; expiresAt: string | null };
export type CompanyAudit = { id: number; editedBy: number; editKind: string; changes: unknown; createdAt: string };
export type CompanyDetail = CompanyListItem & {
  website: string; phone: string; email: string; archiveReason: string | null; createdAt: string; updatedAt: string;
  address: (CompanyAddress & { id: number }) | null; contacts: CompanyContact[]; registrations: Registration[]; leadCount: number; audit: CompanyAudit[];
  permissions: { canEdit: boolean; canChangeOwner: boolean; canArchive: boolean; canMerge: boolean };
  /** SPEC-0004-ADD-010: why a new lead for this company would be refused (country of another office, or no country); null when it is fine. */
  leadCountryWarning?: string | null;
};
export type DuplicateMatch = { id: number; reference: string; legalName: string; country: string; archived: boolean; tier: "strong" | "possible"; reasons: string[] };
export type CompanyLead = { id: number; leadNumber: string; status: string; ownerId: number; ownerName: string; createdAt: string; requirementTypes: RequirementType[] };
export type MasterValue = { code: string; label: string; sortOrder: number; active: boolean };

const q = (entityId: number, extra: Record<string, string | number | boolean | undefined> = {}) => {
  const p = new URLSearchParams({ entityId: String(entityId) });
  for (const [k, v] of Object.entries(extra)) if (v !== undefined && v !== "") p.set(k, String(v));
  return p.toString();
};

export const fetchCompanies = (entityId: number, f: { q?: string; country?: string; industry?: string; classification?: string; ownerId?: number; archived?: boolean; sort?: CompanySort; page?: number }, signal?: AbortSignal) =>
  apiRequest<{ items: CompanyRow[]; total: number; page: number; pageSize: number; countries: string[] }>(`/api/companies?${q(entityId, f)}`, { signal });
export const fetchDuplicates = (entityId: number, f: { legalName?: string; country?: string; website?: string; excludeId?: number; numbers?: string }, signal?: AbortSignal) =>
  apiRequest<{ matches: DuplicateMatch[] }>(`/api/companies/duplicates?${q(entityId, f)}`, { signal });
export const fetchCompany = (entityId: number, id: number, signal?: AbortSignal) =>
  apiRequest<{ company: CompanyDetail }>(`/api/companies/${id}?${q(entityId)}`, { signal });
export const fetchCompanyLeads = (entityId: number, id: number, signal?: AbortSignal) =>
  apiRequest<{ leads: CompanyLead[] }>(`/api/companies/${id}/leads?${q(entityId)}`, { signal });
/** SPEC-0017-ADD-005: "Business With Us" (only the leads the user may see; totals per currency). */
export const fetchCompanyBusiness = (entityId: number, id: number, signal?: AbortSignal) =>
  apiRequest<CompanyBusiness>(`/api/companies/${id}/business?${q(entityId)}`, { signal });
export const createCompany = (entityId: number, body: Record<string, unknown>) =>
  apiRequest<{ company: CompanyDetail }>(`/api/companies?${q(entityId)}`, { method: "POST", body });
export const patchCompany = (entityId: number, id: number, body: Record<string, unknown>) =>
  apiRequest<{ company: CompanyDetail }>(`/api/companies/${id}?${q(entityId)}`, { method: "PATCH", body });
export const putAddress = (entityId: number, id: number, body: Record<string, unknown>) =>
  apiRequest<{ company: CompanyDetail }>(`/api/companies/${id}/address?${q(entityId)}`, { method: "PUT", body });
export const addContact = (entityId: number, id: number, body: Record<string, unknown>) =>
  apiRequest<{ company: CompanyDetail }>(`/api/companies/${id}/contacts?${q(entityId)}`, { method: "POST", body });
export const patchContact = (entityId: number, id: number, contactId: number, body: Record<string, unknown>) =>
  apiRequest<{ company: CompanyDetail }>(`/api/companies/${id}/contacts/${contactId}?${q(entityId)}`, { method: "PATCH", body });
export const addRegistration = (entityId: number, id: number, body: Record<string, unknown>) =>
  apiRequest<{ company: CompanyDetail }>(`/api/companies/${id}/registrations?${q(entityId)}`, { method: "POST", body });
export const patchRegistration = (entityId: number, id: number, regId: number, body: Record<string, unknown>) =>
  apiRequest<{ company: CompanyDetail }>(`/api/companies/${id}/registrations/${regId}?${q(entityId)}`, { method: "PATCH", body });
export const removeRegistration = (entityId: number, id: number, regId: number, body: { expectedVersion: number }) =>
  apiRequest<{ company: CompanyDetail }>(`/api/companies/${id}/registrations/${regId}?${q(entityId)}`, { method: "DELETE", body });
export const companyAction = (entityId: number, id: number, action: "archive" | "restore" | "merge", body: Record<string, unknown>) =>
  apiRequest<{ company: CompanyDetail }>(`/api/companies/${id}/${action}?${q(entityId)}`, { method: "POST", body });
export const fetchMasterList = (category: "industry" | "companyClassification", signal?: AbortSignal) =>
  apiRequest<{ values: MasterValue[] }>(`/api/master-lists/${category}`, { signal });

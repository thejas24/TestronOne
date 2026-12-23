import type { CountryMismatch, CountryRow, EntitySettings, MasterListCategory, MasterListValue, NumberingRow } from "@testron/shared";
import { apiRequest } from "./http";

/** SPEC-0019-ADD-001: the Masters page (apps/api/src/routes/masters.ts and masterLists.ts). */

export type MastersEntityProfile = {
  id: number;
  code: string;
  name: string;
  active: boolean;
  legalName: string;
  address: string;
  tradeLicense: string;
  trn: string;
  trnLabel: string;
  website: string;
  email: string;
  phone: string;
  standardTermsText: string;
  bankDetailsText: string;
};

export type MastersEntity = { profile: MastersEntityProfile; countries: string[]; settings: EntitySettings; numbering: NumberingRow[] };

export const fetchMastersEntities = (signal?: AbortSignal) =>
  apiRequest<{ canEdit: boolean; entities: MastersEntity[] }>("/api/masters/entities", { signal });

export type ProfilePatch = Partial<Omit<MastersEntityProfile, "id" | "code" | "active">>;
export const saveEntityProfile = (id: number, body: ProfilePatch) =>
  apiRequest<unknown>(`/api/entities/${id}`, { method: "PATCH", body });

export type SettingsBody = Omit<EntitySettings, "entityId" | "version" | "lastChangedAt" | "lastChangedBy"> & { expectedVersion: number };
export const saveEntitySettings = (id: number, body: SettingsBody) =>
  apiRequest<{ version: number }>(`/api/masters/entities/${id}/configuration`, { method: "PUT", body });

export const saveNumbering = (id: number, documentType: string, body: { prefix: string; suffix: string; padding: number; expectedVersion: number }) =>
  apiRequest<{ version: number }>(`/api/masters/entities/${id}/numbering/${documentType}`, { method: "PUT", body });

export const fetchCountries = (signal?: AbortSignal) => apiRequest<{ countries: CountryRow[] }>("/api/masters/countries", { signal });
export const fetchCountryMismatches = (signal?: AbortSignal) =>
  apiRequest<{ mismatches: CountryMismatch[]; total: number }>("/api/masters/countries/mismatches", { signal });

/** `all` also returns retired values, so a stored code keeps its label. */
export const fetchListValues = (category: MasterListCategory, all = false, signal?: AbortSignal) =>
  apiRequest<{ values: MasterListValue[] }>(`/api/master-lists/${category}${all ? "?all=true" : ""}`, { signal });
export const createListValue = (category: MasterListCategory, body: { code: string; label: string; sortOrder?: number; country?: string }) =>
  apiRequest<{ value: MasterListValue }>(`/api/master-lists/${category}`, { method: "POST", body });
export const patchListValue = (category: MasterListCategory, code: string, body: { label?: string; sortOrder?: number; active?: boolean; country?: string }) =>
  apiRequest<{ value: MasterListValue }>(`/api/master-lists/${category}/${encodeURIComponent(code)}`, { method: "PATCH", body });

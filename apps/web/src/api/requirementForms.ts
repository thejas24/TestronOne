import type { LeadWorkspace, RequirementAnswers, RequirementPdfPreview, RequirementRequestStatus, RequirementType, TypeAnswers } from "@testron/shared";
import { ApiError } from "./errors";
import { apiRequest } from "./http";

/** Staff side of SPEC-0004-ADD-002 (apps/api/src/routes/leadWorkspace.ts). */
const q = (entityId: number) => `entityId=${entityId}`;
const base = (entityId: number, id: number, path: string) => `/api/leads/${id}${path}?${q(entityId)}`;

export const setRequirementTypes = (entityId: number, id: number, types: RequirementType[]) =>
  apiRequest<{ lead: LeadWorkspace }>(base(entityId, id, "/requirement-types"), { method: "PATCH", body: { types } });
export const createRequirementRequest = (entityId: number, id: number) =>
  apiRequest<{ lead: LeadWorkspace; token: string }>(base(entityId, id, "/requirement-request"), { method: "POST" });
export const reopenRequirementRequest = (entityId: number, id: number) =>
  apiRequest<{ lead: LeadWorkspace }>(base(entityId, id, "/requirement-request/reopen"), { method: "POST" });
export const revokeRequirementRequest = (entityId: number, id: number) =>
  apiRequest<{ lead: LeadWorkspace }>(base(entityId, id, "/requirement-request/revoke"), { method: "POST" });
export const saveStaffAnswers = (entityId: number, id: number, answers: RequirementAnswers, markSubmitted = false) =>
  apiRequest<{ lead: LeadWorkspace }>(base(entityId, id, "/requirement-request/answers"), { method: "PUT", body: { answers, markSubmitted } });

/** SPEC-0004-ADD-003: the fillable PDF route. The download is a plain link (session cookie, GET). */
export const requirementPdfUrl = (entityId: number, id: number) => base(entityId, id, "/requirement-pdf");
const pdfForm = (file: File, extra: Record<string, string> = {}) => {
  const form = new FormData();
  for (const [k, v] of Object.entries(extra)) form.append(k, v);
  form.append("file", file);
  return form;
};
export const previewRequirementPdf = (entityId: number, id: number, file: File) =>
  apiRequest<{ preview: RequirementPdfPreview }>(base(entityId, id, "/requirement-pdf/preview"), { method: "POST", formData: pdfForm(file) });
export const applyRequirementPdf = (entityId: number, id: number, file: File, replace: boolean, markSubmitted: boolean) =>
  apiRequest<{ lead: LeadWorkspace; applied: { filled: number; replaced: number }; fileStored?: boolean }>(base(entityId, id, "/requirement-pdf/apply"), {
    method: "POST",
    formData: pdfForm(file, { replace: String(replace), markSubmitted: String(markSubmitted) }),
  });

export const REQUIREMENT_STATUS_LABELS: Record<RequirementRequestStatus, string> = {
  not_sent: "Not sent",
  sent: "Sent",
  in_progress: "In progress",
  submitted: "Submitted",
  revoked: "Revoked",
  expired: "Expired",
};

/** Customer side. No session, cookies or CSRF: the token in the link is the only credential. */
export type PublicForm = {
  status: RequirementRequestStatus;
  readOnly: boolean;
  types: RequirementType[];
  answers: Partial<Record<RequirementType, TypeAnswers>>;
  /** SPEC-0004-ADD-004: types whose answers are pre-filled, not stored yet. */
  prefilled?: RequirementType[];
  expiresAt: string;
  submittedAt: string | null;
};

async function publicCall<T>(path: string, init?: { method: "PUT" | "POST"; body: unknown }): Promise<T> {
  const res = await fetch(`/api/public/forms/${path}`, {
    method: init?.method ?? "GET",
    credentials: "omit",
    referrerPolicy: "no-referrer",
    headers: init ? { "Content-Type": "application/json" } : undefined,
    body: init ? JSON.stringify(init.body) : undefined,
  });
  const payload = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new ApiError(payload.error ?? "Something went wrong. Please try again.", res.status);
  return payload as T;
}

export const fetchPublicForm = (token: string) => publicCall<{ form: PublicForm }>(encodeURIComponent(token));
export const savePublicForm = (token: string, answers: RequirementAnswers) =>
  publicCall<{ ok: true; savedAt: string }>(encodeURIComponent(token), { method: "PUT", body: { answers } });
export const submitPublicForm = (token: string, answers: RequirementAnswers) =>
  publicCall<{ ok: true }>(`${encodeURIComponent(token)}/submit`, { method: "POST", body: { answers } });

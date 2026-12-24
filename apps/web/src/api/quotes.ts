import type { Product, RequirementAnswers, RequirementType } from "@testron/shared";
import type { QuoteDocContext, QuotePartType, QuoteState } from "@testron/shared/quotation";
import { apiRequest } from "./http";

/** SPEC-0005-ADD-002: quotations (apps/api/src/routes/quotes.ts). Every call names the active entity. */

export type QuoteRevisionStatus = "draft" | "awaiting_approval" | "issued" | "superseded" | "discarded" | "cancelled";

export type QuoteRevisionSummary = {
  id: number;
  revision: number;
  status: QuoteRevisionStatus;
  parts: QuotePartType[];
  currency: string;
  totalMinor: number | null;
  beforeTaxMinor: number | null;
  validUntil: string | null;
  sentAt: string | null;
  sentChannel: string | null;
  requoteCategory: string | null;
  requoteReason: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: { id: number; name: string } | null;
  submittedAt: string | null;
  approvedAt: string | null;
  returnedAt: string | null;
  returnComment: string | null;
  discardedAt: string | null;
};

export type QuoteSummary = {
  id: number;
  entityId: number;
  leadId: number;
  companyId: number;
  number: string | null;
  status: "open" | "cancelled" | string;
  enquiryRef: string;
  outcome: string | null;
  outcomeAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  createdAt: string;
  updatedAt: string;
};

export type QuoteListItem = QuoteSummary & {
  lead: { id: number; leadNumber: string; companyName: string; status: string; owner: { id: number; name: string } };
  current: QuoteRevisionSummary | null;
};

export type ReadyLead = {
  id: number;
  leadNumber: string;
  companyName: string;
  customerName: string;
  owner: { id: number; name: string };
  requirementTypes: RequirementType[];
  frozenAt: string | null;
  requirementVersion: number | null;
};

export type OpenRevision = { id: number; revision: number; status: QuoteRevisionStatus; state: QuoteState; wizardStep: number; lockVersion: number; updatedAt: string };

export type QuoteDetail = QuoteSummary & {
  lead: { id: number; leadNumber: string; companyName: string; customerName: string; status: string };
  revisions: QuoteRevisionSummary[];
  open: OpenRevision | null;
  requirement: { version: number; requirementTypes: RequirementType[]; answers: RequirementAnswers; formRevisions: unknown; frozenAt: string } | null;
  events: Array<{ id: number; type: string; revisionId: number | null; comment: string | null; data: unknown; actor: { id: number; name: string } | null; createdAt: string }>;
};

export type QuoteStatsSummary = {
  readyToQuote: number;
  drafts: number;
  awaitingApproval: number;
  awaitingMyApproval: number;
  issuedOpen: number;
  expiringThisWeek: number;
  openValue: Array<{ currency: string; beforeTaxMinor: number }>;
};

const q = (entityId: number) => `entityId=${entityId}`;

export const fetchReadyLeads = (entityId: number, signal?: AbortSignal) => apiRequest<{ leads: ReadyLead[] }>(`/api/quotes/ready?${q(entityId)}`, { signal });

export const fetchQuotes = (entityId: number, opts: { leadId?: number; includeCancelled?: boolean } = {}, signal?: AbortSignal) =>
  apiRequest<{ quotes: QuoteListItem[] }>(
    `/api/quotes?${q(entityId)}${opts.leadId ? `&leadId=${opts.leadId}` : ""}${opts.includeCancelled ? "&includeCancelled=true" : ""}`,
    { signal },
  );

export const fetchQuote = (entityId: number, id: number, signal?: AbortSignal) => apiRequest<{ quote: QuoteDetail }>(`/api/quotes/${id}?${q(entityId)}`, { signal });

export const fetchQuoteDocument = (entityId: number, id: number, signal?: AbortSignal) =>
  apiRequest<{ revision: { id: number; revision: number; status: QuoteRevisionStatus }; context: QuoteDocContext }>(`/api/quotes/${id}/document?${q(entityId)}`, { signal });

export const fetchQuoteStats = (entityId: number, signal?: AbortSignal) => apiRequest<{ summary: QuoteStatsSummary }>(`/api/quotes/stats/summary?${q(entityId)}`, { signal });

export const startQuote = (entityId: number, body: { leadId: number; parts?: QuotePartType[] }) =>
  apiRequest<{ quote: QuoteSummary; revision: QuoteRevisionSummary & { state: QuoteState; wizardStep: number; lockVersion: number } }>(`/api/quotes?${q(entityId)}`, { method: "POST", body });

export const saveQuoteDraft = (entityId: number, id: number, body: { lockVersion: number; state: QuoteState; wizardStep?: number }) =>
  apiRequest<{ revision: { id: number; lockVersion: number; wizardStep: number; updatedAt: string } }>(`/api/quotes/${id}/draft?${q(entityId)}`, { method: "PUT", body });

export const startQuoteOver = (entityId: number, id: number, lockVersion: number) =>
  apiRequest<{ revision: { id: number; state: QuoteState; wizardStep: number; lockVersion: number; updatedAt: string } }>(`/api/quotes/${id}/start-over?${q(entityId)}`, { method: "POST", body: { lockVersion } });

export const discardQuoteDraft = (entityId: number, id: number, reason?: string) =>
  apiRequest<{ cancelled: boolean }>(`/api/quotes/${id}/discard?${q(entityId)}`, { method: "POST", body: reason ? { reason } : {} });

/** Draft preview PDF (never stored); opened in a new tab. */
export const quotePreviewUrl = (entityId: number, id: number) => `/api/quotes/${id}/preview?${q(entityId)}`;

/** Item catalogue (the Products list) for the BOM step's item list. */
export const searchProducts = (entityId: number, search: string, signal?: AbortSignal) =>
  apiRequest<{ products: Product[] }>(`/api/products?${q(entityId)}&search=${encodeURIComponent(search)}`, { signal });

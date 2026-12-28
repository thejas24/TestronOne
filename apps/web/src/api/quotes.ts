import type { Product, RequirementAnswers, RequirementType } from "@testron/shared";
import type { QuoteCosting, QuoteDiff, QuoteDocContext, QuotePartType, QuoteSnapshot, QuoteState } from "@testron/shared/quotation";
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
  /** SPEC-0005-ADD-004: base currency, the revision's rate ("1 currency = rate base") and the totals in the base currency. */
  baseCurrency: string | null;
  exchangeRate: string | null;
  exchangeRateSource: "master" | "manual" | null;
  totalBaseMinor: number | null;
  beforeTaxBaseMinor: number | null;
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
  submittedById: number | null;
  approvedBy: { id: number; name: string } | null;
  requirementChanged: boolean;
  lockVersion: number;
  /** The issued PDF stored on the lead. */
  document: { id: number; originalName: string; size: number } | null;
};

export type QuoteSummary = {
  id: number;
  entityId: number;
  leadId: number;
  companyId: number;
  number: string | null;
  status: "open" | "won" | "lost" | "cancelled";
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
  /** CHG-000072: the currency the customer asked for in the requirement form, if any. */
  requestedCurrency?: string | null;
};

export type OpenRevision = { id: number; revision: number; status: QuoteRevisionStatus; state: QuoteState; wizardStep: number; lockVersion: number; updatedAt: string; /** CHG-000089: who last saved the draft (its creator for drafts saved before this was recorded). */ updatedBy?: { id: number; name: string }; /** CHG-000086: masters this draft's copy no longer matches. */ mastersChanged?: string[] };

export type QuoteDetail = QuoteSummary & {
  lead: { id: number; leadNumber: string; companyName: string; customerName: string; status: string; industryType?: string };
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
  /** CHG-000072: issued offers past their validity date with no answer (not in openValue). */
  expiredNoAnswer?: number;
  expiringThisWeek: number;
  openValue: Array<{ currency: string; beforeTaxMinor: number }>;
  /** SPEC-0005-ADD-004: the same in the entity's base currency at each quotation's frozen rate. */
  openValueBase: { currency: string; beforeTaxMinor: number; notConverted: number } | null;
};

/** SPEC-0005-ADD-004: the quote currency of the open (or last) revision, as the document endpoint gives it. */
export type QuoteCurrencyInfo = {
  base: string;
  current: string;
  rate: string | null;
  source: "master" | "manual" | null;
  masterRate: string | null;
  masterRateAt: string | null;
  choices: string[];
};

const q = (entityId: number) => `entityId=${entityId}`;

export const fetchReadyLeads = (entityId: number, signal?: AbortSignal) => apiRequest<{ leads: ReadyLead[]; currencies: string[] }>(`/api/quotes/ready?${q(entityId)}`, { signal });

export const fetchQuotes = (entityId: number, opts: { leadId?: number; includeCancelled?: boolean } = {}, signal?: AbortSignal) =>
  apiRequest<{ quotes: QuoteListItem[] }>(
    `/api/quotes?${q(entityId)}${opts.leadId ? `&leadId=${opts.leadId}` : ""}${opts.includeCancelled ? "&includeCancelled=true" : ""}`,
    { signal },
  );

export const fetchQuote = (entityId: number, id: number, signal?: AbortSignal) => apiRequest<{ quote: QuoteDetail }>(`/api/quotes/${id}?${q(entityId)}`, { signal });

export const fetchQuoteDocument = (entityId: number, id: number, signal?: AbortSignal) =>
  apiRequest<{ revision: { id: number; revision: number; status: QuoteRevisionStatus }; context: QuoteDocContext; currency: QuoteCurrencyInfo }>(`/api/quotes/${id}/document?${q(entityId)}`, { signal });

export const fetchQuoteStats = (entityId: number, signal?: AbortSignal) => apiRequest<{ summary: QuoteStatsSummary }>(`/api/quotes/stats/summary?${q(entityId)}`, { signal });

export const startQuote = (entityId: number, body: { leadId: number; parts?: QuotePartType[]; currency?: string }) =>
  apiRequest<{ quote: QuoteSummary; revision: QuoteRevisionSummary & { state: QuoteState; wizardStep: number; lockVersion: number } }>(`/api/quotes?${q(entityId)}`, { method: "POST", body });

export const saveQuoteDraft = (entityId: number, id: number, body: { lockVersion: number; state: QuoteState; wizardStep?: number }) =>
  apiRequest<{ revision: { id: number; lockVersion: number; wizardStep: number; updatedAt: string } }>(`/api/quotes/${id}/draft?${q(entityId)}`, { method: "PUT", body });

export const startQuoteOver = (entityId: number, id: number, lockVersion: number) =>
  apiRequest<{ revision: { id: number; state: QuoteState; wizardStep: number; lockVersion: number; updatedAt: string } }>(`/api/quotes/${id}/start-over?${q(entityId)}`, { method: "POST", body: { lockVersion } });

export const discardQuoteDraft = (entityId: number, id: number, reason?: string) =>
  apiRequest<{ cancelled: boolean }>(`/api/quotes/${id}/discard?${q(entityId)}`, { method: "POST", body: reason ? { reason } : {} });

// Phase 5: approval, sending, the customer's answer.
export type ReviewIssueBody = { code: string; message: string; blocking: boolean; part?: QuotePartType };

export const submitQuote = (entityId: number, id: number, body: { lockVersion: number; confirmNoChanges?: boolean }) =>
  apiRequest<{ revision: QuoteRevisionSummary }>(`/api/quotes/${id}/submit?${q(entityId)}`, { method: "POST", body });

export const returnQuote = (entityId: number, id: number, comment: string) =>
  apiRequest<{ revision: QuoteRevisionSummary }>(`/api/quotes/${id}/return?${q(entityId)}`, { method: "POST", body: { comment } });

export const approveQuote = (entityId: number, id: number, lockVersion: number) =>
  apiRequest<{ revisionId: number; documentId: number; number: string }>(`/api/quotes/${id}/approve?${q(entityId)}`, { method: "POST", body: { lockVersion } });

export const SENT_CHANNELS = [["email", "Email"], ["whatsapp", "WhatsApp"], ["hand", "By hand"], ["courier", "Courier"], ["other", "Other"]] as const;
export type SentChannel = (typeof SENT_CHANNELS)[number][0];

export const markQuoteSent = (entityId: number, id: number, body: { sentOn: string; channel: SentChannel }) =>
  apiRequest<{ revision: QuoteRevisionSummary }>(`/api/quotes/${id}/sent?${q(entityId)}`, { method: "POST", body });

export const REQUOTE_CATEGORIES = [["price", "Price"], ["scope", "Scope"], ["technical", "Technical change"], ["delivery_terms", "Delivery or terms"], ["validity", "Validity"], ["other", "Other"]] as const;
export type RequoteCategory = (typeof REQUOTE_CATEGORIES)[number][0];

export type QuoteOutcomeBody =
  | { outcome: "approved"; dealValue: string; dealCurrency: string; notes?: string; confirmExpired?: boolean }
  | { outcome: "declined"; lostReason: string; notes?: string }
  | { outcome: "requote"; category: RequoteCategory; reason: string; requirementChanged: boolean };

export const recordQuoteOutcome = (entityId: number, id: number, body: QuoteOutcomeBody) =>
  apiRequest<{ outcome: QuoteOutcomeBody["outcome"]; revisionId?: number; revision?: number }>(`/api/quotes/${id}/outcome?${q(entityId)}`, { method: "POST", body });

export const updateQuoteMasters = (entityId: number, id: number, lockVersion: number) =>
  apiRequest<{ revision: { id: number; lockVersion: number } }>(`/api/quotes/${id}/update-masters?${q(entityId)}`, { method: "POST", body: { lockVersion } });

export type QuoteRevisionRecord = QuoteRevisionSummary & {
  submittedBy: { id: number; name: string } | null;
  snapshot: QuoteSnapshot | null;
  changeList: (QuoteDiff & { summary?: string }) | null;
  taxLines: Array<{ label: string; amountMinor: number }> | null;
  customer: unknown;
};

export const fetchQuoteRevision = (entityId: number, id: number, revisionId: number, signal?: AbortSignal) =>
  apiRequest<{ revision: QuoteRevisionRecord }>(`/api/quotes/${id}/revisions/${revisionId}?${q(entityId)}`, { signal });

/** The stored, issued PDF (a lead document); opens in the browser. */
export const issuedPdfUrl = (entityId: number, leadId: number, documentId: number) => `/api/leads/${leadId}/documents/${documentId}?${q(entityId)}`;

/** Draft preview PDF (never stored); opened in a new tab. */
export const quotePreviewUrl = (entityId: number, id: number) => `/api/quotes/${id}/preview?${q(entityId)}`;

/** Item catalogue (the Products list) for the BOM step's item list. */
export const searchProducts = (entityId: number, search: string, signal?: AbortSignal) =>
  apiRequest<{ products: Product[] }>(`/api/products?${q(entityId)}&search=${encodeURIComponent(search)}`, { signal });

/** SPEC-0005-ADD-003: the internal cost and margin (Admin and Super Admin; 403 for Sales). */
export type QuoteCostingResponse = { revisionId: number; frozen: boolean; frozenAt: string | null; costing: QuoteCosting | null };
export const fetchQuoteCosting = (entityId: number, quoteId: number, revisionId?: number, signal?: AbortSignal) =>
  apiRequest<QuoteCostingResponse>(`/api/quotes/${quoteId}/costing?${q(entityId)}${revisionId ? `&revisionId=${revisionId}` : ""}`, { signal });

/** SPEC-0005-ADD-004: changes a draft's currency, or its rate (null = take the rate from Masters). */
export const changeQuoteCurrency = (entityId: number, id: number, body: { lockVersion: number; currency: string; rate?: string | null; convert?: boolean }) =>
  apiRequest<{ revision: { id: number; lockVersion: number; currency: string; baseCurrency: string | null; exchangeRate: string | null; exchangeRateSource: "master" | "manual" | null }; converted: number }>(
    `/api/quotes/${id}/currency?${q(entityId)}`,
    { method: "POST", body },
  );

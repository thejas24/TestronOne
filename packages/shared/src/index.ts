import type { RequirementAnswers, RequirementType } from "./requirementForms.js";
export const APP_NAME = "Testron";

export {
  MONEY_SCALE,
  fromMinor,
  resolveMoney,
  roundMoney,
  toMinor,
  toMinorBigInt,
} from "./money.js";
export {
  INDIA_GST_PERCENT,
  UAE_VAT_PERCENT,
  defaultTaxPercent,
  editorTaxPercentDisplay,
  indiaCgstSgstSplit,
  inferTaxPercent,
  isIndiaIssuingEntity,
  quotationCardTaxLines,
  taxAmountFromPercent,
} from "./tax.js";
export type { QuotationCardTaxLine } from "./tax.js";

export const ROLES = ["admin", "sales", "billing", "super_admin"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Admin",
  sales: "Sales",
  billing: "Billing",
  super_admin: "Super Admin",
};

/** Known codes seeded at install; new entities add their own slug. */
export const ENTITY_CODES = ["uae", "india"] as const;
/** Lowercase slug: letter, then 1–23 of letter / digit / _ / -. */
export const ENTITY_CODE_PATTERN = "^[a-z][a-z0-9_-]{1,23}$";
export type EntityCode = string;

export function isEntityCode(value: string): value is EntityCode {
  return new RegExp(ENTITY_CODE_PATTERN).test(value);
}

/** Hint on lead country fields; sales still type the country as free text. */
export function officeCountryHint(entityCode: string | undefined): string | undefined {
  if (entityCode === "india") {
    return "This office: India only (india / in / bharat).";
  }
  if (entityCode === "uae") {
    return "This office: all countries except India.";
  }
  return undefined;
}

export function isAdminRole(role: Role): boolean {
  return role === "admin" || role === "super_admin";
}

export type PublicUser = {
  id: number;
  name: string;
  email: string;
  role: Role;
  jobTitle: string;
  mustChangePassword: boolean;
};

export type ManagedUser = PublicUser & {
  active: boolean;
};

export const APP_MODULES = [
  "dashboard",
  "leads",
  "reminders",
  "reports",
  "quotations",
  "users",
  "quotation_sheets",
  "masters",
] as const;
export type AppModule = (typeof APP_MODULES)[number];

export const MODULE_LABELS: Record<AppModule, string> = {
  dashboard: "Dashboard",
  leads: "Leads",
  reminders: "Reminders",
  reports: "Reports",
  quotations: "Quotations",
  users: "Users",
  quotation_sheets: "Quotation sheets",
  /** DB-B01/B02/B03: entity configuration, numbering configuration and master-data mutation.
   * No route exists yet (service-only this phase) — reserved for the future administrative UI. */
  masters: "Masters",
};

/** Super Admin always has these. Admin/Sales do not get them unless granted. */
export const SUPER_ADMIN_ONLY_MODULES: readonly AppModule[] = ["quotation_sheets", "masters"];

export function isSuperAdminOnlyModule(module: AppModule): boolean {
  return SUPER_ADMIN_ONLY_MODULES.includes(module);
}

export function isAppModule(value: string): value is AppModule {
  return (APP_MODULES as readonly string[]).includes(value);
}

export type EntitySummary = {
  id: number;
  code: EntityCode;
  name: string;
};

export type SessionUser = PublicUser & {
  modules: AppModule[];
  canSwitchEntity: boolean;
  activeEntityId?: number;
  entities?: EntitySummary[];
};

export function userHasModule(user: SessionUser, module: AppModule): boolean {
  return user.role === "super_admin" || user.modules.includes(module);
}

export function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}

export const LEAD_STATUSES = [
  "new",
  "contacted",
  "follow_up_scheduled",
  "quotation",
  "quotation_released",
  "won",
  "lost",
] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  new: "New",
  contacted: "Contacted",
  follow_up_scheduled: "Follow-up Scheduled",
  quotation: "Quotation",
  quotation_released: "Quotation Released",
  won: "Won",
  lost: "Lost",
};

export function isLeadStatus(value: string): value is LeadStatus {
  return (LEAD_STATUSES as readonly string[]).includes(value);
}

export const LOST_REASONS = ["competitor", "budget", "no_response", "timing", "other"] as const;
export type LostReason = (typeof LOST_REASONS)[number];

export const LOST_REASON_LABELS: Record<LostReason, string> = {
  competitor: "Competitor",
  budget: "Budget",
  no_response: "No response",
  timing: "Timing",
  other: "Other",
};

export function isLostReason(value: string): value is LostReason {
  return (LOST_REASONS as readonly string[]).includes(value);
}

export const QUOTATION_REVISION_REASONS = ["Negotiation", "Re-Quote"] as const;
export type QuotationRevisionReason = (typeof QUOTATION_REVISION_REASONS)[number];

export function isQuotationRevisionReason(value: string): value is QuotationRevisionReason {
  return (QUOTATION_REVISION_REASONS as readonly string[]).includes(value);
}

export function requiresLostReason(to: LeadStatus): boolean {
  return to === "lost";
}

export const LEAD_FOLLOW_UP_FILTERS = ["overdue", "due_today", "upcoming"] as const;
export type LeadFollowUpFilter = (typeof LEAD_FOLLOW_UP_FILTERS)[number];

export const LEAD_FOLLOW_UP_FILTER_LABELS: Record<LeadFollowUpFilter, string> = {
  overdue: "Overdue follow-up",
  due_today: "Due today",
  upcoming: "Upcoming follow-up",
};

export function isLeadFollowUpFilter(value: string): value is LeadFollowUpFilter {
  return (LEAD_FOLLOW_UP_FILTERS as readonly string[]).includes(value);
}

export type LeadDuplicateMatch = {
  id: number;
  leadNumber: string;
  customerName: string;
  companyName: string;
  matchedOn: Array<"email" | "phone" | "company">;
};

export const LEAD_TRANSITIONS: Record<LeadStatus, readonly LeadStatus[]> = {
  new: ["contacted", "lost"],
  contacted: ["follow_up_scheduled", "lost"],
  follow_up_scheduled: ["quotation", "contacted", "lost"],
  // CHG-000060: Quotation Released is reached only by releasing a quotation, and Won only through
  // the Approved quotation outcome (lib/quotationOutcome.ts), never from Change Status.
  quotation: ["follow_up_scheduled", "lost"],
  quotation_released: ["quotation", "lost"],
  won: [],
  lost: [],
};

export function allowedTransitions(status: LeadStatus): LeadStatus[] {
  return [...LEAD_TRANSITIONS[status]];
}

/**
 * SPEC-0005-ADD-002 / SPEC-0004-ADD-016: from the move to Quotation the lead's requirement (types,
 * answers, the customer form link, PDF apply) is frozen; the quotation works from the saved
 * RequirementVersion. A Re-Quote with a changed requirement saves a new version instead.
 */
export const REQUIREMENT_FROZEN_STATUSES: readonly LeadStatus[] = ["quotation", "quotation_released"];

export function isRequirementFrozen(status: string): boolean {
  return (REQUIREMENT_FROZEN_STATUSES as readonly string[]).includes(status);
}

/**
 * SPEC-0004-ADD-015: a won or lost lead is closed. Only a note and a file upload are still allowed;
 * everything else is refused until a Super Admin reopens it.
 */
export const LEAD_CLOSED_STATUSES: readonly LeadStatus[] = ["won", "lost"];

export function isLeadClosed(status: string): boolean {
  return (LEAD_CLOSED_STATUSES as readonly string[]).includes(status);
}

export const LEAD_CLOSED_MESSAGE = "This lead is closed. Add a note or a file, or ask a Super Admin to reopen it.";

export const REQUIREMENT_FROZEN_MESSAGE =
  "The requirement is frozen while the lead is at the Quotation stage. Changes go into the quotation instead.";

const PIPELINE_ORDER: readonly LeadStatus[] = [
  "new",
  "contacted",
  "follow_up_scheduled",
  "quotation",
  "quotation_released",
  "won",
];

export function isBackwardTransition(from: LeadStatus, to: LeadStatus) {
  const fromIndex = PIPELINE_ORDER.indexOf(from);
  const toIndex = PIPELINE_ORDER.indexOf(to);
  return fromIndex >= 0 && toIndex >= 0 && toIndex < fromIndex;
}

/** Weighted pipeline forecast by lead stage (open leads with a quotation grand total). */
export const PIPELINE_STAGE_WEIGHTS: Record<LeadStatus, number> = {
  new: 0.05,
  contacted: 0.1,
  follow_up_scheduled: 0.15,
  quotation: 0.4,
  quotation_released: 0.6,
  won: 1,
  lost: 0,
};

export function needsQuoteDocument(_next: LeadStatus) {
  void _next;
  return false;
}

/** UI: Quotation Released must go through the quotation wizard (Create quotation on review). */
export function requiresQuotePageRelease(next: LeadStatus) {
  return next === "quotation_released";
}

export const USER_ACTIVITY_TYPES = ["note", "call", "email", "meeting"] as const;
export const SYSTEM_ACTIVITY_TYPES = ["status_change", "follow_up_change"] as const;
export const ACTIVITY_TYPES = [...USER_ACTIVITY_TYPES, ...SYSTEM_ACTIVITY_TYPES] as const;
export type UserActivityType = (typeof USER_ACTIVITY_TYPES)[number];
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export const ACTIVITY_TYPE_LABELS: Record<ActivityType, string> = {
  note: "Note",
  call: "Call",
  email: "Email",
  meeting: "Meeting",
  status_change: "Status Change",
  follow_up_change: "Follow-up Change",
};

export const QUOTE_UPLOAD_SUMMARY_PREFIX = "Quote document uploaded:";
export const QUOTE_DELETE_SUMMARY_PREFIX = "Quote document deleted:";
/** Lead documents panel and filled requirement PDFs (review 2026-12-23): not quotation files. */
export const DOCUMENT_UPLOAD_SUMMARY_PREFIX = "Document uploaded:";
export const DOCUMENT_DELETE_SUMMARY_PREFIX = "Document deleted:";
export const WELCOME_EMAIL_SUMMARY_PREFIX = "Welcome email";
export const WEBSITE_ENQUIRY_SUMMARY_PREFIX = "Created from website contact form.";
/**
 * SPEC-0004-ADD-004: written when the customer submits the form through their link. The row is
 * stored under the link creator (an activity always names a user), but it is shown as the
 * customer and staff cannot edit it.
 */
export const CUSTOMER_FORM_SUMMARY_PREFIX = "Customer submitted the requirements form";
export const CUSTOMER_ACTOR_NAME = "Customer (form link)";

/** The name shown for who did an activity: the customer for their own form submission. */
export function activityActorName(summary: string, creatorName: string): string {
  return summary.startsWith(CUSTOMER_FORM_SUMMARY_PREFIX) ? CUSTOMER_ACTOR_NAME : creatorName;
}

export function isUserActivityType(value: string): value is UserActivityType {
  return (USER_ACTIVITY_TYPES as readonly string[]).includes(value);
}

export function isActivityType(value: string): value is ActivityType {
  return (ACTIVITY_TYPES as readonly string[]).includes(value);
}

export type ActivityActor = {
  id: number;
  name: string;
};

export type LeadActivity = {
  id: number;
  leadId: number;
  type: ActivityType;
  summary: string;
  createdBy: number;
  creator: ActivityActor;
  editedAt: string | null;
  editedBy: number | null;
  editor: ActivityActor | null;
  createdAt: string;
  editable: boolean;
};

export type LeadDocument = {
  id: number;
  leadId: number;
  originalName: string;
  mimeType: string;
  size: number;
  /** "quotation": an issued quotation PDF (SPEC-0005-ADD-002), never deleted or renamed. */
  documentType: "quote" | "quotation";
  quotationRevision: number | null;
  /** Owner-editable details of the file; empty when none. */
  description: string;
  uploadedBy: number;
  uploader: ActivityActor;
  createdAt: string;
};

/** SPEC-0012-ADD-002: made in house or bought in (with make and model). */
export const PRODUCT_SOURCES = ["in_house", "bought_in"] as const;
export type ProductSource = (typeof PRODUCT_SOURCES)[number];
export type ProductCustomValue = string | number | boolean;

export type Product = {
  id: number;
  entityId: number;
  code: string;
  description: string;
  material: string;
  hsnCode: string;
  unit: string;
  prices: Record<string, number>;
  active: boolean;
  source: ProductSource;
  /** Code from the Makes master list; bought-in products only. */
  makeCode: string;
  model: string;
  /** Code from the Product categories master list. */
  category: string;
  /** Assembly the part belongs to (extruder, gearbox, panel...); groups the make table. */
  assembly: string;
  customValues: Record<string, ProductCustomValue>;
  confirmed: boolean;
  /** Unit cost per currency. Admin and Super Admin only: left out of responses for Sales. */
  costs?: Record<string, number>;
  updatedAt?: string;
};

/** SPEC-0012-ADD-002: a field added to products from the Product fields master. */
export const PRODUCT_FIELD_TYPES = ["text", "number", "dropdown", "yes_no"] as const;
export type ProductFieldType = (typeof PRODUCT_FIELD_TYPES)[number];
export const PRODUCT_FIELD_TYPE_LABELS: Record<ProductFieldType, string> = { text: "Text", number: "Number", dropdown: "Dropdown", yes_no: "Yes / No" };

export type ProductFieldDefinition = {
  id: number;
  key: string;
  label: string;
  type: ProductFieldType;
  options: string[];
  required: boolean;
  showInWizard: boolean;
  position: number;
  active: boolean;
};

/** One entry of a product's cost and price history. */
export type ProductCostHistoryEntry = {
  at: string;
  by: string;
  costsBefore: Record<string, number>;
  costsAfter: Record<string, number>;
  pricesBefore: Record<string, number>;
  pricesAfter: Record<string, number>;
};

/**
 * Checks custom values against the active field definitions: right type, a known dropdown option,
 * required fields filled. Values of retired fields are kept as they were. Returns the cleaned
 * values or the first error with the field key.
 */
export function validateProductCustomValues(
  definitions: readonly ProductFieldDefinition[],
  input: Record<string, unknown>,
  previous: Record<string, ProductCustomValue> = {},
): { ok: true; values: Record<string, ProductCustomValue> } | { ok: false; field: string; message: string } {
  const values: Record<string, ProductCustomValue> = {};
  const byKey = new Map(definitions.map((d) => [d.key, d]));
  for (const [key, value] of Object.entries(previous)) {
    if (!byKey.get(key)?.active) values[key] = value;
  }
  for (const key of Object.keys(input)) {
    const d = byKey.get(key);
    if (!d) return { ok: false, field: key, message: "This field is not in the Product fields master." };
    if (!d.active && input[key] !== previous[key]) return { ok: false, field: key, message: `${d.label} has been removed and cannot be changed.` };
  }
  for (const d of definitions.filter((x) => x.active)) {
    const raw = input[d.key];
    const empty = raw === undefined || raw === null || (typeof raw === "string" && raw.trim() === "");
    if (empty) {
      if (d.required && d.type !== "yes_no") return { ok: false, field: d.key, message: `${d.label} is required.` };
      if (d.type === "yes_no") values[d.key] = false;
      continue;
    }
    if (d.type === "text") {
      if (typeof raw !== "string" || raw.trim().length > 500) return { ok: false, field: d.key, message: `${d.label} must be text of up to 500 characters.` };
      values[d.key] = raw.trim();
    } else if (d.type === "number") {
      const n = typeof raw === "number" ? raw : typeof raw === "string" ? Number(raw.trim()) : NaN;
      if (!Number.isFinite(n)) return { ok: false, field: d.key, message: `${d.label} must be a number.` };
      values[d.key] = n;
    } else if (d.type === "dropdown") {
      if (typeof raw !== "string" || !d.options.includes(raw)) return { ok: false, field: d.key, message: `Choose ${d.label} from its list.` };
      values[d.key] = raw;
    } else {
      if (typeof raw !== "boolean") return { ok: false, field: d.key, message: `${d.label} must be yes or no.` };
      values[d.key] = raw;
    }
  }
  return { ok: true, values };
}

export type QuotationLineItemSource = {
  leadId: number;
  customerName: string;
  companyName: string;
  quotationNumber: string;
  revision: number;
  lineItemCount: number;
};

export type LeadOwner = {
  id: number;
  name: string;
};

/** Compact company reference attached to lead list and detail responses (SPEC-0004-ADD-001-A12, A13). */
export type LeadCompanyRef = { id: number; reference: string; legalName: string; country: string; archived: boolean };

export type Lead = {
  id: number;
  /** Permanent business identifier, e.g. TE-20260801. Assigned once at creation. */
  leadNumber: string;
  /** Mandatory same-entity Company association (CRM-P0-DB). */
  companyId: number;
  /** Present on list and detail responses. */
  company?: LeadCompanyRef;
  customerName: string;
  companyName: string;
  companyAddress: string;
  city: string;
  state: string;
  country: string;
  contactPerson: string;
  contactPersonDesignation: string;
  email: string;
  phone: string;
  website: string;
  industryType: string;
  reference: string;
  status: LeadStatus;
  ownerId: number;
  owner: LeadOwner;
  notes: string | null;
  nextFollowUpAt: string | null;
  followUpTimezone: string | null;
  /** SPEC-0019-ADD-001 R3: a code from the `lostReason` master list (the fixed five when the list is empty). */
  lostReason: string | null;
  lostReasonNotes: string | null;
  /** SPEC-0004-ADD-006: deal value in minor units, asked at Won (required) and Lost (optional); null when not recorded. */
  dealValueMinor: number | null;
  dealCurrency: string | null;
  /** SPEC-0005-ADD-004: the deal in the entity's base currency at a won quotation's frozen rate; null otherwise. */
  dealValueBaseMinor?: number | null;
  /** SPEC-0019-ADD-001 R2: a code from the `leadSource` master list, "" when not set. */
  source: string;
  createdAt: string;
  updatedAt: string;
  allowedTransitions: LeadStatus[];
  unread: boolean;
  /** SPEC-0004-ADD-002: ticked customer requirement-form types. */
  requirementTypes: RequirementType[];
};

export type RequirementRequestStatus = "not_sent" | "sent" | "in_progress" | "submitted" | "revoked" | "expired";

/** Staff view of the customer requirements form link. The link itself is never returned after creation. */
export type RequirementRequestView = {
  status: RequirementRequestStatus;
  expiresAt: string | null;
  firstOpenedAt: string | null;
  submittedAt: string | null;
  updatedAt: string | null;
  answers: RequirementAnswers;
};

export type LeadWorkspace = Lead & {
  requirement: RequirementRequestView;
  activities: LeadActivity[];
  documents: LeadDocument[];
  /** Present when exactly one quotation row exists for this lead (draft or released). */
  quotation: QuotationSummary | null;
  /** Sorted revision numbers that have a commercial snapshot. Used for Changes visibility. */
  quotationSnapshotRevisions: number[];
  /**
   * True when more than one quotation row exists for this lead, so `quotation` and
   * `quotationSnapshotRevisions` were deliberately withheld (not an arbitrary first-row pick).
   * Always false today under the current one-quotation-per-lead invariant; exists for CRM-P6.
   */
  quotationAmbiguous: boolean;
};

/** Lightweight quotation fields on the lead workspace (full editor in Phase 21). */
export type QuotationSummary = {
  quotationNumber: string;
  revision: number;
  status: QuotationStatus;
  paymentTerms: string;
  deliveryTerms: string;
  warrantyTerms: string;
  validityDays: number;
  sentAt: string | null;
  releasedAt: string | null;
  outcomeAt: string | null;
  outcomeReason: LostReason | null;
  updatedAt: string;
  currency: string;
  issuingEntityCode: string;
  taxPercent: number | null;
  taxAmount: number | null;
  subtotal: number;
  grandTotal: number;
  lineItems: QuotationLineItem[];
};

export type QuotationChangesLineKind = "added" | "removed" | "modified" | "unchanged";

export type QuotationChangesLineSnapshot = {
  sortOrder: number;
  description: string;
  material: string;
  hsnCode: string;
  qty: number;
  unit: string;
  unitPrice: number;
  lineTotal: number;
};

export type QuotationChangesLine = {
  kind: QuotationChangesLineKind;
  from: QuotationChangesLineSnapshot | null;
  to: QuotationChangesLineSnapshot | null;
};

export type QuotationChangesMoney = {
  currency: string;
  issuingEntityCode: string;
  taxPercent: number | null;
  taxAmount: number | null;
  subtotal: number;
  grandTotal: number;
};

export type QuotationChangesTermField =
  | "paymentTerms"
  | "deliveryTerms"
  | "warrantyTerms"
  | "validityDays";

export type QuotationChangesTerm = {
  field: QuotationChangesTermField;
  from: string | number;
  to: string | number;
};

export type QuotationChanges = {
  fromRevision: number;
  toRevision: number;
  fromDocumentId: number | null;
  toDocumentId: number | null;
  lines: QuotationChangesLine[];
  totals: {
    from: QuotationChangesMoney;
    to: QuotationChangesMoney;
    sameCurrency: boolean;
    grandTotalDelta: number | null;
  };
  terms: QuotationChangesTerm[];
};

export function quotationDocumentHasChanges(
  snapshotRevisions: number[],
  quotationRevision: number | null | undefined,
): boolean {
  if (quotationRevision == null || !Number.isInteger(quotationRevision)) {
    return false;
  }
  return (
    snapshotRevisions.includes(quotationRevision) &&
    snapshotRevisions.some((revision) => revision < quotationRevision)
  );
}

export function latestComparableSnapshotRevision(snapshotRevisions: number[]): number | null {
  if (snapshotRevisions.length < 2) {
    return null;
  }
  return Math.max(...snapshotRevisions);
}

export const REMINDER_FILTERS = ["all", "overdue", "due_today", "upcoming"] as const;
export type ReminderFilter = (typeof REMINDER_FILTERS)[number];

export const REMINDER_FILTER_LABELS: Record<ReminderFilter, string> = {
  all: "All Due",
  overdue: "Overdue",
  due_today: "Due Today",
  upcoming: "Upcoming",
};

export function isReminderFilter(value: string): value is ReminderFilter {
  return (REMINDER_FILTERS as readonly string[]).includes(value);
}

export type ReminderCounts = {
  overdue: number;
  dueToday: number;
  upcoming: number;
  expiringQuotes: number;
  expiredQuotes: number;
};

export type ExpiringQuotationReminder = {
  leadId: number;
  leadNumber: string;
  customerName: string;
  companyName: string;
  quotationNumber: string;
  revision: number;
  expiresAt: string;
  daysRemaining: number;
  owner: { id: number; name: string };
};

export type ReminderList = {
  filter: ReminderFilter;
  counts: ReminderCounts;
  reminders: Lead[];
  expiringQuotations: ExpiringQuotationReminder[];
  total: number;
  page: number;
  perPage: number;
};

export type PaginatedListMeta = {
  total: number;
  page: number;
  perPage: number;
};

export type LeadList = PaginatedListMeta & {
  leads: Lead[];
};

export type QuotationList = PaginatedListMeta & {
  quotations: QuotationListItem[];
};

export type DashboardActivity = {
  id: number;
  type: ActivityType;
  summary: string;
  createdAt: string;
  creator: ActivityActor;
  /** SPEC-0011-ADD-001 R5: the lead number and company identify the lead. */
  lead: { id: number; customerName: string; leadNumber: string; companyName: string };
};

export type StatusCount = {
  status: LeadStatus;
  label: string;
  count: number;
};

export type DashboardKpiDelta = {
  current: number;
  previous: number;
  delta: number;
};

export type DashboardManagerKpis = {
  wonThisMonth: DashboardKpiDelta;
  lostThisMonth: DashboardKpiDelta;
  winRatePercent: number | null;
  openPipelineValue: number;
  weightedForecast: number;
};

export type DashboardStats = {
  openLeadsCount: number;
  overdueFollowUpsCount: number;
  dueTodayFollowUpsCount: number;
  openLeads: Lead[];
  leadsByStatus: StatusCount[];
  dueFollowUps: Lead[];
  recentActivities: DashboardActivity[];
  managerKpis: DashboardManagerKpis;
  /** SPEC-0004-ADD-002 follow-up: customer requirement forms on the leads this user can see. */
  requirementForms: DashboardRequirementForms;
  /** SPEC-0011-ADD-001 R3: enquiries of the active entity; null without the Leads module. */
  enquiries: DashboardEnquiries | null;
};

export type DashboardEnquiries = { new: number; overdue: number; contacted: number; handledThisMonth: number };

/** SPEC-0014-ADD-002: a New enquiry older than this many days is overdue (one rule for the inbox and the dashboard). */
export const ENQUIRY_OVERDUE_DAYS = 2;

/** SPEC-0004-ADD-005: Leads list filter by customer requirement form state, same rule as the dashboard counts. */
export const LEAD_FORM_FILTERS = ["awaiting_link", "sent", "in_progress", "submitted", "expired"] as const;
export type LeadFormFilter = (typeof LEAD_FORM_FILTERS)[number];
export const LEAD_FORM_FILTER_LABELS: Record<LeadFormFilter, string> = {
  awaiting_link: "Awaiting Link", sent: "Sent", in_progress: "In Progress", submitted: "Submitted", expired: "Expired",
};
export function isLeadFormFilter(value: string): value is LeadFormFilter {
  return (LEAD_FORM_FILTERS as readonly string[]).includes(value);
}

/** Counts of customer requirement links. `awaitingLink` = open leads with requirement types
 *  ticked but no live link yet. `expired` = sent or in progress links past their expiry. */
export type DashboardRequirementForms = {
  awaitingLink: number;
  sent: number;
  inProgress: number;
  submitted: number;
  expired: number;
};

export const REPORT_TABS = [
  "pipeline",
  "follow_up_health",
  "sales_performance",
  "activity_volume",
  "lead_sources",
] as const;
export type ReportTab = (typeof REPORT_TABS)[number];

export const REPORT_TAB_LABELS: Record<ReportTab, string> = {
  pipeline: "Pipeline",
  follow_up_health: "Follow-up Health",
  sales_performance: "Sales Performance",
  activity_volume: "Activity Volume",
  lead_sources: "Lead Sources",
};

export function isReportTab(value: string): value is ReportTab {
  return (REPORT_TABS as readonly string[]).includes(value);
}

export {
  MASTERS_PATHS,
  USER_ADMIN_TABS,
  USER_ADMIN_TAB_LABELS,
  canSeeMastersNav,
  canSeeUsersAccessTab,
  isMastersPath,
  isUserAdminTab,
  mastersDestinationsForUser,
} from "./navIa.js";
export type {
  MastersDestination,
  MastersDestinationId,
  NavIaUser,
  UserAdminTab,
} from "./navIa.js";

export type PipelineReport = {
  byStatus: StatusCount[];
  total: number;
  /** Leads created in the filtered range that are still New. */
  newInRange: number;
  /** Cohort: created in range, currently Won. */
  wonInRange: number;
  /** Cohort: created in range, currently Lost. */
  lostInRange: number;
  /** Period: wonAt falls in the filtered date range. */
  wonClosedInRange: number;
  /** Period: lostAt falls in the filtered date range. */
  lostClosedInRange: number;
};

export type PipelineValueByStatus = {
  status: LeadStatus;
  label: string;
  leadCount: number;
  totalValue: number;
  weightedValue: number;
};

export type PipelineValueByOwner = {
  ownerId: number;
  ownerName: string;
  totalValue: number;
  weightedValue: number;
};

export type PipelineValueByMonth = {
  period: string;
  totalValue: number;
};

export type PipelineValueReport = {
  openPipelineValue: number;
  weightedForecast: number;
  byStatus: PipelineValueByStatus[];
  byOwner: PipelineValueByOwner[];
  byMonth: PipelineValueByMonth[];
};

export type FollowUpHealthRow = {
  ownerId: number;
  ownerName: string;
  overdue: number;
  dueToday: number;
  upcoming: number;
};

export type SalesPerformanceRow = {
  ownerId: number;
  ownerName: string;
  leadsCreated: number;
  activitiesLogged: number;
  /** Cohort: created in range, currently Won. */
  wonCount: number;
  /** Period: wonAt in the filtered date range. */
  wonClosedCount: number;
  conversionRate: number;
};

export type ActivityTypeCount = {
  type: ActivityType;
  label: string;
  count: number;
};

export type ActivityPeriodCount = {
  period: string;
  count: number;
};

export type ActivityVolumeReport = {
  byType: ActivityTypeCount[];
  byPeriod: ActivityPeriodCount[];
  total: number;
};

export type LeadSourceRow = {
  reference: string;
  count: number;
  percentage: number;
};

export type ReportFiltersState = {
  createdFrom: string | null;
  createdTo: string | null;
  ownerId: number | null;
};

export type ReportSummary = {
  filters: ReportFiltersState;
  owners: LeadOwner[];
  pipeline: PipelineReport;
  pipelineValue: PipelineValueReport;
  followUpHealth: FollowUpHealthRow[];
  salesPerformance: SalesPerformanceRow[];
  activityVolume: ActivityVolumeReport;
  leadSources: LeadSourceRow[];
};

export const EDIT_KINDS = ["activity", "follow_up", "company_change", "company_merge"] as const;
export type EditKind = (typeof EDIT_KINDS)[number];

export const EDIT_KIND_LABELS: Record<EditKind, string> = {
  activity: "Activity edit",
  follow_up: "Follow-up change",
  company_change: "Company change",
  company_merge: "Company merge",
};

export function isEditKind(value: string): value is EditKind {
  return (EDIT_KINDS as readonly string[]).includes(value);
}

export type AuditChange = {
  field: string;
  from: string;
  to: string;
};

export type EditAuditRow = {
  id: number;
  createdAt: string;
  editKind: EditKind;
  editor: ActivityActor;
  lead: { id: number; customerName: string; companyName: string };
  changes: AuditChange[];
};

export type EditAuditList = {
  logs: EditAuditRow[];
  total: number;
  page: number;
  perPage: number;
  editors: LeadOwner[];
};

export const LEAD_IMPORT_HEADERS = [
  "customer_name",
  "company_name",
  "company_address",
  "city",
  "state",
  "country",
  "contact_person",
  "contact_person_designation",
  "email",
  "phone",
  "website",
  "industry_type",
  "reference",
] as const;

export type LeadImportHeader = (typeof LEAD_IMPORT_HEADERS)[number];

export const LEAD_IMPORT_SAMPLE_ROW = [
  "Jane Doe",
  "Acme Corp",
  "123 Main St",
  "Mumbai",
  "Maharashtra",
  "India",
  "John Smith",
  "Manager",
  "jane@acme.com",
  "+91-9876543210",
  "https://acme.com",
  "Manufacturing",
  "Website",
] as const;

export type LeadImportRowError = {
  row: number;
  messages: string[];
};

export type LeadImportDuplicateWarning = {
  row: number;
  duplicates: LeadDuplicateMatch[];
};

export type LeadImportResult = {
  imported: number;
  failed: number;
  errors: LeadImportRowError[];
  duplicateWarnings: LeadImportDuplicateWarning[];
};

export const IMPORT_MAX_ROWS = 1000;
export const IMPORT_MAX_BYTES = 2 * 1024 * 1024;
export const IMPORT_WARN_ROWS = 500;

export const QUOTATION_STATUSES = ["draft", "released", "accepted", "rejected", "expired"] as const;
export type QuotationStatus = (typeof QUOTATION_STATUSES)[number];

/** Sales decision on a released quote. Document row still uses QUOTATION_STATUSES. */
export const QUOTATION_OUTCOME_ACTIONS = ["accepted", "rejected", "requote", "follow_up"] as const;
export type QuotationOutcomeAction = (typeof QUOTATION_OUTCOME_ACTIONS)[number];

export function isQuotationOutcomeAction(value: string): value is QuotationOutcomeAction {
  return (QUOTATION_OUTCOME_ACTIONS as readonly string[]).includes(value);
}

export const QUOTATION_OUTCOME_ACTION_LABELS: Record<QuotationOutcomeAction, string> = {
  accepted: "Accepted",
  rejected: "Rejected",
  requote: "Requote",
  follow_up: "Follow-up",
};

export function isQuotationStatus(value: string): value is QuotationStatus {
  return (QUOTATION_STATUSES as readonly string[]).includes(value);
}

export const QUOTATION_STATUS_LABELS: Record<QuotationStatus, string> = {
  draft: "Draft",
  released: "Released",
  accepted: "Accepted",
  rejected: "Rejected",
  expired: "Expired",
};


export type RecordQuotationOutcomeInput = {
  status: QuotationOutcomeAction;
  outcomeReason?: LostReason;
  outcomeReasonNotes?: string;
  revisionReason?: QuotationRevisionReason;
  nextFollowUpAt?: string;
  followUpTimezone?: string;
};

/** Title and body for a Why Testron card on the quotation PDF. */
export type WhyTestronItem = {
  title: string;
  body: string;
};

export type DocumentSectionContent = {
  companyProfileAbout: string;
  companyProfileMission: string;
  companyProfileVision: string;
  coreCompetencies: string;
  manufacturingFacility: string;
  industriesServed: string;
  whyTestronPoints: string[];
  whyTestronItems?: WhyTestronItem[];
  /** Per-quote override; empty uses code default in PDF. */
  bankDetailsText?: string;
  standardTermsText?: string;
  acceptanceBoilerplate?: string;
  offerIntroHtml?: string;
  confidentialNotice?: string;
  /** Per-quotation overrides for lead/system/template display fields (this quotation only). */
  headingOverrides?: Record<string, string>;
};

export type QuotationLineItem = {
  id: number;
  quotationId: number;
  sortOrder: number;
  description: string;
  material: string;
  hsnCode: string;
  qty: number;
  unit: string;
  unitPrice: number;
  lineTotal: number;
};

export type Quotation = {
  id: number;
  leadId: number;
  quotationNumber: string;
  revision: number;
  status: QuotationStatus;
  currency: string;
  incoterms: string;
  validityDays: number;
  paymentTerms: string;
  deliveryTerms: string;
  warrantyTerms: string;
  packingTerms: string;
  inspectionTerms: string;
  originCountry: string;
  documentContent: DocumentSectionContent;
  commercialSummaryText: string;
  commercialOfferNote: string;
  issuerLegalName: string;
  issuerAddress: string;
  tradeLicense: string;
  trn: string;
  trnLabel: string;
  website: string;
  billingEmail: string;
  phone: string;
  tagline: string;
    manufacturingFacilityLabel: string;
    subtotal: number;
    taxAmount: number | null;
    taxPercent: number | null;
    grandTotal: number;
    preparedById: number;
    releasedAt: string | null;
    sentAt: string | null;
    outcomeAt: string | null;
    outcomeReason: LostReason | null;
    wizardStep: number;
    issuingEntityCode: string;
    createdAt: string;
  updatedAt: string;
  lineItems?: QuotationLineItem[];
};

export type QuotationDraftLineItemInput = {
  description: string;
  material: string;
  hsnCode: string;
  qty: number;
  unit: string;
  unitPrice: number;
};

export type QuotationSaveDraftInput = {
  paymentTerms: string;
  deliveryTerms: string;
  warrantyTerms: string;
  packingTerms: string;
  inspectionTerms: string;
  incoterms: string;
  currency: string;
  validityDays: number;
  originCountry: string;
  documentContent: DocumentSectionContent;
  taxPercent: number | null;
  taxAmount: number | null;
  lineItems: QuotationDraftLineItemInput[];
  commercialSummaryText: string;
  commercialOfferNote: string;
  issuerLegalName: string;
  issuerAddress: string;
  tradeLicense: string;
  trn: string;
  trnLabel: string;
  website: string;
  billingEmail: string;
  phone: string;
  tagline: string;
  manufacturingFacilityLabel: string;
};

export type QuotationLeadSummary = {
  id: number;
  leadNumber: string;
  customerName: string;
  companyName: string;
  companyAddress: string;
  city: string;
  state: string;
  country: string;
  contactPerson: string;
  contactPersonDesignation: string;
  email: string;
  phone: string;
  reference: string;
  status: LeadStatus;
  entityCode: EntityCode | "";
  owner: LeadOwner;
};

export type QuotationPreparerSummary = {
  name: string;
  jobTitle: string;
};

export type QuotationListItem = {
  leadId: number;
  leadNumber: string;
  customerName: string;
  companyName: string;
  leadStatus: LeadStatus;
  quotationNumber: string;
  revision: number;
  quotationStatus: QuotationStatus;
  grandTotal: number;
  owner: LeadOwner;
  updatedAt: string;
};

export type QuotationDetail = {
  lead: QuotationLeadSummary;
  quotation: Quotation;
  preparedBy: QuotationPreparerSummary;
};

export type QuotationEntityDefaults = {
  currency: string;
  incoterms: string;
  validityDays: number;
  originCountry: string;
  paymentTerms: string;
  deliveryTerms: string;
  warrantyTerms: string;
  packingTerms: string;
  inspectionTerms: string;
  commercialSummaryText: string;
  commercialOfferNote: string;
  issuerLegalName: string;
  issuerAddress: string;
  tradeLicense: string;
  trn: string;
  trnLabel: string;
  website: string;
  billingEmail: string;
  phone: string;
  tagline: string;
  manufacturingFacilityLabel: string;
  documentContent: DocumentSectionContent;
};

export type QuotationWizardTemplateDefaults = {
  coverTitle: string;
  confidentialNotice: string;
  bankDetailsText: string;
  standardTermsText: string;
  acceptanceBoilerplate: string;
  offerIntroHtml: string;
};

export type QuotationWizardDetail = QuotationDetail & {
  issuableEntities: EntitySummary[];
  entityDefaults: QuotationEntityDefaults;
  templateDefaults: QuotationWizardTemplateDefaults;
};

export type QuotationReleaseEmailStatus =
  | "disabled"
  | "skipped_no_recipient"
  | "sent"
  | "failed";

export type QuotationSubmitResult = QuotationDetail & {
  document: LeadDocument;
  emailStatus: QuotationReleaseEmailStatus;
};

export {
  effectiveHeadingText,
  getHeadingOverride,
  mergeHeadingOverrides,
} from "./quotationHeadingOverrides.js";
export type { QuotationHeadingOverrides } from "./quotationHeadingOverrides.js";

export {
  QUOTATION_SHEET_IDS,
  QUOTATION_HEADING_SOURCES,
  QUOTATION_HEADING_MODES,
  HEADING_MODES_BY_SOURCE,
  QUOTATION_SHEETS,
  headingModeAllowed,
  assertHeadingMode,
  isQuotationHeadingMode,
  isQuotationHeadingSource,
  listQuotationHeadings,
  quotationHeadingById,
  quotationSheetById,
  phase30DefaultHeadingModes,
  validateQuotationSheetCatalog,
  validateHeadingModeMap,
} from "./quotationSheetCatalog.js";
export type {
  QuotationSheetId,
  QuotationHeadingSource,
  QuotationHeadingMode,
  QuotationSheetHeading,
  QuotationSheetDef,
} from "./quotationSheetCatalog.js";

export {
  QUOTATION_HEADING_BINDINGS,
  buildWizardVisibleSteps,
  canVisitWizardStepIndex,
  defaultWizardVisibleSteps,
  editableHeadingIdsForSheet,
  headingIsEditable,
  headingIsShown,
  headingModeForLayout,
  mapLegacyWizardStep,
  resumeWizardStepIndex,
  reviewWizardStepIndex,
  wizardStepOnOpen,
  sheetHasShownHeading,
} from "./quotationWizardSteps.js";
export type {
  QuotationDocumentFormKey,
  QuotationHeadingBinding,
  QuotationScalarFormKey,
  WizardVisibleStep,
  WizardVisibleStepKind,
} from "./quotationWizardSteps.js";

export {
  QUOTATION_EXPIRY_WARNING_DAYS,
  daysUntilQuotationExpiry,
  isExpiringQuotationStatus,
  quotationExpiresAt,
  quotationExpiryBucket,
  quotationSentAt,
} from "./quotationExpiry.js";
export type { QuotationValidityInput } from "./quotationExpiry.js";


export * from "./requirementForms.js";

export * from "./countries.js";
export * from "./masters.js";
export * from "./registrations.js";
export * from "./deals.js";

import type {
  Activity as ActivityRow,
  Lead as LeadRow,
  LeadRequirementRequest as LeadRequirementRequestRow,
  LeadDocument as DocumentRow,
  Quotation as QuotationRow,
  QuotationLineItem as QuotationLineItemRow,
  User,
} from "@prisma/client";
import {
  QUOTE_UPLOAD_SUMMARY_PREFIX,
  DOCUMENT_UPLOAD_SUMMARY_PREFIX,
  DOCUMENT_DELETE_SUMMARY_PREFIX,
  CUSTOMER_FORM_SUMMARY_PREFIX,
  activityActorName,
  QUOTE_DELETE_SUMMARY_PREFIX,
  WELCOME_EMAIL_SUMMARY_PREFIX,
  WEBSITE_ENQUIRY_SUMMARY_PREFIX,
  allowedTransitions,
  isActivityType,
  isLeadStatus,
  isLostReason,
  isQuotationStatus,
  isUserActivityType,
  resolveMoney,
  type Lead,
  type LeadActivity,
  type LeadDocument,
  type LeadWorkspace,
  type QuotationSummary,
} from "@testron/shared";
import { toQuotationLineItem } from "./quotation.js";
import { parseRequirementTypes, toRequirementView } from "./requirementRequests.js";

type Owner = Pick<User, "id" | "name">;

type ViewerOpen = { userId: number };

export type LeadWithOwner = LeadRow & {
  owner: Owner;
  opens?: ViewerOpen[];
};

export type WorkspaceLead = LeadWithOwner & {
  activities: Array<
    ActivityRow & {
      creator: Owner;
      editor: Owner | null;
    }
  >;
  documents: Array<DocumentRow & { uploader: Owner }>;
  requirementRequests: LeadRequirementRequestRow[];
  quotations: Array<
    Pick<
      QuotationRow,
      | "quotationNumber"
      | "revision"
      | "status"
      | "paymentTerms"
      | "deliveryTerms"
      | "warrantyTerms"
      | "validityDays"
      | "sentAt"
      | "releasedAt"
      | "outcomeAt"
      | "outcomeReason"
      | "updatedAt"
      | "currency"
      | "issuingEntityCode"
      | "taxPercent"
      | "taxAmount"
      | "subtotal"
      | "grandTotal"
      | "subtotalMinor"
      | "taxAmountMinor"
      | "grandTotalMinor"
    > & { lineItems: QuotationLineItemRow[]; revisionSnapshots: Array<{ revision: number }> }
  >;
};

export function toLead(lead: LeadWithOwner): Lead {
  if (!isLeadStatus(lead.status)) {
    throw new Error(`Invalid status stored for lead ${lead.id}`);
  }
  const status = lead.status;

  return {
    id: lead.id,
    leadNumber: lead.leadNumber,
    companyId: lead.companyId,
    customerName: lead.customerName,
    companyName: lead.companyName,
    companyAddress: lead.companyAddress,
    city: lead.city,
    state: lead.state,
    country: lead.country,
    contactPerson: lead.contactPerson,
    contactPersonDesignation: lead.contactPersonDesignation,
    email: lead.email,
    phone: lead.phone,
    website: lead.website,
    industryType: lead.industryType,
    reference: lead.reference,
    status: lead.status,
    ownerId: lead.ownerId,
    owner: { id: lead.owner.id, name: lead.owner.name },
    notes: lead.notes,
    nextFollowUpAt: lead.nextFollowUpAt?.toISOString() ?? null,
    followUpTimezone: lead.followUpTimezone,
    lostReason: lead.lostReason || null,
    lostReasonNotes: lead.lostReasonNotes,
    dealValueMinor: lead.dealValueMinor == null ? null : Number(lead.dealValueMinor),
    dealCurrency: lead.dealCurrency ?? null,
    /** SPEC-0005-ADD-004: the deal in the entity's base currency, from a won quotation's frozen rate. */
    dealValueBaseMinor: lead.dealValueBaseMinor == null ? null : Number(lead.dealValueBaseMinor),
    source: lead.source,
    createdAt: lead.createdAt.toISOString(),
    updatedAt: lead.updatedAt.toISOString(),
    allowedTransitions: allowedTransitions(status),
    unread: !lead.opens?.length,
    requirementTypes: parseRequirementTypes(lead.requirementTypes),
  };
}

export function isActivityEditable(type: string, summary: string) {
  return (
    isUserActivityType(type) &&
    !summary.startsWith(QUOTE_UPLOAD_SUMMARY_PREFIX) &&
    !summary.startsWith(QUOTE_DELETE_SUMMARY_PREFIX) &&
    !summary.startsWith(DOCUMENT_UPLOAD_SUMMARY_PREFIX) &&
    !summary.startsWith(DOCUMENT_DELETE_SUMMARY_PREFIX) &&
    !summary.startsWith(WELCOME_EMAIL_SUMMARY_PREFIX) &&
    !summary.startsWith(WEBSITE_ENQUIRY_SUMMARY_PREFIX) &&
    !summary.startsWith(CUSTOMER_FORM_SUMMARY_PREFIX)
  );
}

function toActivity(
  activity: ActivityRow & { creator: Owner; editor: Owner | null },
): LeadActivity {
  if (!isActivityType(activity.type)) {
    throw new Error(`Invalid activity type stored for ${activity.id}`);
  }

  return {
    id: activity.id,
    leadId: activity.leadId,
    type: activity.type,
    summary: activity.summary,
    createdBy: activity.createdBy,
    creator: { id: activity.creator.id, name: activityActorName(activity.summary, activity.creator.name) },
    editedAt: activity.editedAt?.toISOString() ?? null,
    editedBy: activity.editedBy,
    editor: activity.editor ? { id: activity.editor.id, name: activity.editor.name } : null,
    createdAt: activity.createdAt.toISOString(),
    editable: isActivityEditable(activity.type, activity.summary),
  };
}

function toDocument(document: DocumentRow & { uploader: Owner }): LeadDocument {
  return toLeadDocument(document);
}

export function toLeadDocument(document: DocumentRow & { uploader: Owner }): LeadDocument {
  return {
    id: document.id,
    leadId: document.leadId,
    originalName: document.originalName,
    mimeType: document.mimeType,
    size: document.size,
    documentType: document.documentType === "quotation" ? "quotation" : "quote",
    quotationRevision: document.quotationRevision ?? null,
    description: document.description,
    uploadedBy: document.uploadedBy,
    uploader: { id: document.uploader.id, name: document.uploader.name },
    createdAt: document.createdAt.toISOString(),
  };
}

function toQuotationSummary(row: WorkspaceLead["quotations"][number]): QuotationSummary {
  if (!isQuotationStatus(row.status)) {
    throw new Error(`Invalid quotation status stored for ${row.quotationNumber}`);
  }
  return {
    quotationNumber: row.quotationNumber,
    revision: row.revision,
    status: row.status,
    paymentTerms: row.paymentTerms,
    deliveryTerms: row.deliveryTerms,
    warrantyTerms: row.warrantyTerms,
    validityDays: row.validityDays,
    sentAt: row.sentAt?.toISOString() ?? null,
    releasedAt: row.releasedAt?.toISOString() ?? null,
    outcomeAt: row.outcomeAt?.toISOString() ?? null,
    outcomeReason: row.outcomeReason && isLostReason(row.outcomeReason) ? row.outcomeReason : null,
    updatedAt: row.updatedAt.toISOString(),
    currency: row.currency,
    issuingEntityCode: row.issuingEntityCode,
    taxPercent: row.taxPercent,
    taxAmount: row.taxAmount != null ? resolveMoney(row.taxAmount, row.taxAmountMinor) : null,
    subtotal: resolveMoney(row.subtotal, row.subtotalMinor),
    grandTotal: resolveMoney(row.grandTotal, row.grandTotalMinor),
    lineItems: row.lineItems.slice(0, 100).map(toQuotationLineItem),
  };
}

/**
 * The temporary workspace contract supports presenting exactly one quotation. Zero quotations
 * is a normal, unambiguous case (no quotation yet). More than one is ambiguous under a future
 * multi-quotation-per-lead model (CRM-P6) and must not be resolved by silently picking
 * `quotations[0]` — the data is withheld (`quotation: null`, `quotationAmbiguous: true`)
 * rather than guessed.
 */
function resolveWorkspaceQuotation(
  quotations: WorkspaceLead["quotations"],
): { quotation: QuotationSummary | null; quotationSnapshotRevisions: number[]; quotationAmbiguous: boolean } {
  if (quotations.length === 0) {
    return { quotation: null, quotationSnapshotRevisions: [], quotationAmbiguous: false };
  }
  if (quotations.length > 1) {
    return { quotation: null, quotationSnapshotRevisions: [], quotationAmbiguous: true };
  }
  const sole = quotations[0];
  return {
    quotation: toQuotationSummary(sole),
    // DB-A corrections (independent review item 4): QuotationRevisionSnapshot no longer has
    // its own independent `leadId` FK — derived via the sole quotation's own `revisionSnapshots`
    // relation instead of the removed `Lead.quotationRevisionSnapshots`.
    quotationSnapshotRevisions: sole.revisionSnapshots.map((row) => row.revision),
    quotationAmbiguous: false,
  };
}

export function toWorkspace(lead: WorkspaceLead): LeadWorkspace {
  const base = toLead(lead);
  const { quotation, quotationSnapshotRevisions, quotationAmbiguous } = resolveWorkspaceQuotation(
    lead.quotations,
  );
  return {
    ...base,
    activities: lead.activities.map(toActivity),
    documents: lead.documents.map(toDocument),
    requirement: toRequirementView(lead.requirementRequests[0]),
    quotation,
    quotationSnapshotRevisions,
    quotationAmbiguous,
  };
}

export function viewerOpensInclude(userId: number) {
  return { opens: { where: { userId }, select: { userId: true } } } as const;
}

export function workspaceInclude(userId: number) {
  return {
    owner: { select: { id: true, name: true } },
    ...viewerOpensInclude(userId),
    activities: {
      include: {
        creator: { select: { id: true, name: true } },
        editor: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" as const },
    },
    documents: {
      include: { uploader: { select: { id: true, name: true } } },
      orderBy: { createdAt: "desc" as const },
    },
    requirementRequests: { orderBy: { createdAt: "desc" as const }, take: 1 },
    quotations: {
      select: {
        quotationNumber: true,
        revision: true,
        status: true,
        paymentTerms: true,
        deliveryTerms: true,
        warrantyTerms: true,
        validityDays: true,
        sentAt: true,
        releasedAt: true,
        outcomeAt: true,
        outcomeReason: true,
        updatedAt: true,
        currency: true,
        issuingEntityCode: true,
        taxPercent: true,
        taxAmount: true,
        subtotal: true,
        grandTotal: true,
        subtotalMinor: true,
        taxAmountMinor: true,
        grandTotalMinor: true,
        lineItems: { orderBy: { sortOrder: "asc" as const } },
        revisionSnapshots: {
          select: { revision: true },
          orderBy: { revision: "asc" as const },
        },
      },
    },
  };
}

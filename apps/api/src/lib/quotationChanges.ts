import type { Prisma, QuotationRevisionSnapshot } from "@prisma/client";
import {
  resolveMoney,
  roundMoney,
  type PublicUser,
  type QuotationChanges,
  type QuotationChangesLine,
  type QuotationChangesLineSnapshot,
  type QuotationChangesMoney,
  type QuotationChangesTerm,
} from "@testron/shared";
import { canAccessLead } from "./leadAccess.js";
import { findSoleQuotationForLead, MutationAuthorizationError } from "./mutationAuthorization.js";
import { prisma } from "./prisma.js";

export class QuotationChangesError extends Error {
  field?: string;
  status: number;

  constructor(message: string, options?: { field?: string; status?: number }) {
    super(message);
    this.name = "QuotationChangesError";
    this.field = options?.field;
    this.status = options?.status ?? 400;
  }
}

export function parseChangesToParam(raw: unknown): number {
  if (raw === undefined || raw === null || raw === "") {
    throw new QuotationChangesError("Choose a revision to compare.", { field: "to", status: 400 });
  }
  if (typeof raw !== "string" && typeof raw !== "number") {
    throw new QuotationChangesError("Choose a revision to compare.", { field: "to", status: 400 });
  }
  const value = typeof raw === "number" ? raw : Number(String(raw).trim());
  if (!Number.isInteger(value)) {
    throw new QuotationChangesError("Choose a revision to compare.", { field: "to", status: 400 });
  }
  if (value < 2) {
    throw new QuotationChangesError("Changes needs a previous revision.", { field: "to", status: 400 });
  }
  return value;
}

function asFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function lineKey(line: QuotationChangesLineSnapshot) {
  return `${line.sortOrder}\0${line.description}\0${line.hsnCode}\0${line.unit}`;
}

function linesEqual(from: QuotationChangesLineSnapshot, to: QuotationChangesLineSnapshot) {
  return (
    from.description === to.description &&
    from.material === to.material &&
    from.hsnCode === to.hsnCode &&
    from.unit === to.unit &&
    from.sortOrder === to.sortOrder &&
    roundMoney(from.qty) === roundMoney(to.qty) &&
    roundMoney(from.unitPrice) === roundMoney(to.unitPrice) &&
    roundMoney(from.lineTotal) === roundMoney(to.lineTotal)
  );
}

export function parseSnapshotLineItems(value: Prisma.JsonValue): QuotationChangesLineSnapshot[] {
  if (!Array.isArray(value)) {
    throw new QuotationChangesError("Could not load changes. Try again.", { status: 500 });
  }

  const lines: QuotationChangesLineSnapshot[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      throw new QuotationChangesError("Could not load changes. Try again.", { status: 500 });
    }
    const row = raw as Record<string, unknown>;
    const sortOrder = asFiniteNumber(row.sortOrder);
    const qty = asFiniteNumber(row.qty);
    const unitPrice = asFiniteNumber(row.unitPrice);
    const lineTotal = asFiniteNumber(row.lineTotal);
    if (sortOrder === null || qty === null || unitPrice === null || lineTotal === null) {
      throw new QuotationChangesError("Could not load changes. Try again.", { status: 500 });
    }
    if (typeof row.description !== "string" || typeof row.unit !== "string") {
      throw new QuotationChangesError("Could not load changes. Try again.", { status: 500 });
    }
    lines.push({
      sortOrder,
      description: row.description,
      material: typeof row.material === "string" ? row.material : "",
      hsnCode: typeof row.hsnCode === "string" ? row.hsnCode : "",
      qty,
      unit: row.unit,
      unitPrice: resolveMoney(unitPrice, asFiniteNumber(row.unitPriceMinor)),
      lineTotal: resolveMoney(lineTotal, asFiniteNumber(row.lineTotalMinor)),
    });
  }
  return lines;
}

export function diffQuotationSnapshots(from: QuotationRevisionSnapshot, to: QuotationRevisionSnapshot): {
  lines: QuotationChangesLine[];
  totals: QuotationChanges["totals"];
  terms: QuotationChangesTerm[];
} {
  let fromLines: QuotationChangesLineSnapshot[];
  let toLines: QuotationChangesLineSnapshot[];
  try {
    fromLines = parseSnapshotLineItems(from.lineItems);
    toLines = parseSnapshotLineItems(to.lineItems);
  } catch (cause) {
    if (cause instanceof QuotationChangesError) {
      throw cause;
    }
    throw new QuotationChangesError("Could not load changes. Try again.", { status: 500 });
  }

  const fromMap = new Map(fromLines.map((line) => [lineKey(line), line]));
  const toMap = new Map(toLines.map((line) => [lineKey(line), line]));
  const keys = [...new Set([...fromMap.keys(), ...toMap.keys()])].sort((a, b) => {
    const fromLine = fromMap.get(a);
    const toLine = toMap.get(a);
    const left = fromLine ?? toLine;
    const fromRight = fromMap.get(b);
    const toRight = toMap.get(b);
    const right = fromRight ?? toRight;
    const order = (left?.sortOrder ?? 0) - (right?.sortOrder ?? 0);
    if (order !== 0) {
      return order;
    }
    return a.localeCompare(b);
  });

  const lines: QuotationChangesLine[] = keys.map((key) => {
    const previous = fromMap.get(key) ?? null;
    const next = toMap.get(key) ?? null;
    if (previous && !next) {
      return { kind: "removed", from: previous, to: null };
    }
    if (!previous && next) {
      return { kind: "added", from: null, to: next };
    }
    if (previous && next && linesEqual(previous, next)) {
      return { kind: "unchanged", from: previous, to: next };
    }
    return { kind: "modified", from: previous, to: next };
  });

  const fromTotals = snapshotMoney(from);
  const toTotals = snapshotMoney(to);
  const sameCurrency = from.currency === to.currency;
  const totals = {
    from: fromTotals,
    to: toTotals,
    sameCurrency,
    grandTotalDelta: sameCurrency ? roundMoney(toTotals.grandTotal - fromTotals.grandTotal) : null,
  };

  const terms: QuotationChangesTerm[] = [];
  if (from.paymentTerms !== to.paymentTerms) {
    terms.push({ field: "paymentTerms", from: from.paymentTerms, to: to.paymentTerms });
  }
  if (from.deliveryTerms !== to.deliveryTerms) {
    terms.push({ field: "deliveryTerms", from: from.deliveryTerms, to: to.deliveryTerms });
  }
  if (from.warrantyTerms !== to.warrantyTerms) {
    terms.push({ field: "warrantyTerms", from: from.warrantyTerms, to: to.warrantyTerms });
  }
  if (from.validityDays !== to.validityDays) {
    terms.push({ field: "validityDays", from: from.validityDays, to: to.validityDays });
  }

  return { lines, totals, terms };
}

function snapshotMoney(row: QuotationRevisionSnapshot): QuotationChangesMoney {
  return {
    currency: row.currency,
    issuingEntityCode: row.issuingEntityCode,
    taxPercent: row.taxPercent,
    taxAmount: row.taxAmount != null ? resolveMoney(row.taxAmount, row.taxAmountMinor) : null,
    subtotal: resolveMoney(row.subtotal, row.subtotalMinor),
    grandTotal: resolveMoney(row.grandTotal, row.grandTotalMinor),
  };
}

async function latestQuoteDocumentId(leadId: number, revision: number) {
  const document = await prisma.leadDocument.findFirst({
    where: { leadId, documentType: "quote", quotationRevision: revision },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  return document?.id ?? null;
}

export async function getQuotationChanges(options: {
  leadId: number;
  toRaw: unknown;
  actor: PublicUser;
  activeEntityId: number;
}): Promise<QuotationChanges> {
  if (options.actor.role !== "super_admin") {
    const grant = await prisma.userModuleGrant.findUnique({
      where: { userId_module: { userId: options.actor.id, module: "quotations" } },
    });
    if (!grant) {
      throw new QuotationChangesError("You cannot view quotation changes.", {
        field: "module",
        status: 403,
      });
    }
  }

  const toRevision = parseChangesToParam(options.toRaw);

  const lead = await prisma.lead.findUnique({
    where: { id: options.leadId },
    select: { id: true, ownerId: true, entityId: true },
  });
  if (!lead) {
    throw new QuotationChangesError("Quotation not found", { field: "quotation", status: 404 });
  }
  if (lead.entityId !== options.activeEntityId) {
    throw new QuotationChangesError("Quotation not found", { field: "lead", status: 404 });
  }
  if (!canAccessLead(options.actor, lead, options.activeEntityId)) {
    throw new QuotationChangesError("Forbidden", { field: "lead", status: 403 });
  }

  let quotation;
  try {
    quotation = await findSoleQuotationForLead(prisma, options.leadId);
  } catch (cause) {
    if (cause instanceof MutationAuthorizationError) {
      throw new QuotationChangesError(cause.message, { field: "quotation", status: cause.status });
    }
    throw cause;
  }
  if (!quotation) {
    throw new QuotationChangesError("Quotation not found", { field: "quotation", status: 404 });
  }

  const toSnapshot = await prisma.quotationRevisionSnapshot.findUnique({
    where: { quotationId_revision: { quotationId: quotation.id, revision: toRevision } },
  });
  if (!toSnapshot) {
    throw new QuotationChangesError("That revision has no saved commercial snapshot.", {
      field: "to",
      status: 404,
    });
  }

  const previous = await prisma.quotationRevisionSnapshot.findFirst({
    where: { quotationId: quotation.id, revision: { lt: toRevision } },
    orderBy: { revision: "desc" },
  });
  if (!previous) {
    throw new QuotationChangesError("No previous revision to compare.", { field: "from", status: 404 });
  }

  const diff = diffQuotationSnapshots(previous, toSnapshot);
  const [fromDocumentId, toDocumentId] = await Promise.all([
    latestQuoteDocumentId(options.leadId, previous.revision),
    latestQuoteDocumentId(options.leadId, toRevision),
  ]);

  return {
    fromRevision: previous.revision,
    toRevision,
    fromDocumentId,
    toDocumentId,
    ...diff,
  };
}

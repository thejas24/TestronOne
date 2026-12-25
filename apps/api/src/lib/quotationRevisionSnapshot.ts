import type { Prisma, PrismaClient, QuotationLineItem } from "@prisma/client";
import { resolveMoney, toMinor, toMinorBigInt } from "@testron/shared";
import { prisma } from "./prisma.js";

type SnapshotClient = Pick<PrismaClient, "quotation" | "quotationRevisionSnapshot"> | Prisma.TransactionClient;

const SNAPSHOT_LINE_LIMIT = 100;

export class QuotationSnapshotError extends Error {
  constructor(message = "Could not save revision snapshot.") {
    super(message);
    this.name = "QuotationSnapshotError";
  }
}

function snapshotLineItems(rows: QuotationLineItem[]): Prisma.InputJsonValue {
  return rows.slice(0, SNAPSHOT_LINE_LIMIT).map((row) => ({
    sortOrder: row.sortOrder,
    description: row.description,
    material: row.material,
    hsnCode: row.hsnCode,
    qty: row.qty,
    unit: row.unit,
    unitPrice: resolveMoney(row.unitPrice, row.unitPriceMinor),
    lineTotal: resolveMoney(row.lineTotal, row.lineTotalMinor),
    unitPriceMinor: row.unitPriceMinor != null ? Number(row.unitPriceMinor) : toMinor(row.unitPrice),
    lineTotalMinor: row.lineTotalMinor != null ? Number(row.lineTotalMinor) : toMinor(row.lineTotal),
  }));
}

function snapshotTotals(row: {
  subtotal: number;
  grandTotal: number;
  taxAmount: number | null;
  subtotalMinor: bigint | null;
  grandTotalMinor: bigint | null;
  taxAmountMinor: bigint | null;
}) {
  const subtotal = resolveMoney(row.subtotal, row.subtotalMinor);
  const grandTotal = resolveMoney(row.grandTotal, row.grandTotalMinor);
  const taxAmount = row.taxAmount != null ? resolveMoney(row.taxAmount, row.taxAmountMinor) : null;
  return {
    subtotal,
    grandTotal,
    taxAmount,
    subtotalMinor: row.subtotalMinor ?? toMinorBigInt(subtotal),
    grandTotalMinor: row.grandTotalMinor ?? toMinorBigInt(grandTotal),
    taxAmountMinor: taxAmount != null ? (row.taxAmountMinor ?? toMinorBigInt(taxAmount)) : null,
  };
}

/**
 * CRM-P0-DB (DB-A, item 4): keyed by `quotationId`, not `leadId` — a Lead can have more than
 * one independent Quotation (CRM-P6), each with its own revision numbering; `leadId` alone
 * cannot tell two quotations' "revision 1" apart. See the schema comment on
 * `QuotationRevisionSnapshot.quotationId` for the full rationale.
 */
export async function quotationRevisionSnapshotExists(quotationId: number, revision: number) {
  const row = await prisma.quotationRevisionSnapshot.findUnique({
    where: { quotationId_revision: { quotationId, revision } },
    select: { id: true },
  });
  return row != null;
}

export async function deleteQuotationRevisionSnapshot(
  quotationId: number,
  revision: number,
  client: SnapshotClient = prisma,
) {
  await client.quotationRevisionSnapshot.deleteMany({
    where: { quotationId, revision },
  });
}

/**
 * Freeze commercial fields for this quotation's current revision. Upserts unique
 * (quotationId, revision). Accepts an optional transaction client (final-verification-
 * correction item 1) so the old `submitQuotation.ts` (removed in CHG-000072) can run this inside
 * the same authorized transaction as the release itself, rather than as a separate, earlier,
 * unguarded step.
 */
export async function freezeQuotationRevisionSnapshot(quotationId: number, client: SnapshotClient = prisma) {
  const quotation = await client.quotation.findUnique({
    where: { id: quotationId },
    include: { lineItems: { orderBy: { sortOrder: "asc" } } },
  });
  if (!quotation) {
    throw new QuotationSnapshotError("Quotation not found");
  }

  const totals = snapshotTotals(quotation);
  const data = {
    quotationNumber: quotation.quotationNumber,
    issuingEntityCode: quotation.issuingEntityCode,
    currency: quotation.currency,
    taxPercent: quotation.taxPercent,
    taxAmount: totals.taxAmount,
    subtotal: totals.subtotal,
    grandTotal: totals.grandTotal,
    subtotalMinor: totals.subtotalMinor,
    taxAmountMinor: totals.taxAmountMinor,
    grandTotalMinor: totals.grandTotalMinor,
    paymentTerms: quotation.paymentTerms,
    deliveryTerms: quotation.deliveryTerms,
    warrantyTerms: quotation.warrantyTerms,
    validityDays: quotation.validityDays,
    lineItems: snapshotLineItems(quotation.lineItems),
    releasedAt: quotation.releasedAt ?? new Date(),
  };

  try {
    await client.quotationRevisionSnapshot.upsert({
      where: { quotationId_revision: { quotationId: quotation.id, revision: quotation.revision } },
      create: {
        quotationId: quotation.id,
        revision: quotation.revision,
        ...data,
      },
      update: data,
    });
  } catch (cause) {
    console.error("Quotation revision snapshot upsert failed:", cause);
    throw new QuotationSnapshotError();
  }
}

import type { Prisma, QuotationLineItem } from "@prisma/client";
import { resolveMoney, toMinor, toMinorBigInt } from "@testron/shared";
import { prisma } from "./prisma.js";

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

export async function quotationRevisionSnapshotExists(leadId: number, revision: number) {
  const row = await prisma.quotationRevisionSnapshot.findUnique({
    where: { leadId_revision: { leadId, revision } },
    select: { id: true },
  });
  return row != null;
}

export async function deleteQuotationRevisionSnapshot(leadId: number, revision: number) {
  await prisma.quotationRevisionSnapshot.deleteMany({
    where: { leadId, revision },
  });
}

/** Freeze commercial fields for this quotation's current revision. Upserts unique (leadId, revision). */
export async function freezeQuotationRevisionSnapshot(quotationId: number) {
  const quotation = await prisma.quotation.findUnique({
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
    await prisma.quotationRevisionSnapshot.upsert({
      where: { leadId_revision: { leadId: quotation.leadId, revision: quotation.revision } },
      create: {
        leadId: quotation.leadId,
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

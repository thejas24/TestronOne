import { existsSync, writeFileSync } from "node:fs";
import { toMinorBigInt } from "@testron/shared";
import { prisma } from "./prisma.js";
import { sqliteSidecarPath } from "./sqliteSidecar.js";

/** One-time: backfill integer minor-unit columns from legacy float amounts. */
export async function migrateMoneyMinor() {
  const flagPath = sqliteSidecarPath(".money-minor-backfill");
  if (existsSync(flagPath)) {
    return;
  }

  const quotations = await prisma.quotation.findMany({
    select: {
      id: true,
      subtotal: true,
      taxAmount: true,
      grandTotal: true,
      subtotalMinor: true,
      taxAmountMinor: true,
      grandTotalMinor: true,
    },
  });

  for (const row of quotations) {
    const subtotalMinor = row.subtotalMinor ?? toMinorBigInt(row.subtotal);
    const taxAmountMinor =
      row.taxAmount != null ? (row.taxAmountMinor ?? toMinorBigInt(row.taxAmount)) : null;
    const grandTotalMinor = row.grandTotalMinor ?? toMinorBigInt(row.grandTotal);
    if (
      row.subtotalMinor === subtotalMinor &&
      row.taxAmountMinor === taxAmountMinor &&
      row.grandTotalMinor === grandTotalMinor
    ) {
      continue;
    }
    await prisma.quotation.update({
      where: { id: row.id },
      data: { subtotalMinor, taxAmountMinor, grandTotalMinor },
    });
  }

  const lineItems = await prisma.quotationLineItem.findMany({
    select: {
      id: true,
      unitPrice: true,
      lineTotal: true,
      unitPriceMinor: true,
      lineTotalMinor: true,
    },
  });

  for (const row of lineItems) {
    const unitPriceMinor = row.unitPriceMinor ?? toMinorBigInt(row.unitPrice);
    const lineTotalMinor = row.lineTotalMinor ?? toMinorBigInt(row.lineTotal);
    if (row.unitPriceMinor === unitPriceMinor && row.lineTotalMinor === lineTotalMinor) {
      continue;
    }
    await prisma.quotationLineItem.update({
      where: { id: row.id },
      data: { unitPriceMinor, lineTotalMinor },
    });
  }

  writeFileSync(flagPath, "done\n");
}

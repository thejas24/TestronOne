import { existsSync, writeFileSync } from "node:fs";
import {
  freezeQuotationRevisionSnapshot,
  quotationRevisionSnapshotExists,
} from "./quotationRevisionSnapshot.js";
import { prisma } from "./prisma.js";
import { sqliteSidecarPath } from "./sqliteSidecar.js";

const FREEZEABLE_STATUSES = ["released", "accepted", "rejected"] as const;

/** One-time: freeze live released/accepted/rejected quotes that never ran submit. Never freeze drafts. */
export async function migrateQuotationRevisionSnapshots() {
  const flagPath = sqliteSidecarPath(".quotation-revision-snapshot-backfill");
  if (existsSync(flagPath)) {
    return;
  }

  const quotations = await prisma.quotation.findMany({
    where: { status: { in: [...FREEZEABLE_STATUSES] } },
    select: { id: true, leadId: true, revision: true },
  });

  for (const row of quotations) {
    if (await quotationRevisionSnapshotExists(row.leadId, row.revision)) {
      continue;
    }
    await freezeQuotationRevisionSnapshot(row.id);
  }

  writeFileSync(flagPath, "done\n");
}

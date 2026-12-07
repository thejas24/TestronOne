import { isEntityCode } from "@testron/shared";
import { entityCodeById } from "./quotationDefaults.js";
import { ensureDraftQuotation } from "./quotationDraft.js";
import { prisma } from "./prisma.js";

/** Backfill draft quotations for leads already in Quotation before Phase 18 shipped. */
export async function migrateQuotationDrafts() {
  const leads = await prisma.lead.findMany({
    where: { status: "quotation" },
    include: { quotations: { select: { id: true } } },
  });

  let created = 0;
  for (const lead of leads) {
    if (lead.quotations.length > 0) {
      continue;
    }
    await ensureDraftQuotation(lead, lead.ownerId);
    created += 1;
  }

  const quotes = await prisma.quotation.findMany({
    where: { issuingEntityCode: "" },
    include: { lead: { select: { entityId: true } } },
  });
  let backfilled = 0;
  for (const quote of quotes) {
    if (quote.lead.entityId == null) {
      continue;
    }
    const code = entityCodeById(quote.lead.entityId);
    if (!isEntityCode(code)) {
      continue;
    }
    await prisma.quotation.update({
      where: { id: quote.id },
      data: { issuingEntityCode: code },
    });
    backfilled += 1;
  }

  if (created > 0 || backfilled > 0) {
    console.log(
      `Quotation drafts: created ${created}; backfilled issuing entity on ${backfilled}`,
    );
  }
}

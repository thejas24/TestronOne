import type { Prisma } from "@prisma/client";
import {
  QUOTATION_EXPIRY_WARNING_DAYS,
  daysUntilQuotationExpiry,
  type ExpiringQuotationReminder,
  type PublicUser,
} from "@testron/shared";
import { visibleLeadWhere } from "./leadAccess.js";
import { prisma } from "./prisma.js";

/**
 * SPEC-0005-ADD-002 Phase 6: expiring and expired quotations from the new tables. A quotation
 * counts while it waits for the customer: the quote is open with no answer, the lead is not closed,
 * and its issued revision has a valid-until date. Expiring soon is within
 * QUOTATION_EXPIRY_WARNING_DAYS, as before.
 */
export async function listExpiringQuotations(
  user: PublicUser,
  activeEntityId: number,
  now = new Date(),
): Promise<{ items: ExpiringQuotationReminder[]; expiringSoon: number; expired: number }> {
  const lead: Prisma.LeadWhereInput = { ...visibleLeadWhere(user, activeEntityId), status: { notIn: ["won", "lost"] } };
  const rows = await prisma.quoteRevision.findMany({
    where: { status: "issued", validUntil: { not: null }, quote: { status: "open", outcome: null, number: { not: null }, lead } },
    select: {
      revision: true,
      validUntil: true,
      quote: {
        select: {
          number: true,
          lead: { select: { id: true, leadNumber: true, customerName: true, companyName: true, owner: { select: { id: true, name: true } } } },
        },
      },
    },
  });
  const items: ExpiringQuotationReminder[] = [];
  let expiringSoon = 0;
  let expired = 0;
  for (const row of rows) {
    const expiresAt = row.validUntil!;
    const daysRemaining = daysUntilQuotationExpiry(expiresAt, now);
    if (daysRemaining > QUOTATION_EXPIRY_WARNING_DAYS) continue;
    if (daysRemaining < 0) expired += 1;
    else expiringSoon += 1;
    const l = row.quote.lead;
    items.push({
      leadId: l.id,
      leadNumber: l.leadNumber,
      customerName: l.customerName,
      companyName: l.companyName,
      quotationNumber: row.quote.number!,
      revision: row.revision,
      expiresAt: expiresAt.toISOString(),
      daysRemaining,
      owner: l.owner,
    });
  }
  items.sort((a, b) => a.daysRemaining - b.daysRemaining);
  return { items, expiringSoon, expired };
}

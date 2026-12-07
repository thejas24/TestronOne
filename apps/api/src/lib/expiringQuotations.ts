import type { Prisma } from "@prisma/client";
import {
  daysUntilQuotationExpiry,
  isExpiringQuotationStatus,
  quotationExpiresAt,
  quotationExpiryBucket,
  type ExpiringQuotationReminder,
  type PublicUser,
} from "@testron/shared";
import { visibleLeadWhere } from "./leadAccess.js";
import { prisma } from "./prisma.js";

type ExpiringRow = {
  id: number;
  leadNumber: string;
  customerName: string;
  companyName: string;
  owner: { id: number; name: string };
  quotations: Array<{
    quotationNumber: string;
    revision: number;
    status: string;
    validityDays: number;
    releasedAt: Date | null;
    sentAt: Date | null;
  }>;
};

export async function listExpiringQuotations(
  user: PublicUser,
  activeEntityId: number,
  now = new Date(),
): Promise<{ items: ExpiringQuotationReminder[]; expiringSoon: number; expired: number }> {
  const where: Prisma.LeadWhereInput = {
    ...visibleLeadWhere(user, activeEntityId),
    status: { notIn: ["won", "lost"] },
    quotations: {
      some: {
        status: "released",
      },
    },
  };

  const rows = await prisma.lead.findMany({
    where,
    select: {
      id: true,
      leadNumber: true,
      customerName: true,
      companyName: true,
      owner: { select: { id: true, name: true } },
      quotations: {
        select: {
          quotationNumber: true,
          revision: true,
          status: true,
          validityDays: true,
          releasedAt: true,
          sentAt: true,
        },
        take: 1,
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  const items: ExpiringQuotationReminder[] = [];
  let expiringSoon = 0;
  let expired = 0;

  for (const row of rows) {
    const quotation = row.quotations[0];
    if (!quotation || !isExpiringQuotationStatus(quotation.status)) {
      continue;
    }
    const bucket = quotationExpiryBucket(
      {
        validityDays: quotation.validityDays,
        releasedAt: quotation.releasedAt,
        sentAt: quotation.sentAt,
      },
      now,
    );
    if (bucket !== "expiring_soon" && bucket !== "expired") {
      continue;
    }
    const expiresAt = quotationExpiresAt({
      validityDays: quotation.validityDays,
      releasedAt: quotation.releasedAt,
      sentAt: quotation.sentAt,
    });
    if (!expiresAt) {
      continue;
    }
    if (bucket === "expired") {
      expired += 1;
    } else {
      expiringSoon += 1;
    }
    items.push({
      leadId: row.id,
      leadNumber: row.leadNumber,
      customerName: row.customerName,
      companyName: row.companyName,
      quotationNumber: quotation.quotationNumber,
      revision: quotation.revision,
      expiresAt: expiresAt.toISOString(),
      daysRemaining: daysUntilQuotationExpiry(expiresAt, now),
      owner: row.owner,
    });
  }

  items.sort((a, b) => a.daysRemaining - b.daysRemaining);

  return { items, expiringSoon, expired };
}

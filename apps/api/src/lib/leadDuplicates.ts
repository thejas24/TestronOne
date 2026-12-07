import type { LeadDuplicateMatch } from "@testron/shared";
import { prisma } from "./prisma.js";

export function normalizeLeadEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizeLeadPhone(phone: string): string {
  return phone.replace(/\D/g, "");
}

export function normalizeLeadCompany(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

type DuplicateInput = {
  email?: string;
  phone?: string;
  companyName?: string;
};

export async function findLeadDuplicates(
  entityId: number,
  input: DuplicateInput,
  excludeId?: number,
): Promise<LeadDuplicateMatch[]> {
  const email = input.email ? normalizeLeadEmail(input.email) : "";
  const phone = input.phone ? normalizeLeadPhone(input.phone) : "";
  const company = input.companyName ? normalizeLeadCompany(input.companyName) : "";

  if (!email && !phone && !company) {
    return [];
  }

  const candidates = await prisma.lead.findMany({
    where: {
      entityId,
      ...(excludeId ? { id: { not: excludeId } } : {}),
      OR: [
        ...(email ? [{ email: { contains: email.split("@")[0] ?? email } }] : []),
        ...(phone ? [{ phone: { contains: phone.slice(-7) } }] : []),
        ...(company ? [{ companyName: { contains: input.companyName!.trim() } }] : []),
      ],
    },
    select: {
      id: true,
      leadNumber: true,
      customerName: true,
      companyName: true,
      email: true,
      phone: true,
    },
    take: 50,
  });

  const matches = new Map<number, LeadDuplicateMatch>();

  for (const row of candidates) {
    const matchedOn: LeadDuplicateMatch["matchedOn"] = [];
    if (email && normalizeLeadEmail(row.email) === email) {
      matchedOn.push("email");
    }
    if (phone && normalizeLeadPhone(row.phone) === phone) {
      matchedOn.push("phone");
    }
    if (company && normalizeLeadCompany(row.companyName) === company) {
      matchedOn.push("company");
    }
    if (matchedOn.length === 0) {
      continue;
    }
    matches.set(row.id, {
      id: row.id,
      leadNumber: row.leadNumber,
      customerName: row.customerName,
      companyName: row.companyName,
      matchedOn,
    });
  }

  return [...matches.values()];
}

import type { Prisma, PrismaClient } from "@prisma/client";
import { MutationAuthorizationError } from "./mutationAuthorization.js";

/** SPEC-0017 Rule 016: the only categories this slice manages. Organisation-wide (entityId null). */
export const COMPANY_MASTER_CATEGORIES = ["industry", "companyClassification"] as const;
export type CompanyMasterCategory = (typeof COMPANY_MASTER_CATEGORIES)[number];

export function isCompanyMasterCategory(value: string): value is CompanyMasterCategory {
  return (COMPANY_MASTER_CATEGORIES as readonly string[]).includes(value);
}

type Client = Pick<PrismaClient, "masterList"> | Prisma.TransactionClient;

/**
 * A new or changed value must be an ACTIVE code in the list. Interim rule: while a category has
 * no values at all (not yet seeded by the owner-approved list), it is unrestricted, so
 * the screen is usable. An unchanged value already stored on the record is always accepted, so
 * a deactivated value never blocks editing other fields.
 */
export async function assertMasterCode(
  tx: Client,
  category: CompanyMasterCategory,
  value: string,
  field: string,
  current?: string,
): Promise<void> {
  if (!value || value === current) return;
  const rows = await tx.masterList.findMany({ where: { category, entityId: null }, select: { code: true, active: true } });
  if (rows.length === 0) return;
  if (!rows.some((row) => row.active && row.code === value)) {
    throw new MutationAuthorizationError(`"${value}" is not an active ${category === "industry" ? "industry" : "classification"} value`, 400, field);
  }
}

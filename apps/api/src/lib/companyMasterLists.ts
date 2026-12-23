import type { Prisma, PrismaClient } from "@prisma/client";
import { LOST_REASON_LABELS, findCountry, isLostReason } from "@testron/shared";
import { MutationAuthorizationError } from "./mutationAuthorization.js";

/** SPEC-0017 Rule 016: the only categories this slice manages. Organisation-wide (entityId null). */
export const COMPANY_MASTER_CATEGORIES = ["industry", "companyClassification", "registrationType"] as const;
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
    throw new MutationAuthorizationError(`"${value}" is not an active ${category === "industry" ? "industry" : category === "registrationType" ? "registration type" : "classification"} value`, 400, field);
  }
}

/**
 * SPEC-0019-ADD-001 R3: the label of an ACTIVE lost reason, or null when the code may not be used.
 * While the lostReason list has no rows yet, the five built-in reasons apply.
 */
export async function lostReasonLabel(tx: Client, code: string): Promise<string | null> {
  if (!code) return null;
  const rows = await tx.masterList.findMany({ where: { category: "lostReason", entityId: null }, select: { code: true, label: true, active: true } });
  if (rows.length === 0) return isLostReason(code) ? LOST_REASON_LABELS[code] : null;
  return rows.find((row) => row.active && row.code === code)?.label ?? null;
}

/**
 * SPEC-0019-ADD-001 R2: a lead source must be an ACTIVE leadSource value. Empty is allowed, and an
 * unchanged stored value is always accepted (R1). While the list is empty any value is refused
 * except empty, so no free text slips in before the list is seeded.
 */
export async function assertLeadSource(tx: Client, value: string, current?: string): Promise<void> {
  if (!value || value === current) return;
  const row = await tx.masterList.findFirst({ where: { category: "leadSource", entityId: null, code: value, active: true } });
  if (!row) throw new MutationAuthorizationError(`"${value}" is not an active lead source`, 400, "source");
}

/**
 * SPEC-0019-ADD-001 R4: a staff-entered country must be in the fixed list; it is stored as the
 * list's display name. An unchanged stored value is always accepted, so old free-text records stay editable.
 */
export function canonicalCountry(value: string, current?: string): string {
  if (current !== undefined && value === current) return value;
  const country = findCountry(value);
  if (!country) throw new MutationAuthorizationError(`"${value.slice(0, 60)}" is not in the country list. Choose a country from the list.`, 400, "country");
  return country.name;
}

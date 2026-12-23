import type { Prisma } from "@prisma/client";
import { REG_NUMBER_MAX, checkRegNumber, normaliseRegNumber } from "@testron/shared";
import { z } from "zod";
import { assertMasterCode } from "./companyMasterLists.js";
import { MutationAuthorizationError } from "./mutationAuthorization.js";

/**
 * SPEC-0017-ADD-004: company tax and registration numbers, kept in the existing
 * CompanyTaxRegistration table (no schema change). The type is an active registrationType code
 * (SPEC-0019-ADD-002); built-in types have their format checked (shared registrations.ts).
 */
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date such as 2027-03-31").refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00.000Z`)), "Use a real date");
export const registrationSchema = z.object({
  type: z.string().trim().min(1, "Choose a type").max(40),
  number: z.string().trim().min(1, "Enter the number").max(REG_NUMBER_MAX),
  expiresAt: z.union([day, z.literal(""), z.null()]).optional(),
});
export type RegistrationInput = z.infer<typeof registrationSchema>;

type Stored = { id: number; type: string; number: string; country: string; expiresAt: Date | null };

const dayOf = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);
export const registrationView = (r: Stored) => ({ id: r.id, type: r.type, number: r.number, country: r.country, expiresAt: dayOf(r.expiresAt) });
/** What the audit row keeps, so a removed number stays in the company history. */
export const registrationAudit = (r: { type: string; number: string; expiresAt: Date | string | null }) => ({
  type: r.type, number: r.number, expiresAt: r.expiresAt instanceof Date ? dayOf(r.expiresAt) : r.expiresAt ?? null,
});

async function typeCountry(tx: Prisma.TransactionClient, type: string): Promise<string> {
  const row = await tx.masterList.findFirst({ where: { category: "registrationType", code: type, entityId: null }, select: { metadata: true } });
  const m = row?.metadata;
  return m && typeof m === "object" && !Array.isArray(m) && typeof m.country === "string" ? m.country : "";
}

/**
 * Checks one number before it is written: an active type (an unchanged stored type is kept), the
 * format (an unchanged stored number is kept, so a later format rule never blocks editing the
 * expiry), and no second copy of the same type and number on this company.
 */
export async function prepareRegistration(
  tx: Prisma.TransactionClient,
  opts: { companyCountry: string; input: RegistrationInput; siblings: ReadonlyArray<{ id?: number; type: string; number: string }>; existing?: Stored; field?: string },
) {
  const { input, existing } = opts;
  const field = opts.field ?? "";
  await assertMasterCode(tx, "registrationType", input.type, `${field}type`, existing?.type);
  const unchanged = existing && existing.type === input.type && existing.number === input.number;
  if (!unchanged) {
    const problem = checkRegNumber(input.type, input.number);
    if (problem) throw new MutationAuthorizationError(problem, 400, `${field}number`);
  }
  const key = normaliseRegNumber(input.number);
  if (opts.siblings.some((s) => s.id !== existing?.id && s.type === input.type && normaliseRegNumber(s.number) === key)) {
    throw new MutationAuthorizationError("This number is already on this company.", 400, `${field}number`);
  }
  return {
    type: input.type,
    number: input.number,
    country: (await typeCountry(tx, input.type)) || opts.companyCountry,
    expiresAt: input.expiresAt ? new Date(`${input.expiresAt}T00:00:00.000Z`) : null,
  };
}

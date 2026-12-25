/**
 * SPEC-0019-ADD-006 / SPEC-0005-ADD-004: exchange rates per entity. A rate reads
 * "1 currency = rate base currency" (decimal text). An entity quotes in its base currency and in
 * every currency it has an active rate for.
 */
import type { Prisma, PrismaClient } from "@prisma/client";
import type { QuoteFx } from "@testron/shared/quotation";

type Db = PrismaClient | Prisma.TransactionClient;

/** The active rate of a currency for the entity, or null. */
export async function activeRate(db: Db, entityId: number, currency: string): Promise<{ rate: string; updatedAt: Date } | null> {
  const row = await db.exchangeRate.findUnique({ where: { entityId_currency: { entityId, currency } }, select: { rate: true, active: true, updatedAt: true } });
  return row && row.active ? { rate: row.rate, updatedAt: row.updatedAt } : null;
}

/** The currencies the entity can quote in: its base currency first, then those with an active rate. */
export async function quoteCurrencies(db: Db, entityId: number, base: string): Promise<string[]> {
  const rows = await db.exchangeRate.findMany({ where: { entityId, active: true }, select: { currency: true }, orderBy: { currency: "asc" } });
  return [base, ...rows.map((r) => r.currency).filter((c) => c !== base)];
}

/** The entity's base currency, or null when none is set. */
export async function baseCurrencyOf(db: Db, entityId: number): Promise<string | null> {
  const config = await db.entityConfiguration.findUnique({ where: { entityId }, select: { baseCurrency: true } });
  return config?.baseCurrency ?? null;
}

/** The quote currency against the base currency, as a revision stores it (null for an old revision with no base currency). */
export function fxOf(revision: { currency: string; baseCurrency?: string | null; exchangeRate?: string | null }): QuoteFx | null {
  if (!revision.baseCurrency) return null;
  return { base: revision.baseCurrency, currency: revision.currency, rate: revision.currency === revision.baseCurrency ? null : (revision.exchangeRate ?? null) };
}

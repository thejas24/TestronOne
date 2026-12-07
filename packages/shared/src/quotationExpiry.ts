export const QUOTATION_EXPIRY_WARNING_DAYS = 7;

export type QuotationValidityInput = {
  validityDays: number;
  releasedAt?: string | Date | null;
  sentAt?: string | Date | null;
};

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function toDate(value: string | Date | null | undefined): Date | null {
  if (!value) {
    return null;
  }
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function quotationSentAt(input: QuotationValidityInput): Date | null {
  return toDate(input.sentAt) ?? toDate(input.releasedAt);
}

export function quotationExpiresAt(input: QuotationValidityInput): Date | null {
  const sent = quotationSentAt(input);
  if (!sent || !Number.isFinite(input.validityDays) || input.validityDays < 1) {
    return null;
  }
  const expires = new Date(sent);
  expires.setUTCDate(expires.getUTCDate() + Math.trunc(input.validityDays));
  return expires;
}

export function daysUntilQuotationExpiry(expiresAt: Date, now = new Date()): number {
  return Math.ceil((expiresAt.getTime() - now.getTime()) / MS_PER_DAY);
}

export function isExpiringQuotationStatus(status: string): boolean {
  return status === "released";
}

export function quotationExpiryBucket(
  input: QuotationValidityInput,
  now = new Date(),
): "active" | "expiring_soon" | "expired" | null {
  const expiresAt = quotationExpiresAt(input);
  if (!expiresAt) {
    return null;
  }
  const daysRemaining = daysUntilQuotationExpiry(expiresAt, now);
  if (daysRemaining < 0) {
    return "expired";
  }
  if (daysRemaining <= QUOTATION_EXPIRY_WARNING_DAYS) {
    return "expiring_soon";
  }
  return "active";
}

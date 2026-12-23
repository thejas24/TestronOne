/**
 * SPEC-0017-ADD-004: company tax and registration numbers. The type is a registrationType code
 * from the Masters list (SPEC-0019-ADD-002). Formats are checked only for built-in codes whose
 * format is certain; every other type, including ones admins add, is free text.
 */

/** For checks and duplicate matching only: upper case, without spaces, hyphens, dots or slashes. */
export function normaliseRegNumber(value: string): string {
  return value.toUpperCase().replace(/[\s\-./]/g, "");
}

export const REG_NUMBER_MAX = 50;

const REG_FORMATS: Record<string, { pattern: RegExp; message: string }> = {
  uae_trn: { pattern: /^\d{15}$/, message: "A UAE TRN is 15 digits." },
  in_gstin: { pattern: /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, message: "A GSTIN is 15 characters, for example 27AAPFU0939F1ZV." },
  in_pan: { pattern: /^[A-Z]{5}\d{4}[A-Z]$/, message: "A PAN is 10 characters: 5 letters, 4 digits, 1 letter." },
  in_cin: { pattern: /^[LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}$/, message: "A CIN is 21 characters, for example U74999MH2015PTC123456." },
  sa_vat: { pattern: /^3\d{13}3$/, message: "A Saudi VAT number is 15 digits that start and end with 3." },
};

/** An error message when the number does not fit the type, else null. */
export function checkRegNumber(type: string, number: string): string | null {
  const trimmed = number.trim();
  if (!trimmed) return "Enter the number.";
  if (trimmed.length > REG_NUMBER_MAX) return `Use at most ${REG_NUMBER_MAX} characters.`;
  const format = REG_FORMATS[type];
  if (format && !format.pattern.test(normaliseRegNumber(trimmed))) return format.message;
  return null;
}

/** The registrationType values that apply to a company in this country: the country's own first, then any-country ones. */
export function registrationTypesFor<T extends { country?: string; sortOrder: number }>(values: readonly T[], country: string): T[] {
  const own = values.filter((v) => country !== "" && v.country === country);
  const any = values.filter((v) => !v.country);
  return [...own, ...any];
}

export type CompanyRegistrationInput = { type: string; number: string; expiresAt?: string | null };

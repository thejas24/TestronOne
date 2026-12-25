import { isTwoDecimalCurrency } from "./quotation/fx.js";

/**
 * SPEC-0004-ADD-006 / SPEC-0017-ADD-005: the deal value asked when a lead is marked Won
 * (required) or Lost (optional), and the company "Business With Us" summary.
 *
 * Values are kept as whole minor units (fils / paise / cents, two decimals). Totals are only
 * ever per currency, never converted or added across currencies (SPEC-0004-RULE-009, P0-R05);
 * SPEC-0005-ADD-004 adds a base-currency equivalent at a quotation's frozen rate.
 */

/** The currencies offered first; SPEC-0005-ADD-004 accepts any ISO 4217 code. */
export const DEAL_CURRENCIES = ["AED", "INR", "USD", "EUR", "GBP", "CAD", "SAR", "OMR", "QAR"] as const;
export type DealCurrency = string;

const ISO_CURRENCIES: ReadonlySet<string> = new Set(
  typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("currency").map((c) => c.toUpperCase()) : DEAL_CURRENCIES,
);

/**
 * An upper-case ISO 4217 code with 2 decimals (values are kept in hundredths). The currencies
 * offered first stay accepted as before, OMR included.
 */
export function isDealCurrency(value: unknown): value is DealCurrency {
  if (typeof value !== "string") return false;
  if ((DEAL_CURRENCIES as readonly string[]).includes(value)) return true;
  return ISO_CURRENCIES.has(value) && isTwoDecimalCurrency(value);
}

/** 999,999,999,999.99 in minor units; still well inside a safe JavaScript integer. */
export const DEAL_VALUE_MAX_MINOR = 99_999_999_999_999;

export type DealValueParse = { ok: true; minor: number } | { ok: false; error: string };

/**
 * Parses a typed amount such as "125000", "125,000.5" or "125000.50" into minor units.
 * Commas and spaces are allowed as thousands separators; at most two decimals; never negative.
 */
export function parseDealValue(input: string): DealValueParse {
  const text = input.trim().replace(/[,\s]/g, "");
  if (text === "") return { ok: false, error: "Enter the deal value." };
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!m) return { ok: false, error: "Enter an amount such as 125000 or 125000.50 (up to 2 decimals)." };
  const whole = m[1]!.replace(/^0+(?=\d)/, "");
  if (whole.length > 12) return { ok: false, error: "The deal value is too large." };
  const minor = Number(whole) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
  if (minor > DEAL_VALUE_MAX_MINOR) return { ok: false, error: "The deal value is too large." };
  return { ok: true, minor };
}

/** Minor units → "125000.50", for prefilling an input box. */
export function minorToInput(minor: number): string {
  const whole = Math.floor(minor / 100);
  const frac = String(minor % 100).padStart(2, "0");
  return `${whole}.${frac}`;
}

/** Minor units → "AED 125,000.50" (grouped, always two decimals, code first). */
export function formatDealValue(minor: number, currency: string): string {
  const whole = Math.floor(minor / 100).toLocaleString("en-US");
  const frac = String(minor % 100).padStart(2, "0");
  return `${currency} ${whole}.${frac}`;
}

export type CurrencyTotal = { currency: string; amountMinor: number; deals: number };

/** SPEC-0017-ADD-005: GET /api/companies/:id/business. Counts only the leads the user may see. */
export type CompanyBusiness = {
  open: number;
  won: number;
  lost: number;
  /** won / (won + lost), 0..1; null while no deal is closed. */
  winRate: number | null;
  revenueWon: CurrencyTotal[];
  valueLost: CurrencyTotal[];
  wonWithoutValue: number;
  lostWithoutValue: number;
  /** True when the user sees only their own leads (Sales), so the figures may be partial. */
  ownLeadsOnly: boolean;
};

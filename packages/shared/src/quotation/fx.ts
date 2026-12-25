/**
 * SPEC-0005-ADD-004: a quotation in a currency other than its entity's base currency.
 *
 * A rate is "1 unit of the quote currency = rate units of the base currency" (1 USD = 3.6725 AED),
 * kept as decimal text so no float error creeps in. Amounts are integer minor units (2 decimal
 * places, like the rest of the quotation code). Rounding is half up, once per conversion.
 */
import { parseDecimal, roundDiv, toMinor } from "./decimal.js";

/** The quote's currency against its entity's base currency. `rate` is null when none is set yet. */
export type QuoteFx = { base: string; currency: string; rate: string | null };

/** Most decimal places a rate may have. */
export const RATE_MAX_DECIMALS = 6;

/** A valid rate as tidy text ("3.6725"), or null when the text is not a positive number with at most 6 decimals. */
export function normalizeRate(value: unknown): string | null {
  const text = String(value ?? "").trim().replace(/,/g, "");
  if (!/^\d+(\.\d+)?$/.test(text)) return null;
  const d = parseDecimal(text);
  if (!d || d.units <= 0n || d.scale > RATE_MAX_DECIMALS) return null;
  const [whole = "0", frac = ""] = text.split(".");
  const tidyFrac = frac.replace(/0+$/, "");
  return `${BigInt(whole).toString()}${tidyFrac ? `.${tidyFrac}` : ""}`;
}

/** True when the quote is in a currency other than the base, so a rate is needed. */
export function isForeign(fx: QuoteFx | null | undefined): fx is QuoteFx {
  return !!fx && fx.currency.toUpperCase() !== fx.base.toUpperCase();
}

/** Base-currency minor units → quote-currency minor units (÷ rate). */
export function fromBaseMinor(baseMinor: number, rate: string): number {
  const r = parseDecimal(rate);
  if (!r || r.units <= 0n) throw new Error("fromBaseMinor needs a positive rate.");
  return Number(roundDiv(BigInt(baseMinor) * 10n ** BigInt(r.scale), r.units));
}

/** Quote-currency minor units → base-currency minor units (× rate). */
export function toBaseMinor(quoteMinor: number, rate: string): number {
  const r = parseDecimal(rate);
  if (!r || r.units <= 0n) throw new Error("toBaseMinor needs a positive rate.");
  return Number(roundDiv(BigInt(quoteMinor) * r.units, 10n ** BigInt(r.scale)));
}

/** A base-currency amount in major units as text ("1250.5") → the quote-currency amount as text with 2 decimals. */
export function fromBaseText(baseAmount: unknown, rate: string): string {
  const minor = fromBaseMinor(toMinor(baseAmount), rate);
  const neg = minor < 0;
  const abs = Math.abs(minor);
  return `${neg ? "-" : ""}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

/**
 * The selling rate of a catalogue product in the quote currency: its own rate in that currency
 * when one is set (wins), else its base-currency rate converted. `converted` says which.
 */
export function productRateIn(prices: Record<string, number> | undefined, fx: QuoteFx): { rate: string; converted: boolean } | null {
  const own = prices?.[fx.currency];
  if (typeof own === "number" && Number.isFinite(own) && own >= 0) return { rate: String(own), converted: false };
  const base = prices?.[fx.base];
  if (isForeign(fx) && fx.rate && typeof base === "number" && Number.isFinite(base) && base >= 0) return { rate: fromBaseText(String(base), fx.rate), converted: true };
  return null;
}

/**
 * ISO 4217 currencies whose minor unit is not 1/100 (JPY has none, OMR and KWD have 1/1000).
 * All quotation money is held in hundredths, so these cannot be quoted or used for deals.
 */
const NOT_TWO_DECIMAL = new Set([
  "BIF", "CLP", "DJF", "GNF", "ISK", "JPY", "KMF", "KRW", "PYG", "RWF", "UGX", "UYI", "VND", "VUV", "XAF", "XOF", "XPF",
  "BHD", "IQD", "JOD", "KWD", "LYD", "OMR", "TND", "CLF", "UYW", "MGA", "MRU",
]);

/** True when the currency's amounts have exactly 2 decimals (USD, AED, INR), so the quotation can hold them. */
export function isTwoDecimalCurrency(code: string): boolean {
  return /^[A-Z]{3}$/.test(code) && !NOT_TWO_DECIMAL.has(code);
}

/** An amount typed in one currency ("1250.50") → the same value in another, through the base currency. */
export function convertAmountText(amount: string, from: QuoteFx, to: QuoteFx): string {
  const text = String(amount ?? "").trim();
  if (!text || !/^-?[\d,]+(\.\d+)?$/.test(text)) return amount;
  let minor = toMinor(text);
  if (isForeign(from)) {
    if (!from.rate) throw new Error("convertAmountText needs the old rate.");
    minor = toBaseMinor(minor, from.rate);
  }
  if (isForeign(to)) {
    if (!to.rate) throw new Error("convertAmountText needs the new rate.");
    minor = fromBaseMinor(minor, to.rate);
  }
  const neg = minor < 0;
  const abs = Math.abs(minor);
  return `${neg ? "-" : ""}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

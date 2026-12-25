/**
 * SPEC-0005-ADD-002: exact money arithmetic for quotations. Amounts are integer minor units
 * (paise, fils, cents). The POC multiplied floats and rounded afterwards; here decimal text is
 * read digit by digit, so 5600 × 3.15 is exactly 17,640.00 and no float error can creep in.
 */

/** A decimal number as an integer and a count of decimal places: 3.15 is { units: 315n, scale: 2 }. */
export type Decimal = { units: bigint; scale: number };

const LEADING_NUMBER = /^\s*([+-]?)(\d*)(?:\.(\d*))?/;

/**
 * Reads the number at the start of `value` the way the POC's `parseFloat(text without commas)`
 * did ("1,250.5 kg" is 1250.5, "abc" is null), but exactly. Exponents are not read.
 */
export function parseDecimal(value: unknown): Decimal | null {
  const text = String(value ?? "").replace(/,/g, "");
  const m = LEADING_NUMBER.exec(text);
  if (!m) return null;
  const whole = m[2] ?? "";
  const frac = m[3] ?? "";
  if (!whole && !frac) return null;
  const units = BigInt((whole || "0") + frac);
  return { units: m[1] === "-" ? -units : units, scale: frac.length };
}

const TEN = 10n;
const pow10 = (n: number): bigint => TEN ** BigInt(n);

/** floor(n / d) for any signs, with d > 0. */
function floorDiv(n: bigint, d: bigint): bigint {
  const q = n / d;
  return n % d !== 0n && n < 0n ? q - 1n : q;
}

/** n / d rounded half up (towards +∞), as JavaScript's Math.round does. d must be > 0. */
export function roundDiv(n: bigint, d: bigint): bigint {
  return floorDiv(2n * n + d, 2n * d);
}

/** Minor units of a decimal text (2 decimal places), or 0 when it is not a number. */
export function toMinor(value: unknown): number {
  const d = parseDecimal(value);
  if (!d) return 0;
  return Number(roundDiv(d.units * 100n, pow10(d.scale)));
}

/** quantity × rate in minor units, rounded half up once at the end. Either side may have decimals. */
export function lineAmountMinor(qty: unknown, rate: unknown): number {
  const q = parseDecimal(qty);
  const r = parseDecimal(rate);
  if (!q || !r) return 0;
  return Number(roundDiv(q.units * r.units * 100n, pow10(q.scale + r.scale)));
}

/** amount × percent ÷ 100, rounded half up. `percent` may have decimals ("2.5"). */
export function percentOfMinor(amountMinor: number, percent: unknown): number {
  const p = parseDecimal(percent);
  if (!p) return 0;
  return Number(roundDiv(BigInt(amountMinor) * p.units, 100n * pow10(p.scale)));
}

/** The decimal as a JavaScript number, for clamping and display only, never for money. */
export function decimalToNumber(d: Decimal | null): number {
  return d ? Number(d.units) / 10 ** d.scale : 0;
}

/** True when the text holds a number. Blank text is "no rate yet", not zero. */
export function isBlank(value: unknown): boolean {
  return String(value ?? "").trim() === "";
}

/** "1,23,456.70" for INR (Indian grouping), "123,456.70" otherwise. */
export function formatMinor(minor: number, currency: string): string {
  const neg = minor < 0;
  const abs = Math.abs(minor);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, "0");
  const grouped = currency === "INR" ? indianGroup(String(whole)) : String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${neg ? "-" : ""}${grouped}.${frac}`;
}

function indianGroup(digits: string): string {
  if (digits.length <= 3) return digits;
  const last = digits.slice(-3);
  const rest = digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  return `${rest},${last}`;
}

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve",
  "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function belowThousand(n: number): string {
  const parts: string[] = [];
  const h = Math.floor(n / 100);
  const r = n % 100;
  if (h) parts.push(`${ONES[h]} Hundred`);
  if (r >= 20) parts.push(TENS[Math.floor(r / 10)] + (r % 10 ? ` ${ONES[r % 10]}` : ""));
  else if (r) parts.push(ONES[r] ?? "");
  return parts.join(" ");
}

/** Whole number in words: Indian (lakh, crore) or international (thousand, million, billion). */
export function wholeInWords(n: number, indian: boolean): string {
  if (!Number.isSafeInteger(n) || n < 0) throw new Error("wholeInWords needs a non-negative whole number.");
  if (n === 0) return "Zero";
  const parts: string[] = [];
  if (indian) {
    // Crore can repeat for very large amounts: 1,00,00,00,000 is "One Hundred Crore".
    const crore = Math.floor(n / 10_000_000);
    let rest = n % 10_000_000;
    if (crore) parts.push(`${wholeInWords(crore, true)} Crore`);
    const lakh = Math.floor(rest / 100_000);
    rest %= 100_000;
    if (lakh) parts.push(`${belowThousand(lakh)} Lakh`);
    const thousand = Math.floor(rest / 1000);
    rest %= 1000;
    if (thousand) parts.push(`${belowThousand(thousand)} Thousand`);
    if (rest) parts.push(belowThousand(rest));
  } else {
    const scales: Array<[number, string]> = [[1_000_000_000, "Billion"], [1_000_000, "Million"], [1000, "Thousand"]];
    let rest = n;
    for (const [size, name] of scales) {
      const count = Math.floor(rest / size);
      rest %= size;
      if (count) parts.push(`${count >= 1000 ? wholeInWords(count, false) : belowThousand(count)} ${name}`);
    }
    if (rest) parts.push(belowThousand(rest));
  }
  return parts.join(" ");
}

/** Currency names used in "amount in words". Wording to be confirmed by the owner. */
export const CURRENCY_WORDS: Record<string, { major: string; minor: string; indian: boolean }> = {
  INR: { major: "Rupees", minor: "Paise", indian: true },
  AED: { major: "UAE Dirhams", minor: "Fils", indian: false },
  USD: { major: "US Dollars", minor: "Cents", indian: false },
  EUR: { major: "Euros", minor: "Cents", indian: false },
  SAR: { major: "Saudi Riyals", minor: "Halalas", indian: false },
  GBP: { major: "Pounds Sterling", minor: "Pence", indian: false },
  CAD: { major: "Canadian Dollars", minor: "Cents", indian: false },
  QAR: { major: "Qatari Riyals", minor: "Dirhams", indian: false },
  AUD: { major: "Australian Dollars", minor: "Cents", indian: false },
  SGD: { major: "Singapore Dollars", minor: "Cents", indian: false },
  CHF: { major: "Swiss Francs", minor: "Centimes", indian: false },
};

/** "Rupees Thirty Five Lakh Only", "US Dollars One Thousand and Cents Fifty Only". */
export function amountInWords(minor: number, currency: string): string {
  if (!Number.isSafeInteger(minor) || minor < 0) throw new Error("amountInWords needs a non-negative amount in minor units.");
  const words = CURRENCY_WORDS[currency] ?? { major: currency, minor: "Hundredths", indian: false };
  const whole = Math.floor(minor / 100);
  const frac = minor % 100;
  const main = `${words.major} ${wholeInWords(whole, words.indian)}`;
  return frac ? `${main} and ${words.minor} ${wholeInWords(frac, false)} Only` : `${main} Only`;
}

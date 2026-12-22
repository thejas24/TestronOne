/**
 * SPEC-0017 Rule 012: duplicate-company detection. Pure functions, no database access.
 * Warnings only: nothing here blocks, merges or links a company.
 */
/** The single central threshold (owner decision 2026-12-22). Change it here only. */
export const FUZZY_NAME_THRESHOLD = 0.85;
/** Cores shorter than this are compared exactly only, so short names do not flood users. */
export const FUZZY_MIN_CORE_LENGTH = 4;

/** Equivalent legal-suffix spellings mapped to one canonical token (after dots are removed). */
const LEGAL_FORMS: Record<string, string> = {
  llc: "llc", ltd: "ltd", limited: "ltd", inc: "inc", incorporated: "inc", corp: "corp", corporation: "corp",
  co: "co", company: "co", fze: "fze", fzco: "fzco", fzc: "fzc", pvt: "pvt", private: "pvt", pte: "pte",
  gmbh: "gmbh", plc: "plc", llp: "llp", sa: "sa", bv: "bv", nv: "nv", ag: "ag", lp: "lp",
};

export interface NormalizedName {
  /** Name without trailing legal-form tokens. */
  core: string;
  /** Canonical legal-form tokens, in order. */
  forms: string[];
  /** core + forms, the "normalised name" used for the STRONG test. */
  full: string;
}

export function normalizeCompanyName(raw: string): NormalizedName {
  const cleaned = raw
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[.'’`]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
  const tokens = cleaned ? cleaned.split(" ") : [];
  const forms: string[] = [];
  while (tokens.length > 1 && LEGAL_FORMS[tokens[tokens.length - 1]!]) {
    forms.unshift(LEGAL_FORMS[tokens.pop()!]!);
  }
  const core = tokens.join(" ");
  return { core, forms, full: [core, ...forms].join(" ").trim() };
}

export function normalizeCountry(raw: string): string {
  return raw.toLowerCase().replace(/\s+/g, " ").trim();
}

/** Website host without protocol, www, port, path. Empty when not parseable. */
export function websiteDomain(raw: string): string {
  const value = raw.trim().toLowerCase();
  if (!value) return "";
  const host = value.replace(/^[a-z][a-z0-9+.-]*:\/\//, "").split(/[/?#]/)[0]!.replace(/:\d+$/, "").replace(/^www\./, "");
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) ? host : "";
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const cur = [i];
    for (let j = 1; j <= b.length; j += 1) {
      cur[j] = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length]!;
}

/** 1 minus edit distance over the longer length: 1 is identical, 0 is nothing in common. */
export function similarity(a: string, b: string): number {
  const longest = Math.max(a.length, b.length);
  return longest === 0 ? 1 : 1 - levenshtein(a, b) / longest;
}

export interface MatchSubject {
  legalName: string;
  country: string;
  website?: string;
}
export interface MatchResult {
  tier: "strong" | "possible";
  reasons: string[];
}

/** Classifies one existing company against a candidate. Null means no match. */
export function classifyMatch(candidate: MatchSubject, existing: MatchSubject, threshold = FUZZY_NAME_THRESHOLD): MatchResult | null {
  const a = normalizeCompanyName(candidate.legalName);
  const b = normalizeCompanyName(existing.legalName);
  const sameCountry = normalizeCountry(candidate.country) === normalizeCountry(existing.country);
  const bothCountries = !!normalizeCountry(candidate.country) && !!normalizeCountry(existing.country);
  if (!a.core || !b.core) return null;

  if (a.full === b.full && sameCountry) {
    return { tier: "strong", reasons: ["Same name and country"] };
  }
  const reasons: string[] = [];
  if (a.core === b.core && a.full !== b.full) reasons.push("Same name with a different legal structure");
  else if (a.full === b.full && !sameCountry) reasons.push("Same name in a different country");
  const domainA = websiteDomain(candidate.website ?? "");
  if (domainA && domainA === websiteDomain(existing.website ?? "")) reasons.push("Same website domain");
  if (
    reasons.length === 0 &&
    a.core.length >= FUZZY_MIN_CORE_LENGTH &&
    b.core.length >= FUZZY_MIN_CORE_LENGTH &&
    (sameCountry || !bothCountries) &&
    similarity(a.core, b.core) >= threshold
  ) {
    reasons.push("Similar name");
  }
  return reasons.length ? { tier: "possible", reasons } : null;
}

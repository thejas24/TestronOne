/**
 * SPEC-0005-ADD-002: tax on a quotation, from the issuing company and the customer's place of
 * supply. Rates and wording come from the entity's masters (defaults below until confirmed):
 *   India company, customer in the home state (Karnataka)  -> CGST + SGST, half the GST rate each
 *   India company, customer in another Indian state        -> IGST at the GST rate
 *   India company, customer outside India                  -> export, zero-rated (wording to confirm)
 *   UAE company, customer in the UAE                       -> VAT
 *   UAE company, customer outside the UAE                  -> zero-rated (to confirm)
 * Amounts are integer minor units, each tax line rounded half up on its own.
 */
import { findCountry } from "../countries.js";
import { parseDecimal, percentOfMinor } from "./decimal.js";

export type IssuingEntity = "india" | "uae";

export type TaxSettings = {
  gstPercent: string;
  /** State of the India company's registration; same state means CGST + SGST. */
  homeState: string;
  /** Other spellings of the home state on addresses ("KA"). */
  homeStateAliases: string[];
  indiaExportWording: string;
  vatPercent: string;
  uaeExportWording: string;
};

export const DEFAULT_TAX_SETTINGS: TaxSettings = {
  gstPercent: "18",
  homeState: "Karnataka",
  homeStateAliases: ["KA"],
  indiaExportWording: "Export – zero-rated",
  vatPercent: "5",
  uaeExportWording: "Zero-rated export",
};

export type PlaceOfSupply = "india_same_state" | "india_other_state" | "india_export" | "uae_domestic" | "uae_export" | "unknown";

export const PLACE_OF_SUPPLY_LABELS: Record<PlaceOfSupply, string> = {
  india_same_state: "Within the state (CGST + SGST)",
  india_other_state: "Another Indian state (IGST)",
  india_export: "Outside India (export)",
  uae_domestic: "Within the UAE (VAT)",
  uae_export: "Outside the UAE (export)",
  unknown: "Customer country or state missing",
};

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Where the supply goes, for tax. `unknown` when the customer's country is missing, or the state
 * is missing for an Indian customer of the India company: approval is blocked until it is entered.
 */
export function placeOfSupply(entity: IssuingEntity, customer: { country: string; state: string }, settings: TaxSettings = DEFAULT_TAX_SETTINGS): PlaceOfSupply {
  const country = customer.country.trim();
  if (!country) return "unknown";
  const key = findCountry(country)?.key ?? country.toLowerCase();
  if (entity === "india") {
    if (key !== "india") return "india_export";
    const state = customer.state.trim();
    if (!state) return "unknown";
    return [settings.homeState, ...settings.homeStateAliases].some((s) => same(s, state)) ? "india_same_state" : "india_other_state";
  }
  return key === "united arab emirates" ? "uae_domestic" : "uae_export";
}

export type TaxLine = { label: string; percent: string; amountMinor: number };
export type TaxResult = { place: PlaceOfSupply; lines: TaxLine[]; taxMinor: number };

/** Half of a percent, exactly ("18" -> "9", "5" -> "2.5"). */
export function halfPercent(percent: string): string {
  const d = parseDecimal(percent);
  if (!d) return "0";
  const units = d.units * 5n;
  const scale = d.scale + 1;
  const digits = units.toString().padStart(scale + 1, "0");
  const text = `${digits.slice(0, -scale)}.${digits.slice(-scale)}`.replace(/\.?0+$/, "");
  return text || "0";
}

/** Tax lines and total tax on the taxable amount (after discount, with charges). */
export function computeTax(taxableMinor: number, place: PlaceOfSupply, settings: TaxSettings = DEFAULT_TAX_SETTINGS): TaxResult {
  const line = (label: string, percent: string): TaxLine => ({ label, percent, amountMinor: percentOfMinor(taxableMinor, percent) });
  let lines: TaxLine[] = [];
  switch (place) {
    case "india_same_state": {
      const half = halfPercent(settings.gstPercent);
      lines = [line(`CGST @ ${half}%`, half), line(`SGST @ ${half}%`, half)];
      break;
    }
    case "india_other_state":
      lines = [line(`IGST @ ${settings.gstPercent}%`, settings.gstPercent)];
      break;
    case "india_export":
      lines = [{ label: settings.indiaExportWording, percent: "0", amountMinor: 0 }];
      break;
    case "uae_domestic":
      lines = [line(`VAT @ ${settings.vatPercent}%`, settings.vatPercent)];
      break;
    case "uae_export":
      lines = [{ label: settings.uaeExportWording, percent: "0", amountMinor: 0 }];
      break;
    case "unknown":
      lines = [];
  }
  return { place, lines, taxMinor: lines.reduce((s, l) => s + l.amountMinor, 0) };
}

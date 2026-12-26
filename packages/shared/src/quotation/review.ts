/**
 * SPEC-0005-ADD-002: checks run on the wizard's Review step and again on the server at approval.
 * Blocking issues stop submission and approval; warnings (rule warnings, unchecked form notes) are
 * shown for a person to look at but do not block.
 */
import type { CombinedOffer } from "./combine.js";
import type { DerivedPart } from "./engine.js";
import { PART_NAMES } from "./rules.js";
import type { QuotePartType } from "./types.js";

export type ReviewIssue = { code: string; message: string; blocking: boolean; part?: QuotePartType };

export type ReviewInput = {
  offer: CombinedOffer;
  derived: Partial<Record<QuotePartType, DerivedPart>>;
  /** Machine model chosen from the masters, per part (machine parts need one). */
  models: Partial<Record<QuotePartType, string | null | undefined>>;
  customer: { name: string; address: string; country: string; state: string };
  /** Names of the masters this revision uses that are still Unconfirmed. */
  unconfirmedMasters: string[];
  bankDetailsArePlaceholders: boolean;
  signatory: string | null | undefined;
  /** Form notes per part that nobody has ticked as checked. */
  uncheckedNotes?: Partial<Record<QuotePartType, number>>;
};

export function reviewChecks(input: ReviewInput): ReviewIssue[] {
  const out: ReviewIssue[] = [];
  const block = (code: string, message: string, part?: QuotePartType) => out.push({ code, message, blocking: true, ...(part ? { part } : {}) });
  const warn = (code: string, message: string, part?: QuotePartType) => out.push({ code, message, blocking: false, ...(part ? { part } : {}) });
  const { offer } = input;
  if (!offer.parts.length) block("no_parts", "Add at least one part to the quotation.");
  for (const p of offer.parts) {
    if (p.type === "machine" && !input.models[p.type]?.trim()) block("no_model", "Choose the machine model.", p.type);
    if (p.missingRates) block("missing_rates", `${p.missingRates} ${p.missingRates === 1 ? "row has" : "rows have"} no rate in ${PART_NAMES[p.type]}.`, p.type);
    if (!p.rows.length) block("empty_part", `${PART_NAMES[p.type]} has nothing priced. Choose its scope or remove the part.`, p.type);
  }
  if (!input.customer.name.trim()) block("no_customer", "Enter the customer name.");
  if (!input.customer.address.trim()) block("no_address", "Enter the customer address.");
  if (offer.tax.place === "unknown") block("no_place_of_supply", "Enter the customer's country, and the state for an Indian customer. Tax depends on them.");
  if (input.unconfirmedMasters.length) block("unconfirmed_masters", `Confirm these in Masters before approval: ${input.unconfirmedMasters.join(", ")}.`);
  if (input.bankDetailsArePlaceholders) block("bank_placeholders", "The bank details are placeholders. Enter the real ones in Masters.");
  if (!input.signatory?.trim()) block("no_signatory", "Choose who signs the quotation.");
  if (offer.totalMinor < 0) block("negative_total", "The total is below zero. Check the discount and charges.");
  for (const [type, d] of Object.entries(input.derived) as Array<[QuotePartType, DerivedPart]>) for (const w of d.g.fl) warn("rule_warning", w, type);
  for (const [type, d] of Object.entries(input.derived) as Array<[QuotePartType, DerivedPart]>) for (const b of d.g.block ?? []) block("barrel_layout", b, type);
  for (const [type, n] of Object.entries(input.uncheckedNotes ?? {}) as Array<[QuotePartType, number]>) if (n) warn("unchecked_notes", `${n} ${n === 1 ? "note" : "notes"} from the requirement form not yet checked.`, type);
  return out;
}

/** True when nothing blocks submission or approval. */
export const canApprove = (issues: ReviewIssue[]): boolean => !issues.some((i) => i.blocking);

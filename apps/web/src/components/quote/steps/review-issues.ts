import { useMemo } from "react";
import { catalogueReviewIssues, quoteReview, type QuoteDocContext, type QuotePages, type QuoteState, type ReviewIssue } from "@testron/shared/quotation";
import { useCanSeeCost, useLiveCosting } from "../catalogue-bits";
import type { StepKey } from "./shared";

/**
 * CHG-000088: where each review issue is fixed. "masters" means Masters, not a wizard step; a code
 * not listed here gets no link.
 */
export const ISSUE_STEP: Record<string, StepKey | "masters"> = {
  no_parts: "lead",
  no_customer: "customer", no_address: "customer", no_place_of_supply: "customer", no_signatory: "customer", no_exchange_rate: "customer",
  no_model: "inputs", model_mismatch: "inputs", rule_warning: "inputs", unchecked_notes: "inputs",
  empty_part: "scope",
  product_unconfirmed: "bom",
  barrel_layout: "drawing",
  missing_rates: "price", negative_total: "price", below_cost: "price", charge_vs_incoterm: "price", mixed_incoterms: "price",
  no_incoterm: "terms", no_incoterm_place: "terms", unknown_incoterm: "terms",
  unconfirmed_masters: "masters", bank_placeholders: "masters",
};

export const issueTarget = (code: string): StepKey | "masters" | null => ISSUE_STEP[code] ?? null;

/**
 * The Review step's issues, worked out once in the wizard page (again only when the draft changes) and
 * passed to the step bar and the Review step. `built` is null when the quotation could not be worked out.
 */
export function useReviewIssues(entityId: number, ctx: QuoteDocContext, state: QuoteState, built: QuotePages | null): ReviewIssue[] {
  // Linked products are looked up for everyone (an Unconfirmed one blocks approval); costs only reach Admins.
  // With no `built` the costing is switched off and never reads it.
  const costing = useLiveCosting(entityId, state, built ?? (null as unknown as QuotePages), !!built, ctx.fx);
  const canSeeCost = useCanSeeCost();
  return useMemo(() => !built ? [] : [
    ...quoteReview(ctx, state, built),
    ...(costing ? catalogueReviewIssues(costing) : []),
    // CHG-000072: a below-cost warning for Admins only (Sales never see costs); it does not block.
    ...(canSeeCost && costing && costing.total.costMinor > 0 && costing.total.marginMinor < 0 ? [{ code: "below_cost", message: "The offer is priced below our cost. See Cost & margin.", blocking: false }] : []),
  ], [ctx, state, built, costing, canSeeCost]);
}

/** Blocking issues per step, for the step bar's counts. */
export function blockingByStep(issues: ReviewIssue[]): Partial<Record<StepKey, number>> {
  const out: Partial<Record<StepKey, number>> = {};
  for (const i of issues) {
    const t = issueTarget(i.code);
    if (i.blocking && t && t !== "masters") out[t] = (out[t] ?? 0) + 1;
  }
  return out;
}

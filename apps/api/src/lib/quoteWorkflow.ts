import { createHash } from "node:crypto";
import type { Prisma } from "@prisma/client";
import type { PublicUser } from "@testron/shared";
import {
  buildQuotePages,
  catalogueReviewIssues,
  quoteChanges,
  quotePagesInputFrom,
  quoteReview,
  quoteSnapshotOf,
  toMinor,
  type QuotePages,
  type QuoteState,
  type ReviewIssue,
} from "@testron/shared/quotation";
import { MutationAuthorizationError } from "./mutationAuthorization.js";
import { costingOf, modelReviewIssues } from "./quoteCosting.js";
import { quoteDocContext } from "./quoteDocument.js";
import { checkDraftState, entityQuoteSettings } from "./quotes.js";
import { zonedDateKey } from "./zonedDate.js";

/**
 * SPEC-0005-ADD-002 Phase 5: approval, outcomes and Re-Quote. The server works everything out
 * itself from the stored draft (never from figures the browser sends): review checks, totals, the
 * change list and the snapshot an issued revision keeps.
 */

/** Why the customer asked for a new revision (handover spec section 7). */
export const REQUOTE_CATEGORIES = ["price", "scope", "technical", "delivery_terms", "validity", "other"] as const;
export type RequoteCategory = (typeof REQUOTE_CATEGORIES)[number];

export const SENT_CHANNELS = ["email", "whatsapp", "hand", "courier", "other"] as const;

export const isApprover = (user: Pick<PublicUser, "role">) => user.role === "admin" || user.role === "super_admin";

/** Refused submission or approval: the blocking review checks travel with the error. */
export class ReviewBlockedError extends MutationAuthorizationError {
  constructor(
    message: string,
    readonly issues: ReviewIssue[],
    readonly code: "review_blocked" | "no_changes" = "review_blocked",
  ) {
    super(message, 409);
  }
}

type QuoteRow = { id: number; entityId: number; companyId: number; number: string | null; enquiryRef: string };
type RevisionRow = { id: number; revision: number; state: Prisma.JsonValue; currency: string; createdById: number; requirementVersionId: number | null; masterVersionIds: Prisma.JsonValue | null };

/** Today's date in the entity's own time zone (the issued letter's date). */
export async function entityToday(tx: Prisma.TransactionClient, entityId: number, now = new Date()) {
  const { timezone } = await entityQuoteSettings(tx, entityId);
  return zonedDateKey(now, timezone);
}

/** A YYYY-MM-DD date plus whole days, as the end of that day (UTC). */
export function validUntilOf(date: string, days: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const n = Number.parseInt(days, 10);
  if (!m || !Number.isFinite(n) || n <= 0) return null;
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + n, 23, 59, 59));
}

/** Works out a revision as it would be issued now (or reviewed as a draft). */
export async function evaluateRevision(tx: Prisma.TransactionClient, quote: QuoteRow, revision: RevisionRow, opts: { draft: boolean; date?: string }) {
  const stored = checkDraftState(revision.state);
  const state: QuoteState = { ...stored, f: { ...stored.f, currency: revision.currency, rev: String(revision.revision), ...(opts.date ? { date: opts.date } : {}) } };
  const { context, masterVersionIds } = await quoteDocContext(tx, quote, revision);
  const input = quotePagesInputFrom(context, state, { draft: opts.draft });
  const built: QuotePages = buildQuotePages(input);
  const costing = await costingOf(tx, quote.entityId, state, built, context.fx);
  const issues = [...quoteReview(context, state, built), ...catalogueReviewIssues(costing), ...(await modelReviewIssues(tx, quote.entityId, state, costing))];
  const changes = quoteChanges(context, state, input.settings);
  return { state, context, masterVersionIds, input, built, issues, changes, costing, snapshot: quoteSnapshotOf(context, state, input.settings) };
}

export function assertNoBlockingIssues(issues: ReviewIssue[], action: string) {
  const blocking = issues.filter((i) => i.blocking);
  if (blocking.length) {
    throw new ReviewBlockedError(`This quotation cannot be ${action} yet: ${blocking.map((i) => i.message).join(" ")}`, blocking);
  }
}

export const sha256Hex = (buffer: Buffer) => createHash("sha256").update(buffer).digest("hex");

/** Rows of the priced offer, stored once at issue for reports and the item catalogue. */
export function quoteLinesOf(built: QuotePages) {
  const lines: Array<{ part: string; lineKey: string; position: number; description: string; quantity: string; unit: string; hsnSac: string; rateMinor: bigint | null; amountMinor: bigint | null }> = [];
  for (const part of built.offer.parts) {
    const seen = new Set<string>();
    part.rows.forEach((r, i) => {
      let key = r.k ?? (r.x !== undefined ? `x:${r.x}` : `row:${i}`);
      while (seen.has(key)) key = `${key}~`;
      seen.add(key);
      const rate = String(r.r ?? "").trim();
      lines.push({
        part: part.type,
        lineKey: key,
        position: i,
        description: r.d.slice(0, 500),
        quantity: String(r.q),
        unit: r.u ?? "",
        hsnSac: r.h ?? "",
        rateMinor: rate ? BigInt(toMinor(rate.replace(/,/g, ""))) : null,
        amountMinor: Number.isFinite(r.a) ? BigInt(Math.round(r.a)) : null,
      });
    });
  }
  return lines;
}

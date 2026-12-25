import type { Router } from "express";
import { z } from "zod";
import { LEAD_STATUS_LABELS, isLeadClosed, isLeadStatus, type LeadStatus } from "@testron/shared";
import { dealText, readDealInput } from "../lib/dealValue.js";
import { loadAccessibleLead, parseLeadId } from "../lib/leadAccess.js";
import { recordActivity, transitionStatus } from "../lib/leadStatus.js";
import { authorizeLeadTarget, authorizeMutation, MutationAuthorizationError } from "../lib/mutationAuthorization.js";
import type { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { actor, activeEntityId, reloadWorkspace, sendAuthorizationError } from "./leadWorkspace.js";

/**
 * SPEC-0004-ADD-006: correct the deal value of a won or lost lead. SPEC-0004-ADD-015: Admin and
 * Super Admin only, since the lead is closed. Registered after the other
 * lead routes (its own file, read last by the spec generator) so existing API ids do not shift.
 */
export function registerLeadDealValue(router: Router) {
  router.patch("/:id/deal-value", async (req, res, next) => {
    const id = parseLeadId(req.params.id);
    if (id === null) {
      res.status(400).json({ error: "Invalid lead" });
      return;
    }
    if (!(await loadAccessibleLead(res, id))) {
      return;
    }
    const user = actor(res);
    try {
      await prisma.$transaction(async (tx) => {
        const authorized = await authorizeMutation(tx, { actorId: user.id, explicitEntityId: activeEntityId(res), allowedRoles: ["admin", "super_admin"], requiredModule: "leads" });
        const lead = await authorizeLeadTarget(tx, id, authorized.actor, authorized.entityId);
        if (lead.status !== "won" && lead.status !== "lost") {
          throw new MutationAuthorizationError("The deal value can only be set on a won or lost lead.", 400, "dealValue");
        }
        const deal = readDealInput((req.body ?? {}) as Record<string, unknown>);
        if (deal === undefined || (deal === null && lead.status === "won")) {
          throw new MutationAuthorizationError("Enter the deal value for a won lead.", 400, "dealValue");
        }
        const before = dealText(lead.dealValueMinor, lead.dealCurrency);
        const after = dealText(deal ? BigInt(deal.minor) : null, deal?.currency ?? null);
        if (before === after) return;
        await tx.lead.update({ where: { id }, data: { dealValueMinor: deal ? BigInt(deal.minor) : null, dealCurrency: deal?.currency ?? null, dealValueBaseMinor: null } });
        await recordActivity({ leadId: id, type: "note", summary: `Deal value changed from ${before} to ${after}`, actorId: user.id }, tx);
      });
      res.json({ lead: await reloadWorkspace(id, user.id) });
    } catch (error) {
      if (error instanceof MutationAuthorizationError) {
        sendAuthorizationError(res, error);
        return;
      }
      next(error);
    }
  });

  /**
   * SPEC-0004-ADD-015: reopen a closed lead. Super Admin only, with a reason, back to the stage the
   * lead had before it closed. When it closed through the quotation's outcome, the stage was
   * Quotation Released and the quote goes back to released (its outcome is cleared, so the
   * customer's answer can be recorded again). Otherwise the stage is read from the lead's last
   * status change. The deal value is cleared; the activity keeps what it was.
   */
  router.post("/:id/reopen", async (req, res, next) => {
    const id = parseLeadId(req.params.id);
    if (id === null) {
      res.status(400).json({ error: "Invalid lead" });
      return;
    }
    const parsed = reopenSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: "Enter the reason for reopening (up to 500 characters).", field: "reason" });
      return;
    }
    if (!(await loadAccessibleLead(res, id))) {
      return;
    }
    const user = actor(res);
    try {
      await prisma.$transaction(async (tx) => {
        const authorized = await authorizeMutation(tx, { actorId: user.id, explicitEntityId: activeEntityId(res), allowedRoles: ["super_admin"], requiredModule: "leads" });
        const lead = await authorizeLeadTarget(tx, id, authorized.actor, authorized.entityId);
        if (!isLeadClosed(lead.status)) {
          throw new MutationAuthorizationError("Only a won or lost lead can be reopened.", 409, "status");
        }
        const closedQuote = await tx.quote.findFirst({
          where: { leadId: id, entityId: lead.entityId, status: lead.status === "won" ? "won" : "lost", outcome: lead.status === "won" ? "approved" : "declined" },
        });
        const previous: LeadStatus | null = closedQuote ? "quotation_released" : await stageBeforeClose(tx, id, lead.status as LeadStatus);
        if (!previous) {
          throw new MutationAuthorizationError("The stage before the lead closed could not be found, so it cannot be reopened here.", 409, "status");
        }
        const reason = parsed.data.reason.trim();
        const before = dealText(lead.dealValueMinor, lead.dealCurrency);
        await transitionStatus(lead, previous, user, `Reopened by a Super Admin: ${reason}${lead.dealValueMinor != null ? `. Deal value was ${before}` : ""}`, null, tx);
        await tx.lead.update({ where: { id }, data: { dealValueMinor: null, dealCurrency: null, dealValueBaseMinor: null } });
        if (closedQuote) {
          await tx.quote.update({ where: { id: closedQuote.id }, data: { status: "open", outcome: null, outcomeAt: null, outcomeById: null, outcomeReason: null, outcomeNotes: null } });
          await tx.quoteEvent.create({
            data: { entityId: closedQuote.entityId, quoteId: closedQuote.id, type: "outcome_cleared", actorId: user.id, comment: reason, data: { previousStatus: closedQuote.status, previousOutcome: closedQuote.outcome } },
          });
        }
      });
      res.json({ lead: await reloadWorkspace(id, user.id) });
    } catch (error) {
      if (error instanceof MutationAuthorizationError) {
        sendAuthorizationError(res, error);
        return;
      }
      next(error);
    }
  });
}

const reopenSchema = z.object({ reason: z.string().trim().min(1).max(500) }).strict();

/** The stage named in the lead's last "Status changed from X to Won/Lost" activity. */
async function stageBeforeClose(tx: Prisma.TransactionClient, leadId: number, closed: LeadStatus): Promise<LeadStatus | null> {
  const last = await tx.activity.findFirst({ where: { leadId, type: "status_change" }, orderBy: [{ createdAt: "desc" }, { id: "desc" }] });
  if (!last) return null;
  const byLabel = new Map(Object.entries(LEAD_STATUS_LABELS).map(([k, v]) => [v, k]));
  for (const [label, status] of byLabel) {
    if (last.summary.startsWith(`Status changed from ${label} to ${LEAD_STATUS_LABELS[closed]}`)) {
      return isLeadStatus(status) && !isLeadClosed(status) ? status : null;
    }
  }
  return null;
}

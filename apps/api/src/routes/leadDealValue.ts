import type { Router } from "express";
import { dealText, readDealInput } from "../lib/dealValue.js";
import { loadAccessibleLead, parseLeadId } from "../lib/leadAccess.js";
import { recordActivity } from "../lib/leadStatus.js";
import { authorizeLeadTarget, authorizeMutation, MutationAuthorizationError } from "../lib/mutationAuthorization.js";
import { prisma } from "../lib/prisma.js";
import { actor, activeEntityId, reloadWorkspace, sendAuthorizationError } from "./leadWorkspace.js";

/**
 * SPEC-0004-ADD-006: correct the deal value of a won or lost lead. Registered after the other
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
        const authorized = await authorizeMutation(tx, { actorId: user.id, explicitEntityId: activeEntityId(res), requiredModule: "leads" });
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
        await tx.lead.update({ where: { id }, data: { dealValueMinor: deal ? BigInt(deal.minor) : null, dealCurrency: deal?.currency ?? null } });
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
}

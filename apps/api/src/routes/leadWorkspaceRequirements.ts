import type { Prisma } from "@prisma/client";
import type { Router } from "express";
import {
  REQUIREMENT_TYPES,
  REQUIREMENT_TYPE_LABELS,
  isRequirementType,
  mergeAnswers,
  validateRequirementAnswers,
  type PublicUser,
  type RequirementAnswers,
  type RequirementType,
} from "@testron/shared";
import { z } from "zod";
import { assertLeadOpen } from "../lib/leadClosed.js";
import { fieldError } from "../lib/http.js";
import { loadAccessibleLead, parseLeadId } from "../lib/leadAccess.js";
import { recordActivity } from "../lib/leadStatus.js";
import { authorizeLeadTarget, authorizeMutation, MutationAuthorizationError } from "../lib/mutationAuthorization.js";
import { prisma } from "../lib/prisma.js";
import { assertRequirementEditable } from "../lib/requirementFreeze.js";
import {
  answersOf,
  effectiveRequestStatus,
  newRequirementToken,
  parseRequirementTypes,
  requirementExpiry,
  serializeRequirementTypes,
} from "../lib/requirementRequests.js";
import { actor, activeEntityId, reloadWorkspace, sendAuthorizationError } from "./leadWorkspace.js";

/**
 * SPEC-0004-ADD-002: requirement types and the customer requirements form link (staff side).
 * Kept in its own file, sorted after leadWorkspace.ts, so the generated API ids of the existing
 * leads routes do not shift. The public customer routes are in publicForms.ts.
 */
const requirementTypesSchema = z
  .object({ types: z.array(z.string().refine(isRequirementType, "Unknown requirement type")).max(REQUIREMENT_TYPES.length) })
  .strict();

const requirementAnswersSchema = z
  .object({ answers: z.record(z.string(), z.unknown()), markSubmitted: z.boolean().optional() })
  .strict();

export function registerLeadRequirements(router: Router) {
  async function requirementMutation(
    req: import("express").Request,
    res: import("express").Response,
    work: (tx: Prisma.TransactionClient, ctx: { lead: Awaited<ReturnType<typeof authorizeLeadTarget>>; user: PublicUser }) => Promise<Record<string, unknown> | void>,
  ) {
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
      const extra = await prisma.$transaction(async (tx) => {
        const authorized = await authorizeMutation(tx, { actorId: user.id, explicitEntityId: activeEntityId(res), requiredModule: "leads" });
        const lead = await authorizeLeadTarget(tx, id, authorized.actor, authorized.entityId);
        // SPEC-0004-ADD-015: nothing on a closed lead's requirement changes.
        assertLeadOpen(lead, "requirement");
        // SPEC-0005-ADD-002: no requirement change once the lead is at the Quotation stage.
        assertRequirementEditable(lead);
        return work(tx, { lead, user });
      });
      res.setHeader("Cache-Control", "no-store");
      res.json({ lead: await reloadWorkspace(id, user.id), ...(extra ?? {}) });
    } catch (error) {
      if (error instanceof MutationAuthorizationError) {
        sendAuthorizationError(res, error);
        return;
      }
      throw error;
    }
  }

  const typeLabels = (types: readonly RequirementType[]) => (types.length ? types.map((t) => REQUIREMENT_TYPE_LABELS[t]).join(", ") : "none");

  router.patch("/:id/requirement-types", async (req, res) => {
    const parsed = requirementTypesSchema.safeParse(req.body);
    if (!parsed.success) {
      fieldError(res, "types", parsed.error.issues[0]?.message ?? "Invalid requirement types");
      return;
    }
    const next = parseRequirementTypes(JSON.stringify(parsed.data.types));
    await requirementMutation(req, res, async (tx, { lead, user }) => {
      const before = parseRequirementTypes(lead.requirementTypes);
      if (serializeRequirementTypes(before) === serializeRequirementTypes(next)) {
        return;
      }
      await tx.lead.update({ where: { id: lead.id }, data: { requirementTypes: serializeRequirementTypes(next) } });
      await recordActivity({ leadId: lead.id, type: "note", summary: `Requirement types changed: ${typeLabels(before)} to ${typeLabels(next)}.`, actorId: user.id }, tx);
    });
  });

  router.post("/:id/requirement-request", async (req, res) => {
    await requirementMutation(req, res, async (tx, { lead, user }) => {
      const types = parseRequirementTypes(lead.requirementTypes);
      if (!types.length) {
        throw new MutationAuthorizationError("Tick at least one requirement type first.", 409, "types");
      }
      const latest = await tx.leadRequirementRequest.findFirst({ where: { leadId: lead.id, entityId: lead.entityId }, orderBy: { createdAt: "desc" } });
      if (latest && latest.status !== "revoked") {
        throw new MutationAuthorizationError("A requirements form link already exists for this lead. Reopen it instead.", 409);
      }
      const { token, tokenHash } = newRequirementToken();
      await tx.leadRequirementRequest.create({
        data: { entityId: lead.entityId, leadId: lead.id, tokenHash, status: "sent", answers: latest ? answersOf(latest) : {}, expiresAt: requirementExpiry(), createdBy: user.id },
      });
      await recordActivity({ leadId: lead.id, type: "note", summary: `Requirements form link created for: ${typeLabels(types)}.`, actorId: user.id }, tx);
      return { token };
    });
  });

  router.post("/:id/requirement-request/reopen", async (req, res) => {
    await requirementMutation(req, res, async (tx, { lead, user }) => {
      const latest = await tx.leadRequirementRequest.findFirst({ where: { leadId: lead.id, entityId: lead.entityId }, orderBy: { createdAt: "desc" } });
      if (!latest || latest.status === "revoked") {
        throw new MutationAuthorizationError("There is no active requirements form link to reopen.", 409);
      }
      const hasAnswers = Object.keys(answersOf(latest)).length > 0;
      await tx.leadRequirementRequest.update({
        where: { id: latest.id },
        data: { status: hasAnswers ? "in_progress" : "sent", submittedAt: null, expiresAt: requirementExpiry() },
      });
      await recordActivity({ leadId: lead.id, type: "note", summary: "Requirements form reopened for the customer.", actorId: user.id }, tx);
    });
  });

  router.post("/:id/requirement-request/revoke", async (req, res) => {
    await requirementMutation(req, res, async (tx, { lead, user }) => {
      const latest = await tx.leadRequirementRequest.findFirst({ where: { leadId: lead.id, entityId: lead.entityId }, orderBy: { createdAt: "desc" } });
      if (!latest || latest.status === "revoked") {
        throw new MutationAuthorizationError("There is no active requirements form link to revoke.", 409);
      }
      await tx.leadRequirementRequest.update({ where: { id: latest.id }, data: { status: "revoked" } });
      await recordActivity({ leadId: lead.id, type: "note", summary: "Requirements form link revoked.", actorId: user.id }, tx);
    });
  });

  router.put("/:id/requirement-request/answers", async (req, res) => {
    const parsed = requirementAnswersSchema.safeParse(req.body);
    if (!parsed.success) {
      fieldError(res, "answers", "Provide the answers to save.");
      return;
    }
    await requirementMutation(req, res, async (tx, { lead, user }) => {
      const latest = await tx.leadRequirementRequest.findFirst({ where: { leadId: lead.id, entityId: lead.entityId }, orderBy: { createdAt: "desc" } });
      if (!latest || latest.status === "revoked") {
        throw new MutationAuthorizationError("Create the requirements form link first.", 409);
      }
      const types = parseRequirementTypes(lead.requirementTypes);
      const checked = validateRequirementAnswers(types, parsed.data.answers);
      if (!checked.ok) {
        throw new MutationAuthorizationError(checked.error, 400, "answers");
      }
      // SPEC-0004-ADD-004: question by question, so answers the customer saved meanwhile are kept.
      const merged: RequirementAnswers = mergeAnswers(answersOf(latest), checked.value);
      const status = parsed.data.markSubmitted ? "submitted" : latest.status === "sent" ? "in_progress" : effectiveRequestStatus(latest) === "expired" ? "in_progress" : latest.status;
      await tx.leadRequirementRequest.update({
        where: { id: latest.id },
        data: { answers: merged as object, status, submittedAt: parsed.data.markSubmitted ? new Date() : latest.submittedAt },
      });
      await recordActivity({ leadId: lead.id, type: "note", summary: parsed.data.markSubmitted ? "Requirements entered by staff and marked as submitted." : "Requirements answers updated by staff.", actorId: user.id }, tx);
    });
  });
}

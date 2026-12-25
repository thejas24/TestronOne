import { createReadStream } from "node:fs";
import { stat, unlink } from "node:fs/promises";
import type { RequestHandler, Router } from "express";
import {
  LEAD_STATUS_LABELS,
  allowedTransitions,
  isBackwardTransition,
  isLeadStatus,
  type PublicUser,
} from "@testron/shared";
import { z } from "zod";
import { assertLeadOpen } from "../lib/leadClosed.js";
import { lostReasonLabel } from "../lib/companyMasterLists.js";
import { storeLeadFile, deleteLeadDocument, UploadError } from "../lib/documents.js";
import { isDueOrOverdue, rescheduleFollowUp } from "../lib/followUp.js";
import { fieldError } from "../lib/http.js";
import { loadAccessibleLead, parseLeadId } from "../lib/leadAccess.js";
import { readDealInput } from "../lib/dealValue.js";
import { transitionStatus, type DealInput } from "../lib/leadStatus.js";
import {
  authorizeLeadTarget,
  authorizeMutation,
  MutationAuthorizationError,
} from "../lib/mutationAuthorization.js";
import { prisma } from "../lib/prisma.js";
import { recordActivity } from "../lib/leadStatus.js";
import { freezeRequirement, openQuoteOf } from "../lib/requirementFreeze.js";
import { isActivityEditable, toWorkspace, workspaceInclude } from "../lib/toLead.js";
import { absoluteUploadPath } from "../lib/uploads.js";
import { leadFileUpload } from "../middleware/leadFileUpload.js";
import { multerErrorHandler, optionalQuoteFile } from "../middleware/quoteUpload.js";

const followUpSchema = z
  .object({
    nextFollowUpAt: z.union([z.string().datetime(), z.literal(""), z.null()]).optional(),
    followUpTimezone: z.string().trim().max(64).optional().nullable(),
    clearNextFollowUp: z.boolean().optional(),
  })
  .strict();

const documentEditSchema = z
  .object({
    originalName: z.string().trim().min(1, "The name cannot be empty.").max(255).refine((v) => !/[\\/\0]/.test(v), "The name cannot contain slashes.").optional(),
    description: z.string().trim().max(2000).optional(),
  })
  .strict();

const activitySchema = z
  .object({
    type: z.enum(["note", "call", "email", "meeting"]),
    summary: z.string().trim().min(1).max(2000),
    nextFollowUpAt: z.union([z.string().datetime(), z.literal(""), z.null()]).optional(),
    followUpTimezone: z.string().trim().max(64).optional().nullable(),
    clearNextFollowUp: z.boolean().optional(),
  })
  .strict();

const activityUpdateSchema = z
  .object({
    type: z.enum(["note", "call", "email", "meeting"]),
    summary: z.string().trim().min(1).max(2000),
  })
  .strict();

export function actor(res: import("express").Response): PublicUser {
  return res.locals.user;
}

export function activeEntityId(res: import("express").Response): number {
  return res.locals.entityId as number;
}

export function sendAuthorizationError(res: import("express").Response, error: MutationAuthorizationError) {
  res.status(error.status).json(error.field ? { error: error.message, field: error.field } : { error: error.message });
}

export async function reloadWorkspace(id: number, userId: number) {
  const lead = await prisma.lead.findUniqueOrThrow({
    where: { id },
    include: workspaceInclude(userId),
  });
  return toWorkspace(lead);
}

function quoteFile(req: import("express").Request) {
  const file = req.file;
  if (!file) {
    return null;
  }
  return file;
}

/** `moveCompany` (SPEC-0004-ADD-001-A15) is passed in so the route is declared last in this file and existing route ids do not shift. */
export function registerLeadWorkspace(router: Router, moveCompany: RequestHandler) {
  router.patch("/:id/status", optionalQuoteFile, async (req, res, next) => {
    const id = parseLeadId(req.params.id);
    if (id === null) {
      res.status(400).json({ error: "Invalid lead" });
      return;
    }
    const initialCheck = await loadAccessibleLead(res, id);
    if (!initialCheck) {
      return;
    }

    const nextRaw = typeof req.body.status === "string" ? req.body.status.trim() : "";
    if (!isLeadStatus(nextRaw)) {
      fieldError(res, "status", "Invalid status");
      return;
    }

    const file = quoteFile(req);
    const reasonRaw = typeof req.body.reason === "string" ? req.body.reason.trim() : "";
    const lostReasonRaw = typeof req.body.lostReason === "string" ? req.body.lostReason.trim() : "";
    const lostNotesRaw = typeof req.body.lostReasonNotes === "string" ? req.body.lostReasonNotes.trim() : "";

    if (file) {
      fieldError(res, "quoteDocument", "Upload quotation documents from the quotation wizard, not when changing status.");
      return;
    }

    const user = actor(res);
    try {
      // SEC-B: the actor/entity re-check, the target lead's fresh re-load, AND the status-
      // transition legality check (allowedTransitions against the FRESH status, not the
      // pre-transaction read) all happen inside the same transaction as the write — a
      // concurrent status change landing between the initial read and this commit can no
      // longer be raced past a stale `fromStatus` value.
      let lostLabel: string | null = null;
      let deal: DealInput | undefined;
      await prisma.$transaction(async (tx) => {
        const authorized = await authorizeMutation(tx, { actorId: user.id, explicitEntityId: activeEntityId(res), requiredModule: "leads" });
        const freshLead = await authorizeLeadTarget(tx, id, authorized.actor, authorized.entityId);

        if (freshLead.status !== nextRaw) {
          const fromStatus = isLeadStatus(freshLead.status) ? freshLead.status : null;
          // CHG-000060: Won comes only from the Approved quotation outcome (POST /api/quotes/:id/outcome).
          if (nextRaw === "won") {
            throw new MutationAuthorizationError("A lead is won by marking its released quotation Approved.", 400, "status");
          }
          if (!fromStatus || !allowedTransitions(fromStatus).includes(nextRaw)) {
            throw new MutationAuthorizationError(
              `Cannot change status from ${fromStatus ? LEAD_STATUS_LABELS[fromStatus] : freshLead.status} to ${LEAD_STATUS_LABELS[nextRaw]}.`,
              400,
              "status",
            );
          }

          if (nextRaw === "quotation_released") {
            throw new MutationAuthorizationError(
              "Release quotations from the quotation wizard using Create quotation on the review step.",
              400,
              "status",
            );
          }

          // SPEC-0005-ADD-002: a lead with a quotation in progress or released moves on through the
          // quotation (discard the draft, or record the customer's answer), not through Change Status.
          const { quote, openRevision } = await openQuoteOf(tx, freshLead.id);
          if (freshLead.status === "quotation" && openRevision) {
            throw new MutationAuthorizationError("This lead has a quotation draft. Finish it or discard it first.", 409, "status");
          }
          if (freshLead.status === "quotation_released" && quote) {
            throw new MutationAuthorizationError(
              "Record the customer's answer (Approved, Re-Quote or Declined) on the quotation instead.",
              409,
              "status",
            );
          }

          if (nextRaw === "lost") {
            lostLabel = await lostReasonLabel(tx, lostReasonRaw);
            if (!lostLabel) {
              throw new MutationAuthorizationError("Select a reason for marking this lead as lost.", 400, "lostReason");
            }
            if (lostNotesRaw.length > 2000) {
              throw new MutationAuthorizationError("Notes must be 2000 characters or fewer.", 400, "lostReasonNotes");
            }
          }

          if (nextRaw === "lost") {
            deal = readDealInput(req.body as Record<string, unknown>);
          }

          if (isBackwardTransition(fromStatus, nextRaw) && !reasonRaw) {
            throw new MutationAuthorizationError("Enter a reason for moving this lead back.", 400, "reason");
          }
          if (reasonRaw.length > 2000) {
            throw new MutationAuthorizationError("Reason must be 2000 characters or fewer.", 400, "reason");
          }
        }

        const freezing = nextRaw === "quotation" && freshLead.status !== "quotation";

        await transitionStatus(
          freshLead,
          nextRaw,
          authorized.actor,
          reasonRaw || null,
          nextRaw === "lost" && lostLabel
            ? { reason: lostReasonRaw, notes: lostNotesRaw || null, label: lostLabel }
            : null,
          tx,
          deal,
        );
        // SPEC-0005-ADD-002: the move to Quotation makes the lead ready to quote — the requirement
        // is saved and frozen in this same transaction; no quote is created until the wizard starts.
        if (freezing) {
          await freezeRequirement(tx, freshLead, authorized.actor.id, "quotation_stage");
        }
      });
      res.json({ lead: await reloadWorkspace(id, user.id) });
    } catch (error) {
      if (error instanceof MutationAuthorizationError) {
        sendAuthorizationError(res, error);
        return;
      }
      if (error instanceof UploadError) {
        fieldError(res, error.field, error.message);
        return;
      }
      next(error);
    }
  });

  router.patch("/:id/follow-up", async (req, res) => {
    const id = parseLeadId(req.params.id);
    if (id === null) {
      res.status(400).json({ error: "Invalid lead" });
      return;
    }
    const parsed = followUpSchema.safeParse(req.body);
    if (!parsed.success) {
      fieldError(res, "nextFollowUpAt", parsed.error.issues[0]?.message ?? "Invalid follow-up");
      return;
    }
    // Initial-feedback-only read; the authoritative re-check is inside the transaction below.
    const initialCheck = await loadAccessibleLead(res, id);
    if (!initialCheck) {
      return;
    }

    const clear = Boolean(parsed.data.clearNextFollowUp);
    const iso = parsed.data.nextFollowUpAt;
    if (!clear && !iso) {
      fieldError(res, "nextFollowUpAt", "Provide a follow-up date or select clear scheduled follow-up.");
      return;
    }
    const nextAt = clear || !iso ? null : new Date(iso);
    const user = actor(res);

    // SEC-B: actor/entity re-check and the target lead's fresh re-load both happen inside the
    // same transaction as the follow-up write and its activity/audit records — mirrors the
    // SEC-A pattern already applied to leads.ts's create/update/delete.
    let updated: Awaited<ReturnType<typeof rescheduleFollowUp>>;
    try {
      updated = await prisma.$transaction(async (tx) => {
        const authorized = await authorizeMutation(tx, { actorId: user.id, explicitEntityId: activeEntityId(res), requiredModule: "leads" });
        const freshLead = await authorizeLeadTarget(tx, id, authorized.actor, authorized.entityId);
        assertLeadOpen(freshLead, "nextFollowUpAt");
        return rescheduleFollowUp(
          { lead: freshLead, nextAt, nextTz: parsed.data.followUpTimezone?.trim() || null, actorId: user.id },
          tx,
        );
      });
    } catch (cause) {
      if (cause instanceof MutationAuthorizationError) {
        sendAuthorizationError(res, cause);
        return;
      }
      throw cause;
    }
    if (!updated) {
      fieldError(res, "nextFollowUpAt", "No changes were made to the follow-up date.");
      return;
    }
    res.json({ lead: await reloadWorkspace(id, user.id) });
  });

  router.post("/:id/activities", async (req, res) => {
    const id = parseLeadId(req.params.id);
    if (id === null) {
      res.status(400).json({ error: "Invalid lead" });
      return;
    }
    const parsed = activitySchema.safeParse(req.body);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      fieldError(res, String(issue?.path[0] ?? "summary"), issue?.message ?? "Invalid input");
      return;
    }
    const initialCheck = await loadAccessibleLead(res, id);
    if (!initialCheck) {
      return;
    }
    const user = actor(res);

    try {
      await prisma.$transaction(async (tx) => {
        const authorized = await authorizeMutation(tx, { actorId: user.id, explicitEntityId: activeEntityId(res), requiredModule: "leads" });
        const freshLead = await authorizeLeadTarget(tx, id, authorized.actor, authorized.entityId);

        await tx.activity.create({
          data: {
            leadId: freshLead.id,
            type: parsed.data.type,
            summary: parsed.data.summary,
            createdBy: user.id,
          },
        });

        const clear = Boolean(parsed.data.clearNextFollowUp);
        const iso = parsed.data.nextFollowUpAt;
        if (clear) {
          await rescheduleFollowUp({ lead: freshLead, nextAt: null, nextTz: null, actorId: user.id }, tx);
        } else if (iso) {
          await rescheduleFollowUp(
            { lead: freshLead, nextAt: new Date(iso), nextTz: parsed.data.followUpTimezone?.trim() || null, actorId: user.id },
            tx,
          );
        } else if (parsed.data.summary.trim() && isDueOrOverdue(freshLead)) {
          await rescheduleFollowUp({ lead: freshLead, nextAt: null, nextTz: null, actorId: user.id }, tx);
        }
      });
    } catch (cause) {
      if (cause instanceof MutationAuthorizationError) {
        sendAuthorizationError(res, cause);
        return;
      }
      throw cause;
    }

    res.status(201).json({ lead: await reloadWorkspace(id, user.id) });
  });

  router.patch("/:id/activities/:activityId", async (req, res) => {
    const id = parseLeadId(req.params.id);
    const activityId = parseLeadId(req.params.activityId);
    if (id === null || activityId === null) {
      res.status(400).json({ error: "Invalid activity" });
      return;
    }
    const parsed = activityUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      fieldError(res, String(issue?.path[0] ?? "summary"), issue?.message ?? "Invalid input");
      return;
    }
    const initialCheck = await loadAccessibleLead(res, id);
    if (!initialCheck) {
      return;
    }
    const user = actor(res);

    try {
      await prisma.$transaction(async (tx) => {
        const authorized = await authorizeMutation(tx, { actorId: user.id, explicitEntityId: activeEntityId(res), requiredModule: "leads" });
        const freshLead = await authorizeLeadTarget(tx, id, authorized.actor, authorized.entityId);
        // SPEC-0004-ADD-015: a closed lead keeps its notes as written; new notes are still allowed.
        assertLeadOpen(freshLead, "summary");

        const activity = await tx.activity.findFirst({ where: { id: activityId, leadId: freshLead.id } });
        if (!activity) {
          throw new MutationAuthorizationError("Activity not found", 404);
        }
        if (!isActivityEditable(activity.type, activity.summary)) {
          throw new MutationAuthorizationError("This activity cannot be edited.", 400, "activity");
        }

        const changes: Record<string, { from: string; to: string }> = {};
        if (activity.type !== parsed.data.type) {
          changes.type = { from: activity.type, to: parsed.data.type };
        }
        if (activity.summary !== parsed.data.summary) {
          changes.summary = { from: activity.summary, to: parsed.data.summary };
        }
        if (Object.keys(changes).length === 0) {
          throw new MutationAuthorizationError("No changes were made to this activity.", 400, "summary");
        }

        await tx.editAuditLog.create({
          data: {
            leadId: freshLead.id,
            activityId: activity.id,
            editedBy: user.id,
            editKind: "activity",
            changes,
          },
        });
        await tx.activity.update({
          where: { id: activity.id },
          data: {
            type: parsed.data.type,
            summary: parsed.data.summary,
            editedAt: new Date(),
            editedBy: user.id,
          },
        });
      });
    } catch (cause) {
      if (cause instanceof MutationAuthorizationError) {
        sendAuthorizationError(res, cause);
        return;
      }
      throw cause;
    }

    res.json({ lead: await reloadWorkspace(id, user.id) });
  });

  router.post("/:id/documents", leadFileUpload, async (req, res, next) => {
    const upload = (req as unknown as { file?: { originalname: string; mimetype: string; path: string; size: number } }).file;
    const discard = async () => {
      if (upload) await unlink(upload.path).catch(() => undefined);
    };
    const id = parseLeadId(req.params.id);
    if (id === null) {
      await discard();
      res.status(400).json({ error: "Invalid lead" });
      return;
    }
    const lead = await loadAccessibleLead(res, id);
    if (!lead) {
      await discard();
      return;
    }
    if (!upload) {
      fieldError(res, "quoteDocument", "Choose a file to upload.");
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const displayName = typeof body.displayName === "string" ? body.displayName.trim() : "";
    const details = typeof body.details === "string" ? body.details.trim() : "";
    if (displayName.length > 255 || details.length > 2000) {
      await discard();
      fieldError(res, displayName.length > 255 ? "displayName" : "details", displayName.length > 255 ? "The name must be 255 characters or fewer." : "The details must be 2000 characters or fewer.");
      return;
    }
    try {
      await storeLeadFile(
        { lead, actor: actor(res), originalName: displayName || upload.originalname, mimeType: upload.mimetype, tempPath: upload.path, size: upload.size, details },
        async (tx) => {
          const authorized = await authorizeMutation(tx, {
            actorId: actor(res).id,
            explicitEntityId: activeEntityId(res),
            requiredModule: "leads",
          });
          await authorizeLeadTarget(tx, id, authorized.actor, authorized.entityId);
        },
      );
      res.status(201).json({ lead: await reloadWorkspace(id, actor(res).id) });
    } catch (error) {
      if (error instanceof MutationAuthorizationError) {
        res.status(error.status).json({ error: error.message });
        return;
      }
      if (error instanceof UploadError) {
        fieldError(res, error.field, error.message);
        return;
      }
      next(error);
    }
  });

  router.get("/:id/documents/:documentId/download", async (req, res) => {
    await sendLeadDocument(req, res, "attachment");
  });

  router.get("/:id/documents/:documentId", async (req, res) => {
    await sendLeadDocument(req, res, "inline");
  });

  router.delete("/:id/documents/:documentId", async (req, res) => {
    const id = parseLeadId(req.params.id);
    const documentId = parseLeadId(req.params.documentId);
    if (id === null || documentId === null) {
      res.status(400).json({ error: "Invalid document" });
      return;
    }
    // Initial, feedback-only check: not authoritative — the fresh re-check inside
    // deleteLeadDocument's own transaction, below, is.
    const initialCheck = await loadAccessibleLead(res, id);
    if (!initialCheck) {
      return;
    }
    let document;
    try {
      document = await deleteLeadDocument(
        {
          leadId: id,
          documentId,
          actor: actor(res),
        },
        async (tx) => {
          const authorized = await authorizeMutation(tx, {
            actorId: actor(res).id,
            explicitEntityId: activeEntityId(res),
            requiredModule: "leads",
          });
          assertLeadOpen(await authorizeLeadTarget(tx, id, authorized.actor, authorized.entityId), "document");
        },
      );
    } catch (error) {
      if (error instanceof MutationAuthorizationError) {
        res.status(error.status).json({ error: error.message });
        return;
      }
      throw error;
    }
    if (!document) {
      res.status(404).json({ error: "Document not found" });
      return;
    }
    res.json({ lead: await reloadWorkspace(id, actor(res).id) });
  });

  router.use(multerErrorHandler);

  router.post("/:id/company", moveCompany);

  // SPEC-0004 documents table: edit a document's name and details (owner request 2026-12-22).
  router.patch("/:id/documents/:documentId", async (req, res) => {
    const id = parseLeadId(req.params.id);
    const documentId = parseLeadId(req.params.documentId);
    if (id === null || documentId === null) {
      res.status(400).json({ error: "Invalid document" });
      return;
    }
    const parsed = documentEditSchema.safeParse(req.body);
    if (!parsed.success || (parsed.data.originalName === undefined && parsed.data.description === undefined)) {
      fieldError(res, parsed.success ? "originalName" : String(parsed.error.issues[0]?.path[0] ?? "originalName"), parsed.success ? "Provide a name or details to change." : parsed.error.issues[0]?.message ?? "Invalid value");
      return;
    }
    if (!(await loadAccessibleLead(res, id))) {
      return;
    }
    const user = actor(res);
    try {
      await prisma.$transaction(async (tx) => {
        const authorized = await authorizeMutation(tx, { actorId: user.id, explicitEntityId: activeEntityId(res), requiredModule: "leads" });
        assertLeadOpen(await authorizeLeadTarget(tx, id, authorized.actor, authorized.entityId), "document");
        const existing = await tx.leadDocument.findFirst({ where: { id: documentId, leadId: id } });
        if (!existing) {
          throw new MutationAuthorizationError("Document not found", 404);
        }
        // SPEC-0005-ADD-002: an issued quotation file keeps its name; only its details can be edited.
        if (existing.documentType === "quotation" && parsed.data.originalName !== undefined && parsed.data.originalName !== existing.originalName) {
          throw new MutationAuthorizationError("An issued quotation file cannot be renamed.", 409);
        }
        const data = {
          ...(parsed.data.originalName !== undefined ? { originalName: parsed.data.originalName } : {}),
          ...(parsed.data.description !== undefined ? { description: parsed.data.description } : {}),
        };
        await tx.leadDocument.update({ where: { id: documentId }, data });
        await recordActivity(
          { leadId: id, type: "note", summary: `Document details edited: ${parsed.data.originalName ?? existing.originalName}`, actorId: user.id },
          tx,
        );
      });
      res.json({ lead: await reloadWorkspace(id, user.id) });
    } catch (error) {
      if (error instanceof MutationAuthorizationError) {
        res.status(error.status).json({ error: error.message });
        return;
      }
      throw error;
    }
  });

}

async function sendLeadDocument(
  req: import("express").Request,
  res: import("express").Response,
  disposition: "inline" | "attachment",
) {
  const id = parseLeadId(req.params.id);
  const documentId = parseLeadId(req.params.documentId);
  if (id === null || documentId === null) {
    res.status(400).json({ error: "Invalid document" });
    return;
  }
  const lead = await loadAccessibleLead(res, id);
  if (!lead) {
    return;
  }
  const document = await prisma.leadDocument.findFirst({
    where: { id: documentId, leadId: id },
  });
  if (!document) {
    res.status(404).json({ error: "Document not found" });
    return;
  }

  const filename = document.originalName.replaceAll('"', "");
  try {
    const absolute = absoluteUploadPath(document.path);
    await stat(absolute);
    // Any file type can be stored, so only PDFs may open in the browser; everything else downloads.
    const inlineOk = disposition === "inline" && document.mimeType === "application/pdf";
    res.setHeader("Content-Type", inlineOk ? "application/pdf" : "application/octet-stream");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Disposition", `${inlineOk ? "inline" : "attachment"}; filename="${filename}"`);
    createReadStream(absolute).pipe(res);
  } catch (error) {
    if (error instanceof UploadError) {
      res.status(404).json({ error: "Document not found" });
      return;
    }
    res.status(404).json({ error: "Document not found" });
  }
}

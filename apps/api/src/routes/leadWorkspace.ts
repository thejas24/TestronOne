import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import type { Router } from "express";
import {
  LEAD_STATUS_LABELS,
  allowedTransitions,
  isBackwardTransition,
  isLeadStatus,
  isLostReason,
  type PublicUser,
} from "@testron/shared";
import { z } from "zod";
import { storeQuoteDocument, deleteLeadDocument, UploadError } from "../lib/documents.js";
import { isDueOrOverdue, rescheduleFollowUp } from "../lib/followUp.js";
import { fieldError } from "../lib/http.js";
import { loadAccessibleLead, parseLeadId } from "../lib/leadAccess.js";
import { transitionStatus } from "../lib/leadStatus.js";
import { prisma } from "../lib/prisma.js";
import { isActivityEditable, toWorkspace, workspaceInclude } from "../lib/toLead.js";
import { absoluteUploadPath } from "../lib/uploads.js";
import { multerErrorHandler, optionalQuoteFile } from "../middleware/quoteUpload.js";

const followUpSchema = z
  .object({
    nextFollowUpAt: z.union([z.string().datetime(), z.literal(""), z.null()]).optional(),
    followUpTimezone: z.string().trim().max(64).optional().nullable(),
    clearNextFollowUp: z.boolean().optional(),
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

function actor(res: import("express").Response): PublicUser {
  return res.locals.user;
}

async function reloadWorkspace(id: number, userId: number) {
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

export function registerLeadWorkspace(router: Router) {
  router.patch("/:id/status", optionalQuoteFile, async (req, res, next) => {
    const id = parseLeadId(req.params.id);
    if (id === null) {
      res.status(400).json({ error: "Invalid lead" });
      return;
    }
    const lead = await loadAccessibleLead(res, id);
    if (!lead) {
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
    try {
      if (lead.status !== nextRaw) {
        const fromStatus = isLeadStatus(lead.status) ? lead.status : null;
        if (!fromStatus || !allowedTransitions(fromStatus).includes(nextRaw)) {
          fieldError(
            res,
            "status",
            `Cannot change status from ${fromStatus ? LEAD_STATUS_LABELS[fromStatus] : lead.status} to ${LEAD_STATUS_LABELS[nextRaw]}.`,
          );
          return;
        }

        if (nextRaw === "quotation_released") {
          fieldError(
            res,
            "status",
            "Release quotations from the quotation wizard using Create quotation on the review step.",
          );
          return;
        }

        if (nextRaw === "lost") {
          if (!isLostReason(lostReasonRaw)) {
            fieldError(res, "lostReason", "Select a reason for marking this lead as lost.");
            return;
          }
          if (lostNotesRaw.length > 2000) {
            fieldError(res, "lostReasonNotes", "Notes must be 2000 characters or fewer.");
            return;
          }
        }

        if (isBackwardTransition(fromStatus, nextRaw) && !reasonRaw) {
          fieldError(res, "reason", "Enter a reason for moving this lead back.");
          return;
        }
        if (reasonRaw.length > 2000) {
          fieldError(res, "reason", "Reason must be 2000 characters or fewer.");
          return;
        }
      }

      if (file) {
        fieldError(res, "quoteDocument", "Upload quotation documents from the quotation wizard, not when changing status.");
        return;
      }

      await transitionStatus(
        lead,
        nextRaw,
        actor(res),
        reasonRaw || null,
        nextRaw === "lost" && isLostReason(lostReasonRaw)
          ? { reason: lostReasonRaw, notes: lostNotesRaw || null }
          : null,
      );
      res.json({ lead: await reloadWorkspace(id, actor(res).id) });
    } catch (error) {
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
    const lead = await loadAccessibleLead(res, id);
    if (!lead) {
      return;
    }

    const clear = Boolean(parsed.data.clearNextFollowUp);
    const iso = parsed.data.nextFollowUpAt;
    if (!clear && !iso) {
      fieldError(res, "nextFollowUpAt", "Provide a follow-up date or select clear scheduled follow-up.");
      return;
    }

    const nextAt = clear || !iso ? null : new Date(iso);
    const updated = await rescheduleFollowUp({
      lead,
      nextAt,
      nextTz: parsed.data.followUpTimezone?.trim() || null,
      actorId: actor(res).id,
    });
    if (!updated) {
      fieldError(res, "nextFollowUpAt", "No changes were made to the follow-up date.");
      return;
    }
    res.json({ lead: await reloadWorkspace(id, actor(res).id) });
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
    const lead = await loadAccessibleLead(res, id);
    if (!lead) {
      return;
    }

    await prisma.activity.create({
      data: {
        leadId: lead.id,
        type: parsed.data.type,
        summary: parsed.data.summary,
        createdBy: actor(res).id,
      },
    });

    const clear = Boolean(parsed.data.clearNextFollowUp);
    const iso = parsed.data.nextFollowUpAt;
    if (clear) {
      await rescheduleFollowUp({
        lead,
        nextAt: null,
        nextTz: null,
        actorId: actor(res).id,
      });
    } else if (iso) {
      await rescheduleFollowUp({
        lead,
        nextAt: new Date(iso),
        nextTz: parsed.data.followUpTimezone?.trim() || null,
        actorId: actor(res).id,
      });
    } else if (parsed.data.summary.trim() && isDueOrOverdue(lead)) {
      await rescheduleFollowUp({
        lead,
        nextAt: null,
        nextTz: null,
        actorId: actor(res).id,
      });
    }

    res.status(201).json({ lead: await reloadWorkspace(id, actor(res).id) });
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
    const lead = await loadAccessibleLead(res, id);
    if (!lead) {
      return;
    }
    const activity = await prisma.activity.findFirst({
      where: { id: activityId, leadId: id },
    });
    if (!activity) {
      res.status(404).json({ error: "Activity not found" });
      return;
    }
    if (!isActivityEditable(activity.type, activity.summary)) {
      fieldError(res, "activity", "This activity cannot be edited.");
      return;
    }

    const changes: Record<string, { from: string; to: string }> = {};
    if (activity.type !== parsed.data.type) {
      changes.type = { from: activity.type, to: parsed.data.type };
    }
    if (activity.summary !== parsed.data.summary) {
      changes.summary = { from: activity.summary, to: parsed.data.summary };
    }
    if (Object.keys(changes).length === 0) {
      fieldError(res, "summary", "No changes were made to this activity.");
      return;
    }

    await prisma.editAuditLog.create({
      data: {
        leadId: lead.id,
        activityId: activity.id,
        editedBy: actor(res).id,
        editKind: "activity",
        changes,
      },
    });
    await prisma.activity.update({
      where: { id: activity.id },
      data: {
        type: parsed.data.type,
        summary: parsed.data.summary,
        editedAt: new Date(),
        editedBy: actor(res).id,
      },
    });

    res.json({ lead: await reloadWorkspace(id, actor(res).id) });
  });

  router.post("/:id/documents", optionalQuoteFile, async (req, res, next) => {
    const id = parseLeadId(req.params.id);
    if (id === null) {
      res.status(400).json({ error: "Invalid lead" });
      return;
    }
    const lead = await loadAccessibleLead(res, id);
    if (!lead) {
      return;
    }
    const file = quoteFile(req);
    if (!file) {
      fieldError(res, "quoteDocument", "Upload the quote document.");
      return;
    }
    try {
      await storeQuoteDocument({
        lead,
        actor: actor(res),
        originalName: file.originalname,
        mimeType: file.mimetype,
        buffer: file.buffer,
      });
      res.status(201).json({ lead: await reloadWorkspace(id, actor(res).id) });
    } catch (error) {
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
    const lead = await loadAccessibleLead(res, id);
    if (!lead) {
      return;
    }
    const document = await deleteLeadDocument({
      leadId: id,
      documentId,
      actor: actor(res),
    });
    if (!document) {
      res.status(404).json({ error: "Document not found" });
      return;
    }
    res.json({ lead: await reloadWorkspace(id, actor(res).id) });
  });

  router.use(multerErrorHandler);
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
    res.setHeader("Content-Type", document.mimeType || "application/octet-stream");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Disposition", `${disposition}; filename="${filename}"`);
    createReadStream(absolute).pipe(res);
  } catch (error) {
    if (error instanceof UploadError) {
      res.status(404).json({ error: "Document not found" });
      return;
    }
    res.status(404).json({ error: "Document not found" });
  }
}

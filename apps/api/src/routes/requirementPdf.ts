import { readFile, unlink } from "node:fs/promises";
import type { Lead, Prisma } from "@prisma/client";
import type { Router } from "express";
import {
  REQUIREMENT_FROZEN_MESSAGE,
  isRequirementFrozen,
  prefillAnswers,
  validateRequirementAnswers,
  type RequirementAnswers,
  type RequirementType,
} from "@testron/shared";
import { assertLeadOpen } from "../lib/leadClosed.js";
import { assertRequirementEditable } from "../lib/requirementFreeze.js";
import { storeLeadFile, UploadError } from "../lib/documents.js";
import { absoluteUploadPath } from "../lib/uploads.js";
import { fieldError } from "../lib/http.js";
import { loadAccessibleLead, parseLeadId } from "../lib/leadAccess.js";
import { recordActivity } from "../lib/leadStatus.js";
import { authorizeLeadTarget, authorizeMutation, MutationAuthorizationError } from "../lib/mutationAuthorization.js";
import { prisma } from "../lib/prisma.js";
import {
  buildPreview,
  checkPdfMeta,
  generateRequirementPdf,
  interpretPdfValues,
  mergePdfAnswers,
  readRequirementPdf,
  RequirementPdfError,
} from "../lib/requirementPdf.js";
import { answersOf, newRequirementToken, parseRequirementTypes, requirementExpiry } from "../lib/requirementRequests.js";
import { requirementPdfUpload } from "../middleware/requirementPdfUpload.js";
import { actor, activeEntityId, reloadWorkspace, sendAuthorizationError } from "./leadWorkspace.js";

/**
 * SPEC-0004-ADD-003: requirements by emailed fillable PDF, next to the customer link (ADD-002).
 * Download a fillable PDF of the lead's ticked forms, then upload the returned file: preview the
 * answers (nothing stored), and apply them (answers, the file in Documents and an activity line
 * in one transaction). Kept in its own file, sorted after publicForms.ts, so no existing
 * generated API id shifts.
 */
export function registerLeadRequirementPdf(router: Router) {

  /**
   * Review 2026-12-23: the same returned PDF could be applied twice, leaving two identical files in
   * Documents. Applying it again (for example with "replace" ticked the second time) still updates
   * the answers, but the file is not stored a second time. Compares the bytes with the lead's own uploaded documents of the same size (no hash
   * column needed); a file that can no longer be read is treated as different.
   */
  async function findIdenticalDocument(leadId: number, bytes: Buffer) {
    const candidates = await prisma.leadDocument.findMany({
      where: { leadId, size: bytes.length, path: { startsWith: "lead-documents/" } },
      orderBy: { createdAt: "asc" },
      select: { originalName: true, path: true, createdAt: true },
    });
    for (const doc of candidates) {
      const stored = await readFile(absoluteUploadPath(doc.path)).catch(() => null);
      if (stored && stored.equals(bytes)) return { fileName: doc.originalName, uploadedAt: doc.createdAt.toISOString() };
    }
    return null;
  }


  /** The answers the PDF starts from: the latest saved answers, else section 01 pre-filled from the lead. */
  async function pdfStartingAnswers(lead: Lead, types: RequirementType[]) {
    const latest = await prisma.leadRequirementRequest.findFirst({ where: { leadId: lead.id, entityId: lead.entityId }, orderBy: { createdAt: "desc" } });
    const stored = answersOf(latest ?? undefined);
    const answers: RequirementAnswers = {};
    for (const type of types) {
      answers[type] =
        stored[type] ??
        prefillAnswers(type, {
          companyName: lead.companyName,
          contactName: lead.contactPerson,
          email: lead.email,
          phone: lead.phone,
          website: lead.website,
          address: lead.companyAddress,
          country: lead.country,
        });
    }
    return answers;
  }

  router.get("/:id/requirement-pdf", async (req, res) => {
    const id = parseLeadId(req.params.id);
    if (id === null) {
      res.status(400).json({ error: "Invalid lead" });
      return;
    }
    const lead = await loadAccessibleLead(res, id);
    if (!lead) return;
    const types = parseRequirementTypes(lead.requirementTypes);
    if (!types.length) {
      res.status(409).json({ error: "Tick at least one requirement type first." });
      return;
    }
    const bytes = await generateRequirementPdf({ leadNumber: lead.leadNumber, companyName: lead.companyName, types, answers: await pdfStartingAnswers(lead, types) });
    const fileName = `${lead.leadNumber}-requirements.pdf`.replace(/[^A-Za-z0-9._-]/g, "_");
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.end(Buffer.from(bytes));
  });

  type IncomingPdf = { originalname: string; mimetype: string; path: string; size: number };

  /** Same entry checks for preview and apply: a lead the user can see, one PDF file, ticked types. */
  async function receivePdf(req: import("express").Request, res: import("express").Response) {
    const upload = (req as unknown as { file?: IncomingPdf }).file;
    const discard = async () => {
      if (upload) await unlink(upload.path).catch(() => undefined);
    };
    const id = parseLeadId(req.params.id);
    if (id === null) {
      await discard();
      res.status(400).json({ error: "Invalid lead" });
      return null;
    }
    const lead = await loadAccessibleLead(res, id);
    if (!lead) {
      await discard();
      return null;
    }
    if (!upload) {
      fieldError(res, "file", "Choose the filled PDF to upload.");
      return null;
    }
    const bytes = await readFile(upload.path);
    const name = upload.originalname.toLowerCase();
    // The content decides, not the browser's type label: Windows reports a PDF's type from the
    // registry, which some PDF apps set to an unusual value. The PDF header may sit anywhere in
    // the first 1024 bytes (ISO 32000-1, 7.5.2).
    if (!name.endsWith(".pdf")) {
      await discard();
      fieldError(res, "file", "Choose a file ending in .pdf.");
      return null;
    }
    if (!bytes.subarray(0, 1024).toString("latin1").includes("%PDF-")) {
      await discard();
      fieldError(res, "file", "This file is not a readable PDF. Download the form again, fill it in and save it as a PDF.");
      return null;
    }
    if (isRequirementFrozen(lead.status)) {
      await discard();
      res.status(409).json({ error: REQUIREMENT_FROZEN_MESSAGE, field: "file" });
      return null;
    }
    const types = parseRequirementTypes(lead.requirementTypes);
    if (!types.length) {
      await discard();
      res.status(409).json({ error: "Tick at least one requirement type first." });
      return null;
    }
    try {
      const read = await readRequirementPdf(new Uint8Array(bytes));
      const warnings = checkPdfMeta(read, lead.leadNumber);
      return { id, lead, upload, bytes, read, warnings, types, discard };
    } catch (error) {
      await discard();
      if (error instanceof RequirementPdfError) {
        res.status(error.status).json({ error: error.message, field: "file" });
        return null;
      }
      throw error;
    }
  }

  router.post("/:id/requirement-pdf/preview", requirementPdfUpload, async (req, res) => {
    const got = await receivePdf(req, res);
    if (!got) return;
    await got.discard();
    const latest = await prisma.leadRequirementRequest.findFirst({ where: { leadId: got.lead.id, entityId: got.lead.entityId }, orderBy: { createdAt: "desc" } });
    res.setHeader("Cache-Control", "no-store");
    const preview = buildPreview(got.upload.originalname.slice(0, 255), answersOf(latest ?? undefined), got.read, got.types, got.warnings);
    preview.alreadyUploaded = await findIdenticalDocument(got.lead.id, got.bytes);
    res.json({ preview });
  });

  router.post("/:id/requirement-pdf/apply", requirementPdfUpload, async (req, res, next) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const replace = body.replace === "true";
    const markSubmitted = body.markSubmitted === "true";
    const got = await receivePdf(req, res);
    if (!got) return;
    const duplicate = await findIdenticalDocument(got.lead.id, got.bytes);
    const user = actor(res);
    let summary = { filled: 0, replaced: 0 };
    try {
      const applyAnswers = async (tx: Prisma.TransactionClient) => {
        const authorized = await authorizeMutation(tx, { actorId: user.id, explicitEntityId: activeEntityId(res), requiredModule: "leads" });
        const lead = await authorizeLeadTarget(tx, got.id, authorized.actor, authorized.entityId);
        assertLeadOpen(lead, "file");
        assertRequirementEditable(lead, "file");
        const types = parseRequirementTypes(lead.requirementTypes);
        const interpreted = interpretPdfValues(got.read.values, types);
        const latest = await tx.leadRequirementRequest.findFirst({ where: { leadId: lead.id, entityId: lead.entityId }, orderBy: { createdAt: "desc" } });
        const current = answersOf(latest ?? undefined);
        const { rows, merged } = mergePdfAnswers(current, interpreted.answers, replace);
        const checked = validateRequirementAnswers(types, merged);
        if (!checked.ok) {
          throw new MutationAuthorizationError(checked.error, 400, "file");
        }
        summary = {
          filled: rows.filter((r) => r.state === "new").length,
          replaced: replace ? rows.filter((r) => r.state === "different").length : 0,
        };
        const answers: RequirementAnswers = { ...current, ...checked.value };
        if (latest && latest.status !== "revoked") {
          const status = markSubmitted || latest.status === "submitted" ? "submitted" : "in_progress";
          await tx.leadRequirementRequest.update({
            where: { id: latest.id },
            data: { answers: answers as object, status, submittedAt: markSubmitted ? new Date() : latest.submittedAt },
          });
        } else {
          // No usable link yet: keep the answers in a request whose link is never shown. To let the
          // customer continue online later, revoke it and create a link; the answers carry over.
          const { tokenHash } = newRequirementToken();
          await tx.leadRequirementRequest.create({
            data: {
              entityId: lead.entityId,
              leadId: lead.id,
              tokenHash,
              status: markSubmitted ? "submitted" : "in_progress",
              answers: answers as object,
              expiresAt: requirementExpiry(),
              createdBy: user.id,
              submittedAt: markSubmitted ? new Date() : null,
            },
          });
        }
        const parts = [`${summary.filled} filled`];
        if (replace) parts.push(`${summary.replaced} replaced`);
        if (interpreted.unknownFields.length) parts.push(`${interpreted.unknownFields.length} not recognised`);
        if (duplicate) parts.push("file already in Documents");
        await recordActivity(
          { leadId: lead.id, type: "note", summary: `Requirements PDF applied (${parts.join(", ")})${markSubmitted ? " and marked as submitted" : ""}.`, actorId: user.id },
          tx,
        );
      };
      if (duplicate) {
        try {
          await prisma.$transaction(applyAnswers);
        } finally {
          await got.discard();
        }
      } else {
        await storeLeadFile(
          {
            lead: got.lead,
            actor: user,
            originalName: got.upload.originalname,
            mimeType: "application/pdf",
            tempPath: got.upload.path,
            size: got.upload.size,
            details: "Filled requirements PDF returned by the customer",
          },
          applyAnswers,
        );
      }
      res.setHeader("Cache-Control", "no-store");
      res.json({ lead: await reloadWorkspace(got.id, user.id), applied: summary, fileStored: !duplicate });
    } catch (error) {
      if (error instanceof MutationAuthorizationError) {
        sendAuthorizationError(res, error);
        return;
      }
      if (error instanceof UploadError) {
        fieldError(res, "file", error.message);
        return;
      }
      next(error);
    }
  });
}

import { Router } from "express";
import rateLimit from "express-rate-limit";
import type { Prisma } from "@prisma/client";
import { isLeadStatus, isQuotationRevisionReason, isQuotationStatus, resolveMoney, type PublicUser } from "@testron/shared";
import { fieldError } from "../lib/http.js";
import { canAccessLead, parseLeadId, visibleLeadWhere } from "../lib/leadAccess.js";
import { prisma } from "../lib/prisma.js";
import {
  quotationDetailInclude,
  startQuotationSchema,
  toQuotationDetail,
  updateQuotationDraftSchema,
} from "../lib/quotation.js";
import {
  CopyLineItemsError,
  copyQuotationLineItems,
  listQuotationLineItemSources,
} from "../lib/copyQuotationLineItems.js";
import { createQuotationRevision, QuotationRevisionError } from "../lib/createQuotationRevision.js";
import { getQuotationChanges, QuotationChangesError } from "../lib/quotationChanges.js";
import {
  isSubmitInfrastructureError,
  SubmitQuotationError,
  submitQuotation,
} from "../lib/submitQuotation.js";
import {
  PreviewQuotationPdfError,
  previewQuotationPdf,
} from "../lib/previewQuotationPdf.js";
import {
  PreviewQuotationHtmlError,
  previewQuotationHtml,
} from "../lib/previewQuotationHtml.js";
import {
  QuotationWizardError,
  attachWizardFields,
  autosaveQuotationDraft,
  saveQuotationWizardStep,
  startQuotation,
} from "../lib/quotationWizard.js";
import { ensureDraftQuotation } from "../lib/quotationDraft.js";
import {
  QuotationOutcomeError,
  recordQuotationOutcome,
} from "../lib/quotationOutcome.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireEntity } from "../middleware/requireEntity.js";
import { requireModule } from "../middleware/requireModule.js";
import { requireFreshPassword } from "../middleware/requireFreshPassword.js";
import { requireRole } from "../middleware/requireRole.js";
import { LIST_PAGE_SIZE, listPaginationMeta, parseListPage } from "../lib/listPagination.js";

export const quotationsRouter = Router();

quotationsRouter.get(
  "/:leadId/changes",
  requireAuth,
  requireFreshPassword,
  requireRole("admin", "sales", "super_admin"),
  requireEntity,
  async (req, res, next) => {
    const leadId = parseLeadId(req.params.leadId);
    if (leadId === null) {
      res.status(400).json({ error: "Invalid lead" });
      return;
    }
    try {
      const changes = await getQuotationChanges({
        leadId,
        toRaw: req.query.to,
        actor: actor(res),
        activeEntityId: activeEntityId(res),
      });
      res.json(changes);
    } catch (cause) {
      if (cause instanceof QuotationChangesError) {
        if (cause.status >= 500) {
          console.error("Quotation changes failed:", cause);
        }
        if (cause.field) {
          fieldError(res, cause.field, cause.message, cause.status);
          return;
        }
        res.status(cause.status).json({ error: cause.message });
        return;
      }
      next(cause);
    }
  },
);

quotationsRouter.use(
  requireAuth,
  requireFreshPassword,
  requireRole("admin", "sales", "super_admin"),
  requireEntity,
  requireModule("quotations"),
);

const QUOTATION_PIPELINE = ["quotation", "quotation_released"] as const;

const quotationPdfLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === "test",
  keyGenerator: (req) => String(req.session?.userId ?? req.ip),
  message: { error: "Too many PDF requests. Try again shortly." },
});

const quotationPreviewHtmlLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === "test" || process.env.NODE_ENV !== "production",
  keyGenerator: (req) => String(req.session?.userId ?? req.ip),
  message: { error: "Too many preview requests. Try again shortly." },
});

const quotationAutosaveLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === "test",
  keyGenerator: (req) => String(req.session?.userId ?? req.ip),
  message: { error: "Too many autosave requests. Try again shortly." },
});

function actor(res: import("express").Response): PublicUser {
  return res.locals.user;
}

function activeEntityId(res: import("express").Response): number {
  return res.locals.entityId as number;
}

function quotationListInclude() {
  return {
    lead: {
      include: {
        owner: { select: { id: true, name: true } },
      },
    },
  } as const;
}

function assertQuotationLeadAccess(
  res: import("express").Response,
  user: PublicUser,
  lead: { ownerId: number; entityId: number },
): boolean {
  const entityId = activeEntityId(res);
  if (lead.entityId !== entityId) {
    res.status(404).json({ error: "Quotation not found" });
    return false;
  }
  if (!canAccessLead(user, lead, entityId)) {
    res.status(403).json({ error: "Forbidden" });
    return false;
  }
  return true;
}

function sendOutcomeError(res: import("express").Response, cause: QuotationOutcomeError) {
  if (cause.field) {
    fieldError(res, cause.field, cause.message, cause.status);
    return;
  }
  res.status(cause.status).json({ error: cause.message });
}

function sendWizardError(res: import("express").Response, cause: QuotationWizardError) {
  if (cause.field) {
    fieldError(res, cause.field, cause.message, cause.status);
    return;
  }
  res.status(cause.status).json({ error: cause.message });
}

quotationsRouter.get("/", async (req, res) => {
  const user = actor(res);
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
  const quotationStatusRaw =
    typeof req.query.quotationStatus === "string" ? req.query.quotationStatus.trim() : "";
  const quotationStatusFilter =
    quotationStatusRaw.length > 0
      ? isQuotationStatus(quotationStatusRaw)
        ? quotationStatusRaw
        : "invalid"
      : undefined;

  if (quotationStatusFilter === "invalid") {
    fieldError(res, "quotationStatus", "Invalid quotation status");
    return;
  }

  const baseLeadWhere: Prisma.LeadWhereInput = {
    ...visibleLeadWhere(user, activeEntityId(res)),
    status: { in: [...QUOTATION_PIPELINE] },
  };

  const statusClause: Prisma.QuotationWhereInput = quotationStatusFilter
    ? { status: quotationStatusFilter }
    : {};

  const where: Prisma.QuotationWhereInput = search
    ? {
        ...statusClause,
        OR: [
          { quotationNumber: { contains: search }, lead: baseLeadWhere },
          {
            lead: {
              ...baseLeadWhere,
              OR: [
                { leadNumber: { contains: search } },
                { customerName: { contains: search } },
                { companyName: { contains: search } },
              ],
            },
          },
        ],
      }
    : { ...statusClause, lead: baseLeadWhere };

  const pageRaw = parseListPage(req.query.page);
  if (pageRaw === "invalid") {
    fieldError(res, "page", "Invalid page");
    return;
  }
  const skip = (pageRaw - 1) * LIST_PAGE_SIZE;

  const [quotations, total] = await Promise.all([
    prisma.quotation.findMany({
      where,
      include: quotationListInclude(),
      orderBy: { updatedAt: "desc" },
      skip,
      take: LIST_PAGE_SIZE,
    }),
    prisma.quotation.count({ where }),
  ]);

  const items = quotations.map((row) => {
    const lead = row.lead;
    if (!isLeadStatus(lead.status)) {
      throw new Error(`Invalid lead status stored for lead ${lead.id}`);
    }
    if (!isQuotationStatus(row.status)) {
      throw new Error(`Invalid quotation status stored for ${row.quotationNumber}`);
    }
    return {
      leadId: lead.id,
      leadNumber: lead.leadNumber,
      customerName: lead.customerName,
      companyName: lead.companyName,
      leadStatus: lead.status,
      quotationNumber: row.quotationNumber,
      revision: row.revision,
      quotationStatus: row.status,
      grandTotal: resolveMoney(row.grandTotal, row.grandTotalMinor),
      owner: { id: lead.owner.id, name: lead.owner.name },
      updatedAt: row.updatedAt.toISOString(),
    };
  });

  res.json({
    quotations: items,
    ...listPaginationMeta(total, pageRaw),
  });
});

quotationsRouter.get("/line-item-sources", async (req, res) => {
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
  const excludeLeadIdRaw = typeof req.query.excludeLeadId === "string" ? req.query.excludeLeadId : "";
  const excludeLeadId = excludeLeadIdRaw ? Number(excludeLeadIdRaw) : undefined;
  const sources = await listQuotationLineItemSources(actor(res), activeEntityId(res), {
    search: search || undefined,
    excludeLeadId: Number.isInteger(excludeLeadId) ? excludeLeadId : undefined,
  });
  res.json({ sources });
});

quotationsRouter.post("/:leadId/start", async (req, res) => {
  const leadId = parseLeadId(req.params.leadId);
  if (leadId === null) {
    res.status(400).json({ error: "Invalid lead" });
    return;
  }

  const parsed = startQuotationSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    fieldError(res, String(issue?.path[0] ?? "issuingEntityCode"), issue?.message ?? "Invalid input");
    return;
  }

  try {
    const detail = await startQuotation({
      leadId,
      input: parsed.data,
      actor: actor(res),
      activeEntityId: activeEntityId(res),
    });
    res.json(detail);
  } catch (cause) {
    if (cause instanceof QuotationWizardError) {
      sendWizardError(res, cause);
      return;
    }
    throw cause;
  }
});

quotationsRouter.patch("/:leadId/outcome", async (req, res) => {
  const leadId = parseLeadId(req.params.leadId);
  if (leadId === null) {
    res.status(400).json({ error: "Invalid lead" });
    return;
  }

  try {
    const detail = await recordQuotationOutcome({
      leadId,
      body: req.body,
      actor: actor(res),
      activeEntityId: activeEntityId(res),
    });
    res.json(detail);
  } catch (cause) {
    if (cause instanceof QuotationOutcomeError) {
      sendOutcomeError(res, cause);
      return;
    }
    throw cause;
  }
});

quotationsRouter.post("/:leadId/copy-line-items", async (req, res) => {
  const leadId = parseLeadId(req.params.leadId);
  if (leadId === null) {
    res.status(400).json({ error: "Invalid lead" });
    return;
  }
  const sourceLeadId = Number(req.body?.sourceLeadId);
  if (!Number.isInteger(sourceLeadId)) {
    fieldError(res, "sourceLeadId", "Invalid source lead");
    return;
  }
  try {
    const detail = await copyQuotationLineItems({
      targetLeadId: leadId,
      sourceLeadId,
      actor: actor(res),
      activeEntityId: activeEntityId(res),
      replace: req.body?.replace === true,
    });
    const quotation = await prisma.quotation.findFirst({
      where: { leadId },
      include: quotationDetailInclude(),
    });
    if (!quotation) {
      res.status(404).json({ error: "Quotation not found" });
      return;
    }
    const wizard = await attachWizardFields(detail, actor(res), quotation.issuingEntityCode);
    res.json(wizard);
  } catch (cause) {
    if (cause instanceof CopyLineItemsError) {
      if (cause.field) {
        fieldError(res, cause.field, cause.message, cause.status);
        return;
      }
      res.status(cause.status).json({ error: cause.message });
      return;
    }
    throw cause;
  }
});

quotationsRouter.post("/:leadId/revision", async (req, res) => {
  const leadId = parseLeadId(req.params.leadId);
  if (leadId === null) {
    res.status(400).json({ error: "Invalid lead" });
    return;
  }
  const lead = await prisma.lead.findFirst({
    where: { id: leadId, entityId: activeEntityId(res) },
  });
  if (!lead || !canAccessLead(actor(res), lead, activeEntityId(res))) {
    res.status(404).json({ error: "Lead not found" });
    return;
  }
  const reason = typeof req.body?.reason === "string" ? req.body.reason.trim() : "";
  if (!isQuotationRevisionReason(reason)) {
    fieldError(res, "reason", "Select Negotiation or Re-Quote.");
    return;
  }
  try {
    await createQuotationRevision(lead, actor(res), reason, activeEntityId(res));
    const quotation = await prisma.quotation.findFirst({
      where: { leadId },
      include: quotationDetailInclude(),
    });
    if (!quotation) {
      res.status(404).json({ error: "Quotation not found" });
      return;
    }
    const detail = await toQuotationDetail(quotation);
    const wizard = await attachWizardFields(detail, actor(res), quotation.issuingEntityCode);
    res.json(wizard);
  } catch (cause) {
    if (cause instanceof QuotationRevisionError) {
      if (cause.field) {
        fieldError(res, cause.field, cause.message, cause.status);
        return;
      }
      res.status(cause.status).json({ error: cause.message });
      return;
    }
    throw cause;
  }
});

quotationsRouter.patch("/:leadId/draft", quotationAutosaveLimiter, async (req, res) => {
  const leadId = parseLeadId(req.params.leadId);
  if (leadId === null) {
    res.status(400).json({ error: "Invalid lead" });
    return;
  }

  try {
    const detail = await autosaveQuotationDraft({
      leadId,
      body: req.body,
      actor: actor(res),
      activeEntityId: activeEntityId(res),
    });
    res.json(detail);
  } catch (cause) {
    if (cause instanceof QuotationWizardError) {
      sendWizardError(res, cause);
      return;
    }
    throw cause;
  }
});

quotationsRouter.patch("/:leadId/step/:step", async (req, res) => {
  const leadId = parseLeadId(req.params.leadId);
  if (leadId === null) {
    res.status(400).json({ error: "Invalid lead" });
    return;
  }

  try {
    const detail = await saveQuotationWizardStep({
      leadId,
      step: String(req.params.step),
      body: req.body,
      actor: actor(res),
      activeEntityId: activeEntityId(res),
    });
    res.json(detail);
  } catch (cause) {
    if (cause instanceof QuotationWizardError) {
      sendWizardError(res, cause);
      return;
    }
    throw cause;
  }
});

quotationsRouter.get("/:leadId", async (req, res) => {
  const leadId = parseLeadId(req.params.leadId);
  if (leadId === null) {
    res.status(400).json({ error: "Invalid lead" });
    return;
  }

  const user = actor(res);
  const quotation = await prisma.quotation.findFirst({
    where: { leadId },
    include: quotationDetailInclude(),
  });

  if (!quotation) {
    res.status(404).json({ error: "Quotation not found" });
    return;
  }

  const lead = quotation.lead;
  if (!assertQuotationLeadAccess(res, user, lead)) {
    return;
  }

  if (!isLeadStatus(lead.status)) {
    res.status(500).json({ error: "Invalid lead status" });
    return;
  }

  res.json(await attachWizardFields(await toQuotationDetail(quotation), user, quotation.issuingEntityCode));
});

quotationsRouter.post("/:leadId/preview-pdf", quotationPdfLimiter, async (req, res) => {
  const leadId = parseLeadId(req.params.leadId);
  if (leadId === null) {
    res.status(400).json({ error: "Invalid lead" });
    return;
  }

  const parsed = updateQuotationDraftSchema.safeParse(req.body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path.join(".") || "quotation";
    fieldError(res, path, issue?.message ?? "Invalid input");
    return;
  }

  try {
    const pdf = await previewQuotationPdf({
      leadId,
      input: parsed.data,
      actor: actor(res),
      activeEntityId: activeEntityId(res),
    });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `inline; filename="quotation-preview-${leadId}.pdf"`,
    );
    res.send(pdf);
  } catch (cause) {
    if (cause instanceof PreviewQuotationPdfError) {
      if (cause.message === "Forbidden") {
        res.status(403).json({ error: cause.message });
        return;
      }
      if (cause.message === "Quotation not found") {
        res.status(404).json({ error: cause.message });
        return;
      }
      if (cause.field) {
        fieldError(res, cause.field, cause.message);
        return;
      }
      res.status(400).json({ error: cause.message });
      return;
    }
    const message = cause instanceof Error ? cause.message : "Failed to render preview PDF";
    res.status(503).json({ error: message });
  }
});

quotationsRouter.post("/:leadId/preview-html", quotationPreviewHtmlLimiter, async (req, res) => {
  const leadId = parseLeadId(req.params.leadId);
  if (leadId === null) {
    res.status(400).json({ error: "Invalid lead" });
    return;
  }

  const parsed = updateQuotationDraftSchema.safeParse(req.body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path.join(".") || "quotation";
    fieldError(res, path, issue?.message ?? "Invalid input");
    return;
  }

  try {
    const html = await previewQuotationHtml({
      leadId,
      input: parsed.data,
      actor: actor(res),
      activeEntityId: activeEntityId(res),
    });
    res.type("html").send(html);
  } catch (cause) {
    if (cause instanceof PreviewQuotationHtmlError) {
      if (cause.message === "Forbidden") {
        res.status(403).json({ error: cause.message });
        return;
      }
      if (cause.message === "Quotation not found") {
        res.status(404).json({ error: cause.message });
        return;
      }
      if (cause.field) {
        fieldError(res, cause.field, cause.message);
        return;
      }
      res.status(400).json({ error: cause.message });
      return;
    }
    const message = cause instanceof Error ? cause.message : "Failed to render preview HTML";
    res.status(503).json({ error: message });
  }
});

quotationsRouter.post("/:leadId/submit", quotationPdfLimiter, async (req, res, next) => {
  const leadId = parseLeadId(req.params.leadId);
  if (leadId === null) {
    res.status(400).json({ error: "Invalid lead" });
    return;
  }

  const parsed = updateQuotationDraftSchema.safeParse(req.body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path.join(".") || "quotation";
    fieldError(res, path, issue?.message ?? "Invalid input");
    return;
  }

  try {
    const result = await submitQuotation({
      leadId,
      input: parsed.data,
      actor: actor(res),
      activeEntityId: activeEntityId(res),
    });
    res.json(result);
  } catch (cause) {
    if (cause instanceof SubmitQuotationError) {
      if (cause.message === "Forbidden") {
        res.status(403).json({ error: cause.message });
        return;
      }
      if (cause.message === "Quotation not found") {
        res.status(404).json({ error: cause.message });
        return;
      }
      if (cause.field) {
        fieldError(res, cause.field, cause.message);
        return;
      }
      res.status(400).json({ error: cause.message });
      return;
    }
    if (isSubmitInfrastructureError(cause)) {
      res.status(cause.message.includes("busy") ? 503 : 500).json({ error: cause.message });
      return;
    }
    next(cause);
  }
});

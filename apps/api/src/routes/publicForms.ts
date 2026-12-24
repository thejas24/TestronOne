import { Router, type Request, type Response } from "express";
import rateLimit from "express-rate-limit";
import {
  CUSTOMER_FORM_SUMMARY_PREFIX,
  LEAD_CLOSED_STATUSES,
  REQUIREMENT_FROZEN_STATUSES,
  mergeAnswers,
  prefillAnswers,
  validateRequirementAnswers,
  type RequirementAnswers,
  type RequirementType,
} from "@testron/shared";
import { prisma } from "../lib/prisma.js";
import {
  answersOf,
  effectiveRequestStatus,
  hashRequirementToken,
  parseRequirementTypes,
} from "../lib/requirementRequests.js";

/**
 * SPEC-0004-ADD-002 public customer requirements form. Authenticated only by an unguessable token
 * (stored as a SHA-256 hash). No cookies or session. Every refusal uses one generic message so a
 * probe cannot tell an unknown, revoked or expired token apart.
 */
export const publicFormsRouter = Router();

const GENERIC = { error: "This link is no longer available. Please contact Testron for a new one." };

const skipInTest = () => process.env.NODE_ENV === "test";

const ipLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 400,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTest,
  message: { error: "Too many requests. Try again later." },
});

const tokenLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTest,
  keyGenerator: (req) => `form:${String(req.params.token ?? "").slice(0, 80)}`,
  validate: false,
  message: { error: "Too many requests. Try again later." },
});

publicFormsRouter.use("/forms", (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  next();
});

async function findByToken(token: unknown) {
  if (typeof token !== "string" || token.length < 20 || token.length > 100) {
    return null;
  }
  return prisma.leadRequirementRequest.findUnique({
    where: { tokenHash: hashRequirementToken(token) },
    include: { lead: true },
  });
}

function sendForm(res: Response, row: NonNullable<Awaited<ReturnType<typeof findByToken>>>) {
  const types = parseRequirementTypes(row.lead.requirementTypes);
  const stored = answersOf(row);
  const answers: RequirementAnswers = {};
  // SPEC-0004-ADD-004: the page saves only the questions the customer changed, measured against
  // what was stored. A type shown with pre-filled answers has nothing stored yet, so the page must
  // treat it as empty, or the pre-filled answers would never be saved.
  const prefilled: RequirementType[] = [];
  for (const type of types) {
    if (!stored[type]) prefilled.push(type);
    answers[type] =
      stored[type] ??
      prefillAnswers(type, {
        companyName: row.lead.companyName,
        contactName: row.lead.contactPerson,
        email: row.lead.email,
        phone: row.lead.phone,
        website: row.lead.website,
        address: row.lead.companyAddress,
        country: row.lead.country,
      });
  }
  const status = effectiveRequestStatus(row);
  res.json({
    form: {
      status,
      readOnly: status === "submitted",
      types,
      answers,
      prefilled,
      expiresAt: row.expiresAt.toISOString(),
      submittedAt: row.submittedAt?.toISOString() ?? null,
    },
  });
}

/** Usable for reading: not revoked or expired. A submitted link stays readable (read-only). */
function readable(row: Awaited<ReturnType<typeof findByToken>>) {
  if (!row) return false;
  const status = effectiveRequestStatus(row);
  return status === "sent" || status === "in_progress" || status === "submitted";
}

/** Writable: still open for the customer. */
function writable(row: Awaited<ReturnType<typeof findByToken>>) {
  if (!row) return false;
  const status = effectiveRequestStatus(row);
  return status === "sent" || status === "in_progress";
}

publicFormsRouter.get("/forms/:token", ipLimiter, tokenLimiter, async (req: Request, res: Response) => {
  const row = await findByToken(req.params.token);
  if (!row || !readable(row)) {
    res.status(404).json(GENERIC);
    return;
  }
  if (!row.firstOpenedAt) {
    await prisma.leadRequirementRequest.updateMany({ where: { id: row.id, firstOpenedAt: null }, data: { firstOpenedAt: new Date() } });
  }
  sendForm(res, row);
});

async function save(req: Request, res: Response, submit: boolean) {
  const row = await findByToken(req.params.token);
  if (!row || !writable(row)) {
    res.status(404).json(GENERIC);
    return;
  }
  const body = req.body as { answers?: unknown } | undefined;
  const types = parseRequirementTypes(row.lead.requirementTypes);
  let incoming: RequirementAnswers = {};
  if (body && body.answers !== undefined) {
    const checked = validateRequirementAnswers(types, body.answers);
    if (!checked.ok) {
      res.status(400).json({ error: checked.error });
      return;
    }
    incoming = checked.value;
  } else if (!submit) {
    res.status(400).json({ error: "Provide the answers to save." });
    return;
  }
  const now = new Date();
  // The status guard keeps a draft from overwriting a revoke or submit that landed meanwhile; the
  // submit activity is written in the same transaction as the status change.
  const changed = await prisma.$transaction(async (tx) => {
    // SPEC-0004-ADD-004: merge question by question onto the answers as they are now, read inside
    // the transaction, so answers staff saved since the customer opened the form are kept.
    const fresh = await tx.leadRequirementRequest.findUnique({ where: { id: row.id } });
    if (!fresh) return 0;
    const merged = mergeAnswers(answersOf(fresh), incoming);
    const result = await tx.leadRequirementRequest.updateMany({
      // SPEC-0005-ADD-002: never once the lead has moved to Quotation (its link is closed then too).
      where: { id: row.id, status: { in: ["sent", "in_progress"] }, lead: { status: { notIn: [...REQUIREMENT_FROZEN_STATUSES, ...LEAD_CLOSED_STATUSES] } } },
      data: { answers: merged as object, status: submit ? "submitted" : "in_progress", submittedAt: submit ? now : null },
    });
    if (result.count > 0 && submit) {
      await tx.activity.create({
        data: { leadId: row.leadId, type: "note", summary: `${CUSTOMER_FORM_SUMMARY_PREFIX}.`, createdBy: row.createdBy },
      });
    }
    return result.count;
  });
  if (changed === 0) {
    res.status(404).json(GENERIC);
    return;
  }
  res.json({ ok: true, status: submit ? "submitted" : "in_progress", savedAt: now.toISOString() });
}

publicFormsRouter.put("/forms/:token", ipLimiter, tokenLimiter, (req, res) => save(req, res, false));
publicFormsRouter.post("/forms/:token/submit", ipLimiter, tokenLimiter, (req, res) => save(req, res, true));

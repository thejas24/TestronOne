import { Router, type Response } from "express";
import { z } from "zod";
import type { PublicUser } from "@testron/shared";
import { fieldError } from "../lib/http.js";
import { prisma } from "../lib/prisma.js";
import { classifyMatch } from "../lib/companyMatching.js";
import { authorizeMutation, authorizeOwnerCandidate, MutationAuthorizationError } from "../lib/mutationAuthorization.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireEntity } from "../middleware/requireEntity.js";
import { requireFreshPassword } from "../middleware/requireFreshPassword.js";
import { requireModule } from "../middleware/requireModule.js";
import { requireRole } from "../middleware/requireRole.js";

/**
 * SPEC-0014-ADD-001 (approved 2026-12-22): Enquiry Inbox. Staff with the Leads module grant review
 * website enquiries in their active entity and close them: qualified (through POST /api/leads with
 * `enquiryId`, so the lead and the enquiry change in one transaction) or rejected here with a reason.
 * rawPayload and the source fields are never edited.
 */
export const enquiriesRouter = Router();
enquiriesRouter.use(requireAuth, requireFreshPassword, requireRole("admin", "sales", "super_admin"), requireEntity, requireModule("leads"));

const entityOf = (res: Response) => res.locals.entityId as number;
const userOf = (res: Response) => res.locals.user as PublicUser;
const PAGE_SIZE = 25;
export const ENQUIRY_REJECT_REASONS = ["spam", "duplicate", "not_relevant", "other"] as const;

function parseId(value: unknown): number | null {
  const n = typeof value === "string" ? Number(value) : NaN;
  return Number.isInteger(n) && n > 0 ? n : null;
}

const row = (e: {
  id: number; sourceName: string; sourceCompanyName: string; sourceEmail: string; sourcePhone: string; sourceCountry: string;
  status: string; submittedAt: Date; handledAt: Date | null; closeReason: string | null; qualifiedLeadId: number | null; companyId: number | null;
  assignedTo: number | null; contactedAt: Date | null; contactNote: string | null;
  handler?: { name: string } | null; assignee?: { name: string } | null; contacter?: { name: string } | null;
}) => ({
  id: e.id, sourceName: e.sourceName, sourceCompanyName: e.sourceCompanyName, sourceEmail: e.sourceEmail,
  sourcePhone: e.sourcePhone, sourceCountry: e.sourceCountry, status: e.status,
  submittedAt: e.submittedAt.toISOString(), handledAt: e.handledAt?.toISOString() ?? null,
  handledByName: e.handler?.name ?? null, closeReason: e.closeReason, qualifiedLeadId: e.qualifiedLeadId, companyId: e.companyId,
  assignedTo: e.assignedTo, assignedToName: e.assignee?.name ?? null,
  contactedAt: e.contactedAt?.toISOString() ?? null, contactedByName: e.contacter?.name ?? null, contactNote: e.contactNote,
});
const rowInclude = { handler: { select: { name: true } }, assignee: { select: { name: true } }, contacter: { select: { name: true } } } as const;
const OPEN = ["new", "contacted"];

// A02 list ---------------------------------------------------------------------------------
enquiriesRouter.get("/", async (req, res) => {
  const status = typeof req.query.status === "string" ? req.query.status : "new";
  if (!["new", "contacted", "open", "qualified", "rejected", "closed", "all"].includes(status)) {
    return fieldError(res, "status", "Invalid status");
  }
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  const page = Math.max(parseId(req.query.page) ?? 1, 1);
  const where = {
    entityId: entityOf(res),
    ...(status === "all" ? {} : status === "closed" ? { status: { in: ["qualified", "rejected"] } } : status === "open" ? { status: { in: OPEN } } : { status }),
    ...(req.query.mine === "1" ? { assignedTo: userOf(res).id } : {}),
    ...(q ? { OR: [{ sourceName: { contains: q } }, { sourceCompanyName: { contains: q } }, { sourceEmail: { contains: q } }] } : {}),
  };
  const [items, total] = await Promise.all([
    prisma.enquiry.findMany({ where, orderBy: { submittedAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE, include: rowInclude }),
    prisma.enquiry.count({ where }),
  ]);
  res.json({ items: items.map(row), total, page, pageSize: PAGE_SIZE });
});

// A03 count of New (sidebar badge) -----------------------------------------------------------
enquiriesRouter.get("/count", async (_req, res) => {
  res.json({ new: await prisma.enquiry.count({ where: { entityId: entityOf(res), status: "new" } }) });
});

// A04 detail ---------------------------------------------------------------------------------
enquiriesRouter.get("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return void res.status(400).json({ error: "Invalid enquiry" });
  const e = await prisma.enquiry.findFirst({ where: { id, entityId: entityOf(res) }, include: rowInclude });
  if (!e) return void res.status(404).json({ error: "Enquiry not found" });
  const payload = (e.rawPayload ?? {}) as Record<string, unknown>;
  const website = typeof payload.website === "string" ? payload.website : "";
  const companies = e.sourceCompanyName.trim()
    ? await prisma.company.findMany({
        where: { entityId: entityOf(res) },
        select: { id: true, reference: true, legalName: true, country: true, website: true, archivedAt: true },
      })
    : [];
  const suggestions = companies
    .map((c) => ({ c, m: classifyMatch({ legalName: e.sourceCompanyName, country: e.sourceCountry, website }, c) }))
    .filter((x) => x.m)
    .sort((a, b) => (a.m!.tier === b.m!.tier ? 0 : a.m!.tier === "strong" ? -1 : 1))
    .slice(0, 10)
    .map(({ c, m }) => ({ id: c.id, reference: c.reference, legalName: c.legalName, country: c.country, archived: !!c.archivedAt, tier: m!.tier, reasons: m!.reasons }));
  res.json({ enquiry: { ...row(e), rawPayload: payload }, suggestions });
});

// A05 reject ---------------------------------------------------------------------------------
const rejectSchema = z
  .object({ reason: z.enum(ENQUIRY_REJECT_REASONS), note: z.string().trim().max(500).optional() })
  .strict()
  .refine((v) => v.reason !== "other" || !!v.note, { message: "Add a note when the reason is Other.", path: ["note"] });

enquiriesRouter.post("/:id/reject", async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return void res.status(400).json({ error: "Invalid enquiry" });
  const parsed = rejectSchema.safeParse(req.body);
  if (!parsed.success) {
    return fieldError(res, String(parsed.error.issues[0]?.path[0] ?? "reason"), parsed.error.issues[0]?.message ?? "Invalid value");
  }
  const user = userOf(res);
  try {
    await prisma.$transaction(async (tx) => {
      const authorized = await authorizeMutation(tx, { actorId: user.id, explicitEntityId: entityOf(res), requiredModule: "leads" });
      const existing = await tx.enquiry.findFirst({ where: { id, entityId: authorized.entityId } });
      if (!existing) throw new MutationAuthorizationError("Enquiry not found", 404);
      const closed = await tx.enquiry.updateMany({
        where: { id, entityId: authorized.entityId, status: { in: OPEN } },
        data: {
          status: "rejected", handledBy: user.id, handledAt: new Date(),
          closeReason: parsed.data.note ? `${parsed.data.reason}: ${parsed.data.note}` : parsed.data.reason,
        },
      });
      if (closed.count !== 1) throw new MutationAuthorizationError("This enquiry has already been handled.", 409);
    });
  } catch (cause) {
    if (cause instanceof MutationAuthorizationError) return void res.status(cause.status).json({ error: cause.message });
    throw cause;
  }
  res.json({ ok: true });
});

// A06 mark contacted (SPEC-0014-ADD-002) -----------------------------------------------------
const contactedSchema = z.object({ note: z.string().trim().max(1000).optional() }).strict();

enquiriesRouter.post("/:id/contacted", async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return void res.status(400).json({ error: "Invalid enquiry" });
  const parsed = contactedSchema.safeParse(req.body ?? {});
  if (!parsed.success) return fieldError(res, "note", parsed.error.issues[0]?.message ?? "Invalid value");
  const user = userOf(res);
  try {
    await prisma.$transaction(async (tx) => {
      const authorized = await authorizeMutation(tx, { actorId: user.id, explicitEntityId: entityOf(res), requiredModule: "leads" });
      const existing = await tx.enquiry.findFirst({ where: { id, entityId: authorized.entityId } });
      if (!existing) throw new MutationAuthorizationError("Enquiry not found", 404);
      const done = await tx.enquiry.updateMany({
        where: { id, entityId: authorized.entityId, status: "new" },
        data: { status: "contacted", contactedAt: new Date(), contactedBy: user.id, contactNote: parsed.data.note || null },
      });
      if (done.count !== 1) throw new MutationAuthorizationError("This enquiry is not new any more.", 409);
    });
  } catch (cause) {
    if (cause instanceof MutationAuthorizationError) return void res.status(cause.status).json({ error: cause.message });
    throw cause;
  }
  res.json({ ok: true });
});

// A07 assign / unassign ----------------------------------------------------------------------
const assignSchema = z.object({ userId: z.number().int().positive().nullable() }).strict();

enquiriesRouter.post("/:id/assign", async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return void res.status(400).json({ error: "Invalid enquiry" });
  const parsed = assignSchema.safeParse(req.body);
  if (!parsed.success) return fieldError(res, "userId", "Choose a user or null to unassign");
  const user = userOf(res);
  try {
    await prisma.$transaction(async (tx) => {
      const authorized = await authorizeMutation(tx, { actorId: user.id, explicitEntityId: entityOf(res), requiredModule: "leads" });
      if (parsed.data.userId !== null && parsed.data.userId !== authorized.actor.id) {
        const candidate = await authorizeOwnerCandidate(tx, parsed.data.userId, authorized.entityId);
        if (!candidate) throw new MutationAuthorizationError("Assignee must be an active user with access to this entity", 400, "userId");
      }
      const existing = await tx.enquiry.findFirst({ where: { id, entityId: authorized.entityId } });
      if (!existing) throw new MutationAuthorizationError("Enquiry not found", 404);
      const done = await tx.enquiry.updateMany({
        where: { id, entityId: authorized.entityId, status: { in: OPEN } },
        data: { assignedTo: parsed.data.userId },
      });
      if (done.count !== 1) throw new MutationAuthorizationError("This enquiry has already been handled.", 409);
    });
  } catch (cause) {
    if (cause instanceof MutationAuthorizationError) return void res.status(cause.status).json(cause.field ? { error: cause.message, field: cause.field } : { error: cause.message });
    throw cause;
  }
  res.json({ ok: true });
});

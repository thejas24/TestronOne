import { Router } from "express";
import {
  LEAD_STATUSES,
  isAdminRole,
  isLeadFollowUpFilter,
  type PublicUser,
} from "@testron/shared";
import multer from "multer";
import { z } from "zod";
import { toCsv } from "../lib/csvSanitize.js";
import { unlinkStoredFiles } from "../lib/documents.js";
import { fieldError } from "../lib/http.js";
import {
  findOwnerCandidate,
  loadAccessibleLead,
  ownerCandidatesQuery,
  leadListInclude,
  parseLeadId,
  visibleLeadWhere,
} from "../lib/leadAccess.js";
import { findLeadDuplicates } from "../lib/leadDuplicates.js";
import { IMPORT_MAX_BYTES, ImportFileError, importLeadsFromCsv, templateRows } from "../lib/leadImport.js";
import { countryEntityMismatchMessage } from "../lib/countryEntityMismatch.js";
import { resolveEntityIdFromCountry } from "../lib/entityRouting.js";
import { recordActivity } from "../lib/leadStatus.js";
import { normalizeLeadWebsite } from "../lib/leadWebsite.js";
import { reserveLeadNumber } from "../lib/numberSequence.js";
import { prisma } from "../lib/prisma.js";
import {
  classifyFollowUp,
  isValidTimeZone,
  matchesReminderFilter,
  processTimezone,
} from "../lib/reminderBuckets.js";
import { toLead, toWorkspace } from "../lib/toLead.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireEntity } from "../middleware/requireEntity.js";
import { requireModule } from "../middleware/requireModule.js";
import { requireFreshPassword } from "../middleware/requireFreshPassword.js";
import { requireRole } from "../middleware/requireRole.js";
import { LIST_PAGE_SIZE, listPaginationMeta, parseListPage } from "../lib/listPagination.js";
import { StaleActorAuthorizationError } from "../lib/staleActorAuthorization.js";
import {
  authorizeLeadTarget,
  authorizeMutation,
  authorizeOwnerCandidate,
  MutationAuthorizationError,
} from "../lib/mutationAuthorization.js";
import { registerLeadWorkspace } from "./leadWorkspace.js";

export const leadsRouter = Router();

leadsRouter.use(
  requireAuth,
  requireFreshPassword,
  requireRole("admin", "sales", "super_admin"),
  requireEntity,
  requireModule("leads"),
);

function activeEntityId(res: import("express").Response): number {
  return res.locals.entityId as number;
}

const LIST_CAP = LIST_PAGE_SIZE;

const followUpValue = z.union([z.string().datetime(), z.literal(""), z.null()]).optional();

const optionalText = z.string().trim().max(255).optional().default("");

const optionalWebsite = z
  .string()
  .trim()
  .max(255)
  .optional()
  .default("")
  .transform((value) => (value ? normalizeLeadWebsite(value) : ""))
  .refine((value) => value === "" || z.string().url().safeParse(value).success, {
    message: "Invalid url",
  });

const captureFields = {
  customerName: z.string().trim().min(1).max(255),
  companyName: z.string().trim().min(1).max(255),
  companyAddress: z.string().trim().min(1),
  city: z.string().trim().min(1).max(255),
  state: z.string().trim().min(1).max(255),
  country: z.string().trim().min(1).max(255),
  contactPerson: z.string().trim().min(1).max(255),
  contactPersonDesignation: optionalText,
  email: z.string().trim().email().max(255),
  phone: z.string().trim().min(1).max(255),
  website: optionalWebsite,
  industryType: optionalText,
  reference: optionalText,
  notes: z.string().max(10000).optional().nullable(),
  nextFollowUpAt: followUpValue,
  followUpTimezone: z.string().trim().max(64).optional().nullable().or(z.literal("")),
};

const createSchema = z
  .object({
    ...captureFields,
    ownerId: z.number().int().positive().optional(),
  })
  .strict();

const updateSchema = z
  .object({
    ...captureFields,
    ownerId: z.number().int().positive().optional(),
    clearNextFollowUp: z.boolean().optional(),
  })
  .strict();

function actor(res: import("express").Response): PublicUser {
  return res.locals.user;
}

function parseIssue(parsed: z.SafeParseError<unknown>) {
  const issue = parsed.error.issues[0];
  return {
    field: String(issue?.path[0] ?? "customerName"),
    message: issue?.message ?? "Invalid input",
  };
}

function followUpDataForCreate(input: {
  nextFollowUpAt?: string | null;
  followUpTimezone?: string | null;
}) {
  if (!input.nextFollowUpAt) {
    return { nextFollowUpAt: null, followUpTimezone: null };
  }
  return {
    nextFollowUpAt: new Date(input.nextFollowUpAt),
    followUpTimezone: input.followUpTimezone?.trim() || null,
  };
}

function followUpDataForUpdate(input: {
  nextFollowUpAt?: string | null;
  followUpTimezone?: string | null;
  clearNextFollowUp?: boolean;
}) {
  if (input.clearNextFollowUp) {
    return { nextFollowUpAt: null, followUpTimezone: null };
  }
  if (input.nextFollowUpAt) {
    return {
      nextFollowUpAt: new Date(input.nextFollowUpAt),
      followUpTimezone: input.followUpTimezone?.trim() || null,
    };
  }
  return {};
}

function captureData(input: z.infer<typeof createSchema>) {
  return {
    customerName: input.customerName,
    companyName: input.companyName,
    companyAddress: input.companyAddress,
    city: input.city,
    state: input.state,
    country: input.country,
    contactPerson: input.contactPerson,
    contactPersonDesignation: input.contactPersonDesignation,
    email: input.email.toLowerCase(),
    phone: input.phone,
    website: input.website,
    industryType: input.industryType,
    reference: input.reference,
    notes: input.notes?.trim() ? input.notes.trim() : null,
  };
}

async function loadVisibleLead(res: import("express").Response, id: number) {
  return loadAccessibleLead(res, id);
}

const importUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: IMPORT_MAX_BYTES, files: 1 },
});

leadsRouter.get("/owners", async (_req, res) => {
  if (!isAdminRole(actor(res).role)) {
    res.json({ owners: [] });
    return;
  }
  const owners = await ownerCandidatesQuery(activeEntityId(res));
  res.json({ owners });
});

leadsRouter.get("/duplicates", async (req, res) => {
  const email = typeof req.query.email === "string" ? req.query.email.trim() : "";
  const phone = typeof req.query.phone === "string" ? req.query.phone.trim() : "";
  const companyName = typeof req.query.companyName === "string" ? req.query.companyName.trim() : "";
  const excludeRaw = typeof req.query.excludeId === "string" ? req.query.excludeId.trim() : "";
  const excludeId = excludeRaw ? Number(excludeRaw) : undefined;

  if (!email && !phone && !companyName) {
    fieldError(res, "email", "Provide an email, phone, or company name to check for duplicates.");
    return;
  }
  if (excludeRaw && !Number.isInteger(excludeId)) {
    fieldError(res, "excludeId", "Invalid lead");
    return;
  }

  const duplicates = await findLeadDuplicates(
    activeEntityId(res),
    { email, phone, companyName },
    excludeId,
  );
  res.json({ duplicates });
});

leadsRouter.get("/import/template", (_req, res) => {
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="leads-import-template.csv"');
  res.send(toCsv(templateRows()));
});

leadsRouter.post("/import", (req, res, next) => {
  importUpload.single("file")(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      fieldError(res, "file", "Upload a CSV file (up to 2 MB).");
      return;
    }
    next(err);
  });
}, async (req, res) => {
    const user = actor(res);
    let ownerId = user.id;
    if (isAdminRole(user.role)) {
      const raw = typeof req.body?.ownerId === "string" ? req.body.ownerId.trim() : "";
      if (raw) {
        const parsedOwner = Number(raw);
        if (!Number.isInteger(parsedOwner)) {
          fieldError(res, "ownerId", "Owner must be an active Admin or Sales user");
          return;
        }
        const owner = await findOwnerCandidate(parsedOwner, activeEntityId(res));
        if (!owner) {
          fieldError(res, "ownerId", "Owner must be an active Admin or Sales user");
          return;
        }
        ownerId = owner.id;
      }
    }

    if (!req.file) {
      fieldError(res, "file", "Upload a CSV file (up to 2 MB).");
      return;
    }

    try {
      const result = await importLeadsFromCsv(req.file, ownerId, activeEntityId(res), user.id);
      res.json(result);
    } catch (cause) {
      if (cause instanceof ImportFileError) {
        fieldError(res, cause.field, cause.message);
        return;
      }
      if (cause instanceof MutationAuthorizationError) {
        res.status(cause.status).json({ error: cause.message });
        return;
      }
      throw cause;
    }
});

leadsRouter.get("/", async (req, res) => {
  const user = actor(res);
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
  const status = typeof req.query.status === "string" ? req.query.status.trim() : "";
  const ownerRaw = typeof req.query.ownerId === "string" ? req.query.ownerId.trim() : "";
  const followUpRaw = typeof req.query.followUp === "string" ? req.query.followUp.trim() : "";
  const timezoneRaw = typeof req.query.timezone === "string" ? req.query.timezone.trim() : "";
  const timezone = timezoneRaw || processTimezone();

  if (status && !(LEAD_STATUSES as readonly string[]).includes(status)) {
    fieldError(res, "status", "Invalid status");
    return;
  }
  if (followUpRaw && !isLeadFollowUpFilter(followUpRaw)) {
    fieldError(res, "followUp", "Invalid follow-up filter");
    return;
  }
  if (followUpRaw && !isValidTimeZone(timezone)) {
    fieldError(res, "timezone", "Invalid timezone");
    return;
  }

  const entityId = activeEntityId(res);
  const where = visibleLeadWhere(user, entityId);

  if (ownerRaw && isAdminRole(user.role)) {
    const ownerId = Number(ownerRaw);
    if (!Number.isInteger(ownerId)) {
      fieldError(res, "ownerId", "Invalid owner");
      return;
    }
    where.ownerId = ownerId;
  }

  if (status) {
    where.status = status;
  }

  if (search) {
    where.OR = [
      { leadNumber: { contains: search } },
      { customerName: { contains: search } },
      { companyName: { contains: search } },
      { contactPerson: { contains: search } },
      { email: { contains: search } },
      { phone: { contains: search } },
    ];
  }

  const pageRaw = parseListPage(req.query.page);
  if (pageRaw === "invalid") {
    fieldError(res, "page", "Invalid page");
    return;
  }
  const skip = (pageRaw - 1) * LIST_CAP;

  if (followUpRaw) {
    const terminalStatuses = ["won", "lost"];
    const followUpWhere = {
      ...where,
      nextFollowUpAt: { not: null },
      status: { notIn: terminalStatuses },
    };
    const now = new Date();
    const rows = await prisma.lead.findMany({
      where: followUpWhere,
      select: { id: true, nextFollowUpAt: true },
      orderBy: { nextFollowUpAt: "asc" },
    });
    const matchingIds: number[] = [];
    for (const row of rows) {
      if (!row.nextFollowUpAt) {
        continue;
      }
      const bucket = classifyFollowUp(row.nextFollowUpAt, now, timezone);
      if (matchesReminderFilter(bucket, followUpRaw as "overdue" | "due_today" | "upcoming")) {
        matchingIds.push(row.id);
      }
    }
    const total = matchingIds.length;
    const pageIds = matchingIds.slice(skip, skip + LIST_CAP);
    const leads =
      pageIds.length > 0
        ? await prisma.lead.findMany({
            where: { id: { in: pageIds } },
            include: leadListInclude(user.id),
          })
        : [];
    const leadsById = new Map(leads.map((lead) => [lead.id, lead]));
    const ordered = pageIds
      .map((id) => leadsById.get(id))
      .filter((lead): lead is NonNullable<typeof lead> => lead !== undefined)
      .map(toLead);
    res.json({
      leads: ordered,
      ...listPaginationMeta(total, pageRaw),
    });
    return;
  }

  const [leads, total] = await Promise.all([
    prisma.lead.findMany({
      where,
      include: leadListInclude(user.id),
      orderBy: { updatedAt: "desc" },
      skip,
      take: LIST_CAP,
    }),
    prisma.lead.count({ where }),
  ]);

  res.json({
    leads: leads.map(toLead),
    ...listPaginationMeta(total, pageRaw),
  });
});

leadsRouter.post("/", async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    const issue = parseIssue(parsed);
    fieldError(res, issue.field, issue.message);
    return;
  }

  const user = actor(res);
  const requestedOwnerId = isAdminRole(user.role) ? parsed.data.ownerId : undefined;
  if (isAdminRole(user.role) && !requestedOwnerId) {
    fieldError(res, "ownerId", "Owner is required");
    return;
  }

  const resolvedEntityId = await resolveEntityIdFromCountry(parsed.data.country);
  if (resolvedEntityId !== activeEntityId(res)) {
    fieldError(res, "country", countryEntityMismatchMessage(resolvedEntityId, activeEntityId(res)));
    return;
  }

  // REQ-SEC-03 (P0-R04) / SEC-A: every check needed to authorize this write — actor still
  // active, actor still holds a live grant on the target entity, and (admin-assigned case) the
  // candidate owner is still an eligible active Admin/Sales user on that same entity — is
  // re-read here, inside the SAME transaction as the insert, through the transaction client
  // `tx`. None of these three re-reads uses the global `prisma` singleton or a value captured
  // before the transaction started: a concurrent revocation of the actor's grant, the actor's
  // own deactivation, or the candidate owner's own deactivation/entity-removal is forced by
  // SQLite's single-writer transaction serialization to commit strictly before or after this
  // transaction — never interleaved with it. See lib/mutationAuthorization.ts for the shared
  // helper and its documented ordering semantics.
  let lead;
  try {
    const leadNumber = await reserveLeadNumber();
    lead = await prisma.$transaction(async (tx) => {
      const authorized = await authorizeMutation(tx, {
        actorId: user.id,
        explicitEntityId: resolvedEntityId,
        requiredModule: "leads",
      });

      let ownerId = authorized.actor.id;
      if (isAdminRole(authorized.actor.role)) {
        const owner = await authorizeOwnerCandidate(tx, requestedOwnerId!, authorized.entityId);
        if (!owner) {
          throw new MutationAuthorizationError("Owner must be an active Admin or Sales user", 400, "ownerId");
        }
        ownerId = owner.id;
      }

      const created = await tx.lead.create({
        data: {
          leadNumber,
          entityId: authorized.entityId,
          ...captureData(parsed.data),
          status: "new",
          ownerId,
          ...followUpDataForCreate(parsed.data),
        },
        include: leadListInclude(user.id),
      });

      // Independent review finding: creation activity was previously recorded AFTER the
      // transaction committed — an unauthorized create that was rejected could never reach
      // here, but a create that DID commit and then failed to record its activity (process
      // crash between the two statements) would leave a lead with no creation note. Moving the
      // activity write inside the same transaction makes the two atomic together.
      await recordActivity(
        { leadId: created.id, type: "note", summary: "Lead created.", actorId: user.id },
        tx,
      );

      return created;
    });
  } catch (error) {
    if (error instanceof MutationAuthorizationError) {
      res.status(error.status).json(error.field ? { error: error.message, field: error.field } : { error: error.message });
      return;
    }
    if (error instanceof StaleActorAuthorizationError) {
      res.status(403).json({ error: error.message });
      return;
    }
    throw error;
  }

  res.status(201).json({ lead: toLead(lead) });
});

registerLeadWorkspace(leadsRouter);

leadsRouter.get("/:id", async (req, res) => {
  const id = parseLeadId(req.params.id);
  if (id === null) {
    res.status(400).json({ error: "Invalid lead" });
    return;
  }
  // SEC-B assessment of this GET's write side effect: `leadOpen.upsert` below only records
  // "this user has viewed this lead" (an own-record, viewer-scoped marker with no
  // cross-entity/cross-owner effect and no sensitive data of its own) and runs only after
  // `loadAccessibleLead` has already performed the same object-level + entity check this route
  // would need for a read anyway. It is not a business mutation (it creates no lead, document,
  // quotation, or activity record, and grants no access), so it is intentionally NOT wrapped in
  // its own authorization transaction — doing so would add transaction overhead to every lead
  // page view for a marker whose worst-case misuse (recording an "opened" timestamp the viewer
  // was not, in fact, entitled to view) is already prevented by the preceding
  // `loadAccessibleLead` check, run fresh on this same request.
  let lead = await loadAccessibleLead(res, id, true);
  if (!lead) {
    return;
  }
  const user = actor(res);
  await prisma.leadOpen.upsert({
    where: { leadId_userId: { leadId: id, userId: user.id } },
    create: { leadId: id, userId: user.id },
    update: {},
  });
  lead = await loadAccessibleLead(res, id, true);
  if (!lead) {
    return;
  }
  res.json({ lead: toWorkspace(lead) });
});

leadsRouter.patch("/:id", async (req, res) => {
  const id = parseLeadId(req.params.id);
  if (id === null) {
    res.status(400).json({ error: "Invalid lead" });
    return;
  }

  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) {
    const issue = parseIssue(parsed);
    fieldError(res, issue.field, issue.message);
    return;
  }

  // Initial-feedback-only read (not authoritative — the authoritative re-check happens inside
  // the transaction below via authorizeLeadTarget, through `tx`): gives a fast 404/403 for the
  // common case before doing any further work, same as before this round's correction.
  const initialCheck = await loadVisibleLead(res, id);
  if (!initialCheck) {
    return;
  }

  const user = actor(res);
  const requestedOwnerId = isAdminRole(user.role) ? parsed.data.ownerId : undefined;

  const resolvedEntityId = await resolveEntityIdFromCountry(parsed.data.country);
  if (resolvedEntityId !== activeEntityId(res)) {
    fieldError(res, "country", countryEntityMismatchMessage(resolvedEntityId, activeEntityId(res)));
    return;
  }

  // SEC-A: every authorization input this write depends on — actor active/role, actor's grant
  // on the entity, the TARGET LEAD's current entity/ownership (not a pre-transaction read), and
  // (reassignment case) the candidate owner's current eligibility — is re-read here, through
  // `tx`, immediately before the update. `authorizeLeadTarget` re-loads the lead by id+entityId
  // inside this transaction rather than trusting `initialCheck`, which could be stale by the
  // time this transaction starts (concurrent reassignment, entity change, or deactivation).
  let lead;
  try {
    lead = await prisma.$transaction(async (tx) => {
      const isReassignment = !!requestedOwnerId;
      const authorized = await authorizeMutation(tx, {
        actorId: user.id,
        explicitEntityId: resolvedEntityId,
        allowedRoles: isReassignment ? ["admin", "super_admin"] : undefined,
        requiredModule: "leads",
      });

      const existing = await authorizeLeadTarget(tx, id, authorized.actor, authorized.entityId);

      let ownerId = existing.ownerId;
      if (isReassignment) {
        const owner = await authorizeOwnerCandidate(tx, requestedOwnerId!, authorized.entityId);
        if (!owner) {
          throw new MutationAuthorizationError("Owner must be an active Admin or Sales user", 400, "ownerId");
        }
        ownerId = owner.id;
      }

      const updated = await tx.lead.update({
        where: { id },
        data: {
          entityId: authorized.entityId,
          ...captureData(parsed.data),
          ownerId,
          ...followUpDataForUpdate(parsed.data),
        },
        include: leadListInclude(user.id),
      });

      if (ownerId !== existing.ownerId) {
        const previousOwner = await tx.user.findUnique({ where: { id: existing.ownerId }, select: { name: true } });
        const nextOwner = await tx.user.findUnique({ where: { id: ownerId }, select: { name: true } });
        await recordActivity(
          {
            leadId: id,
            type: "note",
            summary: `Owner changed from ${previousOwner?.name ?? "Unknown"} to ${nextOwner?.name ?? "Unknown"}.`,
            actorId: user.id,
          },
          tx,
        );
      }

      return updated;
    });
  } catch (cause) {
    if (cause instanceof MutationAuthorizationError) {
      res.status(cause.status).json(cause.field ? { error: cause.message, field: cause.field } : { error: cause.message });
      return;
    }
    if (cause instanceof StaleActorAuthorizationError) {
      res.status(403).json({ error: "Your access changed while this action was in progress. Refresh and try again." });
      return;
    }
    throw cause;
  }

  res.json({ lead: toLead(lead) });
});

leadsRouter.delete("/:id", async (req, res) => {
  const id = parseLeadId(req.params.id);
  if (id === null) {
    res.status(400).json({ error: "Invalid lead" });
    return;
  }

  // Initial-feedback-only read; the authoritative check is the fresh one inside the
  // transaction below.
  const initialCheck = await loadVisibleLead(res, id);
  if (!initialCheck) {
    return;
  }

  const user = actor(res);
  const explicitEntityId = activeEntityId(res);

  // SEC-C ordering fix, corrected (final-verification-correction item 3): the DB row is deleted
  // FIRST, inside the authorization transaction — if the actor's grant was revoked or the lead
  // was reassigned since the request started, the transaction throws and rolls back, and the
  // filesystem cleanup below is never reached, so a rejected delete cannot still remove the
  // lead's uploaded files. The filesystem delete runs only AFTER the DB transaction has actually
  // committed, so a rolled-back/unauthorized attempt never touches disk.
  //
  // The document paths are read INSIDE this transaction, BEFORE `tx.lead.delete` runs — not
  // queried afterward by leadId, which was the actual bug this correction fixes:
  // `LeadDocument.leadId` has `onDelete: Cascade` on its relation to `Lead` (see
  // prisma/schema.prisma), so a post-commit query for "this lead's documents" always found zero
  // rows, and every lead deletion with attached files silently orphaned them on disk. Capturing
  // the paths first, then deleting (letting the cascade remove the now-already-read
  // `LeadDocument` rows), then committing, then cleaning up disk with the captured paths, closes
  // that gap.
  //
  // (The inverse ordering risk — DB commits but the process dies before the filesystem delete
  // runs, leaving orphaned files on disk with no DB row pointing at them — is a real but
  // different failure mode: an orphaned file is not a security exposure the way an unauthorized
  // delete would be, so it is noted here as a known limitation rather than solved by this phase;
  // see ENTITY_SECURITY_FOUNDATION.md's route coverage matrix.)
  let documentPaths: string[];
  try {
    documentPaths = await prisma.$transaction(async (tx) => {
      const authorized = await authorizeMutation(tx, { actorId: user.id, explicitEntityId, requiredModule: "leads" });
      await authorizeLeadTarget(tx, id, authorized.actor, authorized.entityId);
      const documents = await tx.leadDocument.findMany({ where: { leadId: id }, select: { path: true } });
      await tx.lead.delete({ where: { id } });
      return documents.map((document) => document.path);
    });
  } catch (cause) {
    if (cause instanceof MutationAuthorizationError) {
      res.status(cause.status).json({ error: cause.message });
      return;
    }
    throw cause;
  }

  await unlinkStoredFiles(documentPaths);
  res.json({ ok: true });
});

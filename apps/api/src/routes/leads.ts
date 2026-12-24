import { Router } from "express";
import type { Prisma } from "@prisma/client";
import {
  LEAD_STATUSES,
  isAdminRole,
  isLeadFollowUpFilter,
  isLeadFormFilter,
  type PublicUser,
  isRequirementType,
  REQUIREMENT_TYPES,
  REQUIREMENT_TYPE_LABELS,
  WEBSITE_LEAD_SOURCE,
} from "@testron/shared";
import { assertLeadOpen } from "../lib/leadClosed.js";
import { parseRequirementTypes, serializeRequirementTypes } from "../lib/requirementRequests.js";
import multer from "multer";
import { assertLeadSource } from "../lib/companyMasterLists.js";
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
import { andWhere, requirementFormWhere } from "../lib/requirementFormFilter.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireEntity } from "../middleware/requireEntity.js";
import { requireModule } from "../middleware/requireModule.js";
import { requireFreshPassword } from "../middleware/requireFreshPassword.js";
import { requireRole } from "../middleware/requireRole.js";
import { LIST_PAGE_SIZE, listPaginationMeta, parseListPage } from "../lib/listPagination.js";
import { StaleActorAuthorizationError } from "../lib/staleActorAuthorization.js";
import {
  authorizeCompanyTarget,
  authorizeLeadTarget,
  authorizeMutation,
  authorizeOwnerCandidate,
  MutationAuthorizationError,
} from "../lib/mutationAuthorization.js";
import { registerLeadRequirements } from "./leadWorkspaceRequirements.js";
import { registerLeadRequirementPdf } from "./requirementPdf.js";
import { registerLeadDealValue } from "./leadDealValue.js";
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

/**
 * SPEC-0004-ADD-001-A11: a lead is created against a chosen Company. The Company is the source
 * of truth for identity (Rule 005): name, address, city, state, country, website and industry are
 * copied from it. The identity fields below are therefore optional on create and only used as a
 * fallback for a value the Company does not hold; if one is still missing the request is refused.
 */
const createSchema = z
  .object({
    ...captureFields,
    companyName: z.string().trim().max(255).optional().default(""),
    companyAddress: z.string().trim().optional().default(""),
    city: z.string().trim().max(255).optional().default(""),
    state: z.string().trim().max(255).optional().default(""),
    country: z.string().trim().max(255).optional().default(""),
    ownerId: z.number().int().positive().optional(),
    /** SPEC-0014-ADD-001: qualify this website enquiry with the new lead, in the same transaction. */
    enquiryId: z.number().int().positive().optional(),
    companyId: z.number().int().positive(),
    /** SPEC-0019-ADD-001 R2: a leadSource code; a lead qualified from a website enquiry always gets "website". */
    source: z.string().trim().max(40).optional().default(""),
    /** SPEC-0004-ADD-007: requirement types chosen on New Lead; required for a manual lead, optional when qualifying an enquiry. */
    requirementTypes: z.array(z.string().refine(isRequirementType, "Unknown requirement type")).max(REQUIREMENT_TYPES.length).optional(),
  })
  .strict();

/**
 * SPEC-0004-ADD-001-A14 / Rule 006: company identity (name, address, city, state, country,
 * website, industry) is changed on the Company, not on the lead. These fields are optional here;
 * if sent they must equal what the lead already holds, otherwise the request is refused.
 */
const IDENTITY_FIELDS = ["companyName", "companyAddress", "city", "state", "country", "website", "industryType"] as const;
const updateSchema = z
  .object({
    ...captureFields,
    companyName: z.string().trim().max(255).optional(),
    companyAddress: z.string().trim().optional(),
    city: z.string().trim().max(255).optional(),
    state: z.string().trim().max(255).optional(),
    country: z.string().trim().max(255).optional(),
    website: z.string().trim().max(255).optional(),
    industryType: z.string().trim().max(255).optional(),
    ownerId: z.number().int().positive().optional(),
    clearNextFollowUp: z.boolean().optional(),
    /** SPEC-0019-ADD-001 R2: a leadSource code, "" to clear. */
    source: z.string().trim().max(40).optional(),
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

function captureData(input: Omit<z.infer<typeof createSchema>, "companyId" | "source">) {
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

/** Adds the compact company reference to lead responses (SPEC-0004-ADD-001-A12, A13). */
async function attachCompanies<T extends { companyId: number }>(leads: T[]) {
  const ids = [...new Set(leads.map((l) => l.companyId))];
  const rows = ids.length
    ? await prisma.company.findMany({ where: { id: { in: ids } }, select: { id: true, reference: true, legalName: true, country: true, archivedAt: true } })
    : [];
  const byId = new Map(rows.map((c) => [c.id, { id: c.id, reference: c.reference, legalName: c.legalName, country: c.country, archived: !!c.archivedAt }]));
  return leads.map((l) => ({ ...l, company: byId.get(l.companyId) }));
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

  const companyIdRaw = typeof req.query.companyId === "string" ? Number(req.query.companyId) : NaN;
  const companyId = Number.isSafeInteger(companyIdRaw) && companyIdRaw > 0 ? companyIdRaw : undefined;
  if (!email && !phone && !companyName && !companyId) {
    fieldError(res, "email", "Provide an email, phone, or company name to check for duplicates.");
    return;
  }
  if (excludeRaw && !Number.isInteger(excludeId)) {
    fieldError(res, "excludeId", "Invalid lead");
    return;
  }

  const duplicates =
    email || phone || companyName
      ? await findLeadDuplicates(activeEntityId(res), { email, phone, companyName }, excludeId)
      : [];

  // SPEC-0004-ADD-001-A16 / Rule 008: soft warning listing open leads already under the chosen
  // company (entity-scoped; each user sees only the leads they may already see; the total counts all).
  let openLeadsUnderCompany: Array<{ id: number; leadNumber: string; status: string; ownerName: string }> = [];
  let openLeadsUnderCompanyTotal = 0;
  if (companyId) {
    const openWhere = { entityId: activeEntityId(res), companyId, status: { notIn: ["won", "lost"] }, ...(excludeId ? { id: { not: excludeId } } : {}) };
    openLeadsUnderCompanyTotal = await prisma.lead.count({ where: openWhere });
    const visible = await prisma.lead.findMany({
      where: { ...openWhere, ...visibleLeadWhere(actor(res), activeEntityId(res)) },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, leadNumber: true, status: true, owner: { select: { name: true } } },
    });
    openLeadsUnderCompany = visible.map((l) => ({ id: l.id, leadNumber: l.leadNumber, status: l.status, ownerName: l.owner.name }));
  }
  res.json({ duplicates, openLeadsUnderCompany, openLeadsUnderCompanyTotal });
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
          fieldError(res, "ownerId", "Owner must be an active Admin, Sales or Super Admin user");
          return;
        }
        const owner = await findOwnerCandidate(parsedOwner, activeEntityId(res));
        if (!owner) {
          fieldError(res, "ownerId", "Owner must be an active Admin, Sales or Super Admin user");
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

// SPEC-0004-ADD-013: list sort keys; "-" means descending. No sort keeps the old order (latest
// updated first; soonest follow-up first under the follow-up filter). Deal value is not sortable
// because leads carry different currencies (P0-R05).
const LEAD_LIST_SORTS = new Set(
  ["lead", "company", "status", "followUp", "owner", "updated"].flatMap((k) => [k, `-${k}`]),
);
// Sorted in memory: status by pipeline order, company and owner by name ignoring case (SQLite
// orders text by byte value, which puts every capital before every small letter).
const IN_MEMORY_SORTS = new Set(["status", "company", "owner"]);
const LEAD_SORT_SELECT = {
  id: true, status: true, updatedAt: true, company: { select: { legalName: true } }, owner: { select: { name: true } },
} as const;
type LeadSortRow = { id: number; status: string; updatedAt: Date; company: { legalName: string }; owner: { name: string } };
const nameCollator = new Intl.Collator("en", { sensitivity: "base", numeric: true });

/** Database order for the keys not in IN_MEMORY_SORTS. */
function leadListOrderBy(key: string, dir: "asc" | "desc"): Prisma.LeadOrderByWithRelationInput[] {
  switch (key) {
    case "lead":
      return [{ leadNumber: dir }];
    case "followUp":
      return [{ nextFollowUpAt: { sort: dir, nulls: "last" } }, { updatedAt: "desc" }, { id: "desc" }];
    default:
      return [{ updatedAt: dir }, { id: dir }];
  }
}

/** Status by pipeline order (New first … Lost last), company and owner by name ignoring case; ties go latest updated first. */
function sortInMemory<T extends LeadSortRow>(rows: T[], key: string, dir: "asc" | "desc"): T[] {
  const rank = (s: string) => (LEAD_STATUSES as readonly string[]).indexOf(s);
  const compare = (a: T, b: T) =>
    key === "company" ? nameCollator.compare(a.company.legalName, b.company.legalName)
    : key === "owner" ? nameCollator.compare(a.owner.name, b.owner.name)
    : rank(a.status) - rank(b.status);
  return rows.sort((a, b) => {
    const d = compare(a, b);
    if (d !== 0) return dir === "asc" ? d : -d;
    return b.updatedAt.getTime() - a.updatedAt.getTime() || b.id - a.id;
  });
}

leadsRouter.get("/", async (req, res) => {
  const user = actor(res);
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
  const status = typeof req.query.status === "string" ? req.query.status.trim() : "";
  const ownerRaw = typeof req.query.ownerId === "string" ? req.query.ownerId.trim() : "";
  const followUpRaw = typeof req.query.followUp === "string" ? req.query.followUp.trim() : "";
  const timezoneRaw = typeof req.query.timezone === "string" ? req.query.timezone.trim() : "";
  const timezone = timezoneRaw || processTimezone();
  const sortRaw = typeof req.query.sort === "string" ? req.query.sort.trim() : "";
  if (sortRaw && !LEAD_LIST_SORTS.has(sortRaw)) {
    fieldError(res, "sort", "Unknown sort");
    return;
  }
  const sortDir: "asc" | "desc" = sortRaw.startsWith("-") ? "desc" : "asc";
  const sortKey = sortRaw.replace(/^-/, "");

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

  const companyFilterRaw = typeof req.query.companyId === "string" ? Number(req.query.companyId) : NaN;
  if (typeof req.query.companyId === "string" && req.query.companyId.trim() !== "") {
    if (!Number.isSafeInteger(companyFilterRaw) || companyFilterRaw <= 0) {
      fieldError(res, "companyId", "Invalid company");
      return;
    }
    where.companyId = companyFilterRaw;
  }

  const requirementTypeRaw = typeof req.query.requirementType === "string" ? req.query.requirementType.trim() : "";
  if (requirementTypeRaw) {
    if (!isRequirementType(requirementTypeRaw)) {
      fieldError(res, "requirementType", "Invalid requirement type");
      return;
    }
    // requirementTypes is a JSON text array of fixed codes, so a quoted-code match is exact.
    where.requirementTypes = { contains: `"${requirementTypeRaw}"` };
  }

  // SPEC-0004-ADD-005: customer requirement form state, the same rule as the dashboard counts.
  const formRaw = typeof req.query.form === "string" ? req.query.form.trim() : "";
  if (formRaw) {
    if (!isLeadFormFilter(formRaw)) {
      fieldError(res, "form", "Invalid requirement form filter");
      return;
    }
    Object.assign(where, andWhere(where, requirementFormWhere(formRaw, new Date())));
  }

  const sourceRaw = typeof req.query.source === "string" ? req.query.source.trim() : "";
  if (sourceRaw) {
    if (!/^[a-z0-9_]{1,40}$/.test(sourceRaw)) {
      fieldError(res, "source", "Invalid lead source");
      return;
    }
    where.source = sourceRaw;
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
      select: { ...LEAD_SORT_SELECT, nextFollowUpAt: true },
      orderBy: sortKey && !IN_MEMORY_SORTS.has(sortKey) ? leadListOrderBy(sortKey, sortDir) : { nextFollowUpAt: "asc" },
    });
    if (IN_MEMORY_SORTS.has(sortKey)) sortInMemory(rows, sortKey, sortDir);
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
      leads: await attachCompanies(ordered),
      ...listPaginationMeta(total, pageRaw),
    });
    return;
  }

  if (IN_MEMORY_SORTS.has(sortKey)) {
    const rows = sortInMemory(await prisma.lead.findMany({ where, select: LEAD_SORT_SELECT }), sortKey, sortDir);
    const pageIds = rows.slice(skip, skip + LIST_CAP).map((r) => r.id);
    const leads =
      pageIds.length > 0
        ? await prisma.lead.findMany({ where: { ...where, id: { in: pageIds } }, include: leadListInclude(user.id) })
        : [];
    const byId = new Map(leads.map((lead) => [lead.id, lead]));
    const ordered = pageIds
      .map((id) => byId.get(id))
      .filter((lead): lead is NonNullable<typeof lead> => lead !== undefined)
      .map(toLead);
    res.json({ leads: await attachCompanies(ordered), ...listPaginationMeta(rows.length, pageRaw) });
    return;
  }

  const [leads, total] = await Promise.all([
    prisma.lead.findMany({
      where,
      include: leadListInclude(user.id),
      orderBy: sortKey ? leadListOrderBy(sortKey, sortDir) : { updatedAt: "desc" },
      skip,
      take: LIST_CAP,
    }),
    prisma.lead.count({ where }),
  ]);

  res.json({
    leads: await attachCompanies(leads.map(toLead)),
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
  const requirementTypes = parseRequirementTypes(JSON.stringify(parsed.data.requirementTypes ?? []));
  if (!parsed.data.enquiryId && requirementTypes.length === 0) {
    fieldError(res, "requirementTypes", "Choose at least one requirement.");
    return;
  }

  const user = actor(res);
  const requestedOwnerId = isAdminRole(user.role) ? parsed.data.ownerId : undefined;
  if (isAdminRole(user.role) && !requestedOwnerId) {
    fieldError(res, "ownerId", "Owner is required");
    return;
  }

  // SPEC-0004-ADD-001-A11 / Rule 005: read the company (entity-scoped) and copy its identity into
  // the lead. This pre-read is only for building the record and the early errors; the
  // authoritative company check is re-run inside the transaction below.
  const preCompany = await prisma.company.findFirst({
    where: { id: parsed.data.companyId, entityId: activeEntityId(res) },
    include: { addresses: { where: { isDefault: true }, take: 1 } },
  });
  if (!preCompany) {
    fieldError(res, "companyId", "Company not found", 404);
    return;
  }
  if (preCompany.archivedAt) {
    fieldError(res, "companyId", "This company is archived");
    return;
  }
  const addr = preCompany.addresses[0];
  const addrText = [addr?.line1, addr?.line2].filter((x) => x && x.trim()).join(", ");
  const input = {
    ...parsed.data,
    companyName: preCompany.legalName || parsed.data.companyName,
    companyAddress: addrText || parsed.data.companyAddress,
    city: addr?.city || parsed.data.city,
    state: addr?.state || parsed.data.state,
    country: preCompany.country || addr?.country || parsed.data.country,
    website: preCompany.website ? normalizeLeadWebsite(preCompany.website) : parsed.data.website,
    industryType: preCompany.industry || parsed.data.industryType,
  };
  // SPEC-0004-ADD-008 (owner 2026-12-23): the address is not needed to create a lead; it is checked,
  // with the tax numbers, when a quotation is made. The country is still needed: it decides the entity.
  if (!input.country.trim()) {
    fieldError(res, "country", "The company has no country. Add it on the company first.");
    return;
  }

  const resolvedEntityId = await resolveEntityIdFromCountry(input.country);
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
          throw new MutationAuthorizationError("Owner must be an active Admin, Sales or Super Admin user", 400, "ownerId");
        }
        ownerId = owner.id;
      }

      const company = await authorizeCompanyTarget(tx, parsed.data.companyId, authorized.entityId);
      if (company.version !== preCompany.version) {
        throw new MutationAuthorizationError("The company changed while you were saving. Reload and try again.", 409, "companyId");
      }

      const source = parsed.data.enquiryId ? WEBSITE_LEAD_SOURCE : parsed.data.source;
      if (!parsed.data.enquiryId) await assertLeadSource(tx, source);

      const created = await tx.lead.create({
        data: {
          leadNumber,
          entityId: authorized.entityId,
          companyId: company.id,
          source,
          ...captureData(input),
          requirementTypes: serializeRequirementTypes(requirementTypes),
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
        { leadId: created.id, type: "note", summary: requirementTypes.length ? `Lead created. Requirements: ${requirementTypes.map((t) => REQUIREMENT_TYPE_LABELS[t]).join(", ")}.` : "Lead created.", actorId: user.id },
        tx,
      );

      // SPEC-0014-ADD-001: qualifying a website enquiry. The conditional update (status still
      // "new", same entity) is what makes two simultaneous qualifies create only one lead: the
      // loser's count is 0 and its whole transaction, lead included, rolls back.
      if (parsed.data.enquiryId) {
        const closed = await tx.enquiry.updateMany({
          where: { id: parsed.data.enquiryId, entityId: authorized.entityId, status: { in: ["new", "contacted"] } },
          data: { status: "qualified", qualifiedLeadId: created.id, companyId: company.id, handledBy: user.id, handledAt: new Date(), closeReason: null },
        });
        if (closed.count !== 1) {
          const exists = await tx.enquiry.findFirst({ where: { id: parsed.data.enquiryId, entityId: authorized.entityId }, select: { id: true } });
          throw new MutationAuthorizationError(exists ? "This enquiry has already been handled." : "Enquiry not found", exists ? 409 : 404, "enquiryId");
        }
        const source = await tx.enquiry.findUnique({ where: { id: parsed.data.enquiryId }, include: { contacter: { select: { name: true } } } });
        await recordActivity(
          { leadId: created.id, type: "note", summary: `Created from website enquiry #${parsed.data.enquiryId}.`, actorId: user.id },
          tx,
        );
        if (source?.contactedAt) {
          await recordActivity(
            { leadId: created.id, type: "note", summary: `Client contacted by ${source.contacter?.name ?? "staff"} on ${source.contactedAt.toISOString().slice(0, 10)}${source.contactNote ? `: ${source.contactNote}` : "."}`, actorId: user.id },
            tx,
          );
        }
      }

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

registerLeadWorkspace(leadsRouter, moveCompanyHandler);
registerLeadRequirements(leadsRouter);
registerLeadRequirementPdf(leadsRouter);
registerLeadDealValue(leadsRouter);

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
  const workspace = toWorkspace(lead);
  res.json({ lead: (await attachCompanies([workspace]))[0] });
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

  // Rule 006: company identity cannot be edited on the lead. Sent values must equal the stored ones.
  for (const field of IDENTITY_FIELDS) {
    const sent = parsed.data[field];
    if (sent === undefined) continue;
    const stored = initialCheck[field] ?? "";
    const same = field === "website" ? normalizeLeadWebsite(sent) === normalizeLeadWebsite(stored) : sent.trim() === stored.trim();
    if (!same) {
      fieldError(res, field, "Company details are changed on the company, not on the lead.");
      return;
    }
  }
  const resolvedEntityId = activeEntityId(res);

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
      // SPEC-0004-ADD-015: contact details, source and owner of a closed lead are frozen.
      assertLeadOpen(existing);

      let ownerId = existing.ownerId;
      if (isReassignment) {
        const owner = await authorizeOwnerCandidate(tx, requestedOwnerId!, authorized.entityId);
        if (!owner) {
          throw new MutationAuthorizationError("Owner must be an active Admin, Sales or Super Admin user", 400, "ownerId");
        }
        ownerId = owner.id;
      }

      if (parsed.data.source !== undefined) await assertLeadSource(tx, parsed.data.source, existing.source);

      const updated = await tx.lead.update({
        where: { id },
        data: {
          entityId: authorized.entityId,
          ...(parsed.data.source !== undefined ? { source: parsed.data.source } : {}),
          ...captureData({
            ...parsed.data,
            companyName: existing.companyName,
            companyAddress: existing.companyAddress,
            city: existing.city,
            state: existing.state,
            country: existing.country,
            website: existing.website,
            industryType: existing.industryType,
          }),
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
  // Clear message for the common case; the role is checked again inside the transaction.
  if (!isAdminRole(user.role)) {
    res.status(403).json({ error: "Only an Admin or Super Admin can delete a lead." });
    return;
  }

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
      // Review 2026-12-23: deleting a lead removes its history and documents for good, so it is
      // Admin tier only (the app offers no delete; Sales could previously delete their own leads
      // through the API).
      const authorized = await authorizeMutation(tx, {
        actorId: user.id,
        explicitEntityId,
        allowedRoles: ["admin", "super_admin"],
        requiredModule: "leads",
      });
      assertLeadOpen(await authorizeLeadTarget(tx, id, authorized.actor, authorized.entityId));
      // A lead qualified from an enquiry, or with a customer requirements form link, is kept: the
      // database refuses the delete (RESTRICT), so refuse it here with a clear reason instead.
      const [enquiries, formLinks, quotes, requirementVersions] = await Promise.all([
        tx.enquiry.count({ where: { qualifiedLeadId: id } }),
        tx.leadRequirementRequest.count({ where: { leadId: id } }),
        tx.quote.count({ where: { leadId: id } }),
        tx.requirementVersion.count({ where: { leadId: id } }),
      ]);
      if (enquiries > 0 || formLinks > 0 || quotes > 0 || requirementVersions > 0) {
        throw new MutationAuthorizationError(
          enquiries > 0
            ? "This lead came from a website enquiry and cannot be deleted. Mark it as lost instead."
            : formLinks > 0
              ? "This lead has a customer requirements form link and cannot be deleted. Mark it as lost instead."
              : // SPEC-0005-ADD-002: quotation history (and the frozen requirement it was built from) is kept.
                "This lead has been to the Quotation stage and cannot be deleted. Mark it as lost instead.",
          409,
        );
      }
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

// SPEC-0004-ADD-001-A15 / Rule 007: move a lead to another company of the same entity. Admin tier
// only (owner default), reason required, audited, identity re-copied from the new company.
const moveCompanySchema = z.object({ companyId: z.number().int().positive(), reason: z.string().trim().min(1).max(500) }).strict();

async function moveCompanyHandler(req: import("express").Request, res: import("express").Response) {
  const id = parseLeadId(req.params.id);
  if (id === null) {
    res.status(400).json({ error: "Invalid lead" });
    return;
  }
  const parsed = moveCompanySchema.safeParse(req.body);
  if (!parsed.success) {
    const issue = parseIssue(parsed);
    fieldError(res, issue.field === "customerName" ? "companyId" : issue.field, issue.message);
    return;
  }
  const user = actor(res);
  // Resolved before the transaction: SQLite allows one connection inside it.
  const preTarget = await prisma.company.findUnique({ where: { id: parsed.data.companyId }, select: { country: true } });
  const preEntity = preTarget ? await resolveEntityIdFromCountry(preTarget.country || "") : null;
  try {
    const moved = await prisma.$transaction(async (tx) => {
      const authorized = await authorizeMutation(tx, {
        actorId: user.id,
        explicitEntityId: activeEntityId(res),
        allowedRoles: ["admin", "super_admin"],
        requiredModule: "leads",
      });
      const existing = await authorizeLeadTarget(tx, id, authorized.actor, authorized.entityId);
      assertLeadOpen(existing, "companyId");
      if (existing.companyId === parsed.data.companyId) {
        throw new MutationAuthorizationError("The lead is already under this company", 400, "companyId");
      }
      // SPEC-0005-ADD-002: a quotation is addressed to the lead's company; discard a draft first.
      if (await tx.quote.count({ where: { leadId: id, status: { not: "cancelled" } } })) {
        throw new MutationAuthorizationError("This lead has a quotation, so its company cannot be changed.", 409, "companyId");
      }
      const target = await authorizeCompanyTarget(tx, parsed.data.companyId, authorized.entityId);
      const addr = await tx.companyAddress.findFirst({ where: { companyId: target.id, isDefault: true } });
      const addrText = [addr?.line1, addr?.line2].filter((x) => x && x.trim()).join(", ");
      const identity = {
        companyName: target.legalName,
        companyAddress: addrText,
        city: addr?.city ?? "",
        state: addr?.state ?? "",
        country: target.country || addr?.country || "",
        website: target.website ? normalizeLeadWebsite(target.website) : "",
        industryType: target.industry,
      };
      // SPEC-0004-ADD-008: as on create, only the country is required to move a lead.
      if (!identity.country.trim()) {
        throw new MutationAuthorizationError("The company has no country. Add it on the company first.", 400, "companyId");
      }
      const identityEntity = identity.country === (target.country || "") ? preEntity : await resolveEntityIdFromCountry(identity.country);
      if (identityEntity !== authorized.entityId) {
        throw new MutationAuthorizationError(countryEntityMismatchMessage(identityEntity ?? 0, authorized.entityId), 400, "companyId");
      }
      const previous = await tx.company.findUnique({ where: { id: existing.companyId }, select: { reference: true, legalName: true } });
      const updated = await tx.lead.update({
        where: { id },
        data: { companyId: target.id, ...identity },
        include: leadListInclude(user.id),
      });
      await tx.editAuditLog.create({
        data: {
          leadId: id,
          editedBy: user.id,
          editKind: "company_change",
          changes: {
            company: { from: `${previous?.reference ?? existing.companyId} ${previous?.legalName ?? ""}`.trim(), to: `${target.reference} ${target.legalName}` },
            reason: { from: "", to: parsed.data.reason },
          },
        },
      });
      await recordActivity(
        { leadId: id, type: "note", summary: `Company changed from ${previous?.legalName ?? "unknown"} to ${target.legalName}. Reason: ${parsed.data.reason}`, actorId: user.id },
        tx,
      );
      return updated;
    });
    res.json({ lead: (await attachCompanies([toLead(moved)]))[0] });
  } catch (cause) {
    if (cause instanceof MutationAuthorizationError) {
      res.status(cause.status).json(cause.field ? { error: cause.message, field: cause.field } : { error: cause.message });
      return;
    }
    if (cause instanceof StaleActorAuthorizationError) {
      res.status(403).json({ error: cause.message });
      return;
    }
    throw cause;
  }
}

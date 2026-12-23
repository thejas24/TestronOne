import { Router, type Response } from "express";
import { parseRequirementTypes } from "../lib/requirementRequests.js";
import { z } from "zod";
import { isAdminRole, normaliseRegNumber, type PublicUser } from "@testron/shared";
import type { Prisma } from "@prisma/client";
import { fieldError } from "../lib/http.js";
import { prisma } from "../lib/prisma.js";
import { classifyMatch, normalizeCompanyName } from "../lib/companyMatching.js";
import { assertMasterCode, canonicalCountry } from "../lib/companyMasterLists.js";
import { prepareRegistration, registrationAudit, registrationSchema, registrationView } from "../lib/companyRegistrations.js";
import { visibleLeadWhere } from "../lib/leadAccess.js";
import { resolveEntityIdFromCountry } from "../lib/entityRouting.js";
import { countryEntityMismatchMessage } from "../lib/countryEntityMismatch.js";
import {
  authorizeMutation,
  authorizeOwnerCandidate,
  MutationAuthorizationError,
} from "../lib/mutationAuthorization.js";
import { allocateNumberingReferenceForEntity, withBoundedNumberingRetry } from "../lib/numberingEngine.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireEntity } from "../middleware/requireEntity.js";
import { requireFreshPassword } from "../middleware/requireFreshPassword.js";
import { requireModule } from "../middleware/requireModule.js";
import { requireRole } from "../middleware/requireRole.js";

/**
 * SPEC-0017-ADD-001 (approved 2026-12-22): Company Master slice 1.
 * Every route needs login, the Leads module and an explicit ?entityId. Mutations re-authorise
 * inside their own transaction. Rules 004-006, 012-019 of SPEC-0017 apply.
 */
export const companiesRouter = Router();
companiesRouter.use(requireAuth, requireFreshPassword, requireRole("admin", "sales", "super_admin"), requireEntity, requireModule("leads"));

const entityOf = (res: Response) => res.locals.entityId as number;
const userOf = (res: Response) => res.locals.user as PublicUser;
const ADMIN_ROLES = ["admin", "super_admin"] as const;

const text = (max: number) => z.string().trim().max(max);
const addressSchema = z.object({
  line1: text(255).default(""), line2: text(255).default(""), city: text(100).default(""),
  state: text(100).default(""), country: text(100).default(""), postalCode: text(30).default(""),
});
const contactSchema = z.object({
  name: z.string().trim().min(1).max(255), role: text(100).default(""), department: text(100).default(""),
  email: z.union([z.literal(""), z.string().trim().email().max(255)]).default(""), phone: text(50).default(""),
  isPrimary: z.boolean().default(false),
});
const emailField = z.union([z.literal(""), z.string().trim().email().max(255)]);
const coreFields = {
  legalName: z.string().trim().min(1).max(255),
  tradingName: text(255),
  country: z.string().trim().min(1).max(100),
  industry: text(100),
  classification: text(100),
  website: text(255),
  phone: text(50),
  email: emailField,
};
const createSchema = z.object({
  ...coreFields,
  tradingName: coreFields.tradingName.default(""), industry: coreFields.industry.default(""),
  classification: coreFields.classification.default("prospect"), website: coreFields.website.default(""),
  phone: coreFields.phone.default(""), email: coreFields.email.default(""),
  ownerId: z.number().int().positive().optional(),
  address: addressSchema.optional(),
  contacts: z.array(contactSchema).max(50).default([]),
  // SPEC-0017-ADD-004: optional tax and registration numbers, written in the same transaction.
  registrations: z.array(registrationSchema).max(20).default([]),
});
const patchSchema = z.object({
  expectedVersion: z.number().int().positive(),
  ownerId: z.number().int().positive().optional(),
}).extend(Object.fromEntries(Object.entries(coreFields).map(([k, v]) => [k, v.optional()])) as { [K in keyof typeof coreFields]: z.ZodOptional<(typeof coreFields)[K]> });
const stateSchema = z.object({ expectedVersion: z.number().int().positive(), reason: z.string().trim().min(3).max(500).optional() });

function sendError(res: Response, cause: unknown): boolean {
  if (cause instanceof MutationAuthorizationError) {
    if (cause.field) fieldError(res, cause.field, cause.message, cause.status);
    else res.status(cause.status).json({ error: cause.message });
    return true;
  }
  return false;
}
function badInput(res: Response, error: z.ZodError) {
  const issue = error.issues[0];
  fieldError(res, String(issue?.path[0] ?? "body"), issue?.message ?? "Invalid input");
}
function parseId(raw: unknown): number | null {
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

const listItem = (c: { id: number; reference: string; legalName: string; tradingName: string; country: string; industry: string; classification: string; ownerId: number; owner?: { name: string } | null; archivedAt: Date | null; version: number }) => ({
  id: c.id, reference: c.reference, legalName: c.legalName, tradingName: c.tradingName, country: c.country,
  industry: c.industry, classification: c.classification, ownerId: c.ownerId, ownerName: c.owner?.name ?? "",
  archivedAt: c.archivedAt, version: c.version,
});

async function loadDetail(tx: Prisma.TransactionClient | typeof prisma, id: number, entityId: number, user: PublicUser) {
  const company = await tx.company.findFirst({
    where: { id, entityId },
    include: { owner: { select: { name: true } }, addresses: { where: { isDefault: true }, take: 1 }, contacts: { orderBy: { id: "asc" } }, taxRegistrations: { orderBy: { id: "asc" } } },
  });
  if (!company) return null;
  const [leadCount, audit] = await Promise.all([
    tx.lead.count({ where: { companyId: id, entityId } }),
    tx.companyAuditLog.findMany({ where: { companyId: id }, orderBy: { id: "desc" }, take: 20 }),
  ]);
  const admin = isAdminRole(user.role);
  // SPEC-0004-ADD-010: say up front when a lead for this company would be refused because its
  // country belongs to another office. Same country and same message as POST /api/leads.
  const leadCountry = company.country || company.addresses[0]?.country || "";
  let leadCountryWarning: string | null = null;
  if (!leadCountry.trim()) leadCountryWarning = "The company has no country. Add it on the company first.";
  else {
    const officeId = await resolveEntityIdFromCountry(leadCountry);
    if (officeId !== entityId) leadCountryWarning = countryEntityMismatchMessage(officeId, entityId);
  }
  return {
    ...listItem(company),
    website: company.website, phone: company.phone, email: company.email,
    archiveReason: company.archiveReason, createdAt: company.createdAt, updatedAt: company.updatedAt,
    address: company.addresses[0] ?? null,
    contacts: company.contacts,
    registrations: company.taxRegistrations.map(registrationView),
    leadCount, audit, leadCountryWarning,
    permissions: { canEdit: admin || company.ownerId === user.id, canChangeOwner: admin, canArchive: admin, canMerge: admin },
  };
}

// SPEC-0017-ADD-002: list sort keys; "-" means descending.
const LIST_SORTS = new Set(["name", "-name", "country", "-country", "leads", "-leads", "activity", "-activity"]);
const TERMINAL_LEAD_STATUSES = new Set(["won", "lost"]);
const nameCollator = new Intl.Collator("en", { sensitivity: "base", numeric: true });

/**
 * Latest activity on each company's leads, counting only the leads this user may see (a Sales
 * user sees their own leads only, as on the company's leads list). Always limited to the entity.
 */
async function lastActivityByCompany(user: PublicUser, entityId: number, companyIds: number[]) {
  const out = new Map<number, Date>();
  if (companyIds.length === 0) return out;
  const leads = await prisma.lead.findMany({ where: { ...visibleLeadWhere(user, entityId), companyId: { in: companyIds } }, select: { id: true, companyId: true } });
  if (leads.length === 0) return out;
  const companyOfLead = new Map(leads.map((l) => [l.id, l.companyId]));
  const latest = await prisma.activity.groupBy({ by: ["leadId"], where: { leadId: { in: leads.map((l) => l.id) } }, _max: { createdAt: true } });
  for (const row of latest) {
    const companyId = companyOfLead.get(row.leadId);
    const at = row._max.createdAt;
    if (companyId === undefined || !at) continue;
    const seen = out.get(companyId);
    if (!seen || at > seen) out.set(companyId, at);
  }
  return out;
}

// A01 ------------------------------------------------------------------------------------
companiesRouter.get("/", async (req, res) => {
  const entityId = entityOf(res);
  const user = userOf(res);
  const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const q = text(req.query.q);
  const country = text(req.query.country);
  const industry = text(req.query.industry);
  const classification = text(req.query.classification);
  const ownerId = parseId(req.query.ownerId);
  const archived = req.query.archived === "true";
  const sort = text(req.query.sort) || "name";
  if (!LIST_SORTS.has(sort)) {
    fieldError(res, "sort", "Unknown sort");
    return;
  }
  const dir: Prisma.SortOrder = sort.startsWith("-") ? "desc" : "asc";
  const sortKey = sort.replace(/^-/, "");
  const page = Math.max(parseId(req.query.page) ?? 1, 1);
  const pageSize = Math.min(parseId(req.query.pageSize) ?? 25, 100);
  const where: Prisma.CompanyWhereInput = { entityId, archivedAt: archived ? { not: null } : null };
  if (q) where.OR = [{ legalName: { contains: q } }, { tradingName: { contains: q } }, { reference: { contains: q } }];
  if (country) where.country = { equals: country };
  if (industry) where.industry = { equals: industry };
  if (classification) where.classification = { equals: classification };
  if (ownerId) where.ownerId = ownerId;
  const include = { owner: { select: { name: true } } } as const;

  const total = await prisma.company.count({ where });
  // Every sort runs in memory over the matching companies (CHG-000049), so names and countries
  // compare ignoring case: SQLite orders text by byte value, every capital before every small
  // letter. Lead counts and last activity count only the leads this user may see (a Sales user
  // counts their own). Companies with no last activity come last; ties go by name, then id.
  const matching = await prisma.company.findMany({ where, select: { id: true, legalName: true, country: true } });
  const matchingIds = matching.map((c) => c.id);
  const metric = new Map<number, number>();
  if (sortKey === "activity") {
    for (const [id, at] of await lastActivityByCompany(user, entityId, matchingIds)) metric.set(id, at.getTime());
  } else if (sortKey === "leads") {
    const groups = await prisma.lead.groupBy({ by: ["companyId"], where: { ...visibleLeadWhere(user, entityId), companyId: { in: matchingIds } }, _count: { _all: true } });
    for (const id of matchingIds) metric.set(id, 0);
    for (const g of groups) metric.set(g.companyId, g._count._all);
  }
  const sign = dir === "asc" ? 1 : -1;
  const byName = (a: { id: number; legalName: string }, b: { id: number; legalName: string }) =>
    nameCollator.compare(a.legalName, b.legalName) || a.id - b.id;
  matching.sort((a, b) => {
    if (sortKey === "name") return sign * byName(a, b);
    if (sortKey === "country") return sign * nameCollator.compare(a.country, b.country) || byName(a, b);
    const x = metric.get(a.id);
    const y = metric.get(b.id);
    if (x === undefined || y === undefined) return x === y ? byName(a, b) : x === undefined ? 1 : -1;
    return x === y ? byName(a, b) : sign * (x - y);
  });
  const pageIds = matching.slice((page - 1) * pageSize, page * pageSize).map((c) => c.id);
  const found = await prisma.company.findMany({ where: { id: { in: pageIds }, entityId }, include });
  const byId = new Map(found.map((c) => [c.id, c]));
  const rows = pageIds.map((id) => byId.get(id)).filter((c): c is NonNullable<typeof c> => Boolean(c));

  const ids = rows.map((c) => c.id);
  const [leadGroups, contacts, latest, countryRows] = await Promise.all([
    prisma.lead.groupBy({ by: ["companyId", "status"], where: { ...visibleLeadWhere(user, entityId), companyId: { in: ids } }, _count: { _all: true } }),
    prisma.companyContact.findMany({ where: { companyId: { in: ids }, company: { entityId }, active: true }, orderBy: [{ isPrimary: "desc" }, { id: "asc" }], select: { companyId: true, name: true, email: true, phone: true } }),
    lastActivityByCompany(user, entityId, ids),
    prisma.company.findMany({ where: { entityId, country: { not: "" } }, distinct: ["country"], select: { country: true }, orderBy: { country: "asc" } }),
  ]);
  const counts = new Map<number, { open: number; total: number }>();
  for (const g of leadGroups) {
    const c = counts.get(g.companyId) ?? { open: 0, total: 0 };
    c.total += g._count._all;
    if (!TERMINAL_LEAD_STATUSES.has(g.status)) c.open += g._count._all;
    counts.set(g.companyId, c);
  }
  const mainContact = new Map<number, { name: string; email: string; phone: string }>();
  for (const c of contacts) if (!mainContact.has(c.companyId)) mainContact.set(c.companyId, { name: c.name, email: c.email, phone: c.phone });

  res.json({
    items: rows.map((c) => ({
      ...listItem(c),
      openLeadCount: counts.get(c.id)?.open ?? 0,
      leadCount: counts.get(c.id)?.total ?? 0,
      mainContact: mainContact.get(c.id) ?? null,
      lastActivityAt: latest.get(c.id)?.toISOString() ?? null,
    })),
    total,
    page,
    pageSize,
    countries: countryRows.map((r) => r.country),
  });
});

// A02 ------------------------------------------------------------------------------------
companiesRouter.get("/duplicates", async (req, res) => {
  const legalName = typeof req.query.legalName === "string" ? req.query.legalName.trim() : "";
  // SPEC-0017-ADD-004 R5: tax and registration numbers, comma-separated; matched after normalising.
  const numbers = new Set((typeof req.query.numbers === "string" ? req.query.numbers.split(",") : []).map(normaliseRegNumber).filter((n) => n.length >= 3).slice(0, 20));
  if (!legalName && numbers.size === 0) {
    fieldError(res, "legalName", "legalName is required");
    return;
  }
  const country = typeof req.query.country === "string" ? req.query.country : "";
  const website = typeof req.query.website === "string" ? req.query.website : "";
  const excludeId = parseId(req.query.excludeId);
  const rows = await prisma.company.findMany({
    where: { entityId: entityOf(res), ...(excludeId ? { id: { not: excludeId } } : {}) },
    select: { id: true, reference: true, legalName: true, country: true, website: true, archivedAt: true },
  });
  const found = new Map<number, { tier: "strong" | "possible"; reasons: string[] }>();
  if (legalName) for (const row of rows) { const m = classifyMatch({ legalName, country, website }, row); if (m) found.set(row.id, { tier: m.tier, reasons: [...m.reasons] }); }
  if (numbers.size > 0) {
    // Same entity only: the companies searched are this entity's rows above.
    const ids = rows.map((r) => r.id);
    const regs = await prisma.companyTaxRegistration.findMany({ where: { companyId: { in: ids } }, select: { companyId: true, type: true, number: true } });
    const hits = regs.filter((r) => numbers.has(normaliseRegNumber(r.number)));
    const labels = new Map((await prisma.masterList.findMany({ where: { category: "registrationType", entityId: null, code: { in: [...new Set(hits.map((h) => h.type))] } }, select: { code: true, label: true } })).map((l) => [l.code, l.label]));
    for (const h of hits) {
      const reason = `Same ${labels.get(h.type) ?? "registration number"}`;
      const seen = found.get(h.companyId);
      if (seen) { seen.tier = "strong"; if (!seen.reasons.includes(reason)) seen.reasons.unshift(reason); }
      else found.set(h.companyId, { tier: "strong", reasons: [reason] });
    }
  }
  const byId = new Map(rows.map((r) => [r.id, r]));
  const matches = [...found.entries()]
    .sort((a, b) => (a[1].tier === b[1].tier ? 0 : a[1].tier === "strong" ? -1 : 1))
    .slice(0, 20)
    .map(([id, m]) => { const row = byId.get(id)!; return { id: row.id, reference: row.reference, legalName: row.legalName, country: row.country, archived: !!row.archivedAt, tier: m.tier, reasons: m.reasons }; });
  res.json({ matches });
});

// A03 ------------------------------------------------------------------------------------
companiesRouter.post("/", async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return badInput(res, parsed.error);
  const input = parsed.data;
  if (input.contacts.filter((c) => c.isPrimary).length > 1) return fieldError(res, "contacts", "Only one primary contact is allowed");
  const user = userOf(res);
  try {
    const id = await withBoundedNumberingRetry(() =>
      prisma.$transaction(async (tx) => {
        const auth = await authorizeMutation(tx, { actorId: user.id, explicitEntityId: entityOf(res), requiredModule: "leads" });
        let ownerId = auth.actor.id;
        if (input.ownerId && input.ownerId !== auth.actor.id) {
          if (!isAdminRole(auth.actor.role)) throw new MutationAuthorizationError("Only an Admin can set another owner", 403, "ownerId");
          const owner = await authorizeOwnerCandidate(tx, input.ownerId, auth.entityId);
          if (!owner) throw new MutationAuthorizationError("Owner must be an active Admin, Sales or Super Admin user", 400, "ownerId");
          ownerId = owner.id;
        }
        await assertMasterCode(tx, "industry", input.industry, "industry");
        await assertMasterCode(tx, "companyClassification", input.classification, "classification");
        const country = canonicalCountry(input.country);
        const { reference } = await allocateNumberingReferenceForEntity(tx, auth.entityId, "company");
        const created = await tx.company.create({
          data: {
            entityId: auth.entityId, reference, legalName: input.legalName, tradingName: input.tradingName,
            normalizedName: normalizeCompanyName(input.legalName).full, country, industry: input.industry,
            classification: input.classification, website: input.website, phone: input.phone, email: input.email,
            ownerId, createdBy: auth.actor.id,
          },
        });
        if (input.address) await tx.companyAddress.create({ data: { companyId: created.id, purpose: "business", isDefault: true, ...input.address } });
        for (const c of input.contacts) await tx.companyContact.create({ data: { companyId: created.id, ...c } });
        const written: { type: string; number: string }[] = [];
        for (const [i, r] of input.registrations.entries()) {
          const data = await prepareRegistration(tx, { companyCountry: country, input: r, siblings: written, field: `registrations.${i}.` });
          await tx.companyTaxRegistration.create({ data: { companyId: created.id, ...data } });
          written.push(data);
        }
        await tx.companyAuditLog.create({ data: { companyId: created.id, editedBy: auth.actor.id, editKind: "create", changes: { reference, legalName: input.legalName, country, ownerId, ...(written.length ? { registrations: written.map((w) => ({ type: w.type, number: w.number })) } : {}) } } });
        return created.id;
      }),
    );
    res.status(201).json({ company: await loadDetail(prisma, id, entityOf(res), user) });
  } catch (cause) {
    if (!sendError(res, cause)) throw cause;
  }
});

// A04 ------------------------------------------------------------------------------------
companiesRouter.get("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  const company = id ? await loadDetail(prisma, id, entityOf(res), userOf(res)) : null;
  if (!company) {
    res.status(404).json({ error: "Company not found" });
    return;
  }
  res.json({ company });
});

/** Re-reads the company inside the transaction; owner-or-admin for edits, admin tier for the rest. */
async function authorizeCompanyWrite(tx: Prisma.TransactionClient, res: Response, id: number, adminOnly: boolean) {
  const user = userOf(res);
  const auth = await authorizeMutation(tx, {
    actorId: user.id, explicitEntityId: entityOf(res), requiredModule: "leads",
    allowedRoles: adminOnly ? ADMIN_ROLES : undefined,
  });
  const company = await tx.company.findFirst({ where: { id, entityId: auth.entityId } });
  if (!company) throw new MutationAuthorizationError("Company not found", 404);
  if (!adminOnly && !isAdminRole(auth.actor.role) && company.ownerId !== auth.actor.id) {
    throw new MutationAuthorizationError("Only the company owner or an Admin can edit this company", 403);
  }
  return { auth, company };
}
function staleVersion(): never {
  throw new MutationAuthorizationError("This company was changed by someone else. Reload and try again.", 409);
}

// A05 ------------------------------------------------------------------------------------
companiesRouter.patch("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  const parsed = patchSchema.safeParse(req.body);
  if (!id) return void res.status(404).json({ error: "Company not found" });
  if (!parsed.success) return badInput(res, parsed.error);
  const input = parsed.data;
  try {
    await prisma.$transaction(async (tx) => {
      const { auth, company } = await authorizeCompanyWrite(tx, res, id, false);
      if (company.archivedAt) throw new MutationAuthorizationError("An archived company cannot be edited. Restore it first.", 400);
      const data: Prisma.CompanyUpdateInput = {};
      const changes: Record<string, { from: unknown; to: unknown }> = {};
      if (input.country !== undefined) input.country = canonicalCountry(input.country, company.country);
      for (const key of ["legalName", "tradingName", "country", "industry", "classification", "website", "phone", "email"] as const) {
        const next = input[key];
        if (next !== undefined && next !== company[key]) { changes[key] = { from: company[key], to: next }; (data as Record<string, unknown>)[key] = next; }
      }
      if (input.ownerId !== undefined && input.ownerId !== company.ownerId) {
        if (!isAdminRole(auth.actor.role)) throw new MutationAuthorizationError("Only an Admin can change the owner", 403, "ownerId");
        const owner = await authorizeOwnerCandidate(tx, input.ownerId, auth.entityId);
        if (!owner) throw new MutationAuthorizationError("Owner must be an active Admin, Sales or Super Admin user", 400, "ownerId");
        changes.ownerId = { from: company.ownerId, to: owner.id };
        data.owner = { connect: { id: owner.id } };
      }
      if ("industry" in changes) await assertMasterCode(tx, "industry", input.industry!, "industry", company.industry);
      if ("classification" in changes) await assertMasterCode(tx, "companyClassification", input.classification!, "classification", company.classification);
      if (Object.keys(changes).length === 0) {
        if (company.version !== input.expectedVersion) staleVersion();
        return;
      }
      if ("legalName" in changes) data.normalizedName = normalizeCompanyName(input.legalName!).full;
      const updated = await tx.company.updateMany({
        where: { id, entityId: auth.entityId, version: input.expectedVersion },
        data: { ...(data as Prisma.CompanyUpdateManyMutationInput), ...(changes.ownerId ? { ownerId: input.ownerId! } : {}), updatedBy: auth.actor.id, version: { increment: 1 } },
      });
      if (updated.count !== 1) staleVersion();
      await tx.companyAuditLog.create({ data: { companyId: id, editedBy: auth.actor.id, editKind: "edit", changes: changes as Prisma.InputJsonValue } });
    });
    res.json({ company: await loadDetail(prisma, id, entityOf(res), userOf(res)) });
  } catch (cause) {
    if (!sendError(res, cause)) throw cause;
  }
});

// A10: the one default address ---------------------------------------------------------------
companiesRouter.put("/:id/address", async (req, res) => {
  const id = parseId(req.params.id);
  const parsed = addressSchema.extend({ expectedVersion: z.number().int().positive() }).safeParse(req.body);
  if (!id) return void res.status(404).json({ error: "Company not found" });
  if (!parsed.success) return badInput(res, parsed.error);
  const { expectedVersion, ...address } = parsed.data;
  try {
    await prisma.$transaction(async (tx) => {
      const { auth, company } = await authorizeCompanyWrite(tx, res, id, false);
      if (company.archivedAt) throw new MutationAuthorizationError("An archived company cannot be edited. Restore it first.", 400);
      const bumped = await tx.company.updateMany({ where: { id, entityId: auth.entityId, version: expectedVersion }, data: { updatedBy: auth.actor.id, version: { increment: 1 } } });
      if (bumped.count !== 1) staleVersion();
      const existing = await tx.companyAddress.findFirst({ where: { companyId: id, isDefault: true } });
      if (existing) await tx.companyAddress.update({ where: { id: existing.id }, data: address });
      else await tx.companyAddress.create({ data: { companyId: id, purpose: "business", isDefault: true, ...address } });
      await tx.companyAuditLog.create({ data: { companyId: id, editedBy: auth.actor.id, editKind: "address", changes: { from: existing ?? null, to: address } } });
    });
    res.json({ company: await loadDetail(prisma, id, entityOf(res), userOf(res)) });
  } catch (cause) {
    if (!sendError(res, cause)) throw cause;
  }
});

// A11: contacts ---------------------------------------------------------------------------------
const contactPatch = z.object({
  expectedVersion: z.number().int().positive(),
  name: z.string().trim().min(1).max(255).optional(), role: text(100).optional(), department: text(100).optional(),
  email: emailField.optional(), phone: text(50).optional(), isPrimary: z.boolean().optional(), active: z.boolean().optional(),
});
async function writeContact(
  req: import("express").Request, res: Response,
  action: (tx: Prisma.TransactionClient, companyId: number, auth: { actor: PublicUser }) => Promise<Record<string, unknown>>,
  schema: z.ZodType<{ expectedVersion: number }>,
) {
  const id = parseId(req.params.id);
  if (!id) return void res.status(404).json({ error: "Company not found" });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return badInput(res, parsed.error);
  try {
    await prisma.$transaction(async (tx) => {
      const { auth, company } = await authorizeCompanyWrite(tx, res, id, false);
      if (company.archivedAt) throw new MutationAuthorizationError("An archived company cannot be edited. Restore it first.", 400);
      const bumped = await tx.company.updateMany({ where: { id, entityId: auth.entityId, version: parsed.data.expectedVersion }, data: { updatedBy: auth.actor.id, version: { increment: 1 } } });
      if (bumped.count !== 1) staleVersion();
      const changes = await action(tx, id, auth);
      await tx.companyAuditLog.create({ data: { companyId: id, editedBy: auth.actor.id, editKind: "contact", changes: changes as Prisma.InputJsonValue } });
    });
    res.json({ company: await loadDetail(prisma, id, entityOf(res), userOf(res)) });
  } catch (cause) {
    if (cause instanceof z.ZodError) return badInput(res, cause);
    if (!sendError(res, cause)) throw cause;
  }
}
companiesRouter.post("/:id/contacts", (req, res) =>
  writeContact(req, res, async (tx, companyId) => {
    const { expectedVersion: _v, ...c } = contactSchema.extend({ expectedVersion: z.number() }).parse(req.body);
    if (c.isPrimary) await tx.companyContact.updateMany({ where: { companyId, isPrimary: true }, data: { isPrimary: false } });
    const created = await tx.companyContact.create({ data: { companyId, ...c } });
    return { added: created.id, name: c.name, isPrimary: c.isPrimary };
  }, contactSchema.extend({ expectedVersion: z.number().int().positive() })));
companiesRouter.patch("/:id/contacts/:contactId", (req, res) =>
  writeContact(req, res, async (tx, companyId) => {
    const contactId = parseId(req.params.contactId);
    const contact = contactId ? await tx.companyContact.findFirst({ where: { id: contactId, companyId } }) : null;
    if (!contact) throw new MutationAuthorizationError("Contact not found", 404);
    const { expectedVersion: _v, ...c } = contactPatch.parse(req.body);
    if (c.isPrimary) await tx.companyContact.updateMany({ where: { companyId, isPrimary: true, id: { not: contact.id } }, data: { isPrimary: false } });
    if (c.active === false) c.isPrimary = false;
    await tx.companyContact.update({ where: { id: contact.id }, data: c });
    return { updated: contact.id, fields: Object.keys(c) };
  }, contactPatch));

// A06 / A07 -------------------------------------------------------------------------------------
companiesRouter.post("/:id/archive", async (req, res) => {
  const id = parseId(req.params.id);
  const parsed = stateSchema.safeParse(req.body);
  if (!id) return void res.status(404).json({ error: "Company not found" });
  if (!parsed.success) return badInput(res, parsed.error);
  if (!parsed.data.reason) return fieldError(res, "reason", "A reason is required to archive");
  try {
    await prisma.$transaction(async (tx) => {
      const { auth, company } = await authorizeCompanyWrite(tx, res, id, true);
      if (company.archivedAt) throw new MutationAuthorizationError("Company is already archived", 409);
      const done = await tx.company.updateMany({
        where: { id, entityId: auth.entityId, version: parsed.data.expectedVersion },
        data: { archivedAt: new Date(), archivedBy: auth.actor.id, archiveReason: parsed.data.reason!, updatedBy: auth.actor.id, version: { increment: 1 } },
      });
      if (done.count !== 1) staleVersion();
      await tx.companyAuditLog.create({ data: { companyId: id, editedBy: auth.actor.id, editKind: "archive", changes: { reason: parsed.data.reason } } });
    });
    res.json({ company: await loadDetail(prisma, id, entityOf(res), userOf(res)) });
  } catch (cause) {
    if (!sendError(res, cause)) throw cause;
  }
});

companiesRouter.post("/:id/restore", async (req, res) => {
  const id = parseId(req.params.id);
  const parsed = stateSchema.safeParse(req.body);
  if (!id) return void res.status(404).json({ error: "Company not found" });
  if (!parsed.success) return badInput(res, parsed.error);
  try {
    await prisma.$transaction(async (tx) => {
      const { auth, company } = await authorizeCompanyWrite(tx, res, id, true);
      if (!company.archivedAt) throw new MutationAuthorizationError("Company is not archived", 409);
      const done = await tx.company.updateMany({
        where: { id, entityId: auth.entityId, version: parsed.data.expectedVersion },
        data: { archivedAt: null, archivedBy: null, archiveReason: null, updatedBy: auth.actor.id, version: { increment: 1 } },
      });
      if (done.count !== 1) staleVersion();
      await tx.companyAuditLog.create({ data: { companyId: id, editedBy: auth.actor.id, editKind: "restore", changes: { reason: parsed.data.reason ?? "" } } });
    });
    res.json({ company: await loadDetail(prisma, id, entityOf(res), userOf(res)) });
  } catch (cause) {
    if (!sendError(res, cause)) throw cause;
  }
});

// A08 -------------------------------------------------------------------------------------------
const mergeSchema = z.object({
  targetCompanyId: z.number().int().positive(),
  expectedVersion: z.number().int().positive(),
  confirm: z.literal(true, { message: "Explicit confirmation is required" }),
  reason: z.string().trim().min(3).max(500),
});
companiesRouter.post("/:id/merge", async (req, res) => {
  const id = parseId(req.params.id);
  const parsed = mergeSchema.safeParse(req.body);
  if (!id) return void res.status(404).json({ error: "Company not found" });
  if (!parsed.success) return badInput(res, parsed.error);
  const { targetCompanyId, expectedVersion, reason } = parsed.data;
  if (targetCompanyId === id) return fieldError(res, "targetCompanyId", "A company cannot be merged into itself");
  try {
    const moved = await prisma.$transaction(async (tx) => {
      const { auth, company: source } = await authorizeCompanyWrite(tx, res, id, true);
      const target = await tx.company.findFirst({ where: { id: targetCompanyId, entityId: auth.entityId } });
      if (!target) throw new MutationAuthorizationError("Target company not found", 404, "targetCompanyId");
      if (target.archivedAt) throw new MutationAuthorizationError("The target company is archived", 400, "targetCompanyId");
      if (source.archivedAt) throw new MutationAuthorizationError("Restore the duplicate before merging it", 400);
      const archived = await tx.company.updateMany({
        where: { id, entityId: auth.entityId, version: expectedVersion },
        data: { archivedAt: new Date(), archivedBy: auth.actor.id, archiveReason: `Merged into ${target.reference}: ${reason}`, updatedBy: auth.actor.id, version: { increment: 1 } },
      });
      if (archived.count !== 1) staleVersion();
      const leads = await tx.lead.findMany({ where: { companyId: id, entityId: auth.entityId }, select: { id: true } });
      await tx.lead.updateMany({ where: { companyId: id, entityId: auth.entityId }, data: { companyId: targetCompanyId } });
      const enquiries = await tx.enquiry.updateMany({ where: { companyId: id, entityId: auth.entityId }, data: { companyId: targetCompanyId } });
      await tx.companyContact.updateMany({ where: { companyId: id }, data: { companyId: targetCompanyId, isPrimary: false } });
      await tx.company.update({ where: { id: targetCompanyId }, data: { updatedBy: auth.actor.id, version: { increment: 1 } } });
      if (leads.length) {
        await tx.editAuditLog.createMany({
          data: leads.map((l) => ({ leadId: l.id, editedBy: auth.actor.id, editKind: "company_merge", changes: { fromCompanyId: id, toCompanyId: targetCompanyId, reason } })),
        });
      }
      const summary = { leads: leads.length, enquiries: enquiries.count };
      await tx.companyAuditLog.create({ data: { companyId: id, editedBy: auth.actor.id, editKind: "merge_out", changes: { into: target.reference, reason, ...summary } } });
      await tx.companyAuditLog.create({ data: { companyId: targetCompanyId, editedBy: auth.actor.id, editKind: "merge_in", changes: { from: source.reference, reason, ...summary } } });
      return summary;
    });
    res.json({ merged: moved, company: await loadDetail(prisma, targetCompanyId, entityOf(res), userOf(res)) });
  } catch (cause) {
    if (!sendError(res, cause)) throw cause;
  }
});

// A09 -------------------------------------------------------------------------------------------
companiesRouter.get("/:id/leads", async (req, res) => {
  const id = parseId(req.params.id);
  const entityId = entityOf(res);
  const company = id ? await prisma.company.findFirst({ where: { id, entityId }, select: { id: true } }) : null;
  if (!company) return void res.status(404).json({ error: "Company not found" });
  const leads = await prisma.lead.findMany({
    where: { ...visibleLeadWhere(userOf(res), entityId), companyId: id! },
    orderBy: { createdAt: "desc" }, take: 200,
    select: { id: true, leadNumber: true, status: true, ownerId: true, createdAt: true, requirementTypes: true, owner: { select: { name: true } } },
  });
  res.json({ leads: leads.map((l) => ({ id: l.id, leadNumber: l.leadNumber, status: l.status, ownerId: l.ownerId, ownerName: l.owner.name, createdAt: l.createdAt, requirementTypes: parseRequirementTypes(l.requirementTypes) })) });
});

// SPEC-0017-ADD-004: tax and registration numbers ------------------------------------------------
const versionOnly = z.object({ expectedVersion: z.number().int().positive() });
async function writeRegistration(
  req: import("express").Request, res: Response,
  action: (tx: Prisma.TransactionClient, company: { id: number; country: string }) => Promise<Record<string, unknown>>,
) {
  const id = parseId(req.params.id);
  if (!id) return void res.status(404).json({ error: "Company not found" });
  const parsed = versionOnly.safeParse(req.body);
  if (!parsed.success) return badInput(res, parsed.error);
  try {
    await prisma.$transaction(async (tx) => {
      const { auth, company } = await authorizeCompanyWrite(tx, res, id, false);
      if (company.archivedAt) throw new MutationAuthorizationError("An archived company cannot be edited. Restore it first.", 400);
      const bumped = await tx.company.updateMany({ where: { id, entityId: auth.entityId, version: parsed.data.expectedVersion }, data: { updatedBy: auth.actor.id, version: { increment: 1 } } });
      if (bumped.count !== 1) staleVersion();
      const changes = await action(tx, company);
      await tx.companyAuditLog.create({ data: { companyId: id, editedBy: auth.actor.id, editKind: "registration", changes: changes as Prisma.InputJsonValue } });
    });
    res.json({ company: await loadDetail(prisma, id, entityOf(res), userOf(res)) });
  } catch (cause) {
    if (cause instanceof z.ZodError) return badInput(res, cause);
    if (!sendError(res, cause)) throw cause;
  }
}
/** The number must belong to this company: looked up by both ids, so another company's row is never reached. */
async function ownRegistration(tx: Prisma.TransactionClient, companyId: number, raw: unknown) {
  const regId = parseId(raw);
  const row = regId ? await tx.companyTaxRegistration.findFirst({ where: { id: regId, companyId } }) : null;
  if (!row) throw new MutationAuthorizationError("Number not found", 404);
  return row;
}
companiesRouter.post("/:id/registrations", (req, res) =>
  writeRegistration(req, res, async (tx, company) => {
    const input = registrationSchema.parse(req.body);
    const siblings = await tx.companyTaxRegistration.findMany({ where: { companyId: company.id }, select: { id: true, type: true, number: true } });
    const data = await prepareRegistration(tx, { companyCountry: company.country, input, siblings });
    await tx.companyTaxRegistration.create({ data: { companyId: company.id, ...data } });
    return { added: registrationAudit(data) };
  }));
companiesRouter.patch("/:id/registrations/:regId", (req, res) =>
  writeRegistration(req, res, async (tx, company) => {
    const existing = await ownRegistration(tx, company.id, req.params.regId);
    const patch = registrationSchema.partial().parse(req.body);
    const input = {
      type: patch.type ?? existing.type,
      number: patch.number ?? existing.number,
      expiresAt: patch.expiresAt === undefined ? (existing.expiresAt ? existing.expiresAt.toISOString().slice(0, 10) : null) : patch.expiresAt,
    };
    const siblings = await tx.companyTaxRegistration.findMany({ where: { companyId: company.id }, select: { id: true, type: true, number: true } });
    const data = await prepareRegistration(tx, { companyCountry: company.country, input, siblings, existing });
    await tx.companyTaxRegistration.update({ where: { id: existing.id }, data });
    return { from: registrationAudit(existing), to: registrationAudit(data) };
  }));
companiesRouter.delete("/:id/registrations/:regId", (req, res) =>
  writeRegistration(req, res, async (tx, company) => {
    const existing = await ownRegistration(tx, company.id, req.params.regId);
    await tx.companyTaxRegistration.delete({ where: { id: existing.id } });
    return { removed: registrationAudit(existing) };
  }));

// SPEC-0017-ADD-005: "Business With Us" — counts, win rate and per-currency deal totals for the
// leads this user may see under the company (Sales: own leads only). Never converts currencies.
companiesRouter.get("/:id/business", async (req, res) => {
  const id = parseId(req.params.id);
  const entityId = entityOf(res);
  const company = id ? await prisma.company.findFirst({ where: { id, entityId }, select: { id: true } }) : null;
  if (!company) return void res.status(404).json({ error: "Company not found" });
  const user = userOf(res);
  const where = { ...visibleLeadWhere(user, entityId), companyId: id! };
  const [byStatus, totals] = await Promise.all([
    prisma.lead.groupBy({ by: ["status"], where, _count: { _all: true } }),
    prisma.lead.groupBy({ by: ["status", "dealCurrency"], where: { ...where, status: { in: ["won", "lost"] }, dealValueMinor: { not: null }, dealCurrency: { not: null } }, _sum: { dealValueMinor: true }, _count: { _all: true } }),
  ]);
  const count = (s: string) => byStatus.find((g) => g.status === s)?._count._all ?? 0;
  const won = count("won");
  const lost = count("lost");
  const open = byStatus.reduce((n, g) => n + (g.status === "won" || g.status === "lost" ? 0 : g._count._all), 0);
  const list = (s: string) => totals
    .filter((g) => g.status === s && g.dealCurrency)
    .map((g) => ({ currency: g.dealCurrency!, amountMinor: Number(g._sum.dealValueMinor ?? 0), deals: g._count._all }))
    .sort((a, b) => b.amountMinor - a.amountMinor || a.currency.localeCompare(b.currency));
  const revenueWon = list("won");
  const valueLost = list("lost");
  const withValue = (rows: { deals: number }[]) => rows.reduce((n, r) => n + r.deals, 0);
  res.json({
    open, won, lost,
    winRate: won + lost > 0 ? won / (won + lost) : null,
    revenueWon, valueLost,
    wonWithoutValue: won - withValue(revenueWon),
    lostWithoutValue: lost - withValue(valueLost),
    ownLeadsOnly: user.role === "sales",
  });
});

import { Router } from "express";
import { COUNTRY_TAGGED_LISTS, findCountry, isMasterListCategory, type MasterListCategory } from "@testron/shared";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { fieldError } from "../lib/http.js";
import { authorizeGlobalMutation, MutationAuthorizationError } from "../lib/mutationAuthorization.js";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireFreshPassword } from "../middleware/requireFreshPassword.js";
import { requireRole } from "../middleware/requireRole.js";

/**
 * SPEC-0017-ADD-001-A12 (read, any signed-in user) and A13 (admin tier, create / rename / deactivate) in ONE router, with a per-route admin guard on the write and manage routes.
 * SPEC-0019-ADD-001: also serves the lead lists (leadSource, lostReason); every change is written to
 * MasterListAuditLog in the same transaction, after the actor is re-checked.
 */
export const masterListsRouter = Router();
const adminTier = requireRole("admin", "super_admin");

masterListsRouter.use(requireAuth, requireFreshPassword);

type Row = { category: string; code: string; label: string; sortOrder: number; active: boolean; metadata?: Prisma.JsonValue | null };
/** SPEC-0019-ADD-002: country-tagged lists also return the value's country ("" = any country), kept in metadata. */
const countryOf = (r: Row) => {
  const m = r.metadata;
  return m && typeof m === "object" && !Array.isArray(m) && typeof m.country === "string" ? m.country : "";
};
const view = (r: Row) => ({
  code: r.code, label: r.label, sortOrder: r.sortOrder, active: r.active,
  ...(COUNTRY_TAGGED_LISTS.includes(r.category as MasterListCategory) ? { country: countryOf(r) } : {}),
});
/** A known country name (canonical spelling), "" for any country, or null when not in the list. */
function countryInput(raw: string | undefined): string | null | undefined {
  if (raw === undefined) return undefined;
  if (raw.trim() === "") return "";
  return findCountry(raw)?.name ?? null;
}

function categoryOf(raw: unknown): MasterListCategory | null {
  const category = String(raw);
  return isMasterListCategory(category) ? category : null;
}

/** Active values for choosing. `?all=true` also returns retired values, so old records keep their label. */
masterListsRouter.get("/:category", async (req, res) => {
  const category = categoryOf(req.params.category);
  if (!category) {
    res.status(404).json({ error: "Unknown list" });
    return;
  }
  const all = req.query.all === "true";
  const rows = await prisma.masterList.findMany({
    where: { category, entityId: null, ...(all ? {} : { active: true }) },
    orderBy: [{ sortOrder: "asc" }, { label: "asc" }],
  });
  res.json({ category, values: rows.map(view) });
});

const createSchema = z.object({
  code: z.string().trim().toLowerCase().regex(/^[a-z0-9_]{2,40}$/, "Use 2 to 40 lower-case letters, digits or underscores"),
  label: z.string().trim().min(1).max(100),
  sortOrder: z.number().int().min(0).max(100000).optional(),
  country: z.string().trim().max(100).optional(),
});
const patchSchema = z.object({
  label: z.string().trim().min(1).max(100).optional(),
  sortOrder: z.number().int().min(0).max(100000).optional(),
  active: z.boolean().optional(),
  country: z.string().trim().max(100).optional(),
});

masterListsRouter.get("/:category/manage", adminTier, async (req, res) => {
  const category = categoryOf(req.params.category);
  if (!category) {
    res.status(404).json({ error: "Unknown list" });
    return;
  }
  const rows = await prisma.masterList.findMany({ where: { category, entityId: null }, orderBy: [{ sortOrder: "asc" }, { label: "asc" }] });
  res.json({ category, values: rows.map(view) });
});

const actorId = (res: import("express").Response) => (res.locals.user as { id: number }).id;

function sendError(res: import("express").Response, e: unknown): boolean {
  if (e instanceof MutationAuthorizationError) {
    res.status(e.status).json({ error: e.message });
    return true;
  }
  if (e instanceof Error && e.message === "DUPLICATE") {
    fieldError(res, "code", "That code already exists", 409);
    return true;
  }
  return false;
}

masterListsRouter.post("/:category", adminTier, async (req, res) => {
  const category = categoryOf(req.params.category);
  if (!category) {
    res.status(404).json({ error: "Unknown list" });
    return;
  }
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    fieldError(res, String(parsed.error.issues[0]?.path[0] ?? "code"), parsed.error.issues[0]?.message ?? "Invalid input");
    return;
  }
  const country = countryInput(parsed.data.country);
  if (country === null) return void fieldError(res, "country", "Choose a country from the list");
  if (country && !COUNTRY_TAGGED_LISTS.includes(category)) return void fieldError(res, "country", "This list has no country");
  try {
    const created = await prisma.$transaction(async (tx) => {
      await authorizeGlobalMutation(tx, { actorId: actorId(res), allowedRoles: ["admin", "super_admin"] });
      const dup = await tx.masterList.findFirst({ where: { category, code: parsed.data.code, entityId: null } });
      if (dup) throw new Error("DUPLICATE");
      const row = await tx.masterList.create({ data: { category, code: parsed.data.code, label: parsed.data.label, sortOrder: parsed.data.sortOrder ?? 0, entityId: null, ...(country ? { metadata: { country } } : {}) } });
      await tx.masterListAuditLog.create({ data: { masterListId: row.id, actorId: actorId(res), action: "create", after: view(row) } });
      return row;
    });
    res.status(201).json({ value: view(created) });
  } catch (e) {
    if (sendError(res, e)) return;
    throw e;
  }
});

masterListsRouter.patch("/:category/:code", adminTier, async (req, res) => {
  const category = categoryOf(req.params.category);
  if (!category) {
    res.status(404).json({ error: "Unknown list" });
    return;
  }
  const parsed = patchSchema.safeParse(req.body);
  if (!parsed.success) {
    fieldError(res, String(parsed.error.issues[0]?.path[0] ?? "label"), parsed.error.issues[0]?.message ?? "Invalid input");
    return;
  }
  const { country: rawCountry, ...rest } = parsed.data;
  const country = countryInput(rawCountry);
  if (country === null) return void fieldError(res, "country", "Choose a country from the list");
  if (country && !COUNTRY_TAGGED_LISTS.includes(category)) return void fieldError(res, "country", "This list has no country");
  try {
    const updated = await prisma.$transaction(async (tx) => {
      await authorizeGlobalMutation(tx, { actorId: actorId(res), allowedRoles: ["admin", "super_admin"] });
      const existing = await tx.masterList.findFirst({ where: { category, code: String(req.params.code), entityId: null } });
      if (!existing) throw new MutationAuthorizationError("Value not found", 404);
      const metadata = country === undefined ? undefined : { ...(existing.metadata && typeof existing.metadata === "object" && !Array.isArray(existing.metadata) ? existing.metadata : {}), country };
      const row = await tx.masterList.update({ where: { id: existing.id }, data: { ...rest, ...(metadata ? { metadata } : {}) } });
      const action = parsed.data.active === false && existing.active ? "deactivate" : parsed.data.active === true && !existing.active ? "reactivate" : "update";
      await tx.masterListAuditLog.create({ data: { masterListId: row.id, actorId: actorId(res), action, before: view(existing), after: view(row) } });
      return row;
    });
    res.json({ value: view(updated) });
  } catch (e) {
    if (sendError(res, e)) return;
    throw e;
  }
});
// No DELETE route exists on purpose: a value is retired with active = false (Rule 016).

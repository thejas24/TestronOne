import { Router } from "express";
import { z } from "zod";
import { fieldError } from "../lib/http.js";
import { prisma } from "../lib/prisma.js";
import { isCompanyMasterCategory } from "../lib/companyMasterLists.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireFreshPassword } from "../middleware/requireFreshPassword.js";
import { requireRole } from "../middleware/requireRole.js";

/** SPEC-0017-ADD-001-A12 (read, any signed-in user) and A13 (admin tier, create / rename / deactivate) in ONE router, with a per-route admin guard on the write and manage routes. */
export const masterListsRouter = Router();
const adminTier = requireRole("admin", "super_admin");

masterListsRouter.use(requireAuth, requireFreshPassword);

const view = (r: { code: string; label: string; sortOrder: number; active: boolean }) => ({
  code: r.code, label: r.label, sortOrder: r.sortOrder, active: r.active,
});

masterListsRouter.get("/:category", async (req, res) => {
  const category = String(req.params.category);
  if (!isCompanyMasterCategory(category)) {
    res.status(404).json({ error: "Unknown list" });
    return;
  }
  const rows = await prisma.masterList.findMany({
    where: { category, entityId: null, active: true },
    orderBy: [{ sortOrder: "asc" }, { label: "asc" }],
  });
  res.json({ category, values: rows.map(view) });
});

const createSchema = z.object({
  code: z.string().trim().toLowerCase().regex(/^[a-z0-9_]{2,40}$/, "Use 2 to 40 lower-case letters, digits or underscores"),
  label: z.string().trim().min(1).max(100),
  sortOrder: z.number().int().min(0).max(100000).optional(),
});
const patchSchema = z.object({
  label: z.string().trim().min(1).max(100).optional(),
  sortOrder: z.number().int().min(0).max(100000).optional(),
  active: z.boolean().optional(),
});

masterListsRouter.get("/:category/manage", adminTier, async (req, res) => {
  const category = String(req.params.category);
  if (!isCompanyMasterCategory(category)) {
    res.status(404).json({ error: "Unknown list" });
    return;
  }
  const rows = await prisma.masterList.findMany({ where: { category, entityId: null }, orderBy: [{ sortOrder: "asc" }, { label: "asc" }] });
  res.json({ category, values: rows.map(view) });
});

masterListsRouter.post("/:category", adminTier, async (req, res) => {
  const category = String(req.params.category);
  if (!isCompanyMasterCategory(category)) {
    res.status(404).json({ error: "Unknown list" });
    return;
  }
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    fieldError(res, String(parsed.error.issues[0]?.path[0] ?? "code"), parsed.error.issues[0]?.message ?? "Invalid input");
    return;
  }
  try {
    const created = await prisma.$transaction(async (tx) => {
      const actor = await tx.user.findUnique({ where: { id: (res.locals.user as { id: number }).id } });
      if (!actor?.active || (actor.role !== "admin" && actor.role !== "super_admin")) throw new Error("FORBIDDEN");
      const dup = await tx.masterList.findFirst({ where: { category, code: parsed.data.code, entityId: null } });
      if (dup) throw new Error("DUPLICATE");
      return tx.masterList.create({ data: { category, code: parsed.data.code, label: parsed.data.label, sortOrder: parsed.data.sortOrder ?? 0, entityId: null } });
    });
    res.status(201).json({ value: view(created) });
  } catch (e) {
    if (e instanceof Error && e.message === "FORBIDDEN") { res.status(403).json({ error: "Forbidden" }); return; }
    if (e instanceof Error && e.message === "DUPLICATE") { fieldError(res, "code", "That code already exists", 409); return; }
    throw e;
  }
});

masterListsRouter.patch("/:category/:code", adminTier, async (req, res) => {
  const category = String(req.params.category);
  if (!isCompanyMasterCategory(category)) {
    res.status(404).json({ error: "Unknown list" });
    return;
  }
  const parsed = patchSchema.safeParse(req.body);
  if (!parsed.success) {
    fieldError(res, String(parsed.error.issues[0]?.path[0] ?? "label"), parsed.error.issues[0]?.message ?? "Invalid input");
    return;
  }
  const existing = await prisma.masterList.findFirst({ where: { category, code: String(req.params.code), entityId: null } });
  if (!existing) {
    res.status(404).json({ error: "Value not found" });
    return;
  }
  const updated = await prisma.masterList.update({ where: { id: existing.id }, data: parsed.data });
  res.json({ value: view(updated) });
});
// No DELETE route exists on purpose: a value is retired with active = false (Rule 016).

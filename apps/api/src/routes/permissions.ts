import { Router } from "express";
import { APP_MODULES, type AppModule } from "@testron/shared";
import { z } from "zod";
import { applyDelegatedPermissionUpdate } from "../lib/permissionDelegation.js";
import { MutationAuthorizationError } from "../lib/mutationAuthorization.js";
import { requireModule } from "../middleware/requireModule.js";
import { fieldError } from "../lib/http.js";
import { prisma } from "../lib/prisma.js";
import { asRole } from "../lib/publicUser.js";
import {
  loadAllEntities,
  loadPermissionUserRow,
  updateUserPermissions,
  validatePermissionUpdate,
} from "../lib/userPermissions.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireFreshPassword } from "../middleware/requireFreshPassword.js";
import { requireRole } from "../middleware/requireRole.js";

export const permissionsRouter = Router();

permissionsRouter.use(requireAuth, requireFreshPassword, requireRole("admin", "super_admin"), requireModule("users"));

const updateSchema = z.object({
  entityIds: z.array(z.number().int().positive()),
  modules: z.array(z.enum(APP_MODULES as unknown as [AppModule, ...AppModule[]])),
  reason: z.string().trim().max(500).optional(),
});

permissionsRouter.get("/users", async (_req, res) => {
  const actor = res.locals.user as { id: number; role: string };
  const isSuper = actor.role === "super_admin";
  let users = await prisma.user.findMany({ orderBy: { name: "asc" } });
  let entities = await loadAllEntities();
  if (!isSuper) {
    // Admin tier sees only non-admin users who share an entity with them, and only their own entities.
    const mine = await prisma.userEntityAccess.findMany({ where: { userId: actor.id }, select: { entityId: true } });
    const mineIds = new Set(mine.map((r) => r.entityId));
    const shared = await prisma.userEntityAccess.findMany({ where: { entityId: { in: [...mineIds] } }, select: { userId: true } });
    const visible = new Set(shared.map((r) => r.userId));
    users = users.filter((u) => visible.has(u.id) && u.id !== actor.id && asRole(u) !== "admin" && asRole(u) !== "super_admin");
    entities = entities.filter((e) => mineIds.has(e.id));
  }
  const rows = await Promise.all(users.map((user) => loadPermissionUserRow(user)));
  res.json({ users: rows, entities });
});

permissionsRouter.put("/users/:id", async (req, res) => {
  const userId = Number(req.params.id);
  if (!Number.isInteger(userId) || userId <= 0) {
    res.status(400).json({ error: "Invalid user id" });
    return;
  }

  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    fieldError(res, String(issue?.path[0] ?? "entityIds"), issue?.message ?? "Invalid input");
    return;
  }

  const actor = res.locals.user as { id: number };
  const modules = parsed.data.modules as AppModule[];
  const validationError = await validatePermissionUpdate({ entityIds: parsed.data.entityIds, modules });
  if (validationError && (res.locals.user as { role: string }).role === "super_admin") {
    fieldError(res, validationError.field, validationError.message);
    return;
  }

  try {
    await prisma.$transaction((tx) =>
      applyDelegatedPermissionUpdate(tx, {
        actorId: actor.id,
        targetUserId: userId,
        entityIds: parsed.data.entityIds,
        modules,
        reason: parsed.data.reason,
      }),
    );
  } catch (cause) {
    if (cause instanceof MutationAuthorizationError) {
      if (cause.field) fieldError(res, cause.field, cause.message, cause.status);
      else res.status(cause.status).json({ error: cause.message });
      return;
    }
    throw cause;
  }

  const updated = await prisma.user.findUnique({ where: { id: userId } });
  if (!updated) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.json({ user: await loadPermissionUserRow(updated) });
});

permissionsRouter.get("/audit", requireRole("super_admin"), async (req, res) => {
  const targetUserId = Number(req.query.userId);
  const take = Math.min(Math.max(Number(req.query.limit) || 100, 1), 500);
  const rows = await prisma.permissionAuditLog.findMany({
    where: Number.isInteger(targetUserId) && targetUserId > 0 ? { targetUserId } : {},
    orderBy: { id: "desc" },
    take,
  });
  res.json({ entries: rows });
});

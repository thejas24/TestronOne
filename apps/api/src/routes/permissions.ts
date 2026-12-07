import { Router } from "express";
import { APP_MODULES, type AppModule } from "@testron/shared";
import { z } from "zod";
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

permissionsRouter.use(requireAuth, requireFreshPassword, requireRole("super_admin"));

const updateSchema = z.object({
  entityIds: z.array(z.number().int().positive()),
  modules: z.array(z.enum(APP_MODULES as unknown as [AppModule, ...AppModule[]])),
});

permissionsRouter.get("/users", async (_req, res) => {
  const users = await prisma.user.findMany({ orderBy: { name: "asc" } });
  const rows = await Promise.all(users.map((user) => loadPermissionUserRow(user)));
  const entities = await loadAllEntities();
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

  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const targetRole = asRole(target);
  const input = {
    entityIds: parsed.data.entityIds,
    modules:
      targetRole === "super_admin"
        ? [...APP_MODULES]
        : (parsed.data.modules as AppModule[]),
  };

  const validationError = await validatePermissionUpdate(input);
  if (validationError) {
    fieldError(res, validationError.field, validationError.message);
    return;
  }

  await updateUserPermissions(userId, input);
  const updated = await prisma.user.findUnique({ where: { id: userId } });
  if (!updated) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  res.json({ user: await loadPermissionUserRow(updated) });
});

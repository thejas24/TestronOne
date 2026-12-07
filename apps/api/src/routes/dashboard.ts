import { Router } from "express";
import type { PublicUser } from "@testron/shared";
import { dashboardStats } from "../lib/dashboardStats.js";
import { fieldError } from "../lib/http.js";
import { resolveTimezone } from "../lib/zonedDate.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireEntity } from "../middleware/requireEntity.js";
import { requireModule } from "../middleware/requireModule.js";
import { requireFreshPassword } from "../middleware/requireFreshPassword.js";
import { requireRole } from "../middleware/requireRole.js";

export const dashboardRouter = Router();

dashboardRouter.use(
  requireAuth,
  requireFreshPassword,
  requireRole("admin", "sales", "super_admin"),
  requireEntity,
  requireModule("dashboard"),
);

dashboardRouter.get("/", async (req, res) => {
  const timezone = resolveTimezone(typeof req.query.timezone === "string" ? req.query.timezone : undefined);
  if (!timezone) {
    fieldError(res, "timezone", "Invalid timezone");
    return;
  }
  const user = res.locals.user as PublicUser;
  const activeEntityId = res.locals.entityId as number;
  res.json({ dashboard: await dashboardStats(user, activeEntityId, timezone) });
});

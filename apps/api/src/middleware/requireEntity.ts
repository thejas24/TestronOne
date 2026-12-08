import type { RequestHandler } from "express";
import type { PublicUser } from "@testron/shared";
import { prisma } from "../lib/prisma.js";

export const requireEntity: RequestHandler = async (req, res, next) => {
  const user = res.locals.user as PublicUser | undefined;
  if (!user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const grants = await prisma.userEntityAccess.findMany({
    where: { userId: user.id },
    orderBy: { entityId: "asc" },
    select: { entityId: true, entity: { select: { active: true } } },
  });

  if (grants.length === 0) {
    res.status(403).json({ error: "No entity access configured" });
    return;
  }

  const grantedIds = grants.map((grant) => grant.entityId);
  const activeGrantedIds = grants.filter((grant) => grant.entity.active).map((grant) => grant.entityId);

  if (activeGrantedIds.length === 0) {
    // Every entity this user holds a grant to is currently inactive. No role (including
    // super_admin) bypasses this — a grant alone is not enough once the entity itself is
    // deactivated.
    res.status(403).json({ error: "No entity access configured" });
    return;
  }

  const sessionActiveEntityId = req.session.activeEntityId;
  let activeEntityId: number;

  if (sessionActiveEntityId && activeGrantedIds.includes(sessionActiveEntityId)) {
    activeEntityId = sessionActiveEntityId;
  } else if (sessionActiveEntityId && grantedIds.includes(sessionActiveEntityId)) {
    // The session's selected entity is still granted, but has since been deactivated. Reject
    // outright rather than silently continuing the request under a different entity the user
    // did not choose for this operation.
    res.status(403).json({ error: "This entity is no longer active. Select another entity to continue." });
    return;
  } else {
    // No session selection yet, or the session's selection is not granted at all (e.g. a
    // revoked grant) — fall back to the lowest-id entity the user is actively granted,
    // exactly as before, except inactive entities are never eligible as the fallback.
    activeEntityId = activeGrantedIds[0];
    req.session.activeEntityId = activeEntityId;
  }

  res.locals.entityId = activeEntityId;
  next();
};

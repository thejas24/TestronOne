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
    select: { entityId: true },
  });

  if (grants.length === 0) {
    res.status(403).json({ error: "No entity access configured" });
    return;
  }

  const grantedIds = grants.map((grant) => grant.entityId);
  let activeEntityId = req.session.activeEntityId;

  if (!activeEntityId || !grantedIds.includes(activeEntityId)) {
    activeEntityId = grantedIds[0];
    req.session.activeEntityId = activeEntityId;
  }

  res.locals.entityId = activeEntityId;
  next();
};

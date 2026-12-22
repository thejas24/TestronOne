import type { RequestHandler } from "express";
import { prisma } from "../lib/prisma.js";
import { toPublicUser } from "../lib/publicUser.js";

export const requireAuth: RequestHandler = async (req, res, next) => {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !user.active || user.deletedAt) {
    req.session.destroy(() => {
      res.status(401).json({ error: "Unauthorized" });
    });
    return;
  }

  res.locals.user = toPublicUser(user);
  next();
};

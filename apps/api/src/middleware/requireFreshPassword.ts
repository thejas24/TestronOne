import type { RequestHandler } from "express";
import type { PublicUser } from "@testron/shared";

export const requireFreshPassword: RequestHandler = (_req, res, next) => {
  const user = res.locals.user as PublicUser | undefined;
  if (user?.mustChangePassword) {
    res.status(403).json({ error: "You must choose a new password before continuing." });
    return;
  }
  next();
};

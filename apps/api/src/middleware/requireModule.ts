import type { RequestHandler } from "express";
import type { AppModule, PublicUser } from "@testron/shared";
import { prisma } from "../lib/prisma.js";

export function requireModule(module: AppModule): RequestHandler {
  return async (req, res, next) => {
    const user = res.locals.user as PublicUser | undefined;
    if (!user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    if (user.role === "super_admin") {
      next();
      return;
    }

    const grant = await prisma.userModuleGrant.findUnique({
      where: { userId_module: { userId: user.id, module } },
    });

    if (!grant) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }

    next();
  };
}

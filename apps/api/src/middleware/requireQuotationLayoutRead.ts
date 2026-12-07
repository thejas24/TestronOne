import type { RequestHandler } from "express";
import type { PublicUser } from "@testron/shared";
import { prisma } from "../lib/prisma.js";

/** Sales wizard (`quotations`) and sheet marker (`quotation_sheets`) can read the saved layout. */
export const requireQuotationLayoutRead: RequestHandler = async (_req, res, next) => {
  const user = res.locals.user as PublicUser | undefined;
  if (!user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  if (user.role === "super_admin") {
    next();
    return;
  }

  const grant = await prisma.userModuleGrant.findFirst({
    where: {
      userId: user.id,
      module: { in: ["quotations", "quotation_sheets"] },
    },
  });

  if (!grant) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  next();
};

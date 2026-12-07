import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { log } from "../lib/logger.js";

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
    }
  }
}

export function requestIdMiddleware(req: Request, res: Response, next: NextFunction) {
  const requestId = randomUUID();
  req.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);
  next();
}

export function errorHandler(err: unknown, req: Request, res: Response, next: NextFunction) {
  if (res.headersSent) {
    next(err);
    return;
  }

  const requestId = req.requestId ?? "unknown";
  const entityId = typeof res.locals.entityId === "number" ? res.locals.entityId : undefined;
  log("error", err instanceof Error ? err.message : "Internal server error", {
    requestId,
    userId: req.session?.userId,
    entityId,
    error:
      err instanceof Error
        ? { name: err.name, message: err.message, stack: err.stack }
        : String(err),
  });
  res.status(500).json({ error: "Internal server error", requestId });
}

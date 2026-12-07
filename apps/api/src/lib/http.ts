import type { Response } from "express";

export function fieldError(res: Response, field: string, message: string, status = 400) {
  res.status(status).json({ error: message, field });
}

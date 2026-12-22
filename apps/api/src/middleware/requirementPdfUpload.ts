import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import type { RequestHandler } from "express";
import multer from "multer";
import { REQUIREMENT_PDF_MAX_BYTES } from "@testron/shared";
import { LEAD_UPLOAD_INCOMING } from "./leadFileUpload.js";

/**
 * SPEC-0004-ADD-003: one filled requirements PDF, up to 10 MB, streamed to a random-named
 * temporary file. The route checks it is a PDF, reads it, and either deletes it (preview) or moves
 * it into the lead's documents after fresh authorization (apply).
 */
const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      mkdir(LEAD_UPLOAD_INCOMING, { recursive: true }).then(() => cb(null, LEAD_UPLOAD_INCOMING), (e) => cb(e as Error, LEAD_UPLOAD_INCOMING));
    },
    filename: (_req, _file, cb) => cb(null, randomUUID()),
  }),
  limits: { files: 1, fileSize: REQUIREMENT_PDF_MAX_BYTES, fields: 5, fieldSize: 100 },
}).single("file");

export const requirementPdfUpload: RequestHandler = (req, res, next) => {
  upload(req, res, (error: unknown) => {
    if (error instanceof multer.MulterError) {
      const message = error.code === "LIMIT_FILE_SIZE" ? "The PDF must be 10 MB or smaller." : "Upload one filled PDF file.";
      res.status(400).json({ error: message, field: "file" });
      return;
    }
    if (error) {
      next(error);
      return;
    }
    next();
  });
};

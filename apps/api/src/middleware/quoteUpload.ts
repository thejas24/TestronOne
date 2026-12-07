import type { ErrorRequestHandler } from "express";
import multer from "multer";
import { QUOTE_MAX_BYTES } from "../lib/uploads.js";

export const quoteUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: QUOTE_MAX_BYTES, files: 1 },
});

export const optionalQuoteFile = quoteUpload.single("quoteDocument");

export const multerErrorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (err instanceof multer.MulterError) {
    res.status(400).json({
      error: "Upload a PDF, Word, or Excel file (up to 10 MB).",
      field: "quoteDocument",
    });
    return;
  }
  next(err);
};

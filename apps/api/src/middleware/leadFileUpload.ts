import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import multer from "multer";
import { UPLOAD_ROOT } from "../lib/uploads.js";

/**
 * Lead document panel upload (owner decision 2026-12-22: any file type, no size limit).
 * The body is streamed to a random-named file on disk, never held in memory, so size is bounded
 * only by free disk. The route moves it into place after fresh authorization.
 */
export const LEAD_UPLOAD_INCOMING = join(UPLOAD_ROOT, "incoming");

export const leadFileUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      mkdir(LEAD_UPLOAD_INCOMING, { recursive: true }).then(() => cb(null, LEAD_UPLOAD_INCOMING), (e) => cb(e as Error, LEAD_UPLOAD_INCOMING));
    },
    filename: (_req, _file, cb) => cb(null, randomUUID()),
  }),
  limits: { files: 1 },
}).single("quoteDocument");

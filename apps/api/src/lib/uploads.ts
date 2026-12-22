import { mkdir, writeFile } from "node:fs/promises";
import { extname, join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXT = ["pdf", "doc", "docx", "xls", "xlsx"] as const;
type AllowedExt = (typeof ALLOWED_EXT)[number];

const MIME_BY_EXT: Record<AllowedExt, string[]> = {
  pdf: ["application/pdf"],
  doc: ["application/msword"],
  docx: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  xls: ["application/vnd.ms-excel"],
  xlsx: ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
};

const BLOCKED_EXT = new Set(["exe", "js", "html", "htm", "svg", "php", "xlsm", "bat", "cmd"]);

const here = dirname(fileURLToPath(import.meta.url));
export const UPLOAD_ROOT = process.env.UPLOAD_ROOT
  ? resolve(process.env.UPLOAD_ROOT)
  : resolve(here, "../../../../uploads");

export class UploadError extends Error {
  constructor(
    message: string,
    readonly field = "quoteDocument",
  ) {
    super(message);
  }
}

function lastExtension(name: string) {
  const ext = extname(name).replace(/^\./, "").toLowerCase();
  return ext;
}

function hasNullOrTraversal(name: string) {
  return name.includes("\0") || name.includes("..") || name.includes("/") || name.includes("\\");
}

function hasDoubleDangerousExtension(name: string) {
  const parts = name.toLowerCase().split(".");
  if (parts.length < 3) {
    return false;
  }
  return parts.slice(1, -1).some((part) => BLOCKED_EXT.has(part) || ALLOWED_EXT.includes(part as AllowedExt));
}

function isAllowedExt(value: string): value is AllowedExt {
  return (ALLOWED_EXT as readonly string[]).includes(value);
}

function magicOk(buffer: Buffer, ext: AllowedExt) {
  if (buffer.length < 4) {
    return false;
  }
  if (ext === "pdf") {
    return buffer.subarray(0, 4).toString("ascii") === "%PDF";
  }
  if (ext === "doc" || ext === "xls") {
    return buffer[0] === 0xd0 && buffer[1] === 0xcf && buffer[2] === 0x11 && buffer[3] === 0xe0;
  }
  return buffer[0] === 0x50 && buffer[1] === 0x4b;
}

export type StoredUpload = {
  originalName: string;
  storedName: string;
  path: string;
  mimeType: string;
  size: number;
  absolutePath: string;
};

export async function storeQuoteUpload(options: {
  leadId: number;
  originalName: string;
  mimeType: string;
  buffer: Buffer;
}): Promise<StoredUpload> {
  const originalName = options.originalName.trim();
  if (!originalName || hasNullOrTraversal(originalName) || hasDoubleDangerousExtension(originalName)) {
    throw new UploadError("This file type is not allowed.");
  }

  const ext = lastExtension(originalName);
  if (!isAllowedExt(ext) || BLOCKED_EXT.has(ext)) {
    throw new UploadError("Upload a PDF, Word, or Excel file (up to 10 MB).");
  }

  if (options.buffer.length === 0 || options.buffer.length > MAX_BYTES) {
    throw new UploadError("Upload a PDF, Word, or Excel file (up to 10 MB).");
  }

  const mime = (options.mimeType || "").split(";")[0].trim().toLowerCase();
  if (!MIME_BY_EXT[ext].includes(mime)) {
    throw new UploadError("Upload a PDF, Word, or Excel file (up to 10 MB).");
  }

  if (!magicOk(options.buffer, ext)) {
    throw new UploadError("The file contents do not match the allowed types.");
  }

  const storedName = `${randomUUID()}.${ext}`;
  const relativePath = join("lead-documents", String(options.leadId), storedName);
  const absolutePath = join(UPLOAD_ROOT, relativePath);
  await mkdir(dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, options.buffer);

  return {
    originalName,
    storedName,
    path: relativePath.replaceAll("\\", "/"),
    mimeType: mime,
    size: options.buffer.length,
    absolutePath,
  };
}

export function absoluteUploadPath(relativePath: string) {
  const normalized = relativePath.replaceAll("\\", "/");
  if (normalized.includes("..") || normalized.startsWith("/") || normalized.includes("\0")) {
    throw new UploadError("Invalid document path.");
  }
  return join(UPLOAD_ROOT, normalized);
}

export const QUOTE_MAX_BYTES = MAX_BYTES;

import { mkdir, rename, unlink } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { dirname, join } from "node:path";
import type { Lead, Prisma } from "@prisma/client";
import {
  DOCUMENT_DELETE_SUMMARY_PREFIX,
  DOCUMENT_UPLOAD_SUMMARY_PREFIX,
  QUOTE_DELETE_SUMMARY_PREFIX,
  QUOTE_UPLOAD_SUMMARY_PREFIX,
  type PublicUser,
} from "@testron/shared";
import { prisma } from "./prisma.js";
import { recordActivity } from "./leadStatus.js";
import { MutationAuthorizationError } from "./mutationAuthorization.js";
import { absoluteUploadPath, storeQuoteUpload, UploadError, UPLOAD_ROOT } from "./uploads.js";

/**
 * final-verification-correction item 3: distinguishes "the file was already gone" (ENOENT —
 * expected and safe to ignore; e.g. a previous partial cleanup attempt already removed it) from
 * any other filesystem failure (permission denied, disk error, path resolution failure), which
 * is now actually reported via `console.error` (the same logging convention used elsewhere in
 * this codebase, e.g. quotationRevisionSnapshot.ts) rather than silently swallowed. Still never
 * throws — a filesystem cleanup failure must not block the DB delete that already committed —
 * but an unexpected failure is no longer indistinguishable from "nothing to clean up."
 */
async function unlinkStoredFile(relativePath: string) {
  try {
    await unlink(absoluteUploadPath(relativePath));
  } catch (cause) {
    if ((cause as NodeJS.ErrnoException)?.code === "ENOENT") {
      return;
    }
    console.error(`Failed to remove uploaded file at "${relativePath}":`, cause);
  }
}

/**
 * SEC-C/final-verification: the file write and the authorized DB persistence are two
 * fundamentally different kinds of step — the write is slow I/O that must not hold a DB
 * transaction lock; the DB create is the thing that actually grants the record existence and
 * must be authorized atomically. This function orders them so the only thing that happens
 * before fresh authorization is inert: `storeQuoteUpload` validates the file (name, extension,
 * size, declared MIME, and the file's own magic bytes) and writes it under a cryptographically
 * random, unguessable filename (see uploads.ts) that no route exposes a directory listing for
 * and that no `LeadDocument` row references yet — the bytes on disk confer no access and are
 * not yet "the document" in any authorization-relevant sense. `authorize` then runs, and the
 * `LeadDocument` row create + its activity record happen, ALL inside the one transaction
 * `authorize` itself is called with — so authorization and the metadata that grants the
 * document's existence commit atomically together. If `authorize` throws (rejected) or the
 * transaction fails for any other reason, the already-written file is deleted in the `catch`
 * below: a rejected/failed upload leaves no orphaned artifact on disk. A crash between the
 * transaction committing and this function returning (not the `catch` path) could still leave
 * the bytes on disk with no further action needed — that case already succeeds correctly, the
 * file simply is what the committed row says it is.
 */
export async function storeQuoteDocument(
  options: {
    lead: Lead;
    actor: PublicUser;
    originalName: string;
    mimeType: string;
    buffer: Buffer;
    quotationRevision?: number | null;
  },
  authorize: (tx: Prisma.TransactionClient) => Promise<void>,
) {
  const stored = await storeQuoteUpload({
    leadId: options.lead.id,
    originalName: options.originalName,
    mimeType: options.mimeType,
    buffer: options.buffer,
  });

  try {
    return await prisma.$transaction(async (tx) => {
      await authorize(tx);

      const document = await tx.leadDocument.create({
        data: {
          leadId: options.lead.id,
          uploadedBy: options.actor.id,
          originalName: stored.originalName,
          storedName: stored.storedName,
          path: stored.path,
          mimeType: stored.mimeType,
          size: stored.size,
          documentType: "quote",
          quotationRevision: options.quotationRevision ?? null,
        },
      });

      await recordActivity(
        {
          leadId: options.lead.id,
          type: "note",
          summary: `${QUOTE_UPLOAD_SUMMARY_PREFIX} ${stored.originalName}`,
          actorId: options.actor.id,
        },
        tx,
      );

      return document;
    });
  } catch (cause) {
    // Authorization rejected, or the transaction failed for any other reason: the file written
    // above has no DB row and must not be left behind as an orphaned, unauthorized artifact.
    await unlinkStoredFile(stored.path);
    throw cause;
  }
}

/**
 * Lead document panel (owner decision 2026-12-22): any file type and size. The upload already sits
 * on disk under a random name (middleware/leadFileUpload.ts); after fresh authorization inside the
 * transaction it is moved to its lead folder and the row is created. The temp and final files are
 * both removed if anything fails. Delivery is always as an attachment (see sendLeadDocument).
 */
export async function storeLeadFile(
  options: { lead: Lead; actor: PublicUser; originalName: string; mimeType: string; tempPath: string; size: number; details?: string },
  authorize: (tx: Prisma.TransactionClient) => Promise<void>,
) {
  const originalName = options.originalName.replaceAll("\0", "").split(/[\\/]/).pop()?.trim() ?? "";
  if (!originalName || originalName === "." || originalName === "..") {
    await unlink(options.tempPath).catch(() => undefined);
    throw new UploadError("The file needs a name.");
  }
  if (options.size <= 0) {
    await unlink(options.tempPath).catch(() => undefined);
    throw new UploadError("The file is empty.");
  }
  const storedName = randomUUID();
  const relativePath = join("lead-documents", String(options.lead.id), storedName).replaceAll("\\", "/");
  const absolute = join(UPLOAD_ROOT, relativePath);
  let moved = false;
  try {
    return await prisma.$transaction(async (tx) => {
      await authorize(tx);
      await mkdir(dirname(absolute), { recursive: true });
      await rename(options.tempPath, absolute);
      moved = true;
      const document = await tx.leadDocument.create({
        data: {
          leadId: options.lead.id,
          uploadedBy: options.actor.id,
          originalName,
          storedName,
          path: relativePath,
          mimeType: (options.mimeType || "application/octet-stream").split(";")[0].trim().toLowerCase(),
          size: options.size,
          documentType: "quote",
          quotationRevision: null,
          description: options.details ?? "",
        },
      });
      await recordActivity(
        { leadId: options.lead.id, type: "note", summary: `${DOCUMENT_UPLOAD_SUMMARY_PREFIX} ${originalName}${options.details ? ` — ${options.details}` : ""}`, actorId: options.actor.id },
        tx,
      );
      return document;
    });
  } catch (cause) {
    await unlink(options.tempPath).catch(() => undefined);
    if (moved) await unlinkStoredFile(relativePath);
    throw cause;
  }
}

/**
 * Authorization re-check, document lookup, DB row delete, and the activity record all run
 * inside one transaction (via `authorize`, supplied by the caller so this stays independent of
 * any one route's authorization helper); the filesystem unlink runs only after that transaction
 * commits — mirroring the lead-deletion ordering fix (DB delete first, filesystem cleanup
 * after), so a rejected/unauthorized delete can never remove the file from disk.
 */
export async function deleteLeadDocument(
  options: {
    leadId: number;
    documentId: number;
    actor: PublicUser;
  },
  authorize: (tx: Prisma.TransactionClient) => Promise<void>,
) {
  const document = await prisma.$transaction(async (tx) => {
    await authorize(tx);
    const existing = await tx.leadDocument.findFirst({
      where: { id: options.documentId, leadId: options.leadId },
    });
    if (!existing) {
      return null;
    }
    // SPEC-0005-ADD-002: an issued quotation PDF is part of the quotation's history (REQ-CRM-12.1).
    if (existing.documentType === "quotation") {
      throw new MutationAuthorizationError("An issued quotation file cannot be deleted.", 409);
    }
    await tx.leadDocument.delete({ where: { id: existing.id } });
    await recordActivity(
      {
        leadId: options.leadId,
        type: "note",
        // Files from the lead documents panel live under lead-documents/; quotation files do not.
        summary: `${existing.path.startsWith("lead-documents/") ? DOCUMENT_DELETE_SUMMARY_PREFIX : QUOTE_DELETE_SUMMARY_PREFIX} ${existing.originalName}`,
        actorId: options.actor.id,
      },
      tx,
    );
    return existing;
  });
  if (!document) {
    return null;
  }
  await unlinkStoredFile(document.path);
  return document;
}

/**
 * final-verification-correction item 3: takes already-captured paths rather than querying
 * `LeadDocument` by `leadId` itself. The prior `deleteLeadFiles(leadId)` did exactly that query,
 * but ONLY after the caller's transaction had already deleted the `Lead` row — and
 * `LeadDocument.leadId` has `onDelete: Cascade` on its relation to `Lead` (see
 * prisma/schema.prisma), so by the time that query ran, the rows it was looking for were already
 * gone, and it always found zero documents — a real bug (not a theoretical one): every lead
 * deletion with attached files orphaned them on disk, silently, with cleanup appearing to
 * succeed. Callers must now capture `LeadDocument.path` for the lead's own documents INSIDE the
 * same transaction that deletes the lead, BEFORE that delete runs (while the rows still exist),
 * and pass those paths here, AFTER the transaction has committed.
 */
export async function unlinkStoredFiles(paths: readonly string[]) {
  await Promise.all(paths.map((path) => unlinkStoredFile(path)));
}

export { UploadError };

import { unlink } from "node:fs/promises";
import type { Lead } from "@prisma/client";
import { QUOTE_DELETE_SUMMARY_PREFIX, QUOTE_UPLOAD_SUMMARY_PREFIX, type PublicUser } from "@testron/shared";
import { prisma } from "./prisma.js";
import { recordActivity } from "./leadStatus.js";
import { absoluteUploadPath, storeQuoteUpload, UploadError } from "./uploads.js";

export async function storeQuoteDocument(options: {
  lead: Lead;
  actor: PublicUser;
  originalName: string;
  mimeType: string;
  buffer: Buffer;
  quotationRevision?: number | null;
}) {
  const stored = await storeQuoteUpload({
    leadId: options.lead.id,
    originalName: options.originalName,
    mimeType: options.mimeType,
    buffer: options.buffer,
  });

  const document = await prisma.leadDocument.create({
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

  await recordActivity({
    leadId: options.lead.id,
    type: "note",
    summary: `${QUOTE_UPLOAD_SUMMARY_PREFIX} ${stored.originalName}`,
    actorId: options.actor.id,
  });

  return document;
}

async function unlinkStoredFile(relativePath: string) {
  try {
    await unlink(absoluteUploadPath(relativePath));
  } catch {
    // Missing file should not block deleting the lead or document.
  }
}

export async function deleteLeadDocument(options: {
  leadId: number;
  documentId: number;
  actor: PublicUser;
}) {
  const document = await prisma.leadDocument.findFirst({
    where: { id: options.documentId, leadId: options.leadId },
  });
  if (!document) {
    return null;
  }
  await prisma.leadDocument.delete({ where: { id: document.id } });
  await unlinkStoredFile(document.path);
  await recordActivity({
    leadId: options.leadId,
    type: "note",
    summary: `${QUOTE_DELETE_SUMMARY_PREFIX} ${document.originalName}`,
    actorId: options.actor.id,
  });
  return document;
}

export async function deleteLeadFiles(leadId: number) {
  const documents = await prisma.leadDocument.findMany({ where: { leadId } });
  await Promise.all(documents.map((document) => unlinkStoredFile(document.path)));
}

export { UploadError };

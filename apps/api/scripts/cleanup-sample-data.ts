// First, so UPLOAD_ROOT and DATABASE_URL come from apps/api/.env exactly as for the server.
import "dotenv/config";
import { existsSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { assertConnectedToLegacyActiveDevDatabase } from "../src/lib/devScriptDatabaseGuard.js";
import { unlinkStoredFiles } from "../src/lib/documents.js";
import { absoluteUploadPath } from "../src/lib/uploads.js";
import { invalidateUserSessions } from "../src/lib/invalidateUserSessions.js";
import { leadSequenceKey } from "../src/lib/leadNumber.js";

/**
 * One-off clean-up of the CRM sample data before real data is entered (owner decisions
 * 2026-12-23, recorded in SESSION_HANDOVER.md and SPEC-0008 CHG-000033). Dev database only.
 *
 * Removes every enquiry, requirement-form request, lead (with its activities, documents, opens,
 * edit history and draft quotations) and company (with contacts, addresses and company history).
 * Restarts the lead-number counter. Deactivates the two sample admin accounts and signs them out.
 *
 * Keeps: entities, settings, countries, numbering formats, company number counters and the
 * append-only numbering log, Masters lists and their audit, requirement-form setup, products,
 * permission history, and every user row.
 *
 * Dry run by default (prints what it would do). Pass --apply to change the database.
 */
const APPLY = process.argv.includes("--apply");
const OWNER_EMAIL = "thejas@thejas.com";
const DEACTIVATE_EMAILS = ["admin@local.test", "admin@admin.com"];

const prisma = new PrismaClient();

async function counts() {
  const [enquiries, requests, leads, activities, documents, quotations, companies, contacts, addresses, companyAudit, products] = await Promise.all([
    prisma.enquiry.count(),
    prisma.leadRequirementRequest.count(),
    prisma.lead.count(),
    prisma.activity.count(),
    prisma.leadDocument.count(),
    prisma.quotation.count(),
    prisma.company.count(),
    prisma.companyContact.count(),
    prisma.companyAddress.count(),
    prisma.companyAuditLog.count(),
    prisma.product.count(),
  ]);
  return { enquiries, requests, leads, activities, documents, quotations, companies, contacts, addresses, companyAudit, products };
}

async function main() {
  await assertConnectedToLegacyActiveDevDatabase(prisma);

  const owner = await prisma.user.findUnique({ where: { email: OWNER_EMAIL } });
  if (!owner || !owner.active || owner.deletedAt || owner.role !== "super_admin") {
    throw new Error(`Refusing to run: ${OWNER_EMAIL} must be an active Super Admin so the app keeps an administrator.`);
  }
  const toDeactivate = await prisma.user.findMany({ where: { email: { in: DEACTIVATE_EMAILS } } });
  const files = (await prisma.leadDocument.findMany({ select: { path: true } })).map((d) => d.path);
  const missing = files.filter((f) => !existsSync(absoluteUploadPath(f)));
  if (missing.length) throw new Error(`Refusing to run: ${missing.length} stored document file(s) not found under the upload folder; check UPLOAD_ROOT.`);
  const sequence = await prisma.numberSequence.findMany({ where: { key: { startsWith: "LD-" } } });

  console.log(APPLY ? "APPLYING clean-up" : "DRY RUN (nothing changes; pass --apply to run)");
  console.log("Before:", JSON.stringify(await counts()));
  console.log("Lead counters to restart:", JSON.stringify(sequence.map((s) => `${s.key}=${s.value}`)));
  console.log("Users to deactivate:", JSON.stringify(toDeactivate.map((u) => `${u.email} (${u.active ? "active" : "already inactive"})`)));
  console.log("Stored document files to delete:", files.length);
  if (!APPLY) return;

  await prisma.$transaction(async (tx) => {
    // Order matters: these three refer to leads or companies with ON DELETE RESTRICT.
    await tx.enquiry.deleteMany({});
    await tx.leadRequirementRequest.deleteMany({});
    // Cascades: activities, documents, opens, edit history, quotations (line items, versions).
    await tx.lead.deleteMany({});
    // Cascades: contacts, addresses, facilities, tax and compliance rows, company history.
    await tx.company.updateMany({ data: { parentCompanyId: null } });
    await tx.company.deleteMany({});
    for (const s of sequence) await tx.numberSequence.update({ where: { key: s.key }, data: { value: 0 } });
    await tx.user.updateMany({ where: { email: { in: DEACTIVATE_EMAILS } }, data: { active: false } });
  });

  let signedOut = 0;
  for (const u of toDeactivate) signedOut += await invalidateUserSessions(u.id);
  await unlinkStoredFiles(files);

  console.log("After:", JSON.stringify(await counts()));
  console.log("Sessions signed out:", signedOut, "· Files deleted:", files.length);
  console.log("Next lead number key:", leadSequenceKey(new Date().getFullYear()), "restarts at 1.");
}

main().catch((err) => { console.error(err); process.exit(1); }).finally(() => prisma.$disconnect());

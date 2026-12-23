import { PrismaClient } from "@prisma/client";
import { MASTER_LIST_CATEGORIES, MASTER_LIST_STARTER_VALUES } from "@testron/shared";
import { assertConnectedToLegacyActiveDevDatabase } from "../src/lib/devScriptDatabaseGuard.js";

/**
 * SPEC-0019-ADD-002: registrationType values also store their country in metadata.
 * SPEC-0019-ADD-001 R8: seeds the owner-approved starting values (2026-12-23) for the four master
 * lists. Dev database only (guard by PRAGMA identity). Creates missing rows only: it never renames,
 * reorders or reactivates a value someone has already changed. Each created row gets an audit row
 * credited to the first active Super Admin.
 */
const prisma = new PrismaClient();

async function main() {
  await assertConnectedToLegacyActiveDevDatabase(prisma);
  const actor = await prisma.user.findFirstOrThrow({ where: { role: "super_admin", active: true, deletedAt: null }, orderBy: { id: "asc" } });
  for (const category of MASTER_LIST_CATEGORIES) {
    let created = 0;
    for (const [index, value] of MASTER_LIST_STARTER_VALUES[category].entries()) {
      const exists = await prisma.masterList.findFirst({ where: { category, code: value.code, entityId: null } });
      if (exists) continue;
      await prisma.$transaction(async (tx) => {
        const row = await tx.masterList.create({ data: { category, code: value.code, label: value.label, sortOrder: (index + 1) * 10, entityId: null, ...(value.country ? { metadata: { country: value.country } } : {}) } });
        await tx.masterListAuditLog.create({
          data: { masterListId: row.id, actorId: actor.id, action: "create", after: { code: row.code, label: row.label, sortOrder: row.sortOrder, active: row.active, ...(value.country !== undefined || category === "registrationType" ? { country: value.country ?? "" } : {}) } },
        });
      });
      created += 1;
    }
    console.log(`${category}: ${created} created, ${MASTER_LIST_STARTER_VALUES[category].length - created} already present.`);
  }
}
main().catch((err) => { console.error(err); process.exit(1); }).finally(() => prisma.$disconnect());

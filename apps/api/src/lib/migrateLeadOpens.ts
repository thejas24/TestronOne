import { existsSync, writeFileSync } from "node:fs";
import { prisma } from "./prisma.js";
import { sqliteSidecarPath } from "./sqliteSidecar.js";

/** One-time: treat leads that existed before unread tracking as already opened. */
async function migrateOpenedAt() {
  const flagPath = sqliteSidecarPath(".opened-at-backfill");
  if (existsSync(flagPath)) {
    return;
  }
  await prisma.$executeRawUnsafe("UPDATE Lead SET openedAt = createdAt WHERE openedAt IS NULL");
  writeFileSync(flagPath, "done\n");
}

/** Copy shared openedAt onto per-user rows so old cards stay without New. */
async function backfillLeadOpens() {
  const flagPath = sqliteSidecarPath(".lead-open-backfill");
  if (existsSync(flagPath)) {
    return;
  }

  const staff = await prisma.user.findMany({
    where: { active: true, role: { in: ["admin", "sales"] } },
    select: { id: true },
  });
  const leads = await prisma.lead.findMany({
    where: { openedAt: { not: null } },
    select: { id: true, openedAt: true },
  });

  if (staff.length > 0 && leads.length > 0) {
    await prisma.leadOpen.createMany({
      data: leads.flatMap((lead) =>
        staff.map((user) => ({
          leadId: lead.id,
          userId: user.id,
          openedAt: lead.openedAt ?? new Date(),
        })),
      ),
    });
  }

  writeFileSync(flagPath, "done\n");
}

export async function migrateLeadOpens() {
  await migrateOpenedAt();
  await backfillLeadOpens();
}

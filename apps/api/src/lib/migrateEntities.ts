import { prisma } from "./prisma.js";
import {
  ENTITY_INDIA,
  ENTITY_UAE,
  ensureEntities,
  getEntityIdByCode,
} from "./entity.js";

export async function migrateEntities() {
  await ensureEntities();

  const uaeId = getEntityIdByCode(ENTITY_UAE);
  const indiaId = getEntityIdByCode(ENTITY_INDIA);
  if (!uaeId || !indiaId) {
    throw new Error("Entity seed failed");
  }

  const leadBackfill = Number(
    await prisma.$executeRaw`UPDATE Lead SET entityId = ${uaeId} WHERE entityId IS NULL`,
  );

  const staffUsers = await prisma.user.findMany({
    where: { active: true, role: { in: ["admin", "sales"] } },
    select: { id: true, entityAccess: { select: { entityId: true } } },
  });

  let accessGranted = 0;
  for (const user of staffUsers) {
    if (user.entityAccess.length > 0) {
      continue;
    }
    await prisma.userEntityAccess.create({
      data: { userId: user.id, entityId: uaeId },
    });
    accessGranted += 1;
  }

  if (leadBackfill > 0 || accessGranted > 0) {
    console.log(
      `Entity migration: ${leadBackfill} lead(s) assigned to UAE; ${accessGranted} staff user(s) granted UAE access`,
    );
  }
}

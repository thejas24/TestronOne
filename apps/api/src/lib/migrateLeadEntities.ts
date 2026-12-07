import { existsSync, writeFileSync } from "node:fs";
import { prisma } from "./prisma.js";
import { resolveEntityIdFromCountry } from "./entityRouting.js";
import { sqliteSidecarPath } from "./sqliteSidecar.js";

const FLAG = ".lead-entity-country-backfill";

/**
 * One-shot: align legacy leads whose entityId did not match country routing.
 * After the sidecar exists, Super Admin entity assignments are left alone.
 */
export async function migrateLeadEntityFromCountry() {
  const flagPath = sqliteSidecarPath(FLAG);
  if (existsSync(flagPath)) {
    return;
  }

  const leads = await prisma.lead.findMany({
    select: { id: true, country: true, entityId: true },
  });

  let fixed = 0;
  for (const lead of leads) {
    const expectedEntityId = await resolveEntityIdFromCountry(lead.country);
    if (lead.entityId !== expectedEntityId) {
      await prisma.lead.update({
        where: { id: lead.id },
        data: { entityId: expectedEntityId },
      });
      fixed += 1;
    }
  }

  writeFileSync(flagPath, "done\n");

  if (fixed > 0) {
    console.log(`Aligned ${fixed} lead(s) entityId with country`);
  }
}

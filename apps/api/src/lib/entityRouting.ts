import { getFallbackEntityId } from "./entity.js";
import { prisma } from "./prisma.js";

export async function resolveEntityIdFromCountry(country: string): Promise<number> {
  const key = country.trim().toLowerCase();
  if (key) {
    const match = await prisma.entityCountry.findFirst({
      where: { country: key, entity: { active: true } },
      select: { entityId: true },
    });
    if (match) {
      return match.entityId;
    }
  }
  return getFallbackEntityId();
}

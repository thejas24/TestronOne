import { countryRoutingKey } from "@testron/shared";
import { getFallbackEntityId } from "./entity.js";
import { prisma } from "./prisma.js";

export async function resolveEntityIdFromCountry(country: string): Promise<number> {
  // SPEC-0019-ADD-001: a list display name ("South Korea") routes by its ISO key ("korea, republic of").
  const key = countryRoutingKey(country);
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

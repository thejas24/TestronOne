import { getEntityById } from "./entity.js";

export const COUNTRY_ENTITY_MISMATCH_INDIA =
  "India leads belong to the India entity. Switch office or use a country for this office.";

export const COUNTRY_ENTITY_MISMATCH_INDIA_OFFICE =
  "This office is India only. Switch office or use India as the country.";

export function countryEntityMismatchMessage(resolvedEntityId: number, activeEntityId: number): string {
  const resolved = getEntityById(resolvedEntityId);
  const active = getEntityById(activeEntityId);
  if (resolved?.code === "india") {
    return COUNTRY_ENTITY_MISMATCH_INDIA;
  }
  if (active?.code === "india") {
    return COUNTRY_ENTITY_MISMATCH_INDIA_OFFICE;
  }
  const name = resolved?.name?.trim() || "another office";
  return `This country belongs to ${name}. Switch office or use a country for this office.`;
}

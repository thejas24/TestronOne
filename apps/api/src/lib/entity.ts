import type { Entity } from "@prisma/client";
import { prisma } from "./prisma.js";
import {
  DEFAULT_BANK_DETAILS_TEXT,
  DEFAULT_ISSUER_PROFILE,
  DEFAULT_STANDARD_TERMS_TEXT,
  INDIA_ISSUER_PROFILE,
} from "./quotationPdfDefaults.js";
import { indiaSeedCountries, uaeSeedCountries } from "./worldCountries.js";

export const ENTITY_UAE = "uae";
export const ENTITY_INDIA = "india";

const ENTITY_SEED = [
  { code: ENTITY_UAE, name: "Testron Engineering FZC LLC (UAE)" },
  { code: ENTITY_INDIA, name: "Testron Engineering (India)" },
] as const;

export type CachedEntity = {
  id: number;
  code: string;
  name: string;
  active: boolean;
  legalName: string;
  address: string;
  tradeLicense: string;
  trn: string;
  trnLabel: string;
  website: string;
  email: string;
  phone: string;
  standardTermsText: string;
  bankDetailsText: string;
  isFallback: boolean;
};

let entitiesByCode: Map<string, CachedEntity> | null = null;
let entitiesById: Map<number, CachedEntity> | null = null;

function issuerColumns(profile: typeof DEFAULT_ISSUER_PROFILE) {
  return {
    legalName: profile.issuerLegalName,
    address: profile.issuerAddress,
    tradeLicense: profile.tradeLicense,
    trn: profile.trn,
    website: profile.website,
    email: profile.billingEmail,
    phone: profile.phone,
    standardTermsText: DEFAULT_STANDARD_TERMS_TEXT,
    bankDetailsText: DEFAULT_BANK_DETAILS_TEXT,
  };
}

function seedIssuerForCode(code: string) {
  if (code === ENTITY_UAE) {
    return issuerColumns(DEFAULT_ISSUER_PROFILE);
  }
  if (code === ENTITY_INDIA) {
    return issuerColumns(INDIA_ISSUER_PROFILE);
  }
  return null;
}

function toCached(row: Entity): CachedEntity {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    active: row.active,
    legalName: row.legalName,
    address: row.address,
    tradeLicense: row.tradeLicense,
    trn: row.trn,
    trnLabel: row.trnLabel,
    website: row.website,
    email: row.email,
    phone: row.phone,
    standardTermsText: row.standardTermsText,
    bankDetailsText: row.bankDetailsText,
    isFallback: row.isFallback,
  };
}

function empty(value: string | null | undefined): boolean {
  return !String(value ?? "").trim();
}

export async function refreshEntityCache() {
  const rows = await prisma.entity.findMany();
  entitiesByCode = new Map(rows.map((row) => [row.code, toCached(row)]));
  entitiesById = new Map(rows.map((row) => [row.id, toCached(row)]));
}

export async function ensureEntities() {
  for (const row of ENTITY_SEED) {
    const issuer = seedIssuerForCode(row.code) ?? issuerColumns(DEFAULT_ISSUER_PROFILE);
    await prisma.entity.upsert({
      where: { code: row.code },
      create: {
        code: row.code,
        name: row.name,
        active: true,
        isFallback: row.code === ENTITY_UAE,
        ...issuer,
      },
      update: {},
    });
  }

  const entities = await prisma.entity.findMany({ include: { countries: true } });

  for (const entity of entities) {
    const seed = seedIssuerForCode(entity.code);
    if (!seed) {
      continue;
    }
    const data: Record<string, string> = {};
    for (const [key, value] of Object.entries(seed)) {
      if (empty((entity as Record<string, unknown>)[key] as string) && value) {
        data[key] = value;
      }
    }
    if (Object.keys(data).length > 0) {
      await prisma.entity.update({ where: { id: entity.id }, data });
    }
  }

  if (!entities.some((row) => row.isFallback)) {
    const uae = entities.find((row) => row.code === ENTITY_UAE);
    if (uae) {
      await prisma.entity.update({ where: { id: uae.id }, data: { isFallback: true } });
    }
  }

  const mapped = new Set(
    entities.flatMap((row) => (row.countries ?? []).map((item) => item.country)),
  );
  const uae = entities.find((row) => row.code === ENTITY_UAE);
  const india = entities.find((row) => row.code === ENTITY_INDIA);

  async function attachMissing(entityId: number, countries: string[]) {
    const missing = countries.filter((country) => !mapped.has(country));
    if (missing.length === 0) {
      return;
    }
    await prisma.entityCountry.createMany({
      data: missing.map((country) => ({ entityId, country })),
    });
    for (const country of missing) {
      mapped.add(country);
    }
  }

  if (india) {
    await attachMissing(india.id, indiaSeedCountries());
  }
  if (uae) {
    await attachMissing(uae.id, uaeSeedCountries());
  }

  await refreshEntityCache();
}

export function getEntityIdByCode(code: string): number | undefined {
  return entitiesByCode?.get(code)?.id;
}

export function getEntityCodeById(entityId: number): string | undefined {
  return entitiesById?.get(entityId)?.code;
}

export function getEntityByCode(code: string): CachedEntity | undefined {
  return entitiesByCode?.get(code);
}

export function getEntityById(entityId: number): CachedEntity | undefined {
  return entitiesById?.get(entityId);
}

export function getFallbackEntity(): CachedEntity | undefined {
  if (!entitiesById) {
    return undefined;
  }
  for (const entity of entitiesById.values()) {
    if (entity.isFallback) {
      return entity;
    }
  }
  return undefined;
}

export async function getFallbackEntityId(): Promise<number> {
  if (!entitiesById) {
    // DB-C03 closure §2: request-time code must never silently create entity records. An
    // unprimed cache here means ordinary startup's refreshEntityCache() call did not run (or
    // ran against a database with no entities configured yet, which startup itself already
    // rejects) — fail closed instead of lazily calling the write-capable ensureEntities().
    throw new Error(
      "Entity cache is not initialized. Entity configuration must already exist and be loaded " +
        "by refreshEntityCache() before requests are served; automatic entity creation at " +
        "request time is not permitted.",
    );
  }
  const id = getFallbackEntity()?.id;
  if (!id) {
    throw new Error("Fallback entity is not configured");
  }
  return id;
}

export function resetEntityCacheForTests() {
  entitiesByCode = null;
  entitiesById = null;
}

export function primeEntityCacheForTests(rows: CachedEntity[]) {
  entitiesByCode = new Map(rows.map((row) => [row.code, row]));
  entitiesById = new Map(rows.map((row) => [row.id, row]));
}

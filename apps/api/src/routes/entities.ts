import { Router } from "express";
import { ENTITY_CODE_PATTERN, isEntityCode } from "@testron/shared";
import { z } from "zod";
import { fieldError } from "../lib/http.js";
import { refreshEntityCache } from "../lib/entity.js";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireFreshPassword } from "../middleware/requireFreshPassword.js";
import { requireRole } from "../middleware/requireRole.js";
import { assertActorStillAuthorized, StaleActorAuthorizationError } from "../lib/staleActorAuthorization.js";

export const entitiesRouter = Router();

entitiesRouter.use(requireAuth, requireFreshPassword);

const countryListSchema = z
  .array(z.string().trim().min(1).max(80))
  .max(400)
  .optional();

const createSchema = z
  .object({
    code: z.string().trim().regex(new RegExp(ENTITY_CODE_PATTERN)),
    name: z.string().trim().min(1).max(200),
    legalName: z.string().trim().max(200).optional(),
    address: z.string().trim().max(2000).optional(),
    tradeLicense: z.string().trim().max(64).optional(),
    trn: z.string().trim().max(64).optional(),
    trnLabel: z.string().trim().max(32).optional(),
    website: z.string().trim().max(255).optional(),
    email: z.string().trim().max(255).optional(),
    phone: z.string().trim().max(128).optional(),
    standardTermsText: z.string().trim().max(50000).optional(),
    bankDetailsText: z.string().trim().max(50000).optional(),
    isFallback: z.boolean().optional(),
    active: z.boolean().optional(),
    countries: countryListSchema,
  })
  .strict();

const updateSchema = createSchema.partial().omit({ code: true }).extend({
  code: z.string().trim().regex(new RegExp(ENTITY_CODE_PATTERN)).optional(),
}).strict();

function normaliseCountries(countries: string[] | undefined): string[] {
  if (!countries) {
    return [];
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of countries) {
    const country = raw.trim().toLowerCase();
    if (!country || seen.has(country)) {
      continue;
    }
    seen.add(country);
    out.push(country);
  }
  return out;
}

function toAdminEntity(row: {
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
  countries: Array<{ country: string }>;
}) {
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
    countries: row.countries.map((item) => item.country),
  };
}

entitiesRouter.get("/", async (_req, res) => {
  const rows = await prisma.entity.findMany({
    where: { active: true },
    orderBy: { id: "asc" },
    select: { id: true, code: true, name: true },
  });
  res.json({
    entities: rows.filter((row) => isEntityCode(row.code)),
  });
});

entitiesRouter.get("/admin", requireRole("super_admin"), async (_req, res) => {
  const rows = await prisma.entity.findMany({
    orderBy: { id: "asc" },
    include: { countries: { orderBy: { country: "asc" } } },
  });
  res.json({ entities: rows.map(toAdminEntity) });
});

async function assertCountriesAvailable(countries: string[], exceptEntityId?: number) {
  if (countries.length === 0) {
    return;
  }
  const clash = await prisma.entityCountry.findFirst({
    where: {
      country: { in: countries },
      ...(exceptEntityId ? { entityId: { not: exceptEntityId } } : {}),
    },
  });
  if (clash) {
    return clash.country;
  }
  return null;
}

entitiesRouter.post("/", requireRole("super_admin"), async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    fieldError(res, String(issue?.path[0] ?? "code"), issue?.message ?? "Invalid input");
    return;
  }

  const countries = normaliseCountries(parsed.data.countries);
  const clash = await assertCountriesAvailable(countries);
  if (clash) {
    fieldError(res, "countries", `Country "${clash}" is already mapped to another entity.`);
    return;
  }

  const existing = await prisma.entity.findUnique({ where: { code: parsed.data.code } });
  if (existing) {
    fieldError(res, "code", "That entity code is already in use.");
    return;
  }

  const actor = res.locals.user as { id: number };
  try {
    const created = await prisma.$transaction(async (tx) => {
      // SEC-D: entity creation had no fresh re-check inside its transaction (unlike PATCH
      // /:id's existing Sprint 0.2E.3 fix) — a super_admin demoted between this request's
      // initial requireRole check and this write would otherwise still have the entity created.
      await assertActorStillAuthorized(tx, actor.id, ["super_admin"]);
      if (parsed.data.isFallback) {
        await tx.entity.updateMany({ data: { isFallback: false } });
      }
      const fallbackCount = await tx.entity.count({ where: { isFallback: true } });
      const isFallback = parsed.data.isFallback === true || fallbackCount === 0;
      if (isFallback) {
        await tx.entity.updateMany({ data: { isFallback: false } });
      }
      return tx.entity.create({
        data: {
          code: parsed.data.code,
          name: parsed.data.name,
          active: parsed.data.active ?? true,
          legalName: parsed.data.legalName ?? "",
          address: parsed.data.address ?? "",
          tradeLicense: parsed.data.tradeLicense ?? "",
          trn: parsed.data.trn ?? "",
          trnLabel: parsed.data.trnLabel ?? "TRN",
          website: parsed.data.website ?? "",
          email: parsed.data.email ?? "",
          phone: parsed.data.phone ?? "",
          standardTermsText: parsed.data.standardTermsText ?? "",
          bankDetailsText: parsed.data.bankDetailsText ?? "",
          isFallback,
          countries: { create: countries.map((country) => ({ country })) },
        },
        include: { countries: true },
      });
    });

    await refreshEntityCache();
    res.status(201).json({ entity: toAdminEntity(created) });
  } catch (cause) {
    if (cause instanceof StaleActorAuthorizationError) {
      res.status(403).json({ error: "Your access changed while this action was in progress. Refresh and try again." });
      return;
    }
    throw cause;
  }
});

entitiesRouter.patch("/:id", requireRole("super_admin"), async (req, res) => {
  const actor = res.locals.user as { id: number };
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid entity id" });
    return;
  }

  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    fieldError(res, String(issue?.path[0] ?? "name"), issue?.message ?? "Invalid input");
    return;
  }

  const existing = await prisma.entity.findUnique({
    where: { id },
    include: { _count: { select: { leads: true } } },
  });
  if (!existing) {
    res.status(404).json({ error: "Entity not found" });
    return;
  }

  if (parsed.data.active === false && existing._count.leads > 0) {
    fieldError(res, "active", "Deactivate is blocked while this entity still has leads.");
    return;
  }

  if (parsed.data.code && parsed.data.code !== existing.code) {
    const taken = await prisma.entity.findUnique({ where: { code: parsed.data.code } });
    if (taken) {
      fieldError(res, "code", "That entity code is already in use.");
      return;
    }
  }

  const countries =
    parsed.data.countries !== undefined ? normaliseCountries(parsed.data.countries) : undefined;
  if (countries) {
    const clash = await assertCountriesAvailable(countries, id);
    if (clash) {
      fieldError(res, "countries", `Country "${clash}" is already mapped to another entity.`);
      return;
    }
  }

  try {
    const updated = await prisma.$transaction(async (tx) => {
      // Sprint 0.2E.3: re-validate the acting user's own authorization inside the same
      // transaction, immediately before the write below.
      await assertActorStillAuthorized(tx, actor.id, ["super_admin"]);

      const nextFallback = parsed.data.isFallback;
      if (nextFallback === false && existing.isFallback) {
        throw Object.assign(new Error("FALLBACK"), { field: "isFallback" });
      }
      if (parsed.data.active === false && (nextFallback === true || existing.isFallback)) {
        throw Object.assign(new Error("FALLBACK_ACTIVE"), { field: "active" });
      }
      if (nextFallback === true) {
        await tx.entity.updateMany({ data: { isFallback: false } });
      }

      if (countries) {
        await tx.entityCountry.deleteMany({ where: { entityId: id } });
        if (countries.length) {
          await tx.entityCountry.createMany({
            data: countries.map((country) => ({ entityId: id, country })),
          });
        }
      }

      return tx.entity.update({
        where: { id },
        data: {
          ...(parsed.data.code !== undefined ? { code: parsed.data.code } : {}),
          ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
          ...(parsed.data.active !== undefined ? { active: parsed.data.active } : {}),
          ...(parsed.data.legalName !== undefined ? { legalName: parsed.data.legalName } : {}),
          ...(parsed.data.address !== undefined ? { address: parsed.data.address } : {}),
          ...(parsed.data.tradeLicense !== undefined ? { tradeLicense: parsed.data.tradeLicense } : {}),
          ...(parsed.data.trn !== undefined ? { trn: parsed.data.trn } : {}),
          ...(parsed.data.trnLabel !== undefined ? { trnLabel: parsed.data.trnLabel } : {}),
          ...(parsed.data.website !== undefined ? { website: parsed.data.website } : {}),
          ...(parsed.data.email !== undefined ? { email: parsed.data.email } : {}),
          ...(parsed.data.phone !== undefined ? { phone: parsed.data.phone } : {}),
          ...(parsed.data.standardTermsText !== undefined
            ? { standardTermsText: parsed.data.standardTermsText }
            : {}),
          ...(parsed.data.bankDetailsText !== undefined
            ? { bankDetailsText: parsed.data.bankDetailsText }
            : {}),
          ...(nextFallback === true ? { isFallback: true } : {}),
        },
        include: { countries: true },
      });
    });

    await refreshEntityCache();
    res.json({ entity: toAdminEntity(updated) });
  } catch (cause) {
    if (cause instanceof StaleActorAuthorizationError) {
      res.status(403).json({ error: "Your access changed while this action was in progress. Refresh and try again." });
      return;
    }
    if (cause && typeof cause === "object" && "field" in cause) {
      const field = String((cause as { field: string }).field);
      if (field === "isFallback") {
        fieldError(res, "isFallback", "Name another fallback entity before clearing this one.");
        return;
      }
      if (field === "active") {
        fieldError(res, "active", "The fallback entity cannot be deactivated.");
        return;
      }
    }
    throw cause;
  }
});

import { Router, type Response } from "express";
import {
  COUNTRIES,
  findCountry,
  type CountryMismatch,
  type CountryRow,
  type EntitySettings,
  type NumberingRow,
  type PublicUser,
} from "@testron/shared";
import { z } from "zod";
import {
  EntityConfigurationConflictError,
  EntityConfigurationValidationError,
  saveEntityConfiguration,
} from "../lib/entityConfiguration.js";
import { fieldError } from "../lib/http.js";
import { authorizeGlobalMutation, MutationAuthorizationError } from "../lib/mutationAuthorization.js";
import { NumberingConfigurationError, setNumberingConfiguration } from "../lib/numberingEngine.js";
import { prisma } from "../lib/prisma.js";
import { zonedYmd } from "../lib/zonedDate.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireFreshPassword } from "../middleware/requireFreshPassword.js";
import { requireRole } from "../middleware/requireRole.js";

/**
 * SPEC-0019-ADD-001: the Masters page. Entities (profile, settings, numbering) are read by the
 * admin tier for the entities they are granted and edited by Super Admin only; the profile itself
 * is edited through the existing PATCH /api/entities/:id. Countries are a fixed list.
 * Kept in its own file so the generated API ids of existing routes do not shift.
 */
export const mastersRouter = Router();
const adminTier = requireRole("admin", "super_admin");
const superAdmin = requireRole("super_admin");

mastersRouter.use(requireAuth, requireFreshPassword);

const userOf = (res: Response) => res.locals.user as PublicUser;

/** Entities this user may see on the Masters page: all for Super Admin, granted ones for Admin. */
async function visibleEntityIds(user: PublicUser): Promise<number[] | null> {
  if (user.role === "super_admin") return null;
  const grants = await prisma.userEntityAccess.findMany({ where: { userId: user.id }, select: { entityId: true } });
  return grants.map((g) => g.entityId);
}

function preview(prefix: string, suffix: string, padding: number, value: number, periodKey = "") {
  return `${prefix}${periodKey ? `${periodKey}-` : ""}${String(value).padStart(padding, "0")}${suffix}`;
}

/** The current period of a yearly or monthly series in the entity's own time zone ("" when continuous). */
function currentPeriodKey(periodType: string, timezone: string | null | undefined, now = new Date()) {
  if (periodType === "none" || !timezone) return "";
  const { year, month } = zonedYmd(now, timezone);
  return periodType === "year" ? String(year) : `${year}-${String(month).padStart(2, "0")}`;
}

mastersRouter.get("/entities", adminTier, async (_req, res) => {
  const user = userOf(res);
  const ids = await visibleEntityIds(user);
  const entities = await prisma.entity.findMany({
    where: ids === null ? {} : { id: { in: ids } },
    orderBy: { id: "asc" },
    include: { countries: { orderBy: { country: "asc" } } },
  });
  const entityIds = entities.map((e) => e.id);
  const [configs, numbering, counters] = await Promise.all([
    prisma.entityConfiguration.findMany({
      where: { entityId: { in: entityIds } },
      include: { auditLogs: { orderBy: { createdAt: "desc" }, take: 1 } },
    }),
    prisma.numberingConfiguration.findMany({ where: { entityId: { in: entityIds }, active: true }, orderBy: { documentType: "asc" } }),
    prisma.numberingSequenceState.findMany({ where: { entityId: { in: entityIds } } }),
  ]);
  const editorIds = [...new Set(configs.flatMap((c) => c.auditLogs.map((a) => a.editedBy)))];
  const editors = new Map((await prisma.user.findMany({ where: { id: { in: editorIds } }, select: { id: true, name: true } })).map((u) => [u.id, u.name]));
  const byCountry = new Map(COUNTRIES.map((c) => [c.key, c.name]));

  res.setHeader("Cache-Control", "no-store");
  res.json({
    canEdit: user.role === "super_admin",
    entities: entities.map((e) => {
      const config = configs.find((c) => c.entityId === e.id);
      const last = config?.auditLogs[0];
      const settings: EntitySettings = {
        entityId: e.id,
        baseCurrency: config?.baseCurrency ?? "",
        timezone: config?.timezone ?? "",
        financialYearStartMonth: config?.financialYearStartMonth ?? null,
        defaultPaymentTerms: config?.defaultPaymentTerms ?? "",
        defaultDeliveryTerms: config?.defaultDeliveryTerms ?? "",
        defaultWarrantyTerms: config?.defaultWarrantyTerms ?? "",
        version: config?.version ?? 0,
        lastChangedAt: last?.createdAt.toISOString() ?? null,
        lastChangedBy: last ? editors.get(last.editedBy) ?? null : null,
      };
      const rows: NumberingRow[] = numbering
        .filter((n) => n.entityId === e.id)
        .map((n) => {
          // SPEC-0018-ADD-001: a monthly series (quotations) counts within the current month.
          const periodKey = currentPeriodKey(n.periodType, config?.timezone);
          const next = (counters.find((c) => c.entityId === e.id && c.documentType === n.documentType && c.periodKey === periodKey)?.currentValue ?? 0) + 1;
          return { documentType: n.documentType, prefix: n.prefix, suffix: n.suffix, padding: n.padding, version: n.version, nextNumber: next, preview: preview(n.prefix, n.suffix, n.padding, next, periodKey), periodKey };
        });
      return {
        profile: {
          id: e.id,
          code: e.code,
          name: e.name,
          active: e.active,
          legalName: e.legalName,
          address: e.address,
          tradeLicense: e.tradeLicense,
          trn: e.trn,
          trnLabel: e.trnLabel,
          website: e.website,
          email: e.email,
          phone: e.phone,
          standardTermsText: e.standardTermsText,
          bankDetailsText: e.bankDetailsText,
        },
        countries: e.countries.map((c) => byCountry.get(c.country) ?? c.country),
        settings,
        numbering: rows,
      };
    }),
  });
});

const settingsSchema = z
  .object({
    expectedVersion: z.number().int().min(0),
    baseCurrency: z.string().trim().toUpperCase().max(3),
    timezone: z.string().trim().max(64),
    financialYearStartMonth: z.number().int().min(1).max(12).nullable(),
    defaultPaymentTerms: z.string().trim().max(2000),
    defaultDeliveryTerms: z.string().trim().max(2000),
    defaultWarrantyTerms: z.string().trim().max(2000),
  })
  .strict();

function entityIdOf(raw: unknown): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

mastersRouter.put("/entities/:id/configuration", superAdmin, async (req, res) => {
  const entityId = entityIdOf(req.params.id);
  if (entityId === null) {
    res.status(400).json({ error: "Invalid entity" });
    return;
  }
  const parsed = settingsSchema.safeParse(req.body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    fieldError(res, String(issue?.path[0] ?? "baseCurrency"), issue?.message ?? "Invalid input");
    return;
  }
  const { expectedVersion, ...patch } = parsed.data;
  try {
    const saved = await saveEntityConfiguration(prisma, {
      actorId: userOf(res).id,
      entityId,
      allowedRoles: ["super_admin"],
      expectedVersion: expectedVersion === 0 ? undefined : expectedVersion,
      patch: { ...patch, baseCurrency: patch.baseCurrency || null, timezone: patch.timezone || null },
    });
    res.json({ version: saved.version });
  } catch (error) {
    if (error instanceof MutationAuthorizationError) {
      res.status(error.status).json({ error: error.message });
      return;
    }
    if (error instanceof EntityConfigurationConflictError) {
      res.status(409).json({ error: error.message });
      return;
    }
    if (error instanceof EntityConfigurationValidationError) {
      fieldError(res, error.field ?? "baseCurrency", error.message);
      return;
    }
    throw error;
  }
});

const numberingSchema = z
  .object({
    prefix: z.string().max(20).refine((v) => !/[\s\0]/.test(v), "No spaces in the prefix."),
    suffix: z.string().max(20).refine((v) => !/[\s\0]/.test(v), "No spaces in the suffix."),
    padding: z.number().int().min(1).max(9),
    expectedVersion: z.number().int().min(1),
  })
  .strict();

mastersRouter.put("/entities/:id/numbering/:documentType", superAdmin, async (req, res) => {
  const entityId = entityIdOf(req.params.id);
  const documentType = String(req.params.documentType);
  if (entityId === null || !/^[a-z_]{2,40}$/.test(documentType)) {
    res.status(400).json({ error: "Invalid numbering target" });
    return;
  }
  const parsed = numberingSchema.safeParse(req.body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    fieldError(res, String(issue?.path[0] ?? "prefix"), issue?.message ?? "Invalid input");
    return;
  }
  try {
    const saved = await prisma.$transaction(async (tx) => {
      await authorizeGlobalMutation(tx, { actorId: userOf(res).id, allowedRoles: ["super_admin"], requiredModule: "masters" });
      const entity = await tx.entity.findUnique({ where: { id: entityId } });
      if (!entity) throw new MutationAuthorizationError("Entity not found", 404);
      const current = await tx.numberingConfiguration.findFirst({ where: { entityId, documentType, active: true } });
      if (!current) throw new MutationAuthorizationError("This document type has no numbering yet.", 404);
      if (current.version !== parsed.data.expectedVersion) {
        throw new MutationAuthorizationError("This numbering was changed by someone else since you loaded it. Reload and try again.", 409);
      }
      if (current.prefix === parsed.data.prefix && current.suffix === parsed.data.suffix && current.padding === parsed.data.padding) {
        return current;
      }
      return setNumberingConfiguration(tx, {
        entityId,
        documentType,
        prefix: parsed.data.prefix,
        suffix: parsed.data.suffix,
        padding: parsed.data.padding,
        periodType: current.periodType as "none" | "year" | "month",
        resetPolicy: current.resetPolicy as "never" | "yearly" | "monthly",
        createdBy: userOf(res).id,
      });
    });
    res.json({ version: saved.version });
  } catch (error) {
    if (error instanceof MutationAuthorizationError) {
      res.status(error.status).json({ error: error.message });
      return;
    }
    if (error instanceof NumberingConfigurationError) {
      fieldError(res, "prefix", error.message);
      return;
    }
    throw error;
  }
});

/** The fixed country list and which entity serves each. Any signed-in user (needed for the pickers). */
mastersRouter.get("/countries", async (_req, res) => {
  const rows = await prisma.entityCountry.findMany({ where: { entity: { active: true } }, include: { entity: { select: { code: true } } } });
  const byKey = new Map(rows.map((r) => [r.country, r.entity.code]));
  const countries: CountryRow[] = COUNTRIES.map((c) => ({ name: c.name, entityCode: byKey.get(c.key) ?? null }));
  res.json({ countries });
});

/** Records in this user's entities whose country is not in the fixed list (read-only report). */
mastersRouter.get("/countries/mismatches", adminTier, async (_req, res) => {
  const ids = await visibleEntityIds(userOf(res));
  const scope = ids === null ? {} : { entityId: { in: ids } };
  const [companies, leads, enquiries] = await Promise.all([
    prisma.company.findMany({ where: scope, select: { id: true, reference: true, legalName: true, country: true } }),
    prisma.lead.findMany({ where: scope, select: { id: true, leadNumber: true, companyName: true, country: true } }),
    prisma.enquiry.findMany({ where: scope, select: { id: true, sourceCompanyName: true, sourceCountry: true } }),
  ]);
  const off = (value: string) => value.trim() !== "" && !findCountry(value);
  const out: CountryMismatch[] = [
    ...companies.filter((c) => off(c.country)).map((c) => ({ kind: "company" as const, id: c.id, label: `${c.reference} ${c.legalName}`, country: c.country })),
    ...leads.filter((l) => off(l.country)).map((l) => ({ kind: "lead" as const, id: l.id, label: `${l.leadNumber} ${l.companyName}`, country: l.country })),
    ...enquiries.filter((e) => off(e.sourceCountry)).map((e) => ({ kind: "enquiry" as const, id: e.id, label: e.sourceCompanyName || `Enquiry ${e.id}`, country: e.sourceCountry })),
  ];
  res.setHeader("Cache-Control", "no-store");
  res.json({ mismatches: out.slice(0, 500), total: out.length });
});

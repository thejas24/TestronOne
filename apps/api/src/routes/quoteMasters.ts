import { Prisma } from "@prisma/client";
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import type { PublicUser } from "@testron/shared";
import {
  QUOTE_MASTER_KINDS,
  isQuoteMasterKind,
  missingRequired,
  validateMasterContent,
  type MasterContent,
  type QuoteMasterKind,
  RETIRED_QUOTE_MASTER_KINDS,
  normalizeRate,
  isTwoDecimalCurrency,
  materialsOf,
  ruleOptionsOf,
  DEFAULT_RULE_TABLES,
  unknownRuleMaterials,
} from "@testron/shared/quotation";
import { baseCurrencyOf } from "../lib/exchangeRates.js";
import { fieldError } from "../lib/http.js";
import { authorizeGlobalMutation, MutationAuthorizationError } from "../lib/mutationAuthorization.js";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireFreshPassword } from "../middleware/requireFreshPassword.js";
import { requireRole } from "../middleware/requireRole.js";

/**
 * SPEC-0019-ADD-004: quotation masters per issuing entity (Masters page, Quotations tab). Read by
 * the admin tier for the entities they are granted, edited and confirmed by Super Admin only.
 * Every change inserts the next version (QuoteMasterVersion is insert-only); an edit always comes
 * back as Unconfirmed, and only a Super Admin's confirmation marks it Confirmed.
 */
export const quoteMastersRouter = Router();
quoteMastersRouter.use(requireAuth, requireFreshPassword, requireRole("admin", "super_admin"));
const superAdmin = requireRole("super_admin");

const userOf = (res: Response) => res.locals.user as PublicUser;

/** The target entity, if this user may see it: any for Super Admin, granted ones for Admin. */
async function visibleEntity(req: Request, res: Response) {
  const id = Number(req.params.entityId);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid entity" });
    return null;
  }
  const user = userOf(res);
  const entity = await prisma.entity.findUnique({ where: { id }, select: { id: true, code: true, name: true } });
  const granted = user.role === "super_admin" || (await prisma.userEntityAccess.count({ where: { userId: user.id, entityId: id } })) > 0;
  if (!entity || !granted) {
    res.status(404).json({ error: "Entity not found" });
    return null;
  }
  return entity;
}

function kindOf(req: Request, res: Response): QuoteMasterKind | null {
  const kind = String(req.params.kind);
  if (!isQuoteMasterKind(kind)) {
    res.status(404).json({ error: "Unknown quotation master" });
    return null;
  }
  return kind;
}

type VersionRow = Prisma.QuoteMasterVersionGetPayload<{ include: { changedBy: { select: { id: true; name: true } } } }>;

function toVersion(row: VersionRow, withContent: boolean) {
  return {
    id: row.id,
    version: row.version,
    status: row.status,
    note: row.note,
    changedBy: row.changedBy,
    createdAt: row.createdAt.toISOString(),
    ...(withContent ? { content: row.content } : {}),
  };
}

quoteMastersRouter.get("/:entityId", async (req, res) => {
  const entity = await visibleEntity(req, res);
  if (!entity) return;
  const rows = await prisma.quoteMasterVersion.findMany({
    where: { entityId: entity.id },
    orderBy: [{ kind: "asc" }, { version: "desc" }],
    include: { changedBy: { select: { id: true, name: true } } },
  });
  res.setHeader("Cache-Control", "no-store");
  res.json({
    canEdit: userOf(res).role === "super_admin",
    entity,
    kinds: QUOTE_MASTER_KINDS.map((kind) => {
      const versions = rows.filter((r) => r.kind === kind);
      const current = versions[0];
      return {
        kind,
        current: current ? toVersion(current, true) : null,
        missing: current ? missingRequired(kind, current.content as MasterContent) : [],
        versionCount: versions.length,
      };
    }),
  });
});

quoteMastersRouter.get("/:entityId/:kind/versions", async (req, res) => {
  const entity = await visibleEntity(req, res);
  if (!entity) return;
  const kind = kindOf(req, res);
  if (!kind) return;
  const rows = await prisma.quoteMasterVersion.findMany({
    where: { entityId: entity.id, kind },
    orderBy: { version: "desc" },
    take: 100,
    include: { changedBy: { select: { id: true, name: true } } },
  });
  res.setHeader("Cache-Control", "no-store");
  res.json({ versions: rows.map((r) => toVersion(r, true)) });
});

async function writeVersion(
  req: Request,
  res: Response,
  kind: QuoteMasterKind,
  entityId: number,
  expectedVersion: number,
  build: (current: { version: number; content: Prisma.JsonValue; status: string } | null) => { content: MasterContent; status: "unconfirmed" | "confirmed"; note: string } | null,
  check?: (tx: Prisma.TransactionClient) => Promise<void>,
) {
  try {
    const saved = await prisma.$transaction(async (tx) => {
      await authorizeGlobalMutation(tx, { actorId: userOf(res).id, allowedRoles: ["super_admin"], requiredModule: "masters" });
      const current = await tx.quoteMasterVersion.findFirst({ where: { entityId, kind }, orderBy: { version: "desc" } });
      if ((current?.version ?? 0) !== expectedVersion) {
        throw new MutationAuthorizationError("This master was changed by someone else since you loaded it. Reload and try again.", 409);
      }
      const next = build(current);
      if (!next) return current;
      if (check) await check(tx);
      return tx.quoteMasterVersion.create({
        data: { entityId, kind, version: (current?.version ?? 0) + 1, content: next.content, status: next.status, note: next.note, changedById: userOf(res).id },
      });
    });
    res.json({ version: saved?.version ?? 0, status: saved?.status ?? null });
  } catch (error) {
    if (error instanceof MutationAuthorizationError) {
      res.status(error.status).json(error.field ? { error: error.message, field: error.field } : { error: error.message });
      return;
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      res.status(409).json({ error: "This master was changed by someone else since you loaded it. Reload and try again." });
      return;
    }
    throw error;
  }
}

const saveSchema = z
  .object({ content: z.record(z.string(), z.unknown()), note: z.string().trim().max(500).optional(), expectedVersion: z.number().int().min(0) })
  .strict();

/** Saves an edit as the next version, Unconfirmed. Saving unchanged content changes nothing. */
quoteMastersRouter.put("/:entityId/:kind", superAdmin, async (req, res) => {
  const entity = await visibleEntity(req, res);
  if (!entity) return;
  const kind = kindOf(req, res);
  if (!kind) return;
  if (RETIRED_QUOTE_MASTER_KINDS.includes(kind)) {
    res.status(409).json({ error: "This master moved to the Catalogue. Edit machine models and makes there." });
    return;
  }
  const parsed = saveSchema.safeParse(req.body);
  if (!parsed.success) {
    fieldError(res, String(parsed.error.issues[0]?.path[0] ?? "content"), "Invalid master");
    return;
  }
  const checked = validateMasterContent(kind, parsed.data.content);
  if (!checked.ok) {
    fieldError(res, "content", checked.error);
    return;
  }
  await writeVersion(req, res, kind, entity.id, parsed.data.expectedVersion, (current) => {
    if (current && JSON.stringify(current.content) === JSON.stringify(checked.value)) return null;
    return { content: checked.value, status: "unconfirmed", note: parsed.data.note ?? "" };
  }, kind === "rules" || kind === "materials" ? (tx) => checkRuleMaterials(tx, entity.id, kind, checked.value) : undefined);
});

/**
 * CHG-000074: the polymer table may only name materials the Materials master has in use. Run in
 * the save's own transaction, so a rules save and a materials save cannot pass each other.
 */
async function checkRuleMaterials(tx: Prisma.TransactionClient, entityId: number, kind: "rules" | "materials", saving: MasterContent) {
  const other = await tx.quoteMasterVersion.findFirst({ where: { entityId, kind: kind === "rules" ? "materials" : "rules" }, orderBy: { version: "desc" } });
  const rulesContent = (kind === "rules" ? saving : other?.content) as MasterContent | null | undefined;
  const materialsContent = (kind === "materials" ? saving : other?.content) as MasterContent | null | undefined;
  const rules = ruleOptionsOf(rulesContent).rules ?? DEFAULT_RULE_TABLES;
  const unknown = unknownRuleMaterials(rules, materialsOf(materialsContent));
  if (!unknown.length) return;
  const list = unknown.slice(0, 5).join("; ") + (unknown.length > 5 ? "…" : "");
  throw new MutationAuthorizationError(kind === "rules" ? `Not in the Materials master (or retired): ${list}` : `The polymer table in Suggestion rules still uses: ${list}. Change it there first.`, 400, "content");
}

const confirmSchema = z.object({ expectedVersion: z.number().int().min(1) }).strict();

/** Confirms the current version (inserted again as Confirmed), once its required fields are filled. */
quoteMastersRouter.post("/:entityId/:kind/confirm", superAdmin, async (req, res) => {
  const entity = await visibleEntity(req, res);
  if (!entity) return;
  const kind = kindOf(req, res);
  if (!kind) return;
  if (RETIRED_QUOTE_MASTER_KINDS.includes(kind)) {
    res.status(409).json({ error: "This master moved to the Catalogue. Edit machine models and makes there." });
    return;
  }
  const parsed = confirmSchema.safeParse(req.body);
  if (!parsed.success) {
    fieldError(res, "expectedVersion", "Reload and try again.");
    return;
  }
  await writeVersion(req, res, kind, entity.id, parsed.data.expectedVersion, (current) => {
    if (!current) throw new MutationAuthorizationError("There is nothing to confirm yet.", 409);
    if (current.status === "confirmed") return null;
    const content = current.content as MasterContent;
    const missing = missingRequired(kind, content);
    if (missing.length) throw new MutationAuthorizationError(`Fill in before confirming: ${missing.slice(0, 5).join(", ")}${missing.length > 5 ? "…" : ""}`, 409);
    return { content, status: "confirmed", note: "Confirmed" };
  });
});

// ---------------------------------------------------------------- SPEC-0019-ADD-006: exchange rates

const ISO_CURRENCIES = new Set(Intl.supportedValuesOf("currency").map((c) => c.toUpperCase()));

/** The entity's exchange rates (read by the admin tier; the wizard gets its quote's rate with the quote). */
quoteMastersRouter.get("/:entityId/exchange-rates", async (req, res) => {
  const entity = await visibleEntity(req, res);
  if (!entity) return;
  const [base, rows] = await Promise.all([
    baseCurrencyOf(prisma, entity.id),
    prisma.exchangeRate.findMany({ where: { entityId: entity.id }, orderBy: { currency: "asc" }, include: { updatedBy: { select: { id: true, name: true } } } }),
  ]);
  res.json({
    baseCurrency: base,
    rates: rows.map((r) => ({ id: r.id, currency: r.currency, rate: r.rate, active: r.active, updatedAt: r.updatedAt.toISOString(), updatedBy: r.updatedBy })),
  });
});

const rateSchema = z.object({ rate: z.union([z.string(), z.number()]).optional(), active: z.boolean().optional() }).strict();

/** Sets (creates or changes) or deactivates a rate (Super Admin). Every change is kept in its history. */
quoteMastersRouter.put("/:entityId/exchange-rates/:currency", superAdmin, async (req, res) => {
  const entity = await visibleEntity(req, res);
  if (!entity) return;
  const currency = String(req.params.currency).trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency) || !ISO_CURRENCIES.has(currency)) {
    fieldError(res, "currency", "Choose a valid currency code (ISO 4217), e.g. USD");
    return;
  }
  if (!isTwoDecimalCurrency(currency)) {
    fieldError(res, "currency", `${currency} amounts do not have 2 decimals, so quotations cannot use it yet`);
    return;
  }
  const parsed = rateSchema.safeParse(req.body);
  if (!parsed.success) {
    fieldError(res, String(parsed.error.issues[0]?.path[0] ?? "rate"), "Invalid exchange rate");
    return;
  }
  const rate = parsed.data.rate !== undefined ? normalizeRate(parsed.data.rate) : undefined;
  if (rate === null) {
    fieldError(res, "rate", "Enter a positive rate with at most 6 decimal places");
    return;
  }
  try {
    const saved = await prisma.$transaction(async (tx) => {
      await authorizeGlobalMutation(tx, { actorId: userOf(res).id, allowedRoles: ["super_admin"], requiredModule: "masters" });
      const base = await baseCurrencyOf(tx, entity.id);
      if (!base) throw new MutationAuthorizationError("This company has no base currency set.", 409);
      if (currency === base) throw new MutationAuthorizationError(`${base} is this company's base currency: it needs no rate.`, 409);
      const current = await tx.exchangeRate.findUnique({ where: { entityId_currency: { entityId: entity.id, currency } } });
      if (!current && rate === undefined) throw new MutationAuthorizationError("Enter the rate.", 409);
      const nextRate = rate ?? current!.rate;
      const nextActive = parsed.data.active ?? true;
      if (current && current.rate === nextRate && current.active === nextActive) return current;
      const row = current
        ? await tx.exchangeRate.update({ where: { id: current.id }, data: { rate: nextRate, active: nextActive, updatedById: userOf(res).id } })
        : await tx.exchangeRate.create({ data: { entityId: entity.id, currency, rate: nextRate, active: nextActive, updatedById: userOf(res).id } });
      await tx.exchangeRateAudit.create({
        data: { entityId: entity.id, exchangeRateId: row.id, currency, rateBefore: current ? (current.active ? current.rate : null) : null, rateAfter: nextActive ? nextRate : null, changedById: userOf(res).id },
      });
      return row;
    });
    res.json({ currency: saved.currency, rate: saved.rate, active: saved.active, updatedAt: saved.updatedAt.toISOString() });
  } catch (error) {
    if (error instanceof MutationAuthorizationError) {
      res.status(error.status).json(error.field ? { error: error.message, field: error.field } : { error: error.message });
      return;
    }
    throw error;
  }
});

/** Every change of one currency's rate, newest first. */
quoteMastersRouter.get("/:entityId/exchange-rates/:currency/history", async (req, res) => {
  const entity = await visibleEntity(req, res);
  if (!entity) return;
  const currency = String(req.params.currency).trim().toUpperCase();
  const rows = await prisma.exchangeRateAudit.findMany({ where: { entityId: entity.id, currency }, orderBy: { id: "desc" }, take: 200, include: { changedBy: { select: { id: true, name: true } } } });
  res.json({ history: rows.map((r) => ({ id: r.id, rateBefore: r.rateBefore, rateAfter: r.rateAfter, changedBy: r.changedBy, createdAt: r.createdAt.toISOString() })) });
});

import { Router, type Response } from "express";
import type { MachineModel, MachineModelLine, Prisma } from "@prisma/client";
import { z } from "zod";
import { isAdminRole, type PublicUser } from "@testron/shared";
import { lineAmountMinor } from "@testron/shared/quotation";
import { fieldError } from "../lib/http.js";
import { authorizeMutation, MutationAuthorizationError } from "../lib/mutationAuthorization.js";
import { parseProductPrices } from "../lib/products.js";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireEntity } from "../middleware/requireEntity.js";
import { requireFreshPassword } from "../middleware/requireFreshPassword.js";
import { requireModule } from "../middleware/requireModule.js";
import { requireRole } from "../middleware/requireRole.js";

/**
 * SPEC-0012-ADD-003: machine models per industry with a ready BOM. Everyone with the quotations
 * module reads them from the wizard; Admins and Super Admins manage them on Catalogue → Machine
 * Models and are the only ones who receive costs. Models are deactivated, never deleted; every
 * change raises the version and is kept in an insert-only history. Copying to the other entity is
 * Super Admin only. Every write re-checks the actor, module and entity inside its transaction.
 */
export const machineModelsRouter = Router();

machineModelsRouter.use(requireAuth, requireFreshPassword, requireRole("admin", "sales", "super_admin"), requireEntity, requireModule("quotations"));

const ADMIN_ROLES = ["admin", "super_admin"] as const;
const entityId = (res: Response): number => res.locals.entityId as number;
const actor = (res: Response): PublicUser => res.locals.user;
const canSeeCost = (res: Response) => isAdminRole(actor(res).role);

function refuseUnlessAdmin(res: Response): boolean {
  if (isAdminRole(actor(res).role)) return false;
  res.status(403).json({ error: "Forbidden" });
  return true;
}

function sendMutationError(res: Response, error: unknown): boolean {
  if (!(error instanceof MutationAuthorizationError)) return false;
  res.status(error.status).json(error.field ? { error: error.message, field: error.field } : { error: error.message });
  return true;
}

function parseBody<T extends z.ZodTypeAny>(schema: T, res: Response, body: unknown): z.infer<T> | null {
  const parsed = schema.safeParse(body);
  if (parsed.success) return parsed.data;
  const issue = parsed.error.issues[0];
  fieldError(res, issue?.path.join(".") || "model", issue?.message ?? "Invalid input");
  return null;
}

function idOf(res: Response, raw: string): number | null {
  const id = Number(raw);
  if (Number.isInteger(id) && id > 0) return id;
  res.status(400).json({ error: "Invalid machine model" });
  return null;
}

const lineSchema = z.object({
  grp: z.string().trim().max(120).default(""),
  productId: z.number().int().positive().nullable().default(null),
  item: z.string().trim().min(1, "Every BOM line needs an item.").max(300),
  spec: z.string().trim().max(1000).default(""),
  qty: z.string().trim().regex(/^\d+(\.\d{1,3})?$/, "Quantity must be a number.").default("1"),
  unit: z.string().trim().min(1).max(32).default("no."),
  optional: z.boolean().default(false),
  note: z.string().trim().max(500).default(""),
});

const modelSchema = z.object({
  code: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(1000).default(""),
  industryCodes: z.array(z.string().trim().min(1).max(64)).max(50).default([]),
  summary: z.string().max(2000).default(""),
  spec: z.string().max(8000).default(""),
  confirmed: z.boolean().default(false),
  lines: z.array(lineSchema).max(500).default([]),
});

const patchSchema = z.object({
  /** The version the editor started from; a newer one means someone else saved first. */
  version: z.number().int().positive(),
  code: z.string().trim().min(1).max(64).optional(),
  name: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().max(1000).optional(),
  industryCodes: z.array(z.string().trim().min(1).max(64)).max(50).optional(),
  summary: z.string().max(2000).optional(),
  spec: z.string().max(8000).optional(),
  confirmed: z.boolean().optional(),
  active: z.boolean().optional(),
  lines: z.array(lineSchema).max(500).optional(),
});

const copySchema = z.union([
  z.object({ code: z.string().trim().min(1).max(64), name: z.string().trim().min(1).max(200) }),
  z.object({ targetEntityId: z.number().int().positive() }),
]);

type LineInput = z.infer<typeof lineSchema>;
type FullModel = MachineModel & { lines: MachineModelLine[] };

const auditView = (m: FullModel) => ({
  code: m.code, name: m.name, description: m.description, industryCodes: m.industryCodes, summary: m.summary, spec: m.spec, confirmed: m.confirmed, active: m.active,
  lines: [...m.lines].sort((a, b) => a.position - b.position).map((l) => ({ grp: l.grp, productId: l.productId, item: l.item, spec: l.spec, qty: l.qty, unit: l.unit, optional: l.optional, note: l.note })),
});

const codesOf = (v: Prisma.JsonValue): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

async function checkIndustries(tx: Prisma.TransactionClient, codes: string[], previous: string[]): Promise<string[]> {
  const unique = [...new Set(codes)];
  const active = new Set((await tx.masterList.findMany({ where: { category: "industry", active: true, code: { in: unique } }, select: { code: true } })).map((r) => r.code));
  const bad = unique.find((c) => !active.has(c) && !previous.includes(c));
  if (bad) throw new MutationAuthorizationError(`"${bad}" is not an active industry.`, 400, "industryCodes");
  return unique;
}

async function checkLines(tx: Prisma.TransactionClient, entity: number, lines: LineInput[], previousIds: Set<number>): Promise<void> {
  const ids = [...new Set(lines.map((l) => l.productId).filter((x): x is number => x != null))];
  if (!ids.length) return;
  const found = await tx.product.findMany({ where: { entityId: entity, id: { in: ids } }, select: { id: true, active: true } });
  const byId = new Map(found.map((p) => [p.id, p]));
  lines.forEach((l, i) => {
    if (l.productId == null) return;
    const p = byId.get(l.productId);
    // Another entity's product id simply is not found here.
    if (!p) throw new MutationAuthorizationError("Product not found", 400, `lines.${i}.productId`);
    if (!p.active && !previousIds.has(p.id)) throw new MutationAuthorizationError("This product is deactivated.", 400, `lines.${i}.productId`);
  });
}

async function writeLines(tx: Prisma.TransactionClient, entity: number, modelId: number, lines: LineInput[]) {
  await tx.machineModelLine.deleteMany({ where: { modelId, entityId: entity } });
  for (const [i, l] of lines.entries()) {
    await tx.machineModelLine.create({ data: { entityId: entity, modelId, position: i + 1, grp: l.grp, productId: l.productId, item: l.item, spec: l.spec, qty: l.qty, unit: l.unit, optional: l.optional, note: l.note } });
  }
}

async function loadModel(tx: Prisma.TransactionClient | typeof prisma, entity: number, id: number): Promise<FullModel | null> {
  return tx.machineModel.findFirst({ where: { id, entityId: entity }, include: { lines: { orderBy: { position: "asc" } } } });
}

async function baseCurrency(entity: number): Promise<string> {
  const cfg = await prisma.entityConfiguration.findFirst({ where: { entityId: entity }, select: { baseCurrency: true } });
  return cfg?.baseCurrency || "";
}

type ProductInfo = { id: number; code: string; description: string; source: string; make: string; model: string; assembly: string; unit: string; active: boolean; confirmed: boolean; costs: Record<string, number>; prices: Record<string, number> };

async function productInfo(entity: number, ids: number[]): Promise<Map<number, ProductInfo>> {
  if (!ids.length) return new Map();
  const rows = await prisma.product.findMany({ where: { entityId: entity, id: { in: ids } } });
  const makes = new Map((await prisma.masterList.findMany({ where: { category: "make", entityId: null }, select: { code: true, label: true } })).map((m) => [m.code, m.label]));
  return new Map(rows.map((r) => [r.id, {
    id: r.id, code: r.code, description: r.description, source: r.source, make: r.makeCode ? makes.get(r.makeCode) ?? r.makeCode : "", model: r.model, assembly: r.assembly, unit: r.unit,
    active: r.active, confirmed: r.confirmed, costs: parseProductPrices(r.costs), prices: parseProductPrices(r.prices),
  }]));
}

/** Standard cost and selling value of a model's non-optional lines in one currency (never converted). */
function standardFigures(m: FullModel, products: Map<number, ProductInfo>, currency: string) {
  let costMinor = 0, priceMinor = 0, unknown = 0;
  for (const l of m.lines) {
    if (l.optional) continue;
    const p = l.productId != null ? products.get(l.productId) : undefined;
    const cost = p?.costs[currency], price = p?.prices[currency];
    if (cost == null || price == null) {
      unknown++;
      continue;
    }
    costMinor += lineAmountMinor(l.qty, String(cost));
    priceMinor += lineAmountMinor(l.qty, String(price));
  }
  return { currency, costMinor, priceMinor, marginMinor: priceMinor - costMinor, unknownLines: unknown };
}

function view(m: FullModel, products: Map<number, ProductInfo>, withCost: boolean, currency: string) {
  const out = {
    id: m.id, entityId: m.entityId, code: m.code, name: m.name, description: m.description, industryCodes: codesOf(m.industryCodes), summary: m.summary, spec: m.spec,
    confirmed: m.confirmed, active: m.active, version: m.version, updatedAt: m.updatedAt.toISOString(),
    lines: m.lines.map((l) => {
      const p = l.productId != null ? products.get(l.productId) : undefined;
      return {
        id: l.id, position: l.position, grp: l.grp, productId: l.productId, item: l.item, spec: l.spec, qty: l.qty, unit: l.unit, optional: l.optional, note: l.note,
        product: p ? { id: p.id, code: p.code, description: p.description, source: p.source, make: p.make, model: p.model, assembly: p.assembly, active: p.active, confirmed: p.confirmed, ...(withCost ? { costs: p.costs, prices: p.prices } : {}) } : null,
      };
    }),
  };
  return withCost && currency ? { ...out, standard: standardFigures(m, products, currency) } : out;
}

const productIdsOf = (models: FullModel[]) => [...new Set(models.flatMap((m) => m.lines.map((l) => l.productId).filter((x): x is number => x != null)))];

/** Models of the entity (active only unless ?all=1 for Admins); ?industry= filters. */
machineModelsRouter.get("/", async (req, res) => {
  const all = req.query.all === "1" && canSeeCost(res);
  const industry = typeof req.query.industry === "string" ? req.query.industry : "";
  const rows = await prisma.machineModel.findMany({ where: { entityId: entityId(res), ...(all ? {} : { active: true }) }, include: { lines: { orderBy: { position: "asc" } } }, orderBy: { name: "asc" } });
  const list = industry ? rows.filter((m) => codesOf(m.industryCodes).includes(industry)) : rows;
  const products = await productInfo(entityId(res), productIdsOf(list));
  const currency = await baseCurrency(entityId(res));
  res.json({ models: list.map((m) => view(m, products, canSeeCost(res), currency)) });
});

machineModelsRouter.get("/:id", async (req, res) => {
  const id = idOf(res, req.params.id);
  if (id == null) return;
  const m = await loadModel(prisma, entityId(res), id);
  if (!m || (!m.active && !canSeeCost(res) && req.query.any !== "1")) {
    res.status(404).json({ error: "Machine model not found" });
    return;
  }
  const products = await productInfo(entityId(res), productIdsOf([m]));
  res.json({ model: view(m, products, canSeeCost(res), await baseCurrency(entityId(res))) });
});

machineModelsRouter.post("/", async (req, res) => {
  if (refuseUnlessAdmin(res)) return;
  const data = parseBody(modelSchema, res, req.body);
  if (!data) return;
  const user = actor(res);
  try {
    const id = await prisma.$transaction(async (tx) => {
      const auth = await authorizeMutation(tx, { actorId: user.id, explicitEntityId: entityId(res), requiredModule: "quotations", allowedRoles: [...ADMIN_ROLES] });
      if (await tx.machineModel.findFirst({ where: { entityId: auth.entityId, code: data.code } })) throw new MutationAuthorizationError("A model with this code already exists.", 409, "code");
      const industryCodes = await checkIndustries(tx, data.industryCodes, []);
      await checkLines(tx, auth.entityId, data.lines, new Set());
      const created = await tx.machineModel.create({ data: { entityId: auth.entityId, code: data.code, name: data.name, description: data.description, industryCodes, summary: data.summary, spec: data.spec, confirmed: data.confirmed, updatedById: user.id } });
      await writeLines(tx, auth.entityId, created.id, data.lines);
      const full = (await loadModel(tx, auth.entityId, created.id))!;
      await tx.machineModelAudit.create({ data: { entityId: auth.entityId, modelId: created.id, version: 1, action: "created", changedById: user.id, before: {}, after: auditView(full) } });
      return created.id;
    });
    const m = (await loadModel(prisma, entityId(res), id))!;
    res.status(201).json({ model: view(m, await productInfo(entityId(res), productIdsOf([m])), true, await baseCurrency(entityId(res))) });
  } catch (error) {
    if (sendMutationError(res, error)) return;
    throw error;
  }
});

machineModelsRouter.patch("/:id", async (req, res) => {
  if (refuseUnlessAdmin(res)) return;
  const id = idOf(res, req.params.id);
  if (id == null) return;
  const data = parseBody(patchSchema, res, req.body);
  if (!data) return;
  const user = actor(res);
  try {
    await prisma.$transaction(async (tx) => {
      const auth = await authorizeMutation(tx, { actorId: user.id, explicitEntityId: entityId(res), requiredModule: "quotations", allowedRoles: [...ADMIN_ROLES] });
      const before = await loadModel(tx, auth.entityId, id);
      if (!before) throw new MutationAuthorizationError("Machine model not found", 404);
      if (before.version !== data.version) throw new MutationAuthorizationError("Someone else changed this model. Reload it and try again.", 409, "version");
      if (data.code && data.code !== before.code && (await tx.machineModel.findFirst({ where: { entityId: auth.entityId, code: data.code } }))) {
        throw new MutationAuthorizationError("A model with this code already exists.", 409, "code");
      }
      const industryCodes = data.industryCodes ? await checkIndustries(tx, data.industryCodes, codesOf(before.industryCodes)) : undefined;
      if (data.lines) {
        await checkLines(tx, auth.entityId, data.lines, new Set(before.lines.map((l) => l.productId).filter((x): x is number => x != null)));
        await writeLines(tx, auth.entityId, id, data.lines);
      }
      // Any content change sends the model back to Unconfirmed unless this save confirms it.
      const contentChanged = !!data.lines || ["code", "name", "description", "summary", "spec"].some((k) => data[k as "code"] !== undefined && data[k as "code"] !== before[k as "code"]) || !!industryCodes;
      const confirmed = data.confirmed ?? (contentChanged ? false : before.confirmed);
      const updated = await tx.machineModel.updateMany({
        where: { id, entityId: auth.entityId, version: before.version },
        data: {
          ...(data.code ? { code: data.code } : {}), ...(data.name ? { name: data.name } : {}), ...(data.description !== undefined ? { description: data.description } : {}),
          ...(industryCodes ? { industryCodes } : {}), ...(data.summary !== undefined ? { summary: data.summary } : {}), ...(data.spec !== undefined ? { spec: data.spec } : {}),
          ...(data.active !== undefined ? { active: data.active } : {}), confirmed, version: before.version + 1, updatedById: user.id,
        },
      });
      if (updated.count !== 1) throw new MutationAuthorizationError("Someone else changed this model. Reload it and try again.", 409, "version");
      const after = (await loadModel(tx, auth.entityId, id))!;
      const action = data.active === false && before.active ? "deactivated" : data.active === true && !before.active ? "reactivated" : "updated";
      await tx.machineModelAudit.create({ data: { entityId: auth.entityId, modelId: id, version: after.version, action, changedById: user.id, before: auditView(before), after: auditView(after) } });
    });
    const m = (await loadModel(prisma, entityId(res), id))!;
    res.json({ model: view(m, await productInfo(entityId(res), productIdsOf([m])), true, await baseCurrency(entityId(res))) });
  } catch (error) {
    if (sendMutationError(res, error)) return;
    throw error;
  }
});

machineModelsRouter.get("/:id/history", async (req, res) => {
  if (refuseUnlessAdmin(res)) return;
  const id = idOf(res, req.params.id);
  if (id == null) return;
  if (!(await prisma.machineModel.findFirst({ where: { id, entityId: entityId(res) }, select: { id: true } }))) {
    res.status(404).json({ error: "Machine model not found" });
    return;
  }
  const rows = await prisma.machineModelAudit.findMany({ where: { modelId: id, entityId: entityId(res) }, include: { changedBy: { select: { name: true } } }, orderBy: { id: "desc" }, take: 100 });
  res.json({ history: rows.map((r) => ({ id: r.id, version: r.version, action: r.action, by: r.changedBy.name, at: r.createdAt.toISOString(), before: r.before, after: r.after })) });
});

/**
 * Save as a new model ({code, name}, Admin) or copy to the other entity ({targetEntityId},
 * Super Admin). Lines point at the target entity's product with the same code, or become free
 * text. The copy starts Unconfirmed.
 */
machineModelsRouter.post("/:id/copy", async (req, res) => {
  if (refuseUnlessAdmin(res)) return;
  const id = idOf(res, req.params.id);
  if (id == null) return;
  const body = parseBody(copySchema, res, req.body);
  if (!body) return;
  const user = actor(res);
  const toEntity = "targetEntityId" in body;
  if (toEntity && user.role !== "super_admin") {
    res.status(403).json({ error: "Only a Super Admin can copy models between entities." });
    return;
  }
  try {
    const created = await prisma.$transaction(async (tx) => {
      const roles = toEntity ? (["super_admin"] as const) : ADMIN_ROLES;
      const source = await authorizeMutation(tx, { actorId: user.id, explicitEntityId: entityId(res), requiredModule: "quotations", allowedRoles: [...roles] });
      const target = toEntity ? await authorizeMutation(tx, { actorId: user.id, explicitEntityId: body.targetEntityId, requiredModule: "quotations", allowedRoles: ["super_admin"] }) : source;
      if (toEntity && target.entityId === source.entityId) throw new MutationAuthorizationError("Choose the other entity.", 400, "targetEntityId");
      const m = await loadModel(tx, source.entityId, id);
      if (!m) throw new MutationAuthorizationError("Machine model not found", 404);
      const code = "code" in body ? body.code : m.code;
      const name = "name" in body ? body.name : m.name;
      if (await tx.machineModel.findFirst({ where: { entityId: target.entityId, code } })) throw new MutationAuthorizationError("A model with this code already exists there.", 409, "code");
      let lines: LineInput[] = m.lines.map((l) => ({ grp: l.grp, productId: l.productId, item: l.item, spec: l.spec, qty: l.qty, unit: l.unit, optional: l.optional, note: l.note }));
      if (toEntity) {
        const ids = lines.map((l) => l.productId).filter((x): x is number => x != null);
        const codes = new Map((await tx.product.findMany({ where: { entityId: source.entityId, id: { in: ids } }, select: { id: true, code: true } })).map((p) => [p.id, p.code]));
        const there = new Map((await tx.product.findMany({ where: { entityId: target.entityId, code: { in: [...codes.values()] }, active: true }, select: { id: true, code: true } })).map((p) => [p.code, p.id]));
        lines = lines.map((l) => ({ ...l, productId: l.productId != null ? there.get(codes.get(l.productId) ?? "") ?? null : null }));
      }
      const industries = toEntity ? [] : codesOf(m.industryCodes);
      const row = await tx.machineModel.create({ data: { entityId: target.entityId, code, name, description: m.description, industryCodes: industries.length ? industries : codesOf(m.industryCodes), summary: m.summary, spec: m.spec, confirmed: false, updatedById: user.id } });
      await writeLines(tx, target.entityId, row.id, lines);
      const full = (await loadModel(tx, target.entityId, row.id))!;
      await tx.machineModelAudit.create({ data: { entityId: target.entityId, modelId: row.id, version: 1, action: toEntity ? `copied from entity ${source.entityId} model ${m.code}` : `saved as new from ${m.code}`, changedById: user.id, before: {}, after: auditView(full) } });
      return full;
    });
    res.status(201).json({ model: view(created, await productInfo(created.entityId, productIdsOf([created])), true, "") });
  } catch (error) {
    if (sendMutationError(res, error)) return;
    throw error;
  }
});

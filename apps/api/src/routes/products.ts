import { Router, type Response } from "express";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import type { PublicUser } from "@testron/shared";
import { isAdminRole, PRODUCT_FIELD_TYPES, PRODUCT_SOURCES, validateProductCustomValues, type ProductCustomValue, type ProductFieldDefinition } from "@testron/shared";
import { importValue, toCsv } from "../lib/csvSanitize.js";
import { fieldError } from "../lib/http.js";
import {
  authorizeMutation,
  authorizeProductTarget,
  MutationAuthorizationError,
} from "../lib/mutationAuthorization.js";
import { fieldKeyOf, parseCsv, parseCustomValues, parseProductPrices, sameMoneyMap, toFieldDefinition, toProduct } from "../lib/products.js";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireEntity } from "../middleware/requireEntity.js";
import { requireModule } from "../middleware/requireModule.js";
import { requireFreshPassword } from "../middleware/requireFreshPassword.js";
import { requireRole } from "../middleware/requireRole.js";

/**
 * SPEC-0012-ADD-002: the product catalogue. Everyone with the quotations module searches it from
 * the quotation wizard; Admins and Super Admins manage it on Catalogue → Products and are the only
 * ones who ever receive costs. The Product fields master is Super Admin only. Every write
 * re-checks the actor, the module and the entity inside its transaction.
 */
export const productsRouter = Router();

productsRouter.use(
  requireAuth,
  requireFreshPassword,
  requireRole("admin", "sales", "super_admin"),
  requireEntity,
);

function entityId(res: Response): number {
  return res.locals.entityId as number;
}

function actor(res: Response): PublicUser {
  return res.locals.user;
}

const canSeeCost = (res: Response) => isAdminRole(actor(res).role);
const ADMIN_ROLES = ["admin", "super_admin"] as const;

function sendMutationError(res: Response, error: unknown): boolean {
  if (error instanceof MutationAuthorizationError) {
    res.status(error.status).json(error.field ? { error: error.message, field: error.field } : { error: error.message });
    return true;
  }
  return false;
}

function refuseUnlessAdmin(res: Response): boolean {
  if (!isAdminRole(actor(res).role)) {
    res.status(403).json({ error: "Forbidden" });
    return true;
  }
  return false;
}

const money = z.record(z.string().trim().min(1).max(8), z.number().finite().min(0));

const productBodySchema = z.object({
  code: z.string().trim().min(1).max(64),
  description: z.string().trim().min(1).max(500),
  material: z.string().trim().max(255).optional(),
  hsnCode: z.string().trim().max(64).optional(),
  unit: z.string().trim().min(1).max(32).optional(),
  prices: money,
  active: z.boolean().optional(),
  source: z.enum(PRODUCT_SOURCES).optional(),
  makeCode: z.string().trim().max(64).optional(),
  model: z.string().trim().max(200).optional(),
  category: z.string().trim().max(64).optional(),
  assembly: z.string().trim().max(120).optional(),
  costs: money.optional(),
  customValues: z.record(z.string().max(64), z.union([z.string().max(500), z.number().finite(), z.boolean(), z.null()])).optional(),
  confirmed: z.boolean().optional(),
});
type ProductBody = z.infer<typeof productBodySchema>;

function normalisePrices(prices: Record<string, number>) {
  const normalised: Record<string, number> = {};
  for (const [currency, value] of Object.entries(prices)) {
    normalised[currency.trim().toUpperCase()] = value;
  }
  return normalised;
}

async function fieldDefinitions(tx: Prisma.TransactionClient | typeof prisma, entity: number): Promise<ProductFieldDefinition[]> {
  const rows = await tx.productFieldDefinition.findMany({ where: { entityId: entity }, orderBy: [{ position: "asc" }, { id: "asc" }] });
  return rows.map(toFieldDefinition);
}

/** Active codes of an organisation-wide master list. */
async function listCodes(tx: Prisma.TransactionClient | typeof prisma, category: "make" | "productCategory") {
  const rows = await tx.masterList.findMany({ where: { category, entityId: null }, select: { code: true, label: true, active: true } });
  return rows;
}

type Existing = { source: string; makeCode: string; category: string; customValues: unknown } | null;

/**
 * Checks the catalogue rules of a product write: a bought-in product names its make; make and
 * category come from their master lists (a retired value may stay if unchanged); custom values
 * match the Product fields master. Returns the cleaned custom values.
 */
async function checkProductRules(tx: Prisma.TransactionClient, entity: number, data: Partial<ProductBody>, existing: Existing) {
  const source = data.source ?? (existing?.source as "in_house" | "bought_in" | undefined) ?? "in_house";
  const makeCode = data.makeCode ?? existing?.makeCode ?? "";
  if (source === "bought_in" && !makeCode) throw new MutationAuthorizationError("Choose the make of a bought-in product.", 400, "makeCode");
  if (data.makeCode && data.makeCode !== existing?.makeCode) {
    const makes = await listCodes(tx, "make");
    if (!makes.some((m) => m.code === data.makeCode && m.active)) throw new MutationAuthorizationError("Choose a make from the Makes list.", 400, "makeCode");
  }
  if (data.category && data.category !== existing?.category) {
    const categories = await listCodes(tx, "productCategory");
    if (!categories.some((m) => m.code === data.category && m.active)) throw new MutationAuthorizationError("Choose a category from the Product categories list.", 400, "category");
  }
  const previous = parseCustomValues(existing?.customValues);
  if (data.customValues === undefined && existing) return { source, customValues: previous };
  const input = Object.fromEntries(Object.entries(data.customValues ?? {}).filter(([, v]) => v !== null));
  const checked = validateProductCustomValues(await fieldDefinitions(tx, entity), input, previous);
  if (!checked.ok) throw new MutationAuthorizationError(checked.message, 400, `customValues.${checked.field}`);
  return { source, customValues: checked.values };
}

function parseBody<T extends z.ZodTypeAny>(schema: T, res: Response, body: unknown): z.infer<T> | null {
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    fieldError(res, issue?.path.join(".") || "product", issue?.message ?? "Invalid input");
    return null;
  }
  return parsed.data;
}

/** Quotation wizard search (everyone with quotations). Costs only for Admin and Super Admin. */
productsRouter.get("/", requireModule("quotations"), async (req, res) => {
  const search = typeof req.query.search === "string" ? req.query.search.trim().slice(0, 100) : "";
  const make = typeof req.query.make === "string" ? req.query.make.trim().slice(0, 64) : "";
  // ?ids=1,2,3: the products a draft links to (inactive ones included, so old links still show).
  const ids = typeof req.query.ids === "string" ? [...new Set(req.query.ids.split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 200) : null;
  const [rows, fields] = await Promise.all([
    prisma.product.findMany({
      where: {
        entityId: entityId(res),
        ...(ids ? { id: { in: ids } } : { active: true }),
        ...(make ? { makeCode: make } : {}),
        ...(search
          ? {
              OR: [
                { code: { contains: search } },
                { description: { contains: search } },
                { material: { contains: search } },
                { model: { contains: search } },
              ],
            }
          : {}),
      },
      orderBy: [{ code: "asc" }],
      take: ids ? 200 : 50,
    }),
    fieldDefinitions(prisma, entityId(res)),
  ]);
  const wizardFields = new Set(fields.filter((f) => f.active && f.showInWizard).map((f) => f.key));
  res.json({ products: rows.map((r) => toProduct(r, { withCost: canSeeCost(res), wizardFields })) });
});

const manageQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  source: z.enum(PRODUCT_SOURCES).optional(),
  make: z.string().trim().max(64).optional(),
  category: z.string().trim().max(64).optional(),
  status: z.enum(["active", "inactive", "unconfirmed", "all"]).optional(),
  page: z.coerce.number().int().min(1).max(10_000).optional(),
  pageSize: z.coerce.number().int().min(1).max(200).optional(),
});

/** Catalogue → Products (Admin and Super Admin): the full list, paged and filtered, with costs. */
productsRouter.get("/manage", requireModule("quotations"), async (req, res) => {
  if (refuseUnlessAdmin(res)) return;
  const q = manageQuerySchema.safeParse(req.query);
  if (!q.success) {
    res.status(400).json({ error: "Invalid filter" });
    return;
  }
  const { search, source, make, category, status = "active", page = 1, pageSize = 50 } = q.data;
  const where: Prisma.ProductWhereInput = {
    entityId: entityId(res),
    ...(status === "active" ? { active: true } : status === "inactive" ? { active: false } : status === "unconfirmed" ? { confirmed: false, active: true } : {}),
    ...(source ? { source } : {}),
    ...(make ? { makeCode: make } : {}),
    ...(category ? { category } : {}),
    ...(search ? { OR: [{ code: { contains: search } }, { description: { contains: search } }, { model: { contains: search } }, { assembly: { contains: search } }, { material: { contains: search } }] } : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.product.findMany({ where, orderBy: [{ code: "asc" }], skip: (page - 1) * pageSize, take: pageSize }),
    prisma.product.count({ where }),
  ]);
  res.json({ products: rows.map((r) => toProduct(r, { withCost: true })), total, page, pageSize });
});

productsRouter.post("/", requireModule("quotations"), async (req, res) => {
  if (refuseUnlessAdmin(res)) return;
  const data = parseBody(productBodySchema, res, req.body);
  if (!data) return;
  const user = actor(res);

  let row;
  try {
    row = await prisma.$transaction(async (tx) => {
      const authorized = await authorizeMutation(tx, { actorId: user.id, explicitEntityId: entityId(res), requiredModule: "quotations", allowedRoles: [...ADMIN_ROLES] });

      const existing = await tx.product.findFirst({
        where: { entityId: authorized.entityId, code: data.code },
      });
      if (existing) {
        throw new MutationAuthorizationError("Product code already exists", 400, "code");
      }
      const rules = await checkProductRules(tx, authorized.entityId, data, null);
      const prices = normalisePrices(data.prices);
      const costs = normalisePrices(data.costs ?? {});
      const created = await tx.product.create({
        data: {
          entityId: authorized.entityId,
          code: data.code,
          description: data.description,
          material: data.material ?? "",
          hsnCode: data.hsnCode ?? "",
          unit: data.unit ?? "pcs",
          prices,
          active: data.active ?? true,
          source: rules.source,
          makeCode: rules.source === "bought_in" ? data.makeCode ?? "" : "",
          model: rules.source === "bought_in" ? data.model ?? "" : "",
          category: data.category ?? "",
          assembly: data.assembly ?? "",
          costs,
          customValues: rules.customValues,
          confirmed: data.confirmed ?? false,
        },
      });
      if (Object.keys(costs).length || Object.keys(prices).length) {
        await tx.productCostAudit.create({ data: { entityId: authorized.entityId, productId: created.id, changedById: user.id, costsBefore: {}, costsAfter: costs, pricesBefore: {}, pricesAfter: prices } });
      }
      return created;
    });
  } catch (error) {
    if (sendMutationError(res, error)) return;
    throw error;
  }
  res.status(201).json({ product: toProduct(row, { withCost: true }) });
});

productsRouter.patch("/:id", requireModule("quotations"), async (req, res) => {
  if (refuseUnlessAdmin(res)) return;
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "Invalid product" });
    return;
  }
  const data = parseBody(productBodySchema.partial(), res, req.body);
  if (!data) return;
  const user = actor(res);

  let row;
  try {
    row = await prisma.$transaction(async (tx) => {
      const authorized = await authorizeMutation(tx, { actorId: user.id, explicitEntityId: entityId(res), requiredModule: "quotations", allowedRoles: [...ADMIN_ROLES] });
      const existing = await authorizeProductTarget(tx, id, authorized.entityId);

      if (data.code && data.code !== existing.code) {
        const duplicate = await tx.product.findFirst({
          where: { entityId: authorized.entityId, code: data.code, id: { not: id } },
        });
        if (duplicate) {
          throw new MutationAuthorizationError("Product code already exists", 400, "code");
        }
      }
      const rules = await checkProductRules(tx, authorized.entityId, data, existing);
      const pricesBefore = parseProductPrices(existing.prices);
      const costsBefore = parseProductPrices(existing.costs);
      const prices = data.prices !== undefined ? normalisePrices(data.prices) : pricesBefore;
      const costs = data.costs !== undefined ? normalisePrices(data.costs) : costsBefore;
      const boughtIn = rules.source === "bought_in";

      const updated = await tx.product.update({
        where: { id },
        data: {
          ...(data.code !== undefined ? { code: data.code } : {}),
          ...(data.description !== undefined ? { description: data.description } : {}),
          ...(data.material !== undefined ? { material: data.material } : {}),
          ...(data.hsnCode !== undefined ? { hsnCode: data.hsnCode } : {}),
          ...(data.unit !== undefined ? { unit: data.unit } : {}),
          ...(data.active !== undefined ? { active: data.active } : {}),
          ...(data.category !== undefined ? { category: data.category } : {}),
          ...(data.assembly !== undefined ? { assembly: data.assembly } : {}),
          ...(data.confirmed !== undefined ? { confirmed: data.confirmed } : {}),
          source: rules.source,
          makeCode: boughtIn ? data.makeCode ?? existing.makeCode : "",
          model: boughtIn ? data.model ?? existing.model : "",
          prices,
          costs,
          customValues: rules.customValues,
        },
      });
      if (!sameMoneyMap(prices, pricesBefore) || !sameMoneyMap(costs, costsBefore)) {
        await tx.productCostAudit.create({ data: { entityId: authorized.entityId, productId: id, changedById: user.id, costsBefore, costsAfter: costs, pricesBefore, pricesAfter: prices } });
      }
      return updated;
    });
  } catch (error) {
    if (sendMutationError(res, error)) return;
    throw error;
  }
  res.json({ product: toProduct(row, { withCost: true }) });
});

/** Deactivates (never deletes): the product can't be added to new quotes but stays on old ones. */
productsRouter.delete("/:id", requireModule("quotations"), async (req, res) => {
  if (refuseUnlessAdmin(res)) return;
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "Invalid product" });
    return;
  }
  const user = actor(res);
  try {
    await prisma.$transaction(async (tx) => {
      const authorized = await authorizeMutation(tx, { actorId: user.id, explicitEntityId: entityId(res), requiredModule: "quotations", allowedRoles: [...ADMIN_ROLES] });
      await authorizeProductTarget(tx, id, authorized.entityId);
      await tx.product.update({ where: { id }, data: { active: false } });
    });
  } catch (error) {
    if (sendMutationError(res, error)) return;
    throw error;
  }
  res.json({ ok: true });
});

// ------------------------------------------------------------------------------------------------
// SPEC-0012-ADD-002 (CHG-000068): cost history, CSV, copy to the other entity, Product fields.

/** Cost and price history of a product (Admin and Super Admin). */
productsRouter.get("/:id/history", requireModule("quotations"), async (req, res) => {
  if (refuseUnlessAdmin(res)) return;
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "Invalid product" });
    return;
  }
  const product = await prisma.product.findFirst({ where: { id, entityId: entityId(res) }, select: { id: true } });
  if (!product) {
    res.status(404).json({ error: "Product not found" });
    return;
  }
  const rows = await prisma.productCostAudit.findMany({ where: { productId: id, entityId: entityId(res) }, orderBy: { id: "desc" }, take: 100, include: { changedBy: { select: { name: true } } } });
  res.json({
    history: rows.map((r) => ({
      at: r.createdAt.toISOString(),
      by: r.changedBy.name,
      costsBefore: parseProductPrices(r.costsBefore),
      costsAfter: parseProductPrices(r.costsAfter),
      pricesBefore: parseProductPrices(r.pricesBefore),
      pricesAfter: parseProductPrices(r.pricesAfter),
    })),
  });
});

const CSV_BASE = ["code", "description", "category", "assembly", "source", "make", "model", "material", "hsn_sac", "unit", "active", "confirmed"] as const;
const yesNo = (v: boolean) => (v ? "yes" : "no");

/** CSV of the entity's products with costs and custom fields (Admin and Super Admin). */
productsRouter.get("/export", requireModule("quotations"), async (_req, res) => {
  if (refuseUnlessAdmin(res)) return;
  const [rows, fields, makes, categories] = await Promise.all([
    prisma.product.findMany({ where: { entityId: entityId(res) }, orderBy: { code: "asc" } }),
    fieldDefinitions(prisma, entityId(res)),
    listCodes(prisma, "make"),
    listCodes(prisma, "productCategory"),
  ]);
  const products = rows.map((r) => toProduct(r, { withCost: true }));
  const currencies = [...new Set(products.flatMap((p) => [...Object.keys(p.prices), ...Object.keys(p.costs ?? {})]))].sort();
  const active = fields.filter((f) => f.active);
  const label = (list: Array<{ code: string; label: string }>, code: string) => list.find((m) => m.code === code)?.label ?? code;
  const header = [...CSV_BASE, ...currencies.flatMap((c) => [`price_${c}`, `cost_${c}`]), ...active.map((f) => `field:${f.key}`)];
  const body = products.map((p) => [
    p.code, p.description, label(categories, p.category), p.assembly, p.source, label(makes, p.makeCode), p.model, p.material, p.hsnCode, p.unit, yesNo(p.active), yesNo(p.confirmed),
    ...currencies.flatMap((c) => [p.prices[c] ?? "", p.costs?.[c] ?? ""]),
    ...active.map((f) => {
      const v = p.customValues[f.key];
      return typeof v === "boolean" ? yesNo(v) : v ?? "";
    }),
  ]);
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="products.csv"`);
  res.send(toCsv([header, ...body]));
});

const importSchema = z.object({ csv: z.string().min(1).max(900_000), apply: z.boolean() }).strict();
type ImportRow = { row: number; code: string; action: "create" | "update" | "unchanged"; errors: string[] };
const MAX_IMPORT_ROWS = 2000;

/**
 * CSV import (Admin and Super Admin): rows are matched on code (new codes are created). With
 * `apply: false` it only previews; `apply: true` applies every row in one transaction, or none
 * if any row has an error.
 */
productsRouter.post("/import", requireModule("quotations"), async (req, res) => {
  if (refuseUnlessAdmin(res)) return;
  const input = parseBody(importSchema, res, req.body);
  if (!input) return;
  const table = parseCsv(input.csv);
  const header = (table[0] ?? []).map((h) => h.trim().toLowerCase());
  if (!header.includes("code") || !header.includes("description")) {
    fieldError(res, "csv", "The first row must be the column names, with at least code and description.");
    return;
  }
  if (table.length - 1 > MAX_IMPORT_ROWS) {
    fieldError(res, "csv", `Import at most ${MAX_IMPORT_ROWS} products at a time.`);
    return;
  }
  const user = actor(res);
  try {
    const result = await prisma.$transaction(async (tx) => {
      const authorized = await authorizeMutation(tx, { actorId: user.id, explicitEntityId: entityId(res), requiredModule: "quotations", allowedRoles: [...ADMIN_ROLES] });
      const [fields, makes, categories, existingRows] = await Promise.all([
        fieldDefinitions(tx, authorized.entityId),
        listCodes(tx, "make"),
        listCodes(tx, "productCategory"),
        tx.product.findMany({ where: { entityId: authorized.entityId } }),
      ]);
      const byCode = new Map(existingRows.map((p) => [p.code, p]));
      const findCode = (list: Array<{ code: string; label: string; active: boolean }>, value: string) => {
        const v = value.trim().toLowerCase();
        return list.find((m) => m.active && (m.code.toLowerCase() === v || m.label.toLowerCase() === v))?.code ?? null;
      };
      const seen = new Set<string>();
      const report: ImportRow[] = [];
      const writes: Array<() => Promise<unknown>> = [];
      for (let i = 1; i < table.length; i++) {
        const cells = table[i] ?? [];
        const get = (name: string) => {
          const at = header.indexOf(name);
          return at < 0 ? undefined : importValue(cells[at] ?? "");
        };
        const errors: string[] = [];
        const code = get("code") ?? "";
        if (!code) errors.push("Code is empty.");
        else if (seen.has(code)) errors.push("This code appears twice in the file.");
        seen.add(code);
        const existing = code ? byCode.get(code) ?? null : null;
        const body: Record<string, unknown> = { code, description: get("description") ?? "" };
        for (const [col, key] of [["assembly", "assembly"], ["model", "model"], ["material", "material"], ["hsn_sac", "hsnCode"], ["unit", "unit"]] as const) {
          const v = get(col);
          if (v !== undefined) body[key] = v;
        }
        if (body.unit === "") delete body.unit;
        const source = get("source");
        if (source !== undefined && source !== "") {
          const s = source.toLowerCase().replace(/[\s-]+/g, "_");
          const norm = s === "in_house" || s === "inhouse" ? "in_house" : s === "bought_in" || s === "procured" || s === "boughtin" ? "bought_in" : null;
          if (!norm) errors.push(`Source "${source}" must be in_house or bought_in.`);
          else body.source = norm;
        }
        const make = get("make");
        if (make !== undefined && make !== "") {
          const c = findCode(makes, make);
          if (!c) errors.push(`Make "${make}" is not in the Makes list.`);
          else body.makeCode = c;
        }
        const category = get("category");
        if (category !== undefined && category !== "") {
          const c = findCode(categories, category);
          if (!c) errors.push(`Category "${category}" is not in the Product categories list.`);
          else body.category = c;
        }
        for (const flag of ["active", "confirmed"] as const) {
          const v = get(flag);
          if (v !== undefined && v !== "") {
            const b = /^(yes|y|true|1)$/i.test(v) ? true : /^(no|n|false|0)$/i.test(v) ? false : null;
            if (b === null) errors.push(`${flag} must be yes or no.`);
            else body[flag] = b;
          }
        }
        const prices: Record<string, number> = existing ? parseProductPrices(existing.prices) : {};
        const costs: Record<string, number> = existing ? parseProductPrices(existing.costs) : {};
        header.forEach((h, at) => {
          const m = /^(price|cost)_([a-z]{3})$/.exec(h);
          if (!m) return;
          const raw = importValue(cells[at] ?? "").replace(/,/g, "");
          const target = m[1] === "price" ? prices : costs;
          const cur = (m[2] ?? "").toUpperCase();
          if (raw === "") delete target[cur];
          else if (!/^\d+(\.\d{1,2})?$/.test(raw)) errors.push(`${h} "${raw}" is not an amount.`);
          else target[cur] = Number(raw);
        });
        body.prices = prices;
        body.costs = costs;
        const custom: Record<string, ProductCustomValue | null> = {};
        let anyCustom = false;
        header.forEach((h, at) => {
          if (!h.startsWith("field:")) return;
          anyCustom = true;
          const key = h.slice(6);
          const def = fields.find((f) => f.key === key);
          const raw = importValue(cells[at] ?? "");
          if (!def) errors.push(`Column ${h} is not in the Product fields master.`);
          else if (raw === "") custom[key] = null;
          else if (def.type === "yes_no") custom[key] = /^(yes|y|true|1)$/i.test(raw);
          else custom[key] = def.type === "number" ? Number(raw) : raw;
        });
        if (anyCustom) body.customValues = { ...parseCustomValues(existing?.customValues), ...custom };
        const parsed = (existing ? productBodySchema.partial() : productBodySchema).safeParse(body);
        if (!parsed.success) errors.push(...parsed.error.issues.map((x) => `${x.path.join(".") || "row"}: ${x.message}`));
        let rules: Awaited<ReturnType<typeof checkProductRules>> | null = null;
        if (parsed.success && !errors.length) {
          try {
            rules = await checkProductRules(tx, authorized.entityId, parsed.data, existing);
          } catch (e) {
            if (e instanceof MutationAuthorizationError) errors.push(e.message);
            else throw e;
          }
        }
        let action: ImportRow["action"] = existing ? "update" : "create";
        if (parsed.success && rules && !errors.length) {
          const d = parsed.data;
          const boughtIn = rules.source === "bought_in";
          const next = {
            description: d.description ?? existing?.description ?? "",
            material: d.material ?? existing?.material ?? "",
            hsnCode: d.hsnCode ?? existing?.hsnCode ?? "",
            unit: d.unit ?? existing?.unit ?? "pcs",
            active: d.active ?? existing?.active ?? true,
            source: rules.source,
            makeCode: boughtIn ? d.makeCode ?? existing?.makeCode ?? "" : "",
            model: boughtIn ? d.model ?? existing?.model ?? "" : "",
            category: d.category ?? existing?.category ?? "",
            assembly: d.assembly ?? existing?.assembly ?? "",
            confirmed: d.confirmed ?? existing?.confirmed ?? false,
            prices,
            costs,
            customValues: rules.customValues,
          };
          if (existing) {
            const before = parseProductPrices(existing.prices);
            const costsBefore = parseProductPrices(existing.costs);
            const same =
              (["description", "material", "hsnCode", "unit", "active", "source", "makeCode", "model", "category", "assembly", "confirmed"] as const).every((k) => existing[k] === next[k]) &&
              sameMoneyMap(before, prices) && sameMoneyMap(costsBefore, costs) && JSON.stringify(parseCustomValues(existing.customValues)) === JSON.stringify(next.customValues);
            if (same) action = "unchanged";
            else {
              const moneyChanged = !sameMoneyMap(before, prices) || !sameMoneyMap(costsBefore, costs);
              writes.push(async () => {
                await tx.product.update({ where: { id: existing.id }, data: next });
                if (moneyChanged) await tx.productCostAudit.create({ data: { entityId: authorized.entityId, productId: existing.id, changedById: user.id, costsBefore, costsAfter: costs, pricesBefore: before, pricesAfter: prices } });
              });
            }
          } else {
            writes.push(async () => {
              const created = await tx.product.create({ data: { entityId: authorized.entityId, code, ...next } });
              await tx.productCostAudit.create({ data: { entityId: authorized.entityId, productId: created.id, changedById: user.id, costsBefore: {}, costsAfter: costs, pricesBefore: {}, pricesAfter: prices } });
            });
          }
        }
        report.push({ row: i + 1, code, action, errors });
      }
      const failed = report.filter((r) => r.errors.length).length;
      if (input.apply && !failed) {
        for (const write of writes) await write();
      }
      return { rows: report, failed, applied: input.apply && !failed };
    });
    res.status(input.apply && result.failed ? 400 : 200).json({
      ...result,
      ...(input.apply && result.failed ? { error: `Nothing was imported: ${result.failed} row(s) have errors.` } : {}),
    });
  } catch (error) {
    if (sendMutationError(res, error)) return;
    throw error;
  }
});

const copySchema = z.object({ targetEntityId: z.number().int().positive() }).strict();

/**
 * Copies a product to the other entity (Super Admin): same code, description, make and model,
 * prices and costs; custom values only for fields the other entity also has; Unconfirmed there.
 */
productsRouter.post("/:id/copy", requireModule("quotations"), async (req, res) => {
  if (actor(res).role !== "super_admin") {
    res.status(403).json({ error: "Only a Super Admin can copy products between entities." });
    return;
  }
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "Invalid product" });
    return;
  }
  const body = parseBody(copySchema, res, req.body);
  if (!body) return;
  const user = actor(res);
  try {
    const row = await prisma.$transaction(async (tx) => {
      const source = await authorizeMutation(tx, { actorId: user.id, explicitEntityId: entityId(res), requiredModule: "quotations", allowedRoles: ["super_admin"] });
      const target = await authorizeMutation(tx, { actorId: user.id, explicitEntityId: body.targetEntityId, requiredModule: "quotations", allowedRoles: ["super_admin"] });
      if (target.entityId === source.entityId) throw new MutationAuthorizationError("Choose the other entity.", 400, "targetEntityId");
      const product = await authorizeProductTarget(tx, id, source.entityId);
      if (await tx.product.findFirst({ where: { entityId: target.entityId, code: product.code } })) {
        throw new MutationAuthorizationError("The other entity already has a product with this code.", 409, "code");
      }
      const keys = new Set((await fieldDefinitions(tx, target.entityId)).filter((f) => f.active).map((f) => f.key));
      const custom = Object.fromEntries(Object.entries(parseCustomValues(product.customValues)).filter(([k]) => keys.has(k)));
      const prices = parseProductPrices(product.prices);
      const costs = parseProductPrices(product.costs);
      const created = await tx.product.create({
        data: {
          entityId: target.entityId, code: product.code, description: product.description, material: product.material, hsnCode: product.hsnCode, unit: product.unit,
          prices, costs, active: true, source: product.source, makeCode: product.makeCode, model: product.model, category: product.category, assembly: product.assembly,
          customValues: custom, confirmed: false,
        },
      });
      await tx.productCostAudit.create({ data: { entityId: target.entityId, productId: created.id, changedById: user.id, costsBefore: {}, costsAfter: costs, pricesBefore: {}, pricesAfter: prices } });
      return created;
    });
    res.status(201).json({ product: toProduct(row, { withCost: true }) });
  } catch (error) {
    if (sendMutationError(res, error)) return;
    throw error;
  }
});

/** The entity's Product fields (everyone with quotations; the wizard and the product form use it). */
productsRouter.get("/fields", requireModule("quotations"), async (_req, res) => {
  res.json({ fields: await fieldDefinitions(prisma, entityId(res)) });
});

const fieldBaseSchema = z.object({
  label: z.string().trim().min(1).max(80),
  options: z.array(z.string().trim().min(1).max(120)).max(100).optional(),
  required: z.boolean().optional(),
  showInWizard: z.boolean().optional(),
});
const fieldCreateSchema = fieldBaseSchema.extend({ type: z.enum(PRODUCT_FIELD_TYPES), key: z.string().trim().regex(/^[a-z][a-z0-9_]{0,39}$/).optional() }).strict();
const fieldUpdateSchema = fieldBaseSchema.partial().extend({ active: z.boolean().optional() }).strict();

function cleanOptions(type: string, options: string[] | undefined): string[] {
  const list = [...new Set((options ?? []).map((o) => o.trim()).filter(Boolean))];
  if (type === "dropdown" && !list.length) throw new MutationAuthorizationError("A dropdown needs at least one option.", 400, "options");
  return type === "dropdown" ? list : [];
}

/** Adds a product field (Super Admin). The key is permanent. */
productsRouter.post("/fields", requireModule("quotations"), async (req, res) => {
  if (actor(res).role !== "super_admin") {
    res.status(403).json({ error: "Only a Super Admin can change the Product fields master." });
    return;
  }
  const data = parseBody(fieldCreateSchema, res, req.body);
  if (!data) return;
  const user = actor(res);
  try {
    const row = await prisma.$transaction(async (tx) => {
      const authorized = await authorizeMutation(tx, { actorId: user.id, explicitEntityId: entityId(res), requiredModule: "quotations", allowedRoles: ["super_admin"] });
      const key = data.key ?? fieldKeyOf(data.label);
      if (await tx.productFieldDefinition.findFirst({ where: { entityId: authorized.entityId, key } })) {
        throw new MutationAuthorizationError("A field with this key already exists (removed fields keep their key).", 409, "key");
      }
      const last = await tx.productFieldDefinition.aggregate({ where: { entityId: authorized.entityId }, _max: { position: true } });
      return tx.productFieldDefinition.create({
        data: {
          entityId: authorized.entityId, key, label: data.label, type: data.type, options: cleanOptions(data.type, data.options),
          required: data.required ?? false, showInWizard: data.showInWizard ?? false, position: (last._max.position ?? 0) + 1,
        },
      });
    });
    res.status(201).json({ field: toFieldDefinition(row) });
  } catch (error) {
    if (sendMutationError(res, error)) return;
    throw error;
  }
});

/** Edits a product field (Super Admin): label, options, required, shown in the wizard, removed. */
productsRouter.patch("/fields/:fieldId", requireModule("quotations"), async (req, res) => {
  if (actor(res).role !== "super_admin") {
    res.status(403).json({ error: "Only a Super Admin can change the Product fields master." });
    return;
  }
  const fieldId = Number(req.params.fieldId);
  if (!Number.isInteger(fieldId)) {
    res.status(400).json({ error: "Invalid field" });
    return;
  }
  const data = parseBody(fieldUpdateSchema, res, req.body);
  if (!data) return;
  const user = actor(res);
  try {
    const row = await prisma.$transaction(async (tx) => {
      const authorized = await authorizeMutation(tx, { actorId: user.id, explicitEntityId: entityId(res), requiredModule: "quotations", allowedRoles: ["super_admin"] });
      const field = await tx.productFieldDefinition.findFirst({ where: { id: fieldId, entityId: authorized.entityId } });
      if (!field) throw new MutationAuthorizationError("Field not found", 404);
      return tx.productFieldDefinition.update({
        where: { id: field.id },
        data: {
          ...(data.label !== undefined ? { label: data.label } : {}),
          ...(data.options !== undefined ? { options: cleanOptions(field.type, data.options) } : {}),
          ...(data.required !== undefined ? { required: data.required } : {}),
          ...(data.showInWizard !== undefined ? { showInWizard: data.showInWizard } : {}),
          ...(data.active !== undefined ? { active: data.active } : {}),
        },
      });
    });
    res.json({ field: toFieldDefinition(row) });
  } catch (error) {
    if (sendMutationError(res, error)) return;
    throw error;
  }
});

const orderSchema = z.object({ ids: z.array(z.number().int().positive()).min(1).max(200) }).strict();

/** Sets the order of the product fields (Super Admin). */
productsRouter.post("/fields/order", requireModule("quotations"), async (req, res) => {
  if (actor(res).role !== "super_admin") {
    res.status(403).json({ error: "Only a Super Admin can change the Product fields master." });
    return;
  }
  const data = parseBody(orderSchema, res, req.body);
  if (!data) return;
  const user = actor(res);
  try {
    const fields = await prisma.$transaction(async (tx) => {
      const authorized = await authorizeMutation(tx, { actorId: user.id, explicitEntityId: entityId(res), requiredModule: "quotations", allowedRoles: ["super_admin"] });
      const all = await tx.productFieldDefinition.findMany({ where: { entityId: authorized.entityId } });
      if (data.ids.length !== all.length || new Set(data.ids).size !== all.length || !data.ids.every((id) => all.some((f) => f.id === id))) {
        throw new MutationAuthorizationError("List every field of this entity once.", 400, "ids");
      }
      for (const [i, id] of data.ids.entries()) await tx.productFieldDefinition.update({ where: { id }, data: { position: i + 1 } });
      return fieldDefinitions(tx, authorized.entityId);
    });
    res.json({ fields });
  } catch (error) {
    if (sendMutationError(res, error)) return;
    throw error;
  }
});

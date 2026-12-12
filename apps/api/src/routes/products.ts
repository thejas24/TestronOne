import { Router } from "express";
import { z } from "zod";
import type { PublicUser } from "@testron/shared";
import { isAdminRole } from "@testron/shared";
import { fieldError } from "../lib/http.js";
import {
  authorizeMutation,
  authorizeProductTarget,
  MutationAuthorizationError,
} from "../lib/mutationAuthorization.js";
import { toProduct } from "../lib/products.js";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireEntity } from "../middleware/requireEntity.js";
import { requireModule } from "../middleware/requireModule.js";
import { requireFreshPassword } from "../middleware/requireFreshPassword.js";
import { requireRole } from "../middleware/requireRole.js";

export const productsRouter = Router();

productsRouter.use(
  requireAuth,
  requireFreshPassword,
  requireRole("admin", "sales", "super_admin"),
  requireEntity,
);

function entityId(res: import("express").Response): number {
  return res.locals.entityId as number;
}

function actor(res: import("express").Response): PublicUser {
  return res.locals.user;
}

const productBodySchema = z.object({
  code: z.string().trim().min(1).max(64),
  description: z.string().trim().min(1).max(500),
  material: z.string().trim().max(255).optional(),
  hsnCode: z.string().trim().max(64).optional(),
  unit: z.string().trim().min(1).max(32).optional(),
  prices: z.record(z.string().trim().min(1).max(8), z.number().finite().min(0)),
  active: z.boolean().optional(),
});

function normalisePrices(prices: Record<string, number>) {
  const normalised: Record<string, number> = {};
  for (const [currency, value] of Object.entries(prices)) {
    normalised[currency.trim().toUpperCase()] = value;
  }
  return normalised;
}

productsRouter.get("/", requireModule("quotations"), async (req, res) => {
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
  const rows = await prisma.product.findMany({
    where: {
      entityId: entityId(res),
      active: true,
      ...(search
        ? {
            OR: [
              { code: { contains: search } },
              { description: { contains: search } },
              { material: { contains: search } },
            ],
          }
        : {}),
    },
    orderBy: [{ code: "asc" }],
    take: 50,
  });
  res.json({ products: rows.map(toProduct) });
});

productsRouter.get("/manage", requireModule("quotation_sheets"), async (_req, res) => {
  const rows = await prisma.product.findMany({
    where: { entityId: entityId(res) },
    orderBy: [{ code: "asc" }],
  });
  res.json({ products: rows.map(toProduct) });
});

productsRouter.post("/", requireModule("quotation_sheets"), async (req, res) => {
  if (!isAdminRole(actor(res).role)) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  const parsed = productBodySchema.safeParse(req.body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    fieldError(res, String(issue?.path[0] ?? "product"), issue?.message ?? "Invalid input");
    return;
  }
  const data = parsed.data;
  const user = actor(res);

  let row;
  try {
    row = await prisma.$transaction(async (tx) => {
      const authorized = await authorizeMutation(tx, { actorId: user.id, explicitEntityId: entityId(res), requiredModule: "quotation_sheets" });

      const existing = await tx.product.findFirst({
        where: { entityId: authorized.entityId, code: data.code },
      });
      if (existing) {
        throw new MutationAuthorizationError("Product code already exists", 400, "code");
      }

      return tx.product.create({
        data: {
          entityId: authorized.entityId,
          code: data.code,
          description: data.description,
          material: data.material ?? "",
          hsnCode: data.hsnCode ?? "",
          unit: data.unit ?? "pcs",
          prices: normalisePrices(data.prices),
          active: data.active ?? true,
        },
      });
    });
  } catch (error) {
    if (error instanceof MutationAuthorizationError) {
      res.status(error.status).json(error.field ? { error: error.message, field: error.field } : { error: error.message });
      return;
    }
    throw error;
  }
  res.status(201).json({ product: toProduct(row) });
});

productsRouter.patch("/:id", requireModule("quotation_sheets"), async (req, res) => {
  if (!isAdminRole(actor(res).role)) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "Invalid product" });
    return;
  }
  const parsed = productBodySchema.partial().safeParse(req.body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    fieldError(res, String(issue?.path[0] ?? "product"), issue?.message ?? "Invalid input");
    return;
  }
  const data = parsed.data;
  const user = actor(res);

  let row;
  try {
    row = await prisma.$transaction(async (tx) => {
      const authorized = await authorizeMutation(tx, { actorId: user.id, explicitEntityId: entityId(res), requiredModule: "quotation_sheets" });
      const existing = await authorizeProductTarget(tx, id, authorized.entityId);

      if (data.code && data.code !== existing.code) {
        const duplicate = await tx.product.findFirst({
          where: { entityId: authorized.entityId, code: data.code, id: { not: id } },
        });
        if (duplicate) {
          throw new MutationAuthorizationError("Product code already exists", 400, "code");
        }
      }

      return tx.product.update({
        where: { id },
        data: {
          ...(data.code !== undefined ? { code: data.code } : {}),
          ...(data.description !== undefined ? { description: data.description } : {}),
          ...(data.material !== undefined ? { material: data.material } : {}),
          ...(data.hsnCode !== undefined ? { hsnCode: data.hsnCode } : {}),
          ...(data.unit !== undefined ? { unit: data.unit } : {}),
          ...(data.prices !== undefined ? { prices: normalisePrices(data.prices) } : {}),
          ...(data.active !== undefined ? { active: data.active } : {}),
        },
      });
    });
  } catch (error) {
    if (error instanceof MutationAuthorizationError) {
      res.status(error.status).json(error.field ? { error: error.message, field: error.field } : { error: error.message });
      return;
    }
    throw error;
  }
  res.json({ product: toProduct(row) });
});

productsRouter.delete("/:id", requireModule("quotation_sheets"), async (req, res) => {
  if (!isAdminRole(actor(res).role)) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "Invalid product" });
    return;
  }
  const user = actor(res);
  try {
    await prisma.$transaction(async (tx) => {
      const authorized = await authorizeMutation(tx, { actorId: user.id, explicitEntityId: entityId(res), requiredModule: "quotation_sheets" });
      await authorizeProductTarget(tx, id, authorized.entityId);
      await tx.product.update({ where: { id }, data: { active: false } });
    });
  } catch (error) {
    if (error instanceof MutationAuthorizationError) {
      res.status(error.status).json({ error: error.message });
      return;
    }
    throw error;
  }
  res.json({ ok: true });
});

import { Router } from "express";
import { z } from "zod";
import type { PublicUser } from "@testron/shared";
import { isAdminRole } from "@testron/shared";
import { fieldError } from "../lib/http.js";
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
  const existing = await prisma.product.findFirst({
    where: { entityId: entityId(res), code: data.code },
  });
  if (existing) {
    fieldError(res, "code", "Product code already exists");
    return;
  }
  const row = await prisma.product.create({
    data: {
      entityId: entityId(res),
      code: data.code,
      description: data.description,
      material: data.material ?? "",
      hsnCode: data.hsnCode ?? "",
      unit: data.unit ?? "pcs",
      prices: normalisePrices(data.prices),
      active: data.active ?? true,
    },
  });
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
  const existing = await prisma.product.findFirst({
    where: { id, entityId: entityId(res) },
  });
  if (!existing) {
    res.status(404).json({ error: "Product not found" });
    return;
  }
  const data = parsed.data;
  if (data.code && data.code !== existing.code) {
    const duplicate = await prisma.product.findFirst({
      where: { entityId: entityId(res), code: data.code, id: { not: id } },
    });
    if (duplicate) {
      fieldError(res, "code", "Product code already exists");
      return;
    }
  }
  const row = await prisma.product.update({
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
  const existing = await prisma.product.findFirst({
    where: { id, entityId: entityId(res) },
  });
  if (!existing) {
    res.status(404).json({ error: "Product not found" });
    return;
  }
  await prisma.product.update({
    where: { id },
    data: { active: false },
  });
  res.json({ ok: true });
});

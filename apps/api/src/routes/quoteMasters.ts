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
} from "@testron/shared/quotation";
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
  });
});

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

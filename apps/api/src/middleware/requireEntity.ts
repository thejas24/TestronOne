import type { PrismaClient } from "@prisma/client";
import type { Request, RequestHandler } from "express";
import type { PublicUser } from "@testron/shared";
import { prisma } from "../lib/prisma.js";

/**
 * CRM-P0-SEC (REQ-SEC-01/02/03, completion round — independent review corrections applied):
 * fresh, request-bound entity-grant resolution. Every entity-scoped business request MUST
 * declare its intended entity explicitly (query parameter `entityId`); there is NO session
 * fallback for a business operation. `req.session.activeEntityId` remains meaningful only for
 * initial UI selection (`PATCH /api/auth/entity`, `GET /api/auth/me`) — routes that go through
 * this middleware never read it as an authority.
 *
 * `client` defaults to the global Prisma singleton for a standalone request-time check, but a
 * caller inside a `prisma.$transaction` callback MUST pass the transaction client `tx` so the
 * grant re-read is actually part of the same transaction as the protected write (this was the
 * independent review's critical finding: the first implementation accepted a transaction
 * client's callback but queried through the global client regardless, so the "transaction-
 * scoped" re-check was not transaction-scoped at all).
 */
export type EntityResolution =
  | { ok: true; entityId: number }
  | { ok: false; status: number; error: string };

export type EntityAccessClient = Pick<PrismaClient, "userEntityAccess">;

export async function resolveEntityContext(
  userId: number,
  explicitEntityId: number,
  client: EntityAccessClient = prisma,
): Promise<EntityResolution> {
  const grants = await client.userEntityAccess.findMany({
    where: { userId },
    orderBy: { entityId: "asc" },
    select: { entityId: true, entity: { select: { active: true } } },
  });

  if (grants.length === 0) {
    return { ok: false, status: 403, error: "No entity access configured" };
  }

  const grantedIds = grants.map((grant) => grant.entityId);
  const activeGrantedIds = grants.filter((grant) => grant.entity.active).map((grant) => grant.entityId);

  if (activeGrantedIds.includes(explicitEntityId)) {
    return { ok: true, entityId: explicitEntityId };
  }
  if (grantedIds.includes(explicitEntityId)) {
    return { ok: false, status: 403, error: "This entity is no longer active. Select another entity to continue." };
  }
  return { ok: false, status: 403, error: "You do not have access to the requested entity." };
}

/**
 * Canonical strict validation for a request-supplied entity identifier (REQ-SEC-01, independent
 * review correction item 3). Accepts only one unambiguous positive safe-integer value, in its
 * plain decimal string form. Rejects: missing, empty/whitespace, duplicated (array), negative,
 * zero, decimal, exponential/alternate notation, out-of-range, and non-string/non-number input.
 */
export type EntityIdValidation =
  | { ok: true; entityId: number }
  | { ok: false; reason: "missing" | "malformed" };

const CANONICAL_POSITIVE_INTEGER = /^[1-9][0-9]*$/;

export function validateEntityIdParam(raw: unknown): EntityIdValidation {
  if (raw === undefined || raw === null) {
    return { ok: false, reason: "missing" };
  }
  // A repeated query parameter (?entityId=1&entityId=2) arrives as an array — ambiguous, reject.
  if (Array.isArray(raw)) {
    return { ok: false, reason: "malformed" };
  }
  if (typeof raw !== "string") {
    // Any non-string query value (e.g. a parsed object from a malformed bracket syntax) is
    // likewise ambiguous/non-canonical.
    return { ok: false, reason: "malformed" };
  }
  if (raw === "" || raw.trim() !== raw) {
    return { ok: false, reason: "malformed" };
  }
  if (!CANONICAL_POSITIVE_INTEGER.test(raw)) {
    // Rejects: "0", negative signs, decimals, "1e3"/"0x1" exponential/alternate notation,
    // leading zeros ("01"), leading "+", and any non-digit character.
    return { ok: false, reason: "malformed" };
  }
  const parsed = Number(raw);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    return { ok: false, reason: "malformed" };
  }
  return { ok: true, entityId: parsed };
}

export const requireEntity: RequestHandler = async (req, res, next) => {
  const user = res.locals.user as PublicUser | undefined;
  if (!user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const validation = validateEntityIdParam(req.query.entityId);
  if (!validation.ok) {
    res.status(validation.reason === "missing" ? 400 : 400).json({
      error:
        validation.reason === "missing"
          ? "An explicit entityId is required for this operation."
          : "Invalid entity identifier",
    });
    return;
  }

  const resolution = await resolveEntityContext(user.id, validation.entityId);
  if (!resolution.ok) {
    res.status(resolution.status).json({ error: resolution.error });
    return;
  }

  res.locals.entityId = resolution.entityId;
  next();
};

/** Used only by `PATCH /api/auth/entity` (initial/UI entity selection) and `GET /api/auth/me` —
 * NOT by any entity-scoped business route. Session state here is a UI preference, never an
 * authorization target for a business operation. Kept as a separate, clearly-named export so
 * no business route can reach for it by mistake. */
export function readSessionPreferredEntityId(req: Request): number | undefined {
  return req.session.activeEntityId;
}

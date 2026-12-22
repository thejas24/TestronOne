import bcrypt from "bcryptjs";
import type { Prisma } from "@prisma/client";
import { Router } from "express";
import type { PublicUser } from "@testron/shared";
import { ROLES } from "@testron/shared";
import { z } from "zod";
import { fieldError } from "../lib/http.js";
import { applyAdminTierChange, wouldRemoveLastAdmin, wouldRemoveLastSuperAdmin } from "../lib/lastAdmin.js";
import { prisma } from "../lib/prisma.js";
import { getFallbackEntityId } from "../lib/entity.js";
import { countOpenLeadsForOwner, reassignOpenLeads } from "../lib/leadOwnerReassign.js";
import { invalidateUserSessions } from "../lib/invalidateUserSessions.js";
import { StaleActorAuthorizationError } from "../lib/staleActorAuthorization.js";
import { authorizeGlobalMutation, MutationAuthorizationError } from "../lib/mutationAuthorization.js";
import { toManagedUser, asRole } from "../lib/publicUser.js";
import { defaultModulesForRole, grantAllEntityAccess, grantModules, syncModuleGrantsForRole } from "../lib/userPermissions.js";
import { generateTemporaryPassword } from "../lib/temporaryPassword.js";
import { denyUserAccess, roleAssignableBy } from "../lib/userScope.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireModule } from "../middleware/requireModule.js";
import { requireFreshPassword } from "../middleware/requireFreshPassword.js";
import { requireRole } from "../middleware/requireRole.js";

export const usersRouter = Router();

class AdminTierGuardRejected extends Error {}

usersRouter.use(
  requireAuth,
  requireFreshPassword,
  requireRole("admin", "super_admin"),
  requireModule("users"),
);

const roleSchema = z.enum(ROLES);

function actorIsAdminOnly(actor: PublicUser) {
  return actor.role === "admin";
}

// SPEC-0002-ADD-003: refusals from denyUserAccess map to 404 (not visible) or 403.
function sendDenied(res: import("express").Response, denial: "notfound" | "forbidden") {
  if (denial === "notfound") res.status(404).json({ error: "User not found" });
  else res.status(403).json({ error: "Forbidden" });
}

const createSchema = z
  .object({
    name: z.string().trim().min(1).max(255),
    email: z.string().trim().email().max(255),
    role: roleSchema,
  })
  .strict();

const updateSchema = z
  .object({
    name: z.string().trim().min(1).max(255),
    email: z.string().trim().email().max(255),
    role: roleSchema,
    active: z.boolean(),
    resetPassword: z.boolean().optional(),
    password: z.string().min(8).optional().or(z.literal("")),
    passwordConfirm: z.string().optional().or(z.literal("")),
  })
  .superRefine((data, ctx) => {
    const password = data.password ?? "";
    const confirm = data.passwordConfirm ?? "";
    if (password && password !== confirm) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Passwords do not match",
        path: ["passwordConfirm"],
      });
    }
  });

usersRouter.get("/", async (req, res) => {
  const actor = res.locals.user as PublicUser;
  let where: Prisma.UserWhereInput | undefined;
  if (actorIsAdminOnly(actor)) {
    // G2: an Admin sees only users who share an entity with the Admin (plus self), never Super Admins.
    const mine = await prisma.userEntityAccess.findMany({ where: { userId: actor.id }, select: { entityId: true } });
    where = {
      NOT: { role: "super_admin" },
      OR: [{ id: actor.id }, { entityAccess: { some: { entityId: { in: mine.map((row) => row.entityId) } } } }],
    };
  }
  const users = await prisma.user.findMany({ where, orderBy: { name: "asc" } });
  res.json({ users: users.map(toManagedUser) });
});

usersRouter.post("/", async (req, res) => {
  const actor = res.locals.user as PublicUser;
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    fieldError(res, String(issue?.path[0] ?? "name"), issue?.message ?? "Invalid input");
    return;
  }

  const email = parsed.data.email.toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    fieldError(res, "email", "Email is already in use");
    return;
  }

  if (!roleAssignableBy(actor.role, parsed.data.role)) {
    fieldError(res, "role", "You cannot create an account with this role.");
    return;
  }

  const temporaryPassword = generateTemporaryPassword();
  const passwordHash = await bcrypt.hash(temporaryPassword, 12);
  const fallbackId = await getFallbackEntityId();

  let user;
  try {
    user = await prisma.$transaction(async (tx) => {
      // SEC-D: creation had no fresh re-check inside its transaction — an admin demoted to a
      // non-admin role, or specifically one who lost admin-tier eligibility, between this
      // request's initial requireRole check and this write would otherwise still have the
      // account created with whatever role the stale actor was permitted to assign.
      const freshActor = await authorizeGlobalMutation(tx, { actorId: actor.id, allowedRoles: ["admin", "super_admin"], requiredModule: "users" });
      if (!roleAssignableBy(freshActor.role, parsed.data.role)) {
        throw new StaleActorAuthorizationError();
      }

      const created = await tx.user.create({
        data: {
          name: parsed.data.name,
          email,
          password: passwordHash,
          role: parsed.data.role,
          active: true,
          mustChangePassword: true,
        },
      });

      const role = asRole(created);
      if (role === "admin" || role === "sales") {
        await tx.userEntityAccess.create({ data: { userId: created.id, entityId: fallbackId } });
        const modules = defaultModulesForRole(role);
        if (modules) {
          await grantModules(created.id, modules, tx);
        }
      } else if (role === "super_admin") {
        await grantAllEntityAccess(created.id, tx);
      }

      return created;
    });
  } catch (cause) {
    if (cause instanceof MutationAuthorizationError) {
      res.status(cause.status).json({ error: cause.message });
      return;
    }
    if (cause instanceof StaleActorAuthorizationError) {
      res.status(403).json({ error: "Your access changed while this action was in progress. Refresh and try again." });
      return;
    }
    throw cause;
  }

  // The temporary password is returned once, here only; it is never logged or stored in clear.
  res.set("Cache-Control", "no-store");
  res.status(201).json({ user: toManagedUser(user), temporaryPassword });
});

const deactivateSchema = z
  .object({
    reassignLeadsTo: z.number().int().positive().optional(),
  })
  .strict();

usersRouter.get("/:id/open-leads", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "Invalid user" });
    return;
  }
  const actor = res.locals.user as PublicUser;
  const subject = await prisma.user.findUnique({ where: { id } });
  if (!subject) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  const denial = await denyUserAccess(prisma, actor, subject, "view");
  if (denial) {
    sendDenied(res, denial);
    return;
  }
  const count = await countOpenLeadsForOwner(id);
  res.json({ count });
});

usersRouter.get("/:id", async (req, res) => {
  const actor = res.locals.user as PublicUser;
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "Invalid user" });
    return;
  }

  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const denial = await denyUserAccess(prisma, actor, user, "view");
  if (denial) {
    sendDenied(res, denial);
    return;
  }

  res.json({ user: toManagedUser(user) });
});

usersRouter.patch("/:id/active", async (req, res) => {
  const actor = res.locals.user as PublicUser;
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "Invalid user" });
    return;
  }

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const denial = await denyUserAccess(prisma, actor, target, "manage");
  if (denial) {
    sendDenied(res, denial);
    return;
  }

  if (target.id === actor.id) {
    fieldError(res, "active", "You cannot deactivate your own account.");
    return;
  }

  const nextActive = !target.active;
  if (
    await wouldRemoveLastAdmin({
      targetRole: target.role,
      nextRole: target.role,
      nextActive,
    })
  ) {
    fieldError(res, "active", "Cannot remove the last active admin.");
    return;
  }

  if (
    await wouldRemoveLastSuperAdmin({
      targetRole: target.role,
      nextRole: target.role,
      nextActive,
    })
  ) {
    fieldError(res, "active", "Cannot remove the last active Super Admin.");
    return;
  }

  let reassignLeadsTo: number | undefined;
  let openCount = 0;
  if (!nextActive) {
    const parsed = deactivateSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      fieldError(res, String(issue?.path[0] ?? "reassignLeadsTo"), issue?.message ?? "Invalid input");
      return;
    }
    openCount = await countOpenLeadsForOwner(id);
    if (openCount > 0 && !parsed.data.reassignLeadsTo) {
      fieldError(
        res,
        "reassignLeadsTo",
        `This user owns ${openCount} open lead(s). Select someone to reassign them to.`,
      );
      return;
    }
    reassignLeadsTo = parsed.data.reassignLeadsTo;
  }

  // Sprint 0.2C.1 — the admin-tier atomic guard and the lead reassignment it may require
  // must succeed or fail together: a request the guard rejects (e.g. it lost the P0-003
  // concurrency race) must not have already reassigned the target's leads, and a reassignment
  // failure must not leave the target deactivated with no record of why its leads weren't moved.
  // Running both as one $transaction makes the admin-tier UPDATE's row lock the transaction's
  // first write (same atomicity this already relied on outside a transaction), and a thrown
  // error from either step rolls back both.
  try {
    await prisma.$transaction(async (tx) => {
      // Sprint 0.2E.3: re-validate the acting user's own authorization inside the same
      // transaction, immediately before the write — the actor's role/active status was only
      // checked once, at the start of this request (requireAuth/requireRole), and this request
      // may have been in flight for a while (lead-reassignment lookups, validation) before
      // reaching this point.
      const freshActor = await authorizeGlobalMutation(tx, { actorId: actor.id, allowedRoles: ["admin", "super_admin"], requiredModule: "users" });
      if (await denyUserAccess(tx, freshActor, target, "manage")) {
        throw new StaleActorAuthorizationError();
      }

      const applied = await applyAdminTierChange(target.id, target.role, nextActive, tx);
      if (!applied) {
        throw new AdminTierGuardRejected();
      }
      if (!nextActive && openCount > 0 && reassignLeadsTo) {
        await reassignOpenLeads(id, reassignLeadsTo, actor.id, tx);
      }
    });
  } catch (cause) {
    if (cause instanceof AdminTierGuardRejected) {
      const message =
        target.role === "super_admin"
          ? "Cannot remove the last active Super Admin."
          : "Cannot remove the last active admin.";
      fieldError(res, "active", message);
      return;
    }
    if (cause instanceof StaleActorAuthorizationError) {
      res.status(403).json({ error: "Your access changed while this action was in progress. Refresh and try again." });
      return;
    }
    if (cause instanceof MutationAuthorizationError) {
      res.status(cause.status).json({ error: cause.message });
      return;
    }
    fieldError(
      res,
      "reassignLeadsTo",
      cause instanceof Error ? cause.message : "Could not reassign leads",
    );
    return;
  }

  const user = await prisma.user.findUniqueOrThrow({ where: { id } });

  if (!nextActive) {
    await invalidateUserSessions(id);
  }

  res.json({ user: toManagedUser(user) });
});

usersRouter.patch("/:id", async (req, res) => {
  const actor = res.locals.user as PublicUser;
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "Invalid user" });
    return;
  }

  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    fieldError(res, String(issue?.path[0] ?? "name"), issue?.message ?? "Invalid input");
    return;
  }

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const denial = await denyUserAccess(prisma, actor, target, "manage");
  if (denial) {
    sendDenied(res, denial);
    return;
  }

  if (!roleAssignableBy(actor.role, parsed.data.role)) {
    fieldError(res, "role", "You cannot assign this role.");
    return;
  }

  const email = parsed.data.email.toLowerCase();
  const taken = await prisma.user.findFirst({ where: { email, NOT: { id } } });
  if (taken) {
    fieldError(res, "email", "Email is already in use");
    return;
  }

  if (target.id === actor.id && !parsed.data.active) {
    fieldError(res, "active", "You cannot deactivate your own account.");
    return;
  }

  if (target.id === actor.id && parsed.data.role !== target.role) {
    fieldError(res, "role", "You cannot change your own role.");
    return;
  }

  if (
    await wouldRemoveLastAdmin({
      targetRole: target.role,
      nextRole: parsed.data.role,
      nextActive: parsed.data.active,
    })
  ) {
    const field = parsed.data.role !== "admin" ? "role" : "active";
    fieldError(res, field, "Cannot remove the last active admin.");
    return;
  }

  if (
    await wouldRemoveLastSuperAdmin({
      targetRole: target.role,
      nextRole: parsed.data.role,
      nextActive: parsed.data.active,
    })
  ) {
    const field = parsed.data.role !== "super_admin" ? "role" : "active";
    fieldError(res, field, "Cannot remove the last active Super Admin.");
    return;
  }

  // Sprint 0.2E.3A: resolve the deactivation-reassignment target before entering the atomic
  // transaction below, the same way PATCH /:id/active already does — reassignOpenLeads must
  // run inside the same transaction as applyAdminTierChange, not after it, or a reassignment
  // failure leaves an already-committed role/active change with no record of why the open
  // leads weren't moved (the partial-update gap identified in the Sprint 0.2E.3 closure review).
  const isDeactivating = !parsed.data.active && target.active;
  let reassignLeadsTo: number | undefined;
  let openCount = 0;
  if (isDeactivating) {
    openCount = await countOpenLeadsForOwner(id);
    if (openCount > 0) {
      const reassignRaw = req.body?.reassignLeadsTo;
      const parsedReassign = typeof reassignRaw === "number" ? reassignRaw : Number(reassignRaw);
      if (!Number.isInteger(parsedReassign)) {
        fieldError(
          res,
          "reassignLeadsTo",
          `This user owns ${openCount} open lead(s). Select someone to reassign them to.`,
        );
        return;
      }
      reassignLeadsTo = parsedReassign;
    }
  }

  // Authoritative, concurrency-safe gate: the pre-checks above give a fast, friendly error in
  // the common case, but the actual decision is this single atomic UPDATE (role+active
  // together), which re-evaluates the invariant against the live row count as part of one SQL
  // statement. Sprint 0.2E.3A: every related business-data write for this operation — the
  // reassignment, module-grant sync, entity-access sync and profile update — now runs inside
  // this same transaction, so a failure anywhere in it rolls back all of them together.
  // G3: a reset generates a temporary password server-side and forces a change at next login.
  const generatedPassword = parsed.data.resetPassword ? generateTemporaryPassword() : undefined;
  const password = generatedPassword ?? parsed.data.password?.trim();
  const nextRole = asRole({ ...target, role: parsed.data.role });
  let user;
  try {
    user = await prisma.$transaction(async (tx) => {
      const freshActor = await authorizeGlobalMutation(tx, { actorId: actor.id, allowedRoles: ["admin", "super_admin"], requiredModule: "users" });
      if ((await denyUserAccess(tx, freshActor, target, "manage")) || !roleAssignableBy(freshActor.role, parsed.data.role)) {
        throw new StaleActorAuthorizationError();
      }

      const applied = await applyAdminTierChange(target.id, parsed.data.role, parsed.data.active, tx);
      if (!applied) {
        throw new AdminTierGuardRejected();
      }
      if (isDeactivating && openCount > 0 && reassignLeadsTo) {
        await reassignOpenLeads(id, reassignLeadsTo, actor.id, tx);
      }

      if (parsed.data.role !== target.role) {
        await syncModuleGrantsForRole(id, nextRole, tx);
        if (nextRole === "super_admin") {
          await grantAllEntityAccess(id, tx);
        }
      }

      return tx.user.update({
        where: { id },
        data: {
          name: parsed.data.name,
          email,
          ...(password
            ? { password: await bcrypt.hash(password, 12), mustChangePassword: target.id !== actor.id }
            : {}),
        },
      });
    });
  } catch (cause) {
    if (cause instanceof StaleActorAuthorizationError) {
      res.status(403).json({ error: "Your access changed while this action was in progress. Refresh and try again." });
      return;
    }
    if (cause instanceof AdminTierGuardRejected) {
      const field = target.role === "super_admin" ? "role" : target.role === "admin" ? "role" : "active";
      const message =
        target.role === "super_admin"
          ? "Cannot remove the last active Super Admin."
          : "Cannot remove the last active admin.";
      fieldError(res, parsed.data.role !== target.role ? field : "active", message);
      return;
    }
    if (cause instanceof MutationAuthorizationError) {
      res.status(cause.status).json({ error: cause.message });
      return;
    }
    fieldError(
      res,
      "reassignLeadsTo",
      cause instanceof Error ? cause.message : "Could not reassign leads",
    );
    return;
  }

  // Post-commit only: session invalidation must never run unless the transaction above
  // actually committed.
  if (password || isDeactivating) {
    await invalidateUserSessions(id);
  }

  if (generatedPassword) res.set("Cache-Control", "no-store");
  res.json({ user: toManagedUser(user), ...(generatedPassword ? { temporaryPassword: generatedPassword } : {}) });
});

import type { Prisma } from "@prisma/client";
import { APP_MODULES, isAppModule, isSuperAdminOnlyModule, type AppModule } from "@testron/shared";
import { MutationAuthorizationError, authorizeGlobalMutation } from "./mutationAuthorization.js";
import { asRole } from "./publicUser.js";

/**
 * SPEC-0002-ADD-001: delegated permission management.
 * Super Admin: entities + any module. Admin: modules only, only modules the Admin personally
 * holds, never users / masters / quotation_sheets, never for Admin or Super Admin accounts,
 * never for oneself, and only for users who share an entity with the Admin. Every change writes
 * PermissionAuditLog rows inside the same transaction. All reads here go through `tx`.
 */
export const ADMIN_NON_DELEGABLE_MODULES: readonly AppModule[] = ["users", "masters", "quotation_sheets"];
const SENSITIVE_MODULES: readonly AppModule[] = ["users", "masters", "quotation_sheets"];

export function isModuleDelegableByAdmin(module: AppModule): boolean {
  return !ADMIN_NON_DELEGABLE_MODULES.includes(module) && !isSuperAdminOnlyModule(module);
}

export interface DelegatedUpdateInput {
  actorId: number;
  targetUserId: number;
  entityIds: number[];
  modules: AppModule[];
  reason?: string;
}

export async function applyDelegatedPermissionUpdate(tx: Prisma.TransactionClient, input: DelegatedUpdateInput) {
  const actor = await authorizeGlobalMutation(tx, {
    actorId: input.actorId,
    allowedRoles: ["admin", "super_admin"],
    requiredModule: "users",
  });
  if (actor.id === input.targetUserId) {
    throw new MutationAuthorizationError("You cannot change your own permissions.", 403);
  }
  const target = await tx.user.findUnique({ where: { id: input.targetUserId } });
  if (!target) throw new MutationAuthorizationError("User not found", 404);
  const targetRole = asRole(target);
  const isSuper = actor.role === "super_admin";

  const activeEntities = await tx.entity.findMany({ where: { active: true }, select: { id: true, code: true } });
  const codeById = new Map(activeEntities.map((e) => [e.id, e.code]));
  const targetAccess = await tx.userEntityAccess.findMany({ where: { userId: target.id }, select: { entityId: true } });
  const currentEntities = new Set(targetAccess.map((r) => r.entityId));
  const targetGrants = await tx.userModuleGrant.findMany({ where: { userId: target.id }, select: { module: true } });
  const currentModules = new Set<AppModule>(
    targetRole === "super_admin" ? [...APP_MODULES] : targetGrants.map((g) => g.module).filter(isAppModule),
  );

  const newEntities = new Set(input.entityIds);
  const newModules = new Set<AppModule>(targetRole === "super_admin" ? [...APP_MODULES] : input.modules);

  if (!isSuper) {
    // Admin tier: delegation limits (rules 002 and 003). Existence is hidden from users outside
    // the Admin's entities by answering 404.
    const actorAccess = await tx.userEntityAccess.findMany({ where: { userId: actor.id }, select: { entityId: true } });
    const actorEntityIds = new Set(actorAccess.map((r) => r.entityId).filter((id) => codeById.has(id)));
    if (![...currentEntities].some((id) => actorEntityIds.has(id))) {
      throw new MutationAuthorizationError("User not found", 404);
    }
    if (targetRole === "admin" || targetRole === "super_admin") {
      throw new MutationAuthorizationError("Only a Super Admin can change an Admin or Super Admin account.", 403);
    }
    const sameEntities =
      newEntities.size === currentEntities.size && [...newEntities].every((id) => currentEntities.has(id));
    if (!sameEntities) {
      throw new MutationAuthorizationError("Only a Super Admin can change entity access.", 403, "entityIds");
    }
    const actorGrants = await tx.userModuleGrant.findMany({ where: { userId: actor.id }, select: { module: true } });
    const actorModules = new Set(actorGrants.map((g) => g.module));
    const changed = [...newModules].filter((m) => !currentModules.has(m)).concat([...currentModules].filter((m) => !newModules.has(m)));
    for (const module of changed) {
      if (!isModuleDelegableByAdmin(module) || !actorModules.has(module)) {
        throw new MutationAuthorizationError(`You cannot grant or remove the "${module}" module.`, 403, "modules");
      }
    }
  } else {
    if (newEntities.size === 0) {
      throw new MutationAuthorizationError("At least one entity is required", 400, "entityIds");
    }
    for (const id of newEntities) {
      if (!codeById.has(id)) throw new MutationAuthorizationError("Invalid entity", 400, "entityIds");
    }
  }

  const rows: Prisma.PermissionAuditLogCreateManyInput[] = [];
  const base = { actorUserId: actor.id, targetUserId: target.id, reason: input.reason ?? null };
  for (const id of newEntities) {
    if (!currentEntities.has(id)) {
      rows.push({ ...base, entityId: id, scope: "entity", action: "grant", subject: codeById.get(id) ?? String(id), previousValue: { granted: false }, newValue: { granted: true } });
    }
  }
  for (const id of currentEntities) {
    if (!newEntities.has(id)) {
      rows.push({ ...base, entityId: id, scope: "entity", action: "revoke", subject: codeById.get(id) ?? String(id), previousValue: { granted: true }, newValue: { granted: false } });
    }
  }
  for (const module of newModules) {
    if (!currentModules.has(module)) {
      rows.push({ ...base, entityId: null, scope: "module", action: "grant", subject: module, previousValue: { granted: false }, newValue: { granted: true } });
    }
  }
  for (const module of currentModules) {
    if (!newModules.has(module)) {
      rows.push({ ...base, entityId: null, scope: "module", action: "revoke", subject: module, previousValue: { granted: true }, newValue: { granted: false } });
    }
  }
  if (rows.length === 0) return { changed: false };

  const sensitive =
    rows.some((r) => r.scope === "entity") || rows.some((r) => r.scope === "module" && SENSITIVE_MODULES.includes(r.subject as AppModule));
  if (sensitive && !(input.reason && input.reason.trim().length >= 3)) {
    throw new MutationAuthorizationError("A reason (at least 3 characters) is required for this change.", 400, "reason");
  }

  if (isSuper) {
    await tx.userEntityAccess.deleteMany({ where: { userId: target.id, entityId: { notIn: [...newEntities] } } });
    for (const entityId of newEntities) {
      await tx.userEntityAccess.upsert({
        where: { userId_entityId: { userId: target.id, entityId } },
        create: { userId: target.id, entityId },
        update: {},
      });
    }
  }
  if (targetRole !== "super_admin") {
    await tx.userModuleGrant.deleteMany({ where: { userId: target.id, module: { notIn: [...newModules] } } });
    for (const module of newModules) {
      await tx.userModuleGrant.upsert({
        where: { userId_module: { userId: target.id, module } },
        create: { userId: target.id, module },
        update: {},
      });
    }
  }
  await tx.permissionAuditLog.createMany({ data: rows });
  return { changed: true };
}

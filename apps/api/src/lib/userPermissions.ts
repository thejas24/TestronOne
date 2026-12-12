import type { Prisma, PrismaClient, User } from "@prisma/client";
import {
  APP_MODULES,
  type AppModule,
  type EntityCode,
  type EntitySummary,
  type Role,
  isAppModule,
  isEntityCode,
  isSuperAdminOnlyModule,
} from "@testron/shared";
import { prisma } from "./prisma.js";
import { asRole } from "./publicUser.js";

export type PermissionUserRow = {
  id: number;
  name: string;
  email: string;
  role: Role;
  active: boolean;
  entityIds: number[];
  entities: EntitySummary[];
  modules: AppModule[];
};

export type PermissionUpdateInput = {
  entityIds: number[];
  modules: AppModule[];
};

export type PermissionValidationError = {
  field: string;
  message: string;
};

export function defaultModulesForRole(role: Role): AppModule[] | null {
  switch (role) {
    case "admin":
      return APP_MODULES.filter((module) => !isSuperAdminOnlyModule(module));
    case "sales":
      return ["dashboard", "leads", "reminders", "quotations"];
    case "billing":
      return [];
    case "super_admin":
      return null;
  }
}

export async function grantModules(
  userId: number,
  modules: AppModule[],
  client: Pick<PrismaClient, "userModuleGrant"> | Prisma.TransactionClient = prisma,
) {
  for (const module of modules) {
    await client.userModuleGrant.upsert({
      where: { userId_module: { userId, module } },
      create: { userId, module },
      update: {},
    });
  }
}

export async function grantAllEntityAccess(
  userId: number,
  client: Pick<PrismaClient, "entity" | "userEntityAccess"> | Prisma.TransactionClient = prisma,
) {
  const entities = await client.entity.findMany({
    where: { active: true },
    orderBy: { id: "asc" },
    select: { id: true },
  });
  for (const entity of entities) {
    await client.userEntityAccess.upsert({
      where: { userId_entityId: { userId, entityId: entity.id } },
      create: { userId, entityId: entity.id },
      update: {},
    });
  }
}

export async function syncModuleGrantsForRole(
  userId: number,
  role: Role,
  client: Pick<PrismaClient, "userModuleGrant"> | Prisma.TransactionClient = prisma,
) {
  await client.userModuleGrant.deleteMany({ where: { userId } });
  if (role === "super_admin") {
    return;
  }
  const modules = defaultModulesForRole(role);
  if (modules) {
    await grantModules(userId, modules, client);
  }
}

export async function validatePermissionUpdate(
  input: PermissionUpdateInput,
): Promise<PermissionValidationError | null> {
  const uniqueEntityIds = [...new Set(input.entityIds)];
  if (uniqueEntityIds.length !== input.entityIds.length) {
    return { field: "entityIds", message: "Duplicate entity ids" };
  }

  if (uniqueEntityIds.length === 0) {
    return { field: "entityIds", message: "At least one entity is required" };
  }

  const activeEntities = await prisma.entity.findMany({
    where: { active: true },
    select: { id: true },
  });
  const activeIds = new Set(activeEntities.map((row) => row.id));
  for (const id of uniqueEntityIds) {
    if (!activeIds.has(id)) {
      return { field: "entityIds", message: "Invalid entity" };
    }
  }

  for (const module of input.modules) {
    if (!isAppModule(module)) {
      return { field: "modules", message: "Invalid module" };
    }
  }

  return null;
}

type EntityAndAccessClient = Pick<PrismaClient, "entity" | "userEntityAccess"> | Prisma.TransactionClient;

export async function loadAllEntities(client: EntityAndAccessClient = prisma): Promise<EntitySummary[]> {
  const rows = await client.entity.findMany({
    where: { active: true },
    orderBy: { id: "asc" },
    select: { id: true, code: true, name: true },
  });
  return rows.map((row) => toEntitySummary(row));
}

/**
 * final-verification-correction item 6: accepts an optional transaction client so callers that
 * have already opened a mutation's own authorization transaction can re-check issuing-entity
 * eligibility fresh, through that same transaction, immediately before the write — rather than
 * only ever checking it against the global client before the transaction starts (which is what
 * every call site did before this correction; that pre-check is still useful as a cheap,
 * non-authoritative early rejection, but is no longer the only check).
 */
export async function loadIssuableEntities(
  user: { id: number; role: Role },
  client: EntityAndAccessClient = prisma,
): Promise<EntitySummary[]> {
  if (user.role === "super_admin") {
    return loadAllEntities(client);
  }

  // round-2 correction item 2: the super_admin path above goes through `loadAllEntities`,
  // which filters `where: { active: true }` — this ordinary-user path did not apply the same
  // filter, so a user's own grant on an entity that has since been deactivated would still be
  // listed as issuable, contrary to the existing entity-security policy (an inactive entity is
  // never a valid target for a new action; see `resolveEntityContext`'s own identical check).
  const access = await client.userEntityAccess.findMany({
    where: { userId: user.id, entity: { active: true } },
    orderBy: { entityId: "asc" },
    include: { entity: { select: { id: true, code: true, name: true } } },
  });
  return access.map((row) => toEntitySummary(row.entity));
}

export async function userMayIssueFromEntity(
  user: { id: number; role: Role },
  code: EntityCode,
  client: EntityAndAccessClient = prisma,
): Promise<boolean> {
  const entities = await loadIssuableEntities(user, client);
  return entities.some((row) => row.code === code);
}

export async function updateUserPermissions(userId: number, input: PermissionUpdateInput) {
  const uniqueEntityIds = [...new Set(input.entityIds)];
  const uniqueModules = [...new Set(input.modules)];

  await prisma.$transaction(async (tx) => {
    await tx.userEntityAccess.deleteMany({
      where: { userId, entityId: { notIn: uniqueEntityIds } },
    });
    for (const entityId of uniqueEntityIds) {
      await tx.userEntityAccess.upsert({
        where: { userId_entityId: { userId, entityId } },
        create: { userId, entityId },
        update: {},
      });
    }

    await tx.userModuleGrant.deleteMany({
      where: { userId, module: { notIn: uniqueModules } },
    });
    for (const module of uniqueModules) {
      await tx.userModuleGrant.upsert({
        where: { userId_module: { userId, module } },
        create: { userId, module },
        update: {},
      });
    }
  });
}

function toEntitySummary(entity: { id: number; code: string; name: string }): EntitySummary {
  if (!isEntityCode(entity.code)) {
    throw new Error(`Invalid entity code stored: ${entity.code}`);
  }
  return { id: entity.id, code: entity.code, name: entity.name };
}

export async function loadPermissionUserRow(user: User): Promise<PermissionUserRow> {
  const role = asRole(user);
  const entityAccess = await prisma.userEntityAccess.findMany({
    where: { userId: user.id },
    orderBy: { entityId: "asc" },
    include: { entity: { select: { id: true, code: true, name: true } } },
  });
  const moduleGrants = await prisma.userModuleGrant.findMany({
    where: { userId: user.id },
    select: { module: true },
  });

  const entities = entityAccess.map((row) => toEntitySummary(row.entity));
  const modules =
    role === "super_admin"
      ? [...APP_MODULES]
      : moduleGrants.map((row) => row.module).filter(isAppModule);

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role,
    active: user.active,
    entityIds: entityAccess.map((row) => row.entityId),
    entities,
    modules,
  };
}

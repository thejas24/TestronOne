import type { User } from "@prisma/client";
import { APP_MODULES, type SessionUser, isAppModule, isEntityCode } from "@testron/shared";
import { prisma } from "./prisma.js";
import { asRole, toPublicUser } from "./publicUser.js";

function mapEntityAccess(
  entityAccess: Array<{
    entityId: number;
    entity: { id: number; code: string; name: string; active: boolean };
  }>,
) {
  return entityAccess
    .filter((row) => row.entity.active)
    .map((row) => {
      if (!isEntityCode(row.entity.code)) {
        throw new Error(`Invalid entity code stored: ${row.entity.code}`);
      }
      return { id: row.entity.id, code: row.entity.code, name: row.entity.name };
    });
}

export async function toSessionUser(
  user: User,
  sessionActiveEntityId?: number,
): Promise<SessionUser> {
  const base = toPublicUser(user);
  const role = asRole(user);

  const entityAccess = await prisma.userEntityAccess.findMany({
    where: { userId: user.id },
    orderBy: { entityId: "asc" },
    include: { entity: { select: { id: true, code: true, name: true, active: true } } },
  });
  // Inactive entities are excluded from the switchable list and from default selection for
  // every role, including super_admin — a grant alone is not enough once the entity itself is
  // deactivated.
  const entities = mapEntityAccess(entityAccess);
  const activeGrantedIds = entities.map((entity) => entity.id);
  const canSwitchEntity = activeGrantedIds.length > 1;
  const activeEntityId =
    sessionActiveEntityId && activeGrantedIds.includes(sessionActiveEntityId)
      ? sessionActiveEntityId
      : activeGrantedIds[0];

  if (role === "super_admin") {
    return {
      ...base,
      modules: [...APP_MODULES],
      canSwitchEntity,
      activeEntityId,
      entities,
    };
  }

  const moduleGrants = await prisma.userModuleGrant.findMany({
    where: { userId: user.id },
    select: { module: true },
  });
  const modules = moduleGrants.map((row) => row.module).filter(isAppModule);

  return {
    ...base,
    modules,
    canSwitchEntity,
    ...(activeGrantedIds.length > 0 ? { activeEntityId, entities } : {}),
  };
}

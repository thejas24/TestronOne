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
  // Sprint 0.2E.2A: distinguish "no selection made yet" (sessionActiveEntityId undefined —
  // e.g. immediately after login) from "a selection was made but is no longer available"
  // (deactivated entity or revoked grant). Only the former falls back to the first granted
  // entity, which is normal initial selection. The latter must NOT display a different entity
  // as if it were already selected — matches requireEntity.ts's explicit-rejection behavior
  // (Sprint 0.2E.2) and the recovered frontend's existing guard, which already hides the
  // entity switcher and dashboard when activeEntityId is falsy rather than mis-displaying it.
  const activeEntityId = !sessionActiveEntityId
    ? activeGrantedIds[0]
    : activeGrantedIds.includes(sessionActiveEntityId)
      ? sessionActiveEntityId
      : undefined;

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

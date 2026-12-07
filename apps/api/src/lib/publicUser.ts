import type { User } from "@prisma/client";
import { type ManagedUser, type PublicUser, type Role, isRole } from "@testron/shared";

export function asRole(user: User): Role {
  if (!isRole(user.role)) {
    throw new Error(`Invalid role stored for user ${user.id}`);
  }
  return user.role;
}

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: asRole(user),
    jobTitle: user.jobTitle,
    mustChangePassword: user.mustChangePassword,
  };
}

export function toManagedUser(user: User): ManagedUser {
  return {
    ...toPublicUser(user),
    active: user.active,
  };
}


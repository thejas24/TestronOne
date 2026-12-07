import { prisma } from "./prisma.js";

async function activeAdminCount() {
  return prisma.user.count({ where: { role: "admin", active: true } });
}

async function activeSuperAdminCount() {
  return prisma.user.count({ where: { role: "super_admin", active: true } });
}

export async function wouldRemoveLastAdmin(options: {
  targetRole: string;
  nextRole: string;
  nextActive: boolean;
}) {
  const wouldRemoveAdmin =
    options.targetRole === "admin" && (options.nextRole !== "admin" || !options.nextActive);
  if (!wouldRemoveAdmin) {
    return false;
  }
  return (await activeAdminCount()) <= 1;
}

export async function wouldRemoveLastSuperAdmin(options: {
  targetRole: string;
  nextRole: string;
  nextActive: boolean;
}) {
  const wouldRemove =
    options.targetRole === "super_admin" &&
    (options.nextRole !== "super_admin" || !options.nextActive);
  if (!wouldRemove) {
    return false;
  }
  return (await activeSuperAdminCount()) <= 1;
}

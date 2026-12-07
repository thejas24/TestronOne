import { isRole } from "@testron/shared";
import { prisma } from "./prisma.js";
import { defaultModulesForRole, grantModules } from "./userPermissions.js";

export async function migrateModuleGrants() {
  const users = await prisma.user.findMany({
    select: {
      id: true,
      role: true,
      moduleGrants: { select: { module: true } },
    },
  });

  for (const user of users) {
    if (user.moduleGrants.length > 0) {
      continue;
    }
    const defaults = defaultModulesForRole(isRole(user.role) ? user.role : "billing");
    if (!defaults || defaults.length === 0) {
      continue;
    }
    await grantModules(user.id, defaults);
  }
}

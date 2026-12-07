import { prisma } from "./prisma.js";

/** Drop leftover grants after the company_settings module was removed. */
export async function migrateRemoveCompanySettingsModule() {
  const result = await prisma.userModuleGrant.deleteMany({
    where: { module: "company_settings" },
  });
  if (result.count > 0) {
    console.log(`Removed ${result.count} company_settings module grant(s)`);
  }
}

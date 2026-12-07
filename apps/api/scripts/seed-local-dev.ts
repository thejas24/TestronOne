import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { grantAllEntityAccess } from "../src/lib/userPermissions.js";

const prisma = new PrismaClient();

const LOCAL_ADMIN_EMAIL = "admin@local.test";
const LOCAL_ADMIN_PASSWORD = "LocalDev!2026";

async function main() {
  const passwordHash = await bcrypt.hash(LOCAL_ADMIN_PASSWORD, 12);

  // update: {} — never resets credentials or other fields on a user that already exists,
  // so LOCAL_ADMIN_PASSWORD only ever takes effect on first creation; it does not reflect
  // a password changed later through the application itself.
  const { id, email } = await prisma.user.upsert({
    where: { email: LOCAL_ADMIN_EMAIL },
    update: {},
    create: {
      name: "Local Admin",
      email: LOCAL_ADMIN_EMAIL,
      password: passwordHash,
      role: "super_admin",
      jobTitle: "Local Development",
      active: true,
      mustChangePassword: false,
    },
  });

  // Mirrors what routes/users.ts and migratePromoteSuperAdmins.ts already do for a real
  // super_admin: grant access to every currently-active entity. grantAllEntityAccess()
  // upserts with `update: {}`, so re-running this script never duplicates grants.
  await grantAllEntityAccess(id);

  console.log(`Synthetic local admin ready: ${email} (password set on first creation only; unchanged by later runs)`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

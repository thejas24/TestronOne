import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const LOCAL_ADMIN_EMAIL = "admin@local.test";
const LOCAL_ADMIN_PASSWORD = "LocalDev!2026";

async function main() {
  const passwordHash = await bcrypt.hash(LOCAL_ADMIN_PASSWORD, 12);

  await prisma.user.upsert({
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

  console.log(`Synthetic local admin ready: ${LOCAL_ADMIN_EMAIL} / ${LOCAL_ADMIN_PASSWORD}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { assertConnectedToLegacyActiveDevDatabase } from "../src/lib/devScriptDatabaseGuard.js";
import { grantAllEntityAccess } from "../src/lib/userPermissions.js";

const prisma = new PrismaClient();

const LOCAL_ADMIN_EMAIL = "admin@local.test";
const LOCAL_ADMIN_PASSWORD = "LocalDev!2026";

async function main() {
  // DB-C06 historical-bootstrap retirement (2026-12-14): this script is PERMANENTLY DISABLED.
  // It restored an obsolete, hardcoded default credential (`LOCAL_ADMIN_PASSWORD` below, visible
  // in source) into the preserved `A-LEGACY-ACTIVE` database — exactly the kind of silent
  // historical-password restoration DB-C06's own provisioning operation
  // (`src/lib/administratorProvisioning.ts`, `scripts/provision-administrator.cjs`) must not be
  // bypassed by. The function body below the `throw` is kept verbatim as historical reference
  // (it is correct, uncommitted-schema-safe code for its own era) but is unreachable — this
  // script can never again write a user or credential into any database. Use
  // `npm run provision:admin` (an interactive, hidden-password CLI) instead, against the real
  // owner-operated DB-C07 database once that phase exists; this script is never that database's
  // bootstrap path either.
  throw new Error(
    "seed-local-dev.ts is permanently disabled (DB-C06 historical-bootstrap retirement, 2026-12-14). " +
      "It is kept as inert historical reference only. Use the DB-C06 administrator-provisioning " +
      "CLI instead.",
  );
  // eslint-disable-next-line no-unreachable
  // DB-C02.4: this script previously had NO database-identity check at all — a stray
  // DATABASE_URL left in the environment from another suite (e.g. a security test) would
  // have silently upserted a synthetic admin into that database instead. Fail-closed before
  // any write, by PRAGMA identity, not by filename or NODE_ENV.
  await assertConnectedToLegacyActiveDevDatabase(prisma);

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

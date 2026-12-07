import { existsSync, writeFileSync } from "node:fs";
import { prisma } from "./prisma.js";
import { sqliteSidecarPath } from "./sqliteSidecar.js";
import { grantAllEntityAccess, syncModuleGrantsForRole } from "./userPermissions.js";

const FLAG = ".super-admin-promote-done";

function parsePromoteEmails(raw: string | undefined): string[] {
  if (!raw?.trim()) {
    return [];
  }
  return [
    ...new Set(
      raw
        .split(/[,;\s]+/)
        .map((email) => email.trim().toLowerCase())
        .filter(Boolean),
    ),
  ];
}

/**
 * One-shot: promote listed `admin` accounts to `super_admin` on first API boot after deploy.
 * Reads `SUPER_ADMIN_PROMOTE_EMAILS` (comma/space separated). Touches users and grants only.
 */
export async function migratePromoteSuperAdmins() {
  const flagPath = sqliteSidecarPath(FLAG);
  if (existsSync(flagPath)) {
    return;
  }

  const emails = parsePromoteEmails(process.env.SUPER_ADMIN_PROMOTE_EMAILS);
  if (emails.length === 0) {
    return;
  }

  let promoted = 0;
  for (const email of emails) {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, role: true, email: true },
    });
    if (!user) {
      console.warn(`Super admin promotion: no user for ${email}`);
      continue;
    }
    if (user.role === "super_admin") {
      continue;
    }
    if (user.role !== "admin") {
      console.warn(`Super admin promotion: skipping ${email} (role is ${user.role})`);
      continue;
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { role: "super_admin" },
    });
    await syncModuleGrantsForRole(user.id, "super_admin");
    await grantAllEntityAccess(user.id);
    promoted += 1;
    console.log(`Super admin promotion: promoted ${user.email}`);
  }

  writeFileSync(flagPath, "done\n");

  if (promoted === 0) {
    console.log("Super admin promotion: no admin accounts promoted (check SUPER_ADMIN_PROMOTE_EMAILS)");
  }
}

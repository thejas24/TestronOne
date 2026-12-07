import { config } from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { prisma } from "../lib/prisma.js";
import { sendFollowUpReminders } from "./sendFollowUpReminders.js";

const here = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(here, "../../.env") });

const dryRun = process.argv.includes("--dry-run");

try {
  await sendFollowUpReminders({ dryRun });
} finally {
  await prisma.$disconnect();
}

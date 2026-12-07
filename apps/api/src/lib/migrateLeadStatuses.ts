import { prisma } from "./prisma.js";

/** Map retired pipeline values onto the current stages. */
export async function migrateLeadStatuses() {
  await prisma.lead.updateMany({ where: { status: "qualified" }, data: { status: "quotation" } });
  await prisma.lead.updateMany({ where: { status: "customer" }, data: { status: "quotation" } });
}

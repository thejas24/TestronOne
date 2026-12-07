import { PrismaClient } from "@prisma/client";

export const prisma = new PrismaClient();

let ready: Promise<void> | null = null;

export async function ensurePrismaReady() {
  if (!ready) {
    ready = (async () => {
      await prisma.$queryRawUnsafe(`PRAGMA journal_mode = WAL`);
      await prisma.$queryRawUnsafe(`PRAGMA busy_timeout = 5000`);
    })();
  }
  await ready;
}

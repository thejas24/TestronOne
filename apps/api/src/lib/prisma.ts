import { PrismaClient } from "@prisma/client";

export const prisma = new PrismaClient();

let ready: Promise<void> | null = null;

export async function ensurePrismaReady() {
  if (!ready) {
    ready = (async () => {
      await prisma.$queryRawUnsafe(`PRAGMA journal_mode = WAL`);
      await prisma.$queryRawUnsafe(`PRAGMA busy_timeout = 5000`);
      // DB-C03 closure §6: foreign-key enforcement is per-connection in SQLite — the startup
      // gate's own throwaway verification client enabling it proves nothing about this shared
      // singleton, which every route and the session store actually use. Enable it here too.
      await prisma.$queryRawUnsafe(`PRAGMA foreign_keys = ON`);
    })();
  }
  await ready;
}

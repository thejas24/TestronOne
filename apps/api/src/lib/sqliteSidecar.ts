import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const prismaDir = resolve(dirname(fileURLToPath(import.meta.url)), "../../prisma");

/** Sidecar flag next to the SQLite file (same folder as `dev.sqlite`). */
export function sqliteSidecarPath(
  name: string,
  databaseUrl = process.env.DATABASE_URL ?? "file:./dev.sqlite",
): string {
  const raw = databaseUrl.replace(/^file:/, "");
  const dbPath = raw.startsWith("/") || /^[A-Za-z]:/.test(raw) ? raw : resolve(prismaDir, raw);
  return resolve(dirname(dbPath), name);
}

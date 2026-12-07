import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { APP_NAME } from "@testron/shared";
import { ensurePrismaReady, prisma } from "./prisma.js";

const startedAt = Date.now();

const apiPackage = JSON.parse(
  readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../../package.json"), "utf8"),
) as { version?: string };

export const API_VERSION = apiPackage.version ?? "0.0.0";

export type HealthStatus = {
  ok: boolean;
  app: string;
  version: string;
  uptimeSeconds: number;
  database: "ok" | "error";
};

export async function getHealthStatus(): Promise<HealthStatus> {
  const uptimeSeconds = Math.floor((Date.now() - startedAt) / 1000);
  let database: HealthStatus["database"] = "error";
  try {
    await ensurePrismaReady();
    await prisma.$queryRaw`SELECT 1`;
    database = "ok";
  } catch {
    database = "error";
  }
  return {
    ok: database === "ok",
    app: APP_NAME,
    version: API_VERSION,
    uptimeSeconds,
    database,
  };
}

import { config } from "dotenv";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { startReminderCron } from "./jobs/startReminderCron.js";
import { closeQuotationPdfBrowser, getQuotationPdfBrowser } from "./lib/quotationPdf/htmlRenderer.js";
import { migrateEntities } from "./lib/migrateEntities.js";
import { migrateLeadEntityFromCountry } from "./lib/migrateLeadEntities.js";
import { migrateModuleGrants } from "./lib/migrateModuleGrants.js";
import { migrateRemoveCompanySettingsModule } from "./lib/migrateRemoveCompanySettingsModule.js";
import { migrateLeadNumbers } from "./lib/migrateLeadNumbers.js";
import { migrateLeadOpens } from "./lib/migrateLeadOpens.js";
import { migrateLeadOutcomeTimestamps } from "./lib/migrateLeadOutcomeTimestamps.js";
import { migrateMoneyMinor } from "./lib/migrateMoneyMinor.js";
import { migrateLeadStatuses } from "./lib/migrateLeadStatuses.js";
import { migrateQuotationDrafts } from "./lib/migrateQuotationDrafts.js";
import { migrateQuotationWizardLayout } from "./lib/migrateQuotationWizardLayout.js";
import { migrateQuotationWizardSteps } from "./lib/migrateQuotationWizardSteps.js";
import { migratePromoteSuperAdmins } from "./lib/migratePromoteSuperAdmins.js";
import { migrateQuotationRevisionSnapshots } from "./lib/migrateQuotationRevisionSnapshots.js";
import { bootMigratorsEnabled } from "./lib/bootMigrators.js";
import { ensureEntities } from "./lib/entity.js";
import { ensurePrismaReady } from "./lib/prisma.js";

const here = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(here, "../.env") });

const sessionSecret = process.env.SESSION_SECRET?.trim();
if (!sessionSecret) {
  console.error("SESSION_SECRET is required. Copy apps/api/.env.example to apps/api/.env");
  process.exit(1);
}

const port = Number(process.env.PORT ?? 3001);
const webOrigin = process.env.WEB_ORIGIN ?? "http://localhost:5173";

const app = createApp({ webOrigin, sessionSecret });

await ensurePrismaReady();

// Entity id/code map is in-memory; warm it on every boot (quotation drafts need it even when migrators are skipped).
await ensureEntities();

// Boot migrators (idempotent; sidecar files prevent one-shot backfills from re-running).
// Set RUN_BOOT_MIGRATORS=true to force on production, or false to skip (default off in production).
if (bootMigratorsEnabled()) {
  await migrateLeadStatuses();
  await migrateLeadOpens();
  await migrateLeadOutcomeTimestamps();
  await migrateMoneyMinor();
  await migrateLeadNumbers();
  await migrateEntities();
  await migrateLeadEntityFromCountry();
  await migrateModuleGrants();
  await migrateRemoveCompanySettingsModule();
  await migrateQuotationDrafts();
  await migrateQuotationWizardLayout();
  await migrateQuotationWizardSteps();
  await migratePromoteSuperAdmins();
  await migrateQuotationRevisionSnapshots();
} else {
  console.log("Boot migrators skipped (RUN_BOOT_MIGRATORS=false or production default).");
}

const host = process.env.HOST ?? "127.0.0.1";

const server = app.listen(port, host, () => {
  console.log(`Testron API listening on http://${host}:${port}`);
  startReminderCron();

  if (process.env.QUOTATION_PDF_WARM_ON_BOOT?.trim().toLowerCase() === "true") {
    void getQuotationPdfBrowser()
      .then(() => console.log("Quotation PDF Chromium ready"))
      .catch((error) => {
        const message = error instanceof Error ? error.message : String(error);
        console.warn(`Quotation PDF Chromium warm-up failed: ${message}`);
      });
  }
});

server.on("error", (error: NodeJS.ErrnoException) => {
  if (error.code === "EADDRINUSE") {
    console.error(
      `Port ${port} is already in use. Stop the other npm run dev and try again.`,
    );
    process.exit(1);
  }
  throw error;
});

async function shutdown(signal: string) {
  console.log(`Received ${signal}, shutting down…`);
  server.close();
  await closeQuotationPdfBrowser();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

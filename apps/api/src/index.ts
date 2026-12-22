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
import { getFallbackEntity, refreshEntityCache } from "./lib/entity.js";
import { ensurePrismaReady, prisma } from "./lib/prisma.js";
import { StartupDatabaseRejected, runStartupDatabaseGate } from "./lib/startupDatabaseGate.js";
import { assertOpenedDatabaseIdentity } from "./lib/databasePathGuard.js";
import { setValidatedEnvironmentId } from "./lib/validatedEnvironment.js";
import { assertApprovedLoopbackHost, StartupHostRejected } from "./lib/startupHostGuard.js";

const here = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(here, "../.env") });

const sessionSecret = process.env.SESSION_SECRET?.trim();
if (!sessionSecret) {
  console.error("SESSION_SECRET is required. Copy apps/api/.env.example to apps/api/.env");
  process.exit(1);
}

// DB-C03 §5-7, §11: the one fail-closed gate ordinary startup must pass before anything opens a
// writable connection or an HTTP listener binds. Deliberately runs before `createApp`/
// `ensurePrismaReady`/`ensureEntities` below, which is itself the first point that would
// otherwise open a real connection to the database. On rejection: a sanitized, actionable error
// (never the raw underlying message, which could echo a path or query fragment back) is logged,
// the process exits nonzero, and nothing below this block — no app, no listener, no background
// job, no entity seed — ever runs.
let startupGateResult: { absolutePath: string; environmentId: string };
try {
  startupGateResult = await runStartupDatabaseGate();
} catch (error) {
  if (error instanceof StartupDatabaseRejected) {
    console.error(`Startup refused: the configured database failed authorization. ${error.message}`);
  } else {
    console.error("Startup refused: an unexpected error occurred while validating the configured database.");
  }
  process.exit(1);
}

// DB-C04 final evidence closure §3 — record the environment the gate above actually validated,
// so that mailer.ts's external-delivery authorization can be tied to this same validated
// identity rather than to any independently caller-settable environment variable.
setValidatedEnvironmentId(startupGateResult.environmentId);

const port = Number(process.env.PORT ?? 3001);
const webOrigin = process.env.WEB_ORIGIN ?? "http://localhost:5173";

const app = createApp({ webOrigin, sessionSecret, environmentId: startupGateResult.environmentId });

await ensurePrismaReady();

// DB-C03 closure §6: the startup gate verified a SEPARATE, now-disconnected Prisma client
// against the authorized database — that proves nothing about this shared singleton, which
// every route and the session store actually use for the life of the process. Verify it
// independently, against the exact same absolute path the gate already approved.
try {
  await assertOpenedDatabaseIdentity(
    (sql) => prisma.$queryRawUnsafe<Array<Record<string, unknown>>>(sql),
    startupGateResult.absolutePath,
  );
} catch (error) {
  console.error(
    `Startup refused: the shared application database connection does not match the authorized ` +
      `target. ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exit(1);
}

// DB-C03 closure §2: ordinary startup must not create or modify entities, administrators,
// entity configuration, or any other business record — that is DB-C05's own scope. Load the
// in-memory entity id/code cache read-only (refreshEntityCache never writes); if no entity
// configuration exists yet, fail closed rather than silently seeding default entities.
await refreshEntityCache();
if (!getFallbackEntity()) {
  console.error(
    "Startup refused: no entity configuration exists in the authorized database. Ordinary " +
      "startup never creates entities (that is DB-C05's own scope) — initialize entity " +
      "configuration explicitly before starting the application.",
  );
  process.exit(1);
}

// DB-C03 §8: automatic legacy boot-migrator execution is retired — bootMigratorsEnabled()
// always returns false now, regardless of RUN_BOOT_MIGRATORS or NODE_ENV (see
// src/lib/bootMigrators.ts's own comment). The individual migrate*.ts functions below are kept
// as historical reference/recovery source only; this block can no longer run them on ordinary
// startup in any configuration.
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
  console.log("Boot migrators skipped (retired from automatic startup — see bootMigrators.ts).");
}

let host: string;
try {
  host = assertApprovedLoopbackHost(process.env.HOST);
} catch (error) {
  console.error(
    `Startup refused: ${error instanceof StartupHostRejected ? error.message : "an unexpected error occurred while validating HOST."}`,
  );
  process.exit(1);
}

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
  // DB-C04 §3 preflight: a clean shutdown must release the shared Prisma connection too, not
  // only the HTTP listener and the PDF browser — this was missing before this round.
  await prisma.$disconnect();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

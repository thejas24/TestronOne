import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { defineConfig } from "vitest/config";

// Sprint 0.2A — isolated entity-security test run. Deliberately separate from
// vitest.config.ts: its own include glob, its own DATABASE_URL/UPLOAD_ROOT/SESSION_SECRET,
// never reads apps/api/.env. See security-tests/setup/dbGuard.ts for the runtime guard
// that aborts the whole run if the app's Prisma singleton is not actually connected to
// security.test.sqlite.
const SECURITY_TEST_DB_PATH = resolve(__dirname, "prisma", "security.test.sqlite");

export default defineConfig({
  esbuild: {
    jsx: "automatic",
  },
  test: {
    environment: "node",
    include: ["security-tests/**/*.test.ts"],
    setupFiles: ["security-tests/setup/globalSetup.ts"],
    pool: "forks",
    poolOptions: { forks: { singleFork: true } },
    env: {
      DATABASE_URL: `file:${SECURITY_TEST_DB_PATH}`,
      UPLOAD_ROOT: join(tmpdir(), "testron-security-test-uploads"),
      SESSION_SECRET: "security-test-only-session-secret",
      WEB_ORIGIN: "http://127.0.0.1:5173",
      NODE_ENV: "test",
      REMINDERS_EMAIL_ENABLED: "false",
      QUOTATION_RELEASE_EMAIL_ENABLED: "false",
      ENQUIRY_NOTIFY_EMAIL_ENABLED: "false",
      QUOTATION_PDF_WARM_ON_BOOT: "false",
      RUN_BOOT_MIGRATORS: "false",
    },
  },
});

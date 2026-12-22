#!/usr/bin/env node
// DB-C04 suite integration — single CLI entry point for every database-backed suite now run
// through the common run-owned lifecycle. `npm run test:dbb` etc. now call
// `node scripts/run-suite.cjs <name>` instead of their own `recreate-db-*.cjs && vitest run`
// chain. Adding a new integrated suite means adding one entry here, not a new script file.
"use strict";

const { runSuiteWithOwnedEnvironment } = require("./lib/runSuiteWithOwnedEnvironment.cjs");

const COMMON_DISABLED_INTEGRATIONS_ENV = {
  REMINDERS_EMAIL_ENABLED: "false",
  QUOTATION_RELEASE_EMAIL_ENABLED: "false",
  ENQUIRY_NOTIFY_EMAIL_ENABLED: "false",
  QUOTATION_PDF_WARM_ON_BOOT: "false",
  RUN_BOOT_MIGRATORS: "false",
};

const SUITES = {
  dbb: {
    suite: "dbb",
    vitestConfig: "vitest.dbb.config.ts",
    extraEnv: {
      ...COMMON_DISABLED_INTEGRATIONS_ENV,
      SESSION_SECRET: "db-b-test-only-session-secret",
      WEB_ORIGIN: "http://127.0.0.1:5173",
      ENQUIRY_SECRET: "db-b-test-only-enquiry-secret",
    },
  },
  dbc00: {
    suite: "dbc00",
    vitestConfig: "vitest.dbc00.config.ts",
    extraEnv: {
      ...COMMON_DISABLED_INTEGRATIONS_ENV,
      SESSION_SECRET: "db-c00-test-only-session-secret",
      WEB_ORIGIN: "http://127.0.0.1:5173",
    },
  },
  dbc01: {
    suite: "dbc01",
    vitestConfig: "vitest.dbc01.config.ts",
    extraEnv: {
      ...COMMON_DISABLED_INTEGRATIONS_ENV,
      SESSION_SECRET: "db-c01-test-only-session-secret",
      WEB_ORIGIN: "http://127.0.0.1:5173",
    },
  },
  dbc06: {
    suite: "dbc06",
    vitestConfig: "vitest.dbc06.config.ts",
    extraEnv: {
      ...COMMON_DISABLED_INTEGRATIONS_ENV,
      SESSION_SECRET: "db-c06-test-only-session-secret",
      WEB_ORIGIN: "http://127.0.0.1:5173",
    },
  },
  dbc03startup: {
    suite: "dbc03startup",
    vitestConfig: "vitest.dbc03.config.ts",
    extraEnv: {
      ...COMMON_DISABLED_INTEGRATIONS_ENV,
      SESSION_SECRET: "db-c03-test-only-session-secret",
      WEB_ORIGIN: "http://127.0.0.1:5173",
      // DB-C04 final architecture resolution: environment H-RUNSCOPED, not the retired fixed
      // environment H — runStartupDatabaseGate() now authorizes this run via
      // assertRunScopedStartupAuthorization("dbc03startup"), never a fixed registry path.
      STARTUP_ENVIRONMENT_ID: "H-RUNSCOPED",
    },
  },
  security: {
    suite: "security",
    vitestConfig: "vitest.security.fresh.config.ts",
    databaseUrlQuery: "?connection_limit=1",
    extraEnv: {
      ...COMMON_DISABLED_INTEGRATIONS_ENV,
      SESSION_SECRET: "security-test-only-session-secret",
      WEB_ORIGIN: "http://127.0.0.1:5173",
      ENQUIRY_SECRET: "security-test-only-enquiry-secret",
    },
  },
};

const name = process.argv[2];
const config = SUITES[name];
if (!config) {
  console.error(`run-suite.cjs: unknown suite "${name}". Known: ${Object.keys(SUITES).join(", ")}`);
  process.exit(1);
}

runSuiteWithOwnedEnvironment(config);

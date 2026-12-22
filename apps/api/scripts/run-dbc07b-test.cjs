#!/usr/bin/env node
"use strict";
const { spawnSync } = require("node:child_process");
const { resolve } = require("node:path");
const { withFixture } = require("./lib/dbc07bFixture.cjs");

const api = resolve(__dirname, "..");
const cli = resolve(api, "../../node_modules/vitest/vitest.mjs");
try {
  process.exitCode = withFixture((lease) => {
    const env = { ...process.env, ...lease, NODE_ENV: "test",
      SESSION_SECRET: "db-c07b-test-only-session-secret", WEB_ORIGIN: "http://127.0.0.1:5173",
      REMINDERS_EMAIL_ENABLED: "false", QUOTATION_RELEASE_EMAIL_ENABLED: "false",
      ENQUIRY_NOTIFY_EMAIL_ENABLED: "false", QUOTATION_PDF_WARM_ON_BOOT: "false",
      RUN_BOOT_MIGRATORS: "false" };
    const child = spawnSync(process.execPath, [cli, "run", "--config", "vitest.dbc07b.config.ts"],
      { cwd: api, env, stdio: "inherit" });
    if (child.error) throw child.error;
    if (child.signal) throw new Error("Fixture child interrupted: " + child.signal);
    return child.status;
  });
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}

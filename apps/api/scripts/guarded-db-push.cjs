#!/usr/bin/env node
// DB-C02.4: `prisma db push` is a legacy application bootstrap path that, before this change,
// had NO identity check at all — it would silently apply whatever `DATABASE_URL` happened to
// be set to, destructively, including a preserved or active test fixture database if a stray
// env var leaked in from another shell/suite. This wrapper validates DATABASE_URL against the
// single DB-C02.2 environment registry BEFORE ever invoking the real `prisma db push`, and
// refuses to proceed against any protected path. It performs no filesystem writes itself.
"use strict";

const { execFileSync } = require("node:child_process");
const { resolve } = require("node:path");
const { PRISMA_DIR, protectedDatabasePaths } = require("../prisma/environmentRegistry.cjs");

function fail(message) {
  console.error(`REFUSED: ${message}`);
  process.exit(1);
}

const raw = (process.env.DATABASE_URL || "").trim();
if (!raw) fail("DATABASE_URL is missing or empty.");
if (!raw.startsWith("file:")) fail(`DATABASE_URL must be a "file:" SQLite URL, got "${raw}".`);

const withoutQuery = raw.slice("file:".length).split("?")[0] ?? "";
if (!withoutQuery) fail('DATABASE_URL has an empty path after the "file:" scheme.');

let decoded;
try {
  decoded = decodeURIComponent(withoutQuery);
} catch {
  fail(`DATABASE_URL contains malformed URL encoding: "${withoutQuery}".`);
}

// Resolved against the registry's fixed PRISMA_DIR, never process.cwd() — matches
// src/lib/databasePathGuard.ts's own resolution rule for the same reason (ambiguous
// working directory).
const target = resolve(PRISMA_DIR, decoded);

const protectedLower = protectedDatabasePaths().map((p) => p.toLowerCase());
if (protectedLower.includes(target.toLowerCase())) {
  fail(
    `target "${target}" is a preserved or protected database (per environmentRegistry.cjs). ` +
      '"prisma db push" refuses to run against it. If you genuinely need a schema push for local ' +
      "development, point DATABASE_URL at an environment the registry marks write+cleanup " +
      "(e.g. a disposable test environment), or update the registry's own permissions first — " +
      "never bypass this check with an env var override.",
  );
}

console.log(`Proceeding: DATABASE_URL resolves to "${target}", not a protected path. Running "prisma db push"...`);
execFileSync("npx", ["prisma", "db", "push"], {
  stdio: "inherit",
  shell: process.platform === "win32",
});

#!/usr/bin/env node
// DB-C02.6: identifies — NEVER deletes — directories abandoned by create_database.sh if a run
// was killed before its own INT/TERM/EXIT traps could clean up (e.g. SIGKILL, power loss).
// Every such directory is named "dbc02-init.<runid>.<random>" directly under PRISMA_DIR or the
// OS temp directory; this script only lists matches under those two known locations, with their
// age, and prints the exact command to remove one — it never removes anything itself. Actual
// removal is a separate, deliberate, manual decision, consistent with "preserve the
// questionable files and report their location instead of deleting them."
"use strict";

const { readdirSync, statSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { PRISMA_DIR } = require("../prisma/environmentRegistry.cjs");

const PATTERN = /^dbc02-init\./;

function scan(root) {
  let entries;
  try {
    entries = readdirSync(root);
  } catch {
    return [];
  }
  return entries
    .filter((name) => PATTERN.test(name))
    .map((name) => {
      const full = join(root, name);
      let stat;
      try {
        stat = statSync(full);
      } catch {
        return null;
      }
      const ageMinutes = Math.round((Date.now() - stat.mtimeMs) / 60000);
      return { path: full, ageMinutes };
    })
    .filter((entry) => entry !== null);
}

const found = [...scan(PRISMA_DIR), ...scan(tmpdir())];

if (found.length === 0) {
  console.log("No abandoned DB-C02 staging directories found under PRISMA_DIR or the OS temp directory.");
  process.exit(0);
}

console.log(`Found ${found.length} candidate abandoned staging director${found.length === 1 ? "y" : "ies"}:\n`);
for (const entry of found) {
  console.log(`  ${entry.path}  (age: ~${entry.ageMinutes} min)`);
}
console.log(
  "\nThese are only reported, not removed. A directory this young may belong to a run still in " +
    "progress — confirm no create_database.sh process is active before removing one. To remove " +
    "a specific directory after manual confirmation:\n" +
    '  rm -rf "<path>"',
);

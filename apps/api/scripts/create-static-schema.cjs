#!/usr/bin/env node
// DB-C07B checkpoint item 6 — the real, executable command for cutover step 5 ("create the
// permanent database via the authoritative initial SQL"). A tiny CLI wrapper around the
// existing, unmodified `initializeStaticEnvironmentSchema()` (src/lib/staticEnvironmentAuthorization.ts),
// which itself authorizes via `assertStaticEnvironmentAuthorized(environmentId, "schemaCreate")`
// before invoking the existing, unmodified `prisma/sql/create_database.sh`. This script invents
// no new creation mechanism — it only gives that existing function a real, named, run-from-the-
// command-line entry point, exactly like provision-administrator.cjs already does for
// provisioning. Reads DATABASE_URL/UPLOAD_ROOT from the named environment's own registry entry,
// never from ad hoc caller-supplied values.
//
// Usage (from apps/api):
//   node scripts/create-static-schema.cjs --environment <STATIC-policy registry environment id>
"use strict";

function parseArgs(argv) {
  const args = { environment: null };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--environment") {
      args.environment = argv[i + 1];
      i += 1;
    }
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.environment) {
    console.error("Usage: node scripts/create-static-schema.cjs --environment <registry environment id>");
    process.exit(1);
  }

  const { ENVIRONMENTS } = require("../prisma/environmentRegistry.cjs");
  const registered = ENVIRONMENTS[args.environment];
  if (!registered) {
    console.error(`REFUSED: unknown environment id "${args.environment}".`);
    process.exit(1);
  }
  process.env.DATABASE_URL = `file:${(registered.databasePaths[0] ?? "").replace(/\\/g, "/")}`;
  process.env.UPLOAD_ROOT = registered.uploadPaths[0] ?? "";

  try {
    // Lazy ESM import (this script is CommonJS, matching every other scripts/*.cjs file).
    const { initializeStaticEnvironmentSchema } = await import("../src/lib/staticEnvironmentAuthorization.js");
    const result = initializeStaticEnvironmentSchema(args.environment);
    console.log(`Schema created: ${result.databasePath}`);
    process.exit(0);
  } catch (error) {
    console.error(`REFUSED: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}

main();

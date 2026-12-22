#!/usr/bin/env node
// DB-C07B checkpoint item 6 — the real, executable command for cutover step 7 ("run the
// approved configuration initializer, as its own, separate step"). A tiny CLI wrapper around
// the existing, unmodified `initializeSystemConfiguration()` (src/lib/configurationInitializer.ts),
// run alone, with no administrator-provisioning prompt anywhere in this process — unlike
// provision-administrator.cjs, which (correctly, for a STATIC target) never calls this function
// at all. This is the ONE place a STATIC target's configuration is ever initialized.
//
// Usage (from apps/api):
//   node scripts/initialize-static-configuration.cjs --environment <registry environment id>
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
    console.error("Usage: node scripts/initialize-static-configuration.cjs --environment <registry environment id>");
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
    const { initializeSystemConfiguration } = await import("../src/lib/configurationInitializer.js");
    const result = await initializeSystemConfiguration({
      staticTarget: { environmentId: args.environment },
      explicitlyAuthorized: true,
    });
    console.log(`Configuration initialized: ${JSON.stringify(result, null, 2)}`);
    process.exit(0);
  } catch (error) {
    console.error(`REFUSED: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}

main();

#!/usr/bin/env node
// DB-C07B checkpoint item 6 — the real, executable command for cutover steps 9+10 ("confirm
// approved india/uae configuration" and "confirm zero users/business records/numbering
// allocations"), combined into one read-only check. A tiny CLI wrapper around the existing
// `verifyStaticConfigurationAndZeroBusinessData()` (src/lib/configurationInitializer.ts),
// authorized via the "readOnly" operation specifically — writes nothing, ever.
//
// Usage (from apps/api):
//   node scripts/verify-static-configuration.cjs --environment <registry environment id>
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
    console.error("Usage: node scripts/verify-static-configuration.cjs --environment <registry environment id>");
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
    const { verifyStaticConfigurationAndZeroBusinessData } = await import("../src/lib/configurationInitializer.js");
    const result = await verifyStaticConfigurationAndZeroBusinessData({ environmentId: args.environment });
    console.log(`VERIFIED: ${JSON.stringify(result, null, 2)}`);
    process.exit(0);
  } catch (error) {
    console.error(`REFUSED: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}

main();

#!/usr/bin/env node
// RETIRED — DB-C04 §4 Integration 5. The security suite now runs through the common run-owned
// lifecycle (scripts/run-suite.cjs security / scripts/lib/runSuiteWithOwnedEnvironment.cjs),
// which replaces this script's own duplicate pid+timestamp naming scheme with the shared
// manager. This script never created a fixed-name file, so there is nothing here that could
// leave stale state behind if run again — but `npm run test:security` no longer calls it.
"use strict";
console.error(
  'REFUSED: "run-fresh-security-test.cjs" is retired (DB-C04 §4 Integration 5). ' +
    'Use "npm run test:security" instead (scripts/run-suite.cjs security), which runs the ' +
    "security suite against its own exclusively-owned, disposable run-owned database under " +
    "test-runs/security/, through the same common lifecycle every other integrated suite uses.",
);
process.exit(1);

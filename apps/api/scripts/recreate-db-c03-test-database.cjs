#!/usr/bin/env node
// RETIRED — DB-C04 final architecture resolution §5. See scripts/lib/retiredRecreateCommand.cjs
// for why. Never deletes crm.dbc03.startup-gate.test.sqlite (preserved verification evidence)
// again.
"use strict";
const { resolve } = require("node:path");
const { refuseRetiredRecreateCommand } = require("./lib/retiredRecreateCommand.cjs");

refuseRetiredRecreateCommand({
  scriptName: "recreate-db-c03-test-database.cjs",
  oldTarget: resolve(__dirname, "..", "prisma", "crm.dbc03.startup-gate.test.sqlite"),
  newCommand: "npm run test:dbc03",
});

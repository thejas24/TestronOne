#!/usr/bin/env node
// RETIRED — DB-C04 §6. See scripts/lib/retiredRecreateCommand.cjs for why. Never deletes
// crm.security.db-c00.test.sqlite (preserved verification evidence) again.
"use strict";
const { resolve } = require("node:path");
const { refuseRetiredRecreateCommand } = require("./lib/retiredRecreateCommand.cjs");

refuseRetiredRecreateCommand({
  scriptName: "recreate-db-c00-test-database.cjs",
  oldTarget: resolve(__dirname, "..", "prisma", "crm.security.db-c00.test.sqlite"),
  newCommand: "npm run test:dbc00",
});

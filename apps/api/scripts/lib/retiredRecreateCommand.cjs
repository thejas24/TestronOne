#!/usr/bin/env node
// DB-C04 §6 — every fixed-target `recreate-db-*-test-database.cjs` command is retired: its
// suite now runs through the common run-owned lifecycle (`scripts/run-suite.cjs`), which never
// deletes or reuses a fixed filename. These old scripts are kept, not deleted, as the
// historical record of how each suite's database used to be managed — but they must never again
// delete or overwrite the preserved file they used to manage: that file is now classified as
// preserved verification evidence (see `environmentRegistry.cjs`'s denylist and
// `docs/06-planning/P0_RISK_REGISTER.md`), not a disposable fixture.
"use strict";

function refuseRetiredRecreateCommand({ scriptName, oldTarget, newCommand }) {
  console.error(
    `REFUSED: "${scriptName}" is retired (DB-C04 §6). It used to delete and recreate ` +
      `"${oldTarget}" on every run; that file is now preserved verification evidence and must ` +
      `never be deleted by this command again. Use "${newCommand}" instead, which runs the ` +
      "suite against its own exclusively-owned, disposable run-owned database under " +
      "test-runs/, created fresh and torn down every run — never this fixed file.",
  );
  process.exit(1);
}

module.exports = { refuseRetiredRecreateCommand };

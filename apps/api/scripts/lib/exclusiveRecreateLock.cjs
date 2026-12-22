#!/usr/bin/env node
// DB-C03 preflight (section 3.1): the fixed-target recreate-db-*-test-database.cjs scripts
// previously deleted their target's existing file + sidecars unconditionally, on nothing more
// than "the path matches a known disposable filename" — that establishes nothing about whether
// this invocation actually owns the file right now (another concurrent invocation of the same
// script, or an in-progress test run still using the database, could be deleting out from under
// it). This lock makes "no one else is using this fixed target right now" an exclusively-held
// fact, not an assumption, before any deletion happens — a minimal, run-owned safeguard scoped
// to DB-C03's own needs, not the full unified per-run disposable lifecycle that is DB-C04's.
"use strict";
const { writeFileSync, rmSync, existsSync, readFileSync } = require("node:fs");

/**
 * Acquires an exclusive lock for `targetPath` (a lock file alongside it, "<target>.recreate.lock"),
 * created with the "wx" flag so creation itself fails if another invocation already holds it.
 * Runs `fn()` only once the lock is held, and always releases the lock afterward (success or
 * failure) — never leaves a stale lock from THIS invocation, and never removes a lock another
 * still-running invocation created.
 */
function withExclusiveRecreateLock(targetPath, fn) {
  const lockPath = `${targetPath}.recreate.lock`;
  if (existsSync(lockPath)) {
    const holder = (() => {
      try {
        return readFileSync(lockPath, "utf8").trim();
      } catch {
        return "unknown";
      }
    })();
    throw new Error(
      `REFUSED: "${targetPath}" is already being recreated by another invocation (lock held by pid ${holder}, ` +
        `"${lockPath}"). Refusing to delete or recreate a fixed-target test database that another process might ` +
        "currently be using. If no such process is actually running, remove the stale lock file manually first.",
    );
  }
  writeFileSync(lockPath, String(process.pid), { flag: "wx" });
  try {
    fn();
  } finally {
    rmSync(lockPath, { force: true });
  }
}

module.exports = { withExclusiveRecreateLock };

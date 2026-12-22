#!/usr/bin/env node
// DB-C04.2 — the one common run-owned disposable-environment lifecycle implementation, reused
// by every test suite's setup (recreate scripts and/or Vitest globalSetup) instead of each
// suite inventing its own fixed-name database/upload directory and its own delete-then-create
// logic. Reuses the DB-C02 environment registry's approved roots and DB-C01's authoritative
// `create_database.sh` — never a second, competing initialization mechanism.
//
// Ownership model: every run gets its own directory, created EXCLUSIVELY (mkdirSync with no
// `recursive`, which throws EEXIST rather than silently succeeding on an existing directory —
// this is the "positively established identity," not a random id or timestamp alone, which the
// authorization explicitly says do not by themselves establish ownership) under the registry's
// `TEST_RUNS_DIR`, plus an exclusively-written `OWNER.json` marker recording the run's pid,
// run id, suite, and creation time. `cleanup()` re-reads that marker and refuses to delete
// anything if the marker is missing, unparsable, or does not match this process's own
// understanding of the run — so one run can never delete another run's directory by guessing
// its name.
"use strict";

const { existsSync, lstatSync, mkdirSync, linkSync, readFileSync, readdirSync, rmSync, statSync, unlinkSync, writeFileSync } = require("node:fs");
const { createHash, randomBytes, timingSafeEqual } = require("node:crypto");
const { resolve, sep } = require("node:path");
const { execFileSync } = require("node:child_process");
const { DatabaseSync } = require("node:sqlite");
const os = require("node:os");
const { TEST_RUNS_DIR, API_DIR, PRISMA_DIR } = require("../../prisma/environmentRegistry.cjs");

const OWNER_MARKER_FILE = "OWNER.json";

// DB-C04 final architecture resolution §3B/§6 item 9 — a plain OWNER.json marker, read from an
// arbitrary directory a caller claims is "the run directory", is trivially copyable: nothing
// about the FILE's own bytes proves the directory holding it was ever exclusively created by
// this module. This central, append-only registry closes that gap: every run's marker is ALSO
// recorded here, exclusively, keyed by its own runId, at creation time — recording the run's
// OWN directory path. A later cross-process authorization check (testRunEnvironment.ts) reads
// the local OWNER.json for its claimed runId, then looks up THIS registry entry and requires its
// recorded `runDir` to equal the directory actually being authorized. Copying OWNER.json's bytes
// into a different, never-exclusively-created directory cannot forge a matching registry entry
// for that different directory, because the registry entry for that runId already names the
// genuine run's own path and this module never overwrites an existing registry entry.
const REGISTRY_DIR = resolve(TEST_RUNS_DIR, ".owner-registry");

function sha256Hex(value) {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function writeRegistryEntry(env) {
  mkdirSync(REGISTRY_DIR, { recursive: true });
  const entry = {
    runId: env.runId,
    suite: env.suite,
    // DB-C04 final two-issue closure, issue 2 — the owner process identity is now bound to this
    // append-only registry entry itself, not only to the mutable, directory-local OWNER.json
    // marker. A later authorization check cross-checks the two match before trusting either, so
    // altering OWNER.json alone (the marker a same-OS-user caller can always rewrite) can no
    // longer silently change what identity is treated as "the owner" for liveness purposes.
    pid: env.marker.pid,
    ownerStartTimeMs: env.marker.ownerStartTimeMs,
    runDir: env.runDir,
    databasePath: env.databasePath,
    uploadDir: env.uploadDir,
    createdAt: env.marker.createdAt,
    // DB-C04 final two-issue closure, issue 2 — only the HASH of the run's capability token is
    // ever persisted to disk. The raw token itself is returned in-memory from
    // `createRunOwnedEnvironment()` and is the trusted runner's own responsibility to hand to
    // (and only to) the exact child process it spawns for this run, e.g. via an environment
    // variable set on that one `spawnSync`/`spawn` call. See `verifyRunCapability()` below and
    // its call site in `src/lib/testRunEnvironment.ts` for the full capability design,
    // validation and threat-model notes — not restated here to avoid the two going out of sync.
    capabilityTokenHash: sha256Hex(env.capabilityToken),
  };
  // Exclusive write: a runId collision would already have failed at directory-creation time
  // above, so this can only fail if something is genuinely wrong — never silently overwritten.
  writeFileSync(resolve(REGISTRY_DIR, `${env.runId}.json`), JSON.stringify(entry, null, 2), { flag: "wx" });
}

/**
 * DB-C04 final two-issue closure, issue 2 — constant-time comparison of a caller-supplied raw
 * capability token against the registry's stored hash. Returns false (never throws) on any
 * malformed input, so every call site can treat "false" uniformly as "reject".
 */
function verifyRunCapability(expectedHash, suppliedToken) {
  if (typeof expectedHash !== "string" || typeof suppliedToken !== "string" || suppliedToken.length === 0) {
    return false;
  }
  const suppliedHash = sha256Hex(suppliedToken);
  const a = Buffer.from(expectedHash, "hex");
  const b = Buffer.from(suppliedHash, "hex");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function readRegistryEntry(runId) {
  try {
    return JSON.parse(readFileSync(resolve(REGISTRY_DIR, `${runId}.json`), "utf8"));
  } catch {
    return null;
  }
}

function removeRegistryEntry(runId) {
  const entryPath = resolve(REGISTRY_DIR, `${runId}.json`);
  if (existsSync(entryPath)) rmSync(entryPath);
}

function makeRunId(suite) {
  // pid + timestamp + random bytes together make a collision-proof *identifier*; the
  // EXCLUSIVE directory creation below (not this identifier) is what actually establishes
  // ownership — a colliding id would simply fail to create the directory and this function
  // would be retried by the caller, never silently reuse an existing one.
  return `${suite}.${process.pid}.${Date.now()}.${randomBytes(4).toString("hex")}`;
}

// DB-C04 independent-review correction — a dead owner, a stale registry entry, or an
// unrelated process that later happens to receive a reused pid must NEVER independently
// authorize a connection. A bare `pid` existence check (isPidAlive below) is necessary but
// insufficient: once a pid is confirmed alive, this additionally confirms it is the SAME
// process the run was created for, by comparing the OS's own recorded process start time
// against the value captured once, at creation time, in the run's own marker. A reused pid
// gets a new start time from the OS the moment it is assigned to a different process, so a
// mismatch here — even though the pid itself is "alive" — means the original owner is gone
// and some other, unrelated process now happens to hold that pid number.
//
// Windows/Node has no portable built-in to query a PEER process's start time, so this shells
// out to PowerShell's `Get-Process` (already the project's existing pattern of invoking an OS
// shell for something Node itself cannot do portably — see `bash` + create_database.sh). Any
// failure to determine a start time (malformed output, process gone between calls, PowerShell
// unavailable) returns null, and every caller below treats null as "cannot verify — fail
// closed", never as "assume alive".
// DB-C04 final two-issue closure, issue 2 (independent-reproduction finding) — a time-boxed
// cache for a PEER pid's start time can itself accept a recycled PID: if the original owner
// process dies and a different process is assigned the same pid number inside the cache's own
// TTL window, a still-cached lookup would keep returning the DEAD owner's start time, which
// still numerically matches the marker (it's the same cached value that was always going to
// match) even though the LIVE process behind that pid right now is a completely different one.
// This is not merely a staleness risk — it directly defeats the PID-reuse detection this
// function exists for. Peer lookups are therefore never cached: every authorization-relevant
// liveness check queries the OS fresh. Only this process's OWN start time (which cannot change
// for its own lifetime) is still memoized — there is no peer/reuse risk for identity queries
// about oneself.
let ownStartTimeMsCache;

function getProcessStartTimeMs(pid) {
  if (typeof pid !== "number" || !Number.isInteger(pid) || pid <= 0) return null;
  if (pid === process.pid) {
    if (ownStartTimeMsCache === undefined) ownStartTimeMsCache = computeProcessStartTimeMs(pid);
    return ownStartTimeMsCache;
  }
  return computeProcessStartTimeMs(pid);
}

function computeProcessStartTimeMs(pid) {
  try {
    if (process.platform === "win32") {
      const out = execFileSync(
        "powershell.exe",
        [
          "-NoProfile",
          "-NonInteractive",
          "-Command",
          `(Get-Process -Id ${pid} -ErrorAction Stop).StartTime.ToUniversalTime().ToString('o')`,
        ],
        { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 5000 },
      ).trim();
      const ms = Date.parse(out);
      return Number.isFinite(ms) ? ms : null;
    }
    // Best-effort POSIX path (this project's development host is Windows; kept for parity):
    // /proc/<pid>/stat field 22 is starttime in clock ticks since boot.
    const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
    const afterComm = stat.slice(stat.lastIndexOf(")") + 2).trim().split(/\s+/);
    const starttimeTicks = Number(afterComm[19]);
    if (!Number.isFinite(starttimeTicks)) return null;
    const CLK_TCK = 100;
    const bootTimeMs = Date.now() - os.uptime() * 1000;
    return bootTimeMs + (starttimeTicks / CLK_TCK) * 1000;
  } catch {
    return null;
  }
}

// DB-C04 final two-issue closure, issue 2 — reduced from an original 5000ms tolerance. Both the
// value captured once at run-creation time and the value re-queried here come from the exact
// same OS-reported field (`Get-Process -Id <pid>).StartTime`/`/proc/<pid>/stat` field 22) for a
// process whose own start time never changes for its lifetime — a genuine owner always
// reproduces the IDENTICAL value, not merely a close one. A multi-second tolerance window does
// not account for measurement imprecision (there is none to account for here); it only widens
// the set of DIFFERENT processes a recycled pid could satisfy. Kept at a few milliseconds, not
// zero, solely to absorb sub-millisecond rounding between the Windows `ToString('o')` path's
// sub-millisecond tick precision and `Date.parse`'s millisecond resolution.
const LIVENESS_START_TIME_TOLERANCE_MS = 2;

/**
 * The actual connection-time authorization liveness check (distinct from `isPidAlive`, which
 * by itself is documented and used ONLY for the read-only abandoned-run inventory below).
 * Returns `{ live: true }` only when the owning pid is both running AND verified, via its OS
 * process start time, to be the SAME process the run was created for. Every other outcome
 * (dead pid, unverifiable identity, mismatched start time i.e. pid reuse, a marker that
 * predates this field) returns `{ live: false, reason }` and must be treated as an abandoned
 * run — never auto-deleted here, only reported as not currently authorized.
 */
function verifyLiveOwnership(marker) {
  if (!marker || typeof marker.pid !== "number") {
    return { live: false, reason: "ownership marker has no pid." };
  }
  if (!isPidAlive(marker.pid)) {
    return { live: false, reason: `owning pid ${marker.pid} is not running (abandoned run).` };
  }
  if (typeof marker.ownerStartTimeMs !== "number") {
    return {
      live: false,
      reason: "ownership marker has no recorded owner process start time (fail-closed).",
    };
  }
  const currentStartTimeMs = getProcessStartTimeMs(marker.pid);
  if (currentStartTimeMs === null) {
    return { live: false, reason: `could not verify the process identity of pid ${marker.pid} (fail-closed).` };
  }
  if (Math.abs(currentStartTimeMs - marker.ownerStartTimeMs) > LIVENESS_START_TIME_TOLERANCE_MS) {
    return {
      live: false,
      reason: `pid ${marker.pid} is running but its process start time no longer matches the recorded owner — PID reuse detected (abandoned run).`,
    };
  }
  return { live: true };
}

/**
 * Creates one exclusively-owned run directory under TEST_RUNS_DIR/<suite>/<runId>/, with its
 * own database path, upload directory, and ownership marker. Retries a small number of times
 * only on an actual id collision (EEXIST on the directory itself) — never on any other error.
 */
function createRunOwnedEnvironment(options) {
  const { suite, maxAttempts = 5 } = options;
  if (!suite || typeof suite !== "string") {
    throw new Error("createRunOwnedEnvironment: 'suite' is required.");
  }

  // The suite-level parent (TEST_RUNS_DIR/<suite>/) is not itself ownership-sensitive — only
  // the leaf run directory below is — so it is safe to create idempotently with `recursive`.
  const suiteDir = resolve(TEST_RUNS_DIR, suite);
  mkdirSync(suiteDir, { recursive: true });

  let lastError;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const runId = makeRunId(suite);
    const runDir = resolve(suiteDir, runId);
    try {
      mkdirSync(runDir, { recursive: false });
    } catch (error) {
      if (error && error.code === "EEXIST") {
        lastError = error;
        continue; // genuine id collision (astronomically unlikely) — try a new id, never reuse this one
      }
      throw error;
    }

    const uploadDir = resolve(runDir, "uploads");
    mkdirSync(uploadDir, { recursive: false });
    const tmpDir = resolve(runDir, "tmp");
    mkdirSync(tmpDir, { recursive: false });

    const marker = {
      runId,
      suite,
      pid: process.pid,
      createdAt: new Date().toISOString(),
      // DB-C04 independent-review correction — captured once, here, so a later authorization
      // check can detect PID reuse (see `verifyLiveOwnership`/`getProcessStartTimeMs` above).
      ownerStartTimeMs: getProcessStartTimeMs(process.pid),
    };
    // Exclusive write ("wx"): if somehow a marker already existed (it cannot, this directory
    // was just exclusively created above), this throws rather than overwriting it.
    writeFileSync(resolve(runDir, OWNER_MARKER_FILE), JSON.stringify(marker, null, 2), { flag: "wx" });

    const databasePath = resolve(runDir, `${suite}.sqlite`);

    const env = {
      runId,
      suite,
      runDir,
      databasePath,
      uploadDir,
      tmpDir,
      marker,
      // DB-C04 final two-issue closure, issue 2 — a run-specific capability, generated fresh per
      // run and never written to disk anywhere (not to OWNER.json, not to the registry — only
      // its SHA-256 hash is persisted, in the registry entry, by `writeRegistryEntry()` below).
      // It is this run's own creator's responsibility to pass it on to the exact child process
      // it spawns to actually exercise this run (see `runSuiteWithOwnedEnvironment.cjs`'s
      // `RUN_CAPABILITY_TOKEN` env var) — never to any other process, and never persisted
      // anywhere a later, unrelated process could read it merely by knowing this run's own
      // (world-readable) directory path.
      capabilityToken: randomBytes(32).toString("hex"),
    };
    writeRegistryEntry(env);
    return env;
  }
  throw new Error(`createRunOwnedEnvironment: could not allocate a unique run directory after ${maxAttempts} attempts.`, { cause: lastError });
}

/**
 * Creates a fresh database using the authoritative `prisma/sql/create_database.sh` — the same
 * DB-C01/DB-C02 initialization safety mechanism every other fresh database in this project goes
 * through (source-to-artifact verification, independent schema-fingerprint acceptance gate,
 * atomic no-clobber publication) — then moves the result into this run's own exclusively-owned
 * directory. `create_database.sh` itself requires its target to be a DIRECT CHILD of
 * `PRISMA_DIR` (a DB-C01 invariant this module deliberately does not touch or weaken); rather
 * than relaxing that authoritative, security-relevant script, this creates at a temporary
 * direct-child name first, then relocates it — the authoritative initializer runs completely
 * unmodified, and the database still ends up run-owned afterward. Never `prisma db push`, never
 * a historical migration or copy.
 */
const TEMP_ARTIFACT_SUFFIXES = ["", "-wal", "-shm", "-journal"];

function initializeRunDatabase(env) {
  if (existsSync(env.databasePath)) {
    throw new Error(`initializeRunDatabase: refusing to initialize — "${env.databasePath}" already exists (should be impossible for a freshly-created run directory).`);
  }
  const tempTarget = resolve(PRISMA_DIR, `dbc04-init-tmp.${env.runId}.sqlite`);

  // DB-C04 final two-issue closure, issue 3 — the ORIGINAL cleanup below (now guarded by this
  // preflight) deleted anything matching `tempTarget`/its sidecar names purely on
  // `path.includes(env.runId) && existsSync(path)`, which conflates "this run's temp artifact
  // NAME" with "this attempt actually created it". A run id embedded in a filename is just a
  // string; it does not by itself establish that nothing else — a leftover from some other
  // process, a deliberately planted sentinel — already occupies that exact path before this
  // attempt starts. Checked here, for every one of the four temp-artifact names (the main file
  // and its three SQLite sidecars), BEFORE anything is created: if any already exists, this
  // throws without initializing and without deleting anything, preserving every artifact found
  // and reporting its exact path, rather than silently overwriting or deleting it later. This
  // preflight is also what makes the unconditional cleanup in the `finally` block below correct:
  // because every one of these paths is confirmed absent right here, anything found at the same
  // path by the time cleanup runs was positively created during THIS attempt (no other process
  // can legitimately write to a name embedding this run's own freshly-generated, unique runId).
  const preexisting = TEMP_ARTIFACT_SUFFIXES.map((suffix) => tempTarget + suffix).filter((path) => existsSync(path));
  if (preexisting.length > 0) {
    throw new Error(
      `initializeRunDatabase: refusing to initialize — found pre-existing artifact(s) at this run's own ` +
        `temporary creation target, not created by this attempt: ${preexisting.join(", ")}. Ownership of ` +
        "these cannot be established here; they are left untouched rather than deleted or overwritten.",
    );
  }
  const bash = process.platform === "win32" ? "bash" : "/bin/bash";
  const script = resolve(API_DIR, "prisma", "sql", "create_database.sh");
  try {
    execFileSync(bash, [script.replace(/\\/g, "/"), tempTarget.replace(/\\/g, "/")], { stdio: "inherit" });
    // `create_database.sh` has already closed every connection it opened by the time
    // execFileSync returns (it is a single synchronous child process; nothing of its own stays
    // running after it exits) — this script itself never opens a connection to tempTarget
    // either, so nothing needs to be explicitly closed before the publish below.
    //
    // DB-C04 independent-review correction — an `existsSync` check followed by a separate
    // `renameSync` is exactly the non-atomic check-then-act the review flagged: another
    // caller could create `env.databasePath` in the window between the two calls, and
    // `renameSync` on Windows silently overwrites an existing destination regardless. This
    // now uses the SAME exclusive-publication primitive `create_database.sh` itself uses
    // (`ln`, i.e. a hard link): `linkSync` creates the new name atomically and fails with
    // `EEXIST` — a single OS-enforced check-and-create, not two separate calls — if the
    // destination already exists, so it can never clobber a file placed there by something
    // else. The temporary name is then unlinked, leaving the published path as the only
    // remaining name for that inode.
    linkSync(tempTarget, env.databasePath);
    unlinkSync(tempTarget);
    for (const suffix of ["-wal", "-shm", "-journal"]) {
      if (existsSync(tempTarget + suffix)) {
        linkSync(tempTarget + suffix, env.databasePath + suffix);
        unlinkSync(tempTarget + suffix);
      }
    }
    // Revalidate the final canonical path/identity post-relocation — a rename could in
    // principle land on a different filesystem identity under an unusual symlinked TEST_RUNS_DIR
    // (not the case today, but checked rather than assumed). Cheap: open read-only, confirm the
    // file is a genuine, structurally intact SQLite database at exactly this path.
    const verifyDb = new DatabaseSync(env.databasePath, { readOnly: true });
    try {
      const identity = verifyDb.prepare("PRAGMA database_list;").all();
      const main = identity.find((row) => row.name === "main");
      if (!main || resolve(String(main.file)) !== resolve(env.databasePath)) {
        throw new Error(`post-relocation identity check failed: expected "${env.databasePath}", got "${main ? main.file : "<none>"}".`);
      }
      const integrity = verifyDb.prepare("PRAGMA integrity_check;").get();
      if (!integrity || integrity.integrity_check !== "ok") {
        throw new Error(`post-relocation integrity_check did not return "ok" (got: ${JSON.stringify(integrity)}).`);
      }
    } finally {
      verifyDb.close();
    }
  } finally {
    // DB-C04 final two-issue closure, issue 3 — never leave the temporary direct-child artifact
    // behind, success or failure. Safe by the preflight check above (not by the filename alone):
    // every one of these four exact paths was confirmed ABSENT immediately before this attempt
    // began, so anything found at the same path now was positively created during this very
    // attempt — never a pre-existing artifact, and never another attempt's (a fresh, unique
    // runId is minted per run, so no other attempt ever shares this exact tempTarget name). The
    // successful-publish path above has already unlinked the base `tempTarget` name (and its
    // sidecars, where present), so on success this loop normally finds nothing left to remove.
    for (const suffix of TEMP_ARTIFACT_SUFFIXES) {
      const path = tempTarget + suffix;
      if (existsSync(path)) rmSync(path);
    }
  }
}

/**
 * Removes exactly this run's own directory — but only after re-reading its OWNER.json marker
 * and confirming it matches this exact run (same runId/suite/pid), never by path alone. If the
 * marker is missing, unparsable, or mismatched, this refuses to delete anything and reports the
 * directory instead — "where safe ownership cannot be established, preserve the resource."
 */
function cleanupRunOwnedEnvironment(env) {
  // DB-C04 independent-review correction — before this ever recurses into `env.runDir`,
  // confirm its CANONICAL identity: it must genuinely sit under TEST_RUNS_DIR (never merely
  // trust the caller's own `env.runDir` string), and it must not itself be a symbolic
  // link/junction — recursively deleting through an aliased directory could otherwise reach
  // content outside TEST_RUNS_DIR entirely.
  const testRunsRootLower = resolve(TEST_RUNS_DIR).toLowerCase();
  const runDirLower = resolve(env.runDir).toLowerCase();
  if (runDirLower !== testRunsRootLower && !runDirLower.startsWith(testRunsRootLower + sep.toLowerCase())) {
    return { cleaned: false, reason: `"${env.runDir}" is not under TEST_RUNS_DIR — refusing to delete an out-of-root path.` };
  }
  let runDirLstat;
  try {
    runDirLstat = lstatSync(env.runDir);
  } catch (error) {
    return { cleaned: false, reason: `could not stat run directory: ${error instanceof Error ? error.message : String(error)}` };
  }
  if (runDirLstat.isSymbolicLink()) {
    return { cleaned: false, reason: `"${env.runDir}" is itself a symbolic link or junction — refusing to delete through an aliased path.` };
  }

  const markerPath = resolve(env.runDir, OWNER_MARKER_FILE);
  let marker;
  try {
    marker = JSON.parse(readFileSync(markerPath, "utf8"));
  } catch (error) {
    return { cleaned: false, reason: `could not read/parse ownership marker: ${error instanceof Error ? error.message : String(error)}` };
  }
  if (marker.runId !== env.runId || marker.suite !== env.suite || marker.pid !== env.marker.pid) {
    return { cleaned: false, reason: "ownership marker does not match this run — refusing to delete." };
  }

  // DB-C04 independent-review correction — also cross-check the central append-only registry
  // entry, the same identity source `testRunEnvironment.ts`'s pre-connect authorization check
  // relies on, before deleting anything. A directory whose own marker matches but whose
  // registry entry is missing or names a different path is never genuinely this run's own
  // exclusively-created directory, and must be preserved instead of deleted.
  const registryEntry = readRegistryEntry(env.runId);
  if (!registryEntry) {
    return { cleaned: false, reason: `no registry entry exists for run id "${env.runId}" — refusing to delete an unregistered path.` };
  }
  if (
    resolve(registryEntry.runDir).toLowerCase() !== runDirLower ||
    registryEntry.suite !== env.suite ||
    resolve(registryEntry.databasePath).toLowerCase() !== resolve(env.databasePath).toLowerCase()
  ) {
    return { cleaned: false, reason: "registry entry does not match this run directory — refusing to delete a mismatched or aliased path." };
  }

  rmSync(env.runDir, { recursive: true, force: true });
  removeRegistryEntry(env.runId);
  return { cleaned: true };
}

/**
 * Read-only inventory of run directories left behind under TEST_RUNS_DIR/<suite>/ whose owning
 * process (per its own OWNER.json marker) is no longer running — e.g. a run killed by SIGKILL
 * before its own cleanup could execute. Never deletes anything; callers decide what to do with
 * the list. Mirrors `list-abandoned-dbc02-staging-dirs.cjs`'s existing read-only pattern.
 */
function listAbandonedRuns(suite) {
  const suiteDir = resolve(TEST_RUNS_DIR, suite);
  let entries;
  try {
    entries = readdirSync(suiteDir);
  } catch {
    return [];
  }
  const abandoned = [];
  for (const name of entries) {
    const runDir = resolve(suiteDir, name);
    let stat;
    try {
      stat = statSync(runDir);
    } catch {
      continue;
    }
    if (!stat.isDirectory()) continue;
    let marker;
    try {
      marker = JSON.parse(readFileSync(resolve(runDir, OWNER_MARKER_FILE), "utf8"));
    } catch {
      abandoned.push({ runDir, reason: "missing or unreadable OWNER.json" });
      continue;
    }
    const liveness = verifyLiveOwnership(marker);
    if (!liveness.live) {
      abandoned.push({ runDir, reason: liveness.reason, marker });
    }
  }
  return abandoned;
}

function isPidAlive(pid) {
  if (typeof pid !== "number") return false;
  try {
    process.kill(pid, 0); // signal 0: existence check only, sends nothing
    return true;
  } catch (error) {
    return error && error.code === "EPERM"; // exists but owned by another user — treat as alive
  }
}

module.exports = {
  TEST_RUNS_DIR,
  createRunOwnedEnvironment,
  initializeRunDatabase,
  cleanupRunOwnedEnvironment,
  listAbandonedRuns,
  readRegistryEntry,
  removeRegistryEntry,
  isPidAlive,
  getProcessStartTimeMs,
  verifyLiveOwnership,
  verifyRunCapability,
};

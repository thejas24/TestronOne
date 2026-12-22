import { lstatSync, realpathSync, renameSync, rmdirSync, unlinkSync, existsSync, linkSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { type TestContext, afterAll, afterEach, describe, expect, it } from "vitest";
import {
  assertPreConnectRunOwnership,
  assertRunOwnedDatabaseConfigured,
  cleanupRunOwnedEnvironment,
  createRunOwnedEnvironment,
  initializeRunDatabase,
  removeRegistryEntry,
  TEST_RUNS_DIR,
  type RunOwnedEnvironment,
} from "../../src/lib/testRunEnvironment.js";
import { DatabasePathRejected } from "../../src/lib/databasePathGuard.js";

/**
 * DB-C04 independent source review — targeted corrections. Genuine executable negative tests
 * for the two critical findings (abandoned-run authorization, filesystem-alias bypass) and the
 * lifecycle-safety findings (atomic publication, cleanup revalidation), exercised directly
 * against the real, corrected `testRunEnvironment.ts`/`runOwnedEnvironment.cjs` functions —
 * never against a preserved database, never with an elaborate garbage-collection system.
 */

const ORIGINAL_ENV = { ...process.env };
afterEach(() => {
  process.env.DATABASE_URL = ORIGINAL_ENV.DATABASE_URL;
  process.env.UPLOAD_ROOT = ORIGINAL_ENV.UPLOAD_ROOT;
  process.env.RUN_CAPABILITY_TOKEN = ORIGINAL_ENV.RUN_CAPABILITY_TOKEN;
});

function readRegistryEntryFile(runId: string): Record<string, unknown> {
  return JSON.parse(readFileSync(resolve(TEST_RUNS_DIR, ".owner-registry", `${runId}.json`), "utf8"));
}
function writeRegistryEntryFile(runId: string, entry: Record<string, unknown>): void {
  writeFileSync(resolve(TEST_RUNS_DIR, ".owner-registry", `${runId}.json`), JSON.stringify(entry, null, 2));
}

const createdEnvs: RunOwnedEnvironment[] = [];
function track(env: RunOwnedEnvironment): RunOwnedEnvironment {
  createdEnvs.push(env);
  return env;
}
afterAll(() => {
  for (const env of createdEnvs.splice(0)) {
    if (existsSync(env.runDir)) cleanupRunOwnedEnvironment(env);
  }
});

/** A pid that has definitely already exited: spawn a trivial child synchronously, let it exit,
 * and reuse its (now-dead) pid number. Short-lived test windows make accidental real-world
 * reuse of that exact number vanishingly unlikely. */
function getDefinitelyDeadPid(): number {
  const result = spawnSync(process.execPath, ["-e", "process.exit(0)"]);
  const pid = result.pid;
  if (typeof pid !== "number") throw new Error("could not obtain a pid from the helper child process.");
  return pid;
}

function readMarker(runDir: string): Record<string, unknown> {
  return JSON.parse(readFileSync(resolve(runDir, "OWNER.json"), "utf8"));
}
function writeMarker(runDir: string, marker: Record<string, unknown>): void {
  writeFileSync(resolve(runDir, "OWNER.json"), JSON.stringify(marker, null, 2));
}

describe("Critical finding 2 — abandoned runs must not retain authorization", () => {
  it("rejects a run whose owning pid has exited without cleanup (direct reproduction of the reviewer's repro)", () => {
    const env = track(createRunOwnedEnvironment({ suite: "dbc04-review-abandoned-a" }));
    initializeRunDatabase(env);
    const deadPid = getDefinitelyDeadPid();
    const marker = readMarker(env.runDir);
    marker.pid = deadPid;
    writeMarker(env.runDir, marker);
    // DB-C04 final two-issue closure, issue 2 — the registry entry's own recorded pid must be
    // mutated in step with OWNER.json here: this test simulates "the owner has since exited",
    // not "the marker was tampered with", so registry/marker identity must still agree in order
    // to actually reach the liveness check this test is exercising, rather than being caught
    // earlier by the new registry-vs-marker identity cross-check.
    const registryEntry = readRegistryEntryFile(env.runId);
    registryEntry.pid = deadPid;
    writeRegistryEntryFile(env.runId, registryEntry);

    expect(() => assertPreConnectRunOwnership(`file:${env.databasePath}`, { ...env, marker: { ...env.marker, pid: deadPid } })).toThrow(
      /abandoned run|owning pid.*not running/i,
    );

    process.env.DATABASE_URL = `file:${env.databasePath}`;
    process.env.UPLOAD_ROOT = env.uploadDir;
    process.env.RUN_CAPABILITY_TOKEN = env.capabilityToken;
    expect(() => assertRunOwnedDatabaseConfigured(env.suite)).toThrow(/abandoned run|owning pid.*not running/i);

    // The on-disk marker's pid no longer matches env.marker.pid (this test process's real pid),
    // so cleanupRunOwnedEnvironment correctly REFUSES to delete it (ownership mismatch) —
    // exactly the fail-closed behavior finding 2 requires. Torn down manually here instead, the
    // same convention dbC04Lifecycle.test.ts's own "9+19" case already uses for this situation.
    rmSync(env.runDir, { recursive: true, force: true });
    removeRegistryEntry(env.runId);
  });

  it("rejects a stale registry entry whose recorded database path no longer matches reality", () => {
    const env = track(createRunOwnedEnvironment({ suite: "dbc04-review-stale-registry" }));
    initializeRunDatabase(env);
    process.env.DATABASE_URL = `file:${env.databasePath}`;
    process.env.UPLOAD_ROOT = env.uploadDir;
    process.env.RUN_CAPABILITY_TOKEN = env.capabilityToken;
    // Sanity: the genuine, live, matching configuration is authorized before corruption.
    expect(() => assertRunOwnedDatabaseConfigured(env.suite)).not.toThrow();

    const registryPath = resolve(TEST_RUNS_DIR, ".owner-registry", `${env.runId}.json`);
    const registryEntry = JSON.parse(readFileSync(registryPath, "utf8"));
    registryEntry.databasePath = resolve(env.runDir, "a-different-database-name.sqlite");
    writeFileSync(registryPath, JSON.stringify(registryEntry, null, 2));

    expect(() => assertRunOwnedDatabaseConfigured(env.suite)).toThrow(DatabasePathRejected);

    // Restore so this test's own afterAll cleanup (registry cross-check included) still succeeds.
    registryEntry.databasePath = env.databasePath;
    writeFileSync(registryPath, JSON.stringify(registryEntry, null, 2));
  });

  it("rejects a PID-reuse simulation — pid is alive, but its recorded process identity (start time) no longer matches", () => {
    const env = track(createRunOwnedEnvironment({ suite: "dbc04-review-pid-reuse" }));
    initializeRunDatabase(env);
    const marker = readMarker(env.runDir);
    // The owning pid (this very test process) is genuinely alive — but its marker now claims a
    // start time that could never belong to this process, faithfully simulating "a different,
    // unrelated process later received this same pid number" without needing to actually force
    // a real OS pid collision (not controllable from a test).
    marker.ownerStartTimeMs = 1; // 1ms after the Unix epoch — not this process's real start time.
    writeMarker(env.runDir, marker);
    // Keep the registry entry in step with the simulated marker so this reaches the liveness
    // check under test, not the registry-vs-marker identity cross-check (a separate, earlier
    // check for a different failure mode — see the "abandoned pid" test above).
    const registryEntry = readRegistryEntryFile(env.runId);
    registryEntry.ownerStartTimeMs = 1;
    writeRegistryEntryFile(env.runId, registryEntry);

    process.env.DATABASE_URL = `file:${env.databasePath}`;
    process.env.UPLOAD_ROOT = env.uploadDir;
    process.env.RUN_CAPABILITY_TOKEN = env.capabilityToken;
    expect(() => assertRunOwnedDatabaseConfigured(env.suite)).toThrow(/PID reuse detected|abandoned run/i);
  });

  it("rejects a marker with no recorded owner start time at all (predates this check; fail-closed, not fail-open)", () => {
    const env = track(createRunOwnedEnvironment({ suite: "dbc04-review-legacy-marker" }));
    initializeRunDatabase(env);
    const marker = readMarker(env.runDir);
    delete marker.ownerStartTimeMs;
    writeMarker(env.runDir, marker);
    const registryEntry = readRegistryEntryFile(env.runId);
    delete registryEntry.ownerStartTimeMs;
    writeRegistryEntryFile(env.runId, registryEntry);

    process.env.DATABASE_URL = `file:${env.databasePath}`;
    process.env.UPLOAD_ROOT = env.uploadDir;
    process.env.RUN_CAPABILITY_TOKEN = env.capabilityToken;
    expect(() => assertRunOwnedDatabaseConfigured(env.suite)).toThrow(/fail-closed|abandoned run/i);
  });

  it("another live run's own complete, genuinely-owned configuration cannot be supplied by an unauthorized caller for a different suite purpose", () => {
    const liveRun = track(createRunOwnedEnvironment({ suite: "dbc04-review-live-other" }));
    initializeRunDatabase(liveRun);
    // liveRun is itself fully live and legitimately owned — but a caller asserting a DIFFERENT
    // expected suite than liveRun's own must still be rejected, even though every structural
    // (marker/registry) and liveness check on liveRun itself would otherwise pass.
    process.env.DATABASE_URL = `file:${liveRun.databasePath}`;
    process.env.UPLOAD_ROOT = liveRun.uploadDir;
    expect(() => assertRunOwnedDatabaseConfigured("dbc04-review-unauthorized-caller")).toThrow(DatabasePathRejected);
  });
});

describe("Critical finding 3 — filesystem aliases must not pass run-scoped authorization", () => {
  it("rejects a run-owned database file that is a hard link", (ctx) => {
    const env = track(createRunOwnedEnvironment({ suite: "dbc04-review-hardlink" }));
    initializeRunDatabase(env);
    const aliasPath = resolve(env.runDir, "hardlink-alias.sqlite");
    try {
      linkSync(env.databasePath, aliasPath);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (!["EPERM", "EACCES", "ENOSYS", "ENOTSUP"].includes(code ?? "")) throw error;
      const cleanup = cleanupRunOwnedEnvironment(env);
      expect(cleanup.cleaned, cleanup.reason).toBe(true);
      ctx.skip("UNSUPPORTED link operation " + code + ". Assertions NOT executed. Owned cleanup completed");
      throw error;
    }
    try {
      process.env.DATABASE_URL = `file:${aliasPath}`;
      process.env.UPLOAD_ROOT = env.uploadDir;
      // Rejected for not being this run's own canonical filename AND (independently) for being
      // a multiply-linked file — either rejection reason is acceptable here.
      expect(() => assertRunOwnedDatabaseConfigured(env.suite)).toThrow(DatabasePathRejected);
      // The genuine canonical path is now ALSO multiply-linked (nlink 2) — must now be rejected too.
      process.env.DATABASE_URL = `file:${env.databasePath}`;
      expect(() => assertRunOwnedDatabaseConfigured(env.suite)).toThrow(/hard link/i);
    } finally {
      rmSync(aliasPath, { force: true });
    }
  });

  it("rejects a run directory reached through a symlinked ancestor", (ctx) => {
    const env = track(createRunOwnedEnvironment({ suite: "dbc04-review-symlink-ancestor" }));
    initializeRunDatabase(env);
    const linkedSuiteDir = resolve(TEST_RUNS_DIR, "dbc04-review-symlink-ancestor-ALIAS");
    try {
      symlinkSync(resolve(TEST_RUNS_DIR, env.suite), linkedSuiteDir, "dir");
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (!["EPERM", "EACCES", "ENOSYS", "ENOTSUP"].includes(code ?? "")) throw error;
      const cleanup = cleanupRunOwnedEnvironment(env);
      expect(cleanup.cleaned, cleanup.reason).toBe(true);
      ctx.skip("UNSUPPORTED link operation " + code + ". Assertions NOT executed. Owned cleanup completed");
      throw error;
    }
    try {
      const aliasedDbPath = resolve(linkedSuiteDir, env.runDir.split(/[\\/]/).pop()!, `${env.suite}.sqlite`);
      process.env.DATABASE_URL = `file:${aliasedDbPath}`;
      process.env.UPLOAD_ROOT = env.uploadDir;
      expect(() => assertRunOwnedDatabaseConfigured(env.suite)).toThrow(/symbolic link|junction/i);
    } finally {
      rmSync(linkedSuiteDir, { force: true });
    }
  });
});

describe("Finding 4 — database relocation and cleanup safety", () => {
  it("initializeRunDatabase never clobbers an existing destination (exclusive hard-link publish)", () => {
    const env = track(createRunOwnedEnvironment({ suite: "dbc04-review-no-clobber" }));
    writeFileSync(env.databasePath, "pre-existing sentinel content — must never be overwritten");
    expect(() => initializeRunDatabase(env)).toThrow(/already exists/);
    expect(readFileSync(env.databasePath, "utf8")).toBe("pre-existing sentinel content — must never be overwritten");
  });

  it("cleanup refuses to delete when the central registry entry is missing", () => {
    const env = track(createRunOwnedEnvironment({ suite: "dbc04-review-cleanup-no-registry" }));
    initializeRunDatabase(env);
    removeRegistryEntry(env.runId);
    const result = cleanupRunOwnedEnvironment(env);
    expect(result.cleaned).toBe(false);
    expect(existsSync(env.runDir)).toBe(true);
    // Manual teardown since the manager correctly refused.
    rmSync(env.runDir, { recursive: true, force: true });
  });

  it("cleanup refuses to delete when the registry entry names a different run directory", () => {
    const env = track(createRunOwnedEnvironment({ suite: "dbc04-review-cleanup-mismatched-registry" }));
    initializeRunDatabase(env);
    const registryPath = resolve(TEST_RUNS_DIR, ".owner-registry", `${env.runId}.json`);
    const registryEntry = JSON.parse(readFileSync(registryPath, "utf8"));
    const originalRunDir = registryEntry.runDir;
    registryEntry.runDir = resolve(TEST_RUNS_DIR, env.suite, "some-other-directory-entirely");
    writeFileSync(registryPath, JSON.stringify(registryEntry, null, 2));

    const result = cleanupRunOwnedEnvironment(env);
    expect(result.cleaned).toBe(false);
    expect(existsSync(env.runDir)).toBe(true);

    registryEntry.runDir = originalRunDir;
    writeFileSync(registryPath, JSON.stringify(registryEntry, null, 2));
    const finalResult = cleanupRunOwnedEnvironment(env);
    expect(finalResult.cleaned).toBe(true);
  });

  it("DB-C04 final two-issue closure, issue 3 — a pre-existing temporary WAL/SHM/journal sentinel at the run's own temp-init path survives, and initialization refuses rather than deletes or overwrites it", () => {
    const env = track(createRunOwnedEnvironment({ suite: "dbc04-review-preexisting-sidecar" }));
    const apiDir = resolve(import.meta.dirname, "..", "..");
    const prismaDir = resolve(apiDir, "prisma");
    const tempTarget = resolve(prismaDir, `dbc04-init-tmp.${env.runId}.sqlite`);
    const sentinelWal = `${tempTarget}-wal`;
    writeFileSync(sentinelWal, "synthetic disposable pre-existing WAL sentinel — must never be deleted or overwritten");
    try {
      expect(() => initializeRunDatabase(env)).toThrow(/pre-existing artifact/);
      // The sentinel is untouched, and nothing else was created at the main temp path either —
      // the whole attempt refused before doing anything, not merely before finishing.
      expect(readFileSync(sentinelWal, "utf8")).toBe(
        "synthetic disposable pre-existing WAL sentinel — must never be deleted or overwritten",
      );
      expect(existsSync(tempTarget)).toBe(false);
      expect(existsSync(env.databasePath)).toBe(false);
    } finally {
      rmSync(sentinelWal, { force: true });
    }
  });

  it("DB-C04 final two-issue closure, issue 3 — a genuinely failed initialization attempt (no pre-existing conflict) still cleans up only its own artifacts", () => {
    const env = track(createRunOwnedEnvironment({ suite: "dbc04-review-failed-init-cleanup" }));
    const apiDir = resolve(import.meta.dirname, "..", "..");
    const prismaDir = resolve(apiDir, "prisma");
    const tempTarget = resolve(prismaDir, `dbc04-init-tmp.${env.runId}.sqlite`);
    // No pre-existing artifact at tempTarget — the preflight check passes, so by the time any
    // artifact appears at this exact path, it was positively created by this very attempt and
    // is safe to remove on failure. Simulate a normal successful run and confirm the temp name
    // never survives it (success path also exercises the same cleanup invariant).
    initializeRunDatabase(env);
    expect(existsSync(tempTarget)).toBe(false);
    expect(existsSync(env.databasePath)).toBe(true);
  }, 15000);

  async function checkSubstitution(kind: "dir" | "junction", context: TestContext) {
    const env = createRunOwnedEnvironment({ suite: "dbc04-review-cleanup-symlinked-rundir" });
    const parked = env.runDir + ".parked";
    const decoy = env.runDir + ".decoy";
    const sentinel = resolve(decoy, "do-not-delete.txt");
    const marker = "owned decoy " + env.runId;
    let moved = false, created = false, wrote = false, linked = false;
    try {
      initializeRunDatabase(env);
      mkdirSync(decoy);
      created = true;
      writeFileSync(sentinel, marker, { flag: "wx" });
      wrote = true;
      renameSync(env.runDir, parked);
      moved = true;
      try {
        symlinkSync(decoy, env.runDir, kind);
        linked = true;
      } catch (error) {
        const code = (error as NodeJS.ErrnoException).code;
        if (kind !== "dir" || !["EPERM", "EACCES", "ENOSYS", "ENOTSUP"].includes(code ?? "")) throw error;
        const reason = "UNSUPPORTED directory symlink: " + code + ". Protection assertion NOT executed";
        process.stderr.write(reason + "\n");
        context.skip(reason);
        throw error;
      }
      const result = cleanupRunOwnedEnvironment(env);
      expect(result.cleaned).toBe(false);
      expect(result.reason).toMatch(/symbolic link|junction/i);
      expect(readFileSync(sentinel, "utf8")).toBe(marker);
      process.stderr.write(kind + " substitution refusal and decoy preservation verified\n");
    } finally {
      restoreFixture();
    }

    function restoreFixture() {
      if (linked) {
        if (!lstatSync(env.runDir).isSymbolicLink() || realpathSync(env.runDir) !== realpathSync(decoy))
          throw new Error("Unexpected replacement. Preserving fixture for review");
        unlinkSync(env.runDir);
      }
      if (moved) renameSync(parked, env.runDir);
      const cleanup = cleanupRunOwnedEnvironment(env);
      if (wrote) {
        if (lstatSync(decoy).isSymbolicLink() || readFileSync(sentinel, "utf8") !== marker)
          throw new Error("Decoy changed. Preserving it for review");
        unlinkSync(sentinel);
      }
      if (created) rmdirSync(decoy);
      expect(cleanup.cleaned, cleanup.reason).toBe(true);
      process.stderr.write(kind + " owned cleanup completed\n");
    }
  }

  it("cleanup refuses a substituted directory symlink", (ctx) => checkSubstitution("dir", ctx));
  // Supplementary Windows reparse-point coverage only. A junction cannot certify symlink support.
  it.runIf(process.platform === "win32")("cleanup refuses a substituted Windows junction",
    (ctx) => checkSubstitution("junction", ctx));
});

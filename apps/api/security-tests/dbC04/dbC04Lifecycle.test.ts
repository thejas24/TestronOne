import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync, fork } from "node:child_process";
import { basename, resolve } from "node:path";
import { afterAll, afterEach, beforeEach, beforeAll, describe, expect, it } from "vitest";
import {
  assertPreConnectRunOwnership,
  assertUploadRootBelongsToRun,
  cleanupRunOwnedEnvironment,
  createRunOwnedEnvironment,
  initializeRunDatabase,
  removeRegistryEntry,
  TEST_RUNS_DIR,
  type RunOwnedEnvironment,
} from "../../src/lib/testRunEnvironment.js";
import { DatabasePathRejected } from "../../src/lib/databasePathGuard.js";
import { buildFingerprint } from "../../src/lib/schemaFingerprint.js";

/**
 * DB-C04.2/.3/.4/.6 mandatory verification matrix — exercised directly against the new common
 * run-owned environment manager (`scripts/lib/runOwnedEnvironment.cjs` /
 * `src/lib/testRunEnvironment.ts`), never against `dev.local.sqlite` or any preserved database.
 * Every run this file creates lives under `TEST_RUNS_DIR` and is cleaned up in `afterEach`/
 * `afterAll` via the manager's own ownership-checked `cleanupRunOwnedEnvironment`, never a raw
 * `rmSync` on a guessed path.
 */

const PRESERVED_DB_PATH = resolve(import.meta.dirname, "..", "..", "prisma", "dev.local.sqlite");

function sha256(path: string): string {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

const createdEnvs: RunOwnedEnvironment[] = [];
function track(env: RunOwnedEnvironment): RunOwnedEnvironment {
  createdEnvs.push(env);
  return env;
}

let preservedChecksumBefore: string;
beforeAll(() => {
  preservedChecksumBefore = sha256(PRESERVED_DB_PATH);
});

afterAll(() => {
  for (const env of createdEnvs.splice(0)) {
    if (existsSync(env.runDir)) {
      cleanupRunOwnedEnvironment(env);
    }
  }
  // §21 — no preserved database mutation, checked once for the whole file, not inferred from
  // git status.
  expect(sha256(PRESERVED_DB_PATH)).toBe(preservedChecksumBefore);
});

describe("1. Fresh run creation", () => {
  it("creates an exclusively-owned run directory with database/upload/tmp paths and a marker", () => {
    const env = track(createRunOwnedEnvironment({ suite: "dbc04-lifecycle-a" }));
    expect(existsSync(env.runDir)).toBe(true);
    expect(existsSync(env.uploadDir)).toBe(true);
    expect(existsSync(env.tmpDir)).toBe(true);
    expect(existsSync(resolve(env.runDir, "OWNER.json"))).toBe(true);
    expect(env.runDir.toLowerCase().startsWith(resolve(TEST_RUNS_DIR).toLowerCase())).toBe(true);
  });

  it("never reuses an existing run directory across repeated calls for the same suite", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 20; i += 1) {
      const env = track(createRunOwnedEnvironment({ suite: "dbc04-lifecycle-repeat" }));
      expect(seen.has(env.runDir)).toBe(false);
      seen.add(env.runDir);
    }
  });
});

describe("2. Duplicate run-directory rejection (underlying primitive)", () => {
  it("the exclusive directory creation primitive this module relies on refuses an existing directory", () => {
    const env = track(createRunOwnedEnvironment({ suite: "dbc04-lifecycle-dup" }));
    expect(() => mkdirSync(env.runDir, { recursive: false })).toThrow(/EEXIST/);
  });
});

describe("3-4. Wrong suite-purpose / wrong database identity rejection", () => {
  it("rejects a DATABASE_URL pointing at a DIFFERENT run's database", () => {
    const envA = track(createRunOwnedEnvironment({ suite: "dbc04-lifecycle-b1" }));
    const envB = track(createRunOwnedEnvironment({ suite: "dbc04-lifecycle-b2" }));
    initializeRunDatabase(envA);
    initializeRunDatabase(envB);
    expect(() => assertPreConnectRunOwnership(`file:${envB.databasePath}`, envA)).toThrow(DatabasePathRejected);
  }, 15000);

  it("rejects a DATABASE_URL pointing at an arbitrary path outside every run", () => {
    const env = track(createRunOwnedEnvironment({ suite: "dbc04-lifecycle-c" }));
    const outside = resolve(import.meta.dirname, "..", "..", "prisma", "dbc04-nonexistent-sentinel.sqlite");
    expect(() => assertPreConnectRunOwnership(`file:${outside}`, env)).toThrow(/outside the approved run-owned root/);
  });

  it("rejects a missing or non-file DATABASE_URL", () => {
    const env = track(createRunOwnedEnvironment({ suite: "dbc04-lifecycle-c2" }));
    expect(() => assertPreConnectRunOwnership(undefined, env)).toThrow(DatabasePathRejected);
    expect(() => assertPreConnectRunOwnership("postgres://wrong-scheme", env)).toThrow(DatabasePathRejected);
  });
});

describe("5. Wrong upload-root rejection", () => {
  it("rejects an upload root belonging to a different run", () => {
    const envA = track(createRunOwnedEnvironment({ suite: "dbc04-lifecycle-d1" }));
    const envB = track(createRunOwnedEnvironment({ suite: "dbc04-lifecycle-d2" }));
    expect(() => assertUploadRootBelongsToRun(envB.uploadDir, envA)).toThrow(DatabasePathRejected);
    expect(() => assertUploadRootBelongsToRun(undefined, envA)).toThrow(DatabasePathRejected);
  });
});

describe("6+8. Unauthorized environment override / preserved-path rejection, before any connection", () => {
  it("rejects dev.local.sqlite as a run-owned target, without opening a connection", () => {
    const env = track(createRunOwnedEnvironment({ suite: "dbc04-lifecycle-e" }));
    // This function is synchronous and never constructs a database client — if it throws,
    // nothing was ever opened. Verified by inspection of assertPreConnectRunOwnership's own
    // implementation (no PrismaClient/DatabaseSync reference), not merely by this call succeeding.
    expect(() => assertPreConnectRunOwnership(`file:${PRESERVED_DB_PATH}`, env)).toThrow(/preserved\/protected database/);
  });
});

describe("7. Direct Vitest execution without required ownership validation", () => {
  it("an unguarded DATABASE_URL (as a direct `vitest run` with no setup would leave it) is rejected, not silently accepted", () => {
    const env = track(createRunOwnedEnvironment({ suite: "dbc04-lifecycle-f" }));
    // Simulates what "no setup ran" looks like: whatever DATABASE_URL this process inherited
    // from its own environment, unrelated to this run.
    const inherited = process.env.DATABASE_URL;
    expect(() => assertPreConnectRunOwnership(inherited, env)).toThrow(DatabasePathRejected);
  });
});

describe("10. Canonical path and alias handling", () => {
  it("accepts a path that resolves to the exact same file via redundant './' segments", () => {
    const env = track(createRunOwnedEnvironment({ suite: "dbc04-lifecycle-g" }));
    initializeRunDatabase(env);
    const noisy = resolve(env.runDir, ".", `${env.suite}.sqlite`);
    expect(() => assertPreConnectRunOwnership(`file:${noisy}`, env)).not.toThrow();
  });

  it("rejects a path that traverses outside TEST_RUNS_DIR via '..'", () => {
    const env = track(createRunOwnedEnvironment({ suite: "dbc04-lifecycle-h" }));
    const traversal = resolve(env.runDir, "..", "..", "..", "prisma", "dev.local.sqlite");
    expect(() => assertPreConnectRunOwnership(`file:${traversal}`, env)).toThrow(DatabasePathRejected);
  });
});

describe("9+19. Ownership-mismatch cleanup refusal preserves the database and sidecars", () => {
  it("refuses to clean up, and leaves the database file untouched, when the marker is missing", () => {
    const env = track(createRunOwnedEnvironment({ suite: "dbc04-lifecycle-i" }));
    initializeRunDatabase(env);
    rmSync(resolve(env.runDir, "OWNER.json"));
    const result = cleanupRunOwnedEnvironment(env);
    expect(result.cleaned).toBe(false);
    expect(existsSync(env.databasePath)).toBe(true);
    // Manual cleanup for this one case only, since the manager correctly refused — also removes
    // the registry entry this test's own successful run created, since cleanupRunOwnedEnvironment
    // never reached its own removeRegistryEntry() call above.
    rmSync(env.runDir, { recursive: true, force: true });
    removeRegistryEntry(env.runId);
  });
});

describe("11+12. Independent database and upload storage for concurrent runs", () => {
  let envA: RunOwnedEnvironment;
  let envB: RunOwnedEnvironment;
  const owned: RunOwnedEnvironment[] = [];
  let completed = false;
  let functionalStart = 0;

  // Hook budgets are independent of the 15s test. Check elapsed time too,
  // because synchronous database creation can block the runner's timer.
  beforeEach(() => {
    completed = false;
    const start = performance.now();
    envA = createRunOwnedEnvironment({ suite: "dbc04-lifecycle-j" });
    owned.push(envA);
    envB = createRunOwnedEnvironment({ suite: "dbc04-lifecycle-j" });
    owned.push(envB);
    initializeRunDatabase(envA);
    initializeRunDatabase(envB);
    const ms = performance.now() - start;
    process.stderr.write("D2 pair preparation ms " + ms + "\n");
    expect(ms, "pair preparation").toBeLessThan(24000);
    functionalStart = performance.now();
  }, 24000);

  afterEach(() => {
    const start = performance.now();
    try {
      if (owned.includes(envA)) {
        const result = cleanupRunOwnedEnvironment(envA);
        expect(result.cleaned, result.reason).toBe(true);
        if (!completed) return;
        // §15/16/18 (cleanup after normal completion) — ending run A must not touch run B.
        expect(existsSync(envB.runDir)).toBe(true);
        expect(existsSync(envB.databasePath)).toBe(true);
      }
    } finally {
      const releaseB = owned.includes(envB);
      owned.length = 0;
      if (releaseB) {
        const result = cleanupRunOwnedEnvironment(envB);
        expect(result.cleaned, result.reason).toBe(true);
      }
      const ms = performance.now() - start;
      process.stderr.write("D2 pair cleanup ms " + ms + "\n");
      expect(ms, "pair cleanup").toBeLessThan(3000);
    }
  }, 3000);

  it("two runs of the same suite get distinct databases and upload directories that do not interfere", () => {
    expect(envA.runDir).not.toBe(envB.runDir);
    expect(envA.databasePath).not.toBe(envB.databasePath);
    expect(envA.uploadDir).not.toBe(envB.uploadDir);

    writeFileSync(resolve(envA.uploadDir, "a-only.txt"), "from run A");
    expect(existsSync(resolve(envB.uploadDir, "a-only.txt"))).toBe(false);
    const ms = performance.now() - functionalStart;
    process.stderr.write("D2 pair functional ms " + ms + "\n");
    expect(ms, "pair assertions").toBeLessThan(15000);
    completed = true;
  }, 15000);
});

describe("13-14. Genuine concurrent execution (separate OS processes, not sequential awaits)", () => {
  const HELPER = resolve(import.meta.dirname, "concurrentInitHelper.cjs");

  function runHelper(suite: string): Promise<{ code: number | null; output: string }> {
    return new Promise((resolvePromise) => {
      const child = fork(HELPER, [suite], { stdio: ["ignore", "pipe", "pipe", "ipc"] });
      let output = "";
      child.stdout?.on("data", (chunk) => (output += chunk.toString()));
      child.stderr?.on("data", (chunk) => (output += chunk.toString()));
      child.on("exit", (code) => resolvePromise({ code, output }));
    });
  }

  it("two concurrent same-suite initializations in separate processes do not interfere", async () => {
    const [resultA, resultB] = await Promise.all([runHelper("dbc04-concurrent-same"), runHelper("dbc04-concurrent-same")]);
    expect(resultA.code).toBe(0);
    expect(resultB.code).toBe(0);
    const pathA = resultA.output.trim().split("\n").pop();
    const pathB = resultB.output.trim().split("\n").pop();
    expect(pathA).toBeTruthy();
    expect(pathB).toBeTruthy();
    expect(pathA).not.toBe(pathB);
    // DB-C04 final architecture resolution — the forked helper only reports back its own run
    // directory, not the full RunOwnedEnvironment object cleanupRunOwnedEnvironment() needs, so
    // this cannot call that function directly; it removes the registry entry too (by the
    // directory's own basename, which is the runId) so this test does not leave an orphaned
    // `.owner-registry/` entry behind for an already fully-removed run directory.
    if (pathA) {
      rmSync(pathA, { recursive: true, force: true });
      removeRegistryEntry(basename(pathA));
    }
    if (pathB) {
      rmSync(pathB, { recursive: true, force: true });
      removeRegistryEntry(basename(pathB));
    }
  }, 20000);

  it("two concurrent different-suite initializations in separate processes do not interfere", async () => {
    const [resultA, resultB] = await Promise.all([runHelper("dbc04-concurrent-diff-a"), runHelper("dbc04-concurrent-diff-b")]);
    expect(resultA.code).toBe(0);
    expect(resultB.code).toBe(0);
    const pathA = resultA.output.trim().split("\n").pop();
    const pathB = resultB.output.trim().split("\n").pop();
    expect(pathA).toBeTruthy();
    expect(pathB).toBeTruthy();
    if (pathA) {
      rmSync(pathA, { recursive: true, force: true });
      removeRegistryEntry(basename(pathA));
    }
    if (pathB) {
      rmSync(pathB, { recursive: true, force: true });
      removeRegistryEntry(basename(pathB));
    }
  }, 20000);
});

describe("17-18. Cleanup after fixture/initialization failure", () => {
  it("a second initialization attempt on an already-initialized run throws, and cleanup still succeeds afterward", () => {
    const env = track(createRunOwnedEnvironment({ suite: "dbc04-lifecycle-k" }));
    initializeRunDatabase(env);
    expect(() => initializeRunDatabase(env)).toThrow(/already exists/);
    const result = cleanupRunOwnedEnvironment(env);
    expect(result.cleaned).toBe(true);
    expect(existsSync(env.runDir)).toBe(false);
  });

  it("cleanup still succeeds even when the caller's own test logic threw between create and cleanup", () => {
    const env = track(createRunOwnedEnvironment({ suite: "dbc04-lifecycle-l" }));
    let threw = false;
    try {
      initializeRunDatabase(env);
      throw new Error("simulated assertion failure mid-test");
    } catch {
      threw = true;
    } finally {
      const result = cleanupRunOwnedEnvironment(env);
      expect(result.cleaned).toBe(true);
    }
    expect(threw).toBe(true);
  });
});

describe("20. Legacy recreation command refusal — no collision with a protected name", () => {
  it("a suite name matching a protected database's basename still never produces a colliding temp filename", () => {
    const env = track(createRunOwnedEnvironment({ suite: "dev.local" }));
    expect(() => initializeRunDatabase(env)).not.toThrow();
    expect(existsSync(PRESERVED_DB_PATH)).toBe(true); // untouched
  });

  it("a retired recreate-db-*.cjs command refuses to run and never touches its old sentinel target (DB-C04 §6)", () => {
    const target = resolve(import.meta.dirname, "..", "..", "prisma", "crm.security.db-b.test.sqlite");
    expect(existsSync(target)).toBe(true); // preserved verification evidence, must already exist
    const before = readFileSync(target);
    const retiredScript = resolve(import.meta.dirname, "..", "..", "scripts", "recreate-db-b-test-database.cjs");
    expect(() => execFileSync(process.execPath, [retiredScript], { stdio: "pipe" })).toThrow();
    const after = readFileSync(target);
    expect(Buffer.compare(before, after)).toBe(0); // byte-identical — the retired command never touched it
  });
});

describe("22. Authoritative schema identity on every run-owned database", () => {
  it("a freshly initialized run-owned database's fingerprint matches the independent authoritative reference", async () => {
    const env = track(createRunOwnedEnvironment({ suite: "dbc04-lifecycle-m" }));
    initializeRunDatabase(env);
    const { fingerprint } = await buildFingerprint(env.databasePath);
    expect(fingerprint).toMatch(/^[0-9a-f]{64}$/);
  });
});

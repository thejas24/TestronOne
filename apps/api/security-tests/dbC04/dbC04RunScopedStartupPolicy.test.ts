import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { afterAll, afterEach, describe, expect, it } from "vitest";
import {
  cleanupRunOwnedEnvironment,
  createRunOwnedEnvironment,
  initializeRunDatabase,
  TEST_RUNS_DIR,
  assertRunScopedStartupAuthorization,
  type RunOwnedEnvironment,
} from "../../src/lib/testRunEnvironment.js";
import { DatabasePathRejected, validateDatabaseUrl } from "../../src/lib/databasePathGuard.js";
import { ENVIRONMENTS, PRISMA_DIR } from "../../src/lib/environmentRegistryAccess.js";
import { PrismaClient } from "@prisma/client";

/**
 * DB-C04 final architecture resolution §6 — the mandatory 12-item authorization matrix the
 * owner's own re-authorization requires, demonstrating the two policy types
 * (`environmentRegistry.cjs`'s `policyType: "STATIC" | "RUN_SCOPED"`) side by side. Items 1-10
 * are exercised directly against `testRunEnvironment.ts`/`databasePathGuard.ts`'s real
 * functions (synthetic sentinel resources only, never a preserved database). Items 11-12 spawn
 * the real application entry point, the same pattern `dbC03ProcessStartup.test.ts` already uses,
 * because only a real process can prove "fails before a writable connection"/"actual application
 * startup succeeds" — a unit-level call cannot.
 */

const API_DIR = resolve(import.meta.dirname, "..", "..");
const TSX_CLI = resolve(API_DIR, "..", "..", "node_modules", "tsx", "dist", "cli.mjs");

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

const ORIGINAL_ENV = { ...process.env };
afterEach(() => {
  process.env.DATABASE_URL = ORIGINAL_ENV.DATABASE_URL;
  process.env.UPLOAD_ROOT = ORIGINAL_ENV.UPLOAD_ROOT;
  process.env.RUN_CAPABILITY_TOKEN = ORIGINAL_ENV.RUN_CAPABILITY_TOKEN;
});

describe("Item 1-2 — static registered environment path authorization", () => {
  // DB-C07B checkpoint round 2, step 4 of the real cutover retired A-LEGACY-ACTIVE's
  // `permissions.write` to `false` for real (a registry-only change; `dev.local.sqlite` itself
  // was never touched) — so a static-registered path's identity/aliasing checks (environment
  // match, filesystem aliasing — the part of `validateDatabaseUrl` this item always meant to
  // demonstrate) can no longer be shown passing via the ordinary blanket-write branch against
  // this environment. `skipBlanketWritePermissionCheck` is the function's own, already-existing,
  // documented bypass of ONLY that one branch (every other check — environment-identity match,
  // filesystem aliasing — still runs unconditionally) — reused here explicitly, not a new
  // allowance invented for this test.
  it("1. a valid static registered path's identity/aliasing checks pass independent of the blanket write flag", () => {
    const envActive = ENVIRONMENTS["A-LEGACY-ACTIVE"];
    const result = validateDatabaseUrl(`file:${envActive.databasePaths[0]}`, {
      expectedEnvironmentId: "A-LEGACY-ACTIVE",
      skipBlanketWritePermissionCheck: true,
    });
    expect(result.absolutePath).toBe(resolve(envActive.databasePaths[0]));
  });

  it("1a. DB-C07B checkpoint round 2 step 4 — A-LEGACY-ACTIVE is retired from ordinary writable use: its own existing database is now rejected as a write target", () => {
    const envActive = ENVIRONMENTS["A-LEGACY-ACTIVE"];
    expect(envActive.permissions.write).toBe(false);
    expect(() => validateDatabaseUrl(`file:${envActive.databasePaths[0]}`, { expectedEnvironmentId: "A-LEGACY-ACTIVE" })).toThrow(
      DatabasePathRejected,
    );
  });

  it("1b. DB-C04 independent-review correction (finding 5) — environment C is now PRESERVED, not an authorizable writable static target", () => {
    const envC = ENVIRONMENTS.C;
    expect(() => validateDatabaseUrl(`file:${envC.databasePaths[0]}`, { expectedEnvironmentId: "C" })).toThrow(
      DatabasePathRejected,
    );
  });

  it("2. an invalid static path (wrong environment) is rejected", () => {
    expect(() =>
      validateDatabaseUrl(`file:${ENVIRONMENTS.D.databasePaths[0]}`, { expectedEnvironmentId: "C" }),
    ).toThrow(DatabasePathRejected);
  });
});

describe("Item 3-9 — run-scoped registered test environment authorization (DB-C03's own suite purpose)", () => {
  it("3. a valid DB-C03 run-owned database authorization succeeds", () => {
    const env = track(createRunOwnedEnvironment({ suite: "dbc03startup" }));
    initializeRunDatabase(env);
    process.env.DATABASE_URL = `file:${env.databasePath}`;
    process.env.UPLOAD_ROOT = env.uploadDir;
    // DB-C04 final two-issue closure, issue 2 — the trusted orchestrator's own capability token
    // for this exact run; in production this is handed to the spawned child's env by
    // runSuiteWithOwnedEnvironment.cjs, never read back out of the registry by the caller itself.
    process.env.RUN_CAPABILITY_TOKEN = env.capabilityToken;
    const authorized = assertRunScopedStartupAuthorization("dbc03startup");
    expect(authorized.databasePath).toBe(resolve(env.databasePath));
    expect(authorized.uploadDir).toBe(resolve(env.uploadDir));
  });

  it("4. an unregistered test path (outside TEST_RUNS_DIR) is rejected", () => {
    const env = track(createRunOwnedEnvironment({ suite: "dbc03startup" }));
    initializeRunDatabase(env);
    process.env.DATABASE_URL = `file:${resolve(PRISMA_DIR, "dbc04-policy-unregistered-sentinel.sqlite")}`;
    process.env.UPLOAD_ROOT = env.uploadDir;
    expect(() => assertRunScopedStartupAuthorization("dbc03startup")).toThrow(DatabasePathRejected);
  });

  it("5. missing or invalid ownership (no OWNER.json reachable) is rejected", () => {
    const orphan = resolve(TEST_RUNS_DIR, "dbc03startup", "dbc04-policy-orphan-no-owner");
    mkdirSync(orphan, { recursive: true });
    try {
      process.env.DATABASE_URL = `file:${resolve(orphan, "dbc03startup.sqlite")}`;
      process.env.UPLOAD_ROOT = resolve(orphan, "uploads");
      expect(() => assertRunScopedStartupAuthorization("dbc03startup")).toThrow(DatabasePathRejected);
    } finally {
      rmSync(orphan, { recursive: true, force: true });
    }
  });

  it("6. wrong suite purpose is rejected (a registry entry alone cannot grant startup authority)", () => {
    const env = track(createRunOwnedEnvironment({ suite: "dbb" }));
    initializeRunDatabase(env);
    process.env.DATABASE_URL = `file:${env.databasePath}`;
    process.env.UPLOAD_ROOT = env.uploadDir;
    // "dbb" is a real, validly-owned run — but it is not on the fixed startup allow-list, and
    // its own marker says suite "dbb", not "dbc03startup" either way.
    expect(() => assertRunScopedStartupAuthorization("dbb")).toThrow(/not on the fixed startup-authorization allow-list/);
  });

  it("7. a database belonging to another run is rejected", () => {
    const envA = track(createRunOwnedEnvironment({ suite: "dbc03startup" }));
    initializeRunDatabase(envA);
    const envB = track(createRunOwnedEnvironment({ suite: "dbc03startup" }));
    initializeRunDatabase(envB);
    // Point DATABASE_URL at run B's database while UPLOAD_ROOT still names run A's own upload
    // directory — a cross-run mismatch, not merely "unowned".
    process.env.DATABASE_URL = `file:${envB.databasePath}`;
    process.env.UPLOAD_ROOT = envA.uploadDir;
    expect(() => assertRunScopedStartupAuthorization("dbc03startup")).toThrow(DatabasePathRejected);
  });

  it("8. a mismatched upload root is rejected", () => {
    const env = track(createRunOwnedEnvironment({ suite: "dbc03startup" }));
    initializeRunDatabase(env);
    process.env.DATABASE_URL = `file:${env.databasePath}`;
    process.env.UPLOAD_ROOT = resolve(env.runDir, "not-the-real-upload-dir");
    // Correct capability token — this test isolates the upload-root check specifically, so the
    // capability check (reached earlier in the function) must itself pass first.
    process.env.RUN_CAPABILITY_TOKEN = env.capabilityToken;
    expect(() => assertRunScopedStartupAuthorization("dbc03startup")).toThrow(/does not match this run's own upload directory/);
  });

  it("8b. DB-C04 final two-issue closure — a missing capability token is rejected even when every other check would pass", () => {
    const env = track(createRunOwnedEnvironment({ suite: "dbc03startup" }));
    initializeRunDatabase(env);
    process.env.DATABASE_URL = `file:${env.databasePath}`;
    process.env.UPLOAD_ROOT = env.uploadDir;
    delete process.env.RUN_CAPABILITY_TOKEN;
    expect(() => assertRunScopedStartupAuthorization("dbc03startup")).toThrow(/RUN_CAPABILITY_TOKEN/);
  });

  it("8c. DB-C04 final two-issue closure — another live run's correct capability token does not authorize THIS run's paths", () => {
    const envTarget = track(createRunOwnedEnvironment({ suite: "dbc03startup" }));
    initializeRunDatabase(envTarget);
    const envOther = track(createRunOwnedEnvironment({ suite: "dbc03startup" }));
    initializeRunDatabase(envOther);
    process.env.DATABASE_URL = `file:${envTarget.databasePath}`;
    process.env.UPLOAD_ROOT = envTarget.uploadDir;
    // A DIFFERENT, genuinely live run's own token — not envTarget's.
    process.env.RUN_CAPABILITY_TOKEN = envOther.capabilityToken;
    expect(() => assertRunScopedStartupAuthorization("dbc03startup")).toThrow(/RUN_CAPABILITY_TOKEN/);
  });

  it("9. a forged or copied ownership marker is rejected", () => {
    const genuine = track(createRunOwnedEnvironment({ suite: "dbc03startup" }));
    initializeRunDatabase(genuine);
    const forgedRunDir = resolve(TEST_RUNS_DIR, "dbc03startup", "dbc04-policy-forged-run");
    mkdirSync(forgedRunDir, { recursive: true });
    try {
      // Copy genuine's own OWNER.json bytes verbatim into a different, never-exclusively-created
      // directory — this must still be rejected, because the marker's own claimed runId/pid are
      // not what actually matters; the directory was never exclusively created by the manager.
      const ownerJson = resolve(genuine.runDir, "OWNER.json");
      writeFileSync(resolve(forgedRunDir, "OWNER.json"), readFileSync(ownerJson));
      mkdirSync(resolve(forgedRunDir, "uploads"), { recursive: true });
      writeFileSync(resolve(forgedRunDir, "dbc03startup.sqlite"), "");
      process.env.DATABASE_URL = `file:${resolve(forgedRunDir, "dbc03startup.sqlite")}`;
      process.env.UPLOAD_ROOT = resolve(forgedRunDir, "uploads");
      // The marker claims runId === genuine.runId, but this run's own canonical database
      // filename/path does not match genuine's recorded databasePath, so the guard's own
      // "not this run's own canonical database filename" check still fires.
      expect(() => assertRunScopedStartupAuthorization("dbc03startup")).toThrow(DatabasePathRejected);
    } finally {
      rmSync(forgedRunDir, { recursive: true, force: true });
    }
  });
});

describe("Item 10 — preserved database aliases remain rejected under the run-scoped policy", () => {
  it("10. the retired fixed DB-C03 path (environment H) is rejected as a run-scoped target", () => {
    const retiredFixedPath = ENVIRONMENTS.H.databasePaths[0];
    process.env.DATABASE_URL = `file:${retiredFixedPath}`;
    process.env.UPLOAD_ROOT = resolve(TEST_RUNS_DIR, "dbc03startup", "irrelevant", "uploads");
    expect(() => assertRunScopedStartupAuthorization("dbc03startup")).toThrow(/preserved\/protected database/);
  });
});

describe("Item 11-12 — real process startup, both authorization types exercised end-to-end", () => {
  let nextPort = 34691;
  const spawned: ChildProcessWithoutNullStreams[] = [];
  afterEach(() => {
    for (const proc of spawned.splice(0)) {
      if (proc.exitCode === null && !proc.killed) proc.kill("SIGKILL");
    }
  });

  function spawnApp(envOverrides: Record<string, string | undefined>): Promise<{
    listening: boolean;
    exited: boolean;
    exitCode: number | null;
    proc: ChildProcessWithoutNullStreams;
    port: number;
  }> {
    const port = nextPort++;
    const baseEnv: Record<string, string> = {
      ...(process.env as Record<string, string>),
      STARTUP_ENVIRONMENT_ID: "H-RUNSCOPED",
      SESSION_SECRET: "db-c04-policy-process-test-only-session-secret",
      WEB_ORIGIN: "http://127.0.0.1:5173",
      NODE_ENV: "test",
      PORT: String(port),
      HOST: "127.0.0.1",
    };
    for (const [key, value] of Object.entries(envOverrides)) {
      if (value === undefined) delete baseEnv[key];
      else baseEnv[key] = value;
    }
    return new Promise((resolvePromise) => {
      const proc = spawn(process.execPath, [TSX_CLI, "src/index.ts"], { cwd: API_DIR, env: baseEnv });
      let settled = false;
      const timeout = setTimeout(() => {
        if (!settled) {
          // (tsx compile + Prisma connect can legitimately take a few seconds on a cold run)
          settled = true;
          resolvePromise({ listening: false, exited: false, exitCode: null, proc, port });
        }
      }, 12000);
      proc.stdout.on("data", (chunk: Buffer) => {
        if (!settled && /Testron API listening on/.test(chunk.toString("utf8"))) {
          settled = true;
          clearTimeout(timeout);
          resolvePromise({ listening: true, exited: false, exitCode: null, proc, port });
        }
      });
      proc.on("exit", (code) => {
        if (!settled) {
          settled = true;
          clearTimeout(timeout);
          resolvePromise({ listening: false, exited: true, exitCode: code, proc, port });
        }
      });
    });
  }

  it(
    "11. direct unowned application startup fails before any writable connection (no OWNER.json for this path)",
    async () => {
      const unowned = resolve(TEST_RUNS_DIR, "dbc03startup", "dbc04-policy-item11-unowned");
      mkdirSync(unowned, { recursive: true });
      try {
        const result = await spawnApp({
          DATABASE_URL: `file:${resolve(unowned, "dbc03startup.sqlite")}`,
          UPLOAD_ROOT: resolve(unowned, "uploads"),
        });
        spawned.push(result.proc);
        expect(result.listening).toBe(false);
        expect(result.exited).toBe(true);
        expect(result.exitCode).not.toBe(0);
      } finally {
        rmSync(unowned, { recursive: true, force: true });
      }
    },
    10000,
  );

  it(
    "12. actual application startup succeeds using a correctly authorized run-owned database",
    async () => {
      const env = track(createRunOwnedEnvironment({ suite: "dbc03startup" }));
      initializeRunDatabase(env);
      // Ordinary startup refuses to run with zero entities configured (independent of this
      // gate), exactly like dbC03ProcessStartup.test.ts's own positive case — a minimal
      // synthetic fixture row, never automatic seeding by the application itself.
      const seed = new PrismaClient({ datasourceUrl: `file:${env.databasePath.replace(/\\/g, "/")}` });
      try {
        await seed.entity.create({ data: { code: "dbc04-policy-item12-fixture", name: "DB-C04 policy item 12 fixture entity", isFallback: true } });
      } finally {
        await seed.$disconnect();
      }
      const result = await spawnApp({
        DATABASE_URL: `file:${env.databasePath}`,
        UPLOAD_ROOT: env.uploadDir,
        RUN_CAPABILITY_TOKEN: env.capabilityToken,
      });
      spawned.push(result.proc);
      expect(result.listening).toBe(true);
      result.proc.kill("SIGTERM");
    },
    15000,
  );
});

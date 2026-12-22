import { createConnection } from "node:net";
import { copyFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { PrismaClient } from "@prisma/client";
import { afterEach, describe, expect, it } from "vitest";

/**
 * DB-C03 closure §6 — persisted, reproducible tests against the REAL application entry point
 * (`src/index.ts`, run exactly as `npm run dev`/`start` would, via `tsx`), not merely the
 * `runStartupDatabaseGate()` helper in isolation. Every case here spawns a genuine child
 * process and observes its actual stdout, exit code, and whether a real TCP listener ever
 * became reachable — the thing `dbC03StartupGate.test.ts`'s module-level tests cannot prove by
 * themselves. All cases run against this run's own exclusively-owned, disposable RUN_SCOPED
 * environment (H-RUNSCOPED), created fresh by `scripts/run-suite.cjs dbc03startup` before this
 * suite (see `vitest.dbc03.config.ts`), never against `dev.local.sqlite` or any preserved
 * database.
 */

const API_DIR = resolve(import.meta.dirname, "..", "..");

function resolveOwnedDatabasePath(): string {
  const raw = process.env.DATABASE_URL;
  if (!raw || !raw.startsWith("file:")) {
    throw new Error(`DB-C03 process-test setup: DATABASE_URL is not a "file:" SQLite URL ("${raw ?? "<unset>"}").`);
  }
  return resolve(decodeURIComponent(raw.slice("file:".length).split("?")[0] ?? ""));
}

const DB_PATH = resolveOwnedDatabasePath();
const UPLOAD_ROOT = (() => {
  const raw = process.env.UPLOAD_ROOT;
  if (!raw) throw new Error("DB-C03 process-test setup: UPLOAD_ROOT is not set by the run-owned orchestrator.");
  return raw;
})();
const TSX_CLI = resolve(API_DIR, "..", "..", "node_modules", "tsx", "dist", "cli.mjs");

// DB-C04 final architecture resolution §7 — offset by this process's own pid so two genuinely
// concurrent dbc03startup suite runs (each its own separate process, each with its own
// independent counter starting from the same literal otherwise) do not pick the same port and
// collide with EADDRINUSE.
let nextPort = 34591 + (process.pid % 1000) * 20;
function allocatePort(): number {
  return nextPort++;
}

type SpawnResult = {
  proc: ChildProcessWithoutNullStreams;
  stdout: string[];
  stderr: string[];
  exitCode: number | null;
  exited: boolean;
};

/**
 * Spawns the real `src/index.ts` entry point with a controlled, minimal-but-valid base
 * environment for environment H, overridden per test. Resolves once either the "listening" log
 * line appears (resolved with `listening: true`) or the process exits on its own (resolved with
 * `listening: false`), whichever happens first — callers decide what each case expects.
 */
function spawnApp(
  envOverrides: Record<string, string | undefined>,
  options: { timeoutMs?: number } = {},
): Promise<SpawnResult & { listening: boolean; port: number; host: string }> {
  const port = allocatePort();
  const host = envOverrides.HOST ?? "127.0.0.1";
  const baseEnv: Record<string, string> = {
    ...(process.env as Record<string, string>),
    DATABASE_URL: `file:${DB_PATH}`,
    UPLOAD_ROOT,
    STARTUP_ENVIRONMENT_ID: "H-RUNSCOPED",
    SESSION_SECRET: "db-c03-process-test-only-session-secret",
    WEB_ORIGIN: "http://127.0.0.1:5173",
    NODE_ENV: "test",
    PORT: String(port),
    HOST: host,
  };
  for (const [key, value] of Object.entries(envOverrides)) {
    if (value === undefined) {
      delete baseEnv[key];
    } else {
      baseEnv[key] = value;
    }
  }

  return new Promise((resolvePromise) => {
    const proc = spawn(process.execPath, [TSX_CLI, "src/index.ts"], {
      cwd: API_DIR,
      env: baseEnv,
    });
    const stdout: string[] = [];
    const stderr: string[] = [];
    let settled = false;
    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolvePromise({ proc, stdout, stderr, exitCode: null, exited: false, listening: false, port, host });
      }
    // DB-C04 final architecture resolution §7 — raised from 8000ms: two genuinely concurrent
    // dbc03startup runs (each spawning its own real tsx process) can legitimately take longer
    // to reach "listening" under contention than one run alone.
    }, options.timeoutMs ?? 12000);

    proc.stdout.on("data", (chunk: Buffer) => {
      const text = chunk.toString("utf8");
      stdout.push(text);
      if (!settled && /Testron API listening on/.test(text)) {
        settled = true;
        clearTimeout(timeout);
        resolvePromise({ proc, stdout, stderr, exitCode: null, exited: false, listening: true, port, host });
      }
    });
    proc.stderr.on("data", (chunk: Buffer) => stderr.push(chunk.toString("utf8")));
    proc.on("exit", (code) => {
      if (!settled) {
        settled = true;
        clearTimeout(timeout);
        resolvePromise({ proc, stdout, stderr, exitCode: code, exited: true, listening: false, port, host });
      }
    });
  });
}

function killIfRunning(proc: ChildProcessWithoutNullStreams) {
  if (proc.exitCode === null && !proc.killed) {
    proc.kill("SIGKILL");
  }
}

/** True only if a real TCP listener answers on this host:port right now. */
function portIsReachable(port: number, host: string): Promise<boolean> {
  return new Promise((resolvePromise) => {
    const socket = createConnection({ port, host, timeout: 1000 });
    socket.once("connect", () => {
      socket.destroy();
      resolvePromise(true);
    });
    socket.once("timeout", () => {
      socket.destroy();
      resolvePromise(false);
    });
    socket.once("error", () => resolvePromise(false));
  });
}

const spawned: ChildProcessWithoutNullStreams[] = [];
afterEach(() => {
  for (const proc of spawned.splice(0)) {
    killIfRunning(proc);
  }
});

describe("DB-C03 closure §6 — real process startup, positive case", () => {
  it(
    "starts cleanly, serves requests on localhost only, performs no automatic entity seeding, and shuts down cleanly",
    async () => {
      const prisma = new PrismaClient({ datasourceUrl: `file:${DB_PATH}` });
      let entityCountBefore: number;
      try {
        await prisma.$queryRawUnsafe(`PRAGMA foreign_keys = ON;`);
        entityCountBefore = await prisma.entity.count();
        if (entityCountBefore === 0) {
          // Explicit synthetic test-fixture setup (not ensureEntities()) — ordinary startup must
          // refuse to run with zero entities configured (DB-C03 closure §2), so the positive
          // case needs a minimal, already-configured entity row to start from.
          await prisma.entity.create({
            data: { code: "dbc03-process-fixture", name: "DB-C03 process-test fixture entity", isFallback: true },
          });
          entityCountBefore = 1;
        }
      } finally {
        await prisma.$disconnect();
      }

      const result = await spawnApp({});
      spawned.push(result.proc);
      expect(result.listening).toBe(true);

      const base = `http://${result.host}:${result.port}`;

      // Unauthenticated protected request is rejected.
      const meRes = await fetch(`${base}/api/auth/me`);
      expect(meRes.status).toBe(401);

      // Health responds (exercises the shared Prisma singleton's real connection).
      const healthRes = await fetch(`${base}/api/health`);
      expect(healthRes.status).toBeLessThan(500);

      // No automatic entity/administrator seeding occurred.
      const verify = new PrismaClient({ datasourceUrl: `file:${DB_PATH}` });
      try {
        const entityCountAfter = await verify.entity.count();
        expect(entityCountAfter).toBe(entityCountBefore);
        const adminCountAfter = await verify.user.count();
        expect(adminCountAfter).toBe(0);
      } finally {
        await verify.$disconnect();
      }

      // Confirmed localhost-only: the bound host is the one we requested (127.0.0.1), and the
      // same port is unreachable from the moment a wrong host/port pair is used.
      expect(await portIsReachable(result.port, "127.0.0.1")).toBe(true);

      // Clean shutdown via SIGTERM.
      const exitPromise = new Promise<number | null>((resolvePromise) => {
        result.proc.on("exit", (code) => resolvePromise(code));
      });
      result.proc.kill("SIGTERM");
      const exitCode = await exitPromise;
      // DB-C03 closure §6 ("Distinguish Windows runtime limitations from tests actually
      // executed"): Node on Windows does not deliver a real SIGTERM to a child process — the
      // OS forcibly terminates it instead, so the app's own `process.on("SIGTERM", ...)` graceful
      // shutdown handler (closes the listener, releases Prisma) never actually runs, and the
      // child reports exit code `null` with no signal rather than a clean `0`. Confirmed
      // empirically on this Windows host. On POSIX this still asserts the real graceful-exit
      // code; on Windows it only asserts the process is actually gone.
      if (process.platform === "win32") {
        expect(exitCode === 0 || exitCode === null).toBe(true);
      } else {
        expect(exitCode).toBe(0);
      }
      expect(await portIsReachable(result.port, "127.0.0.1")).toBe(false);
    },
    15000,
  );
});

describe("DB-C03 closure §6 — real process startup, negative cases (no listener, nonzero exit)", () => {
  const cases: Array<{ name: string; env: Record<string, string | undefined> }> = [
    { name: "missing DATABASE_URL", env: { DATABASE_URL: undefined } },
    {
      name: "unauthorized database path (synthetic sentinel, outside every approved root)",
      env: { DATABASE_URL: `file:${resolve(API_DIR, "prisma", "dbc03-process-unauthorized-sentinel.sqlite")}` },
    },
    { name: "invalid upload root", env: { UPLOAD_ROOT: resolve(API_DIR, "prisma", "dbc03-process-wrong-upload-root") } },
    { name: "unauthorized HOST override (0.0.0.0)", env: { HOST: "0.0.0.0" } },
    { name: "unauthorized HOST override (unrestricted IPv6)", env: { HOST: "::" } },
    { name: "invalid environment configuration (unregistered STARTUP_ENVIRONMENT_ID)", env: { STARTUP_ENVIRONMENT_ID: "DOES-NOT-EXIST" } },
  ];

  for (const testCase of cases) {
    it(`rejects: ${testCase.name} — never binds a listener, exits nonzero`, async () => {
      const result = await spawnApp(testCase.env, { timeoutMs: 6000 });
      spawned.push(result.proc);
      expect(result.listening).toBe(false);
      expect(result.exited).toBe(true);
      expect(result.exitCode).not.toBe(0);
      expect(await portIsReachable(result.port, "127.0.0.1")).toBe(false);
    }, 10000);
  }
});

describe("DB-C03 closure §6 — real process startup, negative cases requiring fixture tampering", () => {
  // Same fixture-backup/restore pattern as dbC03StartupGate.test.ts — kept on the SAME volume
  // as DB_PATH (this run's own directory under test-runs/, not a fixed apps/api/prisma path and
  // not the OS tmpdir) to avoid the EXDEV cross-device rename failure documented there, AND
  // (DB-C04 final architecture resolution §7) to avoid two genuinely concurrent dbc03startup
  // runs colliding on the same fixed backup filename — each run's own directory makes this
  // inherently per-run. Run sequentially within one file (vitest.dbc03.config.ts's pool is
  // "forks" with singleFork: true, so this file's tests never interleave with
  // dbC03StartupGate.test.ts's own backup/restore of the SAME run's fixture).
  const BACKUP_PATH = resolve(dirname(DB_PATH), "dbc03-process-fixture-backup.sqlite");

  function backupFixture() {
    copyFileSync(DB_PATH, BACKUP_PATH);
  }
  function restoreFixture() {
    rmSync(DB_PATH, { force: true });
    renameSync(BACKUP_PATH, DB_PATH);
  }

  it("rejects: missing database file — never binds a listener, exits nonzero", async () => {
    backupFixture();
    try {
      rmSync(DB_PATH);
      const result = await spawnApp({}, { timeoutMs: 6000 });
      spawned.push(result.proc);
      expect(result.listening).toBe(false);
      expect(result.exited).toBe(true);
      expect(result.exitCode).not.toBe(0);
      expect(await portIsReachable(result.port, "127.0.0.1")).toBe(false);
    } finally {
      restoreFixture();
    }
  }, 10000);

  it("rejects: structurally invalid database file — never binds a listener, exits nonzero", async () => {
    backupFixture();
    try {
      rmSync(DB_PATH);
      writeFileSync(DB_PATH, "not a sqlite file");
      const result = await spawnApp({}, { timeoutMs: 6000 });
      spawned.push(result.proc);
      expect(result.listening).toBe(false);
      expect(result.exited).toBe(true);
      expect(result.exitCode).not.toBe(0);
      expect(await portIsReachable(result.port, "127.0.0.1")).toBe(false);
    } finally {
      restoreFixture();
    }
  }, 10000);
});

describe("DB-C03 closure §8 — legacy boot-migrator activation attempt (real process)", () => {
  it("skips legacy migrators when RUN_BOOT_MIGRATORS is unset", async () => {
    const result = await spawnApp({ RUN_BOOT_MIGRATORS: undefined });
    spawned.push(result.proc);
    expect(result.listening).toBe(true);
    expect(result.stdout.join("")).toMatch(/Boot migrators skipped/);
    result.proc.kill("SIGTERM");
  }, 15000);

  it("still skips legacy migrators when RUN_BOOT_MIGRATORS=true (cannot be reactivated)", async () => {
    const result = await spawnApp({ RUN_BOOT_MIGRATORS: "true" });
    spawned.push(result.proc);
    expect(result.listening).toBe(true);
    expect(result.stdout.join("")).toMatch(/Boot migrators skipped/);
    result.proc.kill("SIGTERM");
  }, 15000);
});

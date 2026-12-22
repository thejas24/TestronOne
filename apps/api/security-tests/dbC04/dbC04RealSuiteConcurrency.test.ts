import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

/**
 * DB-C04 §7 — genuine concurrent execution of REAL database-backed suites (not the synthetic
 * manager-only concurrency in dbC04Lifecycle.test.ts, and not two sequential awaits): spawns
 * two actual `node scripts/run-suite.cjs <suite>` child processes via `spawn` (never
 * `spawnSync`, which would block one before the other starts) and waits for both to finish,
 * confirming they genuinely overlapped in wall-clock time and that both suites' own tests still
 * pass when run against the shell, concurrently. Numbering-engine independent-connection
 * concurrency WITHIN one run (§7.C) is unchanged, pre-existing coverage inside DB-B's own test
 * file — not duplicated here.
 */
const API_DIR = resolve(import.meta.dirname, "..", "..");

// DB-C01 has its own dedicated runner (two further run-owned auxiliary databases for the
// schema-equivalence check) — every other integrated suite goes through the generic
// scripts/run-suite.cjs <name>.
function scriptArgsFor(name: string): string[] {
  if (name === "dbc01") {
    return [resolve(API_DIR, "scripts", "run-dbc01-test.cjs")];
  }
  return [resolve(API_DIR, "scripts", "run-suite.cjs"), name];
}

// Drain on timeout before the worker advances. Never search for processes by name.
const pending = new Map<ChildProcess, Promise<void>>();
async function drainPending() {
  if (!pending.size) return;
  const wait = async (ms: number) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([Promise.all([...pending.values()]), new Promise<void>(resolve => {
        timer = setTimeout(resolve, ms);
      })]);
    } finally { clearTimeout(timer); }
  };
  process.stderr.write("Incomplete concurrent run. Waiting for owned cleanup\n");
  await wait(10000);
  for (const child of pending.keys()) {
    if (!child.pid || child.exitCode !== null || child.signalCode !== null) continue;
    // Only the still-live child tree. Forced exit cannot certify fixture cleanup.
    if (process.platform === "win32") {
      const killed = spawnSync("taskkill.exe", ["/PID", String(child.pid), "/T", "/F"],
        { timeout: 3000, windowsHide: true, stdio: "ignore" });
      process.stderr.write("owned tree termination " + child.pid + " status " + killed.status + "\n");
    } else process.kill(-child.pid, "SIGKILL");
  }
  await wait(2000);
  throw new Error("Incomplete suite. Check owned fixture cleanup. Outstanding children: " + pending.size);
}
afterEach(drainPending, 20000);

function runSuite(name: string): Promise<{ code: number | null; startedAt: number; endedAt: number }> {
  const startedAt = Date.now();
  const child = spawn(process.execPath, scriptArgsFor(name), {
    cwd: API_DIR, stdio: ["ignore", "pipe", "pipe"], windowsHide: true,
    detached: process.platform !== "win32",
  });
  let output = "", failed = false;
  // Keep a bounded tail. Emit only allowlisted counters and lifecycle markers.
  const capture = (chunk: Buffer) => { output = (output + chunk.toString()).slice(-8192); };
  child.stdout.on("data", capture);
  child.stderr.on("data", capture);
  child.on("error", () => { failed = true; });
  process.stderr.write(JSON.stringify({ name, pid: child.pid, startedAt }) + "\n");
  return new Promise((resolvePromise, reject) => {
    const closed = new Promise<void>(resolve => {
      child.once("close", (code, signal) => {
        const endedAt = Date.now();
        const cleaned = output.includes("cleaned up.") && !output.includes("could not clean up");
        const counts = output.match(/\b\d+ (?:passed|failed|skipped)\b/g)?.slice(-6);
        process.stderr.write(JSON.stringify({ name, pid: child.pid, startedAt, endedAt,
          durationMs: endedAt - startedAt, code, signal, failed, cleaned, counts }) + "\n");
        pending.delete(child);
        resolve();
        if (failed || signal || (name !== "does-not-exist" && !cleaned))
          reject(new Error(name + " abnormal exit or incomplete owned cleanup"));
        else resolvePromise({ code, startedAt, endedAt });
      });
    });
    pending.set(child, closed);
  });
}

describe("DB-C04 §7 — real concurrent suite execution", () => {
  it(
    "A. two simultaneous executions of the SAME database-backed suite both pass, overlapping in wall-clock time",
    async () => {
      const [a, b] = await Promise.all([runSuite("dbc00"), runSuite("dbc00")]);
      expect(a.code).toBe(0);
      expect(b.code).toBe(0);
      // Genuine overlap: each run started before the OTHER run ended — true concurrency, not
      // one finishing before the next began.
      expect(a.startedAt).toBeLessThan(b.endedAt);
      expect(b.startedAt).toBeLessThan(a.endedAt);
    },
    30000,
  );

  it(
    "B. two simultaneous executions of DIFFERENT database-backed suites both pass, overlapping in wall-clock time",
    async () => {
      const [a, b] = await Promise.all([runSuite("dbb"), runSuite("dbc00")]);
      expect(a.code).toBe(0);
      expect(b.code).toBe(0);
      expect(a.startedAt).toBeLessThan(b.endedAt);
      expect(b.startedAt).toBeLessThan(a.endedAt);
    },
    30000,
  );

  it(
    "C2. two concurrent DB-C03 (dbc03startup) executions both pass, using distinct run-owned databases/upload roots, overlapping in wall-clock time — DB-C04 final architecture resolution §7",
    async () => {
      const [a, b] = await Promise.all([runSuite("dbc03startup"), runSuite("dbc03startup")]);
      expect(a.code).toBe(0);
      expect(b.code).toBe(0);
      // Genuine overlap, exactly like case A above — not one run finishing before the next began.
      expect(a.startedAt).toBeLessThan(b.endedAt);
      expect(b.startedAt).toBeLessThan(a.endedAt);
      // Both suites' own dbC03StartupGate/dbC03ProcessStartup tests already assert, per run,
      // that assertRunOwnedDatabaseConfigured("dbc03startup") rejects any path not belonging to
      // THIS run (security-tests/dbC04/dbC04RunScopedStartupPolicy.test.ts item 7) — a passing
      // exit code from both concurrent runs is direct evidence neither run's database/upload
      // root/session cookie leaked into or was overwritten by the other, since either would have
      // failed that per-run pre-connect check or a real HTTP assertion inside the suite.
    },
    60000,
  );

  it(
    "D. one run completing (or failing) while another remains active does not affect the unaffected run's own success",
    async () => {
      // A deliberately-unknown suite name fails fast (scripts/run-suite.cjs's own "unknown
      // suite" rejection) while a real suite run is still in flight alongside it.
      const [failing, real] = await Promise.all([runSuite("does-not-exist"), runSuite("dbc01")]);
      expect(failing.code).not.toBe(0);
      expect(real.code).toBe(0);
    },
    30000,
  );
});

it("R3 forces only the outstanding synthetic tree after the cleanup grace period", async () => {
  expect(pending.size).toBe(0);
  const alive = (pid: number) => {
    try { process.kill(pid, 0); return true; }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ESRCH") return false;
      throw error;
    }
  };
  // Independent watchdogs bound both generations even if the test worker dies.
  const idle = "setTimeout(() => process.exit(0), 30000)";
  const witness = spawn(process.execPath, ["-e", idle], { stdio: "ignore", windowsHide: true });
  const witnessClosed = new Promise<void>(done => witness.once("close", () => done()));
  try {
    const root = spawn(process.execPath, ["-e", `
      const child = require("node:child_process").spawn(process.execPath, ["-e", ${JSON.stringify(idle)}],
        { stdio: "ignore", windowsHide: true });
      child.once("spawn", () => console.log(child.pid));
      ${idle};
    `], { detached: process.platform !== "win32", windowsHide: true, stdio: ["ignore", "pipe", "ignore"] });
    const closed = new Promise<void>(done => root.once("close", () => {
      pending.delete(root);
      done();
    }));
    pending.set(root, closed);
    const descendant = await new Promise<number>((done, fail) => {
      root.once("error", fail);
      root.once("close", () => fail(new Error("Tree exited before readiness")));
      root.stdout.once("data", data => done(Number(String(data).trim())));
    });
    expect(Number.isSafeInteger(descendant) && descendant > 0).toBe(true);
    const ids = [root.pid!, descendant, witness.pid!];
    expect(new Set(ids).size).toBe(3);
    expect(ids.map(alive)).toEqual([true, true, true]);
    const start = performance.now();
    const failure = drainPending();
    const expected = expect(failure).rejects.toThrow(/Incomplete suite.*Outstanding children: 0$/);
    await new Promise(done => setTimeout(done, 9500));
    expect(ids.map(alive)).toEqual([true, true, true]);
    await expected;
    const elapsed = performance.now() - start;
    // Node timers can fire just before the fractional millisecond boundary.
    expect(elapsed).toBeGreaterThanOrEqual(9999);
    expect(elapsed).toBeLessThan(20000);
    expect(pending.size).toBe(0);
    expect(ids.map(alive)).toEqual([false, false, true]);
    process.stderr.write(JSON.stringify({ ids, elapsed, rootExit: root.exitCode, signal: root.signalCode,
      outstanding: pending.size, descendantExited: true, witnessAlive: true, incompleteReported: true }) + "\n");
  } finally {
    if (witness.exitCode === null && witness.signalCode === null) witness.kill();
    await witnessClosed;
    expect(alive(witness.pid!)).toBe(false);
  }
}, 25000);

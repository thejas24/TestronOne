import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { TEST_RUNS_DIR, protectedDatabasePaths } from "./environmentRegistryAccess.js";
import { DatabasePathRejected, assertOpenedDatabaseIdentity, assertNoFilesystemAliasing } from "./databasePathGuard.js";

/**
 * DB-C04.2 — TypeScript bridge to `scripts/lib/runOwnedEnvironment.cjs` (plain CommonJS,
 * shared by Node recreate/setup scripts and Vitest setup files alike — exactly one
 * implementation, loaded via `createRequire` the same way `environmentRegistryAccess.ts`
 * bridges the DB-C02 registry).
 */
const requireFromHere = createRequire(import.meta.url);
const modulePath = resolve(import.meta.dirname, "..", "..", "scripts", "lib", "runOwnedEnvironment.cjs");

export interface RunOwnedEnvironment {
  runId: string;
  suite: string;
  runDir: string;
  databasePath: string;
  uploadDir: string;
  tmpDir: string;
  marker: { runId: string; suite: string; pid: number; createdAt: string; ownerStartTimeMs?: number };
  // DB-C04 final two-issue closure, issue 2 — this run's own capability secret, in-memory only.
  // See `verifyRunCapability()`'s call site below for the full design/validation/lifetime/threat-
  // model notes.
  capabilityToken: string;
}

interface RunRegistryEntry {
  runId: string;
  suite: string;
  pid: number;
  // DB-C04 final two-issue closure, issue 2 — the owner identity bound to the append-only
  // registry entry itself, cross-checked against OWNER.json's own (mutable) copy below.
  ownerStartTimeMs?: number;
  runDir: string;
  databasePath: string;
  uploadDir: string;
  createdAt: string;
  capabilityTokenHash?: string;
}

interface RunOwnedEnvironmentModule {
  TEST_RUNS_DIR: string;
  createRunOwnedEnvironment: (options: { suite: string; maxAttempts?: number }) => RunOwnedEnvironment;
  initializeRunDatabase: (env: RunOwnedEnvironment) => void;
  cleanupRunOwnedEnvironment: (env: RunOwnedEnvironment) => { cleaned: boolean; reason?: string };
  listAbandonedRuns: (suite: string) => Array<{ runDir: string; reason: string; marker?: unknown }>;
  readRegistryEntry: (runId: string) => RunRegistryEntry | null;
  removeRegistryEntry: (runId: string) => void;
  verifyLiveOwnership: (marker: { pid: number; ownerStartTimeMs?: number }) => { live: boolean; reason?: string };
  verifyRunCapability: (expectedHash: string | undefined, suppliedToken: string | undefined) => boolean;
}

const mod = requireFromHere(modulePath) as RunOwnedEnvironmentModule;

export const createRunOwnedEnvironment = mod.createRunOwnedEnvironment;
export const initializeRunDatabase = mod.initializeRunDatabase;
export const cleanupRunOwnedEnvironment = mod.cleanupRunOwnedEnvironment;
export const listAbandonedRuns = mod.listAbandonedRuns;
const readRegistryEntry = mod.readRegistryEntry;
export const removeRegistryEntry = mod.removeRegistryEntry;
const verifyLiveOwnership = mod.verifyLiveOwnership;
const verifyRunCapability = mod.verifyRunCapability;
export { TEST_RUNS_DIR };

/**
 * DB-C04.4 — suite-specific guard for a run-owned (dynamically-created, not registry-fixed)
 * database: pre-connect, confirms the configured `DATABASE_URL` resolves to EXACTLY this run's
 * own database path, is actually under the approved `TEST_RUNS_DIR` root, and is not one of the
 * DB-C02 registry's protected paths (defense in depth — a run-owned path can never legitimately
 * collide with a fixed preserved path, but this is checked again here regardless, the same
 * "checked again here, immediately before the only writable connection this script ever opens"
 * principle `create_database.sh` itself documents). Post-connect, reuses the existing
 * `assertOpenedDatabaseIdentity` (PRAGMA database_list + foreign_keys) unchanged.
 */
export function assertPreConnectRunOwnership(rawDatabaseUrl: string | undefined, env: RunOwnedEnvironment): string {
  if (!rawDatabaseUrl || !rawDatabaseUrl.startsWith("file:")) {
    throw new DatabasePathRejected(`DATABASE_URL is not a "file:" SQLite URL ("${rawDatabaseUrl ?? "<unset>"}").`);
  }
  const rawPath = decodeURIComponent(rawDatabaseUrl.slice("file:".length));
  const resolved = resolve(rawPath);

  const protectedPaths = new Set(protectedDatabasePaths().map((p: string) => resolve(p).toLowerCase()));
  if (protectedPaths.has(resolved.toLowerCase())) {
    throw new DatabasePathRejected(`"${resolved}" is a preserved/protected database — refusing to treat it as a run-owned target.`);
  }

  const testRunsRootLower = resolve(TEST_RUNS_DIR).toLowerCase();
  if (!resolved.toLowerCase().startsWith(testRunsRootLower)) {
    throw new DatabasePathRejected(`"${resolved}" is outside the approved run-owned root (${TEST_RUNS_DIR}).`);
  }

  if (resolved.toLowerCase() !== resolve(env.databasePath).toLowerCase()) {
    throw new DatabasePathRejected(`DATABASE_URL resolves to "${resolved}", which does not match this run's own database ("${env.databasePath}").`);
  }

  // DB-C04 independent-review correction — the run-owned path had no filesystem-aliasing
  // protection at all (unlike the STATIC registry path, which already had it via
  // databasePathGuard.ts). A symlink/junction ancestor, or the database file itself being a
  // hard-linked alias, must be rejected here too, before any connection is opened.
  assertNoFilesystemAliasing(resolved, TEST_RUNS_DIR, { expectRegularFile: true });

  // DB-C04 independent-review correction — a dead owner, a stale registry entry, or PID reuse
  // must never authorize a connection. This reuses the single liveness mechanism
  // (`verifyLiveOwnership`) rather than re-implementing pid/identity checks here.
  const liveness = verifyLiveOwnership(env.marker);
  if (!liveness.live) {
    throw new DatabasePathRejected(`run ownership is not currently live: ${liveness.reason}`);
  }

  // The configured upload root, if present, must also live inside this same run's own
  // directory — never a different run's, and never a fixed shared directory.
  return resolved;
}

export function assertUploadRootBelongsToRun(rawUploadRoot: string | undefined, env: RunOwnedEnvironment): void {
  if (!rawUploadRoot) {
    throw new DatabasePathRejected("UPLOAD_ROOT is not set.");
  }
  const resolved = resolve(rawUploadRoot);
  if (resolved.toLowerCase() !== resolve(env.uploadDir).toLowerCase()) {
    throw new DatabasePathRejected(`UPLOAD_ROOT "${resolved}" does not belong to this run (expected "${env.uploadDir}").`);
  }
  assertNoFilesystemAliasing(resolved, TEST_RUNS_DIR, { expectRegularFile: false });
}

export { assertOpenedDatabaseIdentity };

/**
 * DB-C04 final architecture resolution §3B/§4 — the fixed allow-list of suite purposes ever
 * permitted to authorize a RUN_SCOPED application-startup environment (currently only DB-C03's
 * own startup-gate verification). This is deliberately a SEPARATE, narrower allow-list than
 * "every suite `assertRunOwnedDatabaseConfigured` otherwise accepts" (dbb/dbc00/dbc01/security
 * are real ordinary test suites, never meant to authorize `runStartupDatabaseGate()` itself) —
 * matching the authorization's own "matching authorized suite purpose" requirement, not merely
 * "any valid run ownership".
 */
const STARTUP_AUTHORIZED_RUN_SCOPED_SUITES = new Set(["dbc03startup"]);

/**
 * The run-scoped counterpart to the registry's static `validateDatabaseUrl`/`validateUploadRoot`
 * path, used by `startupDatabaseGate.ts` exclusively when the resolved `STARTUP_ENVIRONMENT_ID`'s
 * registry entry has `policyType: "RUN_SCOPED"`. Reuses (never re-implements) the existing
 * `assertRunOwnedDatabaseConfigured` ownership mechanism, after first confirming the environment's
 * own `requiredSuite` is on the fixed startup allow-list above — so a registry entry could never,
 * by itself, grant an ordinary test suite's run-ownership marker startup authority.
 */
export function assertRunScopedStartupAuthorization(requiredSuite: string): { databasePath: string; uploadDir: string } {
  if (!STARTUP_AUTHORIZED_RUN_SCOPED_SUITES.has(requiredSuite)) {
    throw new DatabasePathRejected(
      `run-scoped startup guard ABORT: suite purpose "${requiredSuite}" is not on the fixed ` +
        "startup-authorization allow-list. A registry entry alone cannot grant startup authority.",
    );
  }
  return assertRunOwnedDatabaseConfigured(requiredSuite);
}

/** Re-exported so callers don't need a second import just for the directory-containment check. */
export function isUnderTestRunsRoot(path: string): boolean {
  return resolve(path).toLowerCase().startsWith(resolve(TEST_RUNS_DIR).toLowerCase());
}

/**
 * DB-C04 suite-integration — the guard a worker process (a Vitest `globalSetup`/`setupFiles`
 * file, which never receives the `RunOwnedEnvironment` object itself, only inherited
 * environment variables) calls to confirm its configured `DATABASE_URL`/`UPLOAD_ROOT` are
 * genuinely this exact suite's own run-owned environment — not a fixed shared path, not some
 * other run's, and not simply "whatever was inherited" from a caller that skipped the
 * orchestrator entirely. Reconstructs the expected identity from the filesystem itself (the
 * run directory's own `OWNER.json` marker), rather than trusting a second, separately-passed
 * environment variable that an unguarded direct `vitest run` invocation could just as easily
 * leave unset or wrong — so running the suite directly, without
 * `scripts/lib/runSuiteWithOwnedEnvironment.cjs`, fails here, pre-connect, rather than silently
 * falling back to an old fixed database or succeeding against an unvalidated path.
 */
export function assertRunOwnedDatabaseConfigured(expectedSuite: string): { databasePath: string; uploadDir: string } {
  const rawDatabaseUrl = process.env.DATABASE_URL?.trim();
  if (!rawDatabaseUrl || !rawDatabaseUrl.startsWith("file:")) {
    throw new DatabasePathRejected(
      `run-owned guard ABORT (pre-connect): DATABASE_URL is not a "file:" SQLite URL ("${rawDatabaseUrl ?? "<unset>"}"). ` +
        `This suite must be run through scripts/lib/runSuiteWithOwnedEnvironment.cjs, not a direct "vitest run".`,
    );
  }
  // Strip a query string (e.g. `?connection_limit=1`, used by the security suite) before
  // resolving the path — it is a Prisma connection-pool parameter, not part of the file path.
  const databasePath = resolve(decodeURIComponent(rawDatabaseUrl.slice("file:".length).split("?")[0]));

  const protectedPaths = new Set(protectedDatabasePaths().map((p: string) => resolve(p).toLowerCase()));
  if (protectedPaths.has(databasePath.toLowerCase())) {
    throw new DatabasePathRejected(`run-owned guard ABORT (pre-connect): "${databasePath}" is a preserved/protected database.`);
  }

  if (!isUnderTestRunsRoot(databasePath)) {
    throw new DatabasePathRejected(
      `run-owned guard ABORT (pre-connect): "${databasePath}" is outside the approved run-owned root (${TEST_RUNS_DIR}). ` +
        `This suite must be run through scripts/lib/runSuiteWithOwnedEnvironment.cjs.`,
    );
  }

  // DB-C04 independent-review correction — filesystem-aliasing protection, previously present
  // only for STATIC registry paths, applied here too, before anything else about this path is
  // trusted (an aliased ancestor directory or a hard-linked database file must be rejected
  // regardless of what its marker/registry entry later claim).
  assertNoFilesystemAliasing(databasePath, TEST_RUNS_DIR, { expectRegularFile: true });

  const runDir = dirname(databasePath);
  let marker: { runId: string; suite: string; pid: number; ownerStartTimeMs?: number };
  try {
    marker = JSON.parse(readFileSync(resolve(runDir, "OWNER.json"), "utf8"));
  } catch (error) {
    throw new DatabasePathRejected(
      `run-owned guard ABORT (pre-connect): could not read this run's ownership marker (${error instanceof Error ? error.message : String(error)}). ` +
        `Refusing to treat "${databasePath}" as a validly owned run database.`,
    );
  }
  if (marker.suite !== expectedSuite) {
    throw new DatabasePathRejected(
      `run-owned guard ABORT (pre-connect): this run's ownership marker says suite "${marker.suite}", expected "${expectedSuite}". ` +
        "A different suite's configuration leaked into this process.",
    );
  }
  if (resolve(runDir, `${expectedSuite}.sqlite`).toLowerCase() !== databasePath.toLowerCase()) {
    throw new DatabasePathRejected(`run-owned guard ABORT (pre-connect): "${databasePath}" is not this run's own canonical database filename.`);
  }

  // DB-C04 final architecture resolution §6 item 9 — a plain OWNER.json marker is copyable into
  // any directory a caller creates; by itself it must never establish ownership. Cross-check
  // against the exclusively-written, append-only registry entry recorded for this exact runId
  // at creation time (scripts/lib/runOwnedEnvironment.cjs) and require its recorded `runDir` to
  // equal the directory actually being authorized here — a copied marker's surrounding directory
  // was never exclusively created by the manager, so no registry entry naming THAT directory can
  // exist, and this cross-check fails closed.
  const registryEntry = readRegistryEntry(marker.runId);
  if (!registryEntry) {
    throw new DatabasePathRejected(
      `run-owned guard ABORT (pre-connect): no registry entry exists for run id "${marker.runId}". A bare OWNER.json marker, by itself, does not establish ownership.`,
    );
  }
  if (resolve(registryEntry.runDir).toLowerCase() !== resolve(runDir).toLowerCase()) {
    throw new DatabasePathRejected(
      `run-owned guard ABORT (pre-connect): the registry entry for run id "${marker.runId}" names a different run directory ("${registryEntry.runDir}") than the one actually being authorized ("${runDir}") — refusing a forged or copied ownership marker.`,
    );
  }
  if (registryEntry.suite !== expectedSuite || resolve(registryEntry.databasePath).toLowerCase() !== databasePath.toLowerCase()) {
    throw new DatabasePathRejected(
      `run-owned guard ABORT (pre-connect): the registry entry for run id "${marker.runId}" does not match the configured suite/database path.`,
    );
  }

  // DB-C04 final two-issue closure, issue 2 — the OWNER.json marker is a plain file inside the
  // run's own directory, which this project's own threat model always treats as readable (and,
  // for purposes of this check, as potentially caller-controlled): a same-OS-user caller can
  // always read it, and in principle alter a COPY of it elsewhere (already rejected above by the
  // registry-runDir cross-check). What was still missing is binding the recorded OWNER identity
  // itself to the registry entry, not only to that mutable local file: require the two to agree
  // before either is trusted as "the owner's identity" for the liveness check below. A mismatch
  // here means OWNER.json's pid/start-time fields were altered after this run's registry entry
  // was written (the registry is append-only and was never touched again after creation).
  if (registryEntry.pid !== marker.pid || registryEntry.ownerStartTimeMs !== marker.ownerStartTimeMs) {
    throw new DatabasePathRejected(
      `run-owned guard ABORT (pre-connect): OWNER.json's recorded process identity for run id "${marker.runId}" ` +
        "does not match the append-only registry entry recorded for it at creation time — refusing to trust an altered marker.",
    );
  }

  // DB-C04 final two-issue closure, issue 2 (critical finding) — the capability check. Everything
  // above this point establishes that the CONFIGURED PATHS genuinely belong to a real, structurally
  // valid, currently-live run. None of it establishes that THIS CALLING PROCESS is the one the
  // trusted orchestrator (`runSuiteWithOwnedEnvironment.cjs`) actually started to exercise that
  // run — a wholly separate process, live for its own unrelated reasons, could set its own
  // DATABASE_URL/UPLOAD_ROOT to name a DIFFERENT, genuinely live run's own paths and pass every
  // check above (the original DB-C04 independent-reproduction finding this closure fixes).
  //
  // Capability design: `createRunOwnedEnvironment()` mints one random 256-bit token per run,
  // in-memory only. Only its SHA-256 hash is ever persisted (in this run's own append-only
  // registry entry, written once, never rewritten). The raw token itself is handed by the
  // trusted orchestrator to exactly one spawned child process, via that one `spawn`/`spawnSync`
  // call's own `env.RUN_CAPABILITY_TOKEN` — inherited automatically by that process and any
  // further descendant it spawns, but never written to any file, never passed to any other
  // process. Validation here is a constant-time comparison of this process's own
  // `RUN_CAPABILITY_TOKEN` against the stored hash (`verifyRunCapability()`); a missing,
  // mismatched, or malformed token is rejected the same way. Lifetime: the token has no
  // expiry of its own — it is exactly as long-lived as the run itself, and is discarded with
  // the rest of the run's registry entry when `cleanupRunOwnedEnvironment()` removes it; it is
  // never reused across runs (a fresh token is minted every time `createRunOwnedEnvironment()`
  // is called, even for the same suite).
  //
  // Threat model (explicit, not implied): this defends against a DIFFERENT live process on this
  // same machine, run by the same trusted local workflow, presenting another run's paths to this
  // guard without having been the process that orchestrator actually started for them — e.g. a
  // second suite's test file calling this guard directly, or a stray leftover process racing a
  // real run. It explicitly does NOT defend against, and makes no claim to defend against,
  // arbitrary malicious code that is already running with the same OS-user privileges as the
  // orchestrator and this process: such code can always read `process.env` of a process it
  // controls, ptrace/inspect a live process it has permission to inspect, or simply read the raw
  // token from the orchestrator's own memory/environment if it already has that level of access.
  // Nothing in this project's existing security model (see `databasePathGuard.ts`'s own
  // documented scope) claims protection at that level either — the capability's only job is to
  // require "the orchestrator actually handed you this run's own secret", not "prove you are not
  // malicious code running as this same user".
  const suppliedCapabilityToken = process.env.RUN_CAPABILITY_TOKEN;
  if (!verifyRunCapability(registryEntry.capabilityTokenHash, suppliedCapabilityToken)) {
    throw new DatabasePathRejected(
      `run-owned guard ABORT (pre-connect): RUN_CAPABILITY_TOKEN is missing or does not match the capability ` +
        `issued for run id "${marker.runId}". A process must be the one the trusted orchestrator actually ` +
        "started for this exact run — presenting another live run's own paths is not sufficient.",
    );
  }

  const rawUploadRoot = process.env.UPLOAD_ROOT?.trim();
  const expectedUploadDir = resolve(runDir, "uploads");
  if (!rawUploadRoot || resolve(rawUploadRoot).toLowerCase() !== expectedUploadDir.toLowerCase()) {
    throw new DatabasePathRejected(
      `run-owned guard ABORT (pre-connect): UPLOAD_ROOT ("${rawUploadRoot ?? "<unset>"}") does not match this run's own upload directory ("${expectedUploadDir}").`,
    );
  }
  assertNoFilesystemAliasing(expectedUploadDir, TEST_RUNS_DIR, { expectRegularFile: false });

  // DB-C04 independent-review correction (critical finding — abandoned runs retain
  // authorization) — the independent reviewer directly reproduced that a dead owner's run
  // still passed this guard, because nothing here previously checked liveness at all (only
  // structural marker/registry identity, never "is the owner actually still running, and is
  // it genuinely the SAME process"). This is now required, via the one shared liveness
  // mechanism (`verifyLiveOwnership`), for every suite and for `assertRunScopedStartupAuthorization`
  // (which calls this function), before authorization can succeed.
  // Uses the registry entry's own recorded identity (now confirmed above to agree with
  // OWNER.json) rather than the marker object directly — equivalent today since the two were
  // just cross-checked, but keeps the registry, not the mutable local file, as the ultimate
  // source of truth this call trusts.
  const liveness = verifyLiveOwnership({ pid: registryEntry.pid, ownerStartTimeMs: registryEntry.ownerStartTimeMs });
  if (!liveness.live) {
    throw new DatabasePathRejected(`run-owned guard ABORT (pre-connect): abandoned run — ${liveness.reason}`);
  }

  return { databasePath, uploadDir: expectedUploadDir };
}

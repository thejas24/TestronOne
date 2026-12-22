#!/usr/bin/env node
// DB-C06.4 — the owner-operated INTERACTIVE administrator-provisioning CLI, for this existing
// Windows dev environment. Collects display name, email, password, and password confirmation
// with hidden (no-echo) input, using only Node's own built-in `readline`/TTY raw-mode support —
// no new dependency. Refuses to run at all outside a real interactive TTY (no piped stdin, no
// CI), rather than silently falling back to visible input.
//
// THIS PHASE (DB-C06): targets only a run-owned, disposable database — created fresh by this
// script itself (`--suite <name>`), initialized via DB-C05's configuration initializer, then
// provisioned via the real `provisionInitialAdministrator()` service in
// `src/lib/administratorProvisioning.ts`. It is a genuine, usable tool today for manual
// developer verification against a disposable database — never against `dev.local.sqlite`,
// `A-LEGACY-ACTIVE`, or any preserved database (the service's own run-owned-only authorization
// makes that impossible, not merely this script's own intent).
//
// DB-C07B preparation (2026-12-14): `administratorProvisioning.ts`/`configurationInitializer.ts`
// now also support a STATIC-policy target (`--environment <id>`, sibling of `--suite`), for the
// permanent `DEV-CRM-LOCAL` environment once the owner separately authorizes DB-C07B itself.
// Today EVERY one of `DEV-CRM-LOCAL`'s `operations` flags is `false` in the registry — passing
// `--environment DEV-CRM-LOCAL` here is structurally refused by
// `staticEnvironmentAuthorization.ts` before any connection opens, not merely avoided by this
// script's own intent. No real owner credential is collected by this script in this phase
// either way — `--environment` exists so this exact CLI, unmodified, is what DB-C07B would
// later flip the registry's `operations` flags to allow, never a second CLI.
//
// DB-C07B checkpoint correction (2026-12-14): a `--environment` (STATIC) run never calls
// `initializeSystemConfiguration` — it only VERIFIES (read-only) that configuration is already
// present, before any credential prompt. The real cutover disables `configInit` before enabling
// `administratorProvisioning`, so this CLI must never depend on being able to initialize
// configuration itself against the real target. `--suite` (disposable) is unchanged.
"use strict";

const { createInterface } = require("node:readline");

class CancelledError extends Error {}

function parseArgs(argv) {
  const args = { suite: null, environment: null };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--suite") {
      args.suite = argv[i + 1];
      i += 1;
    } else if (argv[i] === "--environment") {
      args.environment = argv[i + 1];
      i += 1;
    }
  }
  return args;
}

/** Plain, visible prompt (name/email) — never used for the password itself. */
function question(rl, query) {
  return new Promise((resolve) => rl.question(query, resolve));
}

/**
 * Hidden (no-echo) password prompt, built only from Node's own `readline` + TTY raw-mode —
 * no new dependency. Each keystroke is consumed directly from `process.stdin` in raw mode, never
 * written back to the terminal, so the password never appears on screen, in shell history, or in
 * any captured terminal transcript. Backspace/Ctrl-U are supported; Ctrl-C aborts the process.
 */
function hiddenQuestion(query) {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) {
      reject(new Error("hiddenQuestion requires a real TTY stdin."));
      return;
    }
    process.stdout.write(query);
    let value = "";
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.setEncoding("utf8");

    // Safety net: if anything throws uncaught while raw mode is on (inside `onData` itself, or
    // anywhere else in the process) before the normal `cleanup()` path below runs, the terminal
    // must not be left echo-less for the shell the user returns to. `process.once("exit", ...)`
    // always fires, synchronously, even for an uncaught exception — `cleanup()` itself is
    // idempotent (removing an already-removed listener / pausing an already-paused stream is a
    // no-op), so registering this unconditionally is safe.
    process.once("exit", () => {
      if (process.stdin.isTTY) {
        process.stdin.setRawMode(false);
      }
    });

    const onData = (char) => {
      if (char === "\u0003") {
        // Ctrl-C — reject rather than `process.exit()` directly, so `main()`'s own `finally`
        // block still runs and releases this run's disposable environment (database/upload
        // directory) instead of abandoning it.
        cleanup();
        process.stdout.write("\n");
        reject(new CancelledError());
        return;
      }
      if (char === "\r" || char === "\n") {
        cleanup();
        process.stdout.write("\n");
        resolve(value);
        return;
      }
      if (char === "\u007f" || char === "\b") {
        // Backspace
        value = value.slice(0, -1);
        return;
      }
      if (char === "\u0015") {
        // Ctrl-U: clear line
        value = "";
        return;
      }
      value += char;
    };
    function cleanup() {
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdin.removeListener("data", onData);
    }
    process.stdin.on("data", onData);
  });
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.suite && !args.environment) {
    console.error(
      "Usage: node scripts/provision-administrator.cjs --suite <run-owned-suite-name>\n" +
        "   or: node scripts/provision-administrator.cjs --environment <STATIC-policy registry environment id>",
    );
    process.exit(1);
  }
  if (args.suite && args.environment) {
    console.error("REFUSED: pass exactly one of --suite or --environment, never both.");
    process.exit(1);
  }

  // Refuse outright when not genuinely interactive — never fall back to visible input.
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    console.error(
      "REFUSED: this CLI requires a real interactive terminal (stdin/stdout must both be a TTY). " +
        "It will not run with piped/redirected stdin, and it will never fall back to visible password entry.",
    );
    process.exit(1);
  }

  let env = null;
  let cleanupRunOwnedEnvironment = null;
  const isStatic = Boolean(args.environment);

  if (isStatic) {
    // DB-C07B preparation: a STATIC target's canonical paths come from the registry itself,
    // never from a disposable run this script creates — there is nothing here to clean up
    // afterward, and nothing is created merely by pointing DATABASE_URL/UPLOAD_ROOT at the
    // registered path (every check in staticEnvironmentAuthorization.ts still runs before any
    // connection opens).
    const { ENVIRONMENTS } = require("../prisma/environmentRegistry.cjs");
    const registered = ENVIRONMENTS[args.environment];
    if (!registered) {
      console.error(`REFUSED: unknown environment id "${args.environment}".`);
      process.exit(1);
    }
    process.env.DATABASE_URL = `file:${(registered.databasePaths[0] ?? "").replace(/\\/g, "/")}`;
    process.env.UPLOAD_ROOT = registered.uploadPaths[0] ?? "";
  } else {
    const lib = require("./lib/runOwnedEnvironment.cjs");
    cleanupRunOwnedEnvironment = lib.cleanupRunOwnedEnvironment;
    env = lib.createRunOwnedEnvironment({ suite: args.suite });
    console.log(`Run-owned environment for suite "${args.suite}": ${env.runDir}`);
    lib.initializeRunDatabase(env);
    process.env.DATABASE_URL = `file:${env.databasePath.replace(/\\/g, "/")}`;
    process.env.UPLOAD_ROOT = env.uploadDir;
    process.env.RUN_CAPABILITY_TOKEN = env.capabilityToken;
  }

  let exitCode = 0;
  try {
    // DB-C07B checkpoint correction — a STATIC target is NEVER initialized or modified by this
    // CLI: the real cutover sequence deliberately disables `configInit` before enabling
    // `administratorProvisioning` (so that provisioning can never accidentally re-run or
    // silently rely on configuration-initialization happening here), meaning configuration must
    // already exist from a separate, earlier step. This CLI instead only VERIFIES it, read-only,
    // before any prompt is shown. The disposable `--suite` workflow is unchanged — it still
    // auto-initializes configuration itself, for test convenience, exactly as before.
    // Lazy ESM import (this script itself is CommonJS, matching every other scripts/*.cjs file).
    if (isStatic) {
      const { verifyConfigurationPresentForAdministratorProvisioning } = await import("../src/lib/administratorProvisioning.js");
      await verifyConfigurationPresentForAdministratorProvisioning({ staticTarget: { environmentId: args.environment } });
    } else {
      const { initializeSystemConfiguration } = await import("../src/lib/configurationInitializer.js");
      await initializeSystemConfiguration({ expectedSuite: args.suite, explicitlyAuthorized: true });
    }

    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    console.log(
      isStatic
        ? `\nDB-C07B — Initial Administrator Provisioning (STATIC environment "${args.environment}")\n`
        : "\nDB-C06 — Initial Administrator Provisioning (disposable test environment)\n",
    );
    const name = await question(rl, "Display name: ");
    const email = await question(rl, "Email: ");
    rl.close();
    const password = await hiddenQuestion("Password: ");
    const passwordConfirm = await hiddenQuestion("Confirm password: ");
    if (password !== passwordConfirm) {
      console.error("REFUSED: passwords do not match.");
      exitCode = 1;
      return;
    }
    console.log(`\nAbout to provision: ${name} <${email}>, role super_admin, entity access: india, uae.`);
    const confirmRl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const confirmation = await question(confirmRl, 'Type "yes" to confirm: ');
    confirmRl.close();
    if (confirmation.trim().toLowerCase() !== "yes") {
      console.log("Not confirmed — no account created.");
      return;
    }

    const { provisionInitialAdministrator } = await import("../src/lib/administratorProvisioning.js");
    const result = await provisionInitialAdministrator({
      ...(isStatic ? { staticTarget: { environmentId: args.environment } } : { expectedSuite: args.suite }),
      explicitlyAuthorized: true,
      name,
      email,
      password,
    });
    console.log(`\nProvisioned administrator id=${result.userId} <${result.email}> — entity access: ${result.grantedEntityCodes.join(", ")}.`);
  } catch (error) {
    if (error instanceof CancelledError) {
      console.log("Cancelled — no account created.");
      exitCode = 130;
    } else {
      console.error(`REFUSED: ${error instanceof Error ? error.message : String(error)}`);
      exitCode = 1;
    }
  } finally {
    if (!isStatic) {
      const cleanup = cleanupRunOwnedEnvironment(env);
      if (!cleanup.cleaned) {
        console.error(`WARNING: could not clean up run "${env.runDir}": ${cleanup.reason}. Preserved for inspection, not deleted.`);
      }
    }
    // A STATIC target has no disposable run of its own to clean up — nothing was created here
    // merely by this script pointing DATABASE_URL/UPLOAD_ROOT at the registered path.
  }
  process.exit(exitCode);
}

main();

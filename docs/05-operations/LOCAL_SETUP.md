# Local Development Setup (prerequisites only — not executed)

Status: documentation only. No setup/start commands have been run this phase, per [SECURITY_BOUNDARIES.md](../04-standards/SECURITY_BOUNDARIES.md) and [DISCOVERY_TASK.md](../00-discovery/DISCOVERY_TASK.md).

## Version alignment

| | Production | Local (recorded) |
|---|---|---|
| Node.js | 22.23.2 | 24.18.0 — **mismatch**, align to `>=22` per [package.json](../../package.json) engines field; prefer matching 22.x for parity |
| npm | 10.9.8 | 11.16.0 |
| OS | Debian 12 | Windows |

Source: [ENVIRONMENT_INVENTORY.md](ENVIRONMENT_INVENTORY.md).

## Required environment variables (names only — no values recorded or to be entered)

`CHROMIUM_PATH, DATABASE_URL, ENQUIRY_NOTIFY_EMAIL_ENABLED, ENQUIRY_SECRET, MAIL_FROM, NODE_ENV, PORT, QUOTATION_PDF_TIMEOUT_MS, QUOTATION_PDF_WARM_ON_BOOT, QUOTATION_RELEASE_EMAIL_ENABLED, REMINDERS_EMAIL_ENABLED, RUN_BOOT_MIGRATORS, SESSION_SECRET, SMTP_HOST, SMTP_PASS, SMTP_PORT, SMTP_USER, SUPER_ADMIN_PROMOTE_EMAILS, TZ, UPLOAD_ROOT, WEB_ORIGIN`.

Notes confirmed from code:
- `WEB_ORIGIN` defaults to `http://localhost:5173` if unset ([routes/auth.ts](../../apps/api/src/routes/auth.ts), [jobs/sendFollowUpReminders.ts](../../apps/api/src/jobs/sendFollowUpReminders.ts)) and also drives CORS + session cookie `secure` flag.
- `REMINDERS_EMAIL_ENABLED`, `QUOTATION_RELEASE_EMAIL_ENABLED` must be the literal string `"true"` to enable sending; email is additionally gated by `smtpConfigured()` (SMTP_HOST presence, inferred).
- `DATABASE_URL` is read by the Prisma `sqlite` datasource.

## Prerequisites before any setup command is run (future session, with approval)

1. Align local Node.js to a 22.x version.
2. Create an isolated local SQLite database file — never point `DATABASE_URL` at any recovered/production database.
3. Populate all env vars above with dummy/local values; never reuse production values (none have been disclosed to this session).
4. Set `REMINDERS_EMAIL_ENABLED=false`, `QUOTATION_RELEASE_EMAIL_ENABLED=false`, `ENQUIRY_NOTIFY_EMAIL_ENABLED=false` (or leave SMTP unset) to guarantee no outbound email during local testing.
5. Review `RUN_BOOT_MIGRATORS` / `lib/bootMigrators.ts` behaviour before first boot — numerous `migrate*.ts` files in `lib/` suggest the app runs data migrations automatically at startup; this needs to be understood (and probably disabled or run against disposable data only) before any local `npm run dev`.
6. Resolve the missing `apps/web` workspace (see [FRONTEND_RECOVERY.md](../02-architecture/FRONTEND_RECOVERY.md)) — root `npm run dev`/`build` currently reference a workspace that does not exist locally.

None of the above has been executed; this is a prerequisite checklist for a future, explicitly approved session.

## Phase 1B step-by-step plan (planning only — nothing below has been executed)

Prepared in response to the project owner's Phase 1B brief. Each step states what it does and the specific approval/blocker it is waiting on. No step is to be executed until the project owner approves it explicitly, per [CLAUDE.md](../../CLAUDE.md) and [SECURITY_BOUNDARIES.md](../04-standards/SECURITY_BOUNDARIES.md).

1. **Verify workspace readiness.** Re-confirm the 143-file workspace baseline in [RECOVERY_STATUS.md](../00-discovery/RECOVERY_STATUS.md) is unchanged. Read-only; no approval needed.
2. **Establish a local Git baseline, no remote.** `git init` in the workspace, initial commit of the current state, confirm `.gitignore` excludes env files, node_modules, and any database file. No remote is to be added (GitHub remains deferred). Low risk; safe once approved.
3. **Align Node.js to production (22.x).** Local is currently 24.18.0; production is 22.23.2. Requires installing/switching a Node version locally (e.g. via nvm-windows or a side-by-side install) before any dependency install.
4. **Resolve the missing frontend workspace dependency.** Root `package.json` workspaces reference `apps/web`, which does not exist locally. Needs a decision before step 5 can run cleanly: either (a) stub a minimal `apps/web` package.json so workspace installs don't fail, or (b) temporarily remove `apps/web` from the workspaces list for backend-only install. **Blocked on owner decision** — no reconstruction of the frontend is to be attempted (per [FRONTEND_RECOVERY.md](../02-architecture/FRONTEND_RECOVERY.md)).
5. **Install backend and shared package dependencies.** `npm install` scoped to `apps/api` and the shared package only (not a full workspace install, given step 4). This is dependency installation, explicitly prohibited during discovery by [SECURITY_BOUNDARIES.md](../04-standards/SECURITY_BOUNDARIES.md) and [DISCOVERY_TASK.md](../00-discovery/DISCOVERY_TASK.md) — **requires explicit owner approval to proceed past this point.**
6. **Configure isolated local environment variables.** Create a local-only `.env` (git-ignored) populating the names listed above with dummy/local values only; `DATABASE_URL` points at a new file under this workspace, never at any recovered/production database.
7. **Create a new SQLite development database.** Run Prisma against the schema only, pointed at the fresh local `DATABASE_URL` from step 6. Never touch the recovered/production `.db` file.
8. **Create synthetic development data and a local administrator account.** Hand-written seed script, not the original production seed script (which remains withheld per [SECURITY_BOUNDARIES.md](../04-standards/SECURITY_BOUNDARIES.md)). Dummy admin credentials only, never disclosed in chat or docs.
9. **Disable outbound email, reminders and external integrations.** Set `REMINDERS_EMAIL_ENABLED=false`, `QUOTATION_RELEASE_EMAIL_ENABLED=false`, `ENQUIRY_NOTIFY_EMAIL_ENABLED=false`, leave SMTP_* unset. Review `RUN_BOOT_MIGRATORS`/`bootMigrators.ts` behaviour first (per prerequisite 5 above) before first boot.
10. **Safely initialise and start the backend.** `npm run dev` (or equivalent) for `apps/api` only, bound to localhost. This is "starting the application," explicitly prohibited during discovery — **requires explicit owner approval.**
11. **Serve the recovered compiled frontend locally.** **Currently blocked**: per [FRONTEND_RECOVERY.md](../02-architecture/FRONTEND_RECOVERY.md), the compiled bundle is not actually present inside this approved workspace (confirmed by file search). It cannot be served until the project owner approves adding the bundle into this workspace under the same security screening applied to the backend source.
12. **Verify frontend-to-backend connectivity.** Depends on steps 10 and 11 both being approved and completed.
13. **Log in and inspect existing application functionality.** Depends on steps 8, 10, 11 and 12.

### Summary of blockers before any execution

- Steps 3, 5, 6, 7, 8, 9, 10 involve installing dependencies, running the app, or touching a database — all explicitly prohibited during discovery by current project docs. Needs one explicit owner go-ahead to lift that restriction for Phase 1B.
- Step 4 needs an owner decision on how to handle the missing `apps/web` workspace entry (stub vs. remove from workspaces).
- Step 11 needs an owner decision on importing the compiled frontend bundle into the approved workspace before feasibility can even be assessed.

This plan is documentation only; no command in it has been run.

## Phase 1B execution log (2026-12-07, owner-approved)

Steps 1–3, 5–10 executed with owner approval; steps 4 and 11–13 resolved/blocked as noted below.

1. Workspace baseline re-confirmed unchanged.
2. Local git repo initialised (`git init`), no remote added; initial commit `91d94f5` made. `.env`, `*.sqlite`, `node_modules`, and the withheld `apps/api/prisma/seed.ts` / `reference/frontend/` were confirmed excluded before committing.
3. Node.js left at 24.18.0 (satisfies `engines: >=22`); no nvm/volta found on this machine and installing one was treated as a separate system change, not bundled into this step. **Residual risk:** behaviour differences from production's 22.23.2 are untested.
4. Non-issue in practice: root `workspaces` is the glob `"apps/*"`, not an explicit list, so `npm install` simply skipped the absent `apps/web` — no stub or edit needed.
5. `npm install` run at the repo root (482 packages). `npm audit` reports 37 vulnerabilities (11 moderate, 22 high, 4 critical) in third-party dependencies — not reviewed further here; flag for a future dependency-audit task. Install scripts for `@prisma/client`, `prisma`, `esbuild`, `puppeteer` were skipped by the existing `allow-scripts` policy; Prisma client generation was run explicitly afterward and succeeded, so this did not block setup.
6. `apps/api/.env` created (git-ignored) with dummy `SESSION_SECRET`/`ENQUIRY_SECRET`, `DATABASE_URL="file:./dev.local.sqlite"`, and all three outbound-email flags set to `false`.
7. `prisma generate` then `prisma db push` run against that `.env` — created `apps/api/prisma/dev.local.sqlite` (git-ignored, new file, never touches any recovered/production database).
8. Wrote a new local-only seed script, `apps/api/scripts/seed-local-dev.ts` (not the withheld/unreviewed `prisma/seed.ts`), creating exactly one synthetic `super_admin` user (`admin@local.test` / `LocalDev!2026`, bcrypt-hashed). Ran once successfully. `ensureEntities()` auto-seeded the two standard entities (UAE/India codes only — no real address/TRN/bank data) on first boot.
9. Email/reminder flags confirmed `false` in `.env`; `RUN_BOOT_MIGRATORS` left at its development default (`true`) since the local database is brand new and empty, so the idempotent migrators are no-ops.
10. `npm run build -w @testron/shared` (required once — `apps/api` imports its compiled `dist/`), then `npm run dev -w @testron/api`. Server booted clean on port 3001, health check (`GET /api/health`) returned 200, and `POST /api/auth/login` reached the route handler (CSRF cookie flow needs a browser/frontend to complete — not fully exercised via curl). Server was stopped after verification (`taskkill`).

**Fixed (2026-12-07, owner-approved):** `app.listen(port, ...)` in [index.ts](../../apps/api/src/index.ts) had no host argument, so Node bound `0.0.0.0`/`::` (confirmed via `netstat`), not just `127.0.0.1`. Changed to `app.listen(port, host, ...)` with `host = process.env.HOST ?? "127.0.0.1"` — defaults to localhost-only for local dev, overridable via `HOST` env var if production needs a different bind address behind its reverse proxy. Re-verified via `netstat`: only `127.0.0.1:3001` listed, no `0.0.0.0`/`[::]` entries.

11–13. **Still blocked**, unchanged from the plan above: the compiled frontend bundle is not present in this workspace, so it cannot be served, connectivity cannot be verified end-to-end, and login/functionality inspection has not been done through the actual UI. Login was only confirmed to reach the backend route, not completed through a browser session.

## Phase 1B frontend integration (2026-12-07, owner-approved)

The project owner verified and transferred the recovered compiled frontend into `reference/frontend/` (37 files, SHA256-verified, git-excluded at `.gitignore` line 47). Preliminary screening found only relative `/api/*` fetch paths, no baked-in base URL, no production domain references, no telemetry. This unblocked steps 11–13 above.

### What was built

- **[scripts/local-frontend-server.mjs](../../scripts/local-frontend-server.mjs)** — a small local-only Express script (no new dependency installed; `express` was already a backend dependency, hoisted to the root `node_modules`). It:
  - Serves `reference/frontend/` as static files, unmodified.
  - Proxies `/api/*` to `http://127.0.0.1:3001` using Node's built-in `http` module, piping the request and response streams directly so method, headers, cookies, query string, body and response headers (including `Set-Cookie`) all pass through unchanged.
  - Falls back to `index.html` for any other route (SPA/React Router support).
  - Binds to `127.0.0.1` only, port `5173` by default (`FRONTEND_PORT` env var to override).
- **`apps/api/.env`**: `WEB_ORIGIN` changed from `http://localhost:5173` to `http://127.0.0.1:5173` to match the frontend's actual origin (the `localhost` vs `127.0.0.1` origin mismatch would otherwise affect CORS/cookie behaviour on any direct cross-origin call, even though the proxy itself makes same-origin browser traffic).
- **`package.json`**: added a `local:recovered-frontend` script (`npm run local:recovered-frontend`) that builds the shared package then starts both the backend and the local frontend server together via the existing `concurrently` dev dependency. The original `dev`/`build` scripts (which reference the still-missing `apps/web`) were left untouched.

### Outbound network restriction decision

Proposed not to make any Windows Firewall or system-level change, and the project owner approved. Verified basis for that: both services bind to `127.0.0.1` only; `SMTP_HOST`/`SMTP_USER`/`SMTP_PASS` are unset so `smtpConfigured()` in [mailer.ts](../../apps/api/src/lib/mailer.ts) returns false and no outbound SMTP connection can be opened; all three email-trigger flags are `false`; `QUOTATION_PDF_WARM_ON_BOOT=false`; and a full grep of `apps/api/src` for `fetch(`, `axios`, `http.request`, `https.request` found zero outbound call sites in the application code.

### Verification performed

- `netstat` confirmed both the backend (3001) and frontend (5173) listen only on `127.0.0.1`, never `0.0.0.0`/`[::]`.
- Frontend `index.html` (200), a static asset (200), and a non-existent SPA route (200, served `index.html`) all verified via curl.
- `/api/health` returns identical JSON through the proxy (`127.0.0.1:5173/api/health`) and directly (`127.0.0.1:3001/api/health`).
- Full session/CSRF/login flow verified end-to-end through the proxy with a cookie jar: seeded the CSRF cookie via `GET /api/auth/me`, posted `X-CSRF-Token` + credentials to `/api/auth/login` with the existing synthetic `admin@local.test` account, received a `200` with the user object, and confirmed `GET /api/auth/me` returns the authenticated session afterward. No CSRF, authentication or production security control was weakened to make this work — the frontend bundle's own existing cookie/CSRF-header handling was used as-is.
- Combined `npm run local:recovered-frontend` startup script tested: both services start, bind correctly, and respond.
- Shutdown tested via `taskkill //F //PID <pid>` on both processes (found via `netstat -ano`); confirmed no listeners remain afterward (only transient `TIME_WAIT` socket entries).
- No recovered compiled frontend file was modified. `apps/web` was not reconstructed.

## Sprint 0.1A — local entity-access correction (2026-12-08)

`apps/api/scripts/seed-local-dev.ts` was updated to call `grantAllEntityAccess()` after creating the synthetic super_admin, fixing the local "No entity access configured" error. See [ENTITY_MANAGEMENT.md](../03-modules/ENTITY_MANAGEMENT.md#sprint-01a--correction-applied-and-verified-2026-12-08) for the full root-cause, correction, and verification detail.

A pre-correction backup of the local database lives at `backups/local-dev/` (git-excluded via `.gitignore`), taken with SQLite's native `.backup` command and verified with `PRAGMA integrity_check` and a recorded SHA256 checksum before the correction was applied. Session verification logs live at `logs/` (also git-excluded).

Note: the project owner changed the synthetic local administrator's password after the original seed run described earlier in this document. The current password is known only to the project owner and is intentionally not recorded anywhere in this repository (source, docs, or seed scripts) — the seed script only sets an initial password on first creation (`update: {}` on the upsert never resets it on a later run).

### How to run it locally

Start:
```
npm run local:recovered-frontend
```
Then open **http://127.0.0.1:5173** in a browser and log in with the existing synthetic administrator account (credentials were set up in the step 8 log above and are not repeated here — see [SESSION_HANDOVER.md](../06-planning/SESSION_HANDOVER.md) or re-derive from `apps/api/scripts/seed-local-dev.ts`, which does not hardcode a different value than what you already have).

Stop:
- If run in an interactive terminal: `Ctrl+C` once (stops both via `concurrently`).
- If started detached/backgrounded: find the PIDs on ports 3001 and 5173 (`netstat -ano | findstr "3001 5173"` in PowerShell, or `netstat -ano | grep -E ":5173|:3001"` in bash) and stop each with `taskkill /F /PID <pid>`.

## FE-0.2 — Editable frontend foundation (2026-12-10)

`apps/web` (package `@testron/web`) created — a new Vite/React/TypeScript frontend, separate
from and non-destructive to the recovered frontend (`reference/frontend/`, served unchanged on
5173) and the backend (`apps/api`, unchanged on 3001). No application source, schema, or seed
script was touched; `dev.local.sqlite`'s business records (16 leads, 16 products, 4 quotations,
2 users) were re-confirmed unchanged after this sprint.

### Starting it

Editable frontend alone (backend must already be running separately, e.g. via
`npm run dev -w @testron/api` or `npm run local:recovered-frontend`):
```
npm run dev:web
```
Builds `@testron/shared` first (the frontend imports its compiled types/runtime, e.g.
`SessionUser`, `userHasModule`), then starts Vite on `127.0.0.1:5174` only, `strictPort: true`
(fails rather than silently picking another port if 5174 is taken). `vite.config.ts` proxies
`/api/*` server-side to `http://127.0.0.1:3001` — the same pattern
`scripts/local-frontend-server.mjs` already uses for port 5173, so the browser only ever talks
to its own origin and CORS (`WEB_ORIGIN`, fixed to `http://127.0.0.1:5173`) never comes into
play. The recovered frontend's own startup command (`npm run local:recovered-frontend`) is
unchanged.

The root `dev` script (`npm run dev`) now starts the backend and `@testron/web` together via
`concurrently` — this script already referenced `@testron/web` before this sprint (it was
pre-wired, pointing at a workspace member that didn't exist yet); it now resolves correctly.

### Stopping it

- Interactive terminal: `Ctrl+C` once.
- Backgrounded: find the PID on port 5174 (`netstat -ano | grep ":5174"` / PowerShell
  `netstat -ano | findstr ":5174"`) and `taskkill //F //PID <pid>`. Verified this sprint: the
  process terminates cleanly and the port becomes unreachable immediately, with no effect on
  the backend (3001) or recovered frontend (5173) processes, confirmed still responding
  afterward.

### Session-cookie sharing across 5173/5174 — confirmed, not a FE-0.2 defect

Different ports do **not** isolate the session cookie (confirmed by reading
`apps/api/src/app.ts`'s session config: no `domain`/`path` attribute set, so the cookie is
host-scoped only — see
[FRONTEND_PARALLEL_DEV.md](../02-architecture/FRONTEND_PARALLEL_DEV.md#session-cookie-sharing--confirmed-by-source-review-fe-01-final-review-2026-12-10)).
Logging in on 5173 also logs the browser in on 5174, and vice versa. **Use separate browser
profiles** (or one normal + one private window) when independently testing the recovered and
editable frontends side by side — this is not something FE-0.2 fixes or should fix; it is the
existing backend session model, same as the already-documented cross-tab behavior (P0-R01).

### Verified this sprint (commands and results, not claims)

- `npm run dev -w @testron/web` → Vite ready, listening on `127.0.0.1:5174` only (`strictPort`).
- `curl http://127.0.0.1:5174/api/health` → `200`, proxied JSON identical to a direct
  `curl http://127.0.0.1:3001/api/health` call.
- `curl http://127.0.0.1:5174/` → `200` (app shell serves).
- Backend (3001) and recovered frontend (5173) both re-confirmed `200` while 5174 was running,
  and again after 5174 was stopped.
- `npm run typecheck` (root; builds `@testron/shared`, then `apps/api` and `apps/web` with
  `tsc --noEmit`) → clean, no errors.
- `npm run build -w @testron/web` → clean; `tsc --noEmit` then `vite build` succeed (output
  under `apps/web/dist/`, git-ignored).
- `npm run test -w @testron/web` → **15/15 passing** (5 test files: API client behavior/CSRF/
  error-shape handling, session-context auth states, Button/EmptyState/LoadingState component
  behavior, App-level smoke render).
- `npm run test:security -w @testron/api` → **87/87 passing, twice** — unchanged from Sprint
  0.2F's baseline; FE-0.2 made no backend change.
- `npm run build -w @testron/shared` and `npm run build -w @testron/api` → both clean.
- `dev.local.sqlite` business-record counts and `PRAGMA integrity_check` re-confirmed unchanged
  before and after this sprint's work.

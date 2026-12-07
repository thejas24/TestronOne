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

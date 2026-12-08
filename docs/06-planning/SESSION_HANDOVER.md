# Testron ONE - Session Handover

## Current milestone

PRE-CLAUDE WORKSPACE PREPARATION COMPLETE.

PROJECT OWNER APPROVED AI ACCESS ON 2026-12-07.
PHASE 1 DISCOVERY DOCUMENTATION DRAFTED ON 2026-12-07 — PENDING OWNER REVIEW.
ALL ROUTE FILES READ; API_REFERENCE.md AND MODULES.md NOW ROUTE-LAYER COMPLETE.
LEAD-WORKSPACE, USER-PERMISSIONS, DASHBOARD, REPORTS INTERNALS AND THE
@testron/shared TOP-LEVEL BARREL ALSO READ AND DOCUMENTED.
QUOTATION WIZARD ORCHESTRATION, OUTCOME RECORDING, EXPIRY, TAX, PIPELINE
VALUE, LINE-ITEM COPY AND REVISION-DIFF LOGIC ALL READ AND DOCUMENTED.
QUOTATION DRAFT/LAYOUT/SHEET-SAVE INTERNALS, ENTITY SEEDING/CACHING,
DOCUMENT STORAGE, LEAD DUPLICATE DETECTION, AND THE PUBLIC ENQUIRY ROUTE
HANDLER ALL READ AND DOCUMENTED.
PDF TEMPLATE ASSEMBLY PIPELINE (CONTEXT -> HTML -> RENDER) READ AND
DOCUMENTED. CORE DISCOVERY IS NOW SUBSTANTIALLY COMPLETE.

PROJECT OWNER APPROVED PHASE 1 (APPLICATION DISCOVERY) AS
SUBSTANTIALLY COMPLETE ON 2026-12-07.

PHASE 1B (LOCAL DEVELOPMENT SETUP) IS NOW BEING PREPARED. OBJECTIVE:
RUN THE EXISTING APPLICATION LOCALLY USING AN ISOLATED SQLITE DATABASE
WITH SYNTHETIC DATA AND THE RECOVERED COMPILED FRONTEND, IF FEASIBLE.
ALL EXISTING SECURITY RESTRICTIONS REMAIN IN PLACE DURING PHASE 1B.

STATUS OF DEFERRED/OPEN ITEMS, AS OF 2026-12-07:
- Detailed automated test-suite review: deferred until required.
- Company-centric CRM changes: remain planned, not approved scope.
- Additional business requirements: still being gathered.
- Quotation module enhancements: remain on hold.
- GitHub and cloud development: remain deferred.
- No production changes are authorised.
- Application functionality has not yet been verified at runtime.

## Completed activities

- Production backup and recovery.
- Archive checksum verification.
- Database integrity and checksum verification.
- Backend and shared source recovery.
- Compiled frontend recovery.
- Local development environment inventory.
- Technology and dependency inventory.
- Database model inventory.
- Environment variable inventory.
- Automated test filename inventory.
- Frontend component inventory.
- Quotation asset inventory.
- Dedicated workspace creation.
- Selective source copying.
- Git exclusion rules.
- Seven starter Markdown documents.
- Source checksum verification.
- Sensitive filename screening.
- Embedded credential screening.
- Configuration default classification.
- SQL schema preliminary screening.
- Architecture, database schema, API reference, business rules, module notes,
  frontend-recovery feasibility note, local setup prerequisites, requirements
  register, deferred requirements, technical debt, decision log and backlog
  drafted (see docs/01-project through docs/06-planning). Not yet reviewed
  or approved by the project owner.

## Verified workspace baseline

- Selected application files: 135.
- Identical selected files: 135.
- Missing selected files: 0.
- Different selected files: 0.
- Unexpected files: 0.
- Total files: 143.
- Markdown documents: 7.
- Matching sensitive filenames: 0.
- Claude AI usage: discovery session started 2026-12-07.

## Current limitations

- Editable frontend source is missing.
- Application build has not been verified.
- Automated tests have not been executed.
- Security screening is preliminary.
- SQL schema, tests and frontend references withheld.
- Local Node.js version differs from production.

## Sprint 0.1 — Entity architecture investigation (2026-12-08)

Root cause of local "No entity access configured" found: the local seed script (`apps/api/scripts/seed-local-dev.ts`) created the synthetic `super_admin` without granting `UserEntityAccess` rows, unlike the application's own user-creation/promotion code paths which always do this for a super_admin. Not an application defect. Full findings: [ENTITY_MANAGEMENT.md](../03-modules/ENTITY_MANAGEMENT.md), [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md), [TECHNICAL_DEBT.md](TECHNICAL_DEBT.md).

Minimum safe correction identified but **not executed** — awaiting project owner approval (see final report delivered this session).

## Sprint 0.1A — correction applied, verified, awaiting commit approval (2026-12-08)

Correction applied and fully verified (see [ENTITY_MANAGEMENT.md](../03-modules/ENTITY_MANAGEMENT.md#sprint-01a--correction-applied-and-verified-2026-12-08)): `seed-local-dev.ts` now grants full entity access via the app's own `grantAllEntityAccess()`. Pre-correction DB backup taken and checksummed in `backups/local-dev/` (git-excluded). Login, entity switching, and dashboard confirmed working for both UAE and India through the running local proxy; project owner manually confirmed browser login. Database diffed against the backup — only the two intended grant rows changed.

Nine planning requirements (REQ-ENT-01..09) recorded in [REQUIREMENTS_REGISTER.md](REQUIREMENTS_REGISTER.md) — not approved for implementation.

Project owner confirmed manual browser verification successful. P0-001 marked RESOLVED LOCALLY in [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md). Sprint 0.1A changes committed locally as 58d5dce — no remote configured. Both local services (backend on `127.0.0.1:3001`, frontend proxy on `127.0.0.1:5173`) left running per instruction.

## Sprint 0.2 — Entity Security and Data Isolation (2026-12-08)

Read-only security investigation (no source/DB changes, no test users/records created). Three new/confirmed risks: P0-002 (deactivated entity still usable), P0-003 (combined last-admin/super_admin removal gap, carried over and re-confirmed), P0-004 (quotation-sheets `/preview` not entity-grant-checked, Low severity). Several patterns verified safe: no cross-entity existence disclosure, fresh-query authorization with no permission-caching gap, document access properly scoped.

Deliverables: [ENTITY_SECURITY_MODEL.md](../04-standards/ENTITY_SECURITY_MODEL.md), [ENTITY_ISOLATION_TEST_MATRIX.md](ENTITY_ISOLATION_TEST_MATRIX.md) (planned, not executed), updated [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md), [TECHNICAL_DEBT.md](TECHNICAL_DEBT.md), [BACKLOG.md](BACKLOG.md).

**Not done, awaiting approval:** no test users/records created, no live test execution, no corrections applied, nothing committed. **Do not begin Sprint 0.2A implementation or create test data** until the project owner explicitly approves scope.

Sprint 0.2 committed locally as `572913b` — no remote configured.

## Sprint 0.2A — Security Testing Foundation (2026-12-08)

Isolated security-test infrastructure built and exercised, approved step by step. New, isolated database `apps/api/prisma/security.test.sqlite` (schema-pushed, integrity-checked, git-excluded, verified by absolute-path `PRAGMA database_list` guard — not filename matching). In-process `supertest` against the app's own `createApp()`. 8 synthetic personas (`security-tests/fixtures/personas.ts`), fixture UAE/India entities, leads, quotations, and one placeholder document each (`security-tests/fixtures/seedSecurityTestData.ts`), all under clearly fictional `@security-test.invalid` emails.

Test suite: [entityIsolation.test.ts](../../apps/api/security-tests/entityIsolation.test.ts), 29 cases covering the full approved matrix (auth baseline, CSRF, entity switching, lead/quotation/document cross-entity isolation with 404-not-403 confirmed, module/role enforcement, live fresh-query permission revocation, and the four flagged risks). Run via `npm run test:security -w @testron/api`, **executed twice**, 29/29 passing both runs (repeatability demonstrated). Every denial case is followed by a direct Prisma query confirming no unauthorized row changed.

Live/runtime results for the four flagged risks — see [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md#sprint-02a--security-testing-foundation-live-reproduction-results-2026-12-08) for full detail, and [ENTITY_ISOLATION_TEST_MATRIX.md](ENTITY_ISOLATION_TEST_MATRIX.md) for the exact per-case classification (secure-boundary / defect-reproduction / documents-behaviour):
- **P0-002 — confirmed by runtime test** (deactivated-entity access still succeeds). This is a defect-reproduction test: the passing test documents the insecure behaviour, not a secure one.
- **P0-004 — confirmed by runtime test** (quotation-sheets preview ignores the caller's entity grants). Also a defect-reproduction test.
- **P0-R01 — narrowly confirmed by runtime test**: only that a session cookie's `activeEntityId` is visible across two independent requests. Not tested, and not claimed: a stale form submission, an actual business record created/modified under the unintended entity, or a race against an in-flight entity switch. See the precise-scope writeup in the test matrix doc — this is documented current behaviour pending a product decision, not a confirmed exploitable defect.
- **P0-003 — still Not Yet Tested (live)**; a true two-actor reproduction needs two further dedicated personas, deliberately not added to this fixture set to avoid depleting its own admin-tier headcount for the rest of the matrix. The existing test in this area does not reproduce the gap — it only confirms a request can be made. **Deferred to Sprint 0.2C** per instruction; see the test matrix doc for the exact fixtures/personas that follow-up needs.

No remediation was attempted. No application source, `dev.local.sqlite`, or `apps/api/.env` was modified. Both already-running local dev services (backend `127.0.0.1:3001`, frontend proxy `127.0.0.1:5173`) remained up and responsive throughout and were re-confirmed after every test run, including the final review pass below.

### Sprint 0.2A — Final Review and Closure (2026-12-08)

**Database isolation — verified and documented:**

| Check | Result |
|---|---|
| Canonical absolute security database path | `E:\Testron-ONE-Workspace\apps\api\prisma\security.test.sqlite`, computed via `resolve(import.meta.dirname, "..", "..", "prisma", "security.test.sqlite")` in `security-tests/setup/dbGuard.ts` |
| Full-path database guard | `assertSecurityTestDatabase()` (`dbGuard.ts`) runs a live `PRAGMA database_list;` against the app's own Prisma singleton in a `beforeAll` (`setup/globalSetup.ts`), resolves the returned file path, and aborts the whole run on any mismatch — not a filename or env-var string comparison |
| Application Prisma singleton database target | `src/lib/prisma.ts` constructs `new PrismaClient()` with no explicit `datasourceUrl`, so it reads `DATABASE_URL` from `process.env` at construction; `vitest.security.config.ts`'s `test.env` block sets that variable before any test module imports, confirmed live by the guard passing on every run |
| Session-store database target | `src/lib/sessionStore.ts` imports the same `prisma` singleton from `src/lib/prisma.ts` — same connection, same isolated file, confirmed by source read |
| Separate upload storage | `vitest.security.config.ts` sets `UPLOAD_ROOT` to `<os tmpdir>/testron-security-test-uploads`, distinct from the dev server's `apps/api/uploads-local` |
| Localhost-only test listener behaviour | **Corrected during this review.** Passing the bare Express app to `supertest` makes it call `server.listen(0)` with no host argument, which binds to all interfaces (`::`) for the life of each request — confirmed by instrumenting `net.Server.prototype.listen` and observing `{"address":"::","family":"IPv6",...}`. Fixed: `security-tests/setup/testApp.ts`'s `buildTestApp()` now creates the server itself and calls `server.listen(0, "127.0.0.1", ...)` explicitly before handing it to `supertest`. Re-instrumented and confirmed the bound address is now `{"address":"127.0.0.1","family":"IPv4",...}`. Full suite re-run twice after the fix, 29/29 passing both times. |
| Disabled external integrations and background jobs | `vitest.security.config.ts`'s `env` block sets `REMINDERS_EMAIL_ENABLED`, `QUOTATION_RELEASE_EMAIL_ENABLED`, `ENQUIRY_NOTIFY_EMAIL_ENABLED`, `QUOTATION_PDF_WARM_ON_BOOT`, and `RUN_BOOT_MIGRATORS` all to `"false"`; `createApp()` itself never starts `startReminderCron` or any other background scheduler — those are only invoked from `index.ts`, never reached by the test harness |
| Existing development database preservation | Re-confirmed in this review: `dev.local.sqlite` (queried directly via a separate `datasourceUrl`-scoped Prisma client) still has exactly 1 user, matching its state before this entire sprint; both dev services remain live and responsive |
| Reconciliation of 17 vs 18 tables | Re-confirmed in this review: `security.test.sqlite`'s `sqlite_master` lists 19 rows — the 18 Prisma-model tables plus the auxiliary `sqlite_sequence` table — matching `grep -c "^model " prisma/schema.prisma` = 18 exactly, nothing missing. The original "17 tables" claim (Sprint 0.2A planning phase) was a miscount on my part, corrected at the time and reconfirmed here. |
| Existing Prisma client compatibility following the EPERM regeneration error | Re-confirmed in this review: the generated client under `node_modules/.prisma/client` (mtime 2026-12-07) is newer than `prisma/schema.prisma` (mtime 2026-09-02), so no schema drift exists; the full 29-test suite exercises every one of the 18 models at least once (directly or via the routes under test) and passes, which is live confirmation the generated client works correctly against `security.test.sqlite`, not just a timestamp check |

**Test classification — summary:** of the 29 cases, 15 enforce an expected security boundary (**SECURE**), 2 are defect-reproduction tests whose passing status documents a live, confirmed insecurity rather than safety (**DEFECT** — P0-002, P0-004), and 12 document existing, non-boundary application behaviour (**DOCUMENTS**, including the P0-R01 and P0-003-adjacent cases). Full per-case table, and the exact assertion lines that must change on remediation, are in [ENTITY_ISOLATION_TEST_MATRIX.md](ENTITY_ISOLATION_TEST_MATRIX.md#test-cases-as-implemented-with-classification). **A passing test in this suite is not, by itself, evidence the application is secure** — several passing tests document known defects.

**Final git review:** `git status --short` before commit shows only `apps/api/package.json` (added the `test:security` script line — no dependency section touched), the new `apps/api/security-tests/` directory, `apps/api/vitest.security.config.ts`, and this round of updates to `P0_RISK_REGISTER.md`, `SESSION_HANDOVER.md`, `ENTITY_ISOLATION_TEST_MATRIX.md`, `TECHNICAL_DEBT.md`, `BACKLOG.md`, and `DECISION_LOG.md`. No `package-lock.json` changes (supertest was already an installed devDependency; nothing new was installed). No application route, middleware, or `lib/` business-logic file was touched. No `.sqlite`, `.env`, session, upload, or log file is staged (`git check-ignore` confirms `security.test.sqlite` matches the existing `*.sqlite` ignore rule). No production system was accessed. No git remote is configured (`git remote -v` returns nothing, unchanged since Phase 1B).

Committed locally as **Sprint 0.2A: Establish isolated entity security integration tests** (commit `5e666d5`) — no remote configured.

## Sprint 0.2B — Inactive Entity Access Protection (2026-12-08)

**Scope: P0-002 only**, per explicit instruction. P0-003, P0-004, and P0-R01 were not touched.

**Baseline verification:** Git HEAD was `5e666d5` (Sprint 0.2A) before any change; working tree clean; no git remote configured; both local dev services (backend `127.0.0.1:3001`, frontend `127.0.0.1:5173`) operational.

**Files modified** (application source, 3 files — no schema change, no new dependency):
- [`apps/api/src/middleware/requireEntity.ts`](../../apps/api/src/middleware/requireEntity.ts) — now joins `UserEntityAccess` to `Entity.active`. Zero active grants → 403 `"No entity access configured"`. Session's current entity still granted but now inactive → 403 `"This entity is no longer active. Select another entity to continue."` (no silent fallback to a different entity for an in-flight session). Default/fallback selection among a user's grants now considers only active entities. The pre-existing fallback behavior for a fully *revoked* grant (as opposed to a deactivated entity) is unchanged — out of this sprint's scope.
- [`apps/api/src/routes/auth.ts`](../../apps/api/src/routes/auth.ts) — `PATCH /api/auth/entity` now rejects (403, field `entityId`, `"This entity is not currently active."`) when the requested entity's grant exists but the entity itself is inactive. Applies to every role, including `super_admin` — confirmed by a dedicated regression test.
- [`apps/api/src/lib/sessionUser.ts`](../../apps/api/src/lib/sessionUser.ts) — `toSessionUser`'s entity-switcher list (`entities`) and default `activeEntityId` selection now exclude inactive entities, for every role.

**Test file extended:** [`apps/api/security-tests/entityIsolation.test.ts`](../../apps/api/security-tests/entityIsolation.test.ts) — the single P0-002 defect-reproduction case was replaced with 8 cases (1 converted, 7 new) covering: switch-denial, mid-session denial (with a distinct message from the zero-active-grants case), `super_admin` non-bypass, a regression check that legitimate switches still work, reactivation, default-selection skipping inactive entities, the zero-eligible-active-entity controlled response, and an explicit no-unauthorized-data-change check.

**Test-first evidence:** before writing the application fix, the three source files above were reverted with `git stash` (the test file was excluded from the stash, so the new tests ran against the old, unfixed code). Running the suite then produced **7 failures, all `expected 403, received 200`** — exactly the P0-002 defect, not a fixture or configuration error — while the 29 pre-existing cases kept passing unaffected. The stash was then popped (fix restored) and the suite re-run.

**Regression results:** full suite (36 cases: 29 from Sprint 0.2A + 7 new/updated) run via `npm run test:security -w @testron/api`, **twice** in direct succession: **36/36 passing both runs**. `npx tsc -p tsconfig.json --noEmit` passes with no errors. No pre-existing non-security test suite exists in `apps/api` to regress against (`npm run test` reports no test files found, unchanged from before this sprint).

**Database isolation:** all state-changing regression tests ran only against `apps/api/prisma/security.test.sqlite` via the existing Sprint 0.2A guard (`assertSecurityTestDatabase()`); `dev.local.sqlite` was independently re-queried after this sprint's work and still shows exactly 1 user, unchanged.

**Impact on existing functionality:** all 29 Sprint 0.2A cases continued passing unmodified, confirming no regression to authentication, CSRF, cross-entity isolation, module/role enforcement, or the (deliberately unfixed) P0-004/P0-R01 behaviours. `canSwitchEntity` and the entity-switcher list now reflect only active entities for every role — this is a user-visible change (an inactive entity disappears from the switcher dropdown and from `SessionUser.entities`), not merely an API-error-code change; the project owner may want to confirm this in the browser against a UAE/India scenario once one exists in `dev.local.sqlite` (see below).

**Development-service note:** `apps/api` runs under `tsx watch`, which automatically restarts the backend process on a source-file change. Editing the three files above triggered that automatic restart (confirmed: the backend's listening PID changed from the session's earlier-recorded `5920` to `8788`); the frontend proxy's PID was unaffected (`4528`, unchanged). This was `tsx watch`'s own existing, already-approved dev-mode behavior reacting to the edit, not a restart command issued directly. The backend was re-confirmed responsive (`401` on `/api/auth/me`, as expected for an unauthenticated request) immediately after.

**Remaining risks/limitations:** this fix is verified only in the isolated local test environment; it has not been deployed to or verified against any production system. The *revoked-grant* (as opposed to deactivated-entity) fallback behavior in `requireEntity` was deliberately left unchanged. P0-003, P0-004, and P0-R01 remain exactly as previously classified — untouched this sprint.

**Manual browser verification:** not performed. All verification in this sprint was through the isolated automated suite, to avoid touching `dev.local.sqlite` or the running services beyond the unavoidable `tsx watch` auto-restart. If the project owner wants to see the corrected entity-switcher/dropdown behavior live, `dev.local.sqlite` would first need a second entity grant for its one synthetic user to exercise it against — not present today.

**Git diff summary:** `apps/api/src/middleware/requireEntity.ts`, `apps/api/src/routes/auth.ts`, `apps/api/src/lib/sessionUser.ts` (application fix, 3 files), `apps/api/security-tests/entityIsolation.test.ts` (test changes), plus this round's documentation updates (`ENTITY_SECURITY_MODEL.md`, `ENTITY_ISOLATION_TEST_MATRIX.md`, `P0_RISK_REGISTER.md`, `SESSION_HANDOVER.md`, `BACKLOG.md`, `DECISION_LOG.md`). No schema file, no `package.json`/`package-lock.json`, no `.env`, no database file, and no unrelated business-logic file changed.

## Sprint 0.2B Final Verification and Closure (2026-12-08)

**1. Development database discrepancy — resolved, reporting error confirmed.** Read-only query (via Prisma Client against `apps/api/dev.local.sqlite`, the exact path the running backend uses per its `.env`'s `DATABASE_URL="file:./dev.local.sqlite"`):
- Canonical path: `E:\Testron-ONE-Workspace\apps\api\dev.local.sqlite`.
- 1 user, `role: super_admin`, `active: true`.
- 2 entities: `uae` (active), `india` (active).
- 2 `UserEntityAccess` rows: the super admin holds grants for both `uae` and `india`.

This matches Sprint 0.1A's original baseline (1 super admin, UAE + India grants). The earlier Sprint 0.2B report's "only one entity grant" statement was a **reporting error**, not an actual database change — no evidence of any unexpected mutation (grant count, entity rows, and active flags are all consistent with 0.1A and unaffected by this sprint's isolated test runs, which ran only against `security.test.sqlite`). Re-queried again after both regression runs below: unchanged (1 user, 2 entities both active, 2 grants).

**2. P0-002 implementation re-confirmed** against the current source of the three modified files: inactive entities cannot be selected via `PATCH /api/auth/entity` (403, any role including `super_admin`); an existing session cannot continue operating under an entity that has gone inactive (distinct 403 message, no silent fallback to another entity); `super_admin` has no bypass (dedicated regression case); entity management/reactivation endpoints are untouched by this sprint's change and remain available regardless of operational-entity state; deactivation/reactivation touch only `Entity.active`, never grants or business records; the pre-existing *revoked-grant* fallback path in `requireEntity.ts` is unchanged and remains an explicitly documented outstanding item for a future sprint (tracked as Sprint 0.2E in `BACKLOG.md`). No unintended entity fallback was found in the `sessionUser`/`requireEntity` interaction for business operations.

**3. Test verification.** `npm run test:security -w @testron/api` run twice more in this review: **36/36 passing both runs**. `git stash list` is empty — no leftover stash, no stash removed that shouldn't have been. P0-004 remains an unremediated, intentionally-preserved defect-reproduction case; classifications in `ENTITY_ISOLATION_TEST_MATRIX.md` are otherwise unchanged from the prior pass (SECURE / DEFECT / DOCUMENTS already correctly distinguished).

**4. Development service status.** The `tsx watch` auto-restart from editing the three source files is documented above (PID `5920` → `8788`); no manual restart was issued at any point in this review. Both services re-confirmed healthy and localhost-bound immediately before commit: backend listening on `127.0.0.1:3001` (PID `28476` at time of this check — a further `tsx watch` auto-restart occurred between sessions, consistent with normal dev-mode behavior, not a manual action), returning `401` on `/api/auth/me` as expected; frontend on `127.0.0.1:5173` returning `200`.

**5. Final git review.** `git status --short` shows exactly the 10 expected files (3 application files, 1 test file, 6 docs) — identical to the pre-review set. `git diff` confirms no changes to `apps/api/prisma/schema.prisma`, `package.json`, or any lockfile. No `.env` changes (the file is untracked/gitignored, unaffected). No generated or sensitive files staged. No production access at any point. `git remote -v` is empty.

All mandatory checks passed and the database discrepancy is resolved as a reporting error, not an actual change. Committed as `Sprint 0.2B: Enforce active entity authorization boundaries`. **P0-002 is marked RESOLVED LOCALLY** (local, isolated dev environment only — not deployed to or verified against production). Remaining limitations: manual browser verification still not performed (no multi-entity scenario exists in `dev.local.sqlite` beyond the super admin's own two grants to click through distinctly); revoked-grant fallback behavior remains unchanged and deferred. Sprint 0.2C is **not** started.

## Next session - resume here

Phase 1B (Local Development Setup) — current objective:

1. Prepare an isolated local development environment with its own
   SQLite database (not production data).
2. Generate or load synthetic data into that isolated database.
3. Check feasibility of running the recovered compiled frontend against
   the isolated backend — see docs/02-architecture/FRONTEND_RECOVERY.md.
4. Verify application functionality at runtime (not yet done).

Still deferred / on hold (unchanged by Phase 1B):

5. Detailed automated test-suite review — deferred until required.
6. Resolve open questions in docs/06-planning/TECHNICAL_DEBT.md.
7. Establish private GitHub repository — deferred.
8. Configure cloud development — deferred.
9. Company-centric CRM changes and quotation module enhancements — remain
   planned/on hold, not approved scope.
10. Remaining library-level follow-up is low-priority presentation detail
    only (products.ts, leadImport.ts/leadOwnerReassign.ts, raw heading/sheet
    catalog data, quotationDefaults.ts/wizardTemplateDefaults.ts,
    worldCountries.ts) — see docs/06-planning/BACKLOG.md.
11. Begin approved module development (no production changes authorised).

## Future development priorities

- Entity-specific quotation templates.
- New machinery quotations.
- Custom machinery quotations.
- Spare parts quotations.
- Service quotations.
- Dynamic technical specification tables.
- Entity-specific commercial terms.
- Lead-to-quotation workflow.
- Quotation revision integrity.
- Future ERP module expansion.

These are planned requirements and must not be
represented as verified implemented functionality.

## Session restrictions

No production modifications.
No application source modifications.
No dependency installation.
No database migrations.
No GitHub upload.
No Claude Code execution.

## Context efficiency

Do not repeat completed recovery activities unless
new evidence or integrity concerns justify it.

Use existing Markdown documentation as the
starting point for every future session.

Update this handover after each completed milestone.

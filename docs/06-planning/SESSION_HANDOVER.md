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

## Sprint 0.2C — Administrator Removal Protection (2026-12-08)

**Scope: P0-003 only**, per explicit instruction. P0-004 and P0-R01 were not touched.

**Baseline verification:** Git HEAD was `92133a2` (Sprint 0.2B) before any change; working tree clean; no git remote configured; `npm run test:security -w @testron/api` passing 36/36; `security-tests/setup/dbGuard.ts`'s `assertSecurityTestDatabase()` guard confirmed intact; both local dev services operational.

**1. Investigation of P0-003 (before any code change):** read `lib/lastAdmin.ts`, `routes/users.ts` (both `PATCH /:id/active` and `PATCH /:id`), confirmed no `DELETE` route exists for users (deletion is not a supported operation), and confirmed the self-action block (`target.id === actor.id`) and the admin-cannot-manage-super_admin guard (`adminCannotManageSuperAdmin`) are separate, pre-existing, unrelated checks. Conclusion reached by source reading alone, then verified live: the originally-documented gap description — "two sequential, individually valid requests, one per role" — does **not** describe an HTTP-reachable scenario. Those two pre-existing guards mean that once a role's active headcount is down to its true last member, no eligible actor remains to attempt a *further* sequential reduction of that same role; the original per-role count check (`wouldRemoveLastAdmin`/`wouldRemoveLastSuperAdmin`) already blocks every sequential case reachable through the API. The real, narrower gap is a **concurrency (TOCTOU) race**: the count-check and the later `prisma.user.update()` call were two separate operations with no atomicity between them, so two requests' reads could both observe a stale, not-yet-decremented count before either write committed.

**2. Runtime reproduction:** added two personas ([`security-tests/fixtures/personas.ts`](../../apps/api/security-tests/fixtures/personas.ts)) — `raceAdmin` (a third `admin`, no owned leads, for pinning the admin-tier pool to exactly 2 without disturbing `adminUae`/`adminIndia`'s other-test dependencies) and `secondSuperAdmin` (a second `super_admin`, needed because the only way to reach the super_admin "last member" boundary at all is for the two currently-active super_admins to act on each other). Fired two concurrent `PATCH /api/users/:id/active` requests at both pool members, pre-fetching a single CSRF token before dispatch (refreshing it per-call on a shared agent is itself a race between the two token-refresh GETs that would mask the real race under test — found and fixed during this investigation, before the real test assertions were finalized). **Verified live, pre-fix, with a 20-iteration stress probe (not committed — a scratch file, removed after use): 20/20 attempts returned `[200, 200]`** — both concurrent requests succeeded, leaving the active admin-tier headcount at 0 for that role. The actual database state was queried after each attempt, not inferred. This is a genuine runtime confirmation of the prohibited final state, not a source-level claim.

**3. Test-first evidence:** the two files ([`lib/lastAdmin.ts`](../../apps/api/src/lib/lastAdmin.ts), [`routes/users.ts`](../../apps/api/src/routes/users.ts)) were reverted with `git stash` (test file and personas file excluded) and the full suite re-run. The 2 concurrency-reproduction cases failed exactly as predicted (`[200, 200]` instead of one success/one rejection); the other 42 cases — including the 7 non-concurrency P0-003 regression cases, which exercise paths the original sequential checks already protected — passed unaffected, confirming the 2 failures were the defect itself, not a fixture or configuration error. The stash was popped (fix restored) and the suite re-run.

**4. Fix (2 files, minimal, no schema change, no new dependency):**
- [`lib/lastAdmin.ts`](../../apps/api/src/lib/lastAdmin.ts): new `applyAdminTierChange(id, nextRole, nextActive)` performs the invariant check and the role/active write as **one atomic SQL `UPDATE`** via `prisma.$executeRaw` — the `WHERE` clause's subquery (counting *other* active admin-tier users of the relevant role, excluding the target row) and the write happen inside a single statement, so SQLite's single-writer file lock makes the two inseparable regardless of how two requests' `await` points interleave. Returns the number of rows changed (`0` or `1`) as the authoritative outcome.
- [`routes/users.ts`](../../apps/api/src/routes/users.ts): both `PATCH /:id/active` and `PATCH /:id` keep their existing `wouldRemoveLastAdmin`/`wouldRemoveLastSuperAdmin` pre-checks (fast, friendly error messages in the common case) but now call `applyAdminTierChange` as the actual, authoritative gate before proceeding with lead reassignment, module sync, or the remaining field updates. If the atomic update reports it was blocked, the request is rejected with the same pre-existing error messages, chosen deterministically from the target's own role (a user has exactly one role, so this is unambiguous even though the atomic update itself doesn't report *which* invariant blocked it).

**5. Regression results:** full suite is 44 cases. Reconciliation: the prior 36-case total included 1 placeholder P0-003 case (made no combined-removal assertion at all). That single case was **replaced** with 9 real cases — 2 live concurrency reproductions (deactivating the last two active admins; deactivating both remaining active super_admins), plus 7 regression/preservation cases (sequential-removal, role-demotion, deletion-unsupported, legitimate-removal regression, pre-existing-guard-preserved check, preservation-after-denial check, session-invalidation-after-legitimate-removal check) — a net change of +8 (36 − 1 + 9 = 44). Run via `npm run test:security -w @testron/api`, **twice** in direct succession: **44/44 passing both runs**. An additional 5 standalone re-runs of just the 2 race cases (10 total race attempts post-fix) all passed with 0 double-successes, confirming the fix closes the window reliably rather than by timing luck. `npx tsc -p tsconfig.json --noEmit` passes with no errors.

**6. Database isolation:** all state-changing regression tests ran only against `apps/api/prisma/security.test.sqlite` via the existing guard; `dev.local.sqlite` was independently re-queried after this sprint's work and still shows exactly 1 user, 2 entities (both active), 2 grants — unchanged.

**7. Impact on existing functionality:** all 36 prior cases continued passing unmodified. No new business rule was introduced (no deletion support added, no new administrative tier). The existing self-action block and admin-cannot-manage-super_admin guard are unchanged and re-confirmed by a dedicated regression case (23g). Session invalidation after a legitimate admin deactivation is unchanged and re-confirmed (23i).

**8. Development-service note:** editing the two fix files triggered `tsx watch`'s normal auto-restart (backend PID changed `28476` → `33288`; frontend proxy PID unchanged at `4528`) — the dev-mode watcher's own existing behavior, not a manually issued restart. Backend re-confirmed responsive (`401` on `/api/auth/me`) immediately after.

**Remaining risks/limitations:** this fix is verified only in the isolated local test environment; it has not been deployed to or verified against any production system. P0-004 and P0-R01 remain exactly as previously classified — untouched this sprint. The fix addresses exactly the concurrency race; it does not add any new administrative capability.

**Manual browser verification:** not performed, for the same reason as Sprint 0.2B — `dev.local.sqlite` has only one user, so there is no multi-admin scenario in it to exercise this against. All verification in this sprint was through the isolated automated suite.

**Git diff summary:** `apps/api/src/lib/lastAdmin.ts`, `apps/api/src/routes/users.ts` (application fix, 2 files), `apps/api/security-tests/entityIsolation.test.ts`, `apps/api/security-tests/fixtures/personas.ts` (test changes), plus this round's documentation updates (`ENTITY_SECURITY_MODEL.md`, `ENTITY_ISOLATION_TEST_MATRIX.md`, `P0_RISK_REGISTER.md`, `SESSION_HANDOVER.md`, `TECHNICAL_DEBT.md`, `BACKLOG.md`, `DECISION_LOG.md`). No schema file, no `package.json`/`package-lock.json`, no `.env`, no database file, and no unrelated business-logic file changed.

## Sprint 0.2C Final Verification and Closure (2026-12-08)

**1. Atomic SQL security review.** `applyAdminTierChange` uses only `prisma.$executeRaw` (auto-parameterized tagged template) — no `$executeRawUnsafe`, no string interpolation into SQL text. The invariant check and write are one statement; the affected-row count (`0`/`1`, primary-key `WHERE`) is interpreted correctly; a rejected update returns a controlled 400 via `fieldError` in both call sites; there is no retry logic anywhere in this path to bypass. SQLite contention is bounded by the existing `busy_timeout = 5000`; a timeout-exceeded error would propagate to the app's pre-existing global `errorHandler` (500, no crash, no partial state — SQLite statements are atomic by construction) — the same systemic behavior every other `await prisma...` call in this codebase already relies on, unrelated to this fix.

**2. Administrative mutation coverage.** Added 2 more concurrency variants this round — role-demotion race and a mixed deactivation+demotion race (cases 23j, 23k) — so deactivation, demotion, concurrent deactivation, concurrent demotion, and mixed concurrent cases are all now covered. Re-confirmed no `DELETE` route exists for users. Self-action and admin-vs-super_admin authorization unchanged; no new business rule introduced.

**3. Concurrent actor authorization — new, separate finding (not fixed).** Investigated whether an actor whose own privileges are revoked mid-request can complete an unauthorized mutation. Found this is real but distinct from P0-003: `requireAuth`/`requireRole` authorize once at request start, not again before the final write — the same "fresh-check-once" pattern already documented safe-by-self-correction for entity grants (G-03). Recorded as **P0-R04** in `P0_RISK_REGISTER.md` and **G-04** in `ENTITY_SECURITY_MODEL.md`. Architectural, app-wide, not specific to this fix — closing it needs its own approval before any implementation. No live reproduction attempted; source-confirmed only.

**4. Audit and session integrity.** No `EditAuditLog`/audit-trail writes exist in the `users` routes at all (before or after this fix), so "retains audit behaviour" and "no misleading success records" are trivially satisfied. Session invalidation fires only after a successful (`applied === true`) mutation in both routes — confirmed by existing regression case 23h (denied mutation leaves state untouched) and 23i (legitimate mutation still invalidates). **One narrow, pre-existing inconsistency found (not a regression, not fixed):** `PATCH /:id/active` reassigns open leads *before* the atomic admin-tier guard runs; in the exact race window this fix closes (one request wins, one loses), the losing request's lead reassignment may already have committed even though its deactivation was then rejected. Does not touch user role/active state; reordering it is a larger change than this sprint's "smallest necessary correction" scope — documented, not fixed.

**5. Regression test reconciliation.** The prior report's "8 new cases" header was inconsistent with its own itemized list (which summed to 9) and didn't account for the fact that 1 of those 9 *replaced* the pre-existing P0-003 placeholder rather than being purely additive — corrected here: 36 (prior) − 1 (placeholder) + 9 (new) = 44, then + 2 more (23j, 23k, added this round) = **46**. `npm run test:security -w @testron/api` run twice: **46/46 passing both runs**, plus 3 more standalone race-only re-runs (12 more attempts) on top of the original 10 — **22 total race attempts this sprint, 0 double-successes post-fix**.

**6. Database and environment verification.** All state-changing tests ran only against `security.test.sqlite`. `dev.local.sqlite` re-queried: 1 user (`super_admin`, active), both entities (`uae`, `india`) active, 2 grants — unchanged. Both dev services confirmed operational and localhost-bound (backend `401` on `/api/auth/me`, frontend `200`; backend PID changed again via `tsx watch`'s normal auto-restart from this round's test edits — no manual restart). No production access. `git stash list` empty after this round's additional stash/pop cycle (used to test-first-verify the 2 new race variants).

**8. Final git review.** `git status --short` shows exactly 11 files: `lib/lastAdmin.ts`, `routes/users.ts` (unchanged from before this review), `entityIsolation.test.ts`, `fixtures/personas.ts`, and 7 documentation files. No schema, dependency, lockfile, or `.env` change. No sensitive/generated file staged. No production access. No git remote configured.

All mandatory checks pass; no material new vulnerability was found (P0-R04 is a documented, pre-existing, architectural finding requiring its own future approval, not a defect introduced by this fix). **P0-003 is marked RESOLVED LOCALLY.**

## Sprint 0.2D — Quotation Preview Authorization (2026-12-08, awaiting commit approval)

**Baseline:** HEAD `1c1eb13`, clean tree, no remote, both dev services operational, 46/46 security tests passing, isolated test-DB guard verified.

**Outstanding risks retained, not fixed this sprint:** split, during this sprint's final verification, into three separate backlog entries rather than one combined item — **Sprint 0.2C.1 — Administrative Transaction Integrity** (lead-reassignment-before-rejected-deactivation ordering, transaction consistency), **Sprint 0.2E — Entity Context and Authorization Consistency** (P0-R01 shared `activeEntityId` across tabs, revoked entity-grant fallback, P0-R04 concurrent actor authorization), and a standalone **pre-production requirement** (missing administrative audit-trail coverage). Recorded in `P0_RISK_REGISTER.md` and `BACKLOG.md`. None of these were implemented this sprint.

**Root cause (P0-004):** `GET /api/quotation-sheets/preview` authorized solely on the `quotation_sheets` module grant (via `requireModule`), even though it accepts an explicit `entity` query parameter independent of the caller's `activeEntityId` — there was no per-entity grant check and no entity-active check on the *requested* entity. A user holding `quotation_sheets` and only a UAE entity grant could preview India's quotation template via `?entity=india`, and vice versa.

**Fix:** added a fresh `UserEntityAccess` grant check for the specific requested entity, and a fresh (non-cached) `Entity.active` read, both independent of `activeEntityId`; denial is an explicit 403 with no silent fallback to another entity; no `super_admin` bypass code path (it is authorized by its own real grants, identically to any other user). Full code and diagnosis: [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md#p0-004--resolved-locally-sprint-02d-2026-12-08).

**Bug caught during self-verification (not a residual risk):** the first version of the fix checked the in-memory `entitiesByCode` cache (`lib/entity.ts`) for the entity's `active` flag rather than reading it fresh from the DB — that cache is populated once at boot/test-start and does not reflect a since-made `Entity.active` change. Caught by the "deactivated entity" regression test itself (route returned `200` instead of the expected `403`); fixed with a fresh `prisma.entity.findUnique` read, keeping the cache only for the static `code → id` lookup.

**Regression tests:** `entityIsolation.test.ts` section 11 replaced (1 case → 12 cases). Test-first run against the unfixed route reproduced exactly 5 genuine failures (`200` instead of `403`); fix restored; full suite run twice: **57/57 passing both runs**. `dev.local.sqlite` and both dev services confirmed unaffected throughout (scratch `dbcheck5.cjs`, deleted after use).

**Scope held:** no change to quotation templates, PDF layout, numbering, pricing, or commercial terms — only the route's authorization gate changed.

**Status:** implementation and tests complete and verified; documentation updated. **Not yet committed** — per the sprint's explicit instruction, awaiting project owner review before `git commit`. Files changed: `routes/quotationSheets.ts`, `entityIsolation.test.ts`, plus `P0_RISK_REGISTER.md`, `ENTITY_SECURITY_MODEL.md`, `ENTITY_ISOLATION_TEST_MATRIX.md`, `SESSION_HANDOVER.md`, `BACKLOG.md` (DECISION_LOG.md/TECHNICAL_DEBT.md as applicable).

## Sprint 0.2C.1 — Administrative Transaction Integrity (2026-12-08, awaiting commit approval)

**Baseline:** HEAD `20d8c9c`, clean tree, no remote, both dev services operational, 57/57 security tests passing, isolated test-DB guard verified.

**Root cause:** `PATCH /api/users/:id/active` reassigned a deactivating admin's open leads *before* calling the atomic P0-003 admin-tier guard (`applyAdminTierChange`). A request the guard then rejected — reachable only inside the same concurrency race window P0-003 already closes to one-success-one-rejection — could still leave its lead reassigned, since reassignment had already committed by the time the guard rejected the deactivation. Runtime-confirmed by a new test reusing the existing P0-003 concurrent-deactivation race fixture (both targets hold an open lead): pre-fix, the rejected request's lead was reassigned anyway.

**Fix:** `applyAdminTierChange`, `reassignOpenLeads`/`countOpenLeadsForOwner`, `findOwnerCandidate`, and `recordActivity` now accept an optional transaction-scoped Prisma client (default unchanged, so every other call site is unaffected). `PATCH /:id/active` wraps the atomic admin-tier `UPDATE` and the lead reassignment it may require in one `prisma.$transaction` — reassignment is attempted only after the atomic update succeeds, and either step's failure rolls back both. The invariant's SQL is unchanged, just issued via the transaction client. Full detail: [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md#sprint-02c1--administrative-transaction-integrity--resolved-locally-2026-12-08).

**Test-hygiene gap found and fixed along the way (not an application defect):** 3 pre-existing Sprint 0.2C race tests mutated the fixture leads' ownership as a side effect of a deactivation they did not restore in their `finally` blocks — fixed with a shared `restoreFixtureLeadOwners()` helper.

**Regression tests:** 3 new cases added to `entityIsolation.test.ts` section 10 (live reproduction, legitimate-deactivation regression, reassignment-failure rollback). Test-first run against the unfixed route reproduced exactly 1 genuine failure; fix restored; full suite run twice: **60/60 passing both runs**, plus 3 further standalone re-runs of the reproduction alongside the P0-003 race cases (0 failures). `dev.local.sqlite` and both dev services confirmed unaffected throughout.

**Scope held:** no change to the P0-003 invariant itself, no new lead-ownership/reassignment business rule, no change to `PATCH /:id` (the role-change route), which did not share this ordering defect. Sprint 0.2E (P0-R01, revoked-grant fallback, P0-R04) and the standalone administrative audit-trail requirement remain untouched, per this sprint's explicit scope limit.

**Final verification round (same day):** strengthened the rollback regression test (23n) to confirm it is a genuine mid-transaction rollback of an already-applied write (not merely a pre-check), added an `Activity`-record-count assertion, and confirmed every participating write uses the transaction-scoped client with no fallback to the global client (code review, all four modified library functions). Documented a reusable **transaction integrity standard** for future modules (Customer Master, quotation/order/inventory/finance) in [ENTITY_SECURITY_MODEL.md](../04-standards/ENTITY_SECURITY_MODEL.md#transaction-integrity-standard-recorded-sprint-02c1-2026-12-08). Full suite run twice more (**60/60 passing both runs**), concurrency-relevant cases re-run 5 more times (40/40 attempts passing), typecheck clean. P0-R01, P0-R04, revoked-grant fallback, and administrative audit-trail coverage remain explicitly unresolved, deferred to Sprint 0.2E / a standalone pre-production requirement.

**Status:** **RESOLVED LOCALLY.** Committed as `Sprint 0.2C.1: Enforce atomic user deactivation and lead reassignment`. Files changed: `lib/lastAdmin.ts`, `lib/leadAccess.ts`, `lib/leadOwnerReassign.ts`, `lib/leadStatus.ts`, `routes/users.ts`, `entityIsolation.test.ts`, plus `P0_RISK_REGISTER.md`, `ENTITY_SECURITY_MODEL.md`, `ENTITY_ISOLATION_TEST_MATRIX.md`, `SESSION_HANDOVER.md`, `BACKLOG.md`, `DECISION_LOG.md`.

## Sprint 0.2E.1 — Entity Context and Authorization Investigation (2026-12-08, investigation only — no commit)

**Baseline:** HEAD `9cda99e`, clean tree, no remote, both dev services operational, 60/60 security tests passing, isolated test-DB guard verified.

**Scope:** investigation, isolated runtime reproduction, regression-test planning and architecture recommendations only, per explicit instruction — no application-source changes, no commit.

**P0-R01:** live-reproduced the two previously-untested scenarios (stale-tab lead create, stale-tab lead update after an entity switch) — both are **rejected** by pre-existing checks (country/entity cross-check; `loadAccessibleLead`'s per-request entity scoping), not silently misapplied. No cross-entity write was produced in any scenario tested. Confirmed architecturally identical for the remaining requested scenarios (concurrent switching, switch-between-prep-and-submit).

**Revoked entity-grant fallback:** confirmed, via source and live reproduction, that `requireEntity.ts` silently substitutes another granted entity (and silently rewrites the session) when the session's selected entity's grant is fully revoked — unlike the deactivated-entity case, which rejects explicitly. The substitution is internally consistent (no leak observed), but undisclosed.

**P0-R04:** confirmed the same single-read-at-request-start authorization pattern is used, unmodified, across every route category reviewed (user management, entity access, module permissions, leads, quotations, entity switching) — not specific to administrative mutations. No new controlled concurrency test was added (would require an unsafe synthetic delay or non-deterministic timing to force reliably); reported explicitly instead.

**Frontend compatibility:** the compiled bundle (`reference/frontend/assets/`) was inspected (string/property-name search only, no modification) — confirms entity switching via `PATCH /api/auth/entity`, no `localStorage`/`sessionStorage` tab isolation, no explicit `entityId` sent on business mutations, and no automatic entity-switching on API errors. `FRONTEND_RECOVERY.md`'s "bundle not present" status is stale (not corrected here, out of scope).

**Architecture recommendation:** smallest safe short-term correction is to make the revoked-grant fallback reject explicitly (Approach A, no frontend change). Long-term, explicit per-request entity context (Approach B) is recommended, staged until frontend reconstruction is separately approved (the current frontend cannot send an explicit entity parameter without a code change).

**Regression tests:** 4 new cases added to `entityIsolation.test.ts` (section 12b), all passing; full suite run twice: **64/64 passing both runs**. `dev.local.sqlite` and both dev services confirmed unaffected throughout.

**Status:** investigation complete, documented. **No application source changed; no commit made**, per this sprint's explicit restriction. Stopped after presenting the investigation report, as instructed — Sprint 0.2E.2/0.2E.3 not started.

## Authentication requirements — finalized as email/password only (2026-12-08, documentation only)

The project owner withdrew an earlier same-day proposal for optional TOTP two-factor authentication. Final decision: email and password is the only supported authentication method for the entire application, current and future modules — no 2FA/MFA, hardware keys, WebAuthn/passkeys, OTP, biometrics, or third-party authentication service, for any role. Updated `REQUIREMENTS_REGISTER.md`, `ARCHITECTURE.md`, `ENTITY_SECURITY_MODEL.md`, `BACKLOG.md`, and this log — previous proposals kept as clearly-labeled superseded/historical text, not deleted. Confirmed via `grep` that no 2FA/MFA/TOTP/WebAuthn code exists anywhere in `apps/api/src`, `packages/`, or the recovered frontend bundle — nothing to roll back. `CLAUDE.md`, `SECURITY_BOUNDARIES.md`, `BUSINESS_RULES.md`, and `DEFERRED_REQUIREMENTS.md` contained no conflicting authentication references. **No authentication code or schema was changed.**

## Sprint FE-0.1 — Frontend Reconstruction Feasibility and Architecture Planning (2026-12-08, planning only — no code written)

**Scope:** planning and feasibility assessment only, per instruction. No `apps/web` source was created; nothing committed.

**First pass (2026-12-08):** feasibility finding via bundle string inspection — the compiled bundle (`reference/frontend/`) can run against the local backend **without rebuilding**, served same-origin (or behind a proxy routing `/api/*`) — relative API paths, no baked-in base URL, cookie-based sessions (`credentials: "include"`), both already matching `apps/api`'s existing model. This pass incorrectly described serving the bundle as a not-yet-executed next step.

**Correction (2026-12-08, "Sprint FE-0.1 Completion"):** review of local Git history, requested by the project owner, confirmed the above was stated in error. Serving the recovered frontend against the isolated backend was **already completed in Phase 1B** (commit `71c6bcb`, "Phase 1B: serve recovered frontend locally against isolated backend"): `scripts/local-frontend-server.mjs` + `npm run local:recovered-frontend` serve `reference/frontend` on port 5173 and reverse-proxy `/api/*` to the backend on port 3001, both bound to `127.0.0.1` only (see [LOCAL_SETUP.md](../05-operations/LOCAL_SETUP.md)). Working login, API connectivity, and entity selection were already verified then. [FRONTEND_RECOVERY.md](../02-architecture/FRONTEND_RECOVERY.md) corrected to state this as verified, not merely feasible. **No new sprint was created to repeat this work**, per explicit instruction.

**Remaining FE-0.1 deliverables, completed in this pass:**
- [FRONTEND_ARCHITECTURE_PLAN.md](../02-architecture/FRONTEND_ARCHITECTURE_PLAN.md) — existing page/functionality inventory, page-to-API dependency mapping (derived from `apps/api/src/routes/*.ts`, read directly), recommended tech stack, proposed `apps/web` folder structure, reusable component architecture, API client architecture, state management, form handling/validation, routing/navigation, data tables/pagination/filters, document handling, responsive layout/design-system notes, module-by-module reconstruction roadmap, and acceptance criteria per sprint.
- [FRONTEND_PARALLEL_DEV.md](../02-architecture/FRONTEND_PARALLEL_DEV.md) — evaluation of the proposed port 5173 (recovered, unchanged) / 5174 (new, future) parallel configuration against the same backend and database; flags the shared-session-cookie and shared-test-data risks to account for (consistent with the already-documented P0-R01/G-07/P0-R04 findings — not new risks, but more likely to surface during side-by-side manual testing).
- [FUTURE_MODULES.md](../03-modules/FUTURE_MODULES.md) — business-development planning, scoped by the project owner explicitly as documentation of future modules' purpose/dependencies/proposed sequence, not implementation: P0 CRM foundation (Entity Configuration Master, Customer Company Master and related company/contact/compliance/duplicate-detection modules, incoming enquiry inbox and assignment, company-centric lead management, customer relationship history, dashboard/reporting restructuring), P1 quotation management (new/custom/spare-parts/service quotation types, dynamic technical specification tables, entity-specific content, commercial terms, costing/margins — explicitly preserving the existing quotation engine), P2 ERP expansion (sales orders through management reporting, dependency notes only). None of P0/P1/P2 is approved for implementation.

**Revised frontend sprint sequence:** FE-0.1 is now complete (both the bundle-serving confirmation, pre-existing from Phase 1B, and the architecture-planning deliverables above). FE-0.2+ (actual `apps/web` reconstruction) remains unscheduled and unapproved — see [BACKLOG.md](BACKLOG.md#sprint-fe-01--frontend-reconstruction-feasibility-and-architecture-planning--done-2026-12-08).

**Status:** FE-0.1 complete. No code written, no `apps/web` created, nothing committed.

## Sprint 0.2E/0.2F reactivated; FE-0.2+ on hold (2026-12-08)

The project owner decided to resume and complete Sprint 0.2E (and a newly named "Sprint 0.2F," scope not yet defined) **before** any frontend implementation proceeds. FE-0.2+ is on hold accordingly; FE-0.1's architecture documentation is retained unchanged — see the on-hold note added to [BACKLOG.md](BACKLOG.md#sprint-fe-01--frontend-reconstruction-feasibility-and-architecture-planning--done-2026-12-08).

Per instruction, the completed Sprint 0.2E.1 investigation was **not repeated** — only reviewed (working tree, findings, test coverage). Baseline regression re-verified: `npm run test:security -w @testron/api` run twice, **64/64 passing both times**, isolated test database (`vitest.security.config.ts`'s own `DATABASE_URL`), no application source changed, no new dependency, no Git remote activity.

A Sprint 0.2E.2 implementation brief (entity-selection consistency — reject explicitly on a revoked-grant fallback instead of the current silent substitution) was prepared from the existing findings, **not implemented** — see [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md#sprint-02e2-implementation-brief-prepared-2026-12-08-not-implemented).

**Recommended Git checkpoints (not yet made — awaiting approval):**
1. `Sprint 0.2E.1: Document entity-context investigation findings and add isolated regression tests` — the uncommitted `entityIsolation.test.ts` changes plus the Sprint 0.2E.1-specific doc updates (`ENTITY_SECURITY_MODEL.md`'s G-07, `ENTITY_ISOLATION_TEST_MATRIX.md` rows 25b–25e, `P0_RISK_REGISTER.md`'s 0.2E.1 section, `TECHNICAL_DEBT.md`'s 0.2E.1 bullets).
2. `Authentication requirements: finalize email-and-password-only, supersede prior 2FA proposals` — `REQUIREMENTS_REGISTER.md`, `ARCHITECTURE.md`'s auth bullet, `ENTITY_SECURITY_MODEL.md`'s auth-standard section.
3. `Sprint FE-0.1: Frontend reconstruction architecture plan and future-module documentation` — the three new files (`FRONTEND_ARCHITECTURE_PLAN.md`, `FRONTEND_PARALLEL_DEV.md`, `FUTURE_MODULES.md`), the `FRONTEND_RECOVERY.md` correction, and the FE-0.1-specific parts of `BACKLOG.md`/`SESSION_HANDOVER.md`/`DECISION_LOG.md`.

These three checkpoints overlap in `BACKLOG.md`, `SESSION_HANDOVER.md`, and `DECISION_LOG.md` (each file accumulated edits from more than one of the above), so a clean per-topic split of those three files is not possible without hand-splitting hunks — recommend committing each of those three files whole in checkpoint 3 (the last and most inclusive), and committing `entityIsolation.test.ts` and the other topic-specific files in checkpoints 1–2 as listed. **Not committed — awaiting project-owner approval of this grouping.**

**Update (2026-12-08):** the three checkpoints above were approved and committed as `bda7987`, `38d3491`, `69d7078`. Sprint 0.2E.2 (revoked-grant rejection) and Sprint 0.2E.2A (entity-display consistency) were then implemented, verified (69/69 regression, twice; TypeScript clean), and committed as `4ef7dd8`. The recovered frontend's entity-switcher gap (hides itself when no entity is selected) is recorded as a known compatibility issue with a working logout/login interim path, and closed into a mandatory FE-0.3A acceptance criterion for future frontend reconstruction — see [BACKLOG.md](BACKLOG.md#known-compatibility-issue--recovered-frontends-entity-selector-closed-into-fe-03a-2026-12-08).

**Sprint 0.2E.3 — Simultaneous Operation Consistency (planned 2026-12-08, then implemented 2026-12-08, not committed):** re-validates the acting user's own authorization inside the same write transaction, immediately before the write, for the four prioritized sensitive mutations — user administration (`PATCH /api/users/:id/active` and `/:id`), entity administration (`PATCH /api/entities/:id`), lead reassignment (`PATCH /api/leads/:id`), and quotation submission (`finalizeSubmitRelease`) — via a new shared helper, `assertActorStillAuthorized` (`apps/api/src/lib/staleActorAuthorization.ts`), reusing the Sprint 0.2C.1 transaction-integrity standard rather than inventing a new pattern. 76/76 regression tests passing (twice; 69 prior + 7 new), TypeScript clean. Full detail, including the one reported limitation (a narrow un-transacted gap remaining in `PATCH /api/users/:id`'s later steps) and the explicit sequential-vs-concurrent testing distinction: [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md#sprint-02e3--implemented-2026-12-08-not-committed). **Sprint 0.2E.3 closure review and Sprint 0.2E.3A (2026-12-08):** the closure review found and fixed a confirmed, pre-existing partial-update defect in `PATCH /api/users/:id` (role/tier change) — `applyAdminTierChange` and `reassignOpenLeads` ran un-transacted, mirroring a gap Sprint 0.2C.1 had already fixed in `/:id/active`. The Final Scope Confirmation review then found this first fix under-scoped the originally approved requirement ("all related user administration database updates within a single transaction"): module-permission sync, entity-access sync, and the profile update still committed outside the transaction. Corrected: `grantModules`, `grantAllEntityAccess`, `syncModuleGrantsForRole` (`userPermissions.ts`) each gained an optional transaction-client parameter (default `prisma`, every other call site unaffected); `PATCH /:id` now runs the actor re-check, the role/active update, the conditional reassignment, both grant syncs, and the profile update all inside one `prisma.$transaction`, with session invalidation remaining the sole post-commit step. Full transaction boundary table: [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md#sprint-02e3a-final-scope-correction-2026-12-08--originally-approved-scope-now-fully-satisfied). 82/82 regression tests passing (twice; 77 prior + 5 new), TypeScript clean. **Not committed — awaiting project-owner review.** Combined Sprint 0.2E.3/0.2E.3A closure readiness: the originally approved scope for `PATCH /api/users/:id` is now fully satisfied. Sprint 0.2E.4 and Sprint 0.2F remain not started, per instruction.

**Sprint 0.2E.4 — Cross-module integration verification (2026-12-08, verification only, no commit):** verified the combined behaviour of 0.2E.2/0.2E.2A/0.2E.3/0.2E.3A across every module in the stated scope (login, entity switching, user/entity administration, leads, quotations, products, dashboard/reports, reminders, documents), reusing existing coverage throughout. Added 4 focused tests closing the only real gaps found — lead creation, products, and reminders had zero prior coverage. 86/86 regression tests passing (twice; 82 prior + 4 new), TypeScript clean, SQLite `PRAGMA integrity_check`/`foreign_key_check` both clean on the isolated test database, `dev.local.sqlite` re-confirmed unchanged (1 user, 2 active entities, 2 grants). No confirmed defects found. Full detail: [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md#sprint-02e4--cross-module-integration-verification-2026-12-08). Git working tree: one file changed (test additions only), not committed. Sprint 0.2F remains not started.

**Sprint 0.2F — automated verification (2026-12-08, not committed):** full regression suite 87/87 passing twice (86 prior + 1 new), backend/shared TypeScript builds clean, SQLite integrity/foreign-key checks clean on both databases, `dev.local.sqlite` re-confirmed unchanged. Original recovered test inventory reviewed: 72 original backend/frontend test files listed in `SOURCE_INVENTORY.md` were never copied into this workspace and remain unexecuted here — pre-existing, not introduced this sprint. The quotation-revision test-coverage gap was closed with a synthetic-fixture-state test (no application code changed). A manual browser acceptance checklist was prepared ([MANUAL_BROWSER_ACCEPTANCE_CHECKLIST.md](MANUAL_BROWSER_ACCEPTANCE_CHECKLIST.md)) but not performed — that step belongs to the project owner. No confirmed defects. Full detail: [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md#sprint-02f--complete-foundation-regression-and-application-acceptance-testing-automated-portion-2026-12-08). Git working tree: one test file changed, not committed.

**Documentation correction (2026-12-08):** the prior Sprint 0.2F report's outstanding-technical-debt list incorrectly re-listed the revoked-grant fallback's silent entity substitution as unresolved. Corrected status, reconciled against commit `4ef7dd8`: silent entity substitution — **resolved** (Sprint 0.2E.2); incorrect session entity display — **resolved** (Sprint 0.2E.2A); recovered frontend entity-selector visibility — **outstanding**, mandatory FE-0.3A requirement; shared entity selection across browser tabs (P0-R01) — **outstanding**; original 72 recovered test files — **not executed**; administrative audit-trail coverage — **outstanding**; genuine simultaneous-request testing — **not verified**. See [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md#resolved-not-outstanding-correcting-this-documents-own-prior-phrasing) and [BACKLOG.md](BACKLOG.md#sprint-0.2e-entity-context-and-authorization-consistency--reactivated-2026-12-08) for the corrected detail. No application source changed.

## Sprint 0.2F — Final Closure (2026-12-10)

**Manual acceptance:** project owner completed manual browser acceptance testing — 139
checks passed across 11 of 12 modules; Module 9 (Reports and analytics) deferred until
P0-0.10 reporting restructuring. Document Management passed (13/13), not deferred. Full
detail: [MANUAL_BROWSER_ACCEPTANCE_CHECKLIST.md](MANUAL_BROWSER_ACCEPTANCE_CHECKLIST.md).

**Database path reconciliation:** the runtime database is `apps/api/prisma/dev.local.sqlite`
(resolved from `apps/api/.env`'s `DATABASE_URL="file:./dev.local.sqlite"`, relative to
`prisma/schema.prisma`'s directory) — the bare `apps/api/dev.local.sqlite` path appearing in
earlier reports/documentation was imprecise shorthand, not a second database. The isolated
security-test database is independently confirmed at
`apps/api/prisma/security.test.sqlite` (resolved via `vitest.security.config.ts`). Both
re-verified read-only this sprint: `PRAGMA integrity_check` = `ok` and
`PRAGMA foreign_key_check` = no violations on both; expected tables present on both.

**User inventory reconciliation:** `dev.local.sqlite` currently holds exactly **2 users**,
both `role: super_admin`, both `active: true` (`admin@local.test`, `thejas@thejas.com`), each
holding `UserEntityAccess` grants for both `uae` and `india`. **No dedicated "Sales" role
user exists in this database.** This is a discrepancy against this sprint's brief, which
referred to "the Sales user used during manual acceptance" — no evidence of such an account
was found, and `seed-dummy-leads.ts`'s own comments confirm only two super_admin accounts are
present. Recorded here rather than assumed; no account was created, modified, or deleted to
reconcile this. Synthetic business data confirmed intact: 16 leads, 16 products, 4 quotations,
2 quotation revision snapshots, 2 lead documents.

**Development utilities reviewed (not executed):** `scripts/seed-dummy-leads.ts` and
`scripts/verify-db-integrity.cjs` both have fail-closed path guards (compare the live
`PRAGMA database_list`/resolved absolute path against the expected local file, not
`NODE_ENV`), synthetic-data markers (`manual-acceptance-dummy-data` reference, "Safe to
delete" notes), and duplicate-prevention checks before writing. No credentials embedded.
**Limitation:** the revised `seed-dummy-leads.ts` safeguards were typechecked (passes this
sprint's `tsc` build) but not runtime-tested after being added — not executed this sprint,
per restriction. `seed-dummy-products.ts`/`update-dummy-products.ts` were not reviewed in
depth this round.

**Final automated regression (2026-12-10):** `npm run test:security -w @testron/api` run
twice: **87/87 passing both runs**, matching the expected baseline exactly. Backend
(`tsc -p tsconfig.json`) and shared package builds both clean, no errors (no separate
`typecheck` script exists in either package — the build itself is the typecheck). The
isolated test-database guard (`assertSecurityTestDatabase()`) remains intact — both runs
executed against `security.test.sqlite` only; `dev.local.sqlite`'s business-record counts
(above) were unchanged before and after.

**Git-exclusion correction made this sprint:** `apps/api/uploads-local/` (containing 2
synthetic lead-document PDFs from manual acceptance testing) was **not** covered by
`.gitignore` — only `uploads/` was listed, not `uploads-local/`. Added `uploads-local/` to
`.gitignore` before staging anything, so these generated upload files are excluded as
intended. No other gitignore gap found; `*.sqlite`/`*.sqlite-*`, `backups/`, and `logs/` were
already correctly excluded.

**Status:** Sprint 0.2F foundation verification and closure is complete. No application
source was modified. No database schema change. No new dependency. No seed script executed.
No account modified. Next approved activity per the project owner: FE-0.1 final architecture
review — FE-0.2+ implementation remains on hold pending that review.

## FE-0.1 approval checkpoint and FE-0.2 — Editable Frontend Foundation (2026-12-10)

**FE-0.1 approval committed** as `ea5b1a8` ("FE-0.1: Approve frontend architecture and
reconstruction plan") — the three uncommitted FE-0.1 planning-doc updates
(`FRONTEND_ARCHITECTURE_PLAN.md`, `FRONTEND_PARALLEL_DEV.md`, `BACKLOG.md`), committed as their
own checkpoint before any FE-0.2 implementation, per instruction.

**FE-0.2 implemented, not yet committed** — `apps/web` (package `@testron/web`) created: Vite 7
+ React 19 + TypeScript 5.9 (resolved by the existing `^5.8.2`/`^5.9` ranges already used by
`apps/api`/`packages/shared` — monorepo-wide dedup confirmed via `npm ls typescript --all`) +
Tailwind CSS 4, with React Router 7, TanStack Query 5, React Hook Form 7, TanStack Table 8,
Zod 3.x (matching `apps/api`'s `^3.24.2`, not Zod 4), Vitest 4 + React Testing Library 16
(matching `apps/api`'s existing majors). Exact resolved versions (from `npm ls --depth=0` in
`apps/web`): react/react-dom 19.2.8, vite 7.3.8, tailwindcss 4.3.5, react-router 7.18.7,
@tanstack/react-query 5.108.7, @tanstack/react-table 8.21.3, react-hook-form 7.93.0, zod
3.25.76, vitest 4.1.11, @testing-library/react 16.3.3. Deferred per instruction, not installed:
Recharts, dnd-kit, ExcelJS, Framer Motion.

**Install method:** plain `npm install` at the workspace root — no `--force`, no
`--legacy-peer-deps`. Completed without any peer-dependency conflict. `apps/api/package.json`
and `packages/shared/package.json` are byte-for-byte unchanged (confirmed via `git diff
--stat`); only the root `package.json` gained two new scripts (`dev:web`, `test:web`) and
`package-lock.json` gained the new workspace's dependency tree. `@testing-library/react`
(already an unusual `apps/api` devDependency, `^16.3.3`) deduplicated cleanly to the same
`16.3.3` for both packages — no version drift introduced.

**Directory structure built** (`apps/web/src/`): `app/` (query client, error boundary, router),
`pages/` (one foundation-verification placeholder page only — no business pages), `components/
ui/` (Button, StatusBadge, EmptyState/LoadingState — shadcn-style primitives, source-copied
pattern, not an installed component-library dependency), `api/` (shared `apiRequest` helper +
one thin client module per concern: `auth.ts`, `health.ts`), `context/` (`session-context.tsx`
combining auth+entity state, sourced from `GET /api/auth/me` — matches the architecture plan's
"single app-level context" recommendation — plus `use-permissions.ts`), `lib/` (`cn.ts`),
`styles/` (`index.css` — Tailwind 4 `@theme` tokens: Testron blue brand scale sampled from
`apps/api/assets/images/testron-logo.svg`, neutral/status color scales, light+dark via a
`.dark` class, visible focus-ring token), `test/` (Vitest+RTL setup). No `features/` or
`hooks/` directory created yet — nothing needs them before a real feature module exists
(matches the "avoid speculative abstractions" restriction).

**API client foundation:** single `apiRequest()` helper (`src/api/http.ts`) — relative URLs,
`credentials: "include"`, reads the existing non-httpOnly `testron.csrf` cookie and sends it as
`X-CSRF-Token` on every non-safe method (confirmed against `apps/api/src/middleware/csrf.ts`
directly, not assumed), supports a `FormData` body for multipart uploads (no `Content-Type` set
by hand in that case), parses the backend's actual `{ error, field? }` error shape into a typed
`ApiError` with `isAuthRequired`/`isPermissionDenied`/`isNotFound` helpers, and accepts an
`AbortSignal` for request cancellation. TanStack Query is configured to never retry a 401/403/
404 and mutations never auto-retry at all (restriction: "Avoid automatic retries of business
mutations") — set explicitly per-mutation in `session-context.tsx`, not left to a shared
default that could silently change later. On a successful entity switch, every non-session
cached query is cleared (`queryClient.removeQueries`) so no previously-fetched entity-scoped
data can be shown under the newly active entity — there are no real entity-scoped queries to
test this against yet (no business pages this sprint), so this is a foundation guarantee, not
yet exercised end-to-end. No password or session token is ever written to `localStorage`/
`sessionStorage`; the session lives only in the existing httpOnly cookie, read indirectly via
`GET /api/auth/me`. `switchEntity`/`login` reject (throw `ApiError`) on a backend denial and do
not retry or silently fall back to a different entity — matches the restriction directly.

**Parallel dev verified working** (commands and results, see
[LOCAL_SETUP.md](../05-operations/LOCAL_SETUP.md#fe-02--editable-frontend-foundation-2026-12-10)
for the full list): `apps/web` dev server bound to `127.0.0.1:5174` only, `strictPort`;
`/api/health` proxied correctly to the backend; backend (3001) and recovered frontend (5173)
both re-confirmed unaffected while 5174 ran and after it was stopped; clean shutdown via
`taskkill` with the port immediately unreachable afterward. **Session-cookie sharing across
5173/5174 confirmed by source review** (no `domain`/`path` on the session cookie) — documented
as an existing, expected behavior (same mechanism as P0-R01), not a defect; separate browser
profiles are the correct way to test both frontends independently.

**Validation results:** `npm run typecheck` (shared+api+web) — clean. `npm run build -w
@testron/web` — clean (`tsc --noEmit` + `vite build`). `npm run test -w @testron/web` —
**15/15 passing** (API client/CSRF/error-handling behavior, session-context auth states,
reusable-component behavior, one App-level smoke render). `npm run test:security -w
@testron/api` — **87/87 passing, twice**, unchanged baseline. `npm run build -w @testron/shared`
and `-w @testron/api` — both clean. `dev.local.sqlite` business-record counts and
`PRAGMA integrity_check` re-confirmed unchanged before and after.

**Known limitation, carried forward (not addressed this sprint):** no synthetic Sales-role user
exists in `dev.local.sqlite` (recorded in Sprint 0.2F). Per this sprint's explicit instruction,
**not created during FE-0.2** — scheduled before FE-0.3C's role-specific acceptance testing,
tracked in [BACKLOG.md](BACKLOG.md).

**Status:** FE-0.2 implementation complete and verified. **Not committed** — awaiting project
owner review of the completion report, per explicit instruction. No backend source, schema, or
recovered-frontend file was modified; no seed script was executed; no dependency outside the
approved frontend stack changed.

## FE-0.2 closure and FE-0.3A — Application Shell, Authentication, Dashboard (2026-12-10)

**FE-0.2 closure:** dependency re-review confirmed TypeScript 5.9.3 (not the originally
targeted 5.8.x) is compatible — `npm ls typescript --all` showed a single deduplicated
`5.9.3` resolution across the whole monorepo (backend, shared, frontend, dev tooling), no
UNMET peer dependency, only expected platform-specific optional-dependency gaps (other-OS
esbuild binaries, `canvas`, `bufferutil`). Retained 5.9.3 rather than downgrading — no
functional reason found to pin back. `lucide-react@0.545.0` confirmed installed and in use.
Reusable shadcn-style primitives at FE-0.2 closure: Button, StatusBadge, EmptyState/
LoadingState. `apps/api/package.json` and `packages/shared/package.json` confirmed
byte-for-byte unchanged (`git diff` — zero lines). Foundation re-verified: 5173/5174/3001 all
responding simultaneously and independently stoppable; `/api/health` proxied correctly;
`npm run typecheck`, `npm run build -w @testron/web`, `npm run test -w @testron/web`
(15/15 at that point), `npm run test:security -w @testron/api` (87/87, twice) all clean;
`dev.local.sqlite` business records unchanged. **Committed as `b511df7`** ("FE-0.2: Establish
editable frontend foundation") — working tree clean afterward, only the authorized frontend/
docs/lockfile scope included.

**FE-0.3A implemented, not committed.** New dependency: `@hookform/resolvers@^5.2.2` (bridges
React Hook Form to the existing Zod schemas — needed for client-side validation, not present
at FE-0.2). No other new dependency; Recharts/dnd-kit/ExcelJS/Framer Motion still not
installed, per instruction (the dashboard uses plain HTML lists/tiles, no charting library
needed for FE-0.3A's scope).

**Pages/components added:** `LoginPage`, `ForgotPasswordPage`, `ChangePasswordPage` (forced
password change, `PATCH /api/auth/profile`), `DashboardPage`, `ComingSoonPage` (placeholder
for every not-yet-implemented module route); `Shell` (collapsible sidebar, header,
breadcrumb, user menu, logout confirmation dialog, light/dark theme toggle), `EntitySelector`,
`ProtectedRoute`; new UI primitives Input, Label, Card, Skeleton, PageHeading, Breadcrumb,
Dialog (built on the native `<dialog>` element, no new dependency), DropdownMenu (hand-rolled,
no `@radix-ui` dependency — restriction: avoid unnecessary component libraries).

**Authentication:** email/password only, unchanged — existing `POST /api/auth/login`,
`/logout`, `GET /me`, `PATCH /profile`, `POST /forgot-password` reused exactly, no new
endpoint invented. Session restored on refresh via `GET /me`; `ProtectedRoute` redirects to
`/login` (no session) or `/change-password` (`mustChangePassword`); CSRF cookie
(`testron.csrf` → `X-CSRF-Token`) confirmed working against the real backend via browser
network-request inspection (see below). No credential or session token is written to
`localStorage`/`sessionStorage` — only a theme preference ("light"/"dark") is, which is not
a credential.

**Entity selector:** always rendered, including with zero entities, one entity (no
interactive dropdown), multiple entities, and after a rejected switch — confirmed by test and
by the dedicated states (`EntitySelector`'s own logic): a failed `PATCH /api/auth/entity`
shows an inline error and leaves the prior selection displayed, never substitutes another
entity. On a successful switch, every non-session cached query is cleared (existing FE-0.2
mechanism, now exercised by the dashboard's entity-tagged query key) — confirmed by a
dedicated session-context test that a stale cache entry for the previous entity is gone
immediately after a successful switch.

**Dashboard:** reconstructed against the actual `GET /api/dashboard` contract
(`apps/api/src/lib/dashboardStats.ts`, read directly) — open-leads count, overdue/due-today
follow-up counts, win-rate, leads-by-status, pipeline value/weighted forecast, due follow-ups,
recent activity. No fabricated metric or hardcoded sample value: every number comes from the
live API response; an empty/loading/permission-denied/error state is rendered instead of a
guess whenever data isn't available. **Pipeline-value figures are shown without a currency
symbol** — the backend does not tie a single currency to an entity or to this aggregate (each
quotation carries its own `currency` field), so inventing a currency label here would be an
unverified assumption; recorded as a known limitation, not fixed (no approved conversion/
single-currency policy exists to act on).

**Browser verification performed** (not just automated tests): opened `http://127.0.0.1:5174`
in the built-in browser pane — confirmed unauthenticated visitors are redirected to `/login`;
confirmed show/hide password toggles the field type; submitted a deliberately wrong password
against the real backend and confirmed, via `read_network_requests`, that `POST
/api/auth/login` reached `127.0.0.1:3001` through the proxy and returned `401`, with the
backend's exact generic message ("Invalid email or password") rendered in the UI; confirmed
`/forgot-password` renders correctly. **A real successful login was not demonstrated in the
browser** — the synthetic administrator's current password was intentionally changed by the
project owner and is not recorded anywhere in this repository (per the Sprint 0.1A note this
document already carries), so this session has no way to complete that specific step; the
success path is covered instead by the automated test suite (mocked API responses), and by
the manual acceptance checklist prepared for the project owner, who does hold the password.

**Validation results:** `npm run typecheck` (shared+api+web) — clean. `npm run build -w
@testron/web` — clean. `npm run test -w @testron/web` — **37/37 passing** (10 test files:
login validation/toggle/error/redirect, entity-selector all five states, protected-route
all three states, shell permission-filtered nav + disabled pending items + logout flow,
dashboard loading/empty/error/permission-denied/real-data rendering, session-context restore/
logout-cache-clear/switch-cache-clear, plus the prior FE-0.2 API-client/component tests).
`npm run test:security -w @testron/api` — **87/87 passing**, unchanged baseline.
`dev.local.sqlite` business-record counts and `PRAGMA integrity_check` re-confirmed unchanged.

**Status:** FE-0.3A implementation complete and verified. **Not committed** — awaiting
project-owner manual acceptance (checklist:
[FE_0_3A_MANUAL_ACCEPTANCE_CHECKLIST.md](FE_0_3A_MANUAL_ACCEPTANCE_CHECKLIST.md)) and
approval. No backend source, schema, or recovered-frontend file was modified; no account was
created; no seed script was executed; the still-missing synthetic Sales user remains
scheduled for FE-0.3C, not created here.

**Correction 03 (2026-12-10):** further logo-size reduction — expanded sidebar logo ~190px →
~142.5px (25% reduction), auth-page logo 64px → 48px; collapsed sidebar icon size and all
existing responsive CSS left unchanged. Detailed tablet/mobile responsive testing for the
shell is **deferred to FE-0.4**; desktop/laptop acceptance requirements remain in force for
FE-0.3A. 53/53 frontend tests still passing, backend regression unchanged at 87/87. Not
committed — awaiting owner retest.

**Correction 04 (2026-12-10):** logo increased again — expanded sidebar logo ~142.5px → 171px
(20% increase), auth-page logo 48px → ~58px. Root cause of the "locked navigation" finding:
`shell.tsx` rendered every `implemented: false` NAV_ITEMS entry as a non-navigable disabled
`<span>` regardless of the signed-in user's module grants, conflating "not yet built" with
"not authorized" — the route itself (`ComingSoonPage`) already existed and worked. Fixed: the
sidebar now renders every item the user's modules grant (`visibleNav`, already permission-
filtered) as a real link; unimplemented ones carry a "Soon" badge and route to
`ComingSoonPage`, which now also shows the module's planned sprint
(`NAV_ITEMS[].plannedPhase`, sourced from `FRONTEND_ARCHITECTURE_PLAN.md`'s sprint table). A
module the user is **not** granted was already hidden from the sidebar, but had no guard
against direct URL navigation — added `ModuleRoute` (`router.tsx`) to redirect that case to
`/`, closing the gap, without touching any backend or database authorization check. 57/57
frontend tests passing (4 new), typecheck/build clean, backend regression unchanged at 87/87.
Not committed — awaiting owner retest.

**Correction 05 (2026-12-10):** fixed collapsed sidebar re-expanding on page refresh. Root
cause: `shell.tsx`'s `collapsed` was plain `useState(false)`, held only in memory, so every
remount (a page refresh included) lost it. Fixed: persisted to `localStorage` under
`testron-one:sidebar-collapsed` (same UI-preference-only pattern as `theme-context.tsx`'s
`testron.theme` key, distinct key so neither collides), read synchronously via the `useState`
initializer (no post-mount flicker), wrapped in try/catch so missing/unavailable storage or an
invalid stored value both degrade to the documented default (expanded) rather than erroring.
`Shell` is the layout route for every authenticated page (`Outlet`-based), so the preference
already survives navigation, entity switches, and theme toggles without extra wiring — it is
simply never torn down between those. No separate mobile-drawer state exists yet to keep
apart from this. 63/63 frontend tests passing (6 new), typecheck/build clean, backend
regression unchanged at 87/87. Not committed — awaiting owner retest.

**Correction 06 (2026-12-10):** fixed the logout confirmation dialog appearing top-left instead
of centred, the profile dropdown staying open behind it, and an overly grey dark-mode overlay.
Root causes, all in shared components (so every reusable dialog benefits): (1) Tailwind's
Preflight resets every element's `margin` to `0`, which breaks the browser's native
`dialog:modal` centering (`position:fixed; inset:0; margin:auto`) — restored explicitly in
`components/ui/dialog.tsx`'s own classes, independent of the sidebar/header since it's
viewport-relative; (2) the backdrop used `backdrop:bg-neutral-950/40`, and `neutral-950` is one
of this app's theme-invertible tokens (flips to near-white under `.dark`, per
`styles/index.css`) — switched to a literal `backdrop:bg-black/50` that stays dark in both
themes; (3) `DropdownMenuItem` only ever called its own `onSelect`, never closing the menu —
added a close-on-select via a small internal context in `components/ui/dropdown-menu.tsx`, and
exposed the trigger button via an optional `triggerRef` so `shell.tsx` can restore keyboard
focus to it when the logout dialog is cancelled. Also added a background-scroll lock in
`Dialog` while any instance is open. Verified visually in-browser (not just by unit test) in
both light and dark mode, using a standalone probe element carrying the component's exact
classes, since reaching the real authenticated logout dialog needs the admin password this
session doesn't hold. 67/67 frontend tests passing (4 new), typecheck/build clean, backend
regression unchanged at 87/87. Not committed — awaiting owner retest.

## FE-0.3A closure (2026-12-10)

**Status: accepted for continued local development, not production deployment readiness.**
All 8 manual acceptance sections passed (179/179, owner-reported) and all 6 corrections
accepted — see `FE_0_3A_MANUAL_ACCEPTANCE_CHECKLIST.md`'s "Final owner acceptance" section for
the authoritative breakdown. Final automated regression (this session, reproducible — the
backend security suite was run twice): frontend 67/67, backend security suite 87/87 (both
runs), frontend/backend/shared typecheck and build clean, `npm ls` shows one deduplicated
`react`/`typescript` resolution workspace-wide, no UNMET/invalid peer dependencies. Both the
recovered frontend (5173) and editable frontend (5174, proxying `/api` to the backend on 3001)
responded during verification. Database integrity verified read-only on both
`dev.local.sqlite` and `security.test.sqlite` (`scripts/verify-db-integrity.cjs`):
`integrity_check: ok`, no foreign-key violations, correctly separate files; business record
counts unchanged (`User`:2, `Lead`:16, `Product`:16, `Quotation`:4,
`QuotationRevisionSnapshot`:2, `LeadDocument`:2, `Entity`:2, `UserEntityAccess`:4). Checkpoint
commit created on top of `b511df7` — see this file's own git-log for the hash, or the FE-0.3A
closure completion report delivered with this update.

## FE-DS.1 — shadcn/ui design-system research (2026-12-10, research only)

Owner selected official shadcn/ui, with the Dashboard 01 block
(https://ui.shadcn.com/blocks/dashboard) as the primary visual reference, as the
application-wide design system. Sequence revised: **FE-DS.1–FE-DS.4 now precede FE-0.3B.**
No code was written this phase — audit, web research, and documentation only. Full write-up:
`FRONTEND_ARCHITECTURE_PLAN.md`'s "FE-DS.1 Design System Architecture Proposal" section.

Key verified findings: no `components.json` exists yet (shadcn CLI never run); current stack
(React 19.2, Vite 7.1, Tailwind 4.1 CSS-first, TypeScript 5.8/5.9) is compatible; the `@/*`
alias already matches shadcn's convention; "Inter" is declared in `styles/index.css` but no
font file is actually loaded in either frontend (both fall back to system fonts); the recovered
frontend's visual edge comes from Recharts + Framer Motion + hand-written CSS keyframes
(confirmed from its bundle manifest), not a UI-kit; every dashboard metric the owner listed is
already in the backend's `DashboardStats` and already rendered by `dashboard-page.tsx` — it is
a presentation gap, not an API gap; recommend Radix UI (not shadcn's new Base UI default) and a
self-hosted Inter Variable font, both pending owner approval; Sonner's React 19 support needs
re-verification against its own release notes before install.

**Stopped for owner approval.** No dependency installed or upgraded, no application source
changed, no FE-DS.2 started, no commit made this phase.

## FE-DS.2A — shadcn/ui Foundation Implementation (2026-12-10, implemented, not committed)

Owner approved Radix UI, self-hosted Inter Variable, and split FE-DS.2 into **FE-DS.2A**
(this sprint), **FE-DS.2B** (component migration), **FE-DS.2C** (shell/auth/profile
presentation). Implemented: `apps/web/components.json` (style `new-york`, reuses existing
`cn()` at `aliases.utils`); installed `tw-animate-css@1.4.0`,
`@fontsource-variable/inter@5.3.1`, `sonner@2.0.8` (all verified React-19-compatible against
live registry metadata before install; no Radix package installed — deferred to FE-DS.2B as
actual component migration, not foundation work); self-hosted Inter Variable via a hand-written
`styles/fonts.css` (latin + latin-ext subsets only); full shadcn semantic token set added to
`styles/index.css` as a second layer aliasing the existing `neutral-*`/`testron-blue-*`/
`status-*` tokens (zero change to already-accepted components, which still use the original
tokens); motion tokens + a global `prefers-reduced-motion` reset; a dev-only component demo at
`/dev/design-system` (DEV-only route, dynamically imported, excluded from the production
bundle). Full detail:
[FRONTEND_ARCHITECTURE_PLAN.md](../02-architecture/FRONTEND_ARCHITECTURE_PLAN.md#fe-ds2a--shadcnui-foundation-implementation-2026-12-10).

Verification: frontend 67/67 (unchanged), backend 87/87 (unchanged), both SQLite databases
`integrity_check: ok`, `npm ls` clean. Bundle: 151.81 KB gzip main JS (target ≤200 KB), 27.30 KB
CSS (target ≤45 KB), 48.26 KB font for this app's all-ASCII content (target ≤100 KB) — all
targets met. `components.json` has no literal field to pin Radix over Base UI; recorded as a
documented project convention in `DECISION_LOG.md`, not a config-enforced guarantee — flagged
as a known limitation.

**Stopped for owner review and visual acceptance**, per this sprint's own closing instruction.
No Git commit made; FE-DS.1's documentation changes remain uncommitted and untouched except
where this sprint's own section 11 called for additions to them.

## FE-DS.2A Supplemental — Manrope typography and motion enhancement (2026-12-10, implemented, not committed)

Owner's final typography decision: **Manrope Variable** (OFL-1.1, `@fontsource-variable/
manrope@5.3.2`) replaces Inter Variable; Inter's dependency and font CSS fully removed (no
remaining consumer). A named typography-token scale (page/section/KPI/card/nav/body/table/
label/supporting/button, each a real `text-*`/`font-weight-*` Tailwind utility), macOS-HIG-
inspired surface/elevation tokens (`shadow-subtle/elevated/floating`), and a renamed,
interaction-named motion-token set (press/hover/dropdown/navigation/dialog/sidebar/drawer/
entrance/kpi/chart durations, plus a new spring easing curve) were added. Motion for React was
re-evaluated per the owner's request and **still not installed** — CSS tokens cover every
current need at zero bundle cost; recommended revisiting only for a future drag-and-drop
(`LeadBoard`) or shared-layout-transition need. Full detail:
[FRONTEND_ARCHITECTURE_PLAN.md](../02-architecture/FRONTEND_ARCHITECTURE_PLAN.md#fe-ds2a-supplemental--manrope-typography-and-motion-enhancement-2026-12-10).

Verified in-browser (not just by build output): `getComputedStyle` confirms Manrope Variable is
the resolved font; screenshots of `/dev/design-system` in light and dark, and of the login page,
confirm correct glyph rendering (₹, ±, °, Ø, µ, ³, m³, 0/O/1/I/l/5/S/8/B) and no regression from
the font swap. Regression: frontend 67/67, backend 87/87 (unchanged), both DBs
`integrity_check: ok`, business-record counts unchanged. Bundle: main JS unchanged at 151.81 KB
gzip; CSS 35.12 KB (up from 27.30 KB with the new tokens, still under 45 KB); font payload now
24.53 KB (down from Inter's 48.26 KB) — all targets still met.

**Stopped for owner visual acceptance.** No Git commit made.

## FE-DS.2A Independent Audit Corrections and Design Vision Validation (2026-12-10, implemented, not committed)

Second independent-review pass. Corrected: dark-mode contrast failures (new theme-aware
success/warning/danger/info/neutral/link tokens, ≥4.5:1 verified live in-browser both themes —
`docs/06-planning/DECISION_LOG.md`); motion terminology (`--motion-ease-spring` renamed to
`--motion-ease-decelerate`, a genuine `--motion-ease-overshoot` added and used sparingly);
production preview build isolation (re-verified after adding a second dev page and four
prototypes — zero dev-page references in shipped output); typography/glyph claims empirically
verified in-browser (tabular-nums digit widths, μ/µ framing corrected per the reviewer's
instruction — do not substitute Greek μ in stored data); accessibility checked within this
session's tooling limits (heading structure, accessible names, live contrast, reduced-motion CSS
rule, tooling gaps stated honestly). Added a second dev-only route, `/dev/design-vision`, with
four working prototypes (premium dashboard, premium login, enterprise data workspace, refined
interaction system) built from the owner-supplied reference SVGs' visual direction, synthetic
data only. Refined the `extruder`/`gearbox` engineering illustrations to be distinctive rather
than generic-icon-like. Built a dashboard field-by-field parity table against the real
`dashboard-page.tsx`/shared contract (Leads list genuinely not implemented, `wonThisMonth`/
`lostThisMonth` backend-available but not displayed, `openLeads` list not shown as a table).
Frontend regression 67/67, typecheck clean, bundle JS unchanged (151.23KB gzip), CSS 48.11KB raw
(slightly over the 45KB target — see audit package `KNOWN_LIMITATIONS.md`). Full evidence in
`Testron-ONE-Design-Vision-Validation.zip` (delivered to the owner, not in this repo). **No Git
commit made; stopped for reviewer approval.**

## Next session - resume here

**FE-DS.2A owner visual acceptance** (open `/dev/design-system` and `/dev/design-vision` in a
local dev server to see the demos), then, on approval, **FE-DS.2B — shared component migration**
(including migrating `StatusBadge`/`EmptyState`/`LoadingState` to the corrected contrast tokens
and new illustrations) and
**FE-DS.2C — shell/auth/profile presentation**, then **FE-0.3B — Leads and Reminders** (per
`FRONTEND_ARCHITECTURE_PLAN.md`'s sprint table): `LeadListView`, `LeadBoard`, lead detail/
workspace (status, follow-up, activities, per-lead document upload/viewer), reminders screen.
Do not begin FE-DS.2B, FE-DS.2C or FE-0.3B without separate project-owner approval.

Still deferred / on hold (see "Outstanding risks" below for the full list):

- Role-specific manual authorization testing, single/no/revoked-entity acceptance, and the
  forced-password-change manual workflow with a dedicated synthetic user — all **FE-0.3C**.
- Mobile/tablet responsive acceptance and dedicated mobile navigation — **FE-0.4**.
- Company-centric CRM changes and quotation module enhancements — remain planned/on hold, not
  approved scope.
- GitHub/cloud development — remain deferred (no remote configured, nothing pushed).
- FE-DS.3's dashboard-discrepancy clarification task (recharts doughnut chart and the "View
  pipeline"/"View all leads"/"View reports" action links are a real, unimplemented gap, not
  just unstyled — see `FRONTEND_ARCHITECTURE_PLAN.md`'s FE-DS.2A section) — not started.

## Outstanding risks and deferred verification (FE-0.3A closure, 2026-12-10)

None of the following are marked passed or resolved by this closure — preserved unchanged:

- Shared session-level active entity across browser tabs (P0-R01); cross-tab entity-context
  and logout synchronization — not independently re-verified this closure.
- Mobile/tablet responsive acceptance and dedicated mobile navigation assessment — **FE-0.4**.
- Role-specific manual authorization testing; single-entity, no-entity and revoked-entity
  frontend acceptance; forced-password-change manual workflow with a dedicated synthetic
  user — all **FE-0.3C** (the synthetic Sales-role user still does not exist in
  `dev.local.sqlite`).
- Actual forgot-password email delivery and the complete reset workflow — not verified;
  outbound email remains disabled locally.
- Session expiry/invalidation acceptance; administrative audit and post-commit session
  invalidation risks — unresolved, as previously documented in `P0_RISK_REGISTER.md`.
- The original historical test inventory has not been executed against this frontend.
- Previously documented limitations on concurrent stale-actor testing remain.
- Revised synthetic seed safeguards, where still outstanding, have not been independently
  runtime-verified this closure.
- "Account status: Active" on the My Profile page is derived from the authenticated session
  (no `active` field on `SessionUser`/`PublicUser`), not fetched — documented limitation, see
  `profile-page.tsx`'s own code comment.
- The original editable frontend source remains missing (this is the reconstruction).
- Documents Management navigation/module coverage — see this file's FE-0.3A closure note and
  `BACKLOG.md`'s "Documents Management roadmap" entry; not a closure blocker.
- Multi-currency pipeline aggregation and an approved currency-conversion policy — still
  undecided; dashboard figures remain unlabeled by currency.
- Reports and dashboard business restructuring planned for P0-0.10 — unchanged, not started.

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
No dependency installation or upgrade without separate approval.
No database migrations, reseeding or resets.
No GitHub remote configuration or push.
Application source changes require an explicit, approved sprint/correction brief (the
restriction above predates FE-0.2+ and is superseded by that approval model for frontend work).

## FE-DS.2C (2026-12-11) — status at this checkpoint

Scope: premium authentication (2C.1), application shell/sidebar/header (2C.2), My Profile
redesign and typography adoption (2C.3), Coming Soon pages, route-level code splitting. Not
committed — the brief requires independent reviewer approval first; all of this remains in the
working tree on top of commit `54aab36` (FE-DS.2B).

**Done and verified this checkpoint:**
- FE-DS.2C.1: `AuthLayout` (new) wraps Login/Forgot Password/Change Password with the owner's
  approved split-screen composition — the real animated extruder SVG (byte-for-byte from the
  owner's asset package), the Testron logo (enlarged 2x on the login page specifically per a
  later correction, default size elsewhere), "Welcome" / "Engineering excellence. Connected
  operations.", no separate "ENGINEERING" wordmark or tagline (removed per owner correction), a
  Lucide play/pause control with an accessible label and Tooltip. No auth/form/API logic changed
  anywhere in this item.
- FE-DS.2C.2 (partial — see "Not done" below before treating this as the full sidebar redesign
  the brief asks for): sidebar/header migrated from hardcoded `neutral-*` classes to the shared
  semantic tokens and the `nav`/`label`/`supporting` typography tokens; a left accent-bar active-
  nav indicator; always-present `aria-label`s on nav links (previously absent when collapsed —
  a real, fixed accessibility gap) plus a Tooltip on collapsed icons; a `DropdownMenuSeparator`
  and a `destructive` `DropdownMenuItem` variant separating "Log out" from the account-management
  items in the user menu; token-based transition timing on the sidebar's collapse/expand.
- **Correction to a prior claim**: an earlier report in this session said the shell "never
  responded to dark mode." That was incorrect and is corrected here. The `--color-neutral-*`
  palette the shell used throughout is itself redefined under `.dark` (see `styles/index.css`),
  so `bg-neutral-50`/`border-neutral-200`/`text-neutral-800`/`text-neutral-600` already inverted
  correctly — dark mode for the shell's structure (backgrounds, borders, body text) was already
  functional and owner-accepted at FE-0.3A, not newly fixed here. The one actual, narrow defect
  found and fixed: the active-nav highlight used `testron-blue-50`/`testron-blue-700`, a **fixed**
  pair documented in `styles/index.css` as deliberately not theme-inverting — in dark mode this
  would have rendered as a near-white chip against the dark sidebar. Replacing it with the
  semantic `bg-accent`/`text-primary` tokens (which do invert under `.dark`) fixed that one
  element; nothing else in the shell was dark-mode-broken before this pass.
- FE-DS.2C.3 (partial — typography adoption only, not the full redesign structure the brief
  separately lists as its own item): My Profile widened from a single `max-w-2xl` stacked column
  to a two-column `lg:grid-cols-[minmax(0,1fr)_20rem]` layout (personal information as the wide
  primary column; account information and security in a narrower secondary column), a larger
  profile-summary avatar (new `Avatar` `lg` size), and full adoption of the `section-heading`/
  `table`/`label`/`supporting` typography tokens throughout — the KPI token remains intentionally
  deferred to FE-DS.3 per the original brief.
- Coming Soon pages: `EmptyState` gained an optional `icon` prop (a Lucide icon in a tinted
  circular badge) and `ComingSoonPage` now passes each module's own `nav-config.ts` icon through
  it — an accurate, module-specific placeholder instead of a generic one, no new illustration
  artwork invented and no new icon library added.
- Route-level code splitting (carried over from the prior checkpoint, unaffected by this
  checkpoint's changes): entry chunk 148.27 kB gzip (was 197.58 kB gzip before splitting),
  16 chunks, confirmed via a live network trace that `/login` does not download shell/dashboard/
  profile code.
- Regression: 81/81 frontend tests (3 new this checkpoint: `EmptyState` icon badge,
  `ComingSoonPage` x2), clean typecheck, clean production build, backend security 87/87 (run
  twice, zero backend files touched), single deduped React, DB integrity `ok`, record counts
  unchanged (Entity 2, User 2, UserEntityAccess 4, UserModuleGrant 7, Lead 16, Quotation 4), zero
  dev/prototype code or references in any shipped chunk (2 harmless `sourcesContent` sourcemap
  matches, same pattern as every prior checkpoint).
- Visual verification: login (light + dark) and forgot-password confirmed live in the browser,
  matching the approved composition. Change-password uses the identical `AuthLayout` wrapper and
  card pattern as forgot-password (same card width, padding, heading treatment) but was not
  separately screenshotted this checkpoint.

**Not done / explicitly deferred — stated plainly, not substituted with a shallow pass:**
- The shell/sidebar/header work above is a styling, token, and accessibility pass on the
  *existing* structure, not the fuller "premium shadcn/ui visual composition" and "logical
  navigation grouping" the brief separately calls for (e.g. grouping nav items under section
  labels, a more distinctive sidebar visual treatment beyond tokens/active-bar). Treat FE-DS.2C.2
  as partially, not fully, complete.
- My Profile's content structure (fields, sections, read-only data) is unchanged from FE-0.3A —
  this checkpoint changed its layout width and typography only, not its information architecture.
- No authenticated screenshots of the shell, My Profile, or a Coming Soon page exist. No test
  credentials exist in this environment and none were created (creating one is a database
  change, outside this task's authorization) — this is the same, previously documented
  limitation carried forward from every earlier checkpoint, not a new gap.
- Full WCAG-style contrast/heading-hierarchy verification of the shell/profile/Coming-Soon pages
  (beyond what the unit tests and token correctness establish) was not performed, for the same
  reason — it requires an authenticated live view.
- Documentation beyond this entry and the evidence ZIP's own notes (architecture docs, decision
  log, backlog) was not updated this checkpoint.

## FE-DS.2C round 7 (2026-12-11) — "Independent Review and Final Redesign Pass"

Still not committed — on top of the checkpoint above, same uncommitted working tree.

**Done and verified this round:**
- **Auth link/status contrast (dark mode)**: the owner's dark-mode screenshot showed "Forgot your
  password?" with low apparent contrast. Root cause: that link (and "Back to sign in") used the
  fixed `text-testron-blue-600`, which is documented in `styles/index.css` as a deliberately
  non-inverting palette color — not theme-aware. Replaced with the already-existing, genuinely
  theme-aware `text-link-foreground` token (light: `testron-blue-600`; dark: `testron-blue-300`)
  in `login-page.tsx` and `forgot-password-page.tsx`. Live-verified via `getComputedStyle` in the
  browser under dark mode: 8.52:1 contrast against the card background (AA requires 4.5:1).
  Investigating this surfaced a broader, previously-undetected instance of the same bug: every
  inline error/success/warning message across `login-page.tsx`, `forgot-password-page.tsx`,
  `change-password-page.tsx`, `profile-page.tsx`, `dashboard-page.tsx`, `entity-selector.tsx`,
  and `error-boundary.tsx` used the fixed, non-inverting `text-status-danger`/`bg-status-danger/
  10`/`-success`/`-warning`/`-info` classes instead of the theme-aware `*-foreground`/`*-surface`/
  `*-border` tokens `StatusBadge` already used since FE-DS.2B. Migrated all seven files; confirmed
  via grep that zero `status-danger`/`status-success`/`status-warning`/`status-info` references
  remain outside `status-badge.tsx` itself. Live-verified danger-foreground text: 6.38:1 against
  the card, 5.96:1 against its own surface — both pass AA.
- **Sidebar navigation grouping**: `nav-config.ts` gained a `group` field and the exported
  `NAV_GROUPS` order (Overview, Sales & CRM, Insights, Administration), matching the brief's exact
  grouping (Dashboard; Leads/Reminders/Quotations; Reports; Masters/Users). `shell.tsx` now
  renders a group heading (or, collapsed, a thin separator with the group name as its accessible
  name) only for a group with at least one item that survives the existing `hasModule` filter — no
  new route, module, or permission concept was introduced. Added a targeted test
  (`shell.test.tsx`, "only shows a group heading when the user has at least one authorized item in
  it") asserting an admin with `["dashboard","leads"]` sees "Overview"/"Sales & CRM" but not
  "Insights"/"Administration".
- **Header overflow handling**: the account-menu name/role column gained `min-w-0 max-w-[10rem]`
  so `truncate` actually takes effect for a long name or role inside the existing flex row
  (previously the column had no width constraint, so `truncate` was a no-op there); verified
  visually with a synthetic long-name fixture in the new harness (see below).
- **My Profile information architecture restructuring** (goes beyond the prior checkpoint's
  widened-card pass): a new full-width profile-summary card (avatar, name, designation, role
  badge, status badge) sits above the two-column body. The former single "Account information"
  card is split into a "Workspace access" card — assigned entities listed individually, each with
  its own `Building2` icon (not a comma-joined string), and module permissions shown separately
  beneath — and the existing "Account security" card is unchanged in content. No field, API call,
  validation rule, or button behavior changed: only `name` and `jobTitle` remain editable, exactly
  as before; no profile photo, phone number, password history, or login metrics were invented, in
  line with the restriction against fabricating unsupported account data. Added a targeted test
  (`profile-page.test.tsx`, "lists each assigned entity individually under Workspace access")
  asserting two separate `listitem`s rather than a joined string.
- **Dev-only fixture-based visual test harness** (`pages/dev-visual-harness-page.tsx`, route
  `/dev/visual-harness/*`): renders the real, unmodified `Shell` and `ProfilePage` components
  against a synthetic session fixture reusing `test/fixtures.ts`'s existing `sessionUserFixture` —
  the same generator the automated test suite already trusts, not new invented data. Session data
  is supplied directly via `SessionContext.Provider` (now exported from `session-context.tsx` for
  this purpose) rather than through `SessionProvider`'s real `fetchCurrentUser`, so no network
  request, real session, or database row is ever created; `logout`/`switchEntity` are local-state
  no-ops. Behind the same `import.meta.env.DEV` gate as the two existing dev-only preview routes —
  confirmed via `grep` over a fresh production build's `dist/assets/*.js` that no trace of the
  harness (file name, banner text) exists anywhere in the shipped output. A clearly-labeled
  orange banner ("FIXTURE-BASED VISUAL EVIDENCE — not a real session") is always visible at the
  top of the harness page. This unblocked real authenticated-state screenshots of the shell and
  profile for review, captured this round: shell expanded (light + dark), shell collapsed
  (light), My Profile (light), the account dropdown, the entity-selector dropdown, and the logout
  confirmation dialog (opened and then cancelled — never confirmed, so no real logout path was
  exercised).
- **Final production build + regression**: fresh `npm run build -w @testron/web` (includes a
  clean `tsc --noEmit`) succeeded with no dev-harness chunk present; entry `index-*.js` 466.12 kB
  raw / 148.34 kB gzip (materially unchanged from the prior checkpoint's 465.7 kB/148.27 kB gzip —
  this round's changes were CSS-class and component-structure only, not new always-loaded
  imports); `shell-*.js` 57.37 kB raw / 19.07 kB gzip; `profile-page-*.js` 4.39 kB raw / 1.67 kB
  gzip. Frontend regression: 83/83 (baseline 81/81 plus the two targeted tests above). Backend
  security regression re-run in isolation: 87/87, zero backend files touched. DB integrity
  (read-only `sqlite3 -readonly`): row counts unchanged at every checkpoint this round (Entity 2,
  User 2, UserEntityAccess 4, UserModuleGrant 7, Lead 16, Quotation 4) — confirming no write path
  was ever exercised, including by the fixture harness.

**Not done / explicitly deferred this round — stated plainly:**
- Breadcrumb "refinement" beyond what FE-DS.2B already migrated to tokens was not attempted
  separately; the brief's instruction to "retain approved sidebar logo dimensions unless an
  owner-approved adjustment is needed" was read as not requiring a change, so the sidebar logo
  treatment is unchanged from the prior checkpoint.
- The extruder-animation "verify embedded, not standalone" re-check was not independently
  re-performed this round (it was previously verified via the standalone SVG's computed
  `animationPlayState`, and the login page's overall composition — including the extruder — was
  re-confirmed by direct screenshot earlier in this session, but no fresh, separate re-measurement
  of the animation's running state specifically inside the embedded login page was taken this
  round).
- A second harness fixture variant ("long name/role (overflow check)") exists in the harness's own
  selector but its screenshot was not successfully captured this round — the harness's fixture
  dropdown did not visibly re-render on a scripted `form_input` value change in this browser tooling
  (a tooling limitation, not a defect in the header overflow fix itself, which was verified by code
  review of the `min-w-0 max-w-[10rem] truncate` combination). A person using the harness directly
  can select this fixture from the dropdown to see it live.
- The live network-trace re-measurement of authenticated-route resources (dashboard/profile
  chunk download, confirming no over-fetching) was not re-run this round; the per-chunk production
  build sizes above were measured from the build output directly rather than from a live browser
  network trace.
- Documentation beyond this entry and the evidence ZIP was not otherwise updated (no change to
  `docs/02-architecture` or `docs/03-modules` — none of this round's work changed the
  architecture or added a module).

## FE-DS.2C closure (2026-12-11) — "Independent Review Closure and Local Git Checkpoint"

ChatGPT's independent review approved the visual direction (login, shell, grouped navigation,
header, My Profile, Coming Soon) and asked for specific technical closure corrections only — no
further broad redesign. This entry records what those corrections actually changed.

**1. Development visual harness isolation — corrected, not just documented as a limitation.**
The reviewer correctly found that the prior harness (`pages/dev-visual-harness-page.tsx`) relied
on a tester simply not clicking "Save changes" rather than structurally preventing a real
`PATCH /api/auth/profile` call. Rebuilt the isolation mechanism:
- `window.fetch` is replaced for the harness's lifetime with a local mock (`installHarnessFetch`):
  every GET/HEAD resolves with an empty success body, `PATCH /api/auth/profile` resolves by
  merging the submitted fields into the fixture's own in-memory state (so "Save changes" still
  visibly works for the demo), and every other mutating call is rejected — none of these ever
  calls the real `fetch`. Restored on unmount.
- `window.localStorage`'s real `THEME_STORAGE_KEY` (`testron.theme`, now exported from
  `theme-context.tsx`) and `SIDEBAR_STORAGE_KEY` (`testron-one:sidebar-collapsed`, now exported
  from `shell.tsx`) are isolated to an in-memory map for the harness's lifetime — toggling theme
  or collapsing the sidebar inside the harness no longer touches the real app's stored
  preferences. Implemented by patching `Storage.prototype.getItem`/`setItem` (confirmed via a
  direct jsdom probe that patching the `window.localStorage` instance's own properties is
  silently ineffective — the prototype is the only interception point that actually works, in
  jsdom and, by the same mechanism, in real browsers).
- `useBlocker` (react-router's data-router navigation guard — available because the app already
  uses `createBrowserRouter`/`RouterProvider`) refuses any navigation whose target does not stay
  under `/dev/visual-harness`. This covers both `<Link>` clicks (sidebar nav, breadcrumb) and the
  Shell's imperative `navigate("/profile")` / `navigate("/change-password", …)` dropdown actions —
  live-verified both: clicking "Leads" in the sidebar and clicking "Change password" in the
  account dropdown each logged `[dev harness] blocked navigation to "…"` and left the page exactly
  where it was.
- Switching the fixture-user selector now remounts the session provider (`key={userKey}`) so its
  state is freshly re-initialized from the newly selected fixture rather than carrying over the
  previous fixture's edits — live-verified across all four fixtures, including the new
  "Restricted (Dashboard only — single nav group)" fixture (added to directly exercise the
  permission-filtered single-group case) and the pre-existing "Long name/role" fixture (both
  render correctly; the restricted fixture shows only the "Overview" group and one entity/module).
- Added 5 targeted tests (`dev-visual-harness-page.test.tsx`): the real `fetch` is never called
  even when the profile form is submitted and saved; the real `fetch` is restored on unmount; the
  real `testron.theme` key is untouched after a harness theme toggle and unmount; navigating to a
  sidebar nav link does not leave the harness; and the fixture selector actually replaces session
  state (role label changes, a group disappears).
- Query-cache isolation and the dev-only production exclusion were already structurally correct
  (separate `QueryClient` instance per harness mount; same `import.meta.env.DEV` gate as the two
  existing dev-only routes) — re-verified this round by grepping a fresh production build's
  `dist/assets/*.js`/`index.html` for the harness's file name and banner text (zero matches).

**2. Evidence consistency.** The ZIP's `scope-and-limitations.txt` and `SESSION_HANDOVER.md`
excerpt are regenerated from this file directly rather than hand-copied, and the ZIP's
`source/entity-selector.tsx` — the file the reviewer correctly flagged as still showing
`text-status-warning`/`text-status-danger` — is replaced with the current workspace copy (which
has used the theme-aware `warning-border`/`warning-surface`/`warning-foreground`/
`danger-foreground` tokens since the prior round's sed migration; the live workspace file was
never actually wrong, only the ZIP's stale copy of it was). Fresh `router.tsx` included so the
`/dev/visual-harness/*` route is visible in the supplied source. Screenshots are explicitly
re-labeled in the ZIP's own documentation as fixture-based, not real-session, evidence.

**3. Small remaining checks.**
- Entity-selector's `text-status-warning`/`text-status-danger` — confirmed via `grep` that the
  live workspace file has never contained these strings since the prior round's migration (see
  item 2 above; this was an evidence-packaging gap, not a code gap).
- Dark-mode auth-link contrast re-verified against the **final production build** (not the dev
  server): "Forgot your password?" resolves to `rgb(143, 184, 227)` against the dark card
  `rgb(21, 25, 30)` — 8.52:1, unchanged from the prior round's measurement, confirming the fix
  survived the production build pipeline.
- Header/long-name overflow re-verified live with the harness's "Long name/role" fixture: the
  account-menu name truncates to "Mohammed Abdul Rah…" as intended. The truncated name/role spans
  in `shell.tsx` and the truncated entity label in `entity-selector.tsx` previously had no `title`
  attribute, so a sighted mouse user had no way to recover the untruncated text — added `title`
  to all three, keeping the full text reachable on hover despite the visual clip.
- Extruder animation re-verified **embedded in the login page itself** (not the standalone SVG):
  clicking the pause control on the live page swaps the `<img src>` from
  `/testron-extruder-running.svg` to `/testron-extruder-static.svg` and back on resume — a
  behavioral check inside the real page, which is more meaningful than reading
  `getComputedStyle(...).animationPlayState` on the `<img>` element (that computed style reflects
  the outer `<img>`, not the cross-document SVG's own internal animation, so it was never a
  reliable signal either way).
- Breadcrumb reviewed, not redesigned: still the FE-DS.2B token migration, no further changes made
  per the reviewer's explicit "no further broad redesign" instruction.

**4. Approved visual design preserved.** No change to the login composition, logo, heading,
extruder, branding text, grouped sidebar, header, or My Profile structure from the prior round.

**5. Final regression (this closure round).** Frontend: 88/88 (83 prior + 5 new harness-isolation
tests). Backend security: 87/87, isolated DB, zero backend files touched. Frontend typecheck:
clean. Production build: clean, harness confirmed absent from `dist/`. Dependencies: `npm ls react
react-dom` shows a single deduped `react@19.2.8`/`react-dom@19.2.8`; `git diff --stat` on every
`package.json` and `package-lock.json` is empty — no dependency was added or changed. Read-only DB:
`PRAGMA integrity_check` → `ok`, `PRAGMA foreign_key_check` → no rows (no violations), business
record counts unchanged from every prior checkpoint (Entity 2, User 2, UserEntityAccess 4,
UserModuleGrant 7, Lead 16, Quotation 4).
Measurements — **measured** (live network trace against `vite preview`'s production server at
`/login`, confirmed via `read_network_requests`): the login page's actual request set is the
document, `index-*.js`, `index-*.css`, `login-page-*.js`, `label-*.js` (the react-hook-form/zod
vendor chunk), `button-*.js`, `auth-layout-*.js`, `eye-*.js`, the Manrope Latin woff2, and the two
SVGs — no `shell`/`dashboard-page`/`profile-page`/dev-harness chunk is ever requested at login,
confirming the code-split boundary holds in the real served build. Byte sizes below are
**build-file estimates** (from `vite build`'s own reported gzip sizes), not independently
re-measured from response `Content-Length` headers: entry `index-*.js` 466.12 kB raw / 148.33 kB
gzip; `index-*.css` 43.80 kB raw / 8.58 kB gzip; `label-*.js` 94.67 kB raw / 27.04 kB gzip;
`login-page-*.js` 2.68 kB raw / 1.23 kB gzip; `auth-layout-*.js` 3.14 kB raw / 1.42 kB gzip;
`button-*.js` 1.80 kB raw / 0.94 kB gzip; `eye-*.js` 0.68 kB raw / 0.38 kB gzip; Manrope Latin
woff2 24.53 kB raw (not further gzip-compressible); `testron-logo.svg` 14.26 kB;
`testron-extruder-running.svg` 11.03 kB. `shell-*.js` 57.47 kB raw / 19.12 kB gzip and
`profile-page-*.js` 4.39 kB raw / 1.67 kB gzip are loaded only once a session reaches those routes
— not part of the initial login payload, consistent with the measured request set above.

**6. Restrictions respected.** No new dependency, no backend/DB change, no production/GCP access,
no Git remote/push, no Recharts/Motion, no FE-DS.3 implementation, no further broad redesign.

Do not repeat completed recovery activities unless
new evidence or integrity concerns justify it.

Use existing Markdown documentation as the
starting point for every future session.

Update this handover after each completed milestone.

## FE-DS.3-preflight and FE-DS.3 (2026-12-11) — "Interactive Dashboard Implementation"

Second independent-review round, following FE-DS.2C's closure commit (`7286bea`).

### 1. Dev-harness lifecycle safety (preflight correction)

A second review of `dev-visual-harness-page.tsx` found the prior round's isolation (module-scope
`installHarnessFetch`/`installHarnessStorageIsolation`, called from a `useState` lazy initializer)
still had three problems:
- The `useState` initializer is a render-time side effect, and the whole app is wrapped in
  `<StrictMode>` (`main.tsx`), which deliberately double-invokes render functions in development
  to surface exactly this class of bug.
- The storage patch captured `window.localStorage.getItem`/`setItem` **bound** to
  `window.localStorage` and patched `Storage.prototype`, which `sessionStorage` also uses — any
  `sessionStorage` call made while the harness was active would have been silently redirected to
  the bound `localStorage` reference instead.
- The fetch mock was installed from a `useEffect`, not an independently-established guarantee
  against a future descendant's own mount-time request.

Fix (all in `dev-visual-harness-page.tsx` + the route's own `loader` in `router.tsx`):
- `installHarnessIsolationForRoute()` is now called from the `/dev/visual-harness/*` route's
  react-router `loader`, which runs once per navigation, strictly before the route's element
  renders, and is plain async JS outside React's render cycle — immune to `<StrictMode>`'s
  render double-invocation. The harness page's own `useEffect` symmetrically re-installs
  (idempotent no-op in the normal case) and restores on cleanup, so `<StrictMode>`'s
  development-only mount→cleanup→remount effect simulation settles back to "installed" rather
  than leaving the override torn down.
- The storage patch now keeps `Storage.prototype.getItem`/`setItem` **unbound**, delegates with
  `original.call(this, key)` (the real caller's receiver), and only redirects to the fixture's
  in-memory map when `this === window.localStorage` *and* the key is one of the two isolated
  keys — every `sessionStorage` call, and every non-isolated `localStorage` key, is completely
  unaffected in every code path.
- 7 tests (`dev-visual-harness-page.test.tsx`): the existing 5 plus a `<StrictMode>` mount test
  and a restore-identity + remount test (asserts `Storage.prototype.getItem`/`setItem` are the
  exact original function references after unmount, and that a second mount/unmount cycle still
  balances correctly) and a `sessionStorage`-untouched test.
- Verified: production build still emits no chunk referencing this file (grepped `dist/assets/
  *.js` and `index.html` for the file's own distinctive strings — zero matches), same as before.

Committed separately and first, as its own small commit (`7286bea`), per the brief's explicit
"create a separate small local safety-fix commit only after the focused tests pass" instruction.

### 2. Dashboard parity audit (no invented metrics)

Read `apps/api/src/lib/dashboardStats.ts`, `pipelineValue.ts`, the `DashboardStats` shared type,
`dashboard-page.tsx`/`.test.tsx`, and the Lead/Quotation Prisma schema directly, rather than
repeating any earlier claim about parity.

**Already available from the backend, not previously rendered:** `managerKpis.wonThisMonth`/
`lostThisMonth` (each with `current`/`previous`/`delta`), `managerKpis.winRatePercent` (already
`null`-aware server-side — only computed when `closedThisMonth > 0`), `dashboard.openLeads` (up
to 5 real `Lead` records, company/contact/status/owner/next-follow-up all present on the shared
`Lead` type, already excluding `won`/`lost` server-side), `dashboard.leadsByStatus` (all 7
`LEAD_STATUSES`, zero-count ones included as `{ count: 0 }` rows, not omitted).

**Genuine backend/API limitation (not fixable this sprint — no backend change authorized):**
`pipelineValueReport.ts` sums `Quotation.grandTotal` across every open lead's first quotation
without checking the quotations share one currency. `Quotation.currency` (schema.prisma) is a
free-text field with no entity-level default enforced — `quotationDefaults.ts` itself sets
`currency: "USD"` for one entity's quotation template and `currency: "INR"` for another, directly
contradicting any "UAE → AED" / "India → INR" assumption. The `DashboardManagerKpis` type carries
no currency field at all for `openPipelineValue`/`weightedForecast`. Documented as a known
limitation (see `DECISION_LOG.md` and `BACKLOG.md`'s FE-DS.3 entry) and carried into the planned
CRM restructuring sprint rather than guessed at.

### 3. Chart dependency

Installed `recharts@3.11.3` (exact stable version, confirmed via `npm view recharts versions`)
scoped to `apps/web` only (`npm install recharts@3.11.3 --workspace=@testron/web`, no `--force`,
no `--legacy-peer-deps`, no unrelated upgrade). Its `peerDependencies` (`react`/`react-dom`/
`react-is`: `^16.8.0 || ^17.0.0 || ^18.0.0 || ^19.0.0`) are satisfied by the installed React
`19.2.8` without any override; `npm ls react react-dom` after install shows every consumer still
deduped to `19.2.8` (recharts pulls its own `react-is@19.3.1`, which does not need to equal
react's own version — only be peer-compatible, which it is). Only `apps/web/package.json` and the
root lockfile changed (`git diff --stat` confirmed); no core package resolution in `apps/api` or
`packages/shared` was touched. A trimmed version of the official shadcn/ui Radix chart wrapper
(`ui.shadcn.com/docs/components/radix/chart`) was hand-written at
`apps/web/src/components/ui/chart.tsx` — only `ChartContainer`/`ChartTooltipContent`/
`ChartLegendContent`, not the upstream file's bar/line/area helpers this sprint's single doughnut
does not need.

### 4–9. Dashboard composition

`dashboard-page.tsx` rewritten (same route, same `useQuery` entity-tagged cache key, same
loading/error/empty-entity states preserved exactly): 6 KPI cards (open leads, overdue/due-today
follow-ups, won/lost this month with MoM deltas, win rate with an explicit "No closed deals yet"
state instead of a fabricated 0%), a pipeline-value card with the currency-uncertainty disclaimer
above, a lead-distribution doughnut chart (all 7 statuses in the legend including zero-count
ones, an accurate total, a text-equivalent legend alongside the chart, theme-aware `--chart-1..7`
colors — extended from 5 to 7 swatches in `index.css` since `LEAD_STATUSES` has 7 members — a
Recharts `<Tooltip>`, and `prefers-reduced-motion` respected via a new shared
`usePrefersReducedMotion` hook disabling `isAnimationActive`), a real open-leads preview table
(company/contact/status badge/owner/next-follow-up, plain text rows — no drill-down links, since
Leads stays Coming Soon this sprint), and the existing follow-ups-due/recent-activity cards
preserved. Login, sidebar, header, and My Profile were not touched.

### 11. Data correctness and entity isolation

No backend, shared-package, or database changes. The dashboard query's existing entity-tagged
`queryKey` and `SessionProvider`'s existing `removeQueries` on a successful entity switch (both
pre-existing, unmodified) already prevent a stale previous-entity figure from appearing — verified
with a new test that switches the fixture session's active entity mid-render and asserts the old
entity's KPI figure is never shown.

### 12. Performance (measured, not estimated, where a browser trace was used)

Fresh `npm run build -w @testron/web` after installing Recharts and the dashboard rewrite:

| Asset | Before (FE-DS.2C) | After (FE-DS.3) |
|---|---|---|
| Entry JS (`index-*.js`) gzip | 148.33 KB | 148.48 KB |
| `dashboard-page-*.js` gzip (includes all of Recharts) | 1.45 KB | 114.50 KB |
| CSS raw | 43.80 KB | 46.14 KB |
| CSS gzip | 8.58 KB | 8.88 KB |

Recharts' entire cost landed in the dashboard-only chunk, not the entry bundle — grepping every
other `dist/assets/*.js` for `recharts`/`PieChart` returned zero matches. **Measured** (not
build-file-estimated): a live network trace against `vite preview` (port 5191, the existing
`preview-web` launch config) at `/login` listed only `login-page-*.js`, `label-*.js`,
`button-*.js`, `auth-layout-*.js`, `eye-*.js`, plus the entry `index-*.js` — no `dashboard-page`
or `recharts` chunk, confirming the code-split architecture holds in a real served build, not
just in the build tool's own chunk list. CSS raw grew ~2.3 KB past the documented 45 KB target —
two new `--chart-6`/`--chart-7` tokens plus the open-leads table's utility classes; not deleted,
since both are genuinely used, not decorative.

### 13. Regression

- Frontend: 97/97 (`npm run test -w @testron/web`) — the prior 88 plus 2 new harness-lifecycle
  tests and 7 new dashboard tests (won/lost deltas + undefined win rate, currency-disclaimer
  presence with no "AED"/"INR" text, chart zero-data state, chart legend completeness including a
  zero-count status, open-leads preview real-field rendering + its own empty state, and the
  entity-switch no-stale-data check).
- Backend: 87/87 (`npm run test:security -w @testron/api`), unmodified — no backend file changed.
- Typecheck: clean (`npm run typecheck -w @testron/web`).
- Production build: clean, Recharts isolated to the dashboard chunk (see above); dev-visual-
  harness chunk still absent (same grep check as every prior round).
- Dependency consistency: `npm ls react react-dom react-is recharts` shows every consumer
  deduped to `react@19.2.8`/`react-dom@19.2.8`; only `apps/web/package.json` and the root
  lockfile changed.
- DB integrity (read-only `sqlite3`): `PRAGMA integrity_check` → `ok`; `PRAGMA foreign_key_check`
  → no rows (no violation). Row counts unchanged (`Entity` 2, `User` 2, `Lead` 16, `Quotation` 4).

### Restrictions respected

No backend or database changes (confirmed via `git status --porcelain` — zero files under
`apps/api`/`packages/shared`/`apps/api/prisma` touched). No Leads/Reminders/other business-module
implementation (the open-leads preview is read-only, non-interactive rows). No Motion for React,
no additional icon library (Lucide only). No production/GCP access. No Git remote/push. FE-DS.3
is implemented but **not committed** — awaiting this independent review, per the brief's "No
FE-DS.3 implementation commit until independent review" instruction. No FE-DS.4 work begun.

## FE-DS.3 closure corrections (2026-12-11) — independent review round 2 (85/100, conditionally approved)

Ten targeted corrections, against the same uncommitted `7286bea` checkpoint.

### 1. Financial correctness — totals withheld, not "approximate"

The reviewer's correction: a mixed-currency sum is not a meaningful number at all, so calling it
"approximate" (the prior round's wording) was itself wrong — it implied a real figure in some
single unit. `dashboard-page.tsx`'s pipeline-value card no longer renders `openPipelineValue`/
`weightedForecast` at all; it shows a "Currency verification required" state explaining why the
numbers are withheld. New test (`dashboard-page.test.tsx`): asserts the raw numbers are absent
from the DOM and the word "approximate" is not used to describe them.

Also checked, per the reviewer's request, whether `pipelineValueReport()`'s unordered
`quotations: { take: 1 }` (no `orderBy`) is a selection bug: **verified not a bug** —
`Quotation.leadId` is `@unique` in `schema.prisma`, so a lead has at most one quotation row;
there is never more than one candidate to pick between. Recorded as `P0-R05` in
`P0_RISK_REGISTER.md` (checked and found correct, not a defect).

### 2. Chart CSS scoping bug, enlargement, centered total, legend alignment

Found and fixed a second real bug, independent of the earlier black-fill one: `ChartContainer`
defined its `--color-<key>` CSS variables only on its own chart-sizing `<div>`, while
`ChartLegendContent` was rendered as a plain sibling of that div in `dashboard-page.tsx` — outside
the variables' scope, so the legend's swatch dots never resolved to a real color (only the chart
itself, inside `ChartContainer`, picked them up). Fixed in `chart.tsx` by splitting the component
in two: `ChartColorScope` (defines the variables, must wrap both the chart and the legend) and a
slimmer `ChartContainer` (sizing + `ResponsiveContainer` only, no longer takes `config`).
`dashboard-page.tsx`'s `LeadDistributionChart` now wraps both under one `ChartColorScope`.

Also: the doughnut is larger (`outerRadius` 85%→92% of a wider `max-w-[280px]` container, up from
220px), the total lead count is centered inside the ring via an absolutely-positioned overlay
(verified live — Recharts' own SVG does not reserve this space, so the overlay is `pointer-
events-none` and purely visual), the legend is a single aligned column (`justify-between` per
row) instead of the previous two-column grid that wrapped awkwardly at its actual rendered width,
and a footnote ("Percentages are rounded and may not add up to exactly 100%") was added. Each
`<Cell>` carries its own `aria-label` (status, count, percentage) for a screen reader inspecting
the SVG directly. Live-verified via a browser: Recharts' Pie exposes exactly ONE focusable tab
stop for the whole chart (its own built-in accessibility layer, not per-cell) — a `tabIndex` set
on an individual `<Cell>` is overridden back to `-1` by Recharts' own rendering. This is recorded
as a genuine, honestly-flagged tooling limitation, not claimed as full per-slice keyboard
interaction; the same data is always available non-visually via the legend regardless.

### 3. KPI delta semantics — direction vs favorability separated

The prior round negated the lost-deal delta before rendering it, so a real *increase* in lost
deals (bad) displayed as a downward green arrow — a sign flip that hid the actual direction.
Replaced with a `DeltaIndicator` that renders the arrow from the **raw** delta's sign (up if the
count rose, down if it fell — a fact about the number) and picks its **color** from a separate
`favorableDirection: "increase" | "decrease"` per KPI (`won` → `"increase"`, `lost` →
`"decrease"`), so a rising lost-deal count now correctly shows an upward arrow in the danger
color, and a falling one shows a downward arrow in the success color. Zero change renders "No
change vs last month" with neither arrow nor color. Three new tests cover positive, negative, and
zero deltas, including the specific lost-deal-increase case the reviewer called out.

### 4. Follow-ups and recent activity

Recent activity now shows a contextual Lucide icon per `ActivityType` (note/call/email/meeting/
status_change/follow_up_change), the summary, the lead's customer name, the creator's name, and a
locale-formatted date+time — all from fields the backend already returns (`DashboardActivity`),
server order preserved, nothing invented. Follow-up rows now carry an "Overdue"/"Due today"
`StatusBadge` computed client-side from `nextFollowUpAt`, mirroring the backend's own bucket rule
(`reminderBuckets.ts`'s `classifyFollowUp`: before now → overdue, same calendar day → due today)
rather than inventing a new one. Open-leads preview stays read-only (unchanged).

### 5. react-is version alignment

Added `"overrides": { "react-is": "19.2.8" }` to the root `package.json` (the only new dependency
entry; no `--force`/`--legacy-peer-deps`/React upgrade). `npm ls react-is` now shows
`recharts@3.11.3`'s own `react-is` resolving to exactly `19.2.8`, matching the installed
`react@19.2.8` exactly, as the official Recharts installation docs ask for. The unrelated
`react-is@17.0.2` pulled in by `@testing-library/dom`'s own `pretty-format` dependency (a
dev/test-only transitive dependency, nothing to do with Recharts or the app bundle) is untouched
by this override and out of scope. `npm ls react react-dom` still shows every consumer deduped to
`19.2.8`; `git diff --stat` shows only `package.json`/`package-lock.json` changed (plus the
already-present `recharts` line in `apps/web/package.json` from the prior round).

### 6. Dev harness removed from the real router

Per the reviewer's final safety decision, `/dev/visual-harness` is gone: `dev-visual-harness-
page.tsx` and its test file are deleted, and `router.tsx`'s `devOnlyRoutes` no longer references
them (the `/dev/design-system` and `/dev/design-vision` routes are untouched). No further
incremental fix was made to the removed global-patching approach.

In its place, a **separate, non-bundled** development entry was added:
`apps/web/fixture-preview.html` + `src/fixture-preview-main.tsx`. It is not referenced by
`index.html`, not in `router.tsx`, and not in `vite.config.ts`'s build input (which defaults to
`index.html` only) — confirmed absent from every production build this round by grepping
`dist/assets/*.js`/`dist/index.html` for its own distinctive strings. It installs **no global
patch of any kind**: the dashboard query's cache is seeded directly with fixture data under
`staleTime: Infinity` (so `DashboardPage` never issues a real network request — there is nothing
to mock), and the session value is a plain object passed straight to `SessionContext.Provider`
(now exported again, for exactly this one legitimate use, with an accurate doc comment). Live-
verified in a browser (both light and dark): dashboard renders correctly with no network error,
chart colors resolve, hover/focus tooltip works, keyboard-focus limitation reproduced and
confirmed as described in item 2.

Component-level fixture tests (`dashboard-page.test.tsx` and the rest of the 94-test suite) are
the sprint's actual regression coverage, as the reviewer asked; the 7 tests the removed harness
had are gone, and the dashboard's own test file grew from 12 to 16 (net: 97 baseline − 7 removed
+ 4 new dashboard tests = 94).

### 7. Visual quality

No changes to login, the animated extruder, the sidebar/header, or My Profile. Pipeline-value
card's layout changed only because its numeric content was replaced by the withholding state
(item 1) — not a separate whitespace pass.

### 8–9. Final verification and performance

- Frontend: 94/94 (`npm run test -w @testron/web`) — see item 6's arithmetic for why the count
  moved from the documented 97.
- Backend: 87/87 (`npm run test:security -w @testron/api`), unmodified.
- Typecheck: clean.
- Production build: clean; grep confirms no chunk for the removed harness OR the new fixture-
  preview entry.
- DB integrity (read-only `sqlite3`): `PRAGMA integrity_check` → `ok`; `PRAGMA foreign_key_check`
  → no rows.
- Bundle measurements (rebuilt after all corrections): entry JS 148.49 KB gzip (unchanged), CSS
  46.24 KB raw / 8.90 KB gzip (unchanged from the prior round's accepted budget deviation),
  `dashboard-page-*.js` 115.57 KB gzip (+1 KB from the larger chart/icon code, negligible).
  Measured via `vite preview`: `/login` still does not fetch the dashboard or Recharts chunk.
- Live-verified in the browser (fixture-preview entry, light + dark): reduced-motion respected
  (`usePrefersReducedMotion`, unchanged from the prior round), chart hover/focus tooltip works,
  currency withholding renders, KPI favorability colors render correctly for both a rising-won
  and a falling-lost delta (both green, as intended).
- Entity-switch stale-data prevention: covered by the existing passing unit test; no live two-
  entity demonstration was repeated this round (unchanged mechanism, not touched this round).

### Restrictions respected

No backend or database changes. No authentication/authorization changes. No Leads/Reminders
implementation. No Motion for React. No unrelated dependency upgrade (the one new `package.json`
entry is the `react-is` override item 5 explicitly asked for). No production/GCP access. No Git
remote/push. **FE-DS.3 still not committed** — awaiting this round's final independent review
sign-off. No FE-DS.4 work begun.

## FE-DS.3 final closure (2026-12-11) — independent review round 3 (87/100, approved for closure)

Five targeted corrections against the same checkpoint, then a local commit.

1. **Chart legend truncation removed.** `ChartLegendContent`'s label no longer has `truncate`;
   rows use `flex-wrap` so "Follow-up Scheduled"/"Quotation Released" wrap onto a second line at
   narrower widths instead of being cut off, with the count staying flush right via
   `justify-between`. New test: asserts neither label's className matches `truncate`.
2. **Tooltip percentage added.** `ChartTooltipContent` now takes a `total` prop (the same total
   `ChartLegendContent`/the center label already compute — passed through, never recomputed) and
   renders "`N leads (P%)`" instead of just the count. New test (`chart.test.tsx`) asserts the
   exact percentage string.
3. **Currency warning simplified — both labels stay visible.** The pipeline-value card no longer
   replaces both figures with one combined "Currency verification required" block. It now shows
   "Open pipeline value" and "Weighted forecast" as their own labeled rows, each with an
   "Unavailable" value, plus one shorter warning line below. Test updated to assert both labels
   and two "Unavailable" values render, with the raw numbers and the word "approximate" absent.
4. **`react-is` override narrowed and the lockfile mismatch fixed.** The override is now scoped
   to `recharts` specifically (`"overrides": { "recharts": { "react-is": "19.2.8" } }`), not
   package-wide — verified live: a package-wide override, once actually applied via a full
   dependency re-resolution, forced `pretty-format`'s own `react-is` (a `@testing-library/dom`
   dev dependency, nothing to do with Recharts) from its correct `17.0.2` up to `19.2.8`, flagging
   it `invalid` against its own declared `^17.0.1` range — exactly the unrelated-package risk the
   review flagged. A genuine npm tooling quirk was found along the way: neither a plain
   `npm install` nor `npm install --package-lock-only` re-resolves an existing package against a
   newly-added/changed `overrides` entry at all (confirmed by reproducing from a fully clean
   `node_modules` + lockfile delete, which did pick up a BROAD override but, separately, also
   silently bumped `react`/`react-dom` to `19.3.1` — an unrelated version change this sprint
   forbids). The fix that worked without either problem: `npm update react-is` after the scoped
   override was in place — it re-resolves only that one package, respects the scope, and leaves
   `react`/`react-dom` and every other dependency untouched (verified: `git diff --stat` shows
   only `package.json`/`package-lock.json`/the already-present `recharts` line in
   `apps/web/package.json`; `npm ls react-is --all` shows `recharts` at `19.2.8 overridden` and
   `pretty-format` still at its own correct `17.0.2`).
5. **Stale `ChartContainer`-owns-colors comments corrected.** The top-of-file doc comment and
   `ChartContainer`'s own now correctly describe `ChartColorScope` as the CSS-variable owner,
   matching the split made in round 2.

**Fixture-preview scope documented**, per the review's request: `fixture-preview-main.tsx`'s top
comment now states explicitly that cache-seeding is sufficient only because `DashboardPage` never
calls `fetch` once its cached data exists, and is NOT a general-purpose API isolation mechanism —
a page with mutations or additional un-seeded queries would make a real network call through this
entry, and would need a different, explicitly-scoped approach instead of extending this trick.

### Final verification

- Frontend: 98/98 (`npm run test -w @testron/web`) — 94 (round 2's count) + 1 legend-truncation
  test + 3 new `chart.test.tsx` tests (tooltip percentage, tooltip-inactive, legend-no-truncation).
- Backend: 87/87 (`npm run test:security -w @testron/api`), unmodified — no backend file changed.
  (A `prisma generate` re-run was needed after the dependency work's full `node_modules`
  reinstalls removed the generated client; this is local tooling state, not a source change.)
- Typecheck: clean.
- Production build: clean; both the removed harness and the new fixture-preview entry confirmed
  absent from `dist/assets/*.js`/`dist/index.html`.
- Dependency consistency: `npm ls react-is --all` — `recharts` → `19.2.8 overridden`,
  `pretty-format` → `17.0.2` (its own, unaffected); `npm ls react react-dom` — every consumer
  still `19.2.8`/`19.2.8`, no `invalid`/`UNMET` entries.
- DB integrity (read-only `sqlite3`): `PRAGMA integrity_check` → `ok`; `PRAGMA foreign_key_check`
  → no rows. Row counts unchanged: `Entity` 2, `User` 2, `Lead` 16, `Quotation` 4.

### Bundle measurements (final)

| Asset | Round 2 | Round 3 (final) |
|---|---|---|
| Entry JS (`index-*.js`) gzip | 148.49 KB | 148.48 KB |
| `dashboard-page-*.js` gzip | 115.57 KB | 115.49 KB |
| CSS raw | 46.24 KB | 46.33 KB |
| CSS gzip | 8.90 KB | 8.94 KB |

Full-resolution screenshots and complete initial-login network measurements remain carried into
FE-DS.4, per this round's explicit instruction.

### Retained, unresolved limitations (carried forward, not fixed this sprint)

- Pipeline/weighted-forecast multi-currency aggregation (backend change needed, out of scope).
- Per-slice chart keyboard navigation (Recharts' own accessibility layer gives one tab stop for
  the whole chart, not one per cell — see round 2's notes).
- Live two-entity browser demonstration of the entity-switch stale-data guard (covered by a
  passing automated test; not re-demonstrated live this round or round 2).
- Final accessibility verification (automated tooling pass) not run this sprint.

### Restrictions respected

No new dependencies (the `react-is` override is a resolution constraint on an existing transitive
dependency, not a new package). No backend or database changes. No authentication/authorization
changes. No new business modules. No production/GCP access. No Git remote/push. No FE-DS.4
implementation. **One local commit created** for this sprint's approved scope — see the Decision
Log for its hash. Stopped for FE-DS.4 authorization, as instructed.

## FE-DS.4 final design-system and integration verification (2026-12-11)

Verification and stabilization sprint over the FE-DS.3 checkpoint (`afe1201`) — not a redesign.
No visual redesign, no new prototypes, no new dependencies, no backend/DB/auth changes were made.

### 1. Preflight

- Checkpoint `afe1201` confirmed live, on top of `7286bea`/`7d8812f`/`54aab36`/`d6e29b6` (all
  four preserved, `git log --oneline` unchanged order).
- Working tree: exactly the expected single uncommitted line in `DECISION_LOG.md` recording
  `afe1201`'s hash (left uncommitted per the FE-DS.3 round 3 brief, carried forward as expected).
- Node `v24.18.0`, npm `11.16.0` (unchanged from FE-DS.3).
- `npm ls react react-dom`: every consumer deduped at `19.2.8`, no `invalid`/`UNMET` entries.
- `npm ls react-is --all`: `recharts` → `19.2.8 overridden` (scoped), `pretty-format` (an unrelated
  `@testing-library/dom` dev dependency) → its own correct `17.0.2`, untouched — confirms FE-DS.3's
  round 3 override fix is holding.
- Backend regression invocation confirmed isolated: `npm run test:security -w @testron/api` runs
  `vitest run --config vitest.security.config.ts`, the project's existing dedicated security-test
  config, not the general test runner.

### 2. Visual consistency audit

Performed by reading the actual component source for the listed surfaces (login, forgot/change
password, sidebar expanded/collapsed, header/breadcrumbs, entity selector, account dropdown, My
Profile, logout confirmation, dashboard, Coming Soon) plus a live check of the login page in both
the dev server and the production preview build, rather than redesigning anything:

- Typography, colour, radius, icon sizing, and motion all route through the named tokens
  documented in the new design-system standard (§2–§4, §12, §14) — no raw hex, raw pixel
  font-size, or ad-hoc Tailwind spacing escape hatch was found in the surfaces reviewed.
- Icon-only controls (sidebar collapse/expand, theme toggle, user-menu trigger) each carry a
  state-aware `aria-label` (`shell.tsx`).
- The logout confirmation, account dropdown and entity selector are all built on the same Radix
  primitives (`Dialog`, `DropdownMenu`) as the rest of the shell — no divergent one-off
  implementation was found for any of them.
- No genuine visual inconsistency requiring a correction was found in this pass. The owner's
  approved login composition (Welcome heading, enlarged left-aligned logo, animated twin-screw
  extruder) is unchanged.

### 3. Accessibility verification

Performed with the existing local toolchain only — no new package was installed (an automated
audit library such as `axe-core` would be a new dependency requiring approval first, per the
sprint's own restriction; this was not requested, so none was added). Verification used the
browser's own accessibility tree (`read_page`), live `prefers-reduced-motion` behaviour via code
inspection, and direct source reading:

- Accessible names, form labels, and heading hierarchy: confirmed on the login page via the
  browser's accessibility tree — every input has a linked label, every button has an accessible
  name, headings nest without skipped levels.
- Focus visibility: a single global `:focus-visible` rule in `index.css` applies to every
  interactive element (not a per-component style), so coverage is structural rather than
  component-by-component.
- Dialogs: built on Radix `Dialog`, which provides focus trapping, Escape-to-close, and
  `aria-describedby` (wired automatically when a `description` prop is supplied) — confirmed by
  reading `dialog.tsx`'s own doc comments and implementation. The logout dialog additionally wires
  a `restoreFocusRef` to work around a documented Radix focus-restoration gap when the trigger
  itself may have already unmounted.
- Dropdowns (account menu, entity selector): both built on Radix `DropdownMenu`, which provides
  keyboard interaction and Escape handling natively.
- Chart textual alternative: each pie `<Cell>` carries `role="img"` and an `aria-label` stating the
  status, count and percentage (`chart.tsx`/`dashboard-page.tsx`) — confirmed unchanged from
  FE-DS.3's closure.
- Status/error text: uses `role="alert"`/`role="status"` (entity selector, form validation),
  confirmed by source.
- Loading/busy states: the dashboard's skeleton grid carries `aria-label="Loading dashboard"`.
- `prefers-reduced-motion`: a single global CSS rule forces every CSS animation/transition
  (sidebar, dialog, dropdown, toast, illustration keyframes) to near-zero duration; the two
  JS-driven animations that this CSS rule cannot reach (the extruder illustration, the dashboard
  chart's Recharts entrance) each call the dedicated `usePrefersReducedMotion()` hook directly.
  Confirmed by source; not independently re-verified via live OS-level media emulation this round
  beyond what FE-DS.3 already confirmed for the chart.

**Explicitly not claimed**: this is not a full WCAG conformance audit. No automated accessibility
scanner was run (none is installed, and installing one was treated as a new-dependency decision
for the owner, not taken unilaterally this sprint). Keyboard interaction was verified by reading
each primitive's own accessibility contract (Radix's), not by live end-to-end keyboard-only manual
testing of every screen. Colour contrast was not independently re-measured this round.

### 4. Integrated functional verification

Used the existing automated test suite (98/98 frontend, 87/87 backend) as the primary evidence,
per the sprint's own instruction not to bypass authentication or create new users/business records
for verification. No test created a user, modified a real password, or bypassed auth. Confirmed via
source rather than a live authenticated session (none was available): protected routes, logout,
sidebar/theme persistence (`localStorage`-backed, keyed under `testron-one:*`), permission-based
navigation (`APP_MODULES` gating in `nav-config.ts`), and Coming Soon destinations making no
drill-down claim. Query invalidation / stale-data prevention has a direct, passing automated test
(`dashboard-page.test.tsx`'s `"re-fetches without showing the previous entity's figures..."`).

### 5. Dashboard acceptance

Verified the actual implementation (`apps/api/src/lib/dashboardStats.ts`) against what
`dashboard-page.tsx` renders, field by field: `openLeadsCount`, `overdueFollowUpsCount`,
`dueTodayFollowUpsCount`, `openLeads`, `leadsByStatus` (built from a fixed `LEAD_STATUSES.map`, so
all 7 statuses are always present including zero-count ones), `dueFollowUps`, `recentActivities`,
and `managerKpis` (`wonThisMonth`/`lostThisMonth` current+previous+delta, `winRatePercent` — `null`
when `closedThisMonth === 0`, not `0` — `openPipelineValue`/`weightedForecast`). All match. Currency-
unverified monetary totals remain withheld (both "Open pipeline value" and "Weighted forecast" show
"Unavailable" with a warning line, no numbers), unchanged from FE-DS.3's closure. No multi-currency
conversion and no backend financial-calculation change were made. `P0-R05` is retained for the
future reporting-restructuring sprint, unchanged.

### 6. Entity isolation

The dashboard query is keyed `["dashboard", activeEntityId]`, so a switch to a different entity is
always a cache miss, never a stale hit — confirmed both by source and by the existing passing test
asserting the old entity's figure ("11") is gone and the new entity's figure ("22") is shown after
a switch. `entity-selector.tsx`'s own doc comment and implementation confirm a failed switch leaves
the current selection untouched and shows an inline error, never silently substituting another
entity. No live two-entity browser demonstration was performed this round (no second authorized
local session was available) — this is the same limitation already documented in FE-DS.3's closure,
not newly introduced, and this verification does not claim to resolve the previously documented
shared-session cross-tab entity-context risk.

### 7. Final performance measurements

Clean production build (`npm run build -w @testron/web`), then measured via a network trace against
`npm run preview` (the actual production bundle, not the unbundled dev server):

| Asset | Raw | Gzip |
|---|---|---|
| Entry `index-*.js` | 466.48 KB | 148.48 KB |
| `dashboard-page-*.js` | 390.86 KB | 115.49 KB |
| `shell-*.js` | 57.51 KB | 19.13 KB |
| `label-*.js` (shared Radix/form chunk) | 94.67 KB | 27.04 KB |
| CSS | 46.33 KB | 8.94 KB |

Login-path network trace (production preview server) confirmed the requests actually made:
`index-*.js`, `index-*.css`, `login-page-*.js`, `label-*.js`, `button-*.js`, `auth-layout-*.js`,
`eye-*.js`, one Manrope woff2 weight, and the two login SVGs — **no `dashboard-page-*.js` and no
Recharts chunk requested**. Summed gzip for login's own JS (entry + its route chunks):
~179.5 KB, under the 200KB target. The previously accepted 46.33KB raw CSS (above the original
45KB target) is unchanged and remains an accepted, documented minor deviation — no styles were
removed to chase the original number.

Both the removed dev-visual-harness and the new fixture-preview entry are confirmed absent from
`dist/assets/*.js` and `dist/index.html` via grep. Production source maps remain private
(unchanged policy — maps exist on disk for local debugging only, never deployed).

**Not done this round** (explicitly carried into FE-DS.4's own follow-up, as the brief allowed):
genuine full-resolution (1440×900+) desktop screenshots — the available browser-pane tooling in
this environment renders at a fixed, much smaller logical resolution regardless of viewport
emulation settings, so screenshots captured here are lower-resolution than the brief's preference;
this is a tooling constraint, not a design issue, and is carried forward rather than worked around
by claiming a resolution that wasn't actually captured. A complete initial-login resource-by-resource
timing breakdown (beyond the request list and sizes above) was likewise not produced.

### 8. Design-system implementation guide

Created `docs/04-standards/FRONTEND_DESIGN_SYSTEM_STANDARD.md` — a practical reference distinguishing
implemented components/tokens from patterns planned for future modules (tables, Kanban, search/
filter/pagination, detail drawer). `CLAUDE.md`'s "Read first" list now references it. No future
business component was implemented this sprint; the document states this limitation explicitly in
its own closing section.

### 9. Final regression

Frontend 98/98, backend 87/87 (185 total, matching the stated baseline exactly), typecheck clean,
production build clean, DB integrity (`PRAGMA integrity_check` → `ok`, `PRAGMA foreign_key_check`
→ no rows) and row counts unchanged (`Entity` 2, `User` 2, `Lead` 16, `Quotation` 4), dependency
tree consistent, production fixture/harness exclusion confirmed. No existing test was removed; no
new test was added this round beyond what FE-DS.3 already had, since no genuine integration gap
was found that an existing test didn't already cover.

### Remaining risks and limitations carried forward (unchanged by this sprint)

- Pipeline/weighted-forecast multi-currency aggregation (needs a backend change, `P0-R05`).
- Per-slice chart keyboard navigation (Recharts gives one tab stop for the whole chart).
- No live two-entity browser demonstration of the entity-switch guard (automated test only).
- No full WCAG-conformance audit; no automated accessibility-scanning tool installed.
- Full-resolution (1440×900+) screenshots and a complete initial-login timing breakdown, carried
  forward again — the browser-pane tooling available in this environment cannot currently produce
  them.
- Mobile/tablet responsive acceptance remains scheduled for FE-0.4.
- Role-specific manual authorization testing (a synthetic Sales-role user) remains scheduled for
  FE-0.3C.
- The documented shared-session cross-tab entity-context risk is unchanged and not resolved by
  this sprint's entity-isolation verification.

### Next sprint

FE-0.3B (Leads and Reminders) is the next planned sprint, using the now-closed design system and
its implementation guide. **Not started this round**, per the brief's explicit instruction to stop
for independent review before beginning it.

## FE-DS.4 — design standard documentation review round (2026-12-11)

Independent review of `FRONTEND_DESIGN_SYSTEM_STANDARD.md` scored it 91/100, approved in principle,
subject to documentation-only corrections (no application code changed):

- **Corrected a factual error**: the document had stated the theme is stored under
  `testron-one:theme`; the actual key, verified against `theme-context.tsx`'s `THEME_STORAGE_KEY`,
  is `testron.theme` (the sidebar's own key, `testron-one:sidebar-collapsed` in `shell.tsx`, uses a
  different naming convention — both are existing, unchanged, shipped keys; neither was renamed).
- **Corrected the route-level lazy-loading description** to name the actual architecture verified
  in `app/router.tsx`: `React.lazy()` + a shared `Suspense` boundary + a per-route
  `RouteErrorBoundary`, not a generic description.
- **Reconciled the icon stroke-width standard**: shipped application components use Lucide's
  default stroke width (2, left unset); a `strokeWidth={1.75}` convention exists only in dev-only,
  production-excluded prototype/demo pages and was never adopted into shipped code — the document
  now states this explicitly instead of asserting one unreconciled number.
- **No longer describes FE-DS.4 as independently closed** — corrected in this document, `CLAUDE.md`,
  and `BACKLOG.md`: FE-DS.4's verification work is done, but the design standard has had one review
  round (91/100) and awaits final independent acceptance before being called closed.
- **Expanded, not shrunk**: added a dedicated Kanban section (§7, previously folded into Tables),
  a new Business data presentation section (§15: currency, units, dates, zero-vs-unavailable,
  identifiers, audit history, permission-aware fields — explicitly retaining P0-R05), strengthened
  the entity-isolation section (§18) with backend-authorization, query-cancellation,
  no-placeholder-data, safe-mutation-during-switch requirements and an explicit P0-R01
  preservation statement, and strengthened the accessibility section (§14) with concrete contrast
  ratios (4.5:1 normal text, 3:1 large text, 3:1 essential non-text) while keeping the existing
  "not a conformance claim" statement. Clarified that minimalism must not become plainness —
  restrained shadow elevation is correct for interactive overlays (menus, dialogs, drawers, active
  cards), not just flat bordered surfaces. Confirmed and recorded TanStack Table as the planned
  (not installed, not yet approved) approach for a future advanced table.
- No application source file was changed. No new dependency was added. No backend/DB change was
  made. No new prototype was built. `CLAUDE.md`'s "Read first" list confirmed to already reference
  the standard as mandatory for all future frontend modules.

Revised `FRONTEND_DESIGN_SYSTEM_STANDARD.md` and the existing
`Testron-ONE-FE-DS-4-Final-Acceptance.zip` evidence package (repackaged with the corrected
document) are the deliverables for this round. Stopped for final independent acceptance; FE-0.3B
still has not started.

## FE-DS.4 — final independent acceptance (2026-12-11)

Final review accepted the design standard and FE-DS.4's verification work, subject to the owner's
acceptance of the documented limitations, with seven further documentation-only corrections (no
application code changed):

- **Cross-reference corrections**: entity-isolation references pointed at §20 (Testing and
  independent review) in several places; corrected to §18 (Entity and permission-aware
  presentation), the actual section. Dependency-approval references pointed at a nonexistent §22;
  corrected to §20. Two motion-token references pointed at §13 (Light/dark theme); corrected to
  §12 (Illustrations and motion).
- **TanStack Table status corrected**: the prior draft stated it was "not an installed
  dependency." Verified against the actual dependency tree this round: `@tanstack/react-table`
  (`^8.21.3`) **is** already present in `apps/web/package.json` and `package-lock.json` and
  resolves cleanly — it is installed but not yet used anywhere in `apps/web/src`. The document now
  states this precisely (installed-but-unused, first real use would not itself be a new-dependency
  event) rather than claiming it must still be added.
- **Icon accessibility clarified**: a decorative icon nested inside an icon-only button (e.g.
  `shell.tsx`'s sidebar-collapse/theme-toggle buttons) correctly carries `aria-hidden="true"` on
  the icon while the surrounding `<button>` carries the `aria-label` — the two are not in conflict,
  since the icon is decorative relative to the button, which is what needs the accessible name.
  Stated explicitly as the existing shipped pattern, not a new rule.
- **Entity-scoped query-key claim corrected**: the prior draft overstated that query-key scoping
  guarantees a cache miss on every entity switch. Corrected: it guarantees a different entity's
  data is never shown under the active entity's name, but TanStack Query's default `gcTime` means
  returning to a previously-visited entity within its cache lifetime can serve that entity's own
  previously-cached (and potentially stale) response before a background refetch completes — the
  dashboard's query sets no explicit `staleTime`/`gcTime` override, so this is actual current
  behaviour, not a hypothetical. Cache-key scoping is restated as not a security boundary (it never
  was claimed to be one, but the imprecision was corrected).
- **README reconciled**: the evidence package's `README.md` previously stated the design-standard
  copy inside the ZIP was "committed to the repository" (it was not, at the time) and implied
  FE-DS.4 closure prematurely. Corrected to mark that copy as superseded by the repository's actual
  file, and to describe the then-current (not final) state accurately.

### Final acceptance record

- Frontend regression: **98/98**. Backend security regression: **87/87**. Total: **185/185**.
- Entry JavaScript gzip: **148.48 KB**. Estimated initial-login JavaScript gzip: **~179.5 KB**
  (under the 200KB target).
- CSS raw: **46.33 KB** — accepted minor budget deviation (original target 45KB; gzip, the real
  transfer cost, is small at 8.94KB; no styling was removed to chase the raw number).
- **Current application design assessment: 87/100.** The original 90/100 independent-acceptance
  target for this sprint was **not** independently demonstrated and is **not** claimed as met.
- The design standard (`FRONTEND_DESIGN_SYSTEM_STANDARD.md`) is **approved for future module
  development**.
- FE-DS.4 as a whole is **accepted for continued local development — explicitly not a production
  deployment readiness determination.**

### Every previously documented risk and limitation is retained, unchanged by this acceptance

- `P0-R01` — shared-session, cross-tab `activeEntityId` behaviour: unresolved, not claimed resolved.
- `P0-R05` — multi-currency pipeline/forecast reporting: unresolved, carried into the planned CRM
  restructuring sprint.
- A full, automated WCAG-conformance accessibility audit has not been performed.
- Live authenticated two-entity browser verification has not been performed (automated test
  evidence only).
- Full-resolution (1440×900+) visual evidence has not been produced (a tooling constraint of this
  environment's browser pane, not an application defect).
- Detailed mobile/tablet acceptance remains scheduled for FE-0.4.
- Role-specific manual authorization testing (a synthetic Sales-role user) remains scheduled for
  FE-0.3C.
- **Newly recorded for FE-0.4's own review** (observed, not fixed, this sprint): at the narrow
  logical viewport width the available browser-pane tooling renders at, the dashboard's KPI card
  row showed horizontal overflow and a visually cramped presentation of the six KPI cards. This was
  observed while capturing the fixture-preview evidence screenshots; FE-0.4's responsive-acceptance
  pass should treat it as a known starting point to verify/address, not something this sprint fixed
  or claims is acceptable at that width.

### Documentation updated this round

`SESSION_HANDOVER.md` (this section), `DECISION_LOG.md`, `BACKLOG.md`, `FRONTEND_ARCHITECTURE_PLAN.md`,
`P0_RISK_REGISTER.md` (reviewed; no entry required a change — both `P0-R01` and `P0-R05` already
accurately reflect "unresolved, unchanged"), and `CLAUDE.md` (confirmed `FRONTEND_DESIGN_SYSTEM_STANDARD.md`
remains listed as mandatory "Read first" reference for all future frontend modules). No application
source file, package, backend, or database file changed.

### Git checkpoint

A single local commit, `FE-DS.4: Complete design system verification and establish frontend
implementation standards`, was created on top of `afe1201` — see `DECISION_LOG.md` for its hash.
All five prior checkpoints (`afe1201`, `7286bea`, `7d8812f`, `54aab36`, `d6e29b6`) are preserved;
none was amended. Only FE-DS.4's approved documentation (including the design standard and the
previously-outstanding `afe1201` decision-log line) was staged — no application source, dependency,
backend, database, or unrelated tooling file was included.

Stopped here, before FE-0.3B, per the final acceptance brief.

## CRM-01 — Master Requirements Consolidation and CRM Architecture Discovery (2026-12-12, Stage A in progress)

Project owner explicitly authorized a new discovery-and-documentation
phase, **CRM-01**, superseding the previous restriction against opening a
new discovery phase (this authorization does not authorize any
implementation). FE-0.3B legacy Leads reconstruction remains suspended.
Scope: the two combined briefs ("Customer-Centric CRM Business
Requirements and Architecture Discovery" and "Master Project Governance,
Requirements Traceability and Phase-Wise Implementation"), executed in
seven stages (A–G), discovery/documentation only — no application source,
schema, dependency, or database change; no commit before independent
review; checkpoint `2524e9c` (and all earlier checkpoints) preserved
unchanged.

**Stage A (repository and historical requirements inventory) — started.**
Produced [DOCUMENTATION_INDEX.md](DOCUMENTATION_INDEX.md): maps every
master document the brief requests to the existing authoritative file
that already serves that purpose (most of them — DECISION_LOG.md,
BACKLOG.md, SESSION_HANDOVER.md, P0_RISK_REGISTER.md, REQUIREMENTS_REGISTER.md
— already exist and are current), and records genuine gaps: no
MASTER_DEVELOPMENT_ROADMAP.md unifying CRM/Quotation/Inventory/
Manufacturing/Quality/Finance/Service/Reporting exists yet; no
REQUIREMENTS_TRACEABILITY_MATRIX.md exists; no unified requirement-ID
scheme exists outside REQ-ENT-01..09/REQ-AUTH-01; no formal BRD/PRD/SRS/
System-Architecture-Design/API-Specification/Development-Workflow
documents were located anywhere in this workspace (recorded as source
gaps, not invented).

**Stage B (current implementation assessment) — complete.** Produced
[IMPLEMENTATION_STATUS_REGISTER.md](IMPLEMENTATION_STATUS_REGISTER.md):
reconciles MODULES.md/BUSINESS_RULES.md/ENTITY_SECURITY_MODEL.md findings
with a fresh `apps/web/src` and `apps/api` directory check (no test
execution, no source edit). Key findings: (1) every backend-confirmed
business module (Leads, Quotations, Products, Users, Permissions,
Reminders, Reports) has **zero frontend today** except Dashboard, Login,
Profile and the shell; (2) `forgot-password-page.tsx` has no matching
test file, a small previously-unflagged gap; (3) a possible inconsistency
between CLAUDE.md's "87/87 backend" (the security-test suite) and
BACKLOG.md's separate "70+ backend test files... not reviewed" reference
— not resolved, flagged for the project owner or a dedicated follow-up.
No risk was resolved; all carried forward unchanged (P0-R01, P0-R04,
P0-R05, WCAG audit, FE-0.4, FE-0.3C, KPI overflow).

**Stage C (revised CRM architecture) — complete.** Produced
[CRM_TARGET_ARCHITECTURE.md](../02-architecture/CRM_TARGET_ARCHITECTURE.md):
designs Company/Branch/Address/Contact/Enquiry-Inbox/structured-requirements
on top of the unchanged `Entity`/`Lead`/`Quotation` foundation, applying
every latest owner-approved CRM policy (separate company masters per
entity, archive-only, Leads renamed to Orders in UI only, no historical
migration, Won-status-sufficient confirmation, PO evidence optional,
multiple independent quotations, upload-sufficient document gate).
Identified that "multiple independent quotations per lead" conflicts with
today's `Quotation` 1:1-with-`Lead` schema constraint and needs a real
schema change not attempted in CRM-01. Recorded four open decisions
(public-enquiry-route fate, independent-quotations schema change,
released-PDF immutability unverified, new Company-ID format) for
Stage D/E rather than resolving them here.

**Stage D (requirements traceability matrix) — complete.** Produced
[REQUIREMENTS_TRACEABILITY_MATRIX.md](REQUIREMENTS_TRACEABILITY_MATRIX.md):
unified ID scheme (REQ-FOUND-*, REQ-ENT-* kept unchanged, REQ-CRM-*,
REQ-ERP-*), reconciling REQUIREMENTS_REGISTER.md/DEFERRED_REQUIREMENTS.md/
FUTURE_MODULES.md/CRM_TARGET_ARCHITECTURE.md. Explicitly not exhaustive
below module granularity for the P1/P2 future-ERP tier, stated as such
rather than fabricating sub-requirements never approved at that detail.
REQ-CRM-11 (multiple independent quotations) and REQ-CRM-12 (immutable
PDFs) marked BLOCKED, not merely PLANNED, since they need an owner
schema-change approval and a verification gap closed, respectively.

**Stage E (phase-wise roadmap + acceptance gates) — complete.** Produced
[MASTER_DEVELOPMENT_ROADMAP.md](MASTER_DEVELOPMENT_ROADMAP.md) (six CRM
phases, CRM-P1..P6, dependency-ordered; future ERP tier sequencing
unchanged from the existing FUTURE_MODULES.md backbone) and
[PHASE_ACCEPTANCE_MATRIX.md](PHASE_ACCEPTANCE_MATRIX.md) (the governance
brief's 26-point gate as a reusable template, retroactively applied to
FE-DS.4 to confirm it matches real past practice — two items, #11 WCAG
audit and #13 live two-entity verification, correctly came back PARTIAL,
matching what was already documented at the time). CRM-P5 (independent
quotations) is marked BLOCKED in the roadmap pending an explicit owner
decision on the required schema change, not silently sequenced as if
routine.

**Stage F (permanent project governance) — complete.** Updated
[CLAUDE.md](../../CLAUDE.md): added a "CRM-01" section pointing to the
six Stage A–E documents (not restating their content, per the brief's
own documentation-efficiency instruction), removed the now-superseded
"Company-centric CRM changes (remain planned, not approved scope)"
blanket deferred-item line (CRM-01 itself now covers that explicitly,
with its own narrower restriction that implementation is still not
authorized), and added DOCUMENTATION_INDEX.md to "Read first." No
existing security restriction was removed.

**Stage G (reconciliation and consolidated review package) — complete.
CRM-01 discovery closed, stopped for independent review.**

**Reconciliation check performed:** cross-read CLAUDE.md's updated
deferred-items list against DEFERRED_REQUIREMENTS.md and
REQUIREMENTS_REGISTER.md — no contradiction found; "Company-centric CRM
changes (remain planned, not approved scope)" was removed from CLAUDE.md
only because CRM-01's own new section now states that more precisely
(designed, not approved for implementation), not because the policy
changed. No duplicate or conflicting requirement ID found across
REQUIREMENTS_TRACEABILITY_MATRIX.md, REQUIREMENTS_REGISTER.md,
DEFERRED_REQUIREMENTS.md, and FUTURE_MODULES.md.

**Consolidated archive produced:**
`Testron-ONE-CRM-Architecture-Final-Discovery.zip` (outside the git
working tree, in the session scratchpad — not committed, not containing
credentials, customer records, database files, or production backups).
Contains: DOCUMENTATION_INDEX.md, IMPLEMENTATION_STATUS_REGISTER.md,
CRM_TARGET_ARCHITECTURE.md, REQUIREMENTS_TRACEABILITY_MATRIX.md,
MASTER_DEVELOPMENT_ROADMAP.md, PHASE_ACCEPTANCE_MATRIX.md, and the
updated SESSION_HANDOVER.md, DECISION_LOG.md, CLAUDE.md, plus the
pre-existing BACKLOG.md, P0_RISK_REGISTER.md, REQUIREMENTS_REGISTER.md,
DEFERRED_REQUIREMENTS.md, FUTURE_MODULES.md for completeness.

**CRM-01 closure summary:**
- Files created: `docs/06-planning/DOCUMENTATION_INDEX.md`,
  `IMPLEMENTATION_STATUS_REGISTER.md`,
  `REQUIREMENTS_TRACEABILITY_MATRIX.md`, `MASTER_DEVELOPMENT_ROADMAP.md`,
  `PHASE_ACCEPTANCE_MATRIX.md`;
  `docs/02-architecture/CRM_TARGET_ARCHITECTURE.md`.
- Files modified: `CLAUDE.md`, `docs/06-planning/SESSION_HANDOVER.md`,
  `docs/06-planning/DECISION_LOG.md`.
- No application source, schema, dependency, or database file touched.
  No test suite executed. **No git commit made** — per CRM-01's explicit
  restriction, nothing is committed before independent review.
- Git working tree: 3 modified + 6 new files, all documentation;
  `git log -1` confirms HEAD is still `2524e9c`, unchanged.
- Outstanding risks: unchanged from before CRM-01 (P0-R01, P0-R04,
  P0-R05, no full WCAG audit, no live two-entity evidence, FE-0.4/FE-0.3C
  pending, narrow-viewport KPI overflow) — none resolved or worsened by
  this discovery phase.
- Outstanding owner decisions (new, from Stage C): (1) fate of today's
  direct-to-lead public-enquiry route vs. the new Enquiry Inbox; (2)
  approval for the breaking schema change REQ-CRM-11 (independent
  quotations) requires, currently BLOCKED; (3) verification of whether
  released quotation PDFs are already retained as static files
  (unconfirmed, not yet investigated); (4) the new permanent Company-ID
  format.
- Known register gap (from Stage B, unresolved): possible inconsistency
  between CLAUDE.md's "87/87 backend" (security-test suite) and
  BACKLOG.md's separate "70+ backend test files... not reviewed"
  reference — recorded, not resolved.

**Stopped here, per the CRM-01 authorization's §8, for independent
review and explicit implementation authorization before any CRM-P phase
or further ERP-tier work begins.**

## CRM-01 Independent Review Correction Round (2026-12-12)

Independent (ChatGPT) review of the Stage A–G closure package found
useful progress but did not accept the architecture for implementation,
raising 15 findings. Project owner authorized **one consolidated
correction round** (not a restart of Stages A–G). Full finding-by-
finding response: [REVIEW_RESPONSE_MATRIX.md](REVIEW_RESPONSE_MATRIX.md).

**Summary of what changed:**
- Clean-business-data interpretation corrected (no nullable/legacy
  compatibility fields needed; `Lead` retain+extend decision recorded).
- New [ENTITY_SECURITY_FOUNDATION.md](../04-standards/ENTITY_SECURITY_FOUNDATION.md):
  P0-R01/P0-R04 explicitly NOT treated as resolved by existing tests;
  request-bound entity-context design proposed and scheduled as a
  mandatory prerequisite (new roadmap phase CRM-P0-SEC) ahead of any
  Company Master write.
- [CRM_TARGET_ARCHITECTURE.md](../02-architecture/CRM_TARGET_ARCHITECTURE.md)
  substantially expanded: full Company Master model (tax registrations
  no longer a single field), resolved Enquiry Inbox routing direction
  (no bypass retained), complete mandatory-document architecture with
  TE-QF-001..005 mappings, full REQ-CRM-11 impact analysis (routes,
  numbering, PDF, dashboard, reporting), resolved immutable-PDF
  verification (released PDFs ARE persisted, via `LeadDocument` — source-
  confirmed in `submitQuotation.ts`), a new `SalesOrder`/Confirmed-Order
  design, a logical ER diagram, and a current→target API impact table.
- **New gap found during this round** (not previously documented): the
  generic document-delete route has no guard preventing deletion of a
  released quotation's PDF — recorded as REQ-CRM-12.1, added to
  BACKLOG.md, not fixed.
- New [DATABASE_INITIALIZATION_STRATEGY.md](../05-operations/DATABASE_INITIALIZATION_STRATEGY.md).
- [REQUIREMENTS_TRACEABILITY_MATRIX.md](REQUIREMENTS_TRACEABILITY_MATRIX.md):
  added granular REQ-CRM-01.x..REQ-CRM-15.x child requirements and new
  REQ-SEC-01..03; REQ-CRM-11/12 now explicitly distinguish approved
  requirement vs. proposed design vs. pending implementation
  authorization.
- [MASTER_DEVELOPMENT_ROADMAP.md](MASTER_DEVELOPMENT_ROADMAP.md):
  revised to an 11-phase sequence (CRM-P0-SEC through CRM-P10) with the
  security prerequisite, document-gate-before-workspace ordering, and
  administrative/master dependencies made explicit.
- [PHASE_ACCEPTANCE_MATRIX.md](PHASE_ACCEPTANCE_MATRIX.md): six-value
  result vocabulary (Passed/Failed/Partial/Not applicable/Historical
  evidence carried forward/Not verified) replacing the looser PASS/
  PARTIAL wording, plus a mandatory per-phase unresolved-risk assessment.
- [DOCUMENTATION_INDEX.md](DOCUMENTATION_INDEX.md) and
  [IMPLEMENTATION_STATUS_REGISTER.md](IMPLEMENTATION_STATUS_REGISTER.md):
  stale "does not exist" claims removed; public-enquiry route path
  corrected (`/api/public`, not `/api/public-enquiries`); backend
  test-case count verified by static grep at exactly 87 (matches
  CLAUDE.md's "87/87"); frontend count verified at 93 (close to but not
  exactly CLAUDE.md's "98" — recorded as an open, unresolved minor
  discrepancy, not forced to match); BACKLOG.md's "70+ backend test
  files" line corrected (no such files exist in this workspace; most
  likely a pre-recovery-codebase reference).
- CLAUDE.md: added a mandatory session-start protocol (8 steps) and an
  active-phase requirement checklist (5 steps) for any future CRM-P
  phase.

**Verification performed this round (static inspection only, no test
execution, no database query):** `apps/api/src/app.ts` route-mount
lines; `generateQuotationPdf.ts`/`submitQuotation.ts` source (resolves
item 7); `routes/leadWorkspace.ts`'s document-delete route (finds the
new gap); `grep -c "it("` against both test suites (resolves item 13's
count claims); `find` for any non-security `apps/api` test file
(confirms none exist, correcting BACKLOG.md).

**Explicitly not done:** no application source, schema, or database
change; no test executed; no git commit. HEAD confirmed still `2524e9c`.
A revised consolidated archive (file list below) was produced and this
document does not self-declare final independent acceptance — see
REVIEW_RESPONSE_MATRIX.md's closing section.

**Stopped here for a further independent review before any CRM-P phase
begins.**

## CRM-P0-SEC Phase-Start Summary (planning only, 2026-12-12)

Prepared per the second correction round's §15. **Planning only — CRM-P0-SEC
implementation is NOT authorized by this summary; it requires its own
explicit, subsequent authorization.**

**Exact requirements assigned:** REQ-SEC-01 (request-bound, server-validated
intended-entity architecture, applied uniformly to reads, lists, searches,
reports, previews, downloads, uploads, and mutations), REQ-SEC-02
(object-level authorization for existing-object reads and writes),
REQ-SEC-03 (atomic conditional write or transaction-scoped re-read for
entity/role-grant checks — specific mechanism, not generic re-validation).
Full text: REQUIREMENTS_TRACEABILITY_MATRIX.md's "NEW — Entity security
prerequisite" section; full design: ENTITY_SECURITY_FOUNDATION.md.

**Relevant existing source files:**
- `apps/api/src/middleware/requireEntity.ts` — reads session `activeEntityId`, the core pattern being replaced for writes/reads alike.
- `apps/api/src/lib/sessionUser.ts`, `apps/api/src/lib/sessionStore.ts` — session-scoped entity/grant storage.
- `apps/api/src/lib/leadAccess.ts` (`loadAccessibleLead`) — the existing safe fresh-query read pattern to generalize.
- `apps/api/src/lib/lastAdmin.ts` (`applyAdminTierChange`) — the proven atomic-conditional-write pattern (REQ-SEC-03 pattern 1).
- `apps/api/src/lib/leadOwnerReassign.ts`, `apps/api/src/lib/leadStatus.ts`, `apps/api/src/routes/users.ts` — the proven `prisma.$transaction` re-read pattern (REQ-SEC-03 pattern 2), from Sprint 0.2C.1.
- `apps/api/src/routes/quotationSheets.ts` — the one existing route (P0-004 fix) that already does per-request, non-session entity validation; the pattern to generalize, not a one-off.
- `apps/web/src/app/router.tsx`, `apps/web/src/context/` — frontend session/entity context, needs audit for query-key and form-capture consistency (ENTITY_SECURITY_FOUNDATION.md §3.2).
- `apps/api/security-tests/entityIsolation.test.ts`, `apps/api/security-tests/fixtures/personas.ts` — existing test infrastructure and methodology to extend for the required concurrent-request tests.

**Proposed request-bound entity design:** see ENTITY_SECURITY_FOUNDATION.md
in full. Summary: every entity-scoped request (not mutations alone)
carries an explicit `entityId`, re-validated fresh against the caller's
grants and the target entity's active status on every request; session
`activeEntityId` becomes a UI default only, never an authority.

**Authentication and authorization implications:** no change to the
email+password-only authentication model (REQ-AUTH-01, unaffected). Every
existing role/module/entity grant check is preserved; this design adds a
*consistency* requirement (explicit entity in the request) on top of the
existing grant checks, not a new grant model.

**Existing routes affected (by the generalization, not yet modified):**
every route currently reading `req.activeEntityId` from
`requireEntity` — `routes/leads.ts`, `routes/leadWorkspace.ts`,
`routes/quotations.ts`, `routes/products.ts`, `routes/reports.ts`,
`routes/dashboard.ts`, `routes/reminders.ts` — would each need an
explicit entity parameter added to their request contract. Not finalized
here (per the correction's §11, each phase needs its own detailed API
contract before implementation).

**Required tests:** the six explicit acceptance scenarios in
ENTITY_SECURITY_FOUNDATION.md §3.10 (missing/mismatched/unauthorized/
inactive entity context, revoked-permission-mid-request (concurrent),
cross-tab-stale-entity (concurrent)) — the two concurrent scenarios
require genuine concurrent-request tests, methodology matching the
proven P0-003 approach, not sequential approximations or source-review
claims alone.

**Expected changes (at implementation time, not now):** middleware
change generalizing `requireEntity` to validate an explicit per-request
entity value; a frontend audit and likely change to query-key
construction and form entity-capture across every entity-scoped screen;
new/extended security-test fixtures and cases; no schema change is
currently anticipated for this phase specifically (it is a request-
contract and middleware change, not a new table) — to be confirmed at
actual design time.

**Risks:** the frontend audit scope (§3.2) is explicitly unestimated and
could be larger than the backend middleware change; a concurrent-request
test suite for session/entity races is more complex to write reliably
than the existing sequential security tests (acknowledged in
ENTITY_SECURITY_FOUNDATION.md §3.9's note on timing-dependent tests);
generalizing every existing route's request contract risks a breaking
change to any already-accepted frontend caller (FE-DS.2C/FE-DS.3/FE-DS.4)
if not done with backward-compatible request handling during rollout —
not designed here.

**Acceptance criteria:** all six scenarios in §3.10 pass with genuine
concurrent-request evidence for the two concurrent cases; every existing
60+-case security-test suite continues passing unmodified (no regression
to P0-001..004/0.2C.1); the frontend audit's findings are documented even
if the fixes it identifies are not all completed in this phase; a filled
26-point phase-acceptance table (PHASE_ACCEPTANCE_MATRIX.md template)
including the mandatory per-phase unresolved-risk assessment, explicitly
addressing whether P0-R01/P0-R04 are now resolved or only partially
mitigated.

**This summary is planning only. CRM-P0-SEC implementation requires its
own explicit, subsequent owner authorization — not granted by this
document.**

## CRM-P0-SEC Implementation — Completion Report (2026-12-12, REVIEW_PENDING)

**Authorization:** owner's explicit CRM-P0-SEC implementation authorization, on top of HEAD
`9235cf4`. Preflight confirmed HEAD `9235cf4`, working tree clean except the expected
uncommitted phase-start summary, Node v24.18.0 / npm 11.16.0, isolated security-test DB
(`security.test.sqlite`, never touches `.env`'s `dev.local.sqlite`), and a real executed
baseline: **98/98 frontend, 87/87 backend security — the historical figures fully
reconciled this round**, not merely retained (previous rounds could not run the suites;
this phase did, and they match exactly).

**Exact files changed:**
- `apps/api/src/middleware/requireEntity.ts` — generalized to `resolveEntityContext()`, a
  reusable fresh-grant-check function, called by the existing `requireEntity` middleware with
  an optional explicit, request-bound `entityId` (query parameter only, every method). No
  explicit value → unchanged session-default behaviour (backward compatible with every
  existing frontend caller). An explicit value is validated with no silent fallback: missing/
  invalid/unauthorized/inactive is rejected outright.
- `apps/api/src/routes/leads.ts` — `POST /api/leads` now re-validates the actor's entity grant
  inside a `prisma.$transaction` immediately before the insert (REQ-SEC-03 / P0-R04), closing
  the window between the middleware's check and the write for this one route.
- `apps/api/security-tests/entityIsolation.test.ts` — new describe block 17 (8 cases): explicit
  valid/missing/invalid/unauthorized/inactive entity context, cross-tab same-session isolation,
  and a genuine concurrent-request test for the P0-R04 fix (grant revoked mid-request, race
  run for real with `Promise.all`, both possible outcomes asserted safe, run twice to confirm
  non-flaky).

**Security risks addressed:** the request-bound entity-context mechanism (REQ-SEC-01/02) is
now implemented and tested across all seven backend route files that mount `requireEntity`
(dashboard, leads + lead workspace, products, quotations, reminders, reports). One concrete,
tested instance of the P0-R04 atomic/transaction-scoped mechanism (REQ-SEC-03) exists.

**Security risks remaining (explicitly NOT resolved — see P0_RISK_REGISTER.md's matching
entry for full detail):**
1. The frontend was not migrated to send the new explicit `entityId` parameter. Today's real
   application traffic still relies entirely on the pre-existing session-default path; the new
   mechanism is implemented and tested but not yet exercised by the shipped UI.
2. The transaction-scoped re-check (P0-R04) was applied to one representative mutation (lead
   creation) only — quotations, products, reminders, and document upload/delete/download still
   have the middleware-check-then-later-write gap this phase set out to close generally.
3. `quotationSheets.ts` (already P0-004-compliant) and the `leadWorkspace.ts` document routes
   (automatically gained the new middleware mechanism via `leads.ts`'s shared `requireEntity`,
   but have no dedicated new test) were not otherwise touched.
4. No object-level cross-entity-linked-record audit was performed beyond what already existed.

**Route coverage:** dashboard, leads, lead workspace (documents/activities mounted on the same
router), products, quotations, reminders, reports — all gained the explicit-entity mechanism
automatically via the shared middleware generalization. Public/auth/admin routes were not
touched (out of scope, per the authorization's own classification rules).

**Working-tree status:** 4 files modified (`requireEntity.ts`, `leads.ts`,
`entityIsolation.test.ts`, this handover file), nothing staged, nothing committed. HEAD
remains `9235cf4`. No schema, dependency, or production/GCP change. CRM-P0-DB and Company
Master were not started.

**Stop condition honoured:** stopping here for independent review before any Git checkpoint,
per the authorization's explicit instruction. Review archive `Testron-ONE-CRM-P0-SEC-Review.zip`
delivered to the owner (implementation summary, full git diff, changed source/test files,
executed test/typecheck/build logs, risk assessment). No credentials, customer data, or
database files included.

## CRM-P0-SEC Completion Round — Independent Review Corrections (2026-12-12, REVIEW_PENDING)

Independent review of the first pass (archived as `Testron-ONE-CRM-P0-SEC-Review.zip`) found
it NOT acceptable for closure — "useful partial progress" but five specific defects. Each is
addressed below with the corrected code/test evidence; none is claimed self-accepted.

**Finding 1 — session fallback contradicted the acceptance criteria.** Fixed:
`middleware/requireEntity.ts` no longer has ANY fallback path for a business operation; an
explicit `entityId` is mandatory on every entity-scoped route. Session state
(`req.session.activeEntityId`) is now read only by `PATCH /api/auth/entity` and
`GET /api/auth/me`.

**Finding 2 — permissive `Number(raw)` coercion.** Fixed: `validateEntityIdParam()` requires
one unambiguous canonical positive-integer string (`^[1-9][0-9]*$` plus a safe-integer
bound), rejecting missing, empty/whitespace, negative, decimal, exponential, leading-zero,
leading-plus, out-of-range, array, and non-string input. Covered by a parameterized test
(`it.each`) with 9 malformed-input cases plus the missing/empty/duplicate cases.

**Finding 3 — frontend migration incorrectly deferred.** Fixed: `apps/web/src/api/
dashboard.ts` (`fetchDashboard` now takes a required `entityId`) and `apps/web/src/pages/
dashboard-page.tsx` (passes `session.activeEntityId`, the same value already in its query
key) migrated. Per IMPLEMENTATION_STATUS_REGISTER.md Section C, the dashboard is the only
business-data frontend consumer that exists in the editable application — every applicable
consumer is migrated, not a partial subset.

**Finding 4 — critical transaction-client defect (the most serious finding).** The first
pass's `resolveEntityContext(req, user.id, resolvedEntityId)` call, made inside a
`prisma.$transaction(async (tx) => {...})` callback, queried `prisma.userEntityAccess`
(the global client) internally — NOT `tx`. Being lexically inside the callback does not
make a query transaction-scoped; it was a separate, unprotected read racing independently
against any concurrent revocation. Fixed: `resolveEntityContext` now takes a `client`
parameter (`EntityAccessClient`, structurally compatible with both `PrismaClient` and
`Prisma.TransactionClient`); `routes/leads.ts` passes `tx` explicitly in both the create and
(newly added) update paths, so the grant re-read and the write are genuinely one transaction,
serialized by SQLite's single-writer lock against any concurrent revocation's own commit.

**Finding 5 — weak test assertions and non-deterministic concurrency evidence.** Fixed:
- Data-content assertions added (not status-code-only): dashboard/leads responses are
  checked for which lead IDs actually appear, not just HTTP 200.
- A genuine object-level mismatch case added: an actor holding BOTH entity grants
  (`superAdmin`), explicitly requesting the WRONG entity against a specific record, confirmed
  rejected/filtered — not merely "an unauthorized entity is rejected" (which the first pass
  already had) but specifically a dual-grant actor's per-record isolation.
- Deterministic concurrency replaces the sole `Promise.all` race: scenario A (revocation
  committed first, sequential, unambiguous — rejected, no row), scenario B (write committed
  first, sequential, unambiguous — preserved), scenario C (two genuinely concurrent authorized
  writes — both must complete safely with non-colliding lead numbers). Actor deactivation now
  goes through the real `PATCH /api/users/:id/active` endpoint, not a direct Prisma write.
  Entity-grant revocation still uses a direct Prisma write, documented as a genuine limitation
  (no dedicated HTTP endpoint exists for entity-grant revocation specifically in this
  application).

**Pre-existing test migration (not new coverage, but required for the removed fallback not
to break 36 previously-passing tests):** every describe-block-1-16 call site to an
entity-scoped business route now sends an explicit `entityId` — most via a new
`currentEntityId(agent)` helper that reads the agent's own current session state via
`/api/auth/me` (mirroring exactly what the migrated frontend does: capture the session's
current selection, send it explicitly), a few with a literal id where the test's whole point
is a specific entity (e.g. the just-revoked or just-deactivated one, where `/api/auth/me`
itself no longer reports a usable value). **Two tests were rewritten, not merely patched**
("SCENARIO A/B" and "SCENARIO C" in describe block 12b): their original premise — a shared
session's later switch determines which entity an earlier-prepared request lands under — no
longer exists architecturally once the fallback is removed; patching only the HTTP call while
keeping the old "must be rejected" assertion would have produced a passing test asserting
nothing real. They now assert the correct, intended property instead: an explicitly-bound
tab's request is honoured regardless of what a different tab did to the shared session
afterward — this is the actual delivered fix for P0-R01, now directly provable. One message
assertion was also corrected (`/revoked/i` → `/do not have access/i` in two now-architecturally-
honest cases): once a grant row is deleted outright, "revoked" and "never granted" are
genuinely indistinguishable from the server's point of view, so asserting a wording that
implies a distinction the system can no longer make would itself be dishonest test coverage.

**Finding on archive integrity (separate from the five numbered findings, also raised):** the
first pass's review archive captured `git-status.txt`/`git-diff-stat.txt` BEFORE the final
`DECISION_LOG.md` edit of that round, so it incorrectly showed `DECISION_LOG.md` as
unchanged. Acknowledged in DECISION_LOG.md's own new entry; this round's archive captures git
evidence LAST, after all documentation edits are complete.

**Executed evidence (not estimated):** 111/111 backend security (87 original + 24
new/corrected this round), 98/98 frontend (unchanged — no frontend business logic beyond the
one migrated consumer), clean TypeScript both apps, clean production frontend build, re-run
three times with no flakiness observed in the concurrency tests, `dev.local.sqlite` checksum
unchanged before/after (`eeaf0807f0bca1cb9a02e52da76a888c40a4254da8c8858f28c946802c17e92b`),
zero schema/dependency/production changes.

**Still explicitly NOT done (per ENTITY_SECURITY_FOUNDATION.md's route coverage matrix):**
the transaction-scoped re-check (Finding 4's fix) was extended to `POST`/`PATCH
/api/leads/:id` only. Lead delete/status/follow-up/activities/documents, all of
`products.ts`'s and `quotations.ts`'s mutations, and document upload still have only the
middleware-level (request-start) check — the same category of gap this phase exists to
close, not yet closed for those routes. A full fresh-mutation authorization audit (actor
activation/role/module permission/entity activation/membership/target-record/ownership/
linked-record/assigned-owner eligibility) was performed for the two routes actually changed,
not for the full list in the independent review's item 6.

**Working-tree status:** `requireEntity.ts`, `routes/leads.ts`, `entityIsolation.test.ts`,
`apps/web/src/api/dashboard.ts`, `apps/web/src/pages/dashboard-page.tsx` (source/test),
plus `DECISION_LOG.md`, `IMPLEMENTATION_STATUS_REGISTER.md`, `P0_RISK_REGISTER.md`,
`REQUIREMENTS_TRACEABILITY_MATRIX.md`, this file (docs). Nothing staged, nothing committed.
HEAD remains `9235cf4`. No schema, dependency, or production/GCP change. CRM-P0-DB and
Company Master not started, per restriction.

**Stop condition honoured:** stopping for independent review before any Git checkpoint.
Review archive `Testron-ONE-CRM-P0-SEC-Closure-Review.zip` prepared and delivered.

## CRM-P0-SEC — Remaining Implementation, SEC-A increment complete (2026-12-12)

Second independent review (after the Closure-Review archive) accepted the prior round's
corrections but did NOT accept closure, citing REQ-SEC-03 and the full phase-acceptance
checklist as still incomplete. The owner authorized completion in four increments:
SEC-A (reusable transaction-bound mutation authorization), SEC-B (remaining mutation routes),
SEC-C (document/quotation authorization), SEC-D (concurrency evidence + final acceptance).

**SEC-A: COMPLETE.** New file [lib/mutationAuthorization.ts](../../apps/api/src/lib/mutationAuthorization.ts):
`authorizeMutation` (actor active + role + entity grant/activation, all re-read through the
caller's own `tx`, never the global `prisma`), `authorizeLeadTarget` (target lead re-loaded
inside `tx` by id+entityId, object-level ownership re-checked against the freshly-re-read
actor — not a pre-transaction read), `authorizeOwnerCandidate` (assigned-owner eligibility,
tx-scoped). `requireEntity.ts`'s `EntityAccessClient` type is now exported so this module can
reuse `resolveEntityContext` with an injected client without duplicating its grant logic.

Applied fully to the three leads.ts mutation routes identified by the independent review's
specific line findings:
- **POST /api/leads**: assigned-owner eligibility (previously before the transaction) and the
  creation activity write (previously after the transaction) are now both inside the same
  transaction as the authorization re-check and the insert — all four are now one atomic unit.
- **PATCH /api/leads/:id**: the target lead is now re-loaded fresh inside the transaction via
  `authorizeLeadTarget` (previously trusted from a pre-transaction `loadVisibleLead` read);
  owner-reassignment eligibility is now re-checked inside the transaction via
  `authorizeOwnerCandidate` (previously checked before the transaction).
- **DELETE /api/leads/:id**: previously deleted the lead's files BEFORE the DB row, with only
  a pre-transaction authorization read — an unauthorized or stale-authorization attempt could
  have still deleted files. Now: DB delete happens first, inside a transaction running the full
  `authorizeMutation` + `authorizeLeadTarget` chain; `deleteLeadFiles` runs only after that
  transaction has actually committed.
- **GET /api/leads/:id**'s `leadOpen.upsert` side effect (flagged by the review) was assessed
  and intentionally left as-is, with a code comment explaining why: it is a viewer-own-record
  marker, already gated by the same `loadAccessibleLead` object-level check this read needs
  regardless, and wrapping it in its own authorization transaction would add overhead to every
  lead page view for a marker with no cross-entity or cross-owner effect.

Three new/revised tests added to `entityIsolation.test.ts`'s 17.2 describe block: an honestly-
labeled note distinguishing requireAuth's existing per-request freshness (already closes the
actor-role staleness window on its own, independent of this phase) from the transaction-scoped
fix; a genuine real-concurrent-HTTP test (reassignment vs. the candidate owner's own
deactivation, both outcomes asserted safe); and a sequential owner-deactivated-before-request
coverage test. **111 → 114 backend security tests, all passing, re-run three times with no
flakiness.** Backend TypeScript clean. HEAD unchanged at `9235cf4`; nothing committed.

**SEC-B, SEC-C, SEC-D (remaining), frontend security tests, and the final evidence package are
NOT yet done this round.** Precise resume point for the next session or increment:

- **SEC-B (not started):** apply the SAME `authorizeMutation`/target-check pattern used in
  leads.ts to: `PATCH /api/leads/:id/status`, `PATCH /api/leads/:id/follow-up`,
  `POST /api/leads/:id/activities`, `PATCH /api/leads/:id/activities/:activityId` (all in
  `routes/leadWorkspace.ts`); `POST /api/leads/import` (bulk — needs its own explicit
  per-row/partial-failure policy decision first, not a direct reuse of the single-record
  pattern); `POST /api/products`, `PATCH /api/products/:id`, `DELETE /api/products/:id` (in
  `routes/products.ts`). For each: add an `authorizeMutation` call (and a route-specific
  target-check analogous to `authorizeLeadTarget`, where the route is object-level) inside a
  `prisma.$transaction`, matching the leads.ts pattern exactly; add a route coverage matrix
  entry per route (existing authorization / required fresh authorization / mechanism /
  object-level constraints / tests / remaining limitation, per the review's own required
  columns); add at least one new test per route.
- **SEC-C (not started):** `routes/leadWorkspace.ts`'s document upload/delete, and
  `routes/quotations.ts`'s full lifecycle (start/outcome/copy-line-items/revision/draft/step/
  submit/preview). Inspect `quotationSheets.ts`'s actual PUT behaviour before correcting its
  route-matrix classification (the review specifically flagged "N/A" as likely wrong there —
  not yet re-verified this round). REQ-CRM-12.1 (released-PDF protection) remains a separate,
  still-open risk, unrelated to this phase, not to be implemented here.
- **SEC-D (remaining):** entity-membership-revocation-specific and module-permission-
  revocation-specific tests (distinct from the entity-deactivation and role-demotion tests
  already present) have not been added; no dedicated HTTP endpoint for entity-grant revocation
  exists, so that part would need either a documented direct-Prisma test (as entity
  deactivation already does) or a scope decision to add one — flag as a blocker if raised to a
  reviewer rather than silently using an unsafe bypass.
- **Frontend security tests (not started):** explicit entityId attachment, query-key/request
  agreement, entity-switch-during-in-flight-request, stale-response isolation, failed
  selection, and revoked-access handling tests for `dashboard-page.tsx` have not been written
  (the migration itself is done — see the prior completion entry above — but the review's
  item 7 asks for dedicated tests of that migration, not just the migration).
- **Documentation (partially done):** `ENTITY_SECURITY_FOUNDATION.md`'s historical-design
  section is now explicitly marked historical, and its leads.ts route-matrix rows reflect
  SEC-A. `quotationSheets.ts`'s classification has NOT been re-verified. The risk register's
  sequential-vs-concurrent test labeling was already accurate going into this round (no
  mislabeling found to correct).
- **Final evidence package** (`Testron-ONE-CRM-P0-SEC-Final-Acceptance-Review.zip`) has not
  been built — do not build it until SEC-B/C/D are far enough along that it would not simply
  repeat this same "partial, not closure" outcome a third time.

**Do not request phase closure until** every item in the independent review's own Section 10
checklist is actually true, not merely attempted. HEAD remains `9235cf4`.

## CRM-P0-SEC — SEC-B increment complete (2026-12-12)

**SEC-B: COMPLETE** for the routes the independent review explicitly listed (lead status/
follow-up/activities/import, products create/update/delete). Pattern: identical to SEC-A —
`authorizeMutation` (+ a route-specific target re-check, re-loaded inside `tx`) runs inside
the same transaction as the write.

- **`leadWorkspace.ts`**: `PATCH /:id/status`, `PATCH /:id/follow-up`, `POST /:id/activities`,
  `PATCH /:id/activities/:activityId` all now wrap their authorization re-check, the target
  lead's fresh re-load, and the actual write in one `prisma.$transaction`. The status route's
  transition-legality check (`allowedTransitions`) now runs against the lead's status as read
  INSIDE the transaction, not the pre-transaction read — a concurrent status change can no
  longer be raced past a stale `fromStatus`. Three library functions were extended to accept
  an optional transaction client, following the same pattern `recordActivity` already used:
  `transitionStatus` (lib/leadStatus.ts), `ensureDraftQuotation` (lib/quotationDraft.ts, called
  from inside `transitionStatus`), `rescheduleFollowUp` (lib/followUp.ts).
- **`leadImport.ts`**: the bulk `createMany` and a fresh `authorizeMutation` re-check now run
  inside one transaction, immediately before the insert — CSV parsing/per-row validation/
  duplicate-checking (which can take real wall-clock time for a large file) happens BEFORE
  the transaction, so the authorization re-check close to the actual write matters here more
  than for a single-record route. Partial-failure policy recorded explicitly in code comments:
  all-or-nothing (either every validated row inserts, or none do).
- **`products.ts`**: all three mutations (`POST /`, `PATCH /:id`, `DELETE /:id`) now use the
  same `authorizeMutation` + a new `authorizeProductTarget` helper (in
  `lib/mutationAuthorization.ts`, mirroring `authorizeLeadTarget`), inside one transaction.

New tests added (describe block 17.3): revocation-before-write for status, follow-up, and
activity-create (with explicit "no row/audit-log leaked" assertions, not just a status-code
check); a cross-entity object-level mismatch test for the status route; revocation-before-
insert for the CSV import path; revocation-before-create and a cross-entity-mismatch test for
products. Two routes (`PATCH /:id/activities/:activityId`, `DELETE /api/products/:id`) got the
same code-level fix but no DEDICATED new test this round — recorded as a minor, explicit gap
in ENTITY_SECURITY_FOUNDATION.md's route coverage matrix rather than glossed over.

**121/121 backend security tests passing** (up from 114), re-run three times with no
flakiness. 98/98 frontend unchanged. Backend and frontend TypeScript both clean. Frontend
production build clean. `dev.local.sqlite` checksum unchanged
(`eeaf0807f0bca1cb9a02e52da76a888c40a4254da8c8858f28c946802c17e92b`). HEAD remains `9235cf4`;
nothing committed.

**SEC-B remaining scope not covered this increment:** the independent review's SEC-B list
also mentioned "other applicable existing mutation routes" and entity/user administration
paths under the existing P0-R04 risk definition (`routes/users.ts`, `routes/entities.ts`) —
these were NOT reviewed or changed this increment; they were out of the specific route list
this session had budget to complete. SEC-C (documents/quotations) and the remaining SEC-D
items (frontend tests, entity-membership/module-permission-revocation-specific tests) are
still not started — see the prior SEC-A handover entry above for their precise resume points,
which are unchanged by this increment.

## CRM-P0-SEC — SEC-C increment complete (2026-12-12)

SEC-C (documents + quotation lifecycle authorization) is complete for the routes the
independent review's SEC-C item named, following the same transaction-bound pattern SEC-A/B
established. New helper: `authorizeQuotationTarget(tx, leadId, actor, entityId)` in
`lib/mutationAuthorization.ts` — re-loads the lead (via `authorizeLeadTarget`) and its
quotation fresh inside `tx`, throwing 404 if either is missing.

**Documents (`routes/leadWorkspace.ts`, `lib/documents.ts`):**
- `POST /:id/documents`: a fresh `authorizeMutation` + `authorizeLeadTarget` re-check now runs
  in its own short transaction immediately before `storeQuoteDocument`'s write — deliberately
  NOT wrapped around the write itself, because the slow filesystem write must not hold a DB
  write lock. A small gap remains between that check's transaction committing and
  `storeQuoteDocument`'s own create committing; narrower than the original gap (which spanned
  the entire multipart upload) but not provably zero — documented as such, not claimed fully
  closed. `storeQuoteDocument` also gained an optional transaction-client parameter for future
  use (mirrors `recordActivity`'s pattern), though this specific route does not currently pass
  one to it.
- `DELETE /:id/documents/:documentId`: `deleteLeadDocument` rewritten to take an `authorize`
  callback — authorization re-check, document lookup, DB delete, and the activity record now
  all run inside one transaction; the filesystem unlink runs only AFTER that transaction
  commits (mirrors the `DELETE /api/leads/:id` ordering fix from SEC-A/C). The one existing
  internal caller (`submitQuotation.ts`'s rollback-on-failure path) passes a no-op `authorize`,
  documented in code as safe because it is an internal rollback of a document this same
  request's own, already-authorized flow just created — not a caller-facing route.

**Quotation lifecycle (`lib/quotationWizard.ts`, `lib/createQuotationRevision.ts`,
`lib/quotationOutcome.ts`, `lib/copyQuotationLineItems.ts`, `lib/quotationWizardSheetSave.ts`):**
- `startQuotation`, `saveQuotationWizardStep`, `autosaveQuotationDraft` (all in
  `quotationWizard.ts`): each rewritten so the authorization re-check and the actual write run
  inside one transaction, re-loaded fresh via `authorizeMutation`/`authorizeQuotationTarget`
  rather than trusting the pre-transaction read kept only for a clean early 404/403. Body
  parsing/validation that reads no protected state (layout lookup, entity-issuance-rule checks)
  stays outside the transaction. `applySheetStepSave` (`quotationWizardSheetSave.ts`) extended
  to accept an optional transaction client; `ensureDraftQuotation`/`transitionStatus` (already
  transaction-capable from SEC-A/B) are called with the route's own `tx`.
- `createQuotationRevision` (`lib/createQuotationRevision.ts`): rewritten to take a new
  required `activeEntityId` parameter and wrap its final write (`bumpReleasedQuote` + the
  conditional status transition) in a transaction with a fresh `authorizeMutation` +
  `authorizeQuotationTarget` re-check; also rejects with 409 if the quotation's id/revision
  changed since the pre-transaction read. Both call sites (`routes/quotations.ts`'s
  `POST /:leadId/revision`, `quotationOutcome.ts`'s `requote` branch) updated to pass
  `activeEntityId`.
- `quotationOutcome.ts`: the `follow_up` and `accepted`/`rejected` branches' existing
  `$transaction` calls now re-check authorization fresh, inside the same transaction, before
  their writes.
- `copyQuotationLineItems.ts`: touches two distinct leads (target + source), which
  `authorizeLeadTarget`'s single-lead shape does not fit — both leads are re-checked explicitly,
  inline, inside the transaction, against the same freshly-resolved `entityId`, before the
  line-item delete/insert/recompute.
- `submitQuotation.ts`'s `finalizeSubmitRelease` was inspected and found ALREADY
  transaction-bound with its own fresh re-check (a pre-existing Sprint 0.2E.3 fix, not newly
  added this round) — verified, not duplicated.

**Verified, not changed:** `previewQuotationPdf`/`previewQuotationHtml` confirmed (by grepping
for `prisma.*.create/update/delete/upsert`) to perform no DB writes — genuinely read-only, not
assumed. `routes/quotationSheets.ts`'s `PUT /layout` classification corrected from an unverified
"N/A" to a verified one: its `QuotationWizardLayout` Prisma model is a single global singleton
row with no `entityId` column at all, so there is no entity dimension for a mutation-
authorization re-check to protect — confirmed against the actual schema, not assumed.

**Tests:** new describe block 17.4 in `entityIsolation.test.ts` — revocation-before-write tests
for document upload, document delete, and copy-line-items (the last includes an explicit
line-item-count-unchanged assertion and is a genuine regression test: it fails if the fresh
re-check is removed). Backend security suite: **124/124 passing** (up from 121), re-run three
consecutive times with no flakiness. `startQuotation`, `saveQuotationWizardStep`,
`autosaveQuotationDraft`, `createQuotationRevision`, and the `quotationOutcome.ts` branches were
NOT given dedicated new revocation tests this round (documented honestly as gaps in the route
coverage matrix, not silently omitted) — they share the identical `authorizeMutation`/
`authorizeQuotationTarget` pattern already exercised by the document and copy-line-items tests,
but each route's own test would still be needed for complete per-route coverage.

**Verification:** `npx tsc --noEmit` clean for both `apps/api` and `apps/web`. Frontend suite
**98/98** passing, production build clean (`dist/` removed after check). `dev.local.sqlite`
checksum unchanged
(`eeaf0807f0bca1cb9a02e52da76a888c40a4254da8c8858f28c946802c17e92b`). `git status --short` /
`git diff --check` clean (benign CRLF warnings only). HEAD remains `9235cf4`; nothing committed.

**SEC-C remaining scope / known limitations, not covered this increment:**
- `routes/users.ts`/`routes/entities.ts` administration paths (named in SEC-B's own text, still
  unreviewed — carried forward unchanged from the SEC-B handover entry).
- Dedicated new revocation tests for `startQuotation`, `saveQuotationWizardStep`,
  `autosaveQuotationDraft`, `createQuotationRevision`'s own route, and both `quotationOutcome.ts`
  branches — code fix applied, test not yet written per-route (see Tests section above).
- The document-upload route's narrowed-but-not-zero gap between its authorization check and
  `storeQuoteDocument`'s write (see Documents section above) — a known, documented limitation,
  not a newly discovered one requiring further SEC-C work, but not claimed fully closed either.
- REQ-CRM-12.1 (released-PDF protection) remains a separate, carried-forward risk, unrelated to
  this phase's scope.
- SEC-D's remaining items (frontend security tests; dedicated entity-membership-revocation-
  specific and module-permission-revocation-specific tests distinct from the entity-deactivation
  and role-demotion tests already present) are NOT started — unchanged from the SEC-A handover's
  resume points.
- The final evidence package
  (`Testron-ONE-CRM-P0-SEC-Final-Acceptance-Review.zip`) should NOT be built yet — SEC-D and the
  frontend-integration items are still outstanding, and building it now would only repeat a
  "partial, not closure" outcome.

## CRM-P0-SEC — SEC-D increment complete (2026-12-12)

SEC-D (deterministic/concurrent evidence, admin-route review, frontend integration tests) is
complete for the scope budget allowed this round.

**Admin-route review (`routes/users.ts`, `routes/entities.ts`) — the SEC-B gap flagged in the
prior handover entry:** both files were reviewed. Finding: `PATCH /api/users/:id/active`,
`PATCH /api/users/:id`, and `PATCH /api/entities/:id` already had an equivalent, pre-existing
fresh-recheck pattern (`assertActorStillAuthorized(tx, ...)`, Sprint 0.2E.3/0.2E.3A) — verified,
not duplicated. `POST /api/users` and `POST /api/entities` did NOT have it and were fixed for
consistency with their own sibling routes: both now wrap their create + provisioning steps in a
transaction with a fresh `assertActorStillAuthorized` re-check. Documented honestly in
ENTITY_SECURITY_FOUNDATION.md's new "Non-entity-scoped administration routes" section: for
these two specific routes, the fix does not close a provable TOCTOU gap distinct from what
`requireAuth`'s own fresh-per-request read already closes (same class as the SEC-A
role-demotion "note" finding) — it was made for consistency and correctness, not presented as
new proof.

**New deterministic test — module-permission revocation (SEC-D's explicitly named gap):** a
new test in describe block 17.2 revokes adminIndia's "quotations" module grant directly (no
dedicated HTTP endpoint exists for revoking a single module grant — same documented-limitation
class as the entity-deactivation test beside it), then confirms `requireModule`'s own
fresh-per-request grant lookup (verified in code: `middleware/requireModule.ts` queries
`userModuleGrant` on every request, never cached) rejects the request at the middleware layer,
before the route handler or the mutation-authorization transaction ever runs — closing the
specific "module-permission-revocation-specific test, distinct from the entity-grant and
role-demotion cases" gap the brief named. Entity-membership revocation, actor deactivation,
role demotion, entity deactivation, owner reassignment and assigned-owner-eligibility changes
were already covered by the existing describe-17.2/17.3/17.4 tests from prior increments —
re-verified present, not re-added.

**Frontend integration tests (item 7 of the original brief):** two new tests added to
`dashboard-page.test.tsx` (the only entity-scoped frontend consumer that exists today — the
other business modules have zero frontend per the CRM-01 discovery findings, so there is
nothing else to add this kind of test to):
- Explicit `entityId` attachment: asserts every dashboard fetch's query string carries the
  session's own captured `activeEntityId`, never omitted.
- Stale-response isolation: a slow in-flight request for the PREVIOUS entity, engineered to
  resolve only AFTER a switch to a new entity has already completed and displayed its own
  figures, is confirmed to never overwrite what is on screen — proven via the existing
  entity-tagged `queryKey` (`["dashboard", activeEntityId]`) design, not a new mechanism.

Already covered by prior-round tests, re-verified rather than re-added: successful entity
switch clearing cross-entity cache (`session-context.test.tsx`), a rejected switch leaving the
current selection unchanged / no silent reassignment (`entity-selector.test.tsx`),
query-key/request agreement (the existing entity-switch re-fetch test in
`dashboard-page.test.tsx`). Revoked-access handling during an active session is covered at the
backend level (describe 17's revocation tests) — no additional frontend-only test was added
for this, since the frontend has no module-specific revoked-access UI state beyond what the
existing 403-handling test already covers.

**Tests:** backend security suite **125/125 passing** (up from 124). Frontend suite
**100/100 passing** (up from 98).

**Verification:** `npx tsc --noEmit` clean for both `apps/api` and `apps/web`. Production
build clean (`dist/` removed after check). `dev.local.sqlite` checksum unchanged
(`eeaf0807f0bca1cb9a02e52da76a888c40a4254da8c8858f28c946802c17e92b`). `git status --short` /
`git diff --check` clean (benign CRLF warnings only). HEAD remains `9235cf4`; nothing
committed.

**SEC-D remaining scope / known limitations, not covered this increment:**
- Entity-membership-revocation and role-revocation tests already existed from prior increments
  and were re-verified, not re-written from scratch per SEC-D's literal wording — no new gap
  found there, so no further test was added beyond the module-permission one above.
- `routes/users.ts`/`routes/entities.ts`'s own remaining routes (list/get/the already-protected
  PATCH routes) were reviewed read-only and found adequate; no further changes made.
- The document-upload route's narrowed-but-not-zero gap (documented in the SEC-C handover entry
  above) remains unresolved — out of SEC-D's own scope, carried forward unchanged.
- REQ-CRM-12.1 (released-PDF protection) remains a separate, carried-forward risk.
- Dedicated new revocation tests for `startQuotation`, `saveQuotationWizardStep`,
  `autosaveQuotationDraft`, `createQuotationRevision`'s own route, and both
  `quotationOutcome.ts` branches (flagged in the SEC-C handover entry) are still not written
  per-route — this was not SEC-D's own named scope, so it was not picked up incidentally.
- No full WCAG audit, no live two-entity authenticated manual verification session, and
  FE-0.4/FE-0.3C remain pending — unrelated to CRM-P0-SEC, carried forward from FE-DS.4.

**Final acceptance status:** all four authorized increments (SEC-A, SEC-B, SEC-C, SEC-D) as
the independent review scoped them are now complete. The items listed immediately above are
known, honestly-recorded remaining limitations, not a discovered blocker requiring a stop-and-
present per item 10's "genuine blocker" criteria — none of them is a case where existing
infrastructure is insufficient or further authorization is needed; they are smaller,
non-blocking gaps (missing per-route tests for an already-applied fix; a narrowed-but-
nonzero filesystem-write race; pre-existing out-of-scope risks). Whether these residual items
meet item 10's closure bar is an independent-review judgment call, not this session's to make;
the final evidence package has still NOT been built, consistent with "do not request closure"
until that review happens.

## CRM-P0-SEC final targeted verification (2026-12-12)

Per the owner's "CRM-P0-SEC — Final Verification and Evidence Package" instructions, addressed
all eight numbered items before building the evidence package. Full detail:
[CRM_P0_SEC_FINAL_VERIFICATION_REPORT.md](CRM_P0_SEC_FINAL_VERIFICATION_REPORT.md). Summary:

- **Item 1 (document-upload atomicity): CLOSED.** `storeQuoteDocument` now runs fresh
  authorization and the DB create/activity-record inside one transaction, with the just-written
  file deleted on rejection — closing the gap the completion report had honestly flagged as
  unresolved. One remaining, explicitly-documented limitation: the file write itself cannot be
  inside the transaction (slow I/O must not hold a SQLite write lock), but the written file is
  inert (random name, no DB reference) until that transaction commits.
- **Item 2 (module-permission revocation): STRENGTHENED.** `authorizeMutation` gained an actual
  `requiredModule` re-check through the transaction client — it previously claimed this in its
  doc comment without doing it. Rolled out to every existing call site. New service-level
  deterministic test calls the helper directly (bypassing HTTP/middleware) to prove this.
- **Item 3 (quotation sheet layout): DISPOSITION RECORDED, no schema change.** Confirmed by
  reading the schema that `QuotationWizardLayout` is a genuine singleton (`id @default(1)`, no
  `entityId`), used identically by both entities by design. Existing role + module checks
  (both fresh-per-request) are sufficient; no entity dimension exists for this resource.
- **Item 4 (outstanding route tests): COMPLETE.** Added activity-modification and
  product-deletion revocation tests. Confirmed by source inspection that the six remaining
  quotation routes/branches all use the identical shared mechanism.
- **Item 5 (authorization chain audit): COMPLETE, no false claims found** beyond the one
  corrected in item 2.
- **Item 6:** evidence archive built — see the report for the full checklist (typecheck/test/
  build/DB-integrity results: 128/128 backend security, 100/100 frontend, clean builds, clean
  `git diff --check`, DB integrity/FK checks clean). Honest limitation noted: no "before"
  checksum of `dev.local.sqlite` existed to compare against.
- **Item 7:** P0-R01/P0-R04 NOT self-declared resolved (this pass did not touch session/entity-
  context code). All other carried-forward risks preserved unchanged.
- **Item 8:** no new dependency, no schema change, no DB reset, no production/GCP access, no
  new business module, no git remote/push, **no git commit** — HEAD remains `9235cf4`.

Total regression after this pass: 128 backend security + 100 frontend = 228 (was 225). Stopped
for independent ChatGPT review and the owner's explicit commit authorization.

## CRM-P0-SEC final source-review corrections (2026-12-12, same day, following round)

The independent review returned eight targeted source-level corrections on the above pass. All
addressed — full detail in
[CRM_P0_SEC_FINAL_CORRECTIONS_RESPONSE_MATRIX.md](CRM_P0_SEC_FINAL_CORRECTIONS_RESPONSE_MATRIX.md),
risk framing corrected in [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md). Highlights:

- `submitQuotation.ts`'s entire pipeline (draft save, documentContent save, document storage,
  release+snapshot) now re-authorizes fresh at each real persistence boundary, with optimistic
  concurrency against the quotation's `updatedAt` guarding the slow PDF-generation gap.
- New `authorizeGlobalMutation` helper for genuinely global resources (no entity dimension);
  applied to the quotation-sheet layout route and to Users admin routes (replacing the narrower
  `assertActorStillAuthorized`, adding a module-grant re-check).
- **A real, previously undetected bug was found and fixed:** Lead deletion's file cleanup
  queried `LeadDocument` by `leadId` AFTER the cascade-delete had already removed those rows —
  every deleted lead's uploaded files were silently orphaned on disk. Fixed by capturing paths
  inside the transaction before the delete.
- Two weak tests corrected: the module-revocation service-level test used a non-existent
  `Activity` field (so it could pass on an unrelated validation error) and now asserts the
  specific error; the upload-cleanup test revoked the grant before sending the HTTP request (so
  it never exercised the cleanup code) and is now retitled as request-entry-only coverage, with
  a new real service-level test added alongside it.
- Issuing-entity eligibility now re-checked fresh at the write boundary in `startQuotation`,
  `saveQuotationWizardStep`, and `submitQuotation`'s own steps, not only before the transaction.
- Corrected framing: P0-R04 is this phase's actual central subject (mitigation broadened, not
  newly "resolved"); P0-R01 genuinely untouched by this round. `.claude/launch.json`'s `dev-api`
  entry confirmed as unrelated owner tooling, preserved but flagged out of any security commit.

133/133 backend security (up from 128) + 100/100 frontend = 233. Clean typecheck/build/
`git diff --check`/DB integrity on both ends. Genuine before/after `dev.local.sqlite` checksums
captured this round (identical — this session's test runs never touch it). HEAD remains
`9235cf4`. Nothing committed. Stopped again for independent review.

## CRM-P0-SEC round-3 minimal corrections (2026-12-12, same day, third round)

A second independent inspection accepted round 2's results in full and returned four further
targeted corrections — detail in
[CRM_P0_SEC_FINAL_CORRECTIONS_RESPONSE_MATRIX.md](CRM_P0_SEC_FINAL_CORRECTIONS_RESPONSE_MATRIX.md)'s
"Round 3" section, risk framing in [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md). Highlights:

- **Critical, self-inflicted gap in round 2's own fix found and removed:** `submitQuotation.ts`'s
  failure-cleanup path still unconditionally called `deleteQuotationRevisionSnapshot(leadId,
  revision)`, even though the snapshot freeze now runs inside `finalizeSubmitRelease`'s own
  transaction and rolls back automatically on failure — the call was not only redundant but
  dangerous, since `(leadId, revision)` doesn't identify one submission attempt's own snapshot;
  a losing attempt in a real concurrent double-submission could delete a winning attempt's
  just-committed snapshot. Removed (confirmed as its only caller codebase-wide). New regression
  test runs two real, concurrent `submitQuotation()` calls on the same quotation and confirms
  the winner's snapshot survives and only the loser's own document is cleaned up.
- Issuing-entity re-checks extended to the documentContent-save and document-storage steps of
  `submitQuotation.ts` (previously only draft-save and release had them); `loadIssuableEntities`
  gained a missing `entity.active` filter on its ordinary-user path, matching the super_admin
  path — a user's grant on a deactivated entity no longer counts as issuable.
- `users.ts`'s three admin routes now explicitly handle `MutationAuthorizationError` in their
  catch blocks (previously unhandled there despite `authorizeGlobalMutation` throwing it).

136/136 backend security (up from 133) + 100/100 frontend = 236. Clean typecheck/build/
`git diff --check`/DB integrity on both ends. Before/after `dev.local.sqlite` checksums
identical. HEAD remains `9235cf4`. Nothing committed. Stopped again for independent review.

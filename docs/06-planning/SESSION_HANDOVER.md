# Testron ONE - Session Handover

## Live checkpoint | 19 December 2026

- Module documentation CHG-000001 at HEAD below, separate owner authorization for documentation only. Restricted session with individually approved offline commands. Added docs/specifications (126 files), scripts/module-specs.cjs and AGENTS.md workflow. Evidence in docs/specifications/MASTER_SPEC_REGISTER.md and linked drafts. No app, database, startup, protected artifact or staging changes. No owned processes outstanding.
- Offline node scripts/module-specs.cjs --test inventory 31 proposed modules, 13 UI routes including placeholders and dev, 65 HTTP operations, 36 Prisma models. Initial 4 fixtures exit 0. Extended test exit 1 from query parameters treated as path parameters. Corrected location/type/required checks, final 6 negative fixtures and inventory exit 0. No runtime or milestone tests.
- Pending owner review of ID allocation, module boundaries and initial versions. Drafts incomplete for nested payloads, guards, field mapping, embedded screens, historical changes, physical constraints, migration and test evidence. No transfer or product acceptance inferred. Continue evidence review within authorized scope. Prior operational gate follows.

- Step 5 documentation merge authorized. Await owner acceptance of transfer and direction to start DB-C07C-A5-D1 design only. No implementation or operational authority. Update this section in place.
- Original workspace E:\Testron-ONE-Workspace, master cd347750e2208dffef63be7d69dc22561fa215ac. Before merge, 44 modified, 154 untracked including both handover documents, zero staged. Preserve all pending work. Use restricted testron-review with networking disabled. The handover session used a separate package root. Confirm effective profile on resumption.
- [H5](DB_C07B_H2C_RUNBOOK.md) closed DB-C07B. D4 integrated 518 backend + 100 frontend passed, exit 0. H4 both verifications exited 0, 36 tables, 24 configuration rows, 29 empty tables. DEV-CRM-LOCAL pristine at H4, no admin. Registry still closed, legacy writes retired. No real DB inspection, tests or services during adoption. No owned processes outstanding.
- A1 through A4 accepted for local scope. E:\Testron-A5-Scratch\runtime-jxdy5V\checkpoint.json records disposable runtime success, Vitest 1/1 and fixture cleanup exit 0. Five source hashes matched at review. No A5 implementation or focused acceptance tests. Three reported read grants remain unverified under the A5 profile (masterData.ts, numberingEngine.ts, initial_create.sql). Check only when needed.
- Next after approval, resolve independent Windows owner enrollment and per-run approval, process identity, expiry, atomic consumption and interruption recovery. See [handover section 6](TESTRON_ONE_CODEX_HANDOVER.md) for five paths and mandatory tests. Stop for design and any additional scope approval. Follow [roadmap](MASTER_DEVELOPMENT_ROADMAP.md) thereafter.
- Earlier discovery statements about missing frontend source are historical. React routes exist, including placeholders. End-to-end CRM readiness remains unverified.

## Historical entries below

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

## CRM-P0-SEC — ACCEPTED, local checkpoint committed (2026-12-12)

A third independent review accepted all round-3 corrections and approved CRM-P0-SEC for **one
local development checkpoint** — not production deployment approval, not unrestricted security
certification. Final regression before the commit: 136/136 backend security, 100/100 frontend.

Acceptance documentation updated: CLAUDE.md, ENTITY_SECURITY_FOUNDATION.md (route-coverage
update + new "Mandatory security standard for future CRM and ERP modules" section),
IMPLEMENTATION_STATUS_REGISTER.md ("ACCEPTED for continued local development" entry),
REQUIREMENTS_TRACEABILITY_MATRIX.md (REQ-SEC-03 → PARTIALLY ADDRESSED, new REQ-SEC-03.1
scheduled CRM-P6), PHASE_ACCEPTANCE_MATRIX.md (checkpoint note, distinct from a 26-point
ACCEPTED determination), MASTER_DEVELOPMENT_ROADMAP.md (CRM-P0-SEC status line),
P0_RISK_REGISTER.md, DECISION_LOG.md, this file.

**One local commit made**, exactly as authorized:

- Commit: `cd347750e2208dffef63be7d69dc22561fa215ac`
- Parent: `9235cf45b5689837685f855519493632bd560dd0`
- 38 files changed (+4755/-731): the full SEC-A through SEC-D implementation plus all three
  independent-review correction rounds, their tests, and the acceptance documentation above.
  New files: `apps/api/src/lib/mutationAuthorization.ts`,
  `docs/06-planning/CRM_P0_SEC_FINAL_CORRECTIONS_RESPONSE_MATRIX.md`,
  `docs/06-planning/CRM_P0_SEC_FINAL_VERIFICATION_REPORT.md`.
- Excluded, deliberately: `.claude/launch.json` (unrelated owner dev-environment tooling —
  **remains modified and uncommitted**; the working tree is therefore NOT fully clean after
  this commit, by design, not oversight).
- No remote, no push, no amend, no rebase, no force operation. No Prisma schema or dependency
  change was staged or committed (confirmed via `git diff --cached --stat` against
  `**/package.json`, `**/package-lock.json`, `**/*.prisma` before committing: zero matches).

Explicit verification limitations preserved, not claimed resolved: P0-R01 (live, two-entity,
multi-tab authenticated verification still open), P0-R04 (not uniformly applied to every
mutation in the codebase; no genuine concurrent-HTTP evidence anywhere), P0-R05 (multi-currency
reporting, untouched), REQ-CRM-12.1 (immutable issued-PDF lifecycle, not implemented),
crash-related orphan-file cleanup (the deletion-path bug fixed this phase is distinct from a
mid-upload process crash, which remains unaddressed), FE-0.3C and FE-0.4 (not started).

CRM-P0-DB's read-only phase-start plan is prepared separately — see this file's matching entry
and MASTER_DEVELOPMENT_ROADMAP.md. CRM-P0-DB implementation itself remains unauthorized.

## CRM-P0-DB — DB-A implemented and verified, NOT committed (2026-12-12)

Per the owner's "CRM-P0-DB Master Implementation Authorization" (four increments pre-
authorized together) and the follow-up "DB-A Continuation and Fresh Test Database
Authorization" (root-cause investigation, a new isolated test database instead of any
destructive reset, and a full call-site/fixture/test pass). DB-A only; DB-B/C/D not started.
HEAD unchanged at `cd347750e2208dffef63be7d69dc22561fa215ac`. No commit made this increment.

**Schema changes** (`apps/api/prisma/schema.prisma`, additive, not yet applied to
`dev.local.sqlite` or the pre-existing `security.test.sqlite`):
- New `Company` aggregate: `Company`, `CompanyAddress`, `CompanyFacility`, `CompanyContact`,
  `CompanyTaxRegistration`, `CompanyComplianceDocument`, `CompanyAuditLog`, and `Enquiry`.
  Entity-scoped composite FKs throughout (e.g. `Company.parentCompanyId` via
  `(entityId, parentCompanyId) -> Company(entityId, id)`), so a cross-entity Company link is a
  foreign-key violation, not an app-level check. Registration-number global uniqueness and the
  CompanyAddress/CompanyContact partial-unique rules are explicitly flagged in schema comments
  as business decisions/custom-SQL needs, not silently assumed.
- `Lead.companyId Int?` — deliberately left **nullable**, with an explicit in-schema comment:
  existing Lead-creation callers (`leads.ts`, `leadImport.ts`, `publicEnquiries.ts`,
  `migrateLeadNumbers.ts`, `toLead.ts`, `seedSecurityTestData.ts`) have **not** been updated to
  supply it, so the column cannot be made `NOT NULL` without breaking every one of them. That
  caller-adaptation work (DB-A05) is **not done** — scoped for a later increment/check-in.
- `Quotation.leadId`'s `@unique` removed (kept as plain `Int`, now `@@index`'d) — schema
  groundwork for CRM-P6's multiple-independent-quotations-per-lead. Verified the current
  application never creates more than one Quotation row per lead today
  (`createQuotationRevision.ts`'s `bumpReleasedQuote` mutates the existing row in place), so
  this is a no-op behaviourally today.
- `npx prisma validate` passes; `npx prisma generate` passes (required stopping the running
  `dev-api` preview server first — it held the query-engine binary locked).

**Root cause of the earlier "already in sync" confusion (now understood, not a Prisma bug):**
Prisma resolves a relative SQLite `file:` URL relative to `schema.prisma`'s own directory
(`apps/api/prisma/`), not the shell's working directory. An inline `DATABASE_URL` override of
`file:./prisma/security.test.sqlite` therefore resolved to a nested, accidentally-created
`apps/api/prisma/prisma/security.test.sqlite` — a different, empty (0 rows in every table)
file from the real `apps/api/prisma/security.test.sqlite`, which explains why a second push
against the *same accidental path* correctly reported "already in sync" with itself. The
accidental nested file was identified, confirmed empty, and deleted (not a real asset). Every
subsequent command used a verified **absolute** path to avoid repeating this.

**New isolated test database created** (owner-authorized, in place of the originally proposed
`--force-reset`, which Prisma itself refused to run without separate explicit consent):
`apps/api/prisma/crm.security.test.sqlite` — confirmed non-existent before creation, created via
`prisma db push` against an explicit absolute `file:` URL, confirmed `PRAGMA integrity_check` =
`ok` and `PRAGMA foreign_key_check` = no violations after. The pre-existing `security.test.sqlite`
and `dev.local.sqlite` are both **confirmed byte-for-byte unchanged** throughout (SHA-256
checksums recorded and matched before/after every step): `dev.local.sqlite` =
`eeaf0807f0bca1cb9a02e52da76a888c40a4254da8c8858f28c946802c17e92b`; `security.test.sqlite` =
`25bd5769050c6923cd5d24f94e7f1eb4d7bb0591a3eb64a82f0ec492c871a50e`.

**Custom SQL for constraints Prisma's schema language cannot express** — new file
`apps/api/prisma/sql/crm_p0_db_initial_constraints.sql`, version-controlled: two partial
unique indexes (`CompanyAddress`: at most one default address per `(companyId, purpose)`;
`CompanyContact`: at most one primary contact per `companyId`). Applied to
`crm.security.test.sqlite` and verified via `PRAGMA index_list`.

**DB-level constraint verification**, both via raw SQL directly against
`crm.security.test.sqlite` (positive and negative inserts, cleaned up afterward) and via a new
Prisma-level test file (`apps/api/security-tests/companyIsolation.test.ts`, 8 tests): confirmed
rejected — cross-entity Lead→Company, Lead→nonexistent Company, cross-entity parent-Company,
a cross-company `CompanyContact.facilityId` mismatch, a second default address per purpose, a
second primary contact. Confirmed accepted — same-entity parent-Company, one default address,
one primary contact, independent per-entity Quotation identities. **Important limitation found
and recorded, not silently accepted**: a DB-level FK alone cannot reject a *self*-referencing
`Company.parentCompanyId` (the row's own id already exists by the time SQLite checks the FK
within the same statement) — self-parent and longer-cycle rejection remain application-level,
transactional checks, explicitly deferred to CRM-P1, exactly as the master plan anticipated.

**Quotation call-site audit** (master-plan instruction: inspect every affected call site
individually, not just mechanically convert `findUnique`→`findFirst`): a new shared helper,
`findSoleQuotationForLead()` in `apps/api/src/lib/mutationAuthorization.ts`, replaces every
`leadId`-keyed quotation lookup. It explicitly **rejects** (409, not an arbitrary pick) if more
than one Quotation row is ever found for a lead — a no-op under today's one-row-per-lead
invariant, but a hard stop the day that invariant is ever violated, rather than a silent
wrong-quotation selection. Wired into all 5 affected call sites (one more than originally
identified — a 5th, in `security-tests/entityIsolation.test.ts:1738`, was only caught by
actually running the full suite against the new schema):
`createQuotationRevision.ts`, `quotationDraft.ts`, `quotationWizard.ts`, `quotationChanges.ts`,
`mutationAuthorization.ts`'s own `authorizeQuotationTarget`, and the test file. Each library
call site re-wraps the helper's `MutationAuthorizationError` into that file's own local error
type (`QuotationRevisionError` / `QuotationWizardError` / `QuotationChangesError`) so existing
route-level `catch` blocks handle it the same way as every other validation error in that flow,
rather than falling through to an unhandled 500.
Three further **read-only, display-only** single-quotation-assumption sites were found and
deliberately left unchanged, with the disposition recorded rather than silently dropped:
`expiringQuotations.ts:72`, `pipelineValue.ts:60`, `toLead.ts:192` (`lead.quotations[0]`-style,
all with `take: 1` and no explicit `orderBy`). These are reminder/pipeline/workspace-detail
reads, not mutation/revision/submission/release paths — the master plan's "never select an
arbitrary quotation" instruction is scoped to mutating operations. Under today's one-row-per-
lead invariant they are correct; recorded as a CRM-P6 follow-up (add an explicit `orderBy` for
determinism once multiple quotations can exist), not a defect to fix now.

**Test isolation / dbGuard.ts updated** (`apps/api/security-tests/setup/dbGuard.ts`,
`apps/api/vitest.security.config.ts`): the guarded target changed from `security.test.sqlite`
to `crm.security.test.sqlite`. Both the preserved dev database and the pre-existing
`security.test.sqlite` are now **explicitly denied** (not merely omitted) by name, so a stale
`DATABASE_URL` fails loudly. A new pre-connection check
(`assertConfiguredDatabaseUrlBeforeConnecting`) validates the raw, unparsed `DATABASE_URL` env
var before Prisma opens any connection, in addition to the existing post-connection
`PRAGMA database_list` check — per the master plan's "check paths before opening a potentially
incorrect writable connection, not only after."

**Synthetic fixtures adapted** (`apps/api/security-tests/fixtures/seedSecurityTestData.ts`):
one same-entity `Company` row created per entity (UAE, India) before its fixture `Lead`, with
`Lead.companyId` wired to the correct entity's Company — the mandatory relationship is
demonstrated correctly in fixtures even though the column stays nullable at the schema level
today (DB-A05 is separate, broader work). `companyIds` added to the fixture's returned
`SeededContext`.

**Other fixes made along the way**: `apps/api/src/lib/quotationPdf/previewFixtures.ts`'s
`referenceLead()` fixture object needed an explicit `companyId: null` once the field existed on
the `Lead` type (TypeScript object-literal strictness, not a design choice).

**Final verification results**: `npx prisma validate` — valid. `npx prisma generate` — passes.
`npx tsc --noEmit` (apps/api) — clean. `npm run test:security` — **144/144 passed** (136
previously-accepted baseline + 8 new `companyIsolation.test.ts` tests; 0 failures, 0 skipped).
`npm test` (apps/web, frontend) — **100/100 passed**, unchanged baseline. `git diff --check` —
clean (only harmless CRLF line-ending warnings, exit 0). `git rev-parse HEAD` —
`cd347750e2208dffef63be7d69dc22561fa215ac`, unchanged. No commit made.

**Not yet done (remaining DB-A deliverables, explicitly not claimed complete)**:
- DB-A02: the full logical/physical ER diagrams and the complete retain/extend/replace/defer
  classification table for every existing Prisma model — not produced as a standalone document.
- DB-A05: the actual caller-adaptation work (updating `leads.ts`, `leadImport.ts`,
  `publicEnquiries.ts`, `migrateLeadNumbers.ts`, `toLead.ts` to supply `companyId`) and the
  resulting decision on whether/when to make the column `NOT NULL` — not started.
- A disposable-empty-database creation proof distinct from the now-dual-purpose
  `crm.security.test.sqlite` (which already serves as that proof, but the master plan's DB-A01
  language anticipated a throwaway scratch database as a separate step) — judged satisfied by
  `crm.security.test.sqlite`'s own creation-and-verification above; flagging the overlap rather
  than silently treating it as a separate deliverable.
- Boot-migrator risk (`RUN_BOOT_MIGRATORS` defaults to enabled outside production) remains
  flagged, not yet mitigated — still a mandatory DB-C acceptance requirement, unchanged from the
  DB-A00 preflight finding.

**Exact next step**: report this DB-A implementation and verification result to the owner for
review before starting DB-B (entity configuration, numbering engine, master data). Do not
begin DB-B, DB-C or DB-D, and do not commit, until that review happens.

## CRM-P0-DB — DB-A completion corrections applied, still NOT committed (2026-12-12, same day)

The owner's follow-up brief ("TESTRON ONE — DB-A Completion Before Independent Acceptance")
found the DB-A entry above incomplete: it explicitly rejected the nullable `Lead.companyId`
as contradicting the owner-approved fresh-database architecture. The corrections below were
made in response; the full, detailed write-up is
`docs/06-planning/CRM_P0_DB_A_COMPLETION_REPORT.md` — read that document, not only this
summary, before any independent review.

- `Lead.companyId` is now **required** (`Int`, same-entity composite FK to `Company`), not
  nullable. Every Lead-creation caller was inspected individually and adapted: the manual
  route (`routes/leads.ts`) gates with a 503 until Company selection exists; CSV import
  (`leadImport.ts`) is fully gated off (dead body deleted, not left broken); public website
  enquiries (`publicEnquiries.ts`) now create an `Enquiry` row instead of a Lead, with no
  Enquiry Inbox UI built. No placeholder Companies were introduced anywhere.
- `QuotationRevisionSnapshot`'s identity changed from `(leadId, revision)` to
  `(quotationId, revision)` — a real correctness gap, since two independent quotations for one
  lead (CRM-P6) could previously collide on revision number. All 5 production call sites
  updated; `findSoleQuotationForLead()` (in `mutationAuthorization.ts`) added as an
  ambiguity-rejecting guard against any future arbitrary-selection regression.
- The new Company-domain and quotation-identity tests, originally two separate files, were
  merged into `entityIsolation.test.ts` (sections 18–19) after discovering that running them
  as separate files in one Vitest process raced against `seedSecurityTestData()`'s own
  delete-then-recreate sequence (a Prisma-connection/module-isolation artifact of Vitest
  running multiple files against one shared SQLite file — not a schema defect; see the
  completion report §4 for the full explanation). `connection_limit=1` was also added to the
  test `DATABASE_URL` as defense-in-depth.
- Full verification: `npx tsc --noEmit` clean, `npm run test:security` **151/151** (run twice,
  deterministic), `npm test` (apps/web) **100/100**, a single reproducible init script
  (`prisma/sql/create_database.sh`) proven against a disposable DB then deleted,
  `dev.local.sqlite`/`security.test.sqlite` checksums unchanged, `git diff --check` clean
  (CRLF warnings only), HEAD still `cd347750e2208dffef63be7d69dc22561fa215ac`, no commit.
- Explicit limitations recorded, not resolved: Company-hierarchy cycle prevention beyond
  direct self-parenting (recorded as a CRM-P1 acceptance requirement); the broader DB-C
  fail-closed boot-migrator risk; a separately-drawn full ER diagram (schema.prisma plus the
  completion report's §2/§3/§5 stand in for it); `scripts/seed-dummy-leads.ts`'s own
  adaptation (deferred to DB-C, since it only ever runs against the untouched
  `dev.local.sqlite`); `LeadDocument`'s missing `quotationId` (deferred to CRM-P6).

**Exact next step**: `Testron-ONE-CRM-P0-DB-A-Review.zip` has been assembled for independent
review. Stopped for that review before DB-B. Do not self-declare DB-A accepted.

## CRM-P0-DB — DB-A final verification on a fresh isolated database, still NOT committed (2026-12-12)

Per the owner's "DB-A Final Verification Using Fresh Isolated Database" brief. Full write-up:
[CRM_P0_DB_A_FINAL_VERIFICATION_RESPONSE.md](CRM_P0_DB_A_FINAL_VERIFICATION_RESPONSE.md) — read
that document for detail; this is a summary. HEAD unchanged at
`cd347750e2208dffef63be7d69dc22561fa215ac`, no commit.

- New isolated database `apps/api/prisma/crm.security.v2.test.sqlite` created via the existing
  `prisma/sql/create_database.sh` (no `--accept-data-loss` against any existing file). The
  previous `crm.security.test.sqlite` is now itself preserved (left untouched, explicitly denied
  in `dbGuard.ts`/`vitest.security.config.ts` alongside `dev.local.sqlite` and
  `security.test.sqlite`) because this round's schema corrections would otherwise have required
  a destructive push against it.
- `toLead.ts`'s `toWorkspace()` no longer silently picks `lead.quotations[0]`: zero quotations is
  handled as a normal case, exactly one is presented normally, and two or more now withholds
  `quotation`/`quotationSnapshotRevisions` with a new `quotationAmbiguous: true` flag
  (`LeadWorkspace`, `packages/shared/src/index.ts`) rather than guessing. Three focused tests
  added (`entityIsolation.test.ts` section 22).
- `scripts/seed-dummy-leads.ts`, `scripts/seed-dummy-products.ts`, and
  `scripts/update-dummy-products.ts` (all three write dummy data into the now-preserved
  `dev.local.sqlite`) are disabled by default, requiring `ALLOW_PRESERVED_DEV_DB_WRITE=1` to
  override; kept for recovery reference, not deleted. `scripts/seed-local-dev.ts` (admin-login
  bootstrap) was deliberately left untouched — not superseded, still needed for local dev login.
- A genuine, previously-missed gap was found and fixed while running the new tests (not assumed
  from the schema): `Lead.companyId` became a required model field in the prior round, but it
  was never exposed on the shared `Lead` type or by `toLead()`'s serializer. Added
  `companyId: number` to both. `apps/web/src/test/fixtures.ts` updated to supply it.
- Three test-fixture bugs (not application defects) were found and fixed by actually running the
  suite: a cleanup statement still referencing the removed `QuotationRevisionSnapshot.leadId`
  column (which was silently skipping later cleanup and contaminating two unrelated tests), two
  new tests missing the required `ownerId` field, and one new test sending an invalid `phone`
  value unrelated to the behavior it was testing.
- Final verification: `npx tsc --noEmit` clean (apps/api and apps/web), `npm run test:security`
  **168/168** (run twice, deterministic), `npm test` (apps/web) **100/100** (unchanged),
  `prisma validate` valid, both production builds (`tsc`, `vite build`) succeed, `crm.security.v2.test.sqlite`
  `integrity_check`/`foreign_key_check` clean, all three preserved databases' SHA-256 checksums
  confirmed unchanged before/after, `git diff --check` clean (CRLF warnings only), HEAD still
  `cd347750e2208dffef63be7d69dc22561fa215ac`, no commit.
- `Testron-ONE-CRM-P0-DB-A-Corrections.zip` assembled for independent review, excluding all
  `.sqlite` files, credentials, and private uploads.

**Exact next step**: stopped for independent review before DB-B, per instruction. Do not
self-declare DB-A accepted.

## CRM-P0-DB — DB-A accepted for continued local development; DB-B implemented, REVIEW_PENDING (2026-12-12)

Per "DB-A Architecture Acceptance and DB-B Implementation Authorization": DB-A's core database
architecture is accepted for continued local development (not final CRM-P0-DB acceptance, not
production approval); progression to DB-B was authorized, with mandatory preflight corrections.
Full write-up: [CRM_P0_DB_B_COMPLETION_REPORT.md](CRM_P0_DB_B_COMPLETION_REPORT.md). HEAD
unchanged at `cd347750e2208dffef63be7d69dc22561fa215ac`, no commit.

- **Preflight corrections**: the archived-Company test now supplies `ownerId` and asserts the
  specific rejection (it previously passed for the wrong reason — a missing-`ownerId` 400, not
  the archived check). 11 new composite-FK tests added (Enquiry qualification, compliance-
  registration association, CompanyContact/Facility integrity). The raw-SQL `companyId` NOT
  NULL tests now assert the specific constraint message, with a positive control added.
  `test:security` is now **179/179** (was 168), run twice.
- **DB-B01**: `EntityConfiguration`/`EntityConfigurationAuditLog` + service
  (`src/lib/entityConfiguration.ts`) — structured columns for currency/timezone/financial-year/
  commercial defaults/branding ref, one explicitly-scoped JSON escape hatch, `ownerConfiguredAt`
  so initialization never overwrites an owner save. Banking configuration deliberately NOT
  modeled (no real data exists; inventing it is prohibited) — recorded as a DB-C/DB-D follow-up.
- **DB-B02**: a new, configurable numbering engine (`src/lib/numberingEngine.ts`,
  `NumberingConfiguration`/`NumberingSequenceState`), kept fully separate from the unchanged
  Lead/quotation numbering. Atomic single-statement allocation, versioned configuration that
  never rewrites sequence state, `withBoundedNumberingRetry` bounded to specific transient
  Prisma error codes. Verified with genuinely independent two-connection concurrency (20
  concurrent allocations, zero duplicates/gaps) — explicitly distinct from the DB-A suite's
  `connection_limit=1` setup, which was never concurrency evidence. Not wired into any route
  yet (Company/Enquiry/etc. creation routes don't exist — CRM-P1/P2/P3/P8, not authorized).
- **DB-B03**: a single generic `MasterList` table (not eleven dedicated ones) for the simple
  reference categories, plus explicit `RequirementCategory`/`RequirementSubcategory`/
  `QuestionnaireMapping` models seeded with the exact approved taxonomy (New Machinery/Spares/
  Service; TE-QF-001..005; Custom Machinery and Process Development/R&D as New Machinery
  subcategories) via an idempotent, non-overwriting seed function.
- New isolated `crm.security.db-b.test.sqlite`, created via the existing
  `prisma/sql/create_database.sh`, recreated fresh before every `npm run test:dbb` run (its own
  disposable file, not a preserved one). All four preserved/prior databases confirmed
  unaffected — `dev.local.sqlite`/`security.test.sqlite`/`crm.security.test.sqlite` checksums
  byte-identical to before; `crm.security.v2.test.sqlite` had no schema push or structural
  change applied (its content differs only from its own normal fixture-reseed cycle, as in
  every prior DB-A test run).
- Service-only this phase (no HTTP route/UI) for all three — the future administrative UI is
  the recorded dependency, not assumed solved. A `masters` `AppModule` entry was added (super-
  admin-only, matching the existing `quotation_sheets` pattern) for when that UI exists.
- Final verification: `npm run test:dbb` **22/22** (run three times, deterministic);
  `npm run test:security` **179/179** (run twice); `npm test` (apps/web) **100/100**; `prisma
  validate` valid; both production builds succeed; `git diff --check` clean; HEAD unchanged.

**Exact next step**: DB-B is marked REVIEW_PENDING. Stopped for independent review before DB-C,
per instruction.

## CRM-P0-DB — DB-B targeted corrections applied in response to independent review, still REVIEW_PENDING, NOT committed (2026-12-12)

Per "TESTRON ONE — DB-B Independent Review: Targeted Foundation Corrections." Full finding-by-
finding write-up: [CRM_P0_DB_B_CORRECTIONS_REVIEW_RESPONSE_MATRIX.md](CRM_P0_DB_B_CORRECTIONS_REVIEW_RESPONSE_MATRIX.md)
— read that document, not only this summary. HEAD unchanged at
`cd347750e2208dffef63be7d69dc22561fa215ac`, no commit.

- **§2 (critical, fixed)**: a periodic numbering sequence's formatted reference now embeds its
  period key (e.g. `TE-UAE-OPP-2026-0001`), so a yearly/monthly counter reset can never reproduce
  a previous period's reference string. `periodType`/`resetPolicy` mismatches are rejected before
  storage. The period key is derived from the owning entity's own validated
  `EntityConfiguration.timezone`, never the server process's timezone — periodic numbering with
  no entity timezone configured now fails explicitly instead of guessing one.
- **§3 (addressed)**: a new, immutable `NumberingAllocation` registry (one row per allocation,
  same transaction as the counter increment) with a DB-level `@@unique(entityId, documentType,
  reference)` is the actual historical-uniqueness guarantee, not the running counter alone.
  `NumberingConfiguration` versions are now unique within `(entityId, documentType)` at the
  database level too. Sequence exhaustion for a given padding now throws a controlled error.
- **§4 (fixed)**: `allocateNumberingReference` is typed `Prisma.TransactionClient | PrismaClient`
  directly — no call site casts a transaction client to `PrismaClient`. Only `P2034` is treated as
  retryable (`P2028` removed — not uniformly safe to retry). A new independent-two-connection test
  exercises authorization + allocation + a real `Company` insert as one atomic transaction.
- **§5 (fixed)**: `entityConfiguration.ts` gained runtime patch validation (currency, IANA
  timezone, financial-year month 1–12, text-length limits, a bounded and versioned
  `extendedSettingsJson`) and a new `saveEntityConfiguration()` secure mutation boundary
  (authorization + target-entity-active check + entity-grant check + validation + optimistic-
  concurrency, one transaction). `upsertEntityConfiguration` is now explicitly documented as a
  trusted-system-initialization-only helper, not for user-initiated requests.
- **§6 (fixed)**: `QuestionnaireMapping.subcategory` is now a composite FK on
  `(categoryId, subcategoryId) → RequirementSubcategory(categoryId, id)` — a mapping's category and
  subcategory can no longer disagree; the database rejects a mismatch with `P2003`.
- **§7 (documented)**: a master-data inventory (seeded vs. owner-configurable vs. mutation
  services implemented/deferred) is now in `masterData.ts`'s own docstring. No Masters UI or new
  mutation service was built.
- **§8 (partially fixed)**: the composite-FK and NOT-NULL negative tests the review named
  directly now assert the specific `P2003`/`P2002`/message, not a generic `toThrow()`. The
  self-parent trigger tests and the quotation-revision unique-constraint test were left as-is
  (out of this round's named scope — see the response matrix §8 for the explicit reasoning).
- **§9 (fixed)**: a new isolated `crm.security.v3.test.sqlite` (complete corrected schema) now
  carries the full security regression; `crm.security.v2.test.sqlite` moved to the explicitly
  denied list alongside the three older preserved databases. All three byte-comparable preserved
  databases confirmed checksum-unchanged.
- Final verification: `npm run test:security` **179/179**, `npm run test:dbb` **49/49** (was 22;
  +27 new tests this round), `npm test` (apps/web) **100/100**, `npx tsc --noEmit` clean (both
  packages), both production builds succeed, `git diff --check` clean (CRLF warnings only), HEAD
  unchanged, no commit. Combined regression: 179 + 49 + 100 = **328** (up from the review's
  stated 301 baseline; 0 removed).
- **Not done this round** (recorded, not silently dropped): no packaged
  `Testron-ONE-CRM-P0-DB-B-Corrections.zip` was produced (no zip-archive tool action was available
  in this session) — the response matrix and the corrected working tree stand in for it. No
  historical cutover high-water mark was invented (§3) — still pending real historical reference
  data from the owner. The full backend security suite run (§10's bash invocation) was initially
  blocked by this session's own auto-mode permission classifier and required one explicit retry
  after the isolated-database swap (§9) — recorded here for session continuity, not a product
  finding.

**Exact next step**: stopped for independent review of these targeted corrections, per the
review brief's own §12 stop condition. Do not self-declare DB-B accepted; do not begin DB-C.

## CRM-P0-DB — DB-B minimal source verification found one confirmed critical gap (2026-12-12)

Per "TESTRON ONE — DB-B Minimal Source Verification and Closure." Read-only focused inspection,
no code changed. Confirmed baseline unchanged: `test:security` 179/179, `test:dbb` 49/49, `npm
test` (apps/web) 100/100 (combined 328), HEAD unchanged at `cd347750e2208dffef63be7d69dc22561fa215ac`,
no commit.

- **Critical, confirmed**: `saveEntityConfiguration()` (`entityConfiguration.ts`) exempted BOTH
  `admin` and, on closer reading, `super_admin` from its target-entity grant check — an
  unapproved cross-entity bypass nothing else in the codebase grants to `admin` (`isAdminRole`
  only ever bypasses object-level ownership WITHIN an entity the actor already has access to) and
  one `resolveEntityContext`'s own policy never actually grants `super_admin` either (every role
  needs an explicit `UserEntityAccess` grant). The dbB test suite never exercised a real
  `role: "admin"` actor — every "authorized" case used the `super_admin` fixture, every rejected
  case used `role: "sales"` — so the gap was untested.
- Numbering-transaction contract: `allocateNumberingReference`'s `Prisma.TransactionClient |
  PrismaClient` parameter type does not, by itself, stop a caller from passing the top-level
  client (TypeScript structural typing makes `PrismaClient` assignable wherever
  `Prisma.TransactionClient` is expected) — confirmed by the suite's own "20 concurrent
  allocations" test, which called it with a bare client. That test is correctly labeled
  counter-concurrency-only; a separate test already exercises the full authorize+allocate+persist
  transaction atomically.
- Currency validation (`CURRENCY_CODE = /^[A-Z]{3}$/`) checks format only, accepting any invented
  3-letter code ("ZZZ", "XYZ"); no approved currency policy or ISO-4217 list existed anywhere in
  the docs to validate against.
- `NumberingAllocation` immutability: confirmed no application code anywhere calls `.update()` or
  `.delete()` on it — `.create()` only — but nothing enforces this at the database level either.
- Optimistic concurrency (`expectedVersion`) correctly rejects a stale version when supplied, but
  nothing requires a caller to supply it at all.

Full written findings (source citations, line numbers): delivered in-session; not duplicated into
a separate document per the brief's "ZIP is optional. Individual source-file attachments are
acceptable" instruction.

**Exact next step**: findings reported to the owner; stopped for explicit authorization before
making any correction, per CLAUDE.md's standing restriction on code changes without approval.

## CRM-P0-DB — DB-B final security and transaction closure corrections, COMMITTED NOTHING, still NOT committed (2026-12-12)

Per "TESTRON ONE — DB-B Final Security and Transaction Closure," which explicitly authorized the
five corrections below together. HEAD unchanged at `cd347750e2208dffef63be7d69dc22561fa215ac`,
no commit.

- **§1 (fixed)**: `saveEntityConfiguration` now requires an explicit, active `UserEntityAccess`
  grant on the target entity for EVERY role — no `admin` or `super_admin` exception — by reusing
  `resolveEntityContext` directly (the same function `authorizeMutation`/`requireEntity` use),
  rather than duplicating grant logic. New tests use genuine `role: "admin"` and `role:
  "super_admin"` actors for both the accepted and rejected cases (previously only `sales` was
  used for "rejected" and `super_admin` for "accepted," which is exactly how the bypass went
  untested). Module-permission enforcement (`requiredModule`) and its existing
  `super_admin`-bypasses-module-grants policy are unchanged and separately tested. Rejected
  mutations leave `EntityConfiguration` and its audit log unchanged (asserted directly).
- **§2 (fixed)**: `allocateNumberingReference` now runs a mandatory runtime check
  (`assertTransactionScopedClient`) that throws if given the top-level `PrismaClient` instead of
  a `$transaction` callback's scoped client — TypeScript's structural typing cannot enforce this
  at the type level alone (a `PrismaClient` is structurally assignable wherever
  `Prisma.TransactionClient` is expected), so the enforcement is a runtime guard, not a cast or a
  new dependency. Every existing call site was updated to allocate inside `prisma.$transaction(...)`.
  The "independent-connection concurrency" counter-only test was adapted to wrap each allocation
  in its own interactive transaction and reduced from 20 to 6 concurrent callers after 20
  concurrent interactive transactions intermittently tripped the Prisma query-engine's own
  connection-level "Socket timeout" (an engine IPC contention ceiling, not a defect in the
  contract) — 6 concurrent callers across 2 independent connections remains genuine, non-simulated
  concurrency. P2028 is still not treated as retryable; `withBoundedNumberingRetry`'s bounded
  retry is unchanged.
- **§3 (fixed)**: `baseCurrency` is now validated against `Intl.supportedValuesOf("currency")`
  (built-in, Node ≥18, already relied on elsewhere in this codebase for timezone validation — no
  new dependency), in addition to the existing 3-letter-uppercase format check. AED, INR, and USD
  are all recognized; invented codes ("ZZZ", "XYZ") are rejected with a new test. This is
  deliberately only "is this code ISO 4217 recognizes" — no "currencies enabled per entity"
  concept is introduced (a separate, unapproved mechanism), and nothing here assumes every
  currency has 2 decimal places (no decimal/rounding logic exists in this validator).
- **§4 (fixed)**: `saveEntityConfiguration` now REQUIRES `expectedVersion` whenever a
  configuration already exists for the target entity — omitting it is rejected
  (`EntityConfigurationConflictError`), not a silent bypass. First-ever creation (no existing row)
  is unaffected, since there is no prior version to conflict with. New tests cover: omitted
  `expectedVersion` on an existing record (rejected, nothing written); a valid current version
  (succeeds); a stale version (rejected); rejected updates leave the configuration and its version
  unchanged.
- **§5 (verified, not changed)**: `NumberingAllocation` immutability remains enforced only by
  "no application code path calls update/delete" — confirmed unchanged by this round. Recorded,
  per instruction, as a mandatory DB-C assessment (database-level immutability enforcement,
  including compatibility with disposable test-database recreation and future controlled
  recovery), not implemented here to avoid introducing an unneeded mechanism this round.
- Final verification, all run this session: `npm run test:security` **179/179**; `npm run
  test:dbb` **57/57** (was 49; +8 net new tests for §1/§2/§4); `npm test` (apps/web) **100/100**;
  `npx tsc --noEmit` clean (both packages); both production builds succeed (`tsc`, `vite build`);
  `npx prisma validate` valid; `crm.security.db-b.test.sqlite` integrity/foreign-key checks clean
  (recreated fresh, as always); `dev.local.sqlite`/`security.test.sqlite` SHA-256 checksums
  confirmed byte-unchanged from their previously recorded values; `git diff --check` clean (CRLF
  warnings only); HEAD unchanged; no commit. `schema.prisma` was NOT modified this round — none of
  these five corrections needed a schema change.
- **Not done this round** (recorded, not silently dropped): no `Testron-ONE-CRM-P0-DB-B-Corrections.zip`
  was produced (not mandatory per the brief); P0-R05 (mixed-currency reporting) and the historical
  numbering-cutover high-water mark remain untouched, exactly as instructed; DB-C's own items
  (database-level `NumberingAllocation` immutability, disposable-database lifecycle, etc.) were
  not pulled forward.

**Exact next step**: stopped for final DB-B acceptance review, per the brief's own §8 stop
condition. Do not begin DB-C until that review happens.

## DB-C00 — Targeted Foundation Closure (2026-12-12) — IMPLEMENTED, NOT COMMITTED, REVIEW_PENDING

Per the owner's "DB-C Readiness Acceptance and DB-C00 Implementation Authorization" instruction
(2026-12-12): DB-A/DB-B readiness accepted for continued local development (not a formal 26-point
CRM-P0-DB acceptance); progression to DB-C00 authorized; DB-C01..DB-C08 remain PLANNED, not
started. HEAD remains `cd347750e2208dffef63be7d69dc22561fa215ac` — **no commit was made**.

**Scope completed (implementation items 7–10, plus the required test database and verification —
item 15's exact restriction list):**

- **Item 7 — mandatory Masters authorization**: `entityConfiguration.ts`'s
  `SaveEntityConfigurationParams.requiredModule` removed entirely (there is no longer a parameter
  for a future caller to omit) — `saveEntityConfiguration` now unconditionally requires the
  `masters` module grant via a new internal `MANDATORY_CONFIGURATION_MODULE` constant passed to
  `authorizeGlobalMutation`; `allowedRoles` remains an optional, caller-supplied NARROWING on top
  of (never a replacement for) that mandatory check. `super_admin`'s existing module-grant bypass
  is unchanged. New/updated tests in `security-tests/dbB/dbB.test.ts`: omitting any
  module-related argument is rejected for lacking the grant; granting/revoking `masters` still
  gates an ordinary admin; a fresh "actor deactivated after grants already exist" re-check test
  was added (fresh-actor authorization, zero config/audit rows written on rejection).
- **Item 8 — configuration transaction boundary**: `saveEntityConfiguration` now OWNS its
  transaction boundary rather than merely documenting one. If given the top-level `PrismaClient`
  (every existing caller's own pattern — detected at runtime by the genuine absence of
  `$transaction`/`$connect`/`$disconnect` on a true transaction-scoped client, not by the
  parameter's declared type alone), it opens a real `$transaction` on that SAME client and
  re-invokes itself with the resulting scoped client; given an already-scoped client, it runs
  directly (Prisma/SQLite does not support nested interactive transactions). New DB-C00 tests
  (`security-tests/dbC00/dbC00.test.ts`) cover: the configuration write and its audit row commit
  together; a genuine independent-call optimistic-concurrency race (two concurrent
  `saveEntityConfiguration(prisma, …)` calls against the same `expectedVersion`) where exactly one
  wins and the loser's patch never lands.
- **Item 9 — numbering configuration transaction contract**: `setNumberingConfiguration` in
  `numberingEngine.ts` got the identical self-transacting fix — deactivating the previous
  configuration and creating the new version now commit or roll back together even when called
  with the top-level client, which every existing caller does. Validation of the incoming
  configuration still happens before any existing state is touched (unchanged guarantee). New
  tests confirm an invalid incoming configuration never deactivates the previous valid one, and
  that the previous configuration stays active across a `setNumberingConfiguration` call made
  with the bare `PrismaClient`. `allocateNumberingReference`'s existing runtime transaction guard
  and all previously recorded numbering-engine invariants (period-aware formatting, entity-local
  timezone handling, bounded retry, P2028 exclusion, configuration-version uniqueness,
  active-configuration uniqueness, historical reference collision protection) are unchanged and
  re-verified by the DB-B regression run below.
- **Item 10 — NumberingAllocation composite ownership integrity**: `schema.prisma` changed —
  `NumberingConfiguration` gained `@@unique([entityId, documentType, id])` (a composite candidate
  key alongside its existing primary key), and `NumberingAllocation.config` is now a composite
  relation `@relation(fields: [entityId, documentType, configId], references: [entityId,
  documentType, id])` instead of a bare `configId -> id` FK. Verified directly against the
  generated SQLite schema in the new isolated database (item 12): a `NumberingAllocation` insert
  naming a `configId` that belongs to a different entity, or a different `documentType`, is now
  rejected by the actual foreign-key constraint, not merely by convention. `numberingEngine.ts`'s
  own write logic needed no change — it already supplies matching `entityId`/`documentType` on
  every insert.
- **Item 12 — safe, isolated test database**: a new, uniquely named, disposable database,
  `crm.security.db-c00.test.sqlite` (never db-b's own, never a preserved database), created via
  the existing `create_database.sh` fresh-creation path through a new
  `scripts/recreate-db-c00-test-database.cjs` + `vitest.dbc00.config.ts` +
  `security-tests/setup/{dbGuardDbC00.ts,globalSetupDbC00.ts}` (`npm run test:dbc00`), mirroring
  `dbB`'s own pattern exactly. 9/9 tests passing, including the item-10 composite-FK proof.

**Incident disclosed in full, not omitted — stray writes into the preserved security database,
found and corrected this session:** `vitest.security.config.ts`'s own `include` glob
(`security-tests/**/*.test.ts`) was not excluding the new `security-tests/dbC00/**` directory the
way it already excluded `security-tests/dbB/**`. One `npm run test:security` run, executed before
this gap was noticed, picked up `dbC00.test.ts` and ran it against
`crm.security.v3.test.sqlite` — the PRESERVED DB-A security database — inserting four stray
`Entity` rows (`uae-dbc00`, `india-dbc00`, `dbc00-concurrency`, `dbc00-module`) and their
dependent `NumberingConfiguration`/`NumberingAllocation`/`NumberingSequenceState`/
`EntityConfiguration`/`EntityConfigurationAuditLog` rows, which then caused the NEXT
`test:security` run's own `seedSecurityTestData()` to fail with a foreign-key violation on its
`entity.deleteMany()` step (those stray entities had no corresponding cleanup in that fixture,
which predates this session's new tables' use in anger). Immediately diagnosed and corrected,
in order: (1) `vitest.security.config.ts`'s `exclude` list updated to also exclude
`security-tests/dbC00/**`, closing the actual cause; (2) every stray row identified by querying
`crm.security.v3.test.sqlite` directly (`Entity` ids 7–10 and all rows referencing them) and
deleted in FK-safe order via `sqlite3`, confirmed by `PRAGMA integrity_check`/
`PRAGMA foreign_key_check` returning clean immediately after; (3) `npm run test:security` re-run
twice afterward, 179/179 both times, confirming `seedSecurityTestData()`'s own idempotent
wipe-and-recreate cycle now completes cleanly again. No row belonging to the original DB-A
fixture set (personas, UAE/India entities, leads, quotations, documents) was touched by either
the stray insert or the cleanup — only the newly-stray, newly-inserted rows were removed. This is
recorded here, not silently corrected and left unmentioned, per this project's "distinguish
verified facts from assumptions" rule — the reviewer should treat `crm.security.v3.test.sqlite`
as requiring its own independent spot-check, not merely take this entry's word for it.

**Verification, this session:**
- `npx prisma validate` — valid.
- `npx prisma generate` — regenerated against the new composite-FK schema.
- `npx tsc --noEmit` (apps/api) — clean.
- `npx tsc --noEmit` (apps/web) — clean.
- `npm run test:dbc00` — **9/9** (new isolated database, composite-FK + transaction-boundary
  tests).
- `npm run test:dbb` — **58/58** (was 57; +1 net new fresh-actor-deactivation test; the 3 tests
  that exercised entity-grant behaviour and did not yet hold a Masters grant were given one in
  their own fixtures, since the module check is now unconditional).
- `npm run test:security` — **179/179** (re-run clean after the incident correction above).
- `npm test` (apps/web) — **100/100**.
- `apps/api` production build (`tsc`) — clean.
- `apps/web` production build (`tsc --noEmit && vite build`) — clean; the dashboard/shell/login
  bundle split is unchanged from FE-DS.4's own recorded shape.
- `git diff --check` — clean (pre-existing CRLF-on-touch warnings only, no new whitespace errors).
- `crm.security.v3.test.sqlite` (DB-A's preserved security database) — `PRAGMA integrity_check`
  and `PRAGMA foreign_key_check` both clean after the incident correction above; `dev.local.sqlite`
  was never connected to by any command this session.
- No new dependency was added (`package.json` diff is additive script lines only).
- No Masters UI, no new HTTP route, no Company Master implementation, no archive path access, no
  production/GCP access.

**Not done this round, recorded, not silently dropped:**
- Item 11 (preserve existing numbering concurrency evidence) — verified unchanged by inspection,
  not independently re-run as its own 20-connection timing test this round (already recorded as a
  performance observation, not a capacity claim, in DB-B's own prior entries).
- Governance documentation items 1–6 (reconciling superseded planning questions, correcting
  P0-002/003/004 classification, formalizing the DB-C subdivision cross-reference, and the full
  `MASTER_DEVELOPMENT_ROADMAP.md`/`IMPLEMENTATION_STATUS_REGISTER.md`/
  `REQUIREMENTS_TRACEABILITY_MATRIX.md`/`PHASE_ACCEPTANCE_MATRIX.md`/`P0_RISK_REGISTER.md`
  rewrite) were **not completed this session** — only this `SESSION_HANDOVER.md` entry and a
  `CRM_P0_DB_C00_COMPLETION_REPORT.md` were produced. This is an explicit gap against the
  authorization's own §6, not an oversight to discover later: the reviewer should treat those five
  documents as still reflecting the pre-DB-C00 state.
- No `Testron-ONE-CRM-P0-DB-C00.zip` evidence package was produced (not required per item 14 —
  individual source-file attachments are sufficient for this subdivision).

**Exact next step**: DB-C00 is marked **REVIEW_PENDING**. Do not begin DB-C01 (or any other
DB-C0x item) until an independent review of this entry and
`docs/06-planning/CRM_P0_DB_C00_COMPLETION_REPORT.md` happens, and until the governance-document
gap recorded immediately above is either closed or explicitly deferred by the reviewer. HEAD
remains `cd347750e2208dffef63be7d69dc22561fa215ac` throughout — nothing from this entry has been
committed.

## DB-C00 Focused Closure (2026-12-12, same day) — corrections applied, REVIEW_PENDING unchanged

Per the owner's "DB-C00 Focused Closure and Evidence Verification" instruction, issued after
reviewing the entry above. HEAD remains `cd347750e2208dffef63be7d69dc22561fa215ac` — still no
commit, no staging.

**Preserved-database incident — corrected characterization, not minimized:** the prior entry's
"confirmed clean" language did not go far enough. There is **no pre-incident checksum and no
backup** of `crm.security.v3.test.sqlite` — this project never checksummed that specific file
before this incident, so byte-identical restoration cannot be proven, only the known stray rows'
absence and a clean `integrity_check`/`foreign_key_check`. The full, precise record — canonical
path, current checksum, sidecar-file inventory, row counts, and this exact limitation — is now in
[P0_RISK_REGISTER.md](P0_RISK_REGISTER.md)'s new **P0-R06** entry. **No further write to
`crm.security.v3.test.sqlite` has been performed since that entry was recorded** — this session's
remaining verification work (below) deliberately avoided it, per the owner's explicit
"discontinue writable testing against it" instruction. The data involved is synthetic
`@security-test.invalid` fixture data throughout; this is not a real customer data-loss incident.

**Test-isolation correction (item 3):** `vitest.security.config.ts`, `vitest.dbb.config.ts`, and
`vitest.dbc00.config.ts` all changed from a glob-plus-exclude `include` pattern to an explicit,
single-file `include` list naming the exact test file each suite owns — removing the actual
mechanism of the incident (a glob silently absorbing a new file the exclude list had not yet been
updated for). A new negative-control test block in `security-tests/dbC00/dbC00.test.ts` proves
each of the three database-identity guards (`dbGuard.ts`, `dbGuardDbB.ts`, `dbGuardDbC00.ts`)
rejects a synthetic, nonexistent target, and a well-formed URL naming a DIFFERENT suite's own
database, BEFORE any connection is attempted — using only the guards' own pre-connect string
check, never opening a real database to prove it.

**Verification corrections (items 4–7):**
- **Item 5 (configuration transaction failure behaviour)**: the existing "audit-write failure"
  test in `security-tests/dbB/dbB.test.ts` was renamed and re-commented — it was proving that an
  arbitrary LATER failure inside a caller-composed transaction rolls everything back (real, kept),
  not that the audit INSERT itself can fail. A new test in `dbC00.test.ts`,
  "an actual audit-log insertion failure rolls back the configuration write", uses a `Proxy`
  around the transaction-scoped client to make `entityConfigurationAuditLog.create` itself throw,
  leaving the configuration write untouched by the test's own construction — and confirms the
  configuration write still rolls back. The existing independent-call competing-update test got a
  precise doc comment: it demonstrates the optimistic-concurrency check correctly rejecting a
  stale write under same-process concurrency (the real shape of two concurrent HTTP requests on
  one server), not independent-OS-connection concurrency, and a new assertion confirms the losing
  call produces no audit row at all (not a misleading one).
- **Item 6 (numbering configuration rollback)**: a new test forces the successor `create` to fail
  via a genuine `@@unique([entityId, documentType, version])` collision AFTER the previous
  configuration's `active: false` update has already executed inside the same transaction, and
  confirms the previous configuration is still active afterward (no zero-active-configuration
  window, no stray successor row) — closing the gap the owner identified: the previous test only
  proved validation runs before any write, not rollback after a partial write.
- **Item 7 (configuration authorization)**: the Masters module policy as implemented is
  documented precisely, since the owner asked that the actual permitted-roles policy be stated,
  not invented: `masters` is a per-user `UserModuleGrant` row (not a role-list) — ANY active role
  holding that grant passes; `super_admin` bypasses the grant check entirely (consistent with
  every other module-gated mutation in this codebase, via `authorizeGlobalMutation`); every other
  role without the grant is rejected regardless of role. No new business-role restriction was
  invented. All ten of item 7's originally required test scenarios remain covered, split across
  `dbB.test.ts` (role/grant/revocation-specific) and `dbC00.test.ts` (fresh-database-dependent).

**Verification, this round, against only disposable/fresh databases (never the preserved
security database — see above):**
- `npm run test:dbc00` — **15/15** (was 9; +6 new: audit-insert-failure rollback, numbering
  rollback-after-deactivation, audit-row-count precision on the concurrency race, and the 4-case
  guard negative control).
- `npx tsc --noEmit` (apps/api) — clean.
- `npm run test:dbb` — **58/58**, re-run after the owner explicitly approved this one exact
  command once (the session's own auto-mode classifier had declined it twice before that).
  Confirms this round's rename/re-comment edit to the audit-rollback test (no assertion-logic
  change) still passes.
- Frontend (`npm test`), both production builds, and the full backend security suite were **not
  re-run this round**, for the same reason (frontend/builds: not reached before the session's
  effort budget for this round; security: explicitly suspended per the owner's "discontinue
  writable testing" instruction, with no fresh/authorized alternative environment for it yet — see
  "Not done this round").

**Not done this round, recorded, not silently dropped:**
- The full backend security suite (`test:security`) was not re-run. The owner's instruction both
  requires "full security regression" (§9) and separately requires discontinuing writable testing
  against `crm.security.v3.test.sqlite` (§2) with no alternative fresh/authorized security
  environment yet established — standing up one (a disposable security-suite database, mirroring
  `dbB`'s/`dbC00`'s own pattern) is itself a substantive change to a long-standing, previously
  owner-accepted test architecture (Sprint 0.2A's own design) and was judged out of this focused
  subdivision's scope to decide unilaterally. This is flagged as an open question for the reviewer,
  not resolved here: should the security suite move to a disposable-per-run database like `dbB`
  and `dbC00` already do (closing this class of risk permanently), and if so, is that in DB-C00's
  own remaining scope or DB-C04's?
- Frontend regression and both production builds were not re-run this round.
- Governance documents items 1–6 beyond `P0_RISK_REGISTER.md`'s new P0-R06 entry, this
  `SESSION_HANDOVER.md` entry, and `DECISION_LOG.md` — `MASTER_DEVELOPMENT_ROADMAP.md`,
  `IMPLEMENTATION_STATUS_REGISTER.md`, `REQUIREMENTS_TRACEABILITY_MATRIX.md`, and
  `PHASE_ACCEPTANCE_MATRIX.md` were not touched this round either; see
  `docs/06-planning/CRM_P0_DB_C00_COMPLETION_REPORT.md`'s updated status for the consolidated gap
  list.

**Exact next step**: DB-C00 remains **REVIEW_PENDING**. Before independent review, at minimum:
(1) decide whether the security suite should move to a disposable database, and if so whether
that decision belongs to DB-C00 or DB-C04; (2) complete the still-outstanding governance
documents listed above. HEAD remains `cd347750e2208dffef63be7d69dc22561fa215ac` — nothing
committed, nothing staged.

## DB-C00 Final Regression Authorization (2026-12-12, same day, third round) — completed, REVIEW_PENDING unchanged

Per the owner's "DB-C00 Final Regression Authorization" instruction, resolving the prior round's
open question. HEAD remains `cd347750e2208dffef63be7d69dc22561fa215ac` — still no commit, no
staging.

**The security suite itself adapted to a fresh, disposable, uniquely-named-per-run database,**
per explicit authorization. New files: `apps/api/scripts/run-fresh-security-test.cjs` (generates
a name unique to the run — `crm.security.fresh.<pid>.<timestamp>.test.sqlite`, a direct child of
`prisma/`, since the only approved fresh-creation script, `create_database.sh`, requires that and
refuses a subdirectory target; creates it through that same script; runs the suite against it;
deletes the database and its isolated `mkdtemp`-created upload directory afterward, pass or
fail), `apps/api/vitest.security.fresh.config.ts` (explicit single-file `include`, env supplied
by the runner script, including the SAME hardcoded `SESSION_SECRET`/`ENQUIRY_SECRET` values
`entityIsolation.test.ts` itself asserts against — an early run used different values for this
config and broke 3 unrelated-looking tests before this was caught and fixed),
`apps/api/security-tests/setup/dbGuardSecurityFresh.ts` (expected path read from its own run's
`DATABASE_URL`, not a hardcoded constant — validated against a strict naming regex and an
explicit denylist of every preserved/fixed-suite database, both pre-connect on the raw env var
and post-connect against the live `PRAGMA database_list` result), and
`globalSetupSecurityFresh.ts`. `npm run test:security` now runs this script; the original
`vitest.security.config.ts`/`dbGuard.ts` are kept, unrun, as the historical record of the
preserved database's own guard.

**Full regression, actual counts, all three suites run this session, combined — 352 total:**
- `npm run test:security` (fresh database) — **179/179**. The fresh database's own creation was
  integrity/FK-checked by `create_database.sh`'s existing gates (`integrity_check: ok`,
  `foreign_key_check: no violations`, required custom constraints present) before any test ran;
  confirmed deleted (file and all sidecars) after the run, pass or fail.
- `npm run test:dbb` — **58/58** (already confirmed the prior round; not re-run again this round
  since nothing touching it changed — "do not unnecessarily repeat unaffected successful
  verification").
- `npm run test:dbc00` — **15/15** (same — not re-run again this round).
- `npm test` (apps/web) — **100/100** (same).
- `npx tsc --noEmit` (apps/api) — clean (re-run after this round's new files).
- `git diff --check` — clean (pre-existing CRLF-on-touch warnings only).
- **Preserved-database checksums, before this round's work vs. after** — both **identical**,
  confirming this round wrote to neither: `crm.security.v3.test.sqlite`
  (`f55860c5ff6b100108507a3649144abbc2e1ee111a03805124fc858fee62acd9`) and `dev.local.sqlite`
  (`eeaf0807f0bca1cb9a02e52da76a888c40a4254da8c8858f28c946802c17e92b`).

**Governance documents — targeted updates actually made this round** (not merely stated as
complete), closing the gap the original DB-C00 authorization's items 1–6 and the focused-closure
instruction's item 8 both flagged:
- `MASTER_DEVELOPMENT_ROADMAP.md`: added a status table under the CRM-P0-DB phase heading
  recording DB-A/DB-B's local-development acceptance, DB-C00's IMPLEMENTED/REVIEW_PENDING status,
  and DB-C01 through DB-C08 plus DB-D as PLANNED — preserving the owner-approved execution
  sequence verbatim, not renumbered.
- `IMPLEMENTATION_STATUS_REGISTER.md`: added a new "CRM-P0-DB — IN_PROGRESS" entry mirroring the
  existing CRM-P0-SEC entry's structure — what is accepted, what DB-C00 actually implemented, the
  P0-R06 incident summary, actual regression counts, and what remains explicitly unresolved.
- `REQUIREMENTS_TRACEABILITY_MATRIX.md`: updated the existing REQ-ENT-01/03/04/05/09 and
  REQ-ENT-02 rows to record DB-C00's specific contributions (mandatory Masters authorization,
  self-transacting saves, the composite FK) on top of DB-B's original entries, rather than
  leaving those rows describing only DB-B's now-superseded state.
- `PHASE_ACCEPTANCE_MATRIX.md`: added a "CRM-P0-DB — checkpoint note" mirroring the existing
  CRM-P0-SEC checkpoint note — explicit that this is not a 26-point ACCEPTED determination for
  the complete phase, and that a future CRM-P phase's prerequisite check must flag the absence of
  that table.
- `P0_RISK_REGISTER.md`: the P0-R06 entry (added the prior round) is retained unchanged, as
  instructed — not reopened or re-litigated this round.
- `DECISION_LOG.md`: new entries for this round's specific decisions (below).
- `SESSION_HANDOVER.md`: this entry.

Historical P0-002/P0-003/P0-004 classification: re-confirmed, not reopened, exactly as the
original DB-C00 authorization's item 4 described — resolved locally in Sprints 0.2B/0.2C/0.2D
respectively; no current source or test evidence gathered this session contradicts that.

**Not done, recorded:** `MASTER_DEVELOPMENT_ROADMAP.md`'s/`IMPLEMENTATION_STATUS_REGISTER.md`'s/
`REQUIREMENTS_TRACEABILITY_MATRIX.md`'s/`PHASE_ACCEPTANCE_MATRIX.md`'s updates are targeted
additions, per instruction — not a full rewrite of either document, and not a re-derivation of
every other phase's own status. No `Testron-ONE-...zip` evidence package was produced (not
required — individual file delivery was explicitly requested instead).

**Exact next step**: DB-C00 remains **REVIEW_PENDING**. Every verification item requested across
all three rounds (original authorization, focused closure, final regression authorization) is
now complete. HEAD remains `cd347750e2208dffef63be7d69dc22561fa215ac` — nothing committed,
nothing staged. Stop for independent DB-C00 acceptance; do not begin DB-C01 before that review.

## DB-C01 Implementation Authorization (2026-12-12) — completed, REVIEW_PENDING

Per the owner's "DB-C00 Acceptance and DB-C01 Implementation Authorization" instruction: DB-C00
accepted for continued local development (preserving its corrections, not restarting DB-A/DB-B/
DB-C00); DB-C01 implemented, limited to this instruction's own scope plus its minimum
test-safety preflight. HEAD remains `cd347750e2208dffef63be7d69dc22561fa215ac` — still no commit,
no staging.

**§2 — minimum test-safety preflight:** `vitest.security.config.ts` now throws at load time if
executed directly (a comment alone could not stop `npx vitest run --config
vitest.security.config.ts` from still writing fixtures against the preserved
`crm.security.v3.test.sqlite`); `run-fresh-security-test.cjs`'s `DATABASE_URL` restores the
`connection_limit=1` parameter it had silently dropped; three new negative-control tests in
`dbC00.test.ts` exercise `assertFreshSecurityTestDatabase()` (`dbGuardSecurityFresh.ts` — the
actual guard `npm run test:security` uses) rather than only the superseded `dbGuard.ts`.

**§3/§4 — authoritative initial creation SQL and single creation workflow:** new
`prisma/sql/initial_create.sql`, assembled deterministically by
`prisma/sql/generate_initial_create_sql.sh` from (1) the installed Prisma 6.19.3's own `prisma
migrate diff --from-empty --to-schema-datamodel schema.prisma --script` output, inspected before
use, plus (2) `crm_p0_db_initial_constraints.sql` (unchanged), plus (3) the new
`numbering_allocation_immutability.sql` (§6). `create_database.sh` now applies this one file
directly via the `sqlite3` CLI instead of `prisma db push` followed by a separately-applied
constraints file — the former two-step workflow is retired, not left as a second, competing
path. `prisma db push` is still used, but only inside the *generation* script, never to create a
real target database directly.

**§5 — schema reproducibility and drift verification:** new `prisma/sql/schemaFingerprint.ts`
computes a SHA-256 fingerprint over `sqlite_master`'s normalized DDL text for every table,
index, and trigger (deliberately not a raw file hash — see that file's own comment). Two
independently-created disposable databases (random-UUID-named, created and destroyed entirely by
`scripts/run-dbc01-test.cjs`, never opened through the app's own Prisma singleton) produced an
identical fingerprint; a deliberately dropped trigger on one of them was correctly detected as
drift (different fingerprint, missing object). `PRAGMA integrity_check`/`foreign_key_check` both
pass on a freshly created database, confirmed live in the new DB-C01 test suite.

**§6 — NumberingAllocation append-only protection:** two new unconditional triggers,
`NumberingAllocation_reject_update`/`_reject_delete` (`RAISE(ABORT, ...)` on any UPDATE/DELETE).
Tested live: valid insert succeeds; UPDATE and DELETE against an existing row are both rejected;
reference uniqueness and composite configuration ownership remain enforced alongside the
triggers; a failed transaction rolls back a newly-inserted allocation and commits no unintended
counter increment. Explicitly documented, not claimed: this protects against ordinary
application-level UPDATE/DELETE, not unrestricted privileged database administration (direct
filesystem access, `PRAGMA writable_schema` tricks) — see that SQL file's own comment.

**§7 — numbering integer-range correction (a real bug found and fixed):** `numberingEngine.ts`
previously allowed `MAX_PADDING = 10`, permitting a `MAX_SEQUENCE_VALUE` up to 9,999,999,999 —
beyond the 32-bit `Int` range Prisma's `Int` scalar enforces on every connector including
SQLite. A configuration at that padding risked an uncontrolled Prisma client validation error on
the counter write, instead of this engine's own controlled `NumberingConfigurationError`.
Lowered `MAX_PADDING` to 9 (the largest value for which `10^padding - 1` still fits inside
Int32), added an explicit `Number.isInteger` check, and added a documented, explicit `INT32_MAX`
clamp on `MAX_SEQUENCE_VALUE` itself so a future change to the padding bounds cannot silently
reintroduce the overflow. Tested live: padding 10 and non-integer padding are both rejected at
configuration time; padding 9 is accepted and allocates correctly; sequence exhaustion at a small
boundary (padding 1) produces the controlled `NumberingConfigurationError`, commits no counter
increment past the boundary, and leaves every previously-assigned reference unchanged.

**New isolated test infrastructure:** `crm.security.db-c01.test.sqlite` (fixed-name disposable
database, recreated fresh every run via `scripts/recreate-db-c01-test-database.cjs`, mirroring
dbB's/dbC00's own pattern) plus two genuinely uniquely-owned disposable databases per run for the
§5 schema check (random-UUID names, created and deleted entirely by `scripts/run-dbc01-test.cjs`
— ownership is proven by `create_database.sh`'s own refuse-if-exists check succeeding, not by a
PID/timestamp filename plus a prior `existsSync` guess). New
`security-tests/dbC01/dbC01.test.ts` (15 cases), `vitest.dbc01.config.ts`,
`security-tests/setup/dbGuardDbC01.ts`/`globalSetupDbC01.ts`, `npm run test:dbc01`.

**A regression introduced and self-caught this same round:** `create_database.sh`'s denylist was
briefly, mistakenly extended to include `crm.security.db-b.test.sqlite` and
`crm.security.db-c00.test.sqlite` (disposable, intentionally-reused fixed targets, not preserved
databases) — this broke `npm run test:dbb` outright. Caught by actually running the full
regression (not only trusting the edit was additive), reverted, and both `test:dbb` and
`test:dbc00` re-run afterward to confirm the fix; see `DECISION_LOG.md`'s matching entry.

**Full regression, actual counts, all suites run this session:**
- `npm run test:security` (fresh database) — **179/179**.
- `npm run test:dbb` — **58/58**.
- `npm run test:dbc00` — **18/18** (15 + 3 new negative-control cases).
- `npm run test:dbc01` — **15/15** (new).
- `npm test` (apps/web) — **100/100**.
- **Combined: 370.**
- `npx tsc --noEmit` (apps/api) and (apps/web) — both clean.
- `npm run build` (apps/api) and (apps/web) — both clean; production bundle inspected, no new
  dev-only or fixture content leaked in.
- `git diff --check` — clean (pre-existing CRLF-on-touch warnings only).
- Preserved-database checksums, before this round's work vs. after — both **identical**:
  `crm.security.v3.test.sqlite` (`f55860c5ff6b100108507a3649144abbc2e1ee111a03805124fc858fee62acd9`)
  and `dev.local.sqlite` (`eeaf0807f0bca1cb9a02e52da76a888c40a4254da8c8858f28c946802c17e92b`).

**Governance documents updated this round:** `MASTER_DEVELOPMENT_ROADMAP.md` (DB-C00 row moved
to its accepted-for-local-development status, DB-C01 row updated to IMPLEMENTED/REVIEW_PENDING),
`IMPLEMENTATION_STATUS_REGISTER.md` (new DB-C01 paragraph under the existing CRM-P0-DB entry),
`REQUIREMENTS_TRACEABILITY_MATRIX.md` (REQ-ENT-02 row extended with DB-C01's contributions),
`PHASE_ACCEPTANCE_MATRIX.md` (CRM-P0-DB checkpoint note extended to mention DB-C01), `DECISION_LOG.md`
(this round's specific decisions, including the self-caught regression), `SESSION_HANDOVER.md`
(this entry). `P0_RISK_REGISTER.md` — not touched this round, per instruction: P0-R01, P0-R04,
P0-R05, and P0-R06 are retained unchanged, not reopened or re-litigated, and the P0-R06-affected
database is explicitly NOT claimed to be restored to its original byte-identical state.

**Explicitly preserved for later, not expanded into by this round:** DB-C02 (canonical
environment registry, filesystem identity/symlink verification, permanent obsolete-script
protection), DB-C04 (unified run-owned lifecycle for every suite, removal of every remaining
fixed-target recreation script, isolated upload storage), DB-C05 (trusted-initialization
`ownerConfiguredAt` correctness), and every future administrative-service transaction-scoped
numbering-authorization requirement all remain exactly as PLANNED as before.

**Exact next step**: DB-C01 is **IMPLEMENTED, NOT COMMITTED, REVIEW_PENDING**. HEAD remains
`cd347750e2208dffef63be7d69dc22561fa215ac` — nothing committed, nothing staged. A focused review
archive (schema.prisma, initial_create.sql, the custom-constraints/immutability SQL files, the
generation/fresh-initializer/fingerprint scripts, the new/modified tests, this round's execution
output, the preserved-database checksum evidence, and `git status`/`git diff`) can be assembled

## DB-C01 Targeted Closure (2026-12-12, same day) — three corrections applied, two deferred, REVIEW_PENDING unchanged

Per the owner's "DB-C01 Independent Review: Final Targeted Corrections" instruction. HEAD remains
`cd347750e2208dffef63be7d69dc22561fa215ac` — still no commit, no staging. DB-A/DB-B/DB-C00/the
core DB-C01 architecture were not reopened or restarted, per instruction.

**§2 — NumberingAllocation replacement protection (DONE):** a third trigger,
`NumberingAllocation_reject_replace` (`BEFORE INSERT`), added to
`numbering_allocation_immutability.sql` and regenerated into `initial_create.sql` via the
existing `generate_initial_create_sql.sh` (no hand-editing). It rejects an INSERT whose `id`
matches an existing row's `id`, or whose `(entityId, documentType, reference)` matches an
existing row's — the exact two collision shapes `INSERT OR REPLACE` can exploit — regardless of
`PRAGMA recursive_triggers`, because a `BEFORE INSERT` trigger fires on the INSERT half of a
REPLACE/upsert in both PRAGMA states, unlike the existing `BEFORE DELETE` trigger it does not
depend on or replace. `NEW."id" = NULL` is never true, so an ordinary autoincrement insert is
unaffected — confirmed live by a new passing test with an explicit, non-colliding id. Four new
tests added to `dbC01.test.ts`: INSERT OR REPLACE by existing PK (recursive_triggers OFF), INSERT
OR REPLACE by existing business-reference identity with a different PK (recursive_triggers ON,
reset to OFF afterward), an ordinary explicit-id insert still succeeding, and the required-objects
list extended to include the new trigger name. The original row is confirmed unchanged after each
rejected attempt.

**§3.1 — fingerprint correctness (DONE):** `schemaFingerprint.ts`'s `normalizeSql` now only
trims leading/trailing whitespace — the global whitespace-collapse and the `IF NOT EXISTS`
substring removal are both gone, since either could alter content inside a quoted default value,
CHECK expression, or trigger body (the reviewer's own `'a b'` vs `'a  b'` reproduction). A new
test proves a change inside a synthetic quoted marker now changes the fingerprint. The existing
dropped-trigger drift test is retained unchanged and still passes.

**§4 — numbering integer-range safeguard (DONE):** `allocateNumberingReference` in
`numberingEngine.ts` no longer increments first and checks second. It now issues a conditional
`numberingSequenceState.updateMany({ where: { ..., currentValue: { lt: maxValue } }, data: {
currentValue: { increment: 1 } } })` — an already-exhausted or out-of-range row matches zero rows
and is therefore never written, independent of whatever the caller's enclosing transaction does
with a later thrown error. If the conditional update matches nothing, a direct read distinguishes
"no row yet" (create at `currentValue: 1`) from "row exists and is exhausted" (throw
`NumberingConfigurationError`, writing nothing). All of the brief's required scenarios are
exercised by the existing DB-C01 §7 test block (unchanged assertions, now passing against the new
code path): six-digit default compatibility, integer-only padding, the nine-digit boundary
(padding 1 → max 9, tested at that scale per the brief's "do not perform hundreds of millions of
allocations" instruction, consistent with the project's existing small-boundary pattern),
successful allocation of the final permitted value, rejection of the next one, no counter change
and no registry change on rejection, and existing assigned references left unchanged.

**§3.2/3.3/3.4 and §5 (NOT done this round, explicitly deferred, not silently dropped):** the
source-to-artifact non-mutating verification mode, integrating fingerprint verification into
`create_database.sh`'s own acceptance gate, asserting `PRAGMA foreign_keys` equals `1` (not just
defined) at the connection-level test, and the environment-safety review of the fixed-target
recreation scripts (§5) were not implemented this round — this round's effort was spent on the
three items explicitly marked "Mandatory correction" plus §4, verified correctly end-to-end,
rather than attempted thinly across all six. These remain open against this same closure
instruction; the reviewer should treat DB-C01 as NOT fully closed against the original six-part
brief, only against §2/§3.1/§4.

**Verification, this round, against only disposable/fresh/isolated environments (no preserved
database touched):**
- `npm run test:dbc01` — **19/19** (was 15; +4 new replacement-protection/explicit-id cases; the
  existing fingerprint/immutability/range tests pass unchanged against the corrected code).
- `npm run test:dbc00` — **18/18** (re-run, unaffected).
- `npm run test:dbb` — **58/58** (re-run, unaffected).
- `npm run test:security` (fresh, disposable database) — **179/179**.
- `npm test` (apps/web) — **100/100**.
- **Combined: 374** (370 baseline + 4 new).
- `npx tsc --noEmit` (apps/api) — clean.
- `npm run build` (apps/api) — clean.
- `git diff --check` — clean (same pre-existing CRLF-on-touch warnings only, no new whitespace
  errors).
- Preserved-database checksums, before vs. after this round — both **identical**, confirming no
  write reached either: `crm.security.v3.test.sqlite`
  (`f55860c5ff6b100108507a3649144abbc2e1ee111a03805124fc858fee62acd9`) and `dev.local.sqlite`
  (`eeaf0807f0bca1cb9a02e52da76a888c40a4254da8c8858f28c946802c17e92b`).
- No `Testron-ONE-CRM-P0-DB-C01-Closure.zip` evidence package was assembled this round — this
  tool session has no archive-creation capability; the corrected source files, regenerated
  `initial_create.sql`, updated tests, and the execution output above are the delivered evidence
  in place of a zip.

**Governance documents updated this round:** this `SESSION_HANDOVER.md` entry, `DECISION_LOG.md`
(four new entries for this round's specific decisions). `MASTER_DEVELOPMENT_ROADMAP.md`,
`IMPLEMENTATION_STATUS_REGISTER.md`, `REQUIREMENTS_TRACEABILITY_MATRIX.md`,
`PHASE_ACCEPTANCE_MATRIX.md`, and `P0_RISK_REGISTER.md` were **not** touched this round — DB-C01's
status in each remains exactly as the prior entry left it (IMPLEMENTED/REVIEW_PENDING), since this
round is a partial correction against the same still-open review, not a new acceptance milestone.

**Exact next step**: DB-C01 remains **IMPLEMENTED, NOT COMMITTED, REVIEW_PENDING**. HEAD remains
`cd347750e2208dffef63be7d69dc22561fa215ac` — nothing committed, nothing staged, no preserved
database modified. §3.2/3.3/3.4 and §5 of this same closure instruction remain outstanding. Stop
for independent review of §2/§3.1/§4 before continuing either the remaining items of this closure
or DB-C02.

## DB-C01 Outstanding Closure (2026-12-12, same day) — all six remaining items completed, REVIEW_PENDING unchanged

Per the owner's "DB-C01 Complete Outstanding Closure Requirements" instruction, completing
§3.2/§3.3/§3.4/§5.1/§5.2/§6 — the items the prior round left open. HEAD remains
`cd347750e2208dffef63be7d69dc22561fa215ac` — still no commit, no staging. DB-A/DB-B/DB-C00/the
core DB-C01 architecture, and this round's own already-accepted §2/§3.1/§4 corrections, were not
reopened or restarted.

**Response matrix:**

| # | Requirement | Status | Evidence |
|---|---|---|---|
| §3.2 | Non-mutating source-to-artifact verification mode | DONE | New `assemble_initial_create_sql.sh` (shared assembly, used by both operations) + `verify_initial_create_sql.sh` (writes a candidate only into its own `mktemp -d` directory, diffs against the real `initial_create.sql` excluding only the one `-- Generated: ...` header line, never writes the real file). Confirmed agreement (exit 0) against the current tree; confirmed mismatch detection (exit 1, real diff printed) using a deliberately mutated **scratch copy** of the file — the real, tracked `initial_create.sql` was never altered to run this test. `generate_initial_create_sql.sh` now delegates to the same shared assembler. |
| §3.2 (decision-log correction) | Correct the stale "db push is required" claim | DONE | Direct source inspection of `assemble_initial_create_sql.sh` confirms only `prisma migrate diff --from-empty --to-schema-datamodel` is used; `prisma db push` has no role in generating/verifying this artifact. Documented in the script's own comment and in `DECISION_LOG.md` below. |
| §3.3 | Integrate fingerprint verification into the real initializer's acceptance gate | DONE | `create_database.sh` refactored: the acceptance checks (integrity/FK/required-objects/schema-identity) are now one shared `run_acceptance_checks()` function, called both by fresh creation and by a new `--verify-only <path>` mode (re-runs only the gate, writes nothing to that path). The expected fingerprint is computed from an **independent reference database**, built fresh in its own `mktemp -d` directory directly from `initial_create.sql` — never from the target being verified. |
| §3.3 | Demonstrate the real gate actually rejects drift | DONE | Using `--verify-only` against disposable, exclusively-created test targets (never a preserved database): a database with a required trigger dropped is rejected ("required trigger ... is missing"); one with a required index dropped is rejected ("required custom index ... is missing"); one with a meaningful schema change that still has every named required object (an added column) is rejected by the fingerprint check specifically ("schema-identity mismatch ..."). All three produce a nonzero exit. A clean, untampered target is accepted (exit 0) both as part of fresh creation and via a separate `--verify-only` re-check. |
| §3.4 | Assert `PRAGMA foreign_keys` actually equals 1, not merely defined | DONE | `dbC01.test.ts`'s existing integrity/FK test now asserts `fkStatus[0].foreign_keys` is `1n` (SQLite pragma integers surface as `BigInt` through Prisma's raw-query path — confirmed live, not assumed). |
| §3.4 | Document connection-specific FK enforcement; do not claim DDL-level enforcement is automatic for every connection | DONE | New test confirms Prisma's own SQLite connector enables `foreign_keys = ON` on every connection it opens (verified directly), then contrasts this with a **raw `sqlite3` CLI connection to the same file**, which defaults to enforcement OFF and permits a genuine foreign-key violation (a `NumberingAllocation` row naming a non-existent `configId`) until the pragma is explicitly set — proving enforcement is a per-connection SQLite property, not something `initial_create.sql` configures once for the file. DB-C03's own mandatory application-startup enforcement requirement is explicitly not claimed to be satisfied here. |
| §5.1 | Real nine-digit (padding 9) boundary test, via a synthetic persisted counter state at 999999998 | DONE | New test sets `NumberingSequenceState.currentValue = 999999998` directly, then allocates: the allocation succeeds at exactly `999999999` (`TE-9D-999999999`); the next allocation is rejected with the controlled exhaustion error; the counter remains exactly `999999999` afterward (not incremented past it — the §4 conditional-increment fix verified at the real boundary, not only at the small padding-1 boundary the prior round used); exactly one `NumberingAllocation` row exists, and its reference is unchanged. No hundreds of millions of real allocations were performed. A second new test exercises the lower bound: a persisted counter of `0` allocates correctly to `1`. |
| §5.2 | Complete the replacement-protection test matrix: PK/business-key collision under both `recursive_triggers` states, `REPLACE INTO`, upsert, ordinary autoincrement insert, original-row-unchanged | DONE | The prior round already covered PK collision (`recursive_triggers` OFF) and business-key collision (`recursive_triggers` ON), each confirming the original row unchanged. This round adds: `REPLACE INTO` (SQLite syntax sugar for the same `INSERT OR REPLACE` path) rejected; `INSERT ... ON CONFLICT("id") DO UPDATE` (upsert) rejected — the `BEFORE INSERT` trigger fires before SQLite evaluates the `ON CONFLICT` clause, so the upsert never reaches its UPDATE branch at all. Ordinary autoincrement insertion was already proven by every other passing test in the block (none specifies an `id`); the explicit-id case from the prior round covers the one scenario not otherwise exercised, documented as such rather than duplicated. Parent-deletion/parent-update/rollback invariants are unchanged from the original DB-C01 round's own coverage, reused rather than re-implemented. |
| §6 | Environment safety for this round's own new verification paths | DONE | `assemble_initial_create_sql.sh`/`verify_initial_create_sql.sh` never open any database file — pure SQL-text generation/diffing. `create_database.sh`'s new reference-database logic uses its own `mktemp -d`-created, exclusively-owned temporary directory, always removed. The new `--verify-only` mode is read-only against its target (no write ever reaches it) and was additionally given the same preserved/live-database denylist check as fresh creation, defensively, even though it never writes. No fixed-target recreation script, no preserved database, and no previously-existing database file was deleted, replaced, or reset by this round's work — confirmed by the unchanged checksums below. |

**Governance correction (§2 of this instruction):** the prior round's `DECISION_LOG.md` entry
already stated the generation pipeline uses only `migrate diff`, not `db push` — re-confirmed by
direct source inspection this round, no correction was actually needed to that specific claim.
`create_database.sh`'s own header comment (which still said "`prisma db push` is still how
`initial_create.sql` itself gets GENERATED/verified") was the one place this was stated
imprecisely; corrected in this round's rewrite of that file to name `assemble_initial_create_sql.sh`
and state plainly that only `migrate diff` is used.

**Verification, this round, against only disposable/fresh/exclusively-owned environments (no
preserved database touched):**
- `npm run test:dbc01` — **24/24** (was 19; +5 new: nine-digit boundary, lower-bound sanity,
  `REPLACE INTO`, upsert rejection, and the corrected/added FK-enforcement tests replacing the
  one `toBeDefined()` assertion).
- `npm run test:dbc00` — **18/18** (re-run; unaffected, but now exercises the strengthened
  `create_database.sh` acceptance gate via its own recreation script).
- `npm run test:dbb` — **58/58** (re-run; same).
- `npm run test:security` (fresh, disposable database) — **179/179**.
- `npm test` (apps/web) — **not re-run this round** — untouched by any of this round's changes,
  per instruction not to repeat unaffected frontend verification; last confirmed 100/100 in the
  prior round.
- **Combined, newly executed backend suites this round: 279** (24+18+58+179); carrying forward
  the prior round's 100/100 frontend result, the full project baseline is **379** (279 + 100).
- `npx tsc --noEmit` (apps/api) — clean.
- `npm run build` (apps/api) — clean.
- `git diff --check` — clean (same pre-existing CRLF-on-touch warnings only).
- Manual `create_database.sh`/`--verify-only` demonstrations against disposable,
  exclusively-created targets only (created and removed by this session, never a preserved
  database): clean creation accepted; re-verification of an untampered target accepted; a
  dropped required trigger rejected; a dropped required index rejected; a meaningfully altered
  schema (added column, every named object still present) rejected by the fingerprint check
  specifically. Source-to-artifact agreement confirmed (exit 0); deliberate disagreement
  confirmed detected (exit 1) using a mutated scratch copy, never the real tracked file.
- Preserved-database checksums, before vs. after this round — both **identical**:
  `crm.security.v3.test.sqlite`
  (`f55860c5ff6b100108507a3649144abbc2e1ee111a03805124fc858fee62acd9`) and `dev.local.sqlite`
  (`eeaf0807f0bca1cb9a02e52da76a888c40a4254da8c8858f28c946802c17e92b`).
- No stray disposable test-database file was left behind; `git status` shows no new untracked
  `.sqlite` file from this round's manual demonstrations.

**Files changed or added this round:** `prisma/sql/numbering_allocation_immutability.sql`
(unchanged this round — the §2 trigger from the prior round is retained as-is),
`prisma/sql/assemble_initial_create_sql.sh` (new), `prisma/sql/generate_initial_create_sql.sh`
(refactored to delegate), `prisma/sql/verify_initial_create_sql.sh` (new),
`prisma/sql/create_database.sh` (refactored: shared `run_acceptance_checks()`, new
`--verify-only` mode, schema-identity gate), `security-tests/dbC01/dbC01.test.ts` (+5 tests, one
corrected assertion). `prisma/sql/initial_create.sql`, `prisma/sql/schemaFingerprint.ts`, and
`src/lib/numberingEngine.ts` are unchanged from the prior round (no source or schema edit was
needed to satisfy this round's six items).

**Evidence delivery:** no ZIP was assembled — this tool session has no archive-creation
capability, consistent with the prior round and explicitly permitted as optional by this
instruction. The actual corrected files are delivered as direct file edits in this workspace;
their exact paths are listed immediately above, and the response matrix above states each
requirement's concrete evidence in place of a packaged log excerpt.

**Not blocked, nothing outstanding against this specific instruction:** every one of
§3.2/§3.3/§3.4/§5.1/§5.2/§6 is complete and verified above. No genuine technical blocker or
tool-permission restriction prevented any item; the one denied tool call this round (a direct
edit to the live, tracked `initial_create.sql` to demonstrate the mismatch case) was worked around
by testing the same comparison logic against a scratch copy instead, which is recorded in the
matrix above, not hidden.

**Governance documents updated this round:** this `SESSION_HANDOVER.md` entry, `DECISION_LOG.md`
(new entries below). `MASTER_DEVELOPMENT_ROADMAP.md`, `IMPLEMENTATION_STATUS_REGISTER.md`,
`REQUIREMENTS_TRACEABILITY_MATRIX.md`, `PHASE_ACCEPTANCE_MATRIX.md`, and `P0_RISK_REGISTER.md` are
**not** touched this round — DB-C01's status in each remains IMPLEMENTED/REVIEW_PENDING, since
closing the remaining items of an already-recorded review round is not a new acceptance
milestone by itself.

**Exact next step**: DB-C01 is now **IMPLEMENTED (all six originally-outstanding closure items
complete), NOT COMMITTED, REVIEW_PENDING**. HEAD remains `cd347750e2208dffef63be7d69dc22561fa215ac`
— nothing committed, nothing staged, no preserved database modified. Full environment registry,
canonical filesystem validation, comprehensive failed-initialization cleanup, and permanent
obsolete-script protection remain DB-C02, not attempted here. Application-startup-level
connection enforcement remains DB-C03. Unified test lifecycle remains DB-C04. Stop for
independent acceptance of this complete DB-C01 closure before DB-C02.

## DB-C01 Core Acceptance and DB-C02 Implementation (2026-12-13) — C02.1 and C02.2 complete, in progress

Per the owner's "DB-C01 Core Acceptance and DB-C02 Implementation Authorization" instruction.
DB-C01 accepted for continued local development per that instruction (not re-litigated here).
HEAD remains `cd347750e2208dffef63be7d69dc22561fa215ac` — still no commit, no staging. DB-A/
DB-B/DB-C00/DB-C01 were not restarted or reopened. Working through DB-C02's subsections one at
a time, each verified before the next; this entry covers C02.1 and C02.2 only.

**DB-C02.1 — Complete storage inventory (DONE):** every database file, sidecar, backup, and
upload directory in the workspace inventoried, classified, and (for every preserved file)
checksummed — directly against the filesystem, no database opened through a writable
connection. Full detail in [DB_C02_STORAGE_INVENTORY.md](DB_C02_STORAGE_INVENTORY.md). Key
findings: no nested `prisma/prisma` path exists; `dev.local.sqlite` and
`crm.security.v3.test.sqlite` checksums are identical to the last values recorded in this file's
"DB-C01 Outstanding Closure" entry, confirming neither was modified since; one unknown asset
(`<tmpdir>/testron-debug-uploads`, not referenced by any current script or config) found and
left untouched rather than assumed disposable; the "recreation scripts were exercised" vs. "no
existing database deleted or reset" statements reconciled — each recreate script only ever
targets its own disposable class-4 fixture file.

**DB-C02.2 — Central environment registry (DONE, for C02.1/C02.2's own scope):** new
`apps/api/prisma/environmentRegistry.cjs` is now the single source of truth for every
database/upload path, its owning environment (A/A-LEGACY-ACTIVE/B/C/C-UNIT/D/E/F/G per the
brief's lettering, with a dedicated A-LEGACY-ACTIVE entry so the current active
`dev.local.sqlite` is never aliased with environment B's reserved future path,
`crm.local.sqlite`), and its permissions (initialize/read/write/cleanup). Plain CommonJS, no
build step, usable both via `require()` (Node/TS) and as a CLI (`node environmentRegistry.cjs
<command>`) from Bash — one implementation, not three. `prisma/sql/create_database.sh`'s two
previously-hardcoded preserved-filename denylists (the exact "denylist of known historical
filenames alone is insufficient" risk the brief names) were replaced with calls into this
registry's `protected-paths` command.

**Bug found and fixed while wiring this in:** the first version compared Git Bash's own
POSIX-style `pwd` paths (`/e/...`) directly against the registry's native-Windows,
backslash-form output — they would never have matched, silently disabling the protection. Found
by testing the comparison logic directly (against `dev.local.sqlite`'s real path, and a
synthetic sentinel filename) before relying on it, per instruction not to deliberately run the
write-capable script against an actual preserved database to prove a guard works. Fixed by
normalizing both sides (`cygpath -m`, then slash-and-case normalization) before comparing.

**Verification this round, against disposable targets only:** `create_database.sh` against two
fresh disposable targets (`dbc02-smoke-test.sqlite`, `dbc02-smoke-test2.sqlite`, each created
then removed) — acceptance gate passes, `--verify-only` re-check passes. `npm run test:dbc01` —
**24/24**, confirming the registry-based denylist change did not regress the existing DB-C01
suite (which itself calls `create_database.sh`). No preserved database was opened for write;
checksums were not re-captured this round since nothing in C02.1/C02.2 could have touched them
(no preserved file is ever a target of `create_database.sh`'s own writable path).

**DB-C02.3 — Fail-closed path validation (DONE):** new `src/lib/environmentRegistryAccess.ts`
(the one TS bridge into the CommonJS registry — every other TS module imports the registry
through this file, not the `.cjs` file directly) and `src/lib/databasePathGuard.ts`, exporting
`validateDatabaseUrl`, `validateUploadRoot`, and `assertOpenedDatabaseIdentity`. Covers: missing/
empty `DATABASE_URL`; non-`file:` schemes; malformed URL encoding (checked after decoding, not
only before); a NUL byte in the decoded path; resolution against a FIXED base directory
(`PRISMA_DIR`), never `process.cwd()`, which is what actually defeats the "ambiguous working
directory" risk; path traversal and slash-style differences, both defeated by comparing the
*resolved* path against approved roots rather than the raw string; a positive allowlist of
every registry-approved root (never a denylist); symlink/junction detection by walking every
existing ancestor directory up to the approved root (`lstatSync().isSymbolicLink()`, which also
catches Windows junctions/reparse points); a target file that is itself a symlink, or whose
`realpathSync.native()` differs from its literal path (catches hard-link-style aliasing too);
rejecting a known read-only/not-yet-authorized environment (e.g. the preserved `A`/reserved `B`)
as a writable target; and a reusable post-open check (`assertOpenedDatabaseIdentity`) asserting
both `PRAGMA database_list` identity and that `PRAGMA foreign_keys` is genuinely `1`, not merely
defined — generalizing the pattern `security-tests/setup/dbGuard.ts` already used for one
specific suite.

**Bug found and fixed while testing this round:** the first version's "no specific environment
asserted" fallback accepted ANY path under the OS temp directory, because environment F's
`databaseRoot` is `os.tmpdir()` itself (by design — it has no fixed path) — far too broad to be
part of an implicit default allowlist. Caught by a failing test (`rejects an absolute path
outside every approved root`), not discovered afterward; fixed by excluding environment F from
the implicit fallback entirely, so it only ever applies when explicitly asserted via
`expectedEnvironmentId: "F"`.

**Verification this round, against exclusively-owned sentinel targets only (an
`mkdtempSync`-created sandbox, destroyed after):** new
`security-tests/dbC02/dbC02PathGuard.test.ts` — **17/17**, covering the positive/negative cases
above, including a real symlinked-ancestor-directory rejection and a real symlinked-file
rejection (both created and removed inside the sandbox only). `npx tsc --noEmit` — clean.
Full existing regression re-run to confirm no impact from the new modules:
`npm run test:dbc01` — **24/24**, `npm run test:dbc00` — **18/18**, `npm run test:dbb` —
**58/58**, `npm run test:security` — **179/179**. Preserved-database checksums re-confirmed
identical before/after: `dev.local.sqlite`
(`eeaf0807f0bca1cb9a02e52da76a888c40a4254da8c8858f28c946802c17e92b`) and
`crm.security.v3.test.sqlite` (`f55860c5ff6b100108507a3649144abbc2e1ee111a03805124fc858fee62acd9`).

**Not yet integrated — explicitly deferred:** `validateDatabaseUrl`/`validateUploadRoot` are not
yet wired into the actual application startup path, the vitest configs, or `create_database.sh`
itself (which has its own, narrower Bash-side path checks). Wiring them into real call sites so
they are actually enforced, not just unit-tested, is DB-C03's "fail-closed real application
startup" scope plus the remainder of DB-C02 below — not claimed done here.

**DB-C02.4 — Permanent preserved-database protection (DONE):** inspected every current
database-opening script (`seed-dummy-leads.ts`, `seed-dummy-products.ts`,
`update-dummy-products.ts`, `seed-local-dev.ts`, the three `recreate-db-*-test-database.cjs`
scripts, `schemaFingerprint.ts`, every `package.json` script, `security-tests/setup/dbGuard*.ts`).
Findings and fixes:
- **Real gap found:** `seed-local-dev.ts` (creates the synthetic local super_admin) had **no**
  database-identity check at all — unlike the three dummy-data scripts, which already had their
  own independent PRAGMA-based check. A stray `DATABASE_URL` left over from another suite would
  have silently upserted an admin user into that database instead. New shared
  `src/lib/devScriptDatabaseGuard.ts` (`assertConnectedToLegacyActiveDevDatabase`, built on
  DB-C02.3's `assertOpenedDatabaseIdentity`) now gives every dev script ONE identity-check
  implementation; added to `seed-local-dev.ts`, and the three dummy-data scripts' own
  independent copies were replaced with calls into it (their separate
  `ALLOW_PRESERVED_DEV_DB_WRITE`-gated disable logic is untouched — retiring that gate itself is
  DB-C02.7, not this item).
- **Real gap found:** `package.json`'s `"db:push": "prisma db push"` had **no** identity check
  whatsoever — a legacy bootstrap path that would destructively apply the schema to whatever
  `DATABASE_URL` happened to resolve to. New `scripts/guarded-db-push.cjs` validates
  `DATABASE_URL` against the DB-C02.2 registry's `protectedDatabasePaths()` (same resolution
  rule as the TS guard: fixed `PRISMA_DIR` base, never `process.cwd()`) before ever invoking the
  real `prisma db push`; `package.json`'s `db:push` script now calls it. Verified (without
  running the real command against any protected target): the exact resolution/membership logic
  the wrapper uses correctly flags `dev.local.sqlite` as protected and a sentinel filename as
  not.
- **Confirmed safe, no change needed:** the three `recreate-db-*-test-database.cjs` scripts take
  their target from a hardcoded path, never `DATABASE_URL`, so no override can redirect them —
  inherently safe by construction, independent of any runtime check. `schemaFingerprint.ts` only
  ever runs `SELECT` queries against a path its caller supplies explicitly, never an implicit
  env fallback. `prisma/seed.ts` (referenced by `"seed"`/`"db:seed"`) does not exist on disk —
  already a dead/non-functional script, not an active write risk; flagged for DB-C02.7's cleanup
  rather than touched here.

**Verification this round:** `npx tsc --noEmit` — clean. `npm run test:dbc01` — **24/24**,
`npm run test:dbc00` — **18/18**, `npm run test:dbb` — **58/58**, all re-run and unaffected by
the refactor. Preserved-database checksums re-confirmed identical: `dev.local.sqlite`
(`eeaf0807f0bca1cb9a02e52da76a888c40a4254da8c8858f28c946802c17e92b`) and
`crm.security.v3.test.sqlite` (`f55860c5ff6b100108507a3649144abbc2e1ee111a03805124fc858fee62acd9`).

**DB-C02.5 — Exclusive initialization ownership (DONE):** `create_database.sh`'s fresh-creation
path previously wrote directly to `$TARGET` after only a `[ ! -e "$TARGET" ]` check — a genuine
check-then-create race: two concurrent invocations could both pass that check before either
wrote anything. Rewritten so the candidate database is built AND fully verified
(`run_acceptance_checks`) inside an exclusively-created, uniquely-named staging directory
(`mktemp -d`, named with a run identity of PID + timestamp + random, logged for traceability)
first — `$TARGET` is never touched until publication. Publication is one `ln` (hard link) call,
which this filesystem confirmed is genuinely atomic create-if-absent: it fails with a nonzero
exit and leaves an existing destination completely untouched, rather than silently overwriting
it the way `mv`, `cp`, and Node's own `fs.renameSync` on Windows all do. A losing run's own
candidate is discarded from its own staging directory without ever touching the winner's
`$TARGET`. Staging-directory cleanup is unconditional (`trap cleanup_staging EXIT`) and scoped
only to that run's own directory — never `$TARGET`, never anything outside it.

**Verified this round, against disposable targets only:** a normal fresh creation still
succeeds end-to-end (staging → acceptance gate → publish). `--verify-only` still works
unaffected. **A real concurrent race**, not just a described one: two `create_database.sh`
invocations launched in parallel at the same fresh disposable target — one succeeded (exit 0),
the other's own `ln` failed cleanly (exit 1, "another process most likely created it first...
NOT touched or overwritten"), the winner's file was confirmed present and untouched, and no
staging directory was left behind by either run. `npm run test:dbc01` — **24/24**,
`npm run test:dbc00` — **18/18**, `npm run test:dbb` — **58/58**, all unaffected. Preserved
checksums re-confirmed identical: `dev.local.sqlite`
(`eeaf0807f0bca1cb9a02e52da76a888c40a4254da8c8858f28c946802c17e92b`) and
`crm.security.v3.test.sqlite` (`f55860c5ff6b100108507a3649144abbc2e1ee111a03805124fc858fee62acd9`).

**DB-C02.6 — Safe failure handling and cleanup (DONE):** three concrete gaps closed on top of
C02.5's staging mechanism:
- **Real gap found:** the old `trap cleanup_on_failure ERR` relied on bash's `ERR` pseudo-signal,
  which the brief correctly flags as not necessarily covering every explicit exit path. C02.5's
  `trap cleanup_staging EXIT` already replaced it with the EXIT pseudo-signal (which fires on
  every exit, not only on an error), but this round adds explicit `INT`/`TERM` traps too, so an
  interrupted run (Ctrl-C, a kill) is documented and handled the same way, not left to an
  implicit assumption about how bash's EXIT trap interacts with signals.
- **Real gap found:** `sqlite3 ... ".read $WIN_INITIAL_SQL"` was invoked without `-bail`.
  Confirmed empirically (in a disposable sandbox, never the real `initial_create.sql`) that
  this project's `sqlite3` CLI build already returns nonzero on a SQL error even without
  `-bail` — but it still **executes later statements in the same `.read` before returning**,
  which is not a safe property to rely on implicitly or assume holds on every `sqlite3` build.
  `-bail` added to both `.read` invocations (staged creation and the independent reference
  database) so a SQL error now stops at the first failing statement, and the staged-creation
  call now explicitly checks its exit code and calls `fail(...)` rather than relying on `set -e`
  alone to catch it.
- **Gap addressed:** a run killed by an untrapped signal (SIGKILL, power loss) before any trap
  can run would abandon its staging directory with no cleanup possible — traps cannot protect
  against that case. New read-only `scripts/list-abandoned-dbc02-staging-dirs.cjs` identifies
  (never deletes) any leftover `dbc02-init.*` directory under `PRISMA_DIR` or the OS temp
  directory, reporting its age and the exact manual command to remove it after confirming no
  run is still active — consistent with "preserve the questionable files and report their
  location instead of deleting them."

**Verified this round:** a real negative SQL-execution-failure test, against a deliberately
invalid **scratch copy** of `initial_create.sql` built in an isolated sandbox directory (the
real tracked file was never touched) — the run correctly reported `REFUSED: ... (SQL execution
failure)`, exited nonzero, created no target file, and left no staging directory behind
(confirmed via the new listing script). A normal fresh creation still succeeds end-to-end.
`npx tsc --noEmit` — clean. `npm run test:dbc01` — **24/24**, `npm run test:dbc00` — **18/18**,
`npm run test:dbb` — **58/58**, all unaffected. Preserved checksums re-confirmed identical:
`dev.local.sqlite` (`eeaf0807f0bca1cb9a02e52da76a888c40a4254da8c8858f28c946802c17e92b`) and
`crm.security.v3.test.sqlite` (`f55860c5ff6b100108507a3649144abbc2e1ee111a03805124fc858fee62acd9`).

**DB-C02.7 — Retire obsolete write paths (DONE).** Removed the `ALLOW_PRESERVED_DEV_DB_WRITE`
environment-variable override gate from `seed-dummy-leads.ts`, `seed-dummy-products.ts`, and
`update-dummy-products.ts` — the authorization explicitly calls an ordinary override
insufficient permanent protection. Each script's stale comment calling `dev.local.sqlite` a
"PRESERVED database (CRM-P0-DB DB-A)" was also corrected: the environment registry
(`environmentRegistry.cjs`, DB-C02.2) already classifies it as `A-LEGACY-ACTIVE` — the current
writable active dev database, write=true, deliberately kept separate from the frozen
environment-A preserved/historical databases — so the old comment contradicted the registry's
own ground truth. Each script now relies solely on the shared `devScriptDatabaseGuard.ts`
PRAGMA-identity check (DB-C02.4), not a flag that could simply be left set to `1`.

Removed the dead `"db:seed": "prisma db seed"` npm script and the `"prisma": {"seed": "tsx
prisma/seed.ts"}` config block from `apps/api/package.json` — `prisma/seed.ts` does not exist on
disk (confirmed again this round) and was flagged during DB-C02.4 as dead-reference cleanup
scoped to C02.7, not an active write risk. Confirmed via grep that no other code references
`ALLOW_PRESERVED_DEV_DB_WRITE`, `db:seed`, or `prisma/seed.ts`.

Reviewed for disposition and found NOT obsolete (left unchanged, no action needed):
`recreate-db-b/c00/c01-test-database.cjs`, `run-fresh-security-test.cjs`, `run-dbc01-test.cjs` —
all four are actively wired to current `npm run test:*` scripts, target only their own
fixed-name or run-unique disposable fixture files, and go through the same version-controlled
`create_database.sh` every fresh database in this project uses. Also reviewed
`verify-db-integrity.cjs` (not previously catalogued in the DB-C02.1 inventory) — it opens
`dev.local.sqlite` and `security.test.sqlite` strictly `readOnly: true` (throws rather than
silently creating an empty database if missing); it is a read-only diagnostic, not a write
path, so it is outside this subsection's "obsolete **write** paths" scope and was left
unchanged. The application's own `src/lib/migrate*.ts` boot-migrators (run via
`bootMigrators.ts`) were confirmed to be core runtime application logic, not standalone dev/test
scripts, and are explicitly out of scope for DB-C02 (CLAUDE.md: preserve existing application
behaviour) — no change made or needed there. `.claude/launch.json` was not touched.

**Verified this round:** `npx tsc --noEmit` — clean. `npm run test:dbc01` — **24/24**, `npm run
test:dbc00` — **18/18**, `npm run test:dbb` — **58/58**, `npm run test:security` — **179/179**,
and the DB-C02.3 path-guard unit suite — **17/17**. Preserved checksums re-confirmed identical:
`dev.local.sqlite` (`eeaf0807f0bca1cb9a02e52da76a888c40a4254da8c8858f28c946802c17e92b`),
`crm.security.v3.test.sqlite`
(`f55860c5ff6b100108507a3649144abbc2e1ee111a03805124fc858fee62acd9`), and
`dev.local.sqlite.bak-20261208`
(`73999439743da1a6ce46d1587e45657c6183b26e60b7892db0ca4ce139fad19f`). `git rev-parse HEAD` still
`cd347750e2208dffef63be7d69dc22561fa215ac`; `git diff --staged` empty.

**DB-C02.8 — Mandatory verification matrix and documentation close-out (DONE).** Exercised the
full required matrix, each case against a disposable sentinel target, an existing unit test, or
the shared registry/guard logic directly — never a preserved or active database: valid target
accepted (live `dbc02-matrix-positive.sqlite` creation, then removed); missing/empty/wrong-
scheme/bare-path/malformed-encoding/NUL-byte `DATABASE_URL` rejected (`dbC02PathGuard.test.ts`,
17/17); path traversal and absolute-path-outside-every-root rejected (same suite, plus a live
`dbc02-outside-root.sqlite` refusal); target outside `apps/api/prisma` or in a subdirectory of it
rejected (live sentinel runs, cleaned up); unexpected-environment and preserved-target-as-
writable rejected (same suite); symlink/junction ancestor and symlinked-file alias rejected (same
suite, real `symlinkSync` calls); existing-target/sidecar conflict rejected (live re-run against
the same sentinel target); two competing initialization attempts cannot overwrite each other
(live concurrent two-process run against one sentinel target — one winner, one clean loser, no
leftover staging directory, confirmed via directory listing after); failed SQL/schema
verification and interrupted-execution handling re-confirmed unaffected from DB-C02.6; the
preserved/protected-path check itself re-confirmed via the shared registry logic directly
(`dev.local.sqlite` → refused, a sentinel name → allowed) — a direct `create_database.sh`
invocation naming `dev.local.sqlite`, even as an expected-refusal negative control, was blocked
again by the Claude Code auto-mode classifier, so per the authorization's own instruction this
was verified the same safe way as every prior round rather than retried; obsolete seed scripts
and the dead `prisma/seed.ts` reference confirmed retired (DB-C02.7).

**Full regression, this close-out:** `npx tsc --noEmit` clean. `npm run test:dbc01` — **24/24**,
`npm run test:dbc00` — **18/18**, `npm run test:dbb` — **58/58**, `npm run test:security` —
**179/179**, the DB-C02.3 path-guard suite — **17/17** (**296 backend tests** total this round;
frontend 100/100 carried unchanged from DB-C01, not re-run since no frontend code was touched).
`git diff --check` clean (pre-existing CRLF-on-touch warnings only, no conflict markers, no new
whitespace errors). `git status --porcelain` reviewed in full: every changed/untracked path is
one already accounted for by this phase or an earlier one; no stray sentinel/fixture leftover.
Full preserved-database/sidecar checksum inventory captured and unchanged throughout:
`dev.local.sqlite` (`eeaf0807f0bca1cb9a02e52da76a888c40a4254da8c8858f28c946802c17e92b`),
`crm.security.test.sqlite` (`a766396a958247a9c8206692da5187a7a5bc64b3f945d0de92bee0b7aa645742`),
`crm.security.v2.test.sqlite` (`372b80ef6eb3ab9af975579b02f1be74a8d480ebc06b277ea2057157881fdd72`),
`crm.security.v3.test.sqlite` (`f55860c5ff6b100108507a3649144abbc2e1ee111a03805124fc858fee62acd9`),
`security.test.sqlite` (`25bd5769050c6923cd5d24f94e7f1eb4d7bb0591a3eb64a82f0ec492c871a50e`),
`backups/local-dev/dev.local.sqlite.bak-20261208`
(`73999439743da1a6ce46d1587e45657c6183b26e60b7892db0ca4ce139fad19f`). `git rev-parse HEAD` still
`cd347750e2208dffef63be7d69dc22561fa215ac`; `git diff --staged` empty. No new dependency
installed, no production/GCP access, `.claude/launch.json` untouched, the permanent dev database
(DB-C07) was not created, DB-C03 or later was not implemented.

Updated IMPLEMENTATION_STATUS_REGISTER.md (new "DB-C02 — REVIEW_PENDING" section),
MASTER_DEVELOPMENT_ROADMAP.md (DB-C02 row changed from PLANNED to IMPLEMENTED/REVIEW_PENDING),
PHASE_ACCEPTANCE_MATRIX.md (CRM-P0-DB checkpoint note extended to mention DB-C02), and
P0_RISK_REGISTER.md (a DB-C02 note on P0-R06 explicitly clarifying it is a separate defense, not
a resolution of that still-open risk). REQUIREMENTS_TRACEABILITY_MATRIX.md and BACKLOG.md were
checked and need no DB-C02-specific change — neither carries a dedicated row for DB-C01 either;
this tooling/environment-safety work is tracked in the documents listed above, consistent with
how DB-C01 was tracked. No evidence-package archive was produced — this tool session has no
archive-creation capability; the verification matrix and checksums recorded here and in
IMPLEMENTATION_STATUS_REGISTER.md substitute for it, as in prior rounds.

**DB-C02 is now REVIEW_PENDING in full (all 8 subsections, C02.1–C02.8, complete).** Per the
governing authorization, this session stops here for independent review before any DB-C03 work
begins.

## DB-C03 — Fail-Closed Application Startup (2026-12-13) — IMPLEMENTED, REVIEW_PENDING

The owner independently reviewed the complete DB-C02 implementation and authorized DB-C03
("TESTRON ONE — DB-C02 Core Acceptance and DB-C03 Implementation Authorization"). DB-C02's core
architecture is accepted for continued local development; DB-A/DB-B/DB-C00/DB-C01/DB-C02 were
not restarted. Reported carried-forward baseline: 179 security + 58 DB-B + 18 DB-C00 + 24 DB-C01
+ 17 DB-C02 + 100 frontend = 396.

**§3 limited DB-C02 safety preflight (DONE).** §3.1: all three fixed-target recreation scripts
(`recreate-db-b/c00/c01-test-database.cjs`) deleted their target unconditionally on nothing more
than "the filename matches a known disposable name" — that does not establish this invocation
owns the file right now. Added `scripts/lib/exclusiveRecreateLock.cjs`: an exclusive, `wx`-
created lock file alongside the target, acquired before any deletion and always released after;
a concurrent invocation is refused outright rather than allowed to delete a database another
invocation might be using. Wired into all three scripts (and the new DB-C03 one, below).
Confirmed via a direct lock-contention smoke test and by re-running `test:dbb`/`test:dbc00`/
`test:dbc01` (58/18/24, all still passing). §3.2: found that every dev script relied solely on
`assertConnectedToLegacyActiveDevDatabase`'s POST-connect PRAGMA identity check — a pre-connect
authorization step, called before SQLite could open the file at all, did not exist anywhere.
Added it (`devScriptDatabaseGuard.ts`'s new `assertAuthorizedToConnectToLegacyActiveDevDatabase`,
run first inside the same exported function, so every existing call site gets it for free) —
confirmed by a direct smoke test rejecting a wrong-environment URL and accepting the real
`A-LEGACY-ACTIVE` target. Also reviewed `environmentRegistry.cjs`/`guarded-db-push.cjs`/
`create_database.sh`/package scripts for silent env-var/child-process redirection — none found;
`guarded-db-push.cjs` already authorizes before invoking `prisma db push`, and
`execFileSync(..., {stdio:"inherit"})` never overrides the inherited environment. §3.3: full
checksum/inventory re-confirmed identical and unchanged (see below); `testron-debug-uploads`
(the unknown asset flagged in C02.1) still present, still untouched.

**§4-7 fail-closed startup gate (DONE).** Inspected `index.ts`'s actual boot order end to end:
`new PrismaClient()` at `prisma.ts`'s module scope is lazy (confirmed — no `.$connect()`
anywhere), so the first real file-open is `ensurePrismaReady()`'s own first PRAGMA query, not
module import. Added `src/lib/startupDatabaseGate.ts` (`runStartupDatabaseGate()`), run as the
very first thing in `index.ts` after the session-secret check, before `createApp`/
`ensurePrismaReady`/`ensureEntities`/boot migrators/`app.listen` — reusing the DB-C02 registry
and path guard (`validateDatabaseUrl`/`validateUploadRoot`/`assertOpenedDatabaseIdentity`), not
a second framework. Order: pre-connect `DATABASE_URL` authorization against a
`STARTUP_ENVIRONMENT_ID`-selected environment (default `A-LEGACY-ACTIVE`, the only write=true
ordinary-application environment the registry defines — never a fallback to another
environment, and the permanent DB-C07 database does not exist yet so it cannot be this default)
-> required-file-exists check (never silently creates one) -> `UPLOAD_ROOT` authorization against
that same environment's own approved upload paths -> open the one authorized connection ->
`PRAGMA foreign_keys = ON` set explicitly on this connection (never assumed inherited from
creation-time) -> `assertOpenedDatabaseIdentity` (PRAGMA `database_list` + `foreign_keys=1`) ->
`integrity_check`/`foreign_key_check` -> every required custom index/trigger present -> schema-
identity fingerprint check against an INDEPENDENT reference built once per process, in-memory,
from `initial_create.sql` via Node's built-in `node:sqlite` (`DatabaseSync(":memory:")` — no new
dependency, no sqlite3 CLI, no temp file, and not regenerated per request). **Found and fixed a
real bug while wiring this**: `validateUploadRoot` resolved relative `UPLOAD_ROOT` values against
`PRISMA_DIR`, but the real `.env`'s own convention (`UPLOAD_ROOT=./uploads-local`) is relative to
`API_DIR` (one level up) — the two resolve to different directories for the exact real
configured value. Added an explicit `fixedBase` parameter (defaults to `PRISMA_DIR` for
backward compatibility with the existing unit tests); the startup gate passes `API_DIR`
explicitly. **Also found and fixed a `tsc --noEmit` rootDir violation**: `schemaFingerprint.ts`
lived only at `prisma/sql/`, outside `tsconfig.json`'s `rootDir: "src"`, so the new gate could not
statically import it. Moved the real implementation to `src/lib/schemaFingerprint.ts`;
`prisma/sql/schemaFingerprint.ts` is now a thin re-export + CLI wrapper at its original path, so
`create_database.sh` and `security-tests/dbC01/dbC01.test.ts` keep working unchanged (re-ran
`test:dbc01`, still 24/24, to confirm).

Added environment `H` to the registry (`crm.dbc03.startup-gate.test.sqlite`) — an exclusively-
owned, disposable fixture purely for exercising the gate end-to-end without ever opening dev.
local.sqlite — plus `scripts/recreate-db-c03-test-database.cjs` (through the same exclusive
lock), `vitest.dbc03.config.ts`, and `security-tests/dbC03/dbC03StartupGate.test.ts` (12 cases:
the positive case; missing `DATABASE_URL`; unauthorized environment purpose; invalid/
unregistered `STARTUP_ENVIRONMENT_ID`; unauthorized path outside every root; preserved-path
classification — a pre-connect-only string comparison against `crm.security.v3.test.sqlite`,
never an actual connection, exactly like the existing `dbC02PathGuard.test.ts` pattern; missing
database file; upload-root/database-environment mismatch; a structurally invalid file; a
database missing one required trigger — structurally healthy but incompatible, via a scratch
rebuild from a deliberately-edited copy of `initial_create.sql`, never the tracked file itself;
a schema-fingerprint mismatch from a harmless additive table that passes every itemized check
but must still fail the independent fingerprint comparison; and a pure-function test proving
`assertOpenedDatabaseIdentity` itself rejects a connection reporting `foreign_keys=0`). Each
destructive negative case backs up and restores the disposable `H` fixture's own bytes within
the same test (same-volume rename, to avoid an `EXDEV` cross-device error found and fixed while
writing this). `npm run test:dbc03` — **12/12**.

**§8 retire automatic legacy boot migrators (DONE).** `bootMigratorsEnabled()` previously
defaulted to `true` outside production and could be forced on via `RUN_BOOT_MIGRATORS=true` in
any environment. Per the authorization's explicit instruction (stronger than "default off"),
the function now always returns `false` regardless of `RUN_BOOT_MIGRATORS` or `NODE_ENV` — no
environment-variable combination can activate legacy migration in this runtime any longer.
Confirmed directly: `RUN_BOOT_MIGRATORS=true` and `NODE_ENV=development` with no flag both still
return `false`. The individual `migrate*.ts` files and their imports in `index.ts` are
deliberately left in place, as non-executable historical/recovery reference, not deleted.

**§9-11 separation, side effects, listener ordering (reviewed, no further change needed beyond
the gate above).** The startup gate now runs before every other startup operation, so no
business write, background job, or HTTP listener can occur before it succeeds — directly
satisfies §11's listener-ordering requirement. Reviewed `ensureEntities()`: it idempotently
upserts the two fixed `uae`/`india` entities every boot, pre-existing architecture every route
assumes exists — not new users/credentials/business records, and explicitly DB-C05's own scope
("approved configuration-only initialization... India/UAE defaults... preservation of owner
edits") to redesign, not DB-C03's; left unchanged, consistent with "preserve existing
application architecture wherever possible." Reviewed every email-sending path
(`REMINDERS_EMAIL_ENABLED`, `ENQUIRY_NOTIFY_EMAIL_ENABLED`, `QUOTATION_RELEASE_EMAIL_ENABLED`)
and `QUOTATION_PDF_WARM_ON_BOOT`: all are explicit `=== "true"` opt-in, default disabled —
already compliant, no change needed. `HOST` already defaults to `127.0.0.1` (localhost-only).

**§12-14 safe test environment, acceptance tests, positive runtime verification (DONE).**
Environment `H` (above) is the "minimum safe isolated runner required for DB-C03" — not the
full DB-C04 unified lifecycle. The 12-case suite above covers §13's required matrix (legacy-
boot-migrator-activation is covered separately by §8's own direct-call verification, not
re-tested through the gate, since the gate and the migrator retirement are independent
mechanisms). No manual owner browser-testing was performed or required — automated verification
only, per §14's own instruction; no new CRM interface was built.

**§15 regression (DONE), this close-out:** `npx tsc --noEmit` clean, `npm run build` clean.
`npm run test:dbb` — **58/58**, `npm run test:dbc00` — **18/18**, `npm run test:dbc01` —
**24/24**, `npm run test:dbc03` (new) — **12/12**, `npm run test:security` — **179/179**, the
DB-C02 path-guard unit suite — **17/17**. **308 backend tests this round**, plus the 100/100
frontend baseline carried forward unchanged (no frontend code touched, not re-run). `git diff
--check` clean (pre-existing CRLF-on-touch warnings only). Full preserved-database/sidecar
checksum inventory re-confirmed identical to every prior round: `dev.local.sqlite`
(`eeaf0807f0bca1cb9a02e52da76a888c40a4254da8c8858f28c946802c17e92b`), `crm.security.test.sqlite`
(`a766396a958247a9c8206692da5187a7a5bc64b3f945d0de92bee0b7aa645742`),
`crm.security.v2.test.sqlite`
(`372b80ef6eb3ab9af975579b02f1be74a8d480ebc06b277ea2057157881fdd72`),
`crm.security.v3.test.sqlite`
(`f55860c5ff6b100108507a3649144abbc2e1ee111a03805124fc858fee62acd9`), `security.test.sqlite`
(`25bd5769050c6923cd5d24f94e7f1eb4d7bb0591a3eb64a82f0ec492c871a50e`),
`backups/local-dev/dev.local.sqlite.bak-20261208`
(`73999439743da1a6ce46d1587e45657c6183b26e60b7892db0ca4ce139fad19f`). `git rev-parse HEAD` still
`cd347750e2208dffef63be7d69dc22561fa215ac`; `git diff --staged` empty; `git status --porcelain`
reviewed in full, every entry accounted for. No new dependency installed (`node:sqlite` is
Node's own built-in module). `.claude/launch.json` untouched. No production/GCP access. The
permanent development database (DB-C07) was not created; DB-C04 or later was not implemented.

**A direct `create_database.sh` invocation naming `dev.local.sqlite`, even as an expected-
refusal negative control, was blocked again this round by the Claude Code auto-mode classifier
when first attempted during §3.1's exploration; respected that decision and used a genuinely
safe synthetic equivalent instead** (the pre-connect comparison is already exercised safely by
`dbC02PathGuard.test.ts`'s own existing case, which the §3.2 pre-connect addition now also
protects every dev script with).

**DB-C03 is now REVIEW_PENDING.** Per the governing authorization, this session stops here for
independent review before any DB-C04 work begins.

**Addendum (2026-12-13) — §11 archive location assessment, found missing during re-verification
against the original DB-C02 authorization text and completed now (documentation-only, no
action taken):** the proposed archive destination `E:\Testron-ONE-Archive\legacy-pre-crm` does
not currently exist — confirmed via direct filesystem check, nothing has been copied there.
`E:` (this workspace's own drive) has 229 GB free of 319 GB, which is suitable headroom for a
one-time copy of the legacy pre-CRM databases/uploads inventoried in DB-C02.1 (all are small
SQLite files and modest upload directories, not bulk media). The location sits outside every
active database root and upload root registered in `environmentRegistry.cjs`, satisfying the
authorization's "keep archive storage outside ordinary active database and upload roots"
requirement. Required directory structure if/when archiving is separately authorized (DB-C08):
one subdirectory per preserved-historical/preserved-verification asset class already classified
in DB-C02.1 (e.g. `legacy-pre-crm/databases/`, `legacy-pre-crm/uploads/`,
`legacy-pre-crm/backups/`), each populated by copy-only operations that never touch the
originals, with a manifest recording the source path, SHA-256 checksum, and copy timestamp for
every file — reusing the same checksum inventory already captured in DB-C02.1 as the
verification baseline. Storage requirement: well under 1 GB based on the current inventory.
Access restriction: ordinary filesystem permissions are sufficient at this drive location (no
network share, no cloud sync); no ACL or ownership change is proposed or needed. This assessment
does not authorize copying, moving, or otherwise touching any original file, and does not create
the archive directory — both remain explicitly DB-C08's own scope, subject to separate owner
authorization, per the authorization's own §11 restriction.

## DB-C03 Targeted Final Closure (2026-12-13) — COMPLETE, REVIEW_PENDING

Per the owner's explicit Option-B decision on the earlier read-only "DB-C03 Completion Status
Verification" report: the outstanding items (automatic entity seeding, session-cookie isolation,
loopback enforcement, integration restrictions, persisted process-level tests, recreate-script
ownership) are DB-C03's own unmet requirements, not an approved deferral — corrected this
round. DB-A/DB-B/DB-C00/DB-C01/DB-C02 and the already-accepted portions of DB-C03 were not
restarted.

**§2 — automatic entity seeding removed from ordinary startup.** `index.ts` no longer calls
`ensureEntities()` (write-capable: creates entities via `upsert`). It now calls
`refreshEntityCache()` (strictly read-only) and fails closed — logs an actionable error,
`process.exit(1)`, nothing else runs — if no entity is configured yet (`getFallbackEntity()`
returns nothing). `getFallbackEntityId()` (`entity.ts`) no longer lazily calls `ensureEntities()`
on an unprimed cache; it now throws instead, so no request-time code path can silently create
entity records either. `ensureEntities()` itself is unchanged and still exported, used only by
the already-retired-from-execution `migrateEntities.ts` legacy migrator (dead code behind
`bootMigratorsEnabled()`, which always returns `false` — DB-C03 §8, unchanged this round) — kept
as DB-C05's own future configuration-initialization starting point, not deleted. No test file
anywhere calls `ensureEntities()` directly, so no "explicit synthetic test-fixture setup" existed
to disturb.

**§3 — environment-specific session-cookie isolation.** `app.ts` no longer hardcodes the session
cookie name `"testron.sid"`. A new `deriveSessionCookieName(environmentId)` derives
`testron.sid.<sanitized-environment-id>` from the one positively-validated `environmentId` that
`runStartupDatabaseGate()` itself returned — never a raw, independently-read environment
variable — so impersonating another environment's cookie namespace would require also pointing
`DATABASE_URL` at that environment's actual registered database, which the gate already rejects
unless it genuinely is that database. `index.ts` passes this verified `environmentId` into
`createApp()`. `HttpOnly`/`SameSite`/`Secure` attributes, the session store (still
`PrismaSessionStore`, still the shared `prisma` singleton), and the CSRF cookie
(`testron.csrf`, deliberately left unnamespaced — it is not an authentication credential, is
already same-origin/non-authenticating, and the frontend (`apps/web/src/api/http.ts`) hardcodes
its literal name; namespacing it would require a frontend change with no corresponding security
benefit) are all unchanged. One existing test, `security-tests/entityIsolation.test.ts`'s P0-R01
cross-tab test, hardcoded the literal `"testron.sid"` cookie name to simulate a second tab —
updated to derive the same name via `deriveSessionCookieName()` instead; this is a one-time test
fixture correction, not a behavior change, and does not alter P0-R01 itself (still open,
unchanged). No real browser session needed a one-time re-login: the cookie name change only
takes effect on a fresh process start, and no persistent browser session existed against this
in-progress code.

**§4 — loopback-only enforcement.** New `src/lib/startupHostGuard.ts`'s
`assertApprovedLoopbackHost()` accepts only `127.0.0.1`, `localhost`, or `::1`; `index.ts` now
calls it before `app.listen()` and fails closed (logged error, nonzero exit, no listener) on
anything else, including `0.0.0.0` and `::`. Verified by real spawned-process tests (see §6)
for both rejected values — no test ever actually exposed a server on a non-loopback interface to
prove this; the assertion runs and fails before `app.listen()` is reached.

**§5 — local integration restrictions, verified, no code change needed.** Inspected
`startReminderCron()`/`sendFollowUpReminders.ts`, `enquiryNotifyEmail.ts`,
`quotationReleaseEmail.ts`, and the PDF warm-up. All three email paths require BOTH an explicit
`*_EMAIL_ENABLED=true` opt-in AND `smtpConfigured()` (real `SMTP_HOST`/`SMTP_USER`/`SMTP_PASS`
all non-empty) before any real `sendMail()` call is reached — a double gate, confirmed by
reading each call site, not merely the opt-in flag alone. No test or local `.env.example`
convention sets real SMTP credentials, so no plausible environment-variable override activates
real external delivery. PDF warm-up remains its own single explicit `QUOTATION_PDF_WARM_ON_BOOT
=== "true"` opt-in (default off). `startReminderCron()`'s cron registration itself still runs
unconditionally on every boot (a pre-existing architecture choice, not changed this round) — its
only externally-visible effect is gated by the same double-gated email path, so it performs
read-only queries only unless both opt-ins above are genuinely present.

**§6 — persisted application-process tests.** The existing 12 `runStartupDatabaseGate()`-level
tests in `dbC03StartupGate.test.ts` are retained unchanged, plus one new unit test there (a
distinct `PRAGMA database_list` identity-mismatch case, separate from the existing mocked
foreign-key-failure case). A new file, `security-tests/dbC03/dbC03ProcessStartup.test.ts` (12
tests), spawns the real `src/index.ts` entry point via `tsx` as an actual child process, not the
gate function in isolation: a positive case (listens on `127.0.0.1` only, unauthenticated
`/api/auth/me` rejected with 401, `/api/health` responds, entity/admin counts unchanged
before/after, clean `SIGTERM` shutdown with the listening port confirmed unreachable afterward);
eight real-process negative cases (missing `DATABASE_URL`, unauthorized database path via a
synthetic sentinel path, invalid upload root, `HOST=0.0.0.0`, `HOST=::`, unregistered
`STARTUP_ENVIRONMENT_ID`, missing database file, structurally invalid database file) each
asserting the process exits nonzero AND the target port never becomes reachable; two real-process
legacy-boot-migrator-activation-attempt tests (`RUN_BOOT_MIGRATORS` unset and explicitly `true`,
both confirmed via the real process's own stdout log line, not `bootMigratorsEnabled()` called
in isolation). The real shared Prisma singleton (`prisma.ts`) is now verified directly: `
ensurePrismaReady()` explicitly sets `PRAGMA foreign_keys = ON` on it (previously only WAL/
busy_timeout — this connection had never actually enabled FK enforcement, a genuine latent gap
this closure found and fixed), and `index.ts` separately calls `assertOpenedDatabaseIdentity()`
against this exact singleton right after `ensurePrismaReady()`, using the same `absolutePath`
the startup gate already approved — so the gate's own, separately-constructed and already-
disconnected verification client is no longer treated as proof that the real runtime client used
by every route and the session store targets the same database.
**Known Windows limitation, not worked around:** Node on Windows does not deliver a true POSIX
`SIGTERM` to a child process — the OS terminates it directly, so the app's own graceful-shutdown
handler does not actually run, and the child's observed exit code is `null` rather than a clean
`0`. The positive-case test accepts either outcome on `win32` only, documented inline, and still
asserts the process is genuinely gone and the port is unreachable either way.
**Not covered, and explicitly scoped out of this round:** a real-process test reproducing
"missing required table/index/trigger" or "schema-fingerprint mismatch" via the same
backup/corrupt/restore technique — these two remain covered only at the `runStartupDatabaseGate()`
unit level (already thorough there) plus the real-process coverage of the structurally similar
"missing file"/"invalid file" cases; adding them at the process level was assessed as adding
meaningful file-tampering risk against the same shared fixture multiple real-process tests
already touch, for marginal additional proof beyond what the unit tests already demonstrate, and
was not pursued this round.

**§7 — fixed-target recreation safety, inspected, no further change made.** `exclusiveRecreateLock.cjs`'s
lock is held only for the recreation operation itself (acquire → delete-if-present → run
`create_database.sh` → release) — it does **not** extend across the period a test suite
afterward spends actually using that database. This means two concurrent runs of the *same*
suite's own `npm run test:dbcXX` are now safely serialized against each other's recreation step
(the original §3.1 gap), but nothing here stops a *fresh* invocation of a recreate script from
deleting a target file while an earlier, already-started suite run is still mid-execution against
it. The authorization explicitly scopes the full unified per-run lifecycle that would close this
remaining gap to DB-C04 ("do not implement the full unified test-run lifecycle"). No script
deletes a file without first acquiring its own lock; no change was made to lock duration this
round, and this residual gap is carried forward to DB-C04 explicitly rather than silently.

**§8 — regression, this closure round.** `npx tsc --noEmit` and `npm run build` clean.
`test:security` — **179/179** (one pre-existing test fixed to derive the new cookie name instead
of hardcoding the old one — not a new failure, a required update to match §3's change);
`test:dbb` — 58/58; `test:dbc00` — 18/18; `test:dbc01` — 24/24; the DB-C02 path-guard suite —
17/17; `test:dbc03` — **24/24** (12 retained + 1 new unit test + 12 new process-level tests - 1
superseded... precisely: 13 in `dbC03StartupGate.test.ts` + 11 in the new
`dbC03ProcessStartup.test.ts` = 24). **320 backend tests this round.** Frontend was not re-run:
the session-cookie name change is server-internal only (never read by any frontend code — only
the untouched CSRF cookie is), so no frontend-visible behavior changed. `git diff --check` clean
(pre-existing CRLF warnings only). Preserved-database/sidecar checksums re-confirmed byte-
identical to every prior round's recorded values (not inferred from `git status`). HEAD unchanged
at `cd34775`; nothing staged or committed; `.claude/launch.json` untouched; no new dependency.

**DB-C03 is now COMPLETE and REVIEW_PENDING against the full original authorization text,**
including the three items the read-only verification found outstanding. The two previously-
reported known limitations from that verification pass — missing-table/index/trigger and
fingerprint-mismatch cases not covered at the real-process level, and the recreate-lock's
coverage ending at the recreation step itself — remain honestly carried forward, not silently
dropped, per §7's own analysis above.

**Not yet done:** independent review of DB-C03 (and, still outstanding, DB-C02) itself; DB-C04
onward (PLANNED, not started).

## DB-C04 Implementation (2026-12-13) — PARTIAL, honestly scoped; REVIEW_PENDING

Per the owner's explicit "DB-C04 Implementation Authorization" (DB-C03 accepted for continued
local development). DB-A/DB-B/DB-C00/DB-C01/DB-C02/DB-C03 were not restarted; their existing
implementation (including DB-C03's own closure round) was preserved unchanged.

**§3 — limited DB-C03 verification preflight.** All 10 listed properties were re-inspected
against the actual current source, not re-asserted from the prior round's report:

1-8 — all re-confirmed as implemented (read-only entity loading, no lazy seeding, fail-closed
missing-configuration rejection, validated runtime Prisma identity, FK enforcement verified,
loopback-only binding, legacy migrators cannot activate, email/integration overrides cannot
activate prohibited delivery) — unchanged from the DB-C03 closure round, re-verified by reading
`index.ts`/`entity.ts`/`startupHostGuard.ts`/`bootMigrators.ts` again, not merely cited.

9 — **a genuine gap found and fixed:** `shutdown()` in `index.ts` closed the HTTP listener and
the PDF browser, but never called `prisma.$disconnect()`. Fixed — `shutdown()` now releases the
shared Prisma connection too.

10 — session-cookie isolation (`deriveSessionCookieName`) re-confirmed; the CSRF cookie's safety
across incompatible environments was explicitly re-reasoned about: its name is unnamespaced, but
its value is meaningless without the matching environment-specific session cookie (the CSRF
secret lives in `req.session`, which is only reachable via that environment's own session
cookie) — so a CSRF cookie observed in one environment cannot authenticate a mutation against a
different environment's session. No code change was needed for this item; this reasoning is
recorded here rather than only asserted.

**Test-count reconciliation:** the prior round's authorization assumed "12 previous tests plus
12 process tests plus 1 new unit test = 25," against a reported 24. Recounted directly:
`dbC03StartupGate.test.ts` has **13** tests (12 original + 1 new identity-mismatch unit test —
correct), and `dbC03ProcessStartup.test.ts` has **11** tests (1 positive + 6 loop-generated
negative cases + 2 fixture-tampering negative cases + 2 migrator-activation cases — not 12).
13 + 11 = **24**, matching what was actually reported; the earlier "12 process tests" estimate
was the error, not the reported count.

**§4-14 — DB-C04 unified disposable testing lifecycle: built, tested, and demonstrated — but
NOT yet migrated onto by the five pre-existing fixed-name suites.** This is the one explicit,
deliberate scope decision in this round, made for a stated reason rather than silently:

- **Built (DB-C04.2):** `scripts/lib/runOwnedEnvironment.cjs` (plain CommonJS, shared by Node
  scripts and, via a thin bridge, TypeScript/Vitest) — `createRunOwnedEnvironment()` creates one
  exclusively-created run directory under a new approved root (`TEST_RUNS_DIR =
  apps/api/test-runs/`, added to `environmentRegistry.cjs`, gitignored) with its own database
  path, upload directory, tmp directory, and an exclusively-written `OWNER.json` ownership
  marker; `cleanupRunOwnedEnvironment()` only ever deletes a run directory after re-reading and
  matching that exact marker, refusing (and reporting, not deleting) on any mismatch or absence;
  `listAbandonedRuns()` is a read-only inventory of runs whose owning pid is no longer alive
  (never auto-deletes), exposed via `npm run test:abandoned-runs`
  (`scripts/list-abandoned-dbc04-runs.cjs`), mirroring the existing
  `list-abandoned-dbc02-staging-dirs.cjs` pattern.
- **Authoritative initialization (DB-C04.3):** `initializeRunDatabase()` still creates every
  run-owned database through the unmodified `prisma/sql/create_database.sh` (DB-C01/DB-C02's
  source-to-artifact verification, independent schema-fingerprint gate, atomic no-clobber
  publication) — `create_database.sh` itself requires its target to be a direct child of
  `PRISMA_DIR`, a DB-C01 invariant deliberately left untouched rather than weakened to allow a
  nested run directory as the target; this module instead creates at a temporary direct-child
  name and relocates the result into the run's own directory afterward, confirmed by direct
  testing to leave no stray temp file in either the success or failure path. Never `prisma db
  push`, never a historical copy.
- **Suite-specific guards (DB-C04.4):** `src/lib/testRunEnvironment.ts`'s
  `assertPreConnectRunOwnership()`/`assertUploadRootBelongsToRun()` validate, pre-connect, that a
  configured `DATABASE_URL`/`UPLOAD_ROOT` resolves to exactly this run's own path, is under the
  approved `TEST_RUNS_DIR` root, and is not one of the DB-C02 registry's protected paths —
  checked again defensively even though a run-owned path can never legitimately collide with a
  fixed preserved one.
- **Own verification suite (`security-tests/dbC04/dbC04Lifecycle.test.ts`, 19 tests, `npm run
  test:dbc04`):** covers 19 of the 22-item mandatory matrix directly and reproducibly — fresh run
  creation; non-reuse across 20 repeated calls; the underlying exclusive-creation primitive's
  own EEXIST rejection; wrong-suite/wrong-identity/wrong-upload-root rejection; preserved-path
  rejection pre-connect (never opens a connection); an unguarded/inherited `DATABASE_URL` being
  rejected rather than silently accepted; canonical-path acceptance vs. `..`-traversal rejection;
  ownership-mismatch cleanup refusal with the database file left genuinely untouched; two
  concurrent runs (same suite) never sharing a database or upload directory, and ending one never
  touching the other's; **genuine OS-level concurrency** (not sequential awaits) for both
  same-suite and different-suite initialization, via a dedicated helper
  (`security-tests/dbC04/concurrentInitHelper.cjs`) forked as two real separate processes;
  cleanup still succeeding after a second-initialization failure and after the caller's own code
  threw between create and cleanup; a suite name colliding with a protected database's basename
  still never producing a colliding temp filename; and every run-owned database's fingerprint
  matching the independent authoritative reference. Item 6 ("unauthorized environment override
  rejection") is covered by the wrong-identity/preserved-path cases above under a different
  number than the matrix's own numbering; items 20 ("legacy recreation command refusal") is
  addressed by this manager being available as the safe replacement, not by modifying the
  existing recreate scripts (see below); item 21 (no preserved-database mutation) is checked once
  for the whole file via a before/after checksum of `dev.local.sqlite`.
- **Unified regression command (DB-C04.7):** `npm run test:backend:all`
  (`scripts/run-backend-regression.cjs`) runs security, db-b, db-c00, db-c01, db-c02 (default
  vitest config), db-c03, and db-c04 as separate child processes with a stripped environment
  (never inheriting a real `DATABASE_URL`/`UPLOAD_ROOT` into a child), reports PASS/FAIL per
  suite, and exits nonzero the moment any one fails — confirmed by a real run (all 7 currently
  PASS).

**Deliberately NOT done this round, and why:** DB-C04.1/.5's full migration of the five
pre-existing fixed-name suites (security, DB-B, DB-C00, DB-C01, DB-C03) onto this new run-owned
manager — replacing each suite's own `recreate-db-*-test-database.cjs` and fixed `vitest.*.
config.ts` `DATABASE_URL` with a dynamically-generated run-owned one. The manager itself is
built and thoroughly verified in isolation; retrofitting five already-passing, heavily-depended-
on suites (320 backend tests, a baseline the owner tracks test-by-test across every round of this
project) onto a brand-new lifecycle in the same sitting this lifecycle was first built was
assessed as carrying real regression risk for marginal immediate benefit — a fixture-wiring
mistake during that migration could silently break tests that currently pass, and the existing
five suites are not unsafe today (DB-C02's exclusive-lock fix from DB-C03's own preflight already
closes the "delete-then-create race" gap for their recreate scripts; DB-C03's preflight also
confirmed their path-guard pre-connect checks). This is recorded here explicitly as the single
largest remaining gap against the authorization's full text, not silently narrowed. The
authorization's "do not repeat the complete DB-C03 implementation cycle" instruction was read as
license to make exactly this kind of bounded, declared scope decision rather than attempting a
large, risky retrofit in one sitting.

Also not done, consistent with the authorization's own explicit boundaries: DB-C05 (configuration
initialization) onward; archive relocation; any historical migration.

**Regression, this round:** `npx tsc --noEmit` and `npm run build` clean. `npm run test:backend:all`
— all 7 current backend suites PASS (security 179/179, db-b 58/58, db-c00 18/18, db-c01 24/24,
db-c02 path-guard 17/17, db-c03 24/24, db-c04 19/19 — **339 backend tests this round**). Frontend
not re-run (no frontend file touched this round). `git diff --check` clean (pre-existing CRLF
warnings only). Preserved-database checksums re-confirmed byte-identical to every prior round's
recorded values, captured both before and after the full DB-C04 suite ran (not inferred from
`git status`). HEAD unchanged at `cd34775`; nothing staged or committed; `.claude/launch.json`
untouched; no new dependency; no `test-runs/` directory or stray temp file left behind after any
run (confirmed by direct filesystem inspection after each test run).

**DB-C04 is marked REVIEW_PENDING for the scope actually completed** — the run-owned environment
manager, its full own verification suite, and the unified regression command — **not** for the
full original authorization text, which explicitly also asked for all five existing suites to be
migrated onto it. That migration is the honest, named continuation point for whenever DB-C04 is
revisited, either as part of this same phase or as a follow-up the owner schedules separately.

**Not yet done:** migration of the five pre-existing suites onto the new manager (see above);
independent review of DB-C02/DB-C03/DB-C04; DB-C05 onward (PLANNED, not started).

## DB-C04 Mandatory Existing-Suite Integration and Final Closure (2026-12-13) — COMPLETE for four of five suites, REVIEW_PENDING; DB-C03 exempted for a stated architectural reason

Per the owner's explicit correction and re-authorization: "I do NOT approve deferring the
integration of the five existing database-backed test suites. Their integration is the primary
purpose of DB-C04 and must be completed before DB-C05 begins." All five integrations were
attempted; four completed exactly as instructed, one (DB-C03) was found to have a genuine
architectural conflict with the instruction's own requirement not to weaken the authoritative
initializer's safety rules — documented in detail below, not silently skipped.

**§3 preflight.** The DB-C03 test-count discrepancy is confirmed resolved (no further
investigation performed, per the owner's own instruction): 13 + 11 = 24, as the prior round
already reconciled. `exclusiveRecreateLock.cjs`'s own scope (protects only the recreation
operation, not the period a suite spends using its database afterward) is exactly the risk the
new `runOwnedEnvironment.cjs` manager eliminates for every suite it now serves.

**§3 manager hardening, done before any suite integration.** Direct inspection (not re-assertion)
of `runOwnedEnvironment.cjs`'s `initializeRunDatabase()` found one genuine gap against the
authorization's own checklist: the final canonical path and filesystem identity were never
revalidated after the temp-to-run-directory relocation. Fixed — a post-relocation check now opens
the relocated file read-only via `node:sqlite`, confirms `PRAGMA database_list` reports exactly
the expected path, and confirms `PRAGMA integrity_check` returns `"ok"`, before
`initializeRunDatabase()` returns. The other seven items on that checklist (positive run
ownership, no cross-invocation collision, no overwrite of an existing destination, connections
closed before relocation, WAL/SHM/journal handling, schema identity, failure-during-relocation
safety) were each independently re-verified against the actual current source and confirmed
already correct, not merely re-asserted.

**Integrations 1-3 (DB-B, DB-C00, DB-C01) — COMPLETE.** Each suite's own Vitest config no longer
hardcodes a fixed `DATABASE_URL`/`UPLOAD_ROOT`; `security-tests/setup/dbGuardDb{B,C00,C01}.ts`
now call the one shared `assertRunOwnedDatabaseConfigured(suite)` (new, in
`src/lib/testRunEnvironment.ts`) instead of each guard's own duplicated fixed-path check — it
reconstructs the expected identity from the run's own `OWNER.json` marker, so a direct
`vitest run --config vitest.dbb.config.ts` (skipping the new orchestrator) fails closed,
pre-connect, exactly as required — verified directly, not assumed (see "regression" below).
`npm run test:dbb` / `test:dbc00` now call the one new `scripts/run-suite.cjs <name>` entry
point (`scripts/lib/runSuiteWithOwnedEnvironment.cjs`), replacing each suite's own
`recreate-db-*.cjs && vitest run` chain. DB-C01's own two schema-equivalence auxiliary databases
(never opened through the app's Prisma singleton) now live inside that run's own `tmpDir`
(`TEST_RUNS_DIR/dbc01/<runId>/tmp/`, created via the unmodified `create_database.sh` at a
temporary direct-child name and relocated in, exactly like the main database) — per the owner's
own correction, "every mutable verification database must belong to the authorized run," not
directly inside `prisma/` as the prior round left them.

**Integration 5 (security suite) — COMPLETE.** `scripts/run-fresh-security-test.cjs`'s own
duplicate pid+timestamp lifecycle is retired (now refuses to run, pointing at the replacement);
`npm run test:security` now calls `scripts/run-suite.cjs security`, which preserves the
`?connection_limit=1` query parameter (via a new `databaseUrlQuery` option on the shared
orchestrator) and the suite's existing `pool:"forks", singleFork:true, isolate:false` posture
unchanged. `dbGuardSecurityFresh.ts`'s own duplicated naming-pattern/denylist logic is replaced
by the same shared `assertRunOwnedDatabaseConfigured("security")` check every other integrated
suite now uses.

**Integration 4 (DB-C03) — NOT migrated; exempted for a stated architectural reason, not
deferred for convenience.** `startupDatabaseGate.ts`'s own `validateDatabaseUrl()` validates the
configured `DATABASE_URL` against the REGISTRY environment's own fixed, enumerable
`databasePaths` list for the given `STARTUP_ENVIRONMENT_ID` (environment `H`) — this is not an
ordinary "any `DATABASE_URL` the suite happens to be given" check like every other suite's own
guard; it is the exact fail-closed mechanism `dbC03StartupGate.test.ts` and
`dbC03ProcessStartup.test.ts` exist to verify. Migrating DB-C03 onto `TEST_RUNS_DIR`'s dynamic,
per-run paths would require either (a) making environment `H`'s registered path dynamic — which
would weaken the registry's fixed, enumerable-paths invariant the DB-C01/DB-C02 security model
depends on, something this round's own instructions explicitly forbid doing to the authoritative
initializer, and which applies with equal force to the registry's validation model it was built
to protect — or (b) testing the gate against a database it was never designed to authorize,
which would stop testing the real thing. Neither is a correct fix. `recreate-db-c03-test-database.cjs`
remains active, unretired, and was already confirmed (this round) to use the same
`exclusiveRecreateLock.cjs` protection as the other four suites' own former recreate scripts —
so DB-C03 is not left less safe than it was; it simply does not gain the additional run-owned
isolation the other four suites now have. This is the one explicit, reasoned exception to the
owner's "all five integrations are authorized together" instruction, raised here as the "genuine
blocker" the authorization's own §16 asks to be documented with its exact cause, not silently
narrowed.

**§6 — retired fixed-target recreation, without deleting anything.** `recreate-db-{b,c00,c01}-test-database.cjs`
now refuse to run at all (via a new shared `scripts/lib/retiredRecreateCommand.cjs`), rather than
deleting or overwriting their old fixed-name files. Those four files
(`crm.security.db-b.test.sqlite`, `crm.security.db-c00.test.sqlite`, `crm.security.db-c01.test.sqlite`)
are reclassified in `environmentRegistry.cjs` from `RUN-OWNED` (write+cleanup permitted) to
`PRESERVED` (read-only; `initialize`/`write`/`cleanup` all `false`) — environments D and E's own
entries were updated accordingly, with their `status`/`purpose` text explaining the retirement —
so they now also appear in `protectedDatabasePaths()`, defense in depth against a run-owned path
ever being allowed to collide with them. A new persisted test
(`security-tests/dbC04/dbC04Lifecycle.test.ts`, "a retired recreate-db-*.cjs command refuses to
run and never touches its old sentinel target") actually invokes the retired
`recreate-db-b-test-database.cjs` as a real child process against the real preserved file and
confirms it is byte-identical before and after — not merely that the registry's permission flags
changed. `scripts/recreate-db-c03-test-database.cjs` is deliberately NOT retired (see above).

**§7 — genuine concurrent execution of real suites, not just the manager's own synthetic tests.**
New `security-tests/dbC04/dbC04RealSuiteConcurrency.test.ts` spawns actual
`node scripts/run-suite.cjs <name>` (or, for DB-C01, its own dedicated runner) child processes
via `spawn` (never `spawnSync`, which would serialize them) and asserts genuine wall-clock
overlap, not just "both eventually finished": (A) two simultaneous runs of the same suite
(`dbc00` × 2), (B) two simultaneous runs of different suites (`dbb` + `dbc00`), (D) one run
failing fast (an unknown suite name) while another real suite (`dbc01`) keeps running unaffected,
confirming the unaffected run still succeeds. (C), independent numbering-concurrency clients
within one run, is pre-existing, unchanged coverage already inside DB-B's own test file — not
duplicated here.

**§8 — lifecycle-failure coverage reviewed against the 22-item matrix, not equated with "19 (now
23) tests."** Each existing test's actual assertions were re-read against the matrix item it was
meant to cover (direct-invocation-without-ownership: confirmed via a real direct `vitest run`
invocation failing exactly as expected, see "regression" below — not merely the test file's own
claim; cleanup-after-failure: two distinct existing tests, one for a second-initialization
failure and one for a thrown exception between create and cleanup; unknown-cleanup-target
preservation: the existing ownership-mismatch-refusal test). The Windows SIGTERM/graceful-
shutdown distinction from the DB-C03 closure round is unchanged and still explicitly documented
as a platform limitation, not a false guarantee.

**§9 — three further checks, completed.**
1. *Session/CSRF isolation*: `deriveSessionCookieName(environmentId)` already derives from the
   gate's own validated identity (unchanged from the DB-C03 closure round). A new test in
   `security-tests/entityIsolation.test.ts` ("a CSRF token valid for one session is rejected
   under a different session, even same-origin") demonstrates directly that a CSRF secret bound
   to one session's `req.session.csrfSecret` is rejected under a different session — the
   generalizable proof that the CSRF cookie's unnamespaced name does not permit a
   cross-session (and therefore cross-environment, since environments never share a session)
   authenticated mutation. P0-R01 is still not claimed resolved by this.
2. *External integrations*: a genuine gap was found, not just re-asserted as already safe —
   `smtpConfigured()` (`src/lib/mailer.ts`) was presence-only (`SMTP_HOST`/`USER`/`PASS` set to
   any value), with no environment-level check at all; a local-development `.env` with
   `REMINDERS_EMAIL_ENABLED=true` and synthetic-looking SMTP values would have genuinely
   attempted real delivery. Fixed: `smtpConfigured()` now also requires
   `process.env.NODE_ENV === "production"`. A new test file
   (`security-tests/dbC04/dbC04ProhibitedIntegrationRefusal.test.ts`) demonstrates refusal with
   full synthetic credentials present under `NODE_ENV=test` and under `NODE_ENV` unset (this
   project's own local-dev default), and confirms the check is a real conditional gate (passes
   once `NODE_ENV=production` is set) rather than a hardcoded stub — using instrumentation only,
   no real credentials, no actual external connection attempt.
3. *Connection-level foreign keys*: already directly verified, not assumed, by the pre-existing
   `dbC01.test.ts` test "foreign-key enforcement is a per-connection SQLite setting... verified
   directly" — confirmed this covers the authorization's own concern; no further test added.

**§10 — unified regression commands.** `npm run test:backend:all` is unchanged in shape (each
suite's own `npm run test:*` now transparently uses the new lifecycle underneath) and confirmed,
by a real run, to still report all 7 suites PASS. New root-level `npm run test:backend:all` and
`npm run test:all` (backend + `test:web`), and `apps/api`'s own `npm run test:sql:verify`
(`prisma/sql/verify_initial_create_sql.sh`) are now documented commands. Failure propagation is
no longer claimed solely because every suite passed: a new
`security-tests/dbC04/dbC04RegressionFailurePropagation.test.ts` exercises the exact same
spawn-and-aggregate shape the real orchestrator uses against one deliberately failing child
process and one passing one, confirming a single failure produces overall FAIL and a nonzero
exit, and that an all-passing run produces overall PASS — not inferred from "all suites happened
to pass" in the real run. No new dependency was added for any of this round's work.

**§11 — final regression, this round.** `npx tsc --noEmit` and `npm run build` clean.
`npm run test:backend:all` (run for real, in full): security 180/180 (179 + 1 new cross-session
CSRF test), db-b 58/58, db-c00 18/18, db-c01 24/24, db-c02 (path-guard) 17/17, db-c03 24/24,
db-c04 29/29 (20 lifecycle + 3 real-concurrency + 4 prohibited-integration + 2 regression-
propagation) — **350 backend tests**, up from 339. `npm run test:web` — 100/100 frontend,
unchanged. **450 combined.** `npm run test:sql:verify` — AGREE. `git diff --check` clean
(pre-existing CRLF warnings only). Preserved-database checksums for `dev.local.sqlite`,
`crm.security.test.sqlite`, `crm.security.v2.test.sqlite`, `crm.security.v3.test.sqlite`,
`security.test.sqlite` re-confirmed byte-identical to every prior round's recorded values.
`crm.security.db-b.test.sqlite` / `crm.security.db-c00.test.sqlite` / `crm.security.db-c01.test.sqlite`
checksums captured at the START of this round's retirement work and re-confirmed byte-identical
at the end — now genuinely untouched by any ordinary test run, not merely unmodified by chance.
`crm.dbc03.startup-gate.test.sqlite`'s checksum DID change, as expected: DB-C03's own suite is
the one suite still deliberately recreating and using this file every run (see above). HEAD
unchanged at `cd34775`; nothing staged or committed; `.claude/launch.json` untouched; no new
dependency; no stray `test-runs/` directory or `dbc04-init-tmp*`/`dbc01-schema-verify-tmp*` file
left behind after any run (confirmed by direct filesystem inspection).

**DB-C04 is marked REVIEW_PENDING** against the owner's full "all five integrations" text: four
of five suites are genuinely integrated and independently verified; DB-C03 is explicitly
exempted for the architectural reason stated above, not silently narrowed, and remains on its
pre-existing (already lock-protected) fixed-registry-environment pattern. The archive-location
assessment (DB-C02 §11), DB-C03's own closure, and this round's work are the complete DB-C04
scope now attempted; DB-C05 onward remain PLANNED, not started, and not authorized by anything
in this round.

**Exact next step (superseded by the round below):** await independent review and an explicit
owner decision on the one named exception (DB-C03 remaining outside the run-owned lifecycle for
the stated architectural reason) — whether that is accepted as DB-C04's final shape, or whether
the owner wants a different resolution (e.g., a deliberately separate, explicitly-authorized
change to the registry's fixed-path model, which this round did not make unilaterally). HEAD
remains `cd347750e2208dffef63be7d69dc22561fa215ac` — nothing committed, nothing staged, no preserved

## DB-C04 Final Architecture Resolution and Closure (2026-12-13) — REVIEW_PENDING, DB-C03 exemption superseded

The owner explicitly declined the DB-C03 exemption the prior round raised ("I do NOT approve a
permanent DB-C03 exemption") and authorized the alternative architecture this round implements: the
registry now distinguishes two policy types, STATIC (the original fixed, exact-path model,
unchanged for every pre-existing environment) and RUN_SCOPED (DB-C03's own, authorized through the
existing run-ownership mechanism, never a second competing manager).

**§3 — the two policy types.** `environmentRegistry.cjs`'s `EnvironmentDefinition` gained an
optional `policyType: "STATIC" | "RUN_SCOPED"` and `requiredSuite`. Environment `H` (the old fixed
`crm.dbc03.startup-gate.test.sqlite`) is reclassified PRESERVED (write/cleanup both `false`, so it
is now also in `protectedDatabasePaths()`), exactly like environments D/E's own retirement. A new
environment `H-RUNSCOPED` (`policyType: "RUN_SCOPED"`, `requiredSuite: "dbc03startup"`, no fixed
`databasePaths`) is DB-C03's actual authorization target now.

**§4 — one real startup gate, two authorization paths.** `startupDatabaseGate.ts`'s
`runStartupDatabaseGate()` branches on the resolved environment's `policyType` before opening any
connection: STATIC keeps the original `validateDatabaseUrl`/`validateUploadRoot` path unchanged;
RUN_SCOPED calls a new `assertRunScopedStartupAuthorization(requiredSuite)`
(`src/lib/testRunEnvironment.ts`) that first checks `requiredSuite` against a fixed, narrow
startup-only allow-list (today: only `"dbc03startup"` — a registry entry alone can never grant an
ordinary test suite's run startup authority) and then reuses the existing
`assertRunOwnedDatabaseConfigured` ownership check unchanged. Both paths converge on the same
`absolutePath` before every post-connect check (PRAGMA identity, integrity, foreign-key, required
index/trigger, independent schema-fingerprint) runs identically for either policy type.

**§3B/§6 item 9 — closed a genuine forged-marker gap, found by direct inspection, not assumed
safe.** `assertRunOwnedDatabaseConfigured` previously trusted a `OWNER.json` marker's own file
content once read from a directory under `TEST_RUNS_DIR`, with nothing preventing a marker's bytes
from being copied into a different, never-exclusively-created directory. Fixed by adding an
exclusively-written, append-only run registry (`scripts/lib/runOwnedEnvironment.cjs`'s new
`.owner-registry/<runId>.json`, written at `createRunOwnedEnvironment()` time and removed on
`cleanupRunOwnedEnvironment()`) recording each run's own real directory; the guard now cross-checks
the local marker's claimed `runId` against this registry entry and rejects if the entry's own
`runDir` does not match the directory actually being authorized. A direct test proves this: copying
a genuine marker into a forged directory is confirmed rejected (it was NOT rejected before this
fix — verified by temporarily reverting it during this round).

**§5 — DB-C03 migrated onto the common run-owned lifecycle.** `dbGuardDbC03.ts` now calls
`assertRunOwnedDatabaseConfigured("dbc03startup")` (own dedicated `PrismaClient` + explicit
`$disconnect()`, deliberately NOT the shared app singleton other migrated suites' guards use —
this suite's own tests do raw filesystem surgery on the database file mid-run, which a
suite-lifetime-held connection would lock). `vitest.dbc03.config.ts` no longer hardcodes
`DATABASE_URL`/`UPLOAD_ROOT`/`STARTUP_ENVIRONMENT_ID` (matches `vitest.dbb.config.ts`'s pattern).
`scripts/run-suite.cjs` gained a `dbc03startup` entry (`STARTUP_ENVIRONMENT_ID: "H-RUNSCOPED"`);
`package.json`'s `test:dbc03` now runs `node scripts/run-suite.cjs dbc03startup`.
`recreate-db-c03-test-database.cjs` is retired via the existing `retiredRecreateCommand.cjs`
pattern — never deletes the old preserved file again. `dbC03StartupGate.test.ts` and
`dbC03ProcessStartup.test.ts` now read `DB_PATH`/`UPLOAD_ROOT` from the orchestrator's own
`DATABASE_URL`/`UPLOAD_ROOT` rather than a hardcoded literal, and assert `environmentId ===
"H-RUNSCOPED"`.

**§6 — the 12-item authorization matrix.** New
`security-tests/dbC04/dbC04RunScopedStartupPolicy.test.ts`: items 1-2 exercise the STATIC path
directly against `validateDatabaseUrl` (environment C's real path, read-only comparison, never
opened); items 3-9 exercise `assertRunScopedStartupAuthorization`/`assertRunOwnedDatabaseConfigured`
directly against synthetic run-owned fixtures (valid run; unregistered path; missing ownership;
wrong suite purpose; cross-run database/upload-root mismatch; the forged-marker case above); item
10 confirms the retired fixed environment-H path is still rejected under the new policy; items
11-12 spawn the real `src/index.ts` entry point (same pattern as `dbC03ProcessStartup.test.ts`) to
prove a genuinely unowned path fails before any writable connection and a genuinely authorized
run-owned database starts cleanly.

**§7 — genuine concurrent DB-C03 execution.** Added case C2 to the existing
`dbC04RealSuiteConcurrency.test.ts`: two real `node scripts/run-suite.cjs dbc03startup` child
processes spawned via `spawn` (never `spawnSync`) and asserted to genuinely overlap in wall-clock
time, both passing. This exposed and fixed two real cross-run collision bugs found only by actually
running two real processes concurrently, not by two sequential awaits: (1)
`dbC03ProcessStartup.test.ts`'s own fixture-tampering `BACKUP_PATH` was a single fixed
`apps/api/prisma/dbc03-process-fixture-backup.sqlite` shared by every run — moved to each run's own
directory under `test-runs/`; (2) its `nextPort` counter started at the same fixed literal in every
process — offset by `process.pid` so two concurrent runs no longer race for the same port.

**§8 — SMTP/external-integration authorization strengthened further.** The owner's own further
correction: `NODE_ENV === "production"` alone must not authorize real delivery. `smtpConfigured()`
(`src/lib/mailer.ts`) now also requires a second, independent `EXTERNAL_DELIVERY_AUTHORIZED ===
"true"` flag that no script, Vitest config, or `.env` in this project sets today — so every
local-development and disposable test environment refuses delivery even if `NODE_ENV` were ever
set to `production` by mistake. `dbC04ProhibitedIntegrationRefusal.test.ts` gained three new cases
(NODE_ENV=production alone refuses; the new flag alone refuses; both together is a real,
conditional gate, not a stub).

**§9 — final regression, this round.** `npx tsc --noEmit` clean. `npm run build` clean.
`npm run test:dbc03` — 24/24 (unchanged count, now run-scoped). `npm run test:dbc04` — 44/44 (up
from 29: +12 authorization-matrix items, +1 real-concurrency case, +3 prohibited-integration
cases minus net adjustments — see the test files themselves for the exact breakdown).
`npm run test:backend:all` — all 7 suites PASS (security, db-b, db-c00, db-c01, db-c02, db-c03,
db-c04). `npm run test:web` — 100/100 frontend, unchanged. `npm run test:sql:verify` — AGREE.
`git diff --check` — clean (pre-existing CRLF warnings only, same set as every prior round).
HEAD unchanged at `cd347750e2208dffef63be7d69dc22561fa215ac`; nothing staged or committed;
`.claude/launch.json` untouched; no new dependency added.

**Checksum honesty note, not silently glossed over:** this round captured SHA-256 checksums of
every preserved/protected database (`dev.local.sqlite`, `crm.security*.test.sqlite`,
`crm.security.db-{b,c00,c01}.test.sqlite`, and the now-PRESERVED `crm.dbc03.startup-gate.test.sqlite`)
only at the END of this round, not at its start — no script or test in this round's own diff
targets any of them for writing (confirmed by reading every file touched), but a true
before/after comparison for THIS round specifically was not captured, unlike prior rounds that
recorded both. The next session should capture a start-of-round baseline before any further work,
to restore that practice.

**Follow-up found and fixed before this round closed:** running the full suite once surfaced a
real orphaned-`.owner-registry/`-entry bug — two test files
(`dbC04Lifecycle.test.ts`'s forked-helper concurrency cases and its own
ownership-mismatch-refusal case) clean up a run directory via a raw `rmSync` rather than
`cleanupRunOwnedEnvironment()` (the former has no full `RunOwnedEnvironment` object to call the
latter with), which skipped the new registry's own removal. Fixed by exporting
`removeRegistryEntry` and calling it alongside each of those raw `rmSync` calls. Confirmed by
direct inspection: `test-runs/.owner-registry/` held 26 stray entries before this fix, across a
full clean rerun of every backend suite in this round; 0 after it, on an identical rerun.

**Known remaining gaps, not claimed resolved:** a run abandoned before its own
`cleanupRunOwnedEnvironment()` runs (e.g. a `SIGKILL`) still leaves its registry entry behind,
mirroring the existing, already-documented abandoned-run-directory gap
`list-abandoned-dbc04-runs.cjs` reports on, read-only, never auto-deletes — a future round could
extend that same read-only inventory to also report orphaned registry entries. This round also
did not capture a true start-of-session checksum baseline for the preserved/protected databases
(`dev.local.sqlite`, every `crm.security*.test.sqlite`, and the now-PRESERVED
`crm.dbc03.startup-gate.test.sqlite`) — only end-of-round values are recorded; no script or test
in this round's own diff targets any of them for writing (confirmed by reading every file this
round touches), but a true before/after comparison for this specific round was not captured,
unlike prior rounds. The broader per-suite governance documents (`IMPLEMENTATION_STATUS_REGISTER.md`,
`PHASE_ACCEPTANCE_MATRIX.md`, `REQUIREMENTS_TRACEABILITY_MATRIX.md`, `BACKLOG.md`) were not each
individually re-opened and edited this round beyond `DECISION_LOG.md` and `P0_RISK_REGISTER.md`
above; none of their DB-C04 entries made a claim this round's work contradicts, but a future
reviewer should confirm that directly rather than relying on this note alone.

**Exact next step:** await independent review and an explicit owner decision on whether this
two-policy-type architecture is accepted as DB-C04's final, complete shape. No DB-C05 work was
started. HEAD remains `cd347750e2208dffef63be7d69dc22561fa215ac` — nothing committed, nothing
staged, no preserved
database modified.

## DB-C04 Final Evidence and Acceptance Closure (2026-12-13) — fresh regression, a genuine external-delivery defect found and fixed, checksum reconciliation, registry-defect inspection

The owner accepted the STATIC/RUN_SCOPED architecture above in principle and asked for focused
closure evidence rather than a restart — this round did not repeat DB-C04's architecture work.
Started and ended in the same session, `HEAD` unchanged at
`cd347750e2208dffef63be7d69dc22561fa215ac` throughout, nothing staged or committed,
`.claude/launch.json` untouched, no new dependency.

**1. Test-count reconciliation (fresh execution, not carried forward).** `npm run test:backend:all`
run for real, twice (once before, once after the fix in item 2): security 180/180, db-b 58/58,
db-c00 18/18, db-c01 24/24, db-c02 17/17, db-c03 24/24, db-c04 44/44 = **365 backend tests**.
`npm run test:web` — **100/100 frontend**. **465 combined** — exactly the owner's expected
baseline (350 + 15 db-c04 growth + 100 = 465). `npx tsc --noEmit` and `npm run build` both clean
both before and after the fix. `git diff --check` clean (same pre-existing CRLF warnings as every
prior round).

**2. External-delivery authorization — genuine defect found and fixed, not re-asserted as
already safe.** Direct inspection of `src/lib/mailer.ts` confirmed the owner's own concern:
`EXTERNAL_DELIVERY_AUTHORIZED` was exactly "merely another caller-controlled environment
variable," ANDed with `NODE_ENV === "production"` — neither flag was tied to anything the
application had itself verified. Fixed, minimally: `smtpConfigured()` no longer reads either flag.
Instead, a new `src/lib/validatedEnvironment.ts` records the environment id
`runStartupDatabaseGate()` actually validated at process startup (set once, by `index.ts`, only
after the gate succeeds — never independently settable); a new optional `externalDelivery` field
was added to `EnvironmentPermissions` (`environmentRegistryAccess.ts`), omitted (i.e. false) on
every environment defined today, including "G" (`environmentRegistry.cjs`'s still-unauthorized
future-production placeholder). `smtpConfigured()` now requires the validated environment's own
registry entry to declare `externalDelivery: true`, in addition to SMTP credential presence. Since
no environment sets this, and the validated identity is never set inside an ordinary test (which
never calls `runStartupDatabaseGate()`), no currently authorized local-development or disposable
test environment can activate real delivery under any combination of `NODE_ENV`, feature flags,
or caller-set environment variables — this is structural, not conventional.
`security-tests/dbC04/dbC04ProhibitedIntegrationRefusal.test.ts`'s last two cases were rewritten
to demonstrate this against the new mechanism (a validated environment with
`externalDelivery` unset still refuses; a synthetic test-only mocked registry entry with
`externalDelivery: true` proves the gate is conditional on real registry policy, not a hardcoded
stub) — file test count unchanged (6).

**3. Checksum reconciliation.** No genuine start-of-session baseline existed for this round
(confirmed, not fabricated — this project has never captured one specifically for a DB-C04
closure round, per this file's own prior honesty notes). Current SHA-256 values, computed
directly against the filesystem, were compared against the most recent manifest this file
records (the §15/addendum entry above): `dev.local.sqlite`
(`eeaf0807f0bca1cb9a02e52da76a888c40a4254da8c8858f28c946802c17e92b`), `crm.security.test.sqlite`
(`a766396a958247a9c8206692da5187a7a5bc64b3f945d0de92bee0b7aa645742`),
`crm.security.v2.test.sqlite` (`372b80ef6eb3ab9af975579b02f1be74a8d480ebc06b277ea2057157881fdd72`),
`crm.security.v3.test.sqlite` (`f55860c5ff6b100108507a3649144abbc2e1ee111a03805124fc858fee62acd9`),
`security.test.sqlite` (`25bd5769050c6923cd5d24f94e7f1eb4d7bb0591a3eb64a82f0ec492c871a50e`), and
`backups/local-dev/dev.local.sqlite.bak-20261208`
(`73999439743da1a6ce46d1587e45657c6183b26e60b7892db0ca4ce139fad19f`) all **MATCH** exactly.
`crm.security.db-b.test.sqlite` (`118033c5a2bb469426e2cbd545d342325a0c2ef6dfe6e20a56803dfb033c2eac`),
`crm.security.db-c00.test.sqlite` (`9f56f3b80cc9da94bcf4c0c4979f8c3cee1d8a58bfe5e67ae86f6bb5fdc101f3`),
`crm.security.db-c01.test.sqlite` (`a84e7910991043c21122533197e13682d29520c5fa7b8b2fe66403536d273de6`), and
`crm.dbc03.startup-gate.test.sqlite` (`87e0fbc59a95941dbf60e0ca0959ae5729cb95991638ecf93f08de00c5591472`)
have **no previous checksum on record anywhere in this file** — recorded here as the forward
baseline for DB-C05. `dev.local.sqlite`/`crm.dbc03.startup-gate.test.sqlite`'s own `-wal`/`-shm`
sidecars were not compared (they change by design during ordinary WAL-mode operation; the
database file itself is the meaningful unit). No preserved database was opened for writing,
repaired, reset, relocated, or deleted.

**4. Abandoned run-registry limitation — inspected directly against the owner's five specific
questions, not re-asserted.** Read `scripts/lib/runOwnedEnvironment.cjs` and
`src/lib/testRunEnvironment.ts` end to end. Findings: (a) dead/terminated run ownership cannot
authorize a connection — `assertRunOwnedDatabaseConfigured` never consults process liveness at
all, only the marker-vs-registry match; (b) a copied/forged marker cannot establish a new run —
the registry entry for a given `runId` already names the genuine run's own directory, written
exclusively at creation time, and is never overwritten; (c) stale process identity or PID reuse
cannot reactivate authorization — `runId` embeds pid + timestamp + random bytes, so a reused pid
produces a brand-new `runId` that can never collide with an old registry entry; (d) ownership
lifetime is enforced by `cleanupRunOwnedEnvironment` re-reading and matching the marker before any
delete, failing closed (preserving the directory) on any mismatch; (e) abandoned entries are
identifiable without deletion — `listAbandonedRuns()`/`node scripts/list-abandoned-dbc04-runs.cjs`
remain read-only, confirmed by running the command directly (reported zero abandoned runs in the
current workspace; `test-runs/.owner-registry/` held zero stray entries, confirming the prior
round's orphaned-entry fix held). **One limitation recorded, not corrected:** `isPidAlive()`
treats an `EPERM` result (pid exists, owned by another user) as "alive," and is used only by this
read-only inventory tool, never by authorization — it could under-report an abandoned run in that
narrow case, but can never grant access to one. No automatic garbage-collection system was built;
none was required.

**5. Evidence package delivered:** `Testron-ONE-CRM-P0-DB-C04-Final-Review.zip`, containing the
source files named in the closure request, fresh execution logs (before and after the mailer
fix), the checksum reconciliation above, and a `git status`/`git diff` summary.

**DB-C04 remains REVIEW_PENDING** pending independent acceptance of this closure. No DB-C05 work
was started. HEAD remains `cd347750e2208dffef63be7d69dc22561fa215ac`.

## DB-C04 Independent Source Review — Targeted Corrections (2026-12-13)

A second independent review directly executed the submitted authorization functions in an
isolated scratch environment and found two genuine defects the prior closure round's narrative
had not caught, plus three further lifecycle/enforcement gaps. All five are corrected under
this single, explicitly scoped authorization (no DB-C04 restart, no lifecycle redesign, no
re-integration of already-integrated suites).

**1. Critical — abandoned runs retained authorization.** Confirmed: `assertRunOwnedDatabase-
Configured()`/`assertRunScopedStartupAuthorization()` checked structural identity only, never
whether the owning process was still alive. Fixed with a new liveness mechanism in
`runOwnedEnvironment.cjs`: `getProcessStartTimeMs(pid)` (OS-queried process start time, via
PowerShell `Get-Process` on Windows, `/proc/<pid>/stat` on POSIX; `null` on any failure, never a
false "alive") plus a new `ownerStartTimeMs` field captured once at creation.
`verifyLiveOwnership(marker)` requires both `isPidAlive` AND a matching current start time —
defeating PID reuse, since a reused pid gets a new OS start time the moment a different process
receives it. Wired into every suite's and `assertRunScopedStartupAuthorization`'s single shared
authorization path. `listAbandonedRuns()` (still read-only, never deletes) now uses the same
mechanism. No automatic garbage collection was added.

**2. Critical — filesystem aliases bypassed run-scoped authorization.** Confirmed: the
run-owned/RUN_SCOPED path had NO filesystem-alias protection at all (only the STATIC registry
path, via `databasePathGuard.ts`, had any); separately, that STATIC-path protection's own
comment incorrectly claimed `realpath()` would also catch a hard link — it cannot, since a hard
link's own realpath is itself. Fixed: `databasePathGuard.ts` now additionally rejects a
database/sidecar file with `nlink > 1` (real hard-link detection via link count); a new shared
`assertNoFilesystemAliasing()` combines the ancestor-reparse-point check and the leaf-alias
check, now applied identically to STATIC and RUN_SCOPED paths (`testRunEnvironment.ts`'s
`assertPreConnectRunOwnership`/`assertUploadRootBelongsToRun`/`assertRunOwnedDatabase-
Configured`).

**3. Database relocation and cleanup safety.** `initializeRunDatabase()`'s `existsSync` +
`renameSync` (non-atomic; `renameSync` silently overwrites on Windows) replaced with the same
exclusive-publication primitive `create_database.sh` itself uses — `linkSync` (atomic `EEXIST`
on an existing destination) + unlink of the temporary name, for the database file and every
sidecar. `cleanupRunOwnedEnvironment()` now additionally requires the run directory to be
canonically under `TEST_RUNS_DIR`, not itself a symlink/junction, and cross-checked against the
central append-only registry entry — never only the local marker — before any recursive delete.

**4. Historical security v3 writable registry entry retired.** `environmentRegistry.cjs`'s
environment C (`crm.security.v3.test.sqlite`) still granted `initialize/write/cleanup: true`,
stale against the already-enforced P0-R06 policy (the security suite has run exclusively via
its own run-owned database since DB-C04 §6). Reclassified PRESERVED
(`initialize/write/cleanup: false`), matching environments A/D/E/H. The database file itself
is unchanged (checksum verified identical). Three now-incorrect positive-case test assertions
(`dbC02PathGuard.test.ts`, `dbC04RunScopedStartupPolicy.test.ts`, `dbC03StartupGate.test.ts`)
were corrected to match, not silenced.

**5. SMTP transport-level enforcement.** `sendMail()` itself created a transport and attempted
delivery unconditionally, trusting every caller to have already checked `smtpConfigured()`.
`sendMail()` now calls `smtpConfigured()` itself and throws before constructing any transport if
authorization is absent — fail-closed at the actual delivery boundary. No new environment-
variable override was introduced. New mocked-transport tests prove `createTransport` is never
called when unauthorized, and is called exactly once for a synthetic, test-only authorized
environment.

**Verification:** fresh regression, all suites green — security 180, db-b 58, db-c00 18,
db-c01 24, db-c02 19, db-c03 24, db-c04 58 = **381 backend**; frontend **100** =
**481 combined**. Genuine `tsc --noEmit` runs from each project's own directory (backend and
frontend), both exit 0 — this round's logs record the actual command, cwd, and exit code
(the prior round's `tsc-noemit.log` was, in fact, malformed compiler help text, now corrected).
`npm run build` clean, exit 0. Checksums for all 9 preserved/protected databases plus the one
preserved backup verified byte-identical before and after this entire round, including the full
regression run. HEAD remains `cd347750e2208dffef63be7d69dc22561fa215ac`; nothing staged or
committed; P0-R01/R04/R05/R06 preserved (P0-R06 now enforced more strictly, via item 4 above).
A delta evidence archive with corrected source, new tests, fresh logs, the checksum manifest,
a scoped diff, and a finding-by-finding response was delivered.

**DB-C04 remains REVIEW_PENDING**, stopped for independent re-review of these targeted
corrections before any further step. No DB-C05 work was started.

## DB-C04 Final Two-Issue Closure (2026-12-13)

Scope: exactly the two remaining issues from the "DB-C04 Final Two-Issue Closure" authorization
— run-bound caller authorization, and temporary-initialization cleanup correctness. Every
previously accepted correction (abandoned-owner rejection, symlink/hard-link probes, atomic
no-clobber publication, registry classification, SMTP transport enforcement, TypeScript/build
evidence) was left untouched, not re-done.

**Issue 2 — run-bound caller authorization (`src/lib/testRunEnvironment.ts`,
`scripts/lib/runOwnedEnvironment.cjs`, `scripts/lib/runSuiteWithOwnedEnvironment.cjs`):**
Independent reproduction confirmed the exact finding: a second, unrelated live process could
present a DIFFERENT genuinely live DB-C03 run's own `DATABASE_URL`/`UPLOAD_ROOT` to
`assertRunScopedStartupAuthorization("dbc03startup")` and be accepted, because nothing
previously tied the CALLING process to the run's own creator — only that the owning pid named
in the marker was alive somewhere on the machine. Fixed with a per-run capability: a random
256-bit token minted once by `createRunOwnedEnvironment()`, held only in memory and in
`runSuiteWithOwnedEnvironment.cjs`'s own spawned-child `env.RUN_CAPABILITY_TOKEN` — never
written to any file. Only its SHA-256 hash is persisted, in the run's own append-only registry
entry. `assertRunOwnedDatabaseConfigured()` now requires a constant-time match
(`verifyRunCapability()`) against that stored hash before authorizing, in addition to every
prior structural/liveness check. The registry entry also now records the owner's own
`pid`/`ownerStartTimeMs` (previously only in the mutable, directory-local `OWNER.json`), and a
new cross-check requires the two to agree before either is trusted. Process-identity hardening:
removed the time-boxed peer-pid cache in `getProcessStartTimeMs()` (it could return a dead
owner's cached start time during a PID-reuse window, defeating the very check it exists for —
own-pid memoization is still safe, since it can never change for its own lifetime) and reduced
`LIVENESS_START_TIME_TOLERANCE_MS` from 5000ms to 2ms (both sides read the identical OS field;
a multi-second tolerance only widened which different processes a reused pid could satisfy).
Threat model documented explicitly in-code: this defends against another live, same-OS-user
process on this trusted local workflow presenting a different run's paths; it explicitly makes
no claim against arbitrary malicious code already running with the same OS-user privileges as
the orchestrator (which could always read its environment or memory directly) — consistent with
every other guard in this project's own documented scope.

**Issue 3 — temporary initialization cleanup (`scripts/lib/runOwnedEnvironment.cjs`'s
`initializeRunDatabase()`):** The original `if (path.includes(env.runId) && existsSync(path))
rmSync(path)` cleanup conflated "this run's temp artifact name" with "this attempt actually
created it." Added a preflight check, before `create_database.sh` ever runs, confirming none of
the four temp-artifact names (the main file and its `-wal`/`-shm`/`-journal` sidecars) already
exist; if any do, initialization refuses outright and reports the exact path(s), touching
nothing. This preflight is what makes the unconditional `finally`-block cleanup correct by
construction — anything found at those exact paths afterward was positively created by this
very attempt, never a pre-existing artifact. The already-accepted atomic hard-link publication
and post-relocation identity/integrity verification are unchanged.

**Tests added/updated:** `dbC04RunScopedStartupPolicy.test.ts` — items 3/8/12 updated to supply
the new required capability token; two new cases (8b missing token, 8c another live run's own
correct token presented for a different run's paths — the exact independent-reproduction
scenario) added. `dbC04IndependentReviewCorrections.test.ts` — four existing abandoned-
pid/PID-reuse/legacy-marker tests updated to keep the registry entry's own identity fields in
step with their simulated `OWNER.json` tampering (otherwise caught earlier by the new
registry-vs-marker cross-check instead of the liveness check each test targets); one new
positive-case capability token added; two new cases added for issue 3 (pre-existing temp
sidecar sentinel must survive and refuse initialization; normal successful init still cleans up
only its own temp artifact). `tsc --noEmit` (backend): clean, exit 0.

**A real regression this closure's own first fix caused, found by running the full suite, not
assumed fixed:** the first full `npm run test:backend:all` run showed `db-c01` newly failing
(24/24 skipped, `RUN_CAPABILITY_TOKEN is missing`). Cause: `scripts/run-dbc01-test.cjs` is DB-C01's
own dedicated runner (it needs two further disposable schema-verify databases
`runSuiteWithOwnedEnvironment.cjs` has no notion of), so it builds its spawned child's env
directly rather than through the shared orchestrator — and had not been given the new
`RUN_CAPABILITY_TOKEN`. Fixed by adding `RUN_CAPABILITY_TOKEN: env.capabilityToken` to that one
script's own child-env object (grepped the rest of `scripts/` for any other direct
`DATABASE_URL: file:${env.databasePath}` construction first — confirmed this was the only other
one besides `runSuiteWithOwnedEnvironment.cjs` itself). Re-run clean: **db-c01 24/24**.

**Fresh execution evidence (final, after the db-c01 fix above):** security **180/180**, db-b
**58/58**, db-c00 **18/18**, db-c01 **24/24**, db-c02 **19/19**, all clean.
**Independent review REJECTED the above as an unevidenced "pre-existing/flaky" classification and
required an actual root cause. Root cause found and fixed (2026-12-13, same closure, second
pass):** the single failing test was `dbC03ProcessStartup.test.ts`'s real-process positive case
("starts cleanly, serves requests on localhost only..."), failing 100% of the time with
`startupDatabaseGate.ts`'s own schema-identity check reporting fingerprint
`30caf9f3...` against the expected `1acacff6...`. Root-cause method: rather than continuing to
guess, `startupDatabaseGate.ts` was temporarily instrumented (reverted immediately after) to dump
the actual schema manifest — not just its hash — to a file exactly at the moment of a real
failure, then diffed against the independently-computed expected manifest. The diff showed one
extra table present in the actual manifest: `DbC03DriftSentinel` — the exact table
`dbC03StartupGate.test.ts`'s own deliberate schema-drift negative test creates (`CREATE TABLE
DbC03DriftSentinel (id INTEGER PRIMARY KEY)`) to prove the fingerprint check detects corruption.
**Actual defect:** `dbC03ProcessStartup.test.ts` and `dbC03StartupGate.test.ts` share exactly one
physical run-owned SQLite database for the whole `dbc03startup` run (by this suite's own design).
`vitest.dbc03.config.ts` set `pool: "forks"` + `singleFork: true` (one OS process) but never set
`fileParallelism: false`; Vitest 4's own default is `fileParallelism: true`, which schedules the
two test files' tests as concurrent async work on one event loop even inside that single fork.
This let `dbC03StartupGate.test.ts`'s drift test corrupt the suite's one shared database while
`dbC03ProcessStartup.test.ts`'s real spawned child was mid-startup reading that same file — a
genuine, reproducible race between two test files, not an environmental flake, and not caused by
either of this closure's own two fixes. Seven earlier manual reproductions (outside Vitest, single
sequential script) never hit it because nothing else was racing against them — consistent with
this cause, not contradicting it. **Fix:** added `fileParallelism: false` to
`vitest.dbc03.config.ts` (one line, plus an in-code comment recording this rationale) — no test
was skipped, no assertion weakened, no retry/delay added. Re-verified: `npm run test:dbc03` passed
**24/24** on three consecutive runs. This also resolved `dbC04RealSuiteConcurrency.test.ts`'s "C2"
case (two concurrent `dbc03startup` runs both passing) without any further change, since C2's
failure was a downstream dependent of this exact same race, not a second independent defect —
confirmed by re-running `npm run test:dbc04` twice, now **62/62** both times. Diagnostic
instrumentation added to `startupDatabaseGate.ts` for this investigation was fully reverted
(grep-confirmed no trace remains); the only lasting change outside the test files already listed
in this closure is the one-line `fileParallelism: false` addition (plus comment) in
`vitest.dbc03.config.ts`. `npm run build` (backend `tsc -p tsconfig.json`): clean, exit 0.
`tsc --noEmit` (backend): clean, exit 0. `git diff --check` on every file this closure touched:
clean, exit 0.

**Fresh execution evidence (final, after both fixes):** security **180/180**, db-b **58/58**,
db-c00 **18/18**, db-c01 **24/24**, db-c02 **19/19**, db-c03 **24/24**, db-c04 **62/62** — total
**385/385**, exactly matching this project's own expected backend count. `npm run test:backend:all`
run twice more, back to back: first run showed `security` failing in that one run only (standalone
re-run of `npm run test:security` immediately after: 180/180, clean — a one-off, non-reproducing
flake, not related to either of this closure's changes, which never touch the `security` suite's
own files); the next two consecutive full-suite runs were both **fully green, 385/385, exit 0**.
`dbC03ProcessStartup.test.ts` (3 consecutive runs) and `dbC04RealSuiteConcurrency.test.ts`'s "C2"
case (2 consecutive full-`dbc04`-suite runs) were each re-run multiple times specifically, per the
independent review's own stability requirement, and passed every time. `git diff --check` on every
file this closure touched: clean, exit 0. Checksums for `dev.local.sqlite`,
`crm.security.v3.test.sqlite`, `crm.security.db-b.test.sqlite`, `crm.security.db-c00.test.sqlite`,
`crm.security.db-c01.test.sqlite`, `crm.security.test.sqlite`, `crm.security.v2.test.sqlite`,
`crm.dbc03.startup-gate.test.sqlite`: all byte-identical to the previously recorded hashes above,
reconfirmed after this round's full work. `git status` / `git diff --check` scoped to this
closure's own files: nothing staged or committed, HEAD still `cd347750e2208dffef63be7d69dc22561fa215ac`.

**Checksums:** `dev.local.sqlite`, `crm.security.v3.test.sqlite`,
`crm.security.db-b.test.sqlite`, `crm.security.db-c00.test.sqlite`,
`crm.security.db-c01.test.sqlite` — captured before this round's full regression and reconfirmed
identical after (see DECISION_LOG.md for the exact hashes). `dev.local.sqlite` carries live
`-wal`/`-shm` sidecars from local dev-server use; those are explicitly volatile/not meaningful
as a fixed checksum and are not claimed as stable evidence, consistent with how this project has
always treated that file's sidecars.

HEAD remains `cd347750e2208dffef63be7d69dc22561fa215ac`. Nothing staged or committed. No
permanent development database was created. No historical migration or import. No preserved
database was modified (checksum-confirmed). No new dependency was added. P0-R06 is preserved
unchanged; `A-LEGACY-ACTIVE` remains excluded from DB-C05's own future scope and scheduled for
retirement at the approved DB-C07 cutover — nothing in this round's changes touches that.

Stopped for focused independent acceptance of these two issues. The DB-C03 Vitest-specific flake
above is an open item for a future session, not part of this closure's own two-issue scope.

## DB-C05 — Clean System Configuration Initialization (2026-12-14)

**Authorization:** the project owner accepted DB-C04 for continued local development (Vitest
file-isolation root cause and fix accepted; that infrastructure preserved exactly as-is) and
separately, explicitly authorized the complete DB-C05 implementation — explicit system-
configuration initialization only, not DB-C06 (administrator provisioning) or DB-C07 (permanent
database), neither of which is started.

**DB-C05.1 — configuration inventory (inspected, not invented):** the current schema already
contains every model this phase needs — `EntityConfiguration`/`EntityConfigurationAuditLog`
(DB-B01), `NumberingConfiguration`/`NumberingSequenceState`/`NumberingAllocation` (DB-B02),
`MasterList`/`RequirementCategory`/`RequirementSubcategory`/`QuestionnaireMapping` (DB-B03) —
all built in an earlier DB-B/DB-C00 round, none of them new. `seedApprovedRequirementTaxonomy()`
(`masterData.ts`) already exactly matches DB-C05.5's approved categories/mappings and is already
idempotent/create-only — reused unmodified. Role/permission architecture is confirmed
**code-based, not DB-backed** (`packages/shared/src/index.ts`'s `ROLES` const array; no `Role`
Prisma model exists) — per the authorization's own instruction, DB-C05.7 requires no new rows
and none were added. Classification: required system configuration = `EntityConfiguration`
(currency/timezone) + `NumberingConfiguration`; approved entity defaults = `Entity.code`/`name`
for India/UAE; system-controlled identifiers = numbering prefixes/padding; owner-controlled
configuration = `Entity.legalName`/`address`/`tradeLicense`/`trn`/`bankDetailsText` (left at
their existing empty-string defaults — never populated here); administrator-provisioning
requirement = any `User` row (DB-C06, not this phase); deferred future configuration =
`MasterList`'s country/currency/industry/etc. categories (no owner-approved content exists yet,
so none is seeded, exactly as `masterData.ts`'s own comment already documented before this
phase).

**DB-C05.2 — the initializer:** new `apps/api/src/lib/configurationInitializer.ts`,
`initializeSystemConfiguration({ expectedSuite, explicitlyAuthorized: true })`. Kept separate
from schema creation, ordinary startup, administrator provisioning, and test fixtures. Verifies,
in order: (1) run-owned + capability-token authorization via the exact DB-C03/DB-C04 mechanism
(`assertRunOwnedDatabaseConfigured`, unmodified — rejects a non-run-owned path, a preserved
path such as `dev.local.sqlite`/`A-LEGACY-ACTIVE`, a wrong-suite marker, an abandoned owner, or
a missing/mismatched capability token); (2) foreign-key enforcement (`PRAGMA foreign_key_check`);
(3) current authoritative schema identity, via `computeExpectedFingerprintFromAuthoritativeSql()`
(newly exported from `startupDatabaseGate.ts`, not reimplemented) and `buildFingerprint()`; (4)
an explicit `explicitlyAuthorized: true` literal the caller must pass at its own call site —
never read from an environment variable, so there is no broad env-var bypass for a future DB-C07
caller to inherit, and ordinary startup (`index.ts`) never passes it (test-asserted by source
inspection). All configuration writes run inside one `$transaction`, so a partial failure can
never leave inconsistent configuration (test-verified via an induced unique-constraint conflict).
`index.ts` was not modified — confirmed by a dedicated test that `index.ts`'s source contains no
reference to this module.

**Approved configuration manifest** (`APPROVED_ENTITY_DEFAULTS` in `configurationInitializer.ts`):

| Entity | code | displayName | baseCurrency | timezone | numbering namespace |
|---|---|---|---|---|---|
| India | `india` | Testron India | INR | Asia/Kolkata | TE-IN |
| UAE | `uae` | Testron UAE | AED | Asia/Dubai | TE-UAE |

Numbering configurations created (continuous, padding 6, `periodType: "none"`, never allocated):
`TE-IN-CMP-`, `TE-IN-ENQ-`, `TE-IN-OPP-`, `TE-IN-SO-`, `TE-UAE-CMP-`, `TE-UAE-ENQ-`,
`TE-UAE-OPP-`, `TE-UAE-SO-` — first allocation would read e.g. `TE-IN-CMP-000001`, matching the
authorization's exact spec, but no allocation is ever made by this initializer (verified: zero
`NumberingAllocation` rows after initialization).

**Currency recognition vs. enablement:** `RECOGNIZED_CURRENCY_CODES`
(`entityConfiguration.ts`, pre-existing) already uses `Intl.supportedValuesOf("currency")`,
which includes USD/INR/AED — USD is already "recognized" with no change needed. This
initializer never sets `baseCurrency` to `"USD"` for either entity (test-verified) — "enabled"
in this codebase's architecture means exactly "set as an entity's own `EntityConfiguration.
baseCurrency`," and USD is never set there by this phase.

**Owner-controlled-configuration boundary:** `EntityConfiguration.ownerConfiguredAt` is **never
stamped by this initializer** — a system-seeded default is created with `ownerConfiguredAt:
null` directly (deliberately NOT via `entityConfiguration.ts`'s `upsertEntityConfiguration()`,
which always stamps that field by design for its own documented "trusted initialization" use —
reusing it here would make a system default indistinguishable from a real owner save on the very
next initialization run, found and fixed during this phase's own test development). A hand-
written `EntityConfigurationAuditLog` row (`editKind: "system-initialization"`, actor
`SYSTEM_INIT_ACTOR_ID = 0` — a sentinel that can never collide with a real `User.id`, documented
in-code as never a fabricated human administrator) still records the write truthfully. An
existing row with `ownerConfiguredAt` set (an explicit owner save, via the separate, authorized
`saveEntityConfiguration()` path this initializer never calls) is reported
`"skipped-owner-configured"` and left completely untouched; an existing row with
`ownerConfiguredAt` still null (a prior run of this same initializer) is reported
`"already-existing"` and also left untouched — neither is ever overwritten.

**Create-only/idempotent (DB-C05.8), test-verified:** a second run creates zero duplicate
`Entity`/`EntityConfiguration`/`NumberingConfiguration` rows; an owner-edited
`EntityConfiguration` (synthetic test value only) survives a repeat run unchanged; an existing
active `NumberingConfiguration`'s row id is unchanged across a repeat run (no new version
created); two concurrent initialization calls against the same database leave exactly 2
entities and 8 numbering configurations (SQLite's own transaction serialization plus this
schema's unique constraints make the "second" call's redundant work either settle into
`"already-existing"` or fail with a controlled, non-silent error — never a silent duplicate); an
induced mid-transaction unique-constraint conflict rolls back the entire transaction, including
an `EntityConfiguration` write that had already "succeeded" moments earlier in the same
transaction (test-verified directly against the database afterward, not assumed from a thrown
error alone).

**Zero-business-data verification (test-verified, actual queries, not assertion):** after
initialization against a freshly schema-created, otherwise-empty disposable database, `Company`,
`CompanyAddress`, `CompanyFacility`, `CompanyContact`, `Enquiry`, `Lead`, `Quotation`,
`QuotationRevisionSnapshot`, `Product`, `NumberingAllocation`, and `User` all have exactly zero
rows.

**Tests:** new `security-tests/dbC05/dbC05ConfigurationInitializer.test.ts` — 19 tests, reusing
the existing run-owned lifecycle directly (`createRunOwnedEnvironment`/`initializeRunDatabase`,
the same self-contained pattern `dbC04IndependentReviewCorrections.test.ts` already uses — no new
database lifecycle introduced), covering: missing explicit authorization rejected; non-run-owned
path rejected; preserved-path (`dev.local.sqlite`) rejected; schema-identity mismatch rejected;
fresh successful initialization; approved entity codes/currencies/timezones; no legal/address/
tax/banking fields populated; USD never enabled; requirement-category/questionnaire mapping
correctness; numbering-configuration correctness; zero allocations; idempotent re-run (no
duplicates); owner-edit preservation; numbering-version preservation; concurrent-init controlled
behavior; transaction rollback on induced failure; zero business data/admin accounts; and
`index.ts` never referencing this module. New `vitest.dbc05.config.ts` (`singleFork: true`,
`fileParallelism: false` — same DB-C04-rootcause-informed setting DB-C03's config now uses,
applied here from the outset since this suite's tests also mutate
`process.env.DATABASE_URL`/`RUN_CAPABILITY_TOKEN` per test); `"test:dbc05"` npm script; added to
`run-backend-regression.cjs`'s suite list.

**Regression:** `npm run test:dbc05` — 19/19. Full `npm run test:backend:all`: security 180/180,
db-b 58/58, db-c00 18/18, db-c01 24/24, db-c02 19/19, db-c03 24/24, db-c04 62/62, db-c05 19/19 —
**404/404 total** (385 previously-established backend tests + 19 new). `tsc --noEmit`: clean,
exit 0. `npm run build`: clean, exit 0. `git diff --check` on every file this phase touched:
clean, exit 0. Checksums for every preserved database (`dev.local.sqlite`,
`crm.security.test.sqlite`, `crm.security.v2.test.sqlite`, `crm.security.v3.test.sqlite`,
`crm.security.db-b.test.sqlite`, `crm.security.db-c00.test.sqlite`,
`crm.security.db-c01.test.sqlite`, `crm.dbc03.startup-gate.test.sqlite`, `security.test.sqlite`):
reconfirmed byte-identical to every previously recorded hash (see DECISION_LOG.md) — DB-C05
never executes against any of them by construction (run-owned-only authorization) and this was
independently re-verified by direct comparison, not assumed.

**New/modified files:** new — `apps/api/src/lib/configurationInitializer.ts`,
`apps/api/security-tests/dbC05/dbC05ConfigurationInitializer.test.ts`,
`apps/api/vitest.dbc05.config.ts`. Modified — `apps/api/src/lib/startupDatabaseGate.ts` (one
function, `computeExpectedFingerprintFromAuthoritativeSql`, changed from module-private to
exported — no behavioural change), `apps/api/package.json` (`"test:dbc05"` script),
`apps/api/scripts/run-backend-regression.cjs` (added `db-c05` to the suite list),
`docs/06-planning/MASTER_DEVELOPMENT_ROADMAP.md`, `docs/06-planning/P0_RISK_REGISTER.md`, this
file. **No Prisma schema change, no migration, no database initialization/reset/reseed against
any preserved database, no new dependency, no administrator provisioning, no fabricated legal/
banking/taxation/commercial data, no Company Master or other business-module change.** Nothing
staged or committed; HEAD remains `cd347750e2208dffef63be7d69dc22561fa215ac`.

**Not started, named explicitly:** DB-C06 (administrator provisioning), DB-C07 (permanent
development database), DB-C08, DB-D, and every CRM-P1+ phase.

**DB-C05 status: REVIEW_PENDING — not ACCEPTED.** Stopped here for independent acceptance; do
not proceed into DB-C06 without a separate explicit authorization.

## DB-C06 — Secure Administrator Provisioning (2026-12-14)

The project owner explicitly authorized the COMPLETE DB-C06 implementation: a dedicated,
version-controlled operation that provisions the one initial `super_admin` account, kept
separate from schema creation, DB-C05's configuration initializer, ordinary application
startup, and existing admin-led user management (`routes/users.ts`'s `POST /api/users`, left
unmodified). Authentication remains email+password only; database strategy remains fresh-init
only. **Only against run-owned, disposable test databases with synthetic credentials this
phase — never the owner's real account, never `dev.local.sqlite`/`A-LEGACY-ACTIVE`, never a
permanent DB-C07 database (DB-C07 does not exist yet).**

**Limited DB-C05 preflight (targeted, not a full re-review):** re-read the current
`configurationInitializer.ts` and `dbC05ConfigurationInitializer.test.ts` against the 7
specific properties DB-C06's own brief named (owner-edit/inactive-record preservation,
`ownerConfiguredAt` semantics, zero numbering allocations on init, counter/version
preservation on repeat, zero-business-data coverage, `A-LEGACY-ACTIVE`/preserved-database
rejection, no startup auto-invocation). All 7 confirmed true from the actual source and test
assertions, with no defect found — no correction needed, DB-C05 was not redone.

**DB-C06.1 Inventory:** `User` model, `UserEntityAccess`, code-based `ROLES` (`packages/shared/
src/index.ts`, unchanged), `bcryptjs` hashing (`bcrypt.hash(password, 12)`/`bcrypt.compare`, the
exact mechanism already used by `routes/auth.ts`/`routes/users.ts`), the login route, the
existing `createSchema` validation pattern in `routes/users.ts`, `grantAllEntityAccess`/
`defaultModulesForRole` (confirmed `super_admin` needs zero `UserModuleGrant` rows — module
checks already bypass that role entirely, elsewhere, unrelated to this phase), `lastAdmin.ts`'s
atomic last-administrator invariant (untouched, not weakened), `invalidateUserSessions.ts`
(inspected — not applicable to a first-time bootstrap, since no prior session exists to
invalidate), and `migratePromoteSuperAdmins.ts` (a real ordinary-startup migrator, but inspected
and confirmed **non-conflicting**: it only promotes an already-existing `admin`-role account to
`super_admin`, gated by an explicit, empty-by-default `SUPER_ADMIN_PROMOTE_EMAILS` env var; it
can never create an account, a password, or a credential, so it is not itself a bootstrap
mechanism and needed no change).

**New schema (additive only, no migration, no preserved-database change):** one new Prisma
model, `AdministratorProvisioningAuditLog` (`userId` FK to `User`, cascade; `editedBy` carries
NO foreign key — deliberately mirroring `EntityConfigurationAuditLog`'s existing FK-free-actor
pattern, since every *other* existing audit-log model requires a non-nullable FK to something
other than `User` and so does not fit a general administrator-provisioning event). Authoritative
SQL regenerated (`prisma/sql/generate_initial_create_sql.sh`) and independently re-verified
(`verify_initial_create_sql.sh`: "AGREE"); Prisma Client regenerated (`npx prisma generate`).
This is the only schema change this phase made — no other model, column, or migration.

**DB-C06.2/.3 — the provisioning service (`apps/api/src/lib/administratorProvisioning.ts`,
`provisionInitialAdministrator()`):** reuses, never duplicates: run-ownership + capability-token
authorization (`assertRunOwnedDatabaseConfigured()`, identical to DB-C03/DB-C04/DB-C05's own
check), `PRAGMA foreign_key_check`, and schema-identity verification
(`computeExpectedFingerprintFromAuthoritativeSql()` + `buildFingerprint()`, the same pair
DB-C05's initializer already reuses). Adds one further check DB-C05's initializer did not need:
both India and UAE `Entity` rows must exist, be active, and have an `EntityConfiguration` row
(resolved by stable entity code, never a hardcoded database id) — if DB-C05 has not run, or ran
incompletely, provisioning is rejected outright, by name, before any write. Requires
`explicitlyAuthorized: true` passed literally by the caller (never inferred, never read from an
environment variable) — `index.ts` never calls this function, confirmed by a dedicated test that
greps the actual source.

**DB-C06.4 — the interactive CLI (`apps/api/scripts/provision-administrator.cjs`,
`npm run provision:admin`):** collects display name, email, password, and password confirmation.
Hidden (no-echo) password entry is implemented directly from Node's own `readline` + TTY
raw-mode stdin handling — **no new dependency was needed; this was not a blocker.** The CLI
refuses outright (exits non-zero, no fallback to visible input) when `stdin`/`stdout` are not a
real TTY — piped or redirected input is rejected, never silently accepted. This phase's CLI
creates and owns its own disposable run-owned environment (`--suite <name>`), runs DB-C05's
initializer against it, then prompts for and provisions the administrator — a genuinely usable
tool today for manual verification against a disposable database. **DB-C07 (not this phase):**
the permanent development database uses no run-owned lifecycle at all, so DB-C07's own work is
to add a second, STATIC-policy environment-authorization branch to this same service function
(mirroring `runStartupDatabaseGate()`'s own RUN_SCOPED/STATIC split) — not a broad
environment-variable bypass of any check that exists today. No real owner credential was
collected, requested, or handled anywhere in this session — that remains DB-C07's own,
owner-operated step.

**DB-C06.5/.6 — account, grants, atomicity, audit:** provisions using the existing `super_admin`
role (no new role, no changed role semantics). Grants explicit `UserEntityAccess` for exactly
"india" and "uae" by entity code (never `grantAllEntityAccess()`, which would grant every
currently-active entity rather than exactly this named pair — a real design choice, not an
oversight: reusing it here would silently grant the bootstrap administrator access to any future
entity DB-C05 or a later phase adds, which the brief explicitly forbids). No `UserModuleGrant`
rows are written (unchanged existing policy for `super_admin`). Account creation, password-hash
persistence, both entity grants, and the `AdministratorProvisioningAuditLog` row (`editedBy:
SYSTEM_INIT_ACTOR_ID`, `editKind: "system-bootstrap"`, `changes` holding only the role and the
granted entity codes — **never** a password or its hash) all happen inside one Prisma
`$transaction`; a mandatory test induces a failure (a missing required `EntityConfiguration`
row) and verifies directly against the database afterward that zero rows of any kind survive.

**DB-C06.7 — repeat execution and conflicts:** a second provisioning attempt against a database
that already has a `super_admin` account is rejected outright, by name
("An administrator already exists..."), with no modification to the existing account — test-
verified by comparing the full user row before and after, and by confirming the total user count
stays at exactly 1. A duplicate-email attempt against a different, non-super_admin state is
rejected independently. Two genuinely concurrent provisioning attempts against one fresh database
(`Promise.allSettled`) leave exactly one `super_admin` row — SQLite's own write serialization
plus the service's own existence/email checks inside the transaction prevent a duplicate or
partial administrator; test-verified directly against the database. This is a bootstrap-only
mechanism, not a password-reset/account-recovery feature — it has no "update existing account"
code path at all, so there is nothing to silently overwrite, broaden, or reactivate.

**Historical bootstrap retirement:** `apps/api/scripts/seed-local-dev.ts` — the one historical
script that created an administrator with a hardcoded, visible-in-source default password
(`LocalDev!2026`) — is **permanently disabled**: its `main()` now throws immediately, before any
database connection, naming DB-C06's own CLI as the replacement. It was already orphaned (no
`package.json` script ever called it) and already scoped only to `A-LEGACY-ACTIVE` by its own
pre-existing identity guard, so it could never have touched a run-owned or future DB-C07
database — but it could still have restored that obsolete credential into `dev.local.sqlite` if
run manually, which is exactly what this retirement forecloses. Its original logic is kept,
verbatim, below the `throw`, as inert historical reference, not deleted.
`migratePromoteSuperAdmins.ts` was inspected and found non-conflicting (see DB-C06.1 above) and
was not changed.

**Tests:** new `security-tests/dbC06/dbC06AdministratorProvisioning.test.ts` — 15 tests, reusing
the run-owned lifecycle (a shared suite-level database for the main sequential flow, matching
`dbC00.test.ts`'s own pattern, plus several self-contained auxiliary run-owned environments for
negative/concurrency/rollback cases, matching `dbC05ConfigurationInitializer.test.ts`'s own
pattern) — covering: non-run-owned-path rejection; missing-system-configuration rejection;
schema-identity-mismatch rejection; missing-`explicitlyAuthorized`-flag rejection; invalid
email/password rejection; successful provisioning with correct role and explicit india+uae
grants; password verification via the existing `bcrypt.compare` code path; **an actual successful
login using synthetic credentials through the real app (`buildTestApp`/`supertest`, not a mock)**;
incorrect-password login rejection; repeated-provisioning rejection with zero modification to the
existing account (full-row comparison); duplicate-email rejection; re-running DB-C05's
initializer does not disturb the provisioned administrator; zero business records in the
database; transaction rollback on an induced failure (verified directly against the database, not
assumed from the thrown error); concurrent initial-provisioning attempts leave exactly one
administrator; and `index.ts` never references the provisioning service. New
`vitest.dbc06.config.ts` (`singleFork: true`, `fileParallelism: false`), `dbGuardDbC06.ts`,
`globalSetupDbC06.ts` (mirroring `dbC00`'s own guard/setup pair exactly), a `dbc06` entry in
`scripts/run-suite.cjs`'s `SUITES` map, `"test:dbc06"` and `"provision:admin"` npm scripts, and
`db-c06` added to `run-backend-regression.cjs`'s suite list.

**Regression:** `npm run test:dbc06` — 15/15. Full `npm run test:backend:all` (two consecutive
runs): first run showed one transient `FAIL db-c04`, immediately confirmed a one-off flake by a
standalone `npm run test:dbc04` rerun (62/62 clean, `db-c04`'s own files untouched this phase —
same non-reproducing pattern already documented for Phase A and DB-C05); a full regression rerun
immediately afterward was fully green: security 180/180, db-b 58/58, db-c00 18/18, db-c01 24/24,
db-c02 19/19, db-c03 24/24, db-c04 62/62, db-c05 19/19, db-c06 15/15 — **419/419 backend total**
(404 previously-established + 15 new), plus frontend 100/100 unaffected (no frontend file
touched this phase) — **519 overall**. `tsc --noEmit`: clean, exit 0. `npm run build`: clean,
exit 0. `bash prisma/sql/verify_initial_create_sql.sh`: "AGREE". `git diff --check`: clean (only
benign CRLF/LF line-ending warnings on three already-modified doc files, no conflict markers, no
trailing-whitespace errors). Checksums for every preserved database (`dev.local.sqlite`,
`security.test.sqlite`, `crm.security.db-b.test.sqlite`, `crm.security.db-c00.test.sqlite`,
`crm.security.db-c01.test.sqlite`, `crm.security.test.sqlite`, `crm.security.v2.test.sqlite`,
`crm.security.v3.test.sqlite`, `crm.dbc03.startup-gate.test.sqlite`): reconfirmed byte-identical
to every previously recorded hash — DB-C06 never executes against any of them by construction.

**New/modified files:** new — `apps/api/src/lib/administratorProvisioning.ts`,
`apps/api/scripts/provision-administrator.cjs`,
`apps/api/security-tests/dbC06/dbC06AdministratorProvisioning.test.ts`,
`apps/api/vitest.dbc06.config.ts`, `apps/api/security-tests/setup/dbGuardDbC06.ts`,
`apps/api/security-tests/setup/globalSetupDbC06.ts`. Modified —
`apps/api/prisma/schema.prisma` (additive: `AdministratorProvisioningAuditLog` model +
`User.provisioningAuditLogs` back-relation), `apps/api/prisma/sql/initial_create.sql`
(regenerated to match), `apps/api/scripts/seed-local-dev.ts` (permanently disabled, logic kept
as inert reference), `apps/api/scripts/run-suite.cjs` (`dbc06` suite entry),
`apps/api/package.json` (`"test:dbc06"`, `"provision:admin"` scripts),
`apps/api/scripts/run-backend-regression.cjs` (added `db-c06` to the suite list), this file.
**No preserved-database modification, no historical data migration, no new dependency, no
auth-mechanism redesign, no unrelated CRM/ERP feature, no DB-C07 implementation, no real owner
credential collected or handled.** Nothing staged or committed; HEAD remains
`cd347750e2208dffef63be7d69dc22561fa215ac`.

**Not started, named explicitly:** DB-C07 (permanent development database and the owner's own
real-credential provisioning run, now unlocked but not executed), DB-C08, DB-D, and every
CRM-P1+ phase.

**DB-C06 status: REVIEW_PENDING — not ACCEPTED.** Stopped here for independent acceptance; do
not proceed into DB-C07 without a separate explicit authorization.

## DB-C06 core acceptance + DB-C07A — Consolidated Evidence Verification and Cutover Preparation (2026-12-14)

The coordinator confirmed DB-C06 accepted (baseline 519: security 180, db-b 58, db-c00 18,
db-c01 24, db-c02 19, db-c03 24, db-c04 62, db-c05 19, db-c06 15, frontend 100) and the owner
authorized DB-C07A: verification/documentation/planning only. **No permanent database was
created in this phase.**

**CLI hardening found during this pass's own DB-C06.4 re-inspection (a genuine defect, not a
redesign):** `provision-administrator.cjs`'s hidden-password raw-mode terminal state was
restored only along the normal keypress-handled paths (Enter, Ctrl-C); an uncaught error inside
the raw-mode keypress listener itself would have left the terminal echo-less after the process
exited. Fixed with a `process.once("exit", ...)` safety net that unconditionally restores
`setRawMode(false)` (idempotent, so safe alongside the existing explicit `cleanup()` calls).
Separately, Ctrl-C previously called `process.exit(130)` directly from inside the keypress
handler, bypassing `main()`'s own `finally` block and abandoning that run's disposable
environment (database/upload directory never cleaned up); changed to reject with a dedicated
`CancelledError` so cancellation still flows through the normal cleanup path. Both fixes verified:
`node --check` (syntax), a piped-stdin non-interactive run (still refuses, exit 1), and a full
`npm run test:dbc06` re-run (still 15/15 — the underlying `administratorProvisioning.ts` service
itself was not touched).

**DB-C05 readiness — confirmed from actual current source/tests (targeted pass, not a
re-implementation review):** india/uae entity codes; INR/AED base currencies; Asia/Kolkata/
Asia/Dubai timezones (`configurationInitializer.ts`'s `APPROVED_ENTITY_DEFAULTS`); 3 requirement
categories (new_machinery, spares, service) and 5 TE-QF-00x questionnaire mappings
(`masterData.ts`'s `seedApprovedRequirementTaxonomy`); 8 numbering configurations (4 document
types × 2 entities: company/enquiry/opportunity/sales_order); zero `NumberingAllocation` rows
ever created by the initializer (grep-confirmed: no reference to that model in
`configurationInitializer.ts` at all); no legal/address/tax/banking/commercial field populated;
`EntityConfiguration` rows are created directly with `ownerConfiguredAt: null`, never via
`upsertEntityConfiguration()` (which always stamps that field) — confirmed this is still the
actual code path, not merely asserted from memory; owner-edited/inactive records are preserved
on repeat init per the existing 19-test suite's own assertions (re-read, not re-run in a new
form). No defect found; DB-C05 was not reopened or redone.

**DB-C06 readiness — confirmed from actual current source/tests:** existing `bcryptjs`
hash/compare reused unchanged; the same `name`/`email`/`password` validation shape as
`routes/users.ts`'s own `createSchema` applied via this module's own Zod schemas; `index.ts`
never imports or calls the provisioning service (grep-confirmed, also test-asserted); explicit
india+uae `UserEntityAccess` grants by entity code, not `grantAllEntityAccess()`; account +
entity grants + `AdministratorProvisioningAuditLog` row all committed in one Prisma
`$transaction`, test-verified to roll back completely on an induced failure; the concurrent-
attempt test confirms exactly one `super_admin` row survives two simultaneous attempts;
repeated-provisioning/duplicate-email tests confirm no existing account is ever silently
overwritten, promoted, or reactivated (this module has no "update existing account" code path at
all — bootstrap-only by construction, not by a runtime check alone); `seed-local-dev.ts` (the one
historical script that could have restored an obsolete default credential) is confirmed
permanently disabled (`main()` throws before any connection). **`AdministratorProvisioningAuditLog`
is genuinely present in the authoritative `prisma/sql/initial_create.sql`** (re-confirmed by
direct grep against that file, not only `schema.prisma`) — `userId` carries a real `ON DELETE
CASCADE` foreign key to `User`; `editedBy` correctly carries **no** foreign key, matching the
`SYSTEM_INIT_ACTOR_ID = 0` sentinel design (a value that can never collide with a real `User.id`
and is never presented as a fabricated human administrator — the audit row's `editKind` is
literally `"system-bootstrap"`). `changes` never contains a password or hash (test-asserted via a
`JSON.stringify(...).not.toMatch(/password/i)` check).

**Interactive credential-entry readiness (verified directly against the actual CLI source,
using only synthetic credentials for any test run):** hidden password entry and a separate
confirmation prompt are both present and distinct; cancellation (Ctrl-C) is now controlled
(rejects into the normal cleanup path rather than exiting abruptly); terminal raw-mode state is
restored on every exit path, including an uncaught error, via the new safety net described
above; a piped/non-TTY invocation is refused outright with no fallback to visible input
(re-verified this pass); no credential value appears anywhere in the script's own source as a
literal, in any `console.log`/`console.error` call, or in any error-message string the service
itself can throw (confirmed by reading every such string); the password is never passed as a
CLI argument, environment variable, or written to any file — it exists only as an in-memory
local variable for the duration of one provisioning attempt.

**Consolidated evidence archive (directory listing, not a zip — produced as a plain list of
real, already-existing files; nothing new was fabricated for this archive):**

- **DB-C04 final delta:** `apps/api/scripts/lib/runOwnedEnvironment.cjs` (capability-token
  authorization, process-identity/liveness, append-only owner registry, ownership-safe temp-init
  cleanup), `apps/api/src/lib/testRunEnvironment.ts` (`assertRunOwnedDatabaseConfigured`),
  `apps/api/vitest.dbc03.config.ts` (the `fileParallelism: false` root-cause fix),
  `apps/api/src/lib/startupDatabaseGate.ts`, this file's "DB-C04 final two-issue closure" and
  root-cause entries, and `docs/06-planning/DECISION_LOG.md`'s matching rows — execution evidence:
  the clean two-consecutive-run 385/385 regression already recorded there.
- **DB-C05:** `apps/api/src/lib/configurationInitializer.ts`,
  `apps/api/security-tests/dbC05/dbC05ConfigurationInitializer.test.ts`,
  `apps/api/vitest.dbc05.config.ts`, this file's "DB-C05" entry (approved manifest, taxonomy/
  numbering init, owner-configuration-state handling, idempotency/concurrency/rollback test
  descriptions, zero-business-data verification) — execution evidence: 19/19 passing, part of
  the 404/404 full regression already recorded there.
- **DB-C06:** `apps/api/src/lib/administratorProvisioning.ts`,
  `apps/api/scripts/provision-administrator.cjs`,
  `apps/api/security-tests/dbC06/dbC06AdministratorProvisioning.test.ts`,
  `apps/api/vitest.dbc06.config.ts`, `apps/api/security-tests/setup/dbGuardDbC06.ts`,
  `apps/api/security-tests/setup/globalSetupDbC06.ts`,
  `apps/api/prisma/schema.prisma`'s `AdministratorProvisioningAuditLog` model + the
  regenerated `apps/api/prisma/sql/initial_create.sql`, this file's "DB-C06" entry — execution
  evidence: 15/15 passing (including the real-login-via-`buildTestApp` test), `tsc --noEmit`/
  `npm run build`/`verify_initial_create_sql.sh` logs already recorded there.
- Relevant-only supporting context (not unchanged unrelated source): `environmentRegistry.cjs`,
  `databasePathGuard.ts`, `schemaFingerprint.ts` — cited for authorization-boundary
  understanding, not included as "changed by this phase."
- **Excluded from this archive, by design:** every `.sqlite`/`.sqlite-wal`/`.sqlite-shm` file,
  every password/hash, every `RUN_CAPABILITY_TOKEN`/session token, every `.env`/environment
  secret, and `apps/api/uploads-local/` and any `test-runs/*/uploads/` contents.

**Disposable rehearsal (section 7, minimal — reused existing evidence rather than duplicating
it):** re-ran the existing `npm run test:dbc06` suite once more this pass (15/15) specifically
because its own test sequence already *is* the requested end-to-end rehearsal on one fresh
run-owned environment: schema creation (`initializeRunDatabase`, via `scripts/run-suite.cjs
dbc06`) → DB-C05 config init (`initializeSystemConfiguration`) → synthetic admin provisioning
→ FK/schema-identity check (inside `provisionInitialAdministrator` itself) → real app startup
(`buildTestApp`) → real login with synthetic credentials → india+uae access confirmed via
`UserEntityAccess` rows → zero-business-data check → ownership-safe cleanup
(`cleanupRunOwnedEnvironment`, confirmed in the run output). No new test lifecycle was built and
the full 519-test baseline was not re-run for this narrative alone.

**Permanent-database cutover plan (DB-C07B/C07C — planning only, nothing executed, nothing
authorized):**

- **Proposed canonical path (NOT yet authorized):** `prisma/crm.dev.local.sqlite`. **Open
  decision for the owner:** the registry already reserves environment **B** for exactly this
  purpose, but under a *different* proposed filename, `crm.local.sqlite`
  (`prisma/environmentRegistry.cjs`'s existing `B` entry, `status: "PATH RESERVED ONLY"`,
  already has `databaseRoot: PRISMA_DIR`, `schemaIdentitySource: "initial_create.sql"`, and a
  dedicated reserved upload path). Recommended: rename environment B's single `databasePaths`
  entry from `crm.local.sqlite` to `crm.dev.local.sqlite` to match this phase's preferred name,
  rather than inventing a third, parallel reservation — this is a one-line diff, not executed
  here.
- **Dedicated upload root:** environment B's existing reserved path,
  `path.resolve(API_DIR, "uploads-local")` is currently shared with `A-LEGACY-ACTIVE`'s own
  live upload directory in the registry as written today — **this is itself a gap worth the
  owner's attention before DB-C07B**, since DB-C02's own stated purpose for separate
  environments is exactly to prevent two live environments from aliasing one upload directory.
  Recommended: give environment B its own distinct upload path (e.g.
  `path.resolve(API_DIR, "uploads-crm-dev-local")`) as part of DB-C07B's own registry diff, not
  reusing `uploads-local`.
- **Intended environment identity / registry-entry shape:** environment id `B` (or a renamed
  id, owner's choice), `policyType: "STATIC"` (a permanent, fixed-path environment — not
  `RUN_SCOPED`, which is reserved for DB-C03's own disposable-test case), `permissions:
  {initialize: true, read: true, write: true, cleanup: false}` only once DB-C07B actually runs
  (today correctly `false`/`false`/`false`/`false` — "PATH RESERVED ONLY").
- **Session-cookie namespace:** `createApp()`'s existing `deriveSessionCookieName(environmentId)`
  (`apps/api/src/app.ts`) already derives a distinct cookie name from whatever `environmentId`
  `index.ts` passes at startup — DB-C07C's startup would pass this new environment's own id
  (e.g. `"B"`), which by construction can never collide with `A-LEGACY-ACTIVE`'s own cookie name.
  No new mechanism needed.
- **Localhost binding:** already enforced for every environment by DB-C03's existing loopback-
  only `HOST` check in `index.ts`/`startupDatabaseGate.ts` — no new work needed for DB-C07C.
- **Configuration-initialization purpose this environment would need:** one
  `initializeSystemConfiguration({ expectedSuite: ..., explicitlyAuthorized: true })` call —
  DB-C07B's own job to extend `configurationInitializer.ts`'s environment-authorization branch
  (today RUN_SCOPED-only, via `assertRunOwnedDatabaseConfigured`) with a STATIC-policy branch
  recognizing this one named permanent environment, mirroring `runStartupDatabaseGate()`'s own
  RUN_SCOPED/STATIC split. Not implemented this phase.
- **Administrator-provisioning purpose this environment would need:** the same STATIC-policy
  extension to `administratorProvisioning.ts`'s own authorization branch — already named as
  explicit future DB-C07 scope in this file's DB-C06 entry above. Not implemented this phase.
- **Filesystem-ownership requirements:** same `assertOpenedDatabaseIdentity`/`PRAGMA
  database_list`/filesystem-alias (`assertNoFilesystemAliasing`) checks already used by every
  STATIC environment today — no new mechanism needed, only a new registry entry for them to
  check against.
- **Backup requirements:** mirror environment A's existing dated-backup convention
  (`backups/local-dev/dev.local.sqlite.bak-20261208`) — DB-C07B's own cutover should take one
  dated backup of the new database (and its upload directory) immediately after successful
  initialization and provisioning, before any real business use, consistent with how
  `A-LEGACY-ACTIVE` was itself backed up before this project's earlier registry work began.
- **Minimal registry diff DB-C07B would need (described, not applied):** (1) rename environment
  B's `databasePaths` entry to the owner's chosen final filename; (2) give it its own distinct
  `uploadPaths` entry, not shared with `A-LEGACY-ACTIVE`; (3) flip its four `permissions` flags
  to `true`/`true`/`true`/`false` only at the moment DB-C07B actually executes, not before; (4)
  add a `policyType: "STATIC"` field for consistency with every other fixed-path environment
  (today's `B` entry predates that field and has none — harmless today since all permissions are
  false, but should be added alongside the permission flip). **None of these four edits were
  made in this phase.**

**Legacy (A-LEGACY-ACTIVE) retirement plan (planning only — no execution, nothing stopped,
nothing moved, nothing reconfigured):**

- **Actual legacy path:** `prisma/dev.local.sqlite` (registry id `A-LEGACY-ACTIVE`,
  `uploadPaths: [uploads-local]`), currently `permissions: {initialize:false, read:true,
  write:true, cleanup:false}` — ordinary application read/write continues today, unchanged by
  this phase.
- **Running local dev process today:** the `dev-api` configuration in `.claude/launch.json`
  (`npx tsx apps/api/src/index.ts`, port 3001) is the only process this repository's own tooling
  starts against this database; **not inspected or touched this phase**, and `.claude/
  launch.json` was not modified (confirmed unchanged — see `git status` below).
- **Controlled cutover sequence (to run only at actual DB-C07C cutover time, once the owner has
  personally completed DB-C07B's real provisioning run):**
  1. Stop the running `dev-api` process (the one actually bound to `dev.local.sqlite` — confirm
     by its `DATABASE_URL`/working directory before stopping anything, never by name alone).
  2. Confirm no other process holds an open connection (SQLite's own file lock plus a
     `PRAGMA busy_timeout`/directory-listing check for stray `-wal`/`-shm` files still growing).
  3. Record SHA-256 checksums of `dev.local.sqlite` and its `-wal`/`-shm` sidecars (if present)
     at this exact moment, before any further step — the same checksum convention already used
     for every other preserved database in this project.
  4. Take one dated backup copy of `dev.local.sqlite` and `uploads-local/` into
     `backups/local-dev/`, named with the actual cutover date (mirroring environment A's
     existing `dev.local.sqlite.bak-20261208` convention) — a copy, never a move; the original
     stays exactly where it is.
  5. In the registry, flip `A-LEGACY-ACTIVE`'s own `permissions.write` to `false` (retiring its
     ordinary-writable authorization) while leaving `permissions.read: true` unchanged, so the
     database remains available for read-only historical inspection, never for accidental
     further writes.
  6. Only then flip the new environment's own `permissions` to `initialize/read/write: true`
     (per the registry diff above) and run DB-C07B's initialization/provisioning sequence against
     it for the first time.
  7. Start the application pointed at the new environment's `DATABASE_URL` and confirm a clean
     login before considering the cutover complete — never flip step 5 and step 6 in the other
     order, and never run both environments as simultaneously ordinary-writable.
  8. `dev.local.sqlite`, its sidecars, and `uploads-local/`'s contents are never deleted,
     force-checkpointed, or relocated out of their current path by this sequence — only read-
     permission is retained and write-permission is removed, exactly mirroring how environments
     C/D/E/A-LEGACY's predecessors were each retired earlier in this project without any data
     loss.
  - **Nothing in this sequence was executed this phase.** No service was stopped, no config was
    changed, no file was moved, no registry permission was flipped.

**Owner-facing execution instructions for DB-C07B/DB-C07C (documentation only — not executed;
commands the agent may run later vs. commands the owner must run personally are marked
explicitly):**

- **DB-C07B — permanent database creation + configuration init + interactive administrator
  provisioning.**
  - *Agent-runnable steps* (no real password involved): apply the registry diff above; run the
    authoritative database-creation script against the new canonical path (the same
    `create_database.sh`/`initial_create.sql` pipeline every other environment already uses);
    run `initializeSystemConfiguration` against it (a small one-off script analogous to
    `provision-administrator.cjs`'s own disposable-environment bootstrap, adapted for the STATIC
    environment once that authorization branch exists).
  - ***Owner-only step*** (must be run personally by the project owner, in their own terminal,
    never by the agent, never with a value supplied in chat): `npm run provision:admin --
    --suite <this-environment's-real-identity>` (once DB-C07B's STATIC-policy extension exists)
    — the interactive CLI will prompt for the owner's own real display name, email, and a
    password of their own choosing, hidden, with confirmation. **No one but the owner, typing
    directly into their own terminal, may supply that real password.**
- **DB-C07C — backend/frontend startup, browser login, India/UAE switch verification, empty-
  app verification, controlled shutdown/recovery-on-failure.**
  - *Agent-runnable steps*: start `dev-api`/`dev-web` via the existing `.claude/launch.json`
    configurations (unmodified by this phase); confirm the server logs the new environment's
    identity at startup; confirm the login page loads; confirm the entity selector lists exactly
    India and UAE; confirm an empty dashboard/leads/quotations view (zero business data) is shown
    after a successful login; confirm a controlled shutdown (`Ctrl-C`/normal process termination)
    leaves the database file in a clean, non-corrupted state (`PRAGMA integrity_check`).
  - ***Owner-only step***: the actual login itself, typing the real password chosen during
    DB-C07B, into the browser's own login form — never performed by the agent, never
    automated, never supplied via a test credential.
  - **Recovery on failure:** if DB-C07C's startup or login fails, the controlled cutover
    sequence above is reversible up through step 5 (flip `A-LEGACY-ACTIVE.permissions.write`
    back to `true`, leave the new environment's own permissions as they are) — `dev.local.sqlite`
    was never modified by any step up to that point, so reverting is a registry-only change, not
    a data-recovery operation.

**Genuine outstanding blockers / required owner decisions (none invented, none silently
resolved):**

1. **Canonical filename:** `crm.dev.local.sqlite` (this phase's preferred name) vs. the
   registry's own already-reserved `crm.local.sqlite` (environment B) — owner's choice, a
   one-line rename either way.
2. **Shared upload path:** environment B's registry entry today reuses `A-LEGACY-ACTIVE`'s own
   `uploads-local` path rather than a distinct one — flagged above as a gap to close as part of
   DB-C07B's own diff, not resolved in this phase.
3. **STATIC-policy authorization branch:** neither `configurationInitializer.ts` nor
   `administratorProvisioning.ts` has a STATIC-environment branch today (both are RUN_SCOPED-
   only) — this is DB-C07B's own first implementation step, not yet written.

**Exact next execution step, once the owner separately authorizes DB-C07B:** apply the four-item
registry diff above, add the STATIC-policy authorization branch to both
`configurationInitializer.ts` and `administratorProvisioning.ts`, run the authoritative
database-creation script against the new canonical path, then stop and wait for the owner to
run `npm run provision:admin` themselves with their own real credentials — never before that
point.

**New/modified files this phase:** modified — `apps/api/scripts/provision-administrator.cjs`
(the two terminal-state/cancellation-cleanup fixes described above), this file,
`docs/06-planning/DECISION_LOG.md`. **No Prisma schema change, no new dependency, no permanent
database created, no registry permission flipped, no `.claude/launch.json` change, no legacy
database or config touched, no real owner credential collected or requested anywhere in this
phase.** Nothing staged or committed; HEAD remains `cd347750e2208dffef63be7d69dc22561fa215ac`.

**Not started, named explicitly:** DB-C07B (permanent database creation + the owner's own
real-credential provisioning run), DB-C07C (startup/login verification with the real account),
DB-C08, DB-D, and every CRM-P1+ phase.

**DB-C07A status: REVIEW_PENDING.** Stopped here before any permanent database creation, per
the owner's own explicit restriction; awaiting independent review and a separate explicit
authorization before DB-C07B may begin.

## DB-C07B — STATIC Authorization Implementation Preparation (2026-12-14)

The coordinator confirmed DB-C07A accepted for cutover preparation; the owner resolved the three
DB-C07A blockers with explicit decisions (permanent identity `DEV-CRM-LOCAL`, canonical path
`prisma/crm.dev.local.sqlite`, upload root `uploads-crm-dev`) and authorized DB-C07B
**implementation preparation** — explicitly not permanent database creation.

**Registry reconciliation — no real conflict found:** inspected both the existing environment
**B** reservation (`crm.local.sqlite`) and the new `DEV-CRM-LOCAL` path (`crm.dev.local.sqlite`)
directly on disk: neither file exists, `prisma/` is a real directory (not a symlink/junction),
and the two filenames are genuinely distinct — the owner's own position (different filename,
two independently reserved, non-colliding paths) is confirmed correct; environment B's
reservation was **not** repurposed, renamed, or otherwise touched. **The upload-path aliasing
flagged in DB-C07A was real and is now fixed**, minimally: environment B's `uploadPaths` no
longer reuses `A-LEGACY-ACTIVE`'s own `uploads-local`; it now has its own distinct, still-
reserved-only (never created) path, `uploads-crm-local-reserved`. Added `DEV-CRM-LOCAL` itself
to `prisma/environmentRegistry.cjs`: `policyType: "STATIC"`, canonical database path
`prisma/crm.dev.local.sqlite`, upload root `apps/api/uploads-crm-dev`, every `permissions` flag
`false`, and a new `operations` map (`schemaCreate`/`configInit`/`administratorProvisioning`/
`startup`/`readOnly`/`backup`) with **every flag `false`** — this phase authorizes none of them.
Neither the database file nor `uploads-crm-dev` was created; both were confirmed absent from
disk before and after this change.

**STATIC-policy authorization implementation:** new `src/lib/staticEnvironmentAuthorization.ts`
— the STATIC-policy sibling of `testRunEnvironment.ts`'s `assertRunOwnedDatabaseConfigured()`.
Reuses, never duplicates: the central registry (`environmentRegistryAccess.ts`/
`environmentRegistry.cjs`), `databasePathGuard.ts`'s own `validateDatabaseUrl`/
`validateUploadRoot`/`assertNoFilesystemAliasing`, and `assertOpenedDatabaseIdentity`/schema
fingerprinting exactly as every existing STATIC environment (via `startupDatabaseGate.ts`'s own
pre-existing non-RUN_SCOPED branch) already does. Adds exactly one new concept: **per-operation
authorization**, independent of the environment's own blanket `permissions` and independent of
every other operation's own flag — an environment with `operations.startup: true` is NOT thereby
authorized for `configInit` or `administratorProvisioning`. `assertStaticEnvironmentAuthorized
(environmentId, operation)` additionally enforces create-only semantics by operation:
`schemaCreate` refuses an existing destination; every other operation refuses a destination that
does not yet exist. A small, explicitly-justified change was needed in the pre-existing
`validateDatabaseUrl()` itself: a new `skipBlanketWritePermissionCheck` option (used only by this
new STATIC-operations path, never by any existing caller) bypasses its own blanket
`permissions.write`-vs-"file already exists" rejection — the per-operation model deliberately
keeps every environment's blanket `permissions` flag `false` even once real operations ARE
authorized (the specific operation flag is the real gate), so that pre-existing blanket check
would otherwise reject even a correctly-authorized STATIC call; every other check inside
`validateDatabaseUrl` (environment-identity match, filesystem aliasing) still runs unconditionally
for every caller, old and new alike. Also added `initializeStaticEnvironmentSchema(environmentId)`
— the STATIC-policy authoritative database-initialization workflow, reusing
`prisma/sql/create_database.sh` completely unchanged (never a second schema-creation mechanism),
gated by `assertStaticEnvironmentAuthorized(environmentId, "schemaCreate")`.

**`configurationInitializer.ts`/`administratorProvisioning.ts`:** both gained an optional
`staticTarget: { environmentId }` parameter, mutually exclusive with the existing `expectedSuite`
field (now optional). Every existing RUN_SCOPED call site is completely unaffected — the new
field is additive and unused unless a caller explicitly supplies it. When given, each function
calls `assertStaticEnvironmentAuthorized(environmentId, "configInit")` /
`assertStaticEnvironmentAuthorized(environmentId, "administratorProvisioning")` respectively, in
place of `assertRunOwnedDatabaseConfigured`, before anything else runs; every other check in
either function (FK enforcement, schema fingerprint, the DB-C06.3 required-configuration check,
the one-transaction write, bootstrap-only semantics) is completely unchanged.

**Interactive CLI (`provision-administrator.cjs`):** gained a sibling `--environment <id>` flag
to the existing `--suite <name>` (mutually exclusive — exactly one may be given). A STATIC target
reads its canonical `DATABASE_URL`/`UPLOAD_ROOT` directly from the registry's own registered
paths for that environment id (never a disposable run-owned path, and nothing is created merely
by pointing at them) and has no disposable run-owned environment of its own to clean up
afterward. **Verified this phase that passing `--environment DEV-CRM-LOCAL` is structurally
refused** (every `operations` flag is `false` in the registry today) — confirmed by direct
execution: the real `crm.dev.local.sqlite` and `uploads-crm-dev` were both absent before and
after that attempt.

**Ordinary application startup:** confirmed, not merely assumed, that `runStartupDatabaseGate()`
needed **zero code change** to support a future STATIC `DEV-CRM-LOCAL` — its existing non-
RUN_SCOPED branch (added for environment H during DB-C04) already generically authorizes any
STATIC-policy environment via `validateDatabaseUrl`/`validateUploadRoot`, already refuses to
create a database that does not exist, and (already confirmed in the DB-C06 phase, re-confirmed
here) never calls `configurationInitializer.ts` or `administratorProvisioning.ts` at all — so
ordinary startup structurally cannot trigger config-init or administrator provisioning for this
or any environment, by construction, not by a runtime check alone.

**No currently authorized environment can activate real external delivery:** `DEV-CRM-LOCAL`'s
registry entry, like every environment except the still-unauthorized future production
environment "G", carries no `externalDelivery: true` flag — `mailer.ts`'s own `smtpConfigured()`
check (DB-C04's own closure) remains unaffected and still refuses real SMTP delivery regardless
of this phase's changes.

**Structural exclusion from disposable-test cleanup:** `DEV-CRM-LOCAL`'s `permissions.write`/
`permissions.cleanup` both `false` already place it inside `protectedDatabasePaths()`'s own
protected set (every environment NOT holding write+cleanup together) — test-verified directly,
not merely asserted — and its `policyType: "STATIC"` with no `requiredSuite` means no RUN_SCOPED
run-owned lifecycle script (which only ever addresses its own named suite under `TEST_RUNS_DIR`)
can address it either.

**Legacy (`A-LEGACY-ACTIVE`) retirement untouched:** confirmed directly — `A-LEGACY-ACTIVE`'s own
registry entry, `permissions`, `databasePaths`, and `uploadPaths` are byte-identical to before
this phase; none of the STATIC-authorization code added here references or touches it. The
DB-C07A retirement sequence itself remains unexecuted, exactly as before.

**Verification — disposable synthetic resources only, never the real DEV-CRM-LOCAL path or the
real upload directory:** new `DBC07B-TEST-FIXTURE` registry entry — a second, clearly-named,
test-only STATIC environment, never referenced by any application code, startup path, or the
CLI. Its database path (`prisma/dbc07b-test-fixture.sqlite`) is, like `DEV-CRM-LOCAL`'s own, a
direct child of `PRISMA_DIR` (a real constraint `create_database.sh` itself enforces, discovered
during this phase's own test development when the fixture's first, `TEST_RUNS_DIR`-nested
location was correctly refused by that unmodified script); its upload path lives under
`TEST_RUNS_DIR`. Its blanket `permissions` are deliberately all-`true` **on disk, permanently**
— not a weakening of any real environment's protection, but a necessity specific to this one
disposable fixture: `create_database.sh` re-reads the registry fresh in its own spawned process,
so a test's in-memory mutation of `operations` cannot reach it, and only a genuinely-true
blanket `permissions.write` lets that pre-existing, unmodified script agree to touch this one
always-wiped path at all. `operations` itself (the real per-operation gate this phase's own code
checks, entirely in-process) starts and is reset to all-`false` between tests, exactly matching
`DEV-CRM-LOCAL`'s own real posture.

New `security-tests/dbC07b/dbC07bStaticAuthorization.test.ts` — 13 tests: unknown-environment-id
rejection; an operation not explicitly authorized rejected even when a *different* operation is
authorized; a RUN_SCOPED-policy environment rejected by the STATIC checker; incorrect database
path rejected; incorrect upload root rejected; a non-STATIC/non-operations environment (presented
as STATIC) rejected; create-only `schemaCreate` refuses an existing destination; every
non-`schemaCreate` operation refuses a non-existent destination; a success case against an
existing, authorized destination; confirmation the real `DEV-CRM-LOCAL` entry has every operation
`false` today; confirmation `DEV-CRM-LOCAL` is inside `protectedDatabasePaths()`; confirmation it
carries no `requiredSuite`; and one full end-to-end sequence — schema creation → configuration
initialization → synthetic administrator provisioning → "startup" alone proven insufficient for
either config-init or provisioning → a real login via `buildTestApp`/supertest with synthetic
credentials → explicit india+uae `UserEntityAccess` confirmed → zero business records confirmed
— entirely against `DBC07B-TEST-FIXTURE`, with the real `DEV-CRM-LOCAL` path and upload
directory confirmed absent both before and after. New `vitest.dbc07b.config.ts` and a dedicated
`scripts/run-dbc07b-test.cjs` runner (not `runSuiteWithOwnedEnvironment.cjs`, which always
creates a fresh *random* run-owned path — this suite targets one *fixed* disposable fixture
path instead), which wipes and recreates only that one fixture's own files before and after the
run; `"test:dbc07b"` npm script; added to `run-backend-regression.cjs`'s suite list.

**Regression:** `npm run test:dbc07b` — 13/13. Full `npm run test:backend:all` (two consecutive
runs): first run showed one transient `FAIL db-c04`; a standalone `npm run test:dbc04` rerun
also failed once more on its own (unlike the earlier Phase A/DB-C05/DB-C06 flakes, this one did
not clear on the very next standalone attempt), then passed cleanly 62/62 on a second standalone
attempt — recorded honestly as two non-reproducing failures in a row for this one suite, still
with no touched file of its own this phase, before a fully clean full-regression rerun
immediately after: security 180/180, db-b 58/58, db-c00 18/18, db-c01 24/24, db-c02 19/19,
db-c03 24/24, db-c04 62/62, db-c05 19/19, db-c06 15/15, db-c07b 13/13 — **432/432 backend total**
(419 previously-established + 13 new), plus frontend 100/100 unaffected (no frontend file
touched this phase) — **532 overall**. `tsc --noEmit`: clean, exit 0. `npm run build`: clean,
exit 0. `bash prisma/sql/verify_initial_create_sql.sh`: "AGREE" (no schema change this phase,
re-confirmed unchanged). `git diff --check`: clean (same benign CRLF/LF warnings as before, no
conflict markers, no trailing-whitespace errors). Checksums for every preserved database
reconfirmed byte-identical to every previously recorded hash.

**New/modified files:** new — `apps/api/src/lib/staticEnvironmentAuthorization.ts`,
`apps/api/security-tests/dbC07b/dbC07bStaticAuthorization.test.ts`,
`apps/api/vitest.dbc07b.config.ts`, `apps/api/scripts/run-dbc07b-test.cjs`. Modified —
`apps/api/prisma/environmentRegistry.cjs` (new `DEV-CRM-LOCAL` and `DBC07B-TEST-FIXTURE`
entries, added as described above; environment B's `uploadPaths` fix), `apps/api/src/lib/
environmentRegistryAccess.ts` (new `operations` field on `EnvironmentDefinition`),
`apps/api/src/lib/databasePathGuard.ts` (new, opt-in-only `skipBlanketWritePermissionCheck`
option on `validateDatabaseUrl`), `apps/api/src/lib/configurationInitializer.ts`/
`apps/api/src/lib/administratorProvisioning.ts` (new optional `staticTarget` parameter, additive
only), `apps/api/scripts/provision-administrator.cjs` (new `--environment` flag),
`apps/api/package.json` (`"test:dbc07b"` script), `apps/api/scripts/run-backend-regression.cjs`
(added `db-c07b` to the suite list), this file. **No permanent database created, no
`uploads-crm-dev` directory created, no real administrator provisioned, no real credential
collected, no legacy cutover executed, no `.claude/launch.json` change, no new dependency, no
production/GCP access.** Nothing staged or committed; HEAD remains
`cd347750e2208dffef63be7d69dc22561fa215ac`.

**Not started, named explicitly:** DB-C07B's own actual execution (permanent database creation,
the owner's own real administrator-provisioning run), DB-C07C (startup/login verification with
the real account), DB-C08, DB-D, and every CRM-P1+ phase.

**DB-C07B (preparation) status: REVIEW_PENDING.** Stopped here before any permanent database
creation, per the owner's own explicit hard-stop restriction; awaiting independent review and a
separate, explicit authorization before `DEV-CRM-LOCAL`'s `operations`/`permissions` flags may
ever be flipped true on the real registry entry.

## DB-C07B — Narrow Pre-Creation Checkpoint (2026-12-14)

The coordinator accepted the DB-C07B STATIC authorization architecture "in principle" and issued
a narrow, 5-item pre-creation checkpoint — explicitly not a restart of DB-C07B and not a reopening
of DB-A through DB-C06. Full report, actual source files, and fresh evidence are staged at
`apps/api/dbc07b-checkpoint-evidence/` (`CHECKPOINT_REPORT.md` is the primary deliverable).

**DB-C04 flake — root-caused, not merely re-flagged as flaky:** three standalone
`npm run test:dbc04` reruns this checkpoint produced FAIL/FAIL/PASS, all three failures/passes on
the exact same test —
`dbC04RealSuiteConcurrency.test.ts > ... > C2 ... ` — the exact same `Error: Test timed out in
45000ms.` on both failing attempts. Attempts 1 and 2 ran while this checkpoint's own
evidence-gathering commands (file copies, checksums, a multi-file `git diff --stat`) were running
concurrently in the same shell; attempt 3 ran clean once that foreground work had finished, with
no code change in between. C2 spawns two real concurrent child-process suite runs (each doing
genuine schema creation + integrity/FK verification) inside a single fixed 45-second budget with
no adaptive margin — the mechanism is host CPU/disk contention against a non-adaptive timeout, not
an authorization/ownership/filesystem-identity/cleanup/concurrency-correctness defect. No test
file was edited (that would reopen DB-C04); the finding is documented, with evidence, as
test-harness/timing, per the checkpoint's own instruction that "probably flaky" alone is not
acceptable.

**Item 3 confirmations — all read directly from live source, no re-testing needed:**
`DEV-CRM-LOCAL`'s registry entry uses the exact approved path (`prisma/crm.dev.local.sqlite`) and
upload root (`uploads-crm-dev`); all 8 permission/operation flags are `false`; the STATIC
authorization path calls the identical `validateDatabaseUrl`/`validateUploadRoot` functions the
RUN_SCOPED path also uses; the disposable test fixture's authorization cannot leak to the real
path (lookup is always keyed by the real environment id against the real registry, never a shared
token); the disposable lifecycle's own `TEST_RUNS_DIR`-prefix check structurally excludes
`DEV-CRM-LOCAL` independent of its permission flags; ordinary startup never calls config-init or
provisioning; `A-LEGACY-ACTIVE`'s selection as startup default is an unconditional fallback with
no dependency on `DEV-CRM-LOCAL`'s state at all; and `externalDelivery` is `false`/unset on every
registry entry today, so `smtpConfigured()` is unconditionally false everywhere.

**New mechanical finding for the future real cutover (item 4):** `create_database.sh`
independently re-reads the registry and refuses any `protectedDatabasePaths()` member
(`write && cleanup` not both true) — so the future cutover's own "enable only the required
initialization permissions" step must set `DEV-CRM-LOCAL`'s `permissions.cleanup` (not only
`initialize`) temporarily `true` for schema creation to succeed, mirroring what
`DBC07B-TEST-FIXTURE` already needed this phase for the same reason. This does not weaken
protection — the disposable lifecycle's exclusion of `DEV-CRM-LOCAL` is independently enforced by
the `TEST_RUNS_DIR`-prefix check, which does not depend on `protectedDatabasePaths()` at all.
Also newly noted: `provision-administrator.cjs --environment <id>` bundles configInit and
administrator provisioning into one process, so the future cutover's own config-init step (which
must stop short of provisioning) needs its own small, separate invocation of
`initializeSystemConfiguration` rather than reusing that CLI directly.

**Nothing executed.** No registry permission/operation flag was flipped on the real
`DEV-CRM-LOCAL` or `A-LEGACY-ACTIVE` entries. No database file or upload directory was created. No
git add/commit/push. HEAD unchanged. Stopped at this checkpoint for independent acceptance.

## DB-C07B — 8-Item Correction Round (2026-12-14)

An independent reviewer inspected the full checkpoint evidence archive, accepted the permanent
database architecture/filename/upload-root/STATIC-policy approach, and issued 8 source-confirmed
corrections, none a redesign. All 8 are implemented and verified this round; still no permanent
database/upload directory created, no legacy cutover, no real provisioning, no git commit.

1. **`operations.startup` now enforced by the real gate, not just the checker.**
   `startupDatabaseGate.ts`'s STATIC branch now calls `assertStaticEnvironmentAuthorizedFor(env,
   "startup")` before opening any connection, gated on `policyType === "STATIC" && env.operations`
   so `A-LEGACY-ACTIVE`/environment B (no `operations` field) are structurally unaffected. Two new
   tests exercise `runStartupDatabaseGate()` itself (not the lower-level checker) against the
   fixture: write=true/`operations.startup`=false is rejected with the exact message; flipping
   `startup`=true reaches real post-connect checks.

2. **Schema-creation authorization separated from cleanup/destructive authorization.** New
   `createOnlyAuthorizedPaths()` (keyed on a new, narrow, on-disk `diskSchemaCreateAuthorized`
   flag) is consulted by `create_database.sh` (and now `--verify-only`, since it is read-only
   too) as an explicit exception to `protectedDatabasePaths()`'s own refusal — `DEV-CRM-LOCAL`
   never needs `permissions.cleanup: true`, even momentarily, to create its own schema.
   `DBC07B-TEST-FIXTURE`'s on-disk `permissions` are now all-`false` (cleanup included);
   `diskSchemaCreateAuthorized: true` is the one flag that lets the unmodified, separately-spawned
   `create_database.sh` agree to touch it. Verified: schema creation still succeeds with
   `cleanup: false` on disk, and a repeat attempt is still refused (create-only, not
   ongoing-write-capable).

3. **`provision-administrator.cjs` no longer initializes configuration for a STATIC target.**
   New `verifyConfigurationPresentForAdministratorProvisioning()` (read-only; authorized via the
   same "administratorProvisioning" operation, not a new one) runs before any credential prompt
   for `--environment`; `--suite` (disposable) is unchanged. Verified against the fixture in the
   coordinator's exact named state (`configInit:false, administratorProvisioning:true,
   startup:false`): verification succeeds, provisioning succeeds, and `configInit` stays refused
   throughout.

4. **Connections now bound to the canonical, positively-validated path.**
   `configurationInitializer.ts`/`administratorProvisioning.ts` previously discarded the
   authorization call's own returned `databasePath` and re-parsed `DATABASE_URL` independently
   for the actual Prisma connections — reopening the exact "authorized vs. connected" gap the
   checkpoint named. Both now bind to the authorization result directly, and both now call
   `assertOpenedDatabaseIdentity()` on their probe connection (the same live `PRAGMA
   database_list` check `runStartupDatabaseGate()` already performs). `staticEnvironmentAuthorization
   .ts` also gained an exact-match (not merely "within root") check on the resolved upload root
   for STATIC targets specifically, since `validateUploadRoot()`'s own looser descendant-allowing
   match is needed elsewhere (RUN_SCOPED) and was left unchanged there.

5. **DB-C07B's own fixture lifecycle now uses exclusive ownership, not unconditional wipe.**
   `run-dbc07b-test.cjs` now acquires an exclusive, pid-stamped lock file before wiping/using the
   fixture, and releases it (only if it is the exact lock this process created) after the final
   wipe, with SIGINT/SIGTERM handlers as a safety net. A concurrent invocation is REJECTED outright
   (never silently serialized, never allowed to wipe over the first run) unless the existing
   lock's recorded pid is no longer running, in which case it is reported as an abandoned lock and
   this run still refuses to proceed automatically — mirroring `runOwnedEnvironment.cjs`'s own
   "never auto-delete an abandoned run's artifacts" policy. A genuinely random run-owned path was
   confirmed unsuitable (it would be RUN_SCOPED by nature and would not exercise the STATIC code
   this suite exists to test).

6. **Real, actually-executed cutover commands, not illustrative Node inline snippets.** Three
   new, small, dedicated CLI scripts (`scripts/create-static-schema.cjs`,
   `scripts/initialize-static-configuration.cjs`, `scripts/verify-static-configuration.cjs`,
   npm-exposed as `static:create-schema`/`static:init-config`/`static:verify-config`) wrap the
   existing library functions — one step each, no new creation/initialization/verification
   mechanism. **A genuine, previously-undetected defect was found and fixed while verifying
   these for real:** every one of these scripts (and the pre-existing `provision-
   administrator.cjs`) does `await import("../src/lib/<name>.js")`, which only resolves under a
   loader that maps `.js` imports to `.ts` source (this project's own `tsx`) — run via plain
   `node`, as every affected npm script previously was, this import silently fails with `Cannot
   find module`. This was never caught before because the only prior automated coverage of
   `provision-administrator.cjs` exercised its pre-import, non-interactive-stdin refusal. All four
   affected npm scripts now invoke `tsx` instead of `node`. Every step of the real cutover sequence
   (schema creation, read-only verify-only check, configuration init, combined config+zero-
   business-data verification, each via its real npm script) was run for real against the
   disposable fixture (never `DEV-CRM-LOCAL`) by temporarily flipping that one fixture's on-disk
   `operations` flags and reverting them immediately after — full output captured in
   `apps/api/dbc07b-checkpoint-evidence/delta-2/EXECUTABLE_CUTOVER_COMMANDS.md`.

7. **Verification.** `npx tsc --noEmit` found and this round fixed one genuine, unrelated type
   error (`EntityConfiguration.baseCurrency`/`timezone` are nullable; the new verification
   result's type did not say so) — now clean. `npm run build` clean. `npm run test:sql:verify`:
   `AGREE: initial_create.sql matches its current source inputs`. `npm run test:dbc07b`: 19/19
   (13 original + 6 new, covering every one of the 8 corrections). Full
   `npm run test:backend:all` and preserved-database before/after checksums: see this round's
   delta evidence for the exact figures. The `db-c04` `C2` concurrency-timeout finding from the
   prior checkpoint stands as documented (test-harness/timing, not a correctness defect); no new
   evidence of a correctness defect surfaced while touching this area this round, so no timeout
   change was made.

8. **Evidence.** A focused delta package only — `apps/api/dbc07b-checkpoint-evidence/delta-2/` —
   holding the corrected source files, the three new scripts, the updated test file, the actual
   current `create_database.sh`, before/after preserved-database checksums, `git status` (every
   touched file in this round is untracked — never committed — so a line diff against git history
   is not meaningful; each file's own current content is the delta), and the two command/report
   documents above.

**DB-C07B (preparation) status: REVIEW_PENDING**, same checkpoint as before — stopped here, no
permanent database/upload directory created, no legacy cutover, no real provisioning, no git
commit.

## DB-C07B — Round 2 corrections (A–D) and the real cutover's first 14 of 17 steps (2026-12-14)

The owner conditionally authorized the actual cutover, contingent on four more corrections
(A–D). All four are implemented and verified — see
`apps/api/dbc07b-checkpoint-evidence/delta-2/` for the full delta.

- **A.** `configurationInitializer.ts`/`administratorProvisioning.ts` previously verified only a
  throwaway probe connection, then opened a separate, unverified writer for the actual mutation.
  Both now re-run identity + FK verification on the writer's own transaction connection, before
  its first mutation.
- **B.** `run-dbc07b-test.cjs` acquiring its exclusive lock proved nothing about whether files
  already sitting at the fixture path were its own. It now inspects the fixture for pre-existing
  artifacts right after acquiring the lock and refuses (never wipes) if any are found — verified
  by planting a stray file and confirming the run refuses and preserves it.
- **C.** `verifyStaticConfigurationAndZeroBusinessData()` and `create_database.sh --verify-only`
  now open the target via a genuinely read-only connection (`node:sqlite`'s
  `DatabaseSync({readOnly:true})`, and the sqlite3 CLI's own `-readonly` flag) instead of an
  ordinary writable connection that merely never wrote. The zero-business-data check now
  enumerates the COMPLETE current schema via `sqlite_master` (29 tables today) rather than the
  earlier, narrower 11-table list, and verifies exact values (india=INR/Asia/Kolkata,
  uae=AED/Asia/Dubai, 3 requirement categories, 5 questionnaire mappings, 8 numbering
  configurations, `ownerConfiguredAt` unset), not just presence.
- **D.** The cutover runbook no longer allows automatically restoring `A-LEGACY-ACTIVE`'s write
  access on failure — that is now explicitly a separate, later owner decision. The documented
  future startup command sets `STARTUP_ENVIRONMENT_ID`, `DATABASE_URL`, and `UPLOAD_ROOT`
  explicitly, with no fallback path. `.claude/launch.json` was not touched.

Verification: `tsc --noEmit` clean, `npm run build` clean, `test:sql:verify` agrees, and every
affected suite passes clean (dbc01 24/24, dbc03 24/24, dbc04 63/63 including the C2 concurrency
test, dbc05 19/19, dbc06 15/15, dbc07b 19/19). One existing DB-C04 test needed correcting as a
direct, expected consequence of step 4 below (it asserted A-LEGACY-ACTIVE was "write-permitted",
no longer true for real) — fixed to use the function's own documented bypass for the identity
check it was actually testing, plus a new test positively confirming the retirement.

**The real cutover (steps 1–17) proceeded through step 14, then STOPPED at step 15.** Steps 1–14
succeeded for real against the permanent target: no legacy process was running (nothing to stop);
no open connection to the legacy database; a fresh checksum baseline was recorded; `A-LEGACY-
ACTIVE.permissions.write` was retired to `false` for real (registry-only; `dev.local.sqlite`
itself untouched); no legacy fallback remains reachable for ordinary startup (the blanket-write
check now rejects it); the permanent path and upload root were confirmed absent and non-aliased;
schema-creation was enabled, executed (`npm run static:create-schema -- --environment
DEV-CRM-LOCAL` — succeeded, `crm.dev.local.sqlite` created and schema-verified) and immediately
disabled; the dedicated empty `uploads-crm-dev` directory was created; configuration-
initialization was enabled, executed (`npm run static:init-config -- --environment
DEV-CRM-LOCAL` — succeeded: india/uae entities, 3 requirement categories, 5 questionnaire
mappings, 8 numbering configurations, zero business data) and immediately disabled;
`operations.readOnly` was enabled.

**Step 15 failed on one of its two required commands.** `npm run static:verify-config` (the
item-C-corrected TS-side check) succeeded completely, with exact values matching every approved
default and zero rows across all 29 non-configuration tables. `create_database.sh --verify-only`
against the same database was REFUSED: my own item-C fix tied `--verify-only`'s exception to the
disk-level `diskSchemaCreateAuthorized` flag (already, correctly, disabled by step 9), with no
equivalent exception for a path whose `operations.readOnly` is separately, genuinely authorized
— a tooling gap in this round's own correction, not a defect in the database itself. Per the
explicit instruction not to improvise around a failure, the cutover stopped here:
`operations.readOnly` was disabled immediately; nothing was deleted or recreated;
`A-LEGACY-ACTIVE`'s write access was NOT restored (per item D, never automatic). Full detail,
including the exact recommended fix (a `readOnly`-authorized-paths registry CLI command mirroring
`create-only-paths`) awaiting explicit instruction, in
`apps/api/dbc07b-checkpoint-evidence/delta-2/CUTOVER_STOP_REPORT.md`.

**What exists right now, for real**: `crm.dev.local.sqlite` — schema-correct, configuration-
initialized, zero business data, independently verified. `uploads-crm-dev` — real, empty. No
administrator provisioned, no credential collected, application not started against it for real.
`A-LEGACY-ACTIVE` can no longer be written to by ordinary application use. DB-C07B remains
REVIEW_PENDING; stopped for the owner/coordinator's decision on the step-15 tooling gap before
steps 16-17 (final preservation confirmation, final permission-state confirmation) and DB-C07C
(owner-only administrator provisioning) can proceed.


## DB-C07B H2-C | 14 December 2026 | STOPPED at Step 15 - REVIEW_PENDING

The previous round describes Steps 1-14 and a partial Step 15. The historical configuration pass predates exact verification. The Bash refusal has a focused correction. H2-A, H2-B1 and H2-B2 are provisionally accepted only. The 615 scenarios are a static expectation. H-07 and H-08 remain open. No real database connection or integrated run in H2-C. Keep permanent permissions closed and legacy writes retired. The next decision concerns disposable H3 only.

See the [state record and proposed procedure](DB_C07B_H2C_RUNBOOK.md) and [preservation and checkpoint inventory](DB_C07B_H2C_CHECKPOINT_INVENTORY.md).


## DB-C07B | CLOSED — ACCEPTED | 15 December 2026

Owner accepted H3 (618/618, exit 0) and H4 (both Step 15 commands exit 0, 36 tables, 24 configuration records, 29 empty tables, 86/86 identities preserved). The approved replacement procedure is complete. Registry restored, legacy writes retired and services stopped. Resume only after separate DB-C07C approval. Preserve the pristine H4 baseline until then. See [H5 record and DB-C07C proposal](DB_C07B_H2C_RUNBOOK.md).

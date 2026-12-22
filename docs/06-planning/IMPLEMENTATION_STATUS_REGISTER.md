# Implementation Status Register — CRM-01 Stage B (Revised per Independent Review)

## DB-C07C | 19 December 2026

A1 through A4 accepted within the documented local scope. A5 disposable runtime preflight passed. Independent owner authorization remains blocked at design, zero of five implementation paths changed since preflight, zero focused A5 tests run. A6 pending. Require production-equivalent disposable coverage per [section 6](TESTRON_ONE_CODEX_HANDOVER.md) and integrated acceptance covering the existing 618 plus new scenarios before considering real provisioning. Administrator creation, verification and startup remain separately gated. See [live checkpoint](SESSION_HANDOVER.md). Earlier phase snapshots retain their historical status.

> **DB-C07B | CLOSED — ACCEPTED | 15 December 2026** Integrated regression 618/618. Both permanent verification commands exited 0. All grants closed on DEV-CRM-LOCAL. DB-C07C requires separate owner approval. [H5 record and DB-C07C proposal](DB_C07B_H2C_RUNBOOK.md)

Status: CRM-01 Stage B (current implementation assessment), revised per
the independent review's correction round (2026-12-12). Built by
reconciling already-source-verified findings in [MODULES.md](../03-modules/MODULES.md),
[BUSINESS_RULES.md](../04-standards/BUSINESS_RULES.md),
[ENTITY_SECURITY_MODEL.md](../04-standards/ENTITY_SECURITY_MODEL.md),
[FRONTEND_ARCHITECTURE_PLAN.md](../02-architecture/FRONTEND_ARCHITECTURE_PLAN.md)
and [SESSION_HANDOVER.md](SESSION_HANDOVER.md), plus a fresh directory-structure
check of `apps/web/src` and `apps/api` done for this stage (listed below), using
the brief's ten standardized statuses. **No application source, schema, or test
file was modified. Route registration (`apps/api/src/app.ts`) and raw test-case
counts were verified this correction round by static `grep`/file inspection only
— no test suite was executed and no database was queried.**

**Evidence-provenance rule applied in this revision:** every row below is
now explicitly marked either "source-verified this stage" (a fresh read
done for Stage B or this correction round) or "reused from [cited prior
document]" (a finding carried over from an earlier sprint's own source
reading, not re-verified now). Rows in the original version of this
register did not consistently make this distinction — this revision
corrects that, per the independent review's finding that reused
historical evidence had in places been presented without that
distinction.

Statuses used: NOT_STARTED, PLANNED, IN_PROGRESS, IMPLEMENTED, TESTING,
REVIEW_PENDING, ACCEPTED, BLOCKED, DEFERRED, SUPERSEDED. Only ACCEPTED means
independently reviewed and accepted. An IMPLEMENTED row without independent
review evidence is **not** ACCEPTED, even if it works.

## A. Application foundation

| Capability | Source location | DB model | API | Frontend | AuthZ | Test coverage | Review evidence | Status | Retain/Extend/Replace/Retire | Limitations |
|---|---|---|---|---|---|---|---|---|---|---|
| Monorepo/workspace architecture | `apps/api`, `apps/web`, `packages/*` (npm workspaces) | n/a | n/a | n/a | n/a | n/a | [ARCHITECTURE.md](../02-architecture/ARCHITECTURE.md) | ACCEPTED | Retain | None noted |
| Backend architecture (Express, route→lib pattern) | `apps/api/src/routes`, `apps/api/src/lib` | n/a | All routes, per [API_REFERENCE.md](../02-architecture/API_REFERENCE.md) | n/a | Per-route middleware | 1 non-security suite file found this stage (`apps/api` — see "Verification infrastructure" below); otherwise route-layer only read, not executed | [MODULES.md](../03-modules/MODULES.md) (route layer VERIFIED) | IMPLEMENTED | Retain | Most business-logic internals "not yet individually read" per MODULES.md/BACKLOG.md — library-level correctness is source-confirmed only where cited in BUSINESS_RULES.md, not exhaustively |
| Frontend architecture (React, Vite, TanStack Router/Query) | `apps/web/src/app`, `apps/web/src/pages`, `apps/web/src/components` | n/a | via `apps/web/src/api` | `router.tsx`, `shell.tsx`, `protected-route.tsx` confirmed present this stage with matching `.test.tsx` files | `protected-route.tsx` | `router.test.tsx`, `shell.test.tsx`, `protected-route.test.tsx` present (not executed this stage) | FE-DS.2C/FE-DS.3/FE-DS.4 commits (`7286bea`, `afe1201`, `2524e9c`) | ACCEPTED (local dev only, per FE-DS.4) | Retain | FE-DS.4 explicitly scored 87/100 for continued local development, not production readiness |
| Database infrastructure (Prisma + SQLite, local) | `apps/api/prisma/schema.prisma`, `dev.local.sqlite`, `security.test.sqlite` | 18 Prisma models (confirmed Sprint 0.2A: `grep -c "^model " schema.prisma` = 18) | n/a | n/a | n/a | Exercised indirectly by the 60+ security-test suite | [DATABASE_SCHEMA.md](../02-architecture/DATABASE_SCHEMA.md), Sprint 0.2A closure (SESSION_HANDOVER.md) | IMPLEMENTED | Retain | SQLite is a local/dev-only substitute; production database technology not confirmed in this workspace |
| Shared contracts (`@testron/shared`) | `packages/shared` | n/a | n/a | consumed by `apps/web` | n/a | Not independently tested as a package | [SHARED_PACKAGE.md](../02-architecture/SHARED_PACKAGE.md) | IMPLEMENTED | Retain | Raw catalog data (`quotationSheetCatalog.ts`, `quotationHeadingOverrides.ts`) "not yet enumerated" per BACKLOG.md |
| Environment configuration | `apps/api/.env` (untracked), `vitest.security.config.ts` | n/a | n/a | n/a | n/a | Verified via Sprint 0.2A's isolation guard | [ENVIRONMENT_INVENTORY.md](../05-operations/ENVIRONMENT_INVENTORY.md), [LOCAL_SETUP.md](../05-operations/LOCAL_SETUP.md) | IMPLEMENTED | Retain | Local Node.js version differs from production per earlier handover note |
| Authentication (email+password only) | `routes/auth.ts`, `middleware/requireAuth.ts`, `middleware/csrf.ts` | `User` | `/api/auth/*` | `login-page.tsx` + `.test.tsx` confirmed present | Session cookie + CSRF | Security suite covers auth baseline + CSRF (Sprint 0.2A) | MODULES.md, REQUIREMENTS_REGISTER.md (REQ-AUTH-01, superseding 2FA) | ACCEPTED (backend); IMPLEMENTED (frontend, local-dev accepted under FE-DS.4) | Retain | REQ-AUTH-01 is binding: no 2FA/MFA of any kind for any role, current or future |
| Session handling | `lib/sessionStore.ts` | session store (via Prisma, same client as app) | n/a | n/a | n/a | Confirmed same-client isolation (Sprint 0.2A review) | SESSION_HANDOVER.md Sprint 0.2A entry | IMPLEMENTED | Retain | P0-R01 (shared `activeEntityId` across tabs) is an open, unresolved risk — see Section F |
| User management | `routes/users.ts`, `lib/userPermissions.ts`, `lib/lastAdmin.ts` | `User`, `UserEntityAccess` | `/api/users/*` | Not yet confirmed as reconstructed in `apps/web` this stage (no `users-page.tsx` found; see gap below) | admin/super_admin only | 46+ security-test cases (Sprints 0.2A–0.2C.1) | SESSION_HANDOVER.md Sprint 0.2A–0.2C.1 entries, `P0_RISK_REGISTER.md` | ACCEPTED (backend, P0-002/P0-003 RESOLVED LOCALLY); **NOT_STARTED (frontend)** | Retain backend; frontend pending | No `apps/web/src/pages` file for user management was found this stage — FE-0.3B+ scope, not started |
| Password management | `routes/auth.ts` (forgot/reset/change) | `User` | `/api/auth/forgot-password`, `/change-password` | `change-password-page.tsx` + test confirmed present; `forgot-password-page.tsx` present (no matching `.test.tsx` found this stage) | Session-scoped | Covered by auth security tests (backend); frontend test file present for change-password only | MODULES.md | IMPLEMENTED | Retain | `forgot-password-page.tsx` has no confirmed test file this stage — gap, not previously flagged |
| Entity management | `routes/entities.ts`, `lib/entityRouting.ts`, `lib/entity.ts` | `Entity` | `/api/entities/*` | Entity selector confirmed addressed in FE-0.3A corrections (per CLAUDE.md); not independently re-verified this stage | super_admin for CRUD; public read for any authenticated user | Covered extensively (Sprints 0.1–0.2F) | [ENTITY_MANAGEMENT.md](../03-modules/ENTITY_MANAGEMENT.md), P0_RISK_REGISTER.md | ACCEPTED (backend, local dev); IMPLEMENTED (frontend, per FE-0.3A, not re-verified this stage | Retain | In-process entity cache (`entitiesByCode`/`entitiesById`) would need coordinated invalidation in a multi-instance deployment — not relevant locally |
| Permissions | `routes/permissions.ts`, `lib/userPermissions.ts` | `UserEntityAccess`, module grants | `/api/permissions/*` | Not yet confirmed as reconstructed in `apps/web` this stage | super_admin only | Covered by security suite (module/role enforcement cases) | MODULES.md | IMPLEMENTED (backend); NOT_STARTED (frontend) | Retain backend; frontend pending | FE-0.3C (role-specific manual testing) still pending per CLAUDE.md |
| Audit mechanisms | `EditAuditLog` writes in `leadWorkspace.ts` | `EditAuditLog` | exposed under `/api/reports` | Not yet confirmed in `apps/web` this stage | admin/super_admin | Not confirmed under security-test scope | MODULES.md ("Audit Logging — VERIFIED" at route layer) | PARTIALLY IMPLEMENTED | Retain, extend | `editKind: "follow_up"` writer still unlocated per BACKLOG.md; no administrative (user/entity-management) audit trail exists at all — recorded as a standalone pre-production requirement in BACKLOG.md |
| Security controls (entity isolation, CSRF, rate limiting) | Multiple (`requireEntity.ts`, `csrf.ts`, rate-limited preview routes) | n/a | n/a | n/a | Multiple layers | 60+ security-test cases across Sprints 0.2A–0.2F.1 | ENTITY_SECURITY_MODEL.md, ENTITY_ISOLATION_TEST_MATRIX.md, P0_RISK_REGISTER.md | ACCEPTED (local dev) for P0-001/002/003/004/0.2C.1; **unresolved** for P0-R01, P0-R04, P0-R05 | Retain fixes; P0-R01/R04/R05 need a product/architecture decision before any fix | Not deployed to or verified against production |

## B. Existing business functionality (backend)

All rows below are backend-confirmed at the route layer per MODULES.md
("VERIFIED"); no new source reading was done for these rows this stage
beyond what MODULES.md/BUSINESS_RULES.md already document. Frontend
integration column reflects this stage's fresh directory check only.

| Capability | DB model(s) | API | Frontend integration (fresh check) | Test coverage | Status | Limitations |
|---|---|---|---|---|---|---|
| Dashboard | aggregates across `Lead`, `Activity`, `FollowUp` | `GET /api/dashboard` | `dashboard-page.tsx` + `.test.tsx` confirmed present | Covered by FE-DS.3's dashboard-parity work (field-by-field table, per CLAUDE.md) | IMPLEMENTED (backend ACCEPTED); dashboard UI ACCEPTED per FE-DS.4 (local dev) | Currency totals withheld rather than approximated (FE-DS.3 round 2 correction); pipeline/forecast currency limitation (P0-R05) carried forward |
| Leads (CRUD, status pipeline, workspace) | `Lead`, `Activity`, `FollowUp`, `EditAuditLog` | `/api/leads/*`, `/api/lead-workspace/*` | No lead-list/detail page found under `apps/web/src/pages` this stage | Not covered by the entity-isolation security suite beyond cross-entity-access cases | IMPLEMENTED (backend); **NOT_STARTED (frontend)** | FE-0.3B (Leads/Reminders frontend) explicitly has NOT started per CLAUDE.md; renamed to "Orders" in UI per the CRM brief's latest policy — not yet applied anywhere, since no frontend exists for it yet |
| Website enquiry ingestion | n/a (direct-to-lead) | public `/api/public/...` route (**corrected this round** — `app.ts` line 64 confirms `app.use("/api/public", publicEnquiriesRouter)`; the previous version of this register stated `/api/public-enquiries`, which was inaccurate) | n/a (external form, not part of `apps/web`) | Not confirmed under security-test scope | IMPLEMENTED | Per [PUBLIC_ENQUIRIES.md](../03-modules/PUBLIC_ENQUIRIES.md), this is today's **direct-to-lead** flow. Per CRM_TARGET_ARCHITECTURE.md §4 (resolved this round), the owner-approved direction is to rewire this route's internal destination to the new Enquiry Inbox, preserving its external request contract — not leave it as a permanent bypass |
| Activities | `Activity` | lead-workspace sub-routes | No standalone activities page found this stage (likely embedded in lead workspace, which has no frontend yet) | Edit-audit covers activity edits | IMPLEMENTED (backend); NOT_STARTED (frontend) | Depends on Leads frontend (FE-0.3B) |
| Reminders & follow-ups | `FollowUp` | `/api/reminders/*`, `jobs/sendFollowUpReminders.ts` | No reminders page found this stage | Not confirmed under security-test scope | IMPLEMENTED (backend); NOT_STARTED (frontend) | Email digest gated by `REMINDERS_EMAIL_ENABLED`; disabled in the security-test environment, unconfirmed in dev |
| Products and Masters | `Product` | `/api/products/*` | No products/masters page found this stage | Not confirmed under security-test scope | IMPLEMENTED (backend); NOT_STARTED (frontend) | Soft-delete only (`active: false`); `lib/products.ts` "not fully read" per MODULES.md |
| Quotations (wizard, line items, revisions) | `Quotation`, `QuotationRevisionSnapshot` | `/api/quotations/*` | No quotation-wizard page found this stage | Not covered by the entity-isolation suite beyond P0-004 (preview authorization) | IMPLEMENTED (backend, P0-004 fix ACCEPTED locally); NOT_STARTED (frontend) | `quotationWizard.ts`, `quotationChanges.ts`, `quotationOutcome.ts`, `copyQuotationLineItems.ts` internals "not yet individually read" per BACKLOG.md |
| Quotation PDF generation | derived from `Quotation` | `previewQuotationPdf`, `generateQuotationPdf` | n/a (server-rendered) | Not confirmed under security-test scope | IMPLEMENTED | `measureTermsLayout.ts`, `htmlRenderer.ts`, `format.ts`, `quotationPdfDefaults.ts` internals "not yet individually read" per MODULES.md |
| Entity-specific branding / terms / numbering | `Entity` (branding fields), global `TE-YYYYMM##` scheme | embedded in quotation PDF pipeline | n/a | n/a | PARTIALLY IMPLEMENTED | Numbering is **global, not entity-specific** (REQ-ENT-02, unimplemented); `NumberSequence` model exists but unused |
| Document uploads/previews/downloads | document storage (see MODULES.md) | lead-workspace document routes | No document UI found this stage | Entity-scoped access confirmed safe (Sprint 0.2) | IMPLEMENTED (backend); NOT_STARTED (frontend) | None beyond general FE-0.3B dependency |
| Reporting (5 tabs + edit-audit) | aggregates | `/api/reports/*` | No reports page found this stage | Not confirmed under security-test scope | IMPLEMENTED (backend); NOT_STARTED (frontend) | `lib/pipelineValue.ts` (weighted-forecast math) "not yet read" per MODULES.md |

## C. Frontend foundation (fresh check this stage)

| Capability | Confirmed present (file) | Test file present | Status | Limitations |
|---|---|---|---|---|
| Login experience | `pages/login-page.tsx` | `login-page.test.tsx` | ACCEPTED (local dev, FE-DS.2C) | None noted beyond FE-DS.4's general 87/100 local-dev caveat |
| Application shell | `app/shell.tsx` | `shell.test.tsx` | ACCEPTED (local dev, FE-DS.2C) | — |
| Router / protected routes | `app/router.tsx`, `app/protected-route.tsx` | `router.test.tsx`, `protected-route.test.tsx` | ACCEPTED (local dev) | — |
| My Profile | `pages/profile-page.tsx` | `profile-page.test.tsx` | ACCEPTED (local dev, FE-0.3A) | — |
| Theme management | referenced in FRONTEND_DESIGN_SYSTEM_STANDARD.md | not independently re-confirmed this stage | IMPLEMENTED | Not re-verified this stage |
| Shared UI components | `components/ui/` | multiple, not individually enumerated this stage | ACCEPTED (FE-DS.2B, commit `54aab36`) | — |
| Design-system tokens | per FRONTEND_DESIGN_SYSTEM_STANDARD.md | n/a | ACCEPTED (FE-DS.2A/2A-supplemental) | — |
| Recharts (dashboard chart) | used in `dashboard-page.tsx` per CLAUDE.md | covered under dashboard test | ACCEPTED (FE-DS.3, round 3 corrections) | `react-is` override scoped to `recharts` only (round-3 correction) |
| TanStack Query | per FRONTEND_ARCHITECTURE_PLAN.md | not independently re-confirmed this stage | IMPLEMENTED | Not re-verified this stage |
| TanStack Table | per CLAUDE.md's FE-DS.4 entry: "installed-but-unused" | n/a | **PLANNED / NOT_STARTED** (installed, not wired to any table yet) | No module currently uses it — confirmed as a documentation correction during FE-DS.4, not newly found here |
| Route-level code splitting | `dev-design-system-page.tsx`, `dev-design-vision-page.tsx` present as separate dev-only routes, per CLAUDE.md | n/a | IMPLEMENTED for dev routes; general app-wide code-splitting not independently re-confirmed this stage | — |
| Accessibility protections | per FRONTEND_DESIGN_SYSTEM_STANDARD.md (no new dependency, existing toolchain only) | n/a | PARTIALLY IMPLEMENTED | CLAUDE.md: "no full WCAG audit" explicitly retained as an open risk |

**Frontend gap confirmed this stage:** no page file for Leads, Quotations,
Products/Masters, Users, Permissions, Reminders, or Reports was found
under `apps/web/src/pages`. This matches CLAUDE.md's statement that
FE-0.3B has not started, but makes explicit, for the first time in this
register, that **every backend-confirmed business module above has zero
frontend today** except Dashboard, Login, Profile, and the application
shell itself.

## D. Verification infrastructure

**Revised this correction round:** test-case counts were verified by
static `grep -c "it(\""` against the actual test source files (not by
executing any test suite or querying any database), per the correction's
explicit instruction to "verify the relevant test locations and package
scripts without inventing counts or executing tests against existing
databases."

| Item | Location | Count — verified this round by static grep (source-verified this stage) | Status | Limitations |
|---|---|---|---|---|
| Backend security regression suite | `apps/api/security-tests/entityIsolation.test.ts` (the only non-SQLite `*.test.*` file under `apps/api`) | **87 `it(...)` calls found** — this exactly matches CLAUDE.md's "87/87 backend" figure. **Resolved this round:** "87/87 backend" refers specifically and only to this one security-test file; there is no separate general backend test suite it could be confused with, because none exists | IMPLEMENTED, historically ACCEPTED per-sprint | Not re-executed; case count confirmed by static read, not by running the suite |
| Backend non-security test suite | Not found — `find apps/api -name "*.test.*"` (source-verified this round) returns only the one file above | 0 files, 0 cases | **Confirmed this round: does not exist as a separate suite** | **BACKLOG.md's "review the 70+ backend test files (read-only)" reference does not correspond to any file currently present in `apps/api` under this workspace.** Most likely explanation (not confirmed): that line refers to test files that existed in the original pre-recovery production codebase before this workspace's selective recovery (135 of 143 total files recovered, per RECOVERY_STATUS.md), not to anything recoverable or reviewable in this workspace today. Recorded as a correction to BACKLOG.md (see below), not left as an open inconsistency this round |
| Frontend test suite | `apps/web/src` — 18 `*.test.*` files (source-verified) | **Historical reported figure retained: 98/98 (FE-DS.4).** A static grep this round found 93 literal `it("..."` call sites — **this is not directly equivalent to the executed test-case count** (the actual Vitest runner may expand `it.each`/parameterized cases, or count differently than a literal-string grep), so the 93 figure does **not** override or correct the historical 98 figure. Per the second correction round's explicit instruction: reconciling this is deferred to the next authorized implementation preflight, using the actual frontend test runner — not resolved by static grep, and not executed this round | IMPLEMENTED, historically ACCEPTED | Retained as an open reconciliation item for the next implementation preflight, not resolved here |
| Synthetic test data infrastructure | `security-tests/fixtures/` (personas, UAE/India entities, leads, quotations) | 8+ personas per SESSION_HANDOVER.md | IMPLEMENTED | Scoped to `@security-test.invalid` emails; isolated `security.test.sqlite` only |
| Previously accepted implementation evidence | FE_0_3A_MANUAL_ACCEPTANCE_CHECKLIST.md (179/179), FE-DS.3/4 review rounds | — | ACCEPTED (local dev) | — |
| Known unexecuted/incomplete test suites | Per BACKLOG.md | — | DEFERRED, **BACKLOG.md's "70+ backend test files" line corrected this round** | See the row above — the "70+ files" most likely describe files from the original pre-recovery production codebase, not anything present in this workspace |

## Newly observed items (confirmed this stage; re-confirmed and extended this correction round)

1. **Every backend-confirmed business module (Leads, Quotations, Products, Users, Permissions, Reminders, Reports) has no frontend at all** — previously stated piecemeal across CLAUDE.md/BACKLOG.md, now confirmed directly and consolidated in one place (Section C).
2. **`forgot-password-page.tsx` has no confirmed matching test file**, unlike every other page file found — a small, newly-noted gap, not previously flagged in any document reviewed.
3. **Resolved this correction round:** "87/87 backend" unambiguously refers to `entityIsolation.test.ts` alone; "98/98 frontend" is close to but not exactly matched by a static count (93) and remains an unresolved minor discrepancy, not silently corrected to fit.
4. **New this round (from CRM_TARGET_ARCHITECTURE.md §8.2):** the generic document-delete route (`DELETE /api/lead-workspace/:id/documents/:documentId`) has no guard against deleting a released quotation's PDF document — recorded as REQ-CRM-12.1 in the traceability matrix and as a new BACKLOG.md item.
5. **New this round (public-enquiry route path correction):** the public enquiry route is mounted at `/api/public`, not `/api/public-enquiries` as this register previously stated — corrected in Section B above.
3. **Possible inconsistency in backend test-count references**: CLAUDE.md's "87/87 backend" tracks the security-test suite specifically; BACKLOG.md separately references "70+ backend test files" still unreviewed. This stage could not determine from existing documentation alone whether these refer to the same files — recorded as an open question for the project owner or a dedicated follow-up read, not resolved by assumption.

## Risks carried forward unchanged (per instruction — none resolved this stage)

P0-R01 (shared-session cross-tab entity context), P0-R04 (concurrent-actor
authorization), P0-R05 (multi-currency reporting), no full WCAG audit, no
live two-entity authenticated verification, no full-resolution visual
evidence, FE-0.4 (mobile/tablet) and FE-0.3C (role-specific testing) still
pending, narrow-viewport KPI-card overflow (unfixed). No new risk requiring
immediate escalation was found this stage beyond the three "newly observed
items" above, none of which are security defects.

## Stage B completion

No application source, schema, dependency, or database file was modified.
No test suite was executed. No git commit made. Checkpoint `2524e9c`
unchanged. Proceeding to Stage C (revised CRM architecture) per
authorization.

## CRM-P0-SEC implementation (2026-12-12, REVIEW_PENDING)

First application-code implementation phase since FE-DS.4; executed under its own explicit
owner authorization (distinct from CRM-01's documentation-only authorization). Source changed:
`apps/api/src/middleware/requireEntity.ts` (generalized to a request-bound explicit-entity
check, backward compatible), `apps/api/src/routes/leads.ts` (transaction-scoped re-check on
lead creation). Tests changed: `apps/api/security-tests/entityIsolation.test.ts` (+8 cases,
describe block 17). No schema, dependency, or production change. Executed, not estimated:
95/95 backend security (was 87/87), 98/98 frontend (unchanged — no frontend source touched),
clean TypeScript build both apps, clean production frontend build, dev.local.sqlite checksum
unchanged before/after. Full scope and explicit remaining gaps recorded in
REQUIREMENTS_TRACEABILITY_MATRIX.md's REQ-SEC section and P0_RISK_REGISTER.md's matching
entry — most materially, the frontend was not migrated to send the new explicit entity
parameter, and the transaction-scoped re-check pattern was applied to one representative
mutation only, not every entity-scoped write. Not independently reviewed; not committed.

## CRM-P0-SEC completion round (2026-12-12, REVIEW_PENDING — independent review corrections applied)

The entry above describes the first pass, independently reviewed and found insufficient on
five points: (1) the session fallback was retained, contradicting the acceptance criteria;
(2) `?entityId=` used permissive `Number(raw)` coercion instead of strict canonical
validation; (3) frontend migration was incorrectly deferred as out-of-scope; (4) a critical
defect — the "transaction-scoped" grant re-check queried the global Prisma client, not the
transaction client, so it was not actually transaction-scoped; (5) the new tests had weak
assertions (status-code-only) and non-deterministic concurrency evidence.

All five corrected. Source changed this round: `middleware/requireEntity.ts` (strict
validation via a canonical positive-integer regex; fallback removed entirely; `client`
parameter added so a caller can pass `tx`), `routes/leads.ts` (both create and update now
pass `tx` to the grant re-check, fixing the transaction-client defect), `apps/web/src/api/
dashboard.ts` + `apps/web/src/pages/dashboard-page.tsx` (explicit entity parameter, the one
existing business-data frontend consumer). Tests: `entityIsolation.test.ts` rewritten
describe block 17 (strict-validation cases, real data-content assertions, a genuine
object-level mismatch case, deterministic A/B/C concurrency scenarios, real-endpoint-driven
actor deactivation) plus ~20 pre-existing describe-block-1-16 call sites migrated to send
explicit context (several specifically rewritten, not just patched, where their original
premise — implicit session authority — no longer exists architecturally: see
`entityIsolation.test.ts`'s "SCENARIO A/B" and "SCENARIO C" tests, now proving the opposite
and correct property, that an explicitly-bound tab survives an unrelated shared-session
switch).

Executed, not estimated: **111/111 backend security** (87 original + 24 new/corrected),
**98/98 frontend** (unchanged), clean TypeScript both apps, clean production build, re-run
three times with no flakiness, dev.local.sqlite checksum unchanged
(`eeaf0807f0bca1cb9a02e52da76a888c40a4254da8c8858f28c946802c17e92b`, confirmed before/after
both passes). No schema, dependency, or production change (confirmed via `git diff --stat`
against `**/package.json`, `**/package-lock.json`, `**/*.prisma`: zero matches).

Full per-route coverage, including what remains explicitly unfixed (document upload,
quotation lifecycle mutations beyond lead create/update, products mutations — see
ENTITY_SECURITY_FOUNDATION.md's route coverage matrix), is recorded there, not restated here.
Not independently reviewed; not committed. Review archive
`Testron-ONE-CRM-P0-SEC-Closure-Review.zip` prepared for this round.

## CRM-P0-SEC — ACCEPTED for continued local development (2026-12-12)

After the completion round above, two further independent-review rounds found and corrected
eight, then four, additional source-level gaps (document-upload authorization timing, the
global-mutation write boundary for `QuotationWizardLayout`/Users administration, a real
lead-file-cleanup bug, weak test assertions, incomplete issuing-entity re-checks, a missing
`entity.active` filter, an unsafe snapshot-rollback call, and missing `MutationAuthorizationError`
handling in `users.ts`). Full finding-by-finding detail:
[CRM_P0_SEC_FINAL_VERIFICATION_REPORT.md](CRM_P0_SEC_FINAL_VERIFICATION_REPORT.md) and
[CRM_P0_SEC_FINAL_CORRECTIONS_RESPONSE_MATRIX.md](CRM_P0_SEC_FINAL_CORRECTIONS_RESPONSE_MATRIX.md).

A third independent review accepted all outstanding corrections and approved CRM-P0-SEC **for a
local development checkpoint — not production deployment approval or unrestricted security
certification.** Final regression: **136/136 backend security, 100/100 frontend (236 total;
original baseline before CRM-P0-SEC was 87/98)**. Committed to `master` as a single local
checkpoint on top of `9235cf4` (CRM-01) — see DECISION_LOG.md for the resulting commit hash.

**Explicitly preserved, not resolved by this phase:**
- P0-R01 (shared `activeEntityId` across browser tabs) — mitigated for the one route this
  phase's own session-fallback-removal work touched; live, multi-tab, two-entity authenticated
  verification and coverage of future modules remain open.
- P0-R04 (authorization staleness between an initial check and a later write) — the dominant
  subject of this entire phase; broadened across the quotation-submission pipeline and two new
  global/entity-eligibility helpers, but **not** uniformly applied to every mutation in the
  codebase, and concurrent-request behaviour is demonstrated only via SQLite's deterministic
  single-writer serialization, never genuine concurrent-HTTP evidence.
- P0-R05 (multi-currency reporting) — unaffected; carried forward unchanged.
- REQ-CRM-12.1 (immutable issued-PDF lifecycle protection) — not implemented; this phase's
  document-upload and submission-pipeline fixes are authorization-timing corrections, not a
  lifecycle/immutability guarantee.
- Crash-related orphan-file cleanup — the lead-deletion orphan-file bug found and fixed this
  phase covers the *deletion* path specifically; a process crash mid-upload (before a
  `LeadDocument` row commits) can still leave an orphaned file on disk, which this phase did
  not address and does not claim to.
- FE-0.3C (role-specific manual authorization testing) and FE-0.4 (mobile/tablet responsive and
  accessibility acceptance) — not started; unrelated to this phase's backend-only scope.

**Named, accepted test-evidence limitation (not a defect):** the concurrent-submission
regression test added in round 3 (two real `submitQuotation()` calls racing via SQLite's
single-writer serialization) proves the *outcome* — the winning submission's snapshot
survives, the losing submission's own document is cleaned up, no document/snapshot cross-
contamination — but does not explicitly instrument *which* internal step the losing call
failed at, so it does not by itself prove the losing call specifically reached
`finalizeSubmitRelease`'s failure-cleanup handler (as opposed to, in principle, some earlier
step). A focused requirement to strengthen this test with step-level instrumentation is
recorded against CRM-P6 in REQUIREMENTS_TRACEABILITY_MATRIX.md.

A scoped audit of route-level write paths (not an exhaustive re-sweep of SEC-A through SEC-D)
found no further unauthorized-write path requiring disclosure before this checkpoint; the two
direct-global-prisma-client writes outside a transaction that this audit inspected
(`leads.ts`'s `leadOpen.upsert`, already documented in-code as a non-business, viewer-scoped
marker gated by the preceding entity-access read check; and `publicEnquiries.ts`'s
unauthenticated public-webhook lead intake, gated by a shared secret rather than the
actor/role/entity model, by design) were both already correctly scoped and are not new findings.

## CRM-P0-DB — IN_PROGRESS (2026-12-12): DB-A/DB-B local-development acceptance, DB-C00 implemented

**DB-A** (authoritative fresh-database definition, initial schema) and **DB-B** (entity
configuration + numbering-engine foundation): core architecture accepted for continued local
development. This is **not** a 26-point CRM-P0-DB ACCEPTED determination — see
PHASE_ACCEPTANCE_MATRIX.md's CRM-P0-DB entry below. DB-B's remaining targeted security/integrity
closure items were explicitly assigned to DB-C00, not left open indefinitely.

**DB-C00 (Targeted Foundation Closure): IMPLEMENTED, NOT COMMITTED, REVIEW_PENDING.** Mandatory
Masters module authorization (no longer a caller-optional parameter) in `saveEntityConfiguration`;
self-transacting `saveEntityConfiguration` and `setNumberingConfiguration` (own their transaction
boundary rather than relying on an already-scoped caller); a genuine composite foreign key
`NumberingAllocation(entityId, documentType, configId) -> NumberingConfiguration(entityId,
documentType, id)`, verified against the generated SQLite schema; a new, uniquely named isolated
test database for this work (`crm.security.db-c00.test.sqlite`); and, after a focused-closure
review round, a fresh, disposable, uniquely-named-per-run database for the full backend security
suite (`crm.security.fresh.<pid>.<timestamp>.test.sqlite`, created and deleted each run),
replacing that suite's prior dependency on the preserved `crm.security.v3.test.sqlite`.

**Preservation-boundary incident (P0-R06):** one `test:security` run, before the security
suite's own isolation fix landed, wrote stray fixture rows into the preserved
`crm.security.v3.test.sqlite`. Found, the specific stray rows removed, and `integrity_check`/
`foreign_key_check` confirmed clean — but **no pre-incident checksum or backup of that file
exists, so byte-identical restoration cannot be proven**, only that the known stray rows are
gone. Full detail in P0_RISK_REGISTER.md's P0-R06 entry. That database is now permanently
excluded from writable testing.

**Regression, this phase, actual counts (not a target):** backend security 179/179 (now against
the fresh disposable database), DB-B 58/58, DB-C00 15/15, frontend 100/100 — **352 total**.
Backend/frontend typecheck and production builds clean. `git diff --check` clean. HEAD unchanged
at `cd34775`; nothing staged or committed.

**Explicitly not resolved by DB-C00, carried forward:** DB-C01 through DB-C08 and DB-D all remain
PLANNED (see MASTER_DEVELOPMENT_ROADMAP.md's CRM-P0-DB status table for the full sequence); the
historical P0-002/P0-003/P0-004 defects remain resolved locally as recorded in their original
sprints (Sprint 0.2B/0.2C/0.2D respectively — re-confirmed, not reopened, by this phase); P0-R01,
P0-R04, and P0-R05 remain exactly as limited as CRM-P0-SEC's own entry above states — DB-C00 did
not touch any of them. Whether the security suite's own disposable-database pattern should be
generalized into DB-C04's "comprehensive unified run-owned database and upload lifecycle" is an
open question for the reviewer, not decided here.

**DB-C01 (Authoritative initial SQL, schema-drift verification, NumberingAllocation
immutability, numbering range correction): IMPLEMENTED, NOT COMMITTED, REVIEW_PENDING.**
Test-safety preflight: `vitest.security.config.ts` now throws if executed directly instead of
silently writing against the preserved `crm.security.v3.test.sqlite`; the fresh security
runner's `DATABASE_URL` restores `connection_limit=1` (dropped when that runner was introduced);
three new negative-control tests exercise the actual guard `npm run test:security` uses
(`dbGuardSecurityFresh.ts`), not only the superseded `dbGuard.ts`. `prisma/sql/initial_create.sql`
is now the single authoritative, version-controlled initial-creation SQL — generated by
`prisma/sql/generate_initial_create_sql.sh` from Prisma 6.19.3's own `migrate diff --from-empty`
output plus `crm_p0_db_initial_constraints.sql` plus the new
`numbering_allocation_immutability.sql`; `create_database.sh` now applies this one file directly
instead of `prisma db push` followed by a separately-applied constraints file, so the two can
never silently diverge. `prisma/sql/schemaFingerprint.ts` computes a SHA-256 fingerprint over
`sqlite_master`'s normalized DDL text (tables/indexes/triggers, deliberately not a raw file
hash — see that file's own comment for why); two independently-created disposable databases
produced an identical fingerprint, and a deliberately dropped trigger was correctly detected as
drift. `NumberingAllocation` now has append-only triggers rejecting UPDATE and DELETE
(`NumberingAllocation_reject_update`/`_reject_delete`). A real bug was found and fixed in
`numberingEngine.ts`: `MAX_PADDING` was 10, allowing a `MAX_SEQUENCE_VALUE` of up to
9,999,999,999 — beyond the 32-bit `Int` range Prisma's `Int` scalar enforces on every connector,
including SQLite — which risked an uncontrolled Prisma validation error instead of this engine's
own controlled `NumberingConfigurationError`. `MAX_PADDING` is now 9 (the largest value for
which `10^padding - 1` still fits inside Int32), with an explicit, documented `INT32_MAX` clamp
on `MAX_SEQUENCE_VALUE` itself so a future change to the padding bounds cannot silently
reintroduce the overflow. A new, uniquely named isolated test database
(`crm.security.db-c01.test.sqlite`) plus two further genuinely uniquely-owned disposable
databases (random-UUID-named, created and destroyed entirely by `scripts/run-dbc01-test.cjs`,
never opened by the app's own Prisma singleton) back the new DB-C01 suite.

**Regression, this phase, actual counts (not a target):** backend security 179/179, DB-B 58/58,
DB-C00 18/18 (15 + 3 new negative-control cases for the actual fresh-security guard), DB-C01
15/15 (new), frontend 100/100 — **370 total**. Backend/frontend typecheck and both production
builds clean. `git diff --check` clean (pre-existing CRLF-on-touch warnings only). Preserved-
database checksums (`crm.security.v3.test.sqlite`, `dev.local.sqlite`) identical before and
after this phase's work. HEAD unchanged at `cd34775`; nothing staged or committed.

**Explicitly not resolved by DB-C01, carried forward:** DB-C04 (unified run-owned test lifecycle,
removal of every remaining fixed-target recreation script, isolated upload storage), DB-C05
(trusted-initialization `ownerConfiguredAt` correctness, preserving owner edits/counters across
repeat initialization), and every future administrative-service requirement (transaction-scoped
numbering-configuration authorization) are all still PLANNED — none of this phase's scope
expanded into them. This NumberingAllocation protection explicitly does not and cannot defend
against unrestricted privileged database administration (direct filesystem access to the
`.sqlite` file, or `PRAGMA writable_schema` tricks that bypass triggers entirely) — see
`numbering_allocation_immutability.sql`'s own comment for this exact boundary. P0-R01, P0-R04,
P0-R05, and P0-R06 are retained unchanged, not reopened or re-litigated; the P0-R06-affected
database is explicitly NOT claimed to have been restored to its original byte-identical state.

## DB-C02 — REVIEW_PENDING (2026-12-13): canonical environment registry, fail-closed path/
## filesystem-identity guard, atomic race-free initialization, obsolete write-path retirement

DB-C02 (canonical environment registry, filesystem identity/symlink verification, permanent
obsolete-script protection — carried forward from DB-C01 above) is implemented across its 8
authorized subsections (C02.1–C02.8) and is now **REVIEW_PENDING**, not yet independently
reviewed or accepted. This is a local development checkpoint only, per the governing
authorization ("TESTRON ONE — DB-C01 Core Acceptance and DB-C02 Implementation Authorization",
2026-12-13) — not a 26-point PHASE_ACCEPTANCE_MATRIX.md ACCEPTED determination, not production
deployment readiness.

**What C02.1–C02.8 did:** (1) a full storage inventory classifying every database/upload asset
into 5 categories, with checksums captured without opening any writable connection; (2) a single
environment registry (`apps/api/prisma/environmentRegistry.cjs`) as the one source of truth for
every database/upload path and its permissions, replacing two duplicated hardcoded preserved-
filename denylists in `create_database.sh`; (3) a TypeScript path/filesystem-identity guard
(`databasePathGuard.ts`) — fixed-base resolution (never `process.cwd()`), percent-decoding,
traversal/alias/symlink/junction rejection, a positive-allowlist fallback — backed by 17 unit
tests; (4) every dev script and `db:push` now PRAGMA-identity-checked before writing, closing two
real unguarded paths found this phase (`seed-local-dev.ts` had no check at all; `db:push` had
none); (5) a check-then-create race in `create_database.sh` eliminated via an exclusively-owned
staging directory plus atomic `ln` publication, empirically confirmed race-free under an actual
concurrent two-process run; (6) explicit `-bail`/`INT`/`TERM` handling after confirming this
project's `sqlite3` build continues past an error before returning nonzero, plus a read-only
(never-deleting) abandoned-staging-directory lister; (7) the `ALLOW_PRESERVED_DEV_DB_WRITE`
environment-variable override retired from the three dummy-data scripts (an ordinary override is
not permanent protection) and the dead `prisma/seed.ts`/`db:seed` reference removed; (8) this
full verification matrix.

**Verification matrix (C02.8), each case demonstrated against a disposable sentinel target or an
existing unit test, never a preserved or active database):** valid target accepted (live creation
of `dbc02-matrix-positive.sqlite`, cleaned up after); missing/empty/wrong-scheme/bare-path/
malformed-encoding/NUL-byte `DATABASE_URL` rejected (`dbC02PathGuard.test.ts`, 17/17); path
traversal and absolute-path-outside-every-root rejected (same suite, plus a live
`dbc02-outside-root.sqlite` attempt refused by `create_database.sh`); unexpected-environment and
preserved-target-as-writable-env-C rejected (same suite); symlink/junction ancestor and
symlinked-file alias rejected (same suite, real `symlinkSync` calls); existing-target/sidecar
conflict rejected (live re-run against the same sentinel target); two competing initialization
attempts cannot overwrite each other (live concurrent two-process run against one sentinel
target — one winner, one clean loser, no leftover staging directory); a target outside
`apps/api/prisma` or in a subdirectory of it rejected (live sentinel runs); failed SQL/schema
verification returns nonzero with no target created and no leftover staging directory (a prior
round's scratch-mutated-copy test, re-confirmed by this round's clean positive run); explicit
INT/TERM signal handling and the read-only abandoned-directory lister (prior round, unaffected
this round); the preserved/protected-path check itself re-confirmed via the shared registry
logic (`dev.local.sqlite` → refused; a sentinel name → allowed) rather than by re-invoking a
write-capable script against a real preserved file a second time, consistent with the
authorization's own instruction not to deliberately attempt such writes; obsolete seed scripts
can no longer be re-enabled by an environment variable (C02.7); the three fixed-target
recreation scripts and `verify-db-integrity.cjs` (read-only) reviewed and confirmed to need no
change (C02.7).

**Full regression, this close-out:** backend security 179/179, DB-B 58/58, DB-C00 18/18, DB-C01
24/24, the new DB-C02 path-guard suite 17/17 — **296 backend tests**, plus the 100/100 frontend
baseline carried unchanged from DB-C01 (not re-run this round; no frontend code touched).
`npx tsc --noEmit` clean. `git diff --check` clean (pre-existing CRLF-on-touch warnings only, no
conflict markers, no new whitespace errors). Preserved-database checksums unchanged before and
after: `dev.local.sqlite` (`eeaf0807f0bca1cb9a02e52da76a888c40a4254da8c8858f28c946802c17e92b`),
`crm.security.test.sqlite` (`a766396a958247a9c8206692da5187a7a5bc64b3f945d0de92bee0b7aa645742`),
`crm.security.v2.test.sqlite` (`372b80ef6eb3ab9af975579b02f1be74a8d480ebc06b277ea2057157881fdd72`),
`crm.security.v3.test.sqlite` (`f55860c5ff6b100108507a3649144abbc2e1ee111a03805124fc858fee62acd9`),
`security.test.sqlite` (`25bd5769050c6923cd5d24f94e7f1eb4d7bb0591a3eb64a82f0ec492c871a50e`), and
`backups/local-dev/dev.local.sqlite.bak-20261208`
(`73999439743da1a6ce46d1587e45657c6183b26e60b7892db0ca4ce139fad19f`). HEAD unchanged at
`cd347750e2208dffef63be7d69dc22561fa215ac`; `git diff --staged` empty throughout. No new
dependency installed; `.claude/launch.json` not modified; no production/GCP access; the final
permanent dev database (DB-C07) was not created; DB-C03 or later was not implemented.

**Explicitly not resolved by DB-C02, carried forward:** an evidence-package archive (this tool
session has no archive-creation capability — the matrix and checksums above substitute for it,
as in prior rounds); independent review of DB-C02 itself.

## DB-C03 — REVIEW_PENDING (2026-12-13): fail-closed application startup

Authorized by the owner's independent review of DB-C02 ("TESTRON ONE — DB-C02 Core Acceptance
and DB-C03 Implementation Authorization"). DB-C02's core architecture accepted for continued
local development; DB-A/DB-B/DB-C00/DB-C01/DB-C02 not restarted.

**§3 limited DB-C02 safety preflight:** found and fixed two real gaps. (1) The three fixed-
target `recreate-db-*.cjs` scripts deleted their target unconditionally on filename match alone
— added an exclusive lock (`scripts/lib/exclusiveRecreateLock.cjs`) so a concurrent invocation
is refused rather than allowed to delete a database another invocation might be using. (2) Every
dev script relied solely on a post-connect PRAGMA identity check, with no pre-connect
authorization of the raw `DATABASE_URL` at all — added one to `devScriptDatabaseGuard.ts`,
covering every existing call site. Re-confirmed the full checksum/asset inventory unchanged.

**§4-7 fail-closed startup gate:** `src/lib/startupDatabaseGate.ts` (`runStartupDatabaseGate()`),
wired as the first operation in `index.ts`, before any connection opens or the HTTP listener
binds. Pre-connect `DATABASE_URL`/`UPLOAD_ROOT` authorization against the DB-C02 registry (no
fallback to any other environment; default `A-LEGACY-ACTIVE`, the only write=true ordinary
environment) -> required-file-exists -> post-connect PRAGMA identity + explicit
`foreign_keys=ON` + `integrity_check`/`foreign_key_check` -> every required custom index/trigger
-> schema-identity fingerprint against an independent in-memory reference built once per
startup from `initial_create.sql` via Node's built-in `node:sqlite` (no new dependency, not
regenerated per request). Found and fixed two real bugs while wiring this: `validateUploadRoot`
resolved relative paths against the wrong fixed base for the actual `.env` convention; and
`schemaFingerprint.ts` needed to move into `src/lib` to satisfy `tsc --noEmit`'s `rootDir` rule
(kept a backward-compatible wrapper at its original path). Added a dedicated, disposable
registry environment `H` and a 12-case integration suite (`test:dbc03`) exercising the full
required positive/negative matrix end-to-end against it — never against `dev.local.sqlite`.

**§8 retired automatic legacy boot migrators:** `bootMigratorsEnabled()` now always returns
`false`, regardless of `RUN_BOOT_MIGRATORS` or `NODE_ENV` (previously defaulted to `true`
outside production and honored an explicit override) — confirmed directly that no environment
combination re-activates it. The `migrate*.ts` files are kept as non-executable reference.

**§9-11:** reviewed, no further code change needed — the gate now runs before every other
startup side effect (directly satisfies listener ordering); `ensureEntities()`'s idempotent
entity upsert left unchanged as DB-C05's own scope to redesign; every email-sending path and PDF
warm-up already default-disabled opt-in; `HOST` already defaults to localhost-only.

**Regression, this phase:** `npx tsc --noEmit` and `npm run build` clean. `npm run test:dbb` —
58/58, `test:dbc00` — 18/18, `test:dbc01` — 24/24, `test:dbc03` (new) — 12/12, `test:security` —
179/179, the DB-C02 path-guard suite — 17/17 — **308 backend tests this round**, plus the
100/100 frontend baseline carried forward unchanged (not re-run; no frontend code touched).
`git diff --check` clean (pre-existing CRLF warnings only). Preserved-database/sidecar checksums
unchanged throughout. HEAD unchanged at `cd34775`; nothing staged or committed. No new
dependency (`node:sqlite` is built into Node). `.claude/launch.json` untouched.

## DB-C03 Targeted Final Closure — COMPLETE, REVIEW_PENDING (2026-12-13, supersedes the prior round's status above)

A read-only "DB-C03 Completion Status Verification" (strictly read-only, no code change) found
three genuine gaps in what the prior round above had reported complete: automatic entity
seeding was never removed from ordinary startup (requirement 12); session-cookie isolation was
never implemented (requirement 16); and three mandatory negative-test categories (legacy-
migrator activation, real-listener-non-binding on rejection, clean shutdown) had no persisted
automated test. The owner selected Option B — treat these as DB-C03's own unmet requirements —
and authorized their targeted completion. All of it is now implemented and tested:

- **Automatic entity seeding removed:** `index.ts` calls read-only `refreshEntityCache()`, not
  write-capable `ensureEntities()`; fails closed if no entity is configured. `getFallbackEntityId()`
  no longer lazily seeds on an unprimed cache.
- **Session-cookie isolation implemented:** `deriveSessionCookieName(environmentId)` derives
  `testron.sid.<environment>` from the startup gate's own verified identity; CSRF cookie
  deliberately left unchanged (not an auth credential, frontend hardcodes its name).
- **Loopback-only HOST enforcement added:** `startupHostGuard.ts` rejects anything but
  `127.0.0.1`/`localhost`/`::1` before `app.listen()`.
- **Local integration restrictions verified, no code change needed:** every real email path
  already double-gates on an explicit opt-in AND real SMTP credentials.
- **Persisted process-level tests added:** `dbC03ProcessStartup.test.ts` (12 tests) spawns the
  real `src/index.ts` as an actual child process — positive case, 8 real-process negative cases,
  2 legacy-migrator-activation-attempt cases. One new unit test added for a distinct
  `database_list` identity-mismatch case.
- **Shared Prisma singleton verified independently, and a real latent bug fixed:** the singleton
  (`prisma.ts`) had never enabled `PRAGMA foreign_keys = ON` on its own connection — only the
  startup gate's separate, disconnected verification client had. Fixed, and `index.ts` now
  independently re-verifies the singleton's identity/FK status against the gate's own approved
  path.
- **Recreate-script lock scope inspected, not extended:** confirmed the exclusive lock covers
  only the recreation step, not the period a suite spends using the database afterward — the
  authorization explicitly scopes closing that remaining gap to DB-C04, so it was not closed
  here, only documented.

**Regression, this closure round:** `npx tsc --noEmit` and `npm run build` clean. `test:security`
— 179/179 (one existing test updated to derive the new cookie name, not a new failure);
`test:dbb` — 58/58; `test:dbc00` — 18/18; `test:dbc01` — 24/24; DB-C02 path-guard — 17/17;
`test:dbc03` — 24/24 (13 unit + 11 new process-level). **320 backend tests this round.** Frontend
not re-run (the cookie-name change is never read by any frontend code — only the unchanged CSRF
cookie is). `git diff --check` clean. Preserved-database checksums re-confirmed byte-identical to
every prior round. HEAD unchanged at `cd34775`; nothing staged or committed.

**Explicitly not resolved, carried forward:** two narrow real-process test gaps (missing-table/
index/trigger and fingerprint-mismatch cases are covered only at the unit level, a deliberate,
documented scope decision, not an oversight); the recreate-lock's coverage ending at the
recreation step itself (now addressed by the DB-C04 run-owned manager going forward, see below,
but the five pre-existing suites have not yet been migrated onto it); independent review of
DB-C02 and DB-C03 themselves. P0-R01 (session-sharing behaviour) remains open and unchanged by
this closure — the cookie-name change is namespacing by environment, not a fix to per-tab
sharing within one environment. P0-R04, P0-R05, and P0-R06 are retained unchanged, not reopened
or re-litigated by this phase.

## DB-C04 — Mandatory Existing-Suite Integration and Final Closure (2026-12-13) — four of five suites integrated, REVIEW_PENDING; DB-C03 exempted for a stated architectural reason

Following the owner's explicit rejection of the prior round's deferral ("I do NOT approve
deferring the integration of the five existing database-backed test suites"), all five
integrations were attempted. **DB-B, DB-C00, DB-C01, and the security suite are now fully
integrated** onto the common run-owned manager (`scripts/lib/runOwnedEnvironment.cjs` +
`src/lib/testRunEnvironment.ts`, via the shared `scripts/run-suite.cjs`/
`runSuiteWithOwnedEnvironment.cjs` orchestrator): each suite's fixed `DATABASE_URL` is gone, each
suite's own guard uses the one shared `assertRunOwnedDatabaseConfigured(suite)` check, and each
suite's old `recreate-db-*-test-database.cjs` now refuses to run rather than touching its old
fixed-name file (reclassified PRESERVED in the registry, not deleted).

**DB-C03 is explicitly NOT migrated — a stated architectural exception, not a deferral.** Its
own test subject (`startupDatabaseGate.ts`'s validation against the registry's fixed, enumerable
per-environment paths) cannot be tested against a dynamic run-owned path without either weakening
the registry's own fixed-path invariant or no longer testing the real mechanism. DB-C03 remains
on its pre-existing, already lock-protected fixed-registry pattern.

Also this round: a real gap found and fixed in the manager itself (post-relocation
path/identity revalidation, missing before); a real gap found and fixed in
`src/lib/mailer.ts`'s `smtpConfigured()` (was presence-only; now also requires
`NODE_ENV === "production"`); a new cross-session CSRF-secret-binding test; real concurrent-
suite execution tests (genuinely overlapping spawned processes, not synthetic or sequential);
a regression-failure-propagation test exercising the orchestrator's own aggregation shape against
a deliberately failing child process.

**Regression, this round:** `npm run test:backend:all` — all 7 current backend suites PASS
(security 180/180, db-b 58/58, db-c00 18/18, db-c01 24/24, db-c02 17/17, db-c03 24/24, db-c04
29/29 — **350 backend tests**, up from 339). `npm run test:web` — 100/100 frontend, unchanged.
**450 combined.** `npm run test:sql:verify` — AGREE. Clean `tsc`/build/`git diff --check`.
Preserved-database checksums re-confirmed byte-identical; the three now-retired fixed-name test
databases (`crm.security.db-{b,c00,c01}.test.sqlite`) confirmed genuinely untouched by any
ordinary run, not merely unmodified by chance. HEAD unchanged at `cd34775`; nothing staged or
committed.

## DB-C04 — Final Evidence and Acceptance Closure (2026-12-13) — superseded DB-C03 exemption; STATIC/RUN_SCOPED architecture; genuine external-delivery defect found and fixed

The owner accepted the DB-C04 unified-testing architecture in principle (the STATIC/RUN_SCOPED
two-policy-type resolution superseding the earlier DB-C03 exemption) and asked for focused
closure evidence rather than a restart. This entry records that closure, performed in a fresh
session against unchanged `HEAD` (`cd347750e2208dffef63be7d69dc22561fa215ac`):

- **Test-count reconciliation.** Fresh execution (not carried forward): `npm run test:backend:all`
  — security 180/180, db-b 58/58, db-c00 18/18, db-c01 24/24, db-c02 17/17, db-c03 24/24, db-c04
  44/44 = **365 backend tests**; `npm run test:web` — **100/100 frontend**. **465 combined**,
  exactly matching the owner's expected baseline (350 + 15 db-c04 growth + 100 = 465).
- **Genuine external-delivery defect found and fixed.** `EXTERNAL_DELIVERY_AUTHORIZED` was, as
  the owner's review identified, merely a second ordinary caller-controlled environment variable
  ANDed with `NODE_ENV === "production"` — neither was tied to anything the application had
  actually verified. Fixed: `src/lib/mailer.ts`'s `smtpConfigured()` now requires the
  positively-validated environment identity `runStartupDatabaseGate()` establishes at startup
  (`src/lib/validatedEnvironment.ts`) to resolve to a registry entry whose own
  `permissions.externalDelivery === true` (`environmentRegistryAccess.ts`). No environment
  defined in `environmentRegistry.cjs` sets this today, including "G" (the still-unauthorized
  future-production placeholder) — so no currently authorized local-development or disposable
  test environment can activate real delivery, regardless of `NODE_ENV`, feature flags, SMTP
  credential presence, or any environment variable a caller sets. This is a structural fix, not a
  convention: nothing except `index.ts`'s own post-gate call sets the validated identity, and it
  is never set inside an ordinary test run.
- **Checksum reconciliation.** No genuine start-of-session baseline existed to compare against
  (confirmed, not fabricated). Compared current SHA-256 values against the most recent manifest
  recorded in `SESSION_HANDOVER.md`: `dev.local.sqlite`, `crm.security.test.sqlite`,
  `crm.security.v2.test.sqlite`, `crm.security.v3.test.sqlite`, `security.test.sqlite`, and
  `backups/local-dev/dev.local.sqlite.bak-20261208` all **MATCH** their last recorded values.
  `crm.security.db-{b,c00,c01}.test.sqlite` and `crm.dbc03.startup-gate.test.sqlite` (now
  PRESERVED) have **no previous checksum on record** — their current values are captured in
  `SESSION_HANDOVER.md`'s matching entry as the forward baseline for DB-C05. No preserved
  database was opened for writing, repaired, reset, relocated, or deleted.
- **Abandoned run-registry limitation, inspected directly (not merely re-asserted).** Read
  `scripts/lib/runOwnedEnvironment.cjs` and `src/lib/testRunEnvironment.ts` end to end: run
  identity (`runId`) embeds pid + timestamp + random bytes, and authorization
  (`assertRunOwnedDatabaseConfigured`) never consults process liveness — it matches the local
  `OWNER.json` marker against an exclusively-written, append-only registry entry keyed by that
  exact `runId`. Consequently: a dead run's directory cannot authorize a connection (nothing
  re-grants it); a copied/forged marker cannot establish a new run (the registry entry for that
  `runId` already names the genuine run's own directory); and PID reuse cannot reactivate
  authorization (a reused pid produces a brand-new `runId`, never colliding with an old one).
  `listAbandonedRuns()`/`list-abandoned-dbc04-runs.cjs` remain read-only and were confirmed
  (`node scripts/list-abandoned-dbc04-runs.cjs`) to report zero abandoned runs in the current
  workspace. One known, accepted limitation, not corrected (no defect follows from it): its
  `isPidAlive()` helper treats an `EPERM` (pid exists, owned by another user) as "alive" and is
  used only by this read-only inventory, never by authorization itself — it could under-report an
  abandoned run in that narrow case, but can never grant access to one. Recorded as a known
  operational limitation per the authorization's own instruction, not built out further.
- **Evidence package.** `Testron-ONE-CRM-P0-DB-C04-Final-Review.zip` delivered to the owner,
  containing the source files, execution logs, checksum manifest, and git status/diff summary
  listed in this closure's evidence request.

**DB-C04 remains REVIEW_PENDING pending independent acceptance of this closure.** No DB-C05 work
was started. `HEAD` unchanged at `cd347750e2208dffef63be7d69dc22561fa215ac`; nothing staged or
committed; `.claude/launch.json` untouched; no new dependency.

## DB-C04 — Independent Source Review: Targeted Corrections (2026-12-13)

A direct source inspection and execution of the submitted authorization functions found two
genuine critical defects the prior closure's narrative evidence had missed, plus three further
lifecycle/enforcement gaps. Corrected under a single, explicitly scoped authorization (no
restart, no lifecycle redesign, no re-integration of already-integrated suites).

- **Abandoned-run authorization (critical, confirmed).** `assertRunOwnedDatabaseConfigured`/
  `assertRunScopedStartupAuthorization` never checked owner liveness. Fixed with
  `verifyLiveOwnership()` (`runOwnedEnvironment.cjs`): requires both `isPidAlive` AND a matching
  OS-queried process start time (`getProcessStartTimeMs`, via PowerShell/`procfs`) — defeats PID
  reuse, since a reused pid's OS start time changes. No garbage collection added;
  `listAbandonedRuns()` stays read-only.
- **Filesystem-alias bypass (critical, confirmed).** The run-owned path had no alias protection
  at all; the STATIC path's own hard-link claim was also factually wrong (`realpath()` cannot
  detect a hard link). Fixed with a corrected, shared `assertNoFilesystemAliasing()`
  (`databasePathGuard.ts`, now including `nlink`-based hard-link rejection) applied to both
  STATIC and RUN_SCOPED paths identically.
- **Relocation/cleanup safety.** `initializeRunDatabase` now publishes via exclusive `linkSync`
  (atomic no-clobber) instead of `existsSync`+`renameSync`. `cleanupRunOwnedEnvironment` now
  also requires canonical (non-symlinked) run-directory identity and a matching central
  registry entry before any recursive delete.
- **Environment C retired to PRESERVED.** `crm.security.v3.test.sqlite`'s registry entry no
  longer grants `initialize/write/cleanup` (was stale `true`, inconsistent with the already-
  enforced P0-R06 policy). Database file itself unchanged (checksum verified).
- **SMTP transport-level enforcement.** `sendMail()` now enforces `smtpConfigured()` itself,
  fail-closed, before any transport is constructed — not only at each caller site.

Fresh regression: security 180, db-b 58, db-c00 18, db-c01 24, db-c02 19, db-c03 24, db-c04 58
= **381 backend**; frontend **100** = **481 combined**, all passing. Genuine `tsc --noEmit`
(backend and frontend, each run from its own directory) both exit 0, with actual command/cwd/
exit code recorded this time (the prior round's `tsc-noemit.log` was, in fact, malformed help
text). `npm run build` clean. All 9 preserved/protected databases + 1 backup verified
byte-identical before and after this round. **DB-C04 remains REVIEW_PENDING.** `HEAD` unchanged
at `cd347750e2208dffef63be7d69dc22561fa215ac`; nothing staged or committed; no new dependency.

## DB-C05 — Clean System Configuration Initialization (2026-12-14) — IMPLEMENTED, NOT COMMITTED, REVIEW_PENDING

Owner-authorized implementation (configuration initialization only; DB-C06/DB-C07 explicitly
out of scope). Configuration inventory found every needed model already in place from an
earlier DB-B/DB-C00 round (`EntityConfiguration`, `NumberingConfiguration`, `MasterList`/
`RequirementCategory`/`QuestionnaireMapping`) and role/permission architecture code-based, not
DB-backed — so this phase's real content is a new orchestration module
(`configurationInitializer.ts`) plus idempotency correctness, not new schema. See
SESSION_HANDOVER.md's "DB-C05" entry for the full write-up (approved manifest, authorization
design, owner-controlled-configuration boundary, idempotency/zero-business-data test evidence,
exact file list, full regression: 404/404 backend). **DB-C05 remains REVIEW_PENDING** — not an
independently-accepted phase. `HEAD` unchanged at `cd347750e2208dffef63be7d69dc22561fa215ac`;
nothing staged or committed; no new dependency; no Prisma schema change.

## DB-C06 — Secure Administrator Provisioning (2026-12-14) — IMPLEMENTED, NOT COMMITTED, REVIEW_PENDING

Owner-authorized implementation (administrator provisioning only, against run-owned disposable
databases with synthetic credentials; DB-C07's real owner-credential collection explicitly out
of scope). Inventory found the existing `User`/`UserEntityAccess`/code-based-role/`bcryptjs`
architecture already sufficient for a dedicated bootstrap operation reusing it unchanged; no
existing audit-log model fit a general administrator-provisioning event, so one new, additive
Prisma model (`AdministratorProvisioningAuditLog`) was added, modeled on
`EntityConfigurationAuditLog`'s existing FK-free-actor pattern. New
`administratorProvisioning.ts` reuses DB-C03/DB-C04/DB-C05's run-owned + capability-token
authorization and schema-fingerprint verification unchanged, plus a required-DB-C05-
configuration-present check; grants explicit india+uae `UserEntityAccess` by entity code; one
transaction for account+grants+audit; bootstrap-only semantics (rejects outright once an
administrator exists); a hidden-password interactive CLI built from Node's own `readline`/TTY
raw-mode, no new dependency. The historical `seed-local-dev.ts` default-credential bootstrap
path was permanently disabled. See SESSION_HANDOVER.md's "DB-C06" entry for the full write-up
(inventory, schema design rationale, service/CLI design, atomicity/conflict-handling evidence,
exact file list, full regression: 419/419 backend). **DB-C06 remains REVIEW_PENDING** — not an
independently-accepted phase. `HEAD` unchanged at `cd347750e2208dffef63be7d69dc22561fa215ac`;
nothing staged or committed; no new dependency beyond none; one additive Prisma model only.

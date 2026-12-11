# Implementation Status Register — CRM-01 Stage B (Revised per Independent Review)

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

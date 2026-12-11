# Development Backlog (discovery-stage placeholders — not approved for work)

All items require explicit project-owner approval before any implementation. None are scheduled.

## Discovery follow-ups (documentation only)
- ~~Read remaining route files~~ — done.
- ~~Resolve the `routes/leadWorkspace.ts` mounting question~~ — resolved.
- ~~Read `leadWorkspace.ts` body, `userPermissions.ts`, `lastAdmin.ts`, `dashboardStats.ts`, `leadReports.ts`~~ — done, see [BUSINESS_RULES.md](../04-standards/BUSINESS_RULES.md), [MODULES.md](../03-modules/MODULES.md).
- ~~Inspect `@testron/shared` top-level exports~~ — done, see [SHARED_PACKAGE.md](../02-architecture/SHARED_PACKAGE.md).
- ~~Trace an `EditAuditLog` writer~~ — found (`editKind: "activity"` in `leadWorkspace.ts`); `editKind: "follow_up"` writer still unlocated.
- ~~Read remaining `@testron/shared` internals~~ — done except the raw catalog data in `quotationSheetCatalog.ts`/`quotationHeadingOverrides.ts` (effects confirmed via call sites; full content not enumerated).
- ~~Read `quotationWizard.ts`, `pipelineValue.ts`, `followUp.ts`, `quotationOutcome.ts`, `quotationChanges.ts`, `copyQuotationLineItems.ts`, `expiringQuotations.ts`~~ — done, see [BUSINESS_RULES.md](../04-standards/BUSINESS_RULES.md).
- ~~Read `quotationDraft.ts`, `quotationWizardLayout.ts`, `quotationWizardSheetSave.ts`, `entity.ts`, `documents.ts`, `leadDuplicates.ts`, `publicEnquiries.ts` route, `enquiryNotifyEmail.ts`~~ — done, see [BUSINESS_RULES.md](../04-standards/BUSINESS_RULES.md), [MODULES.md](../03-modules/MODULES.md), [PUBLIC_ENQUIRIES.md](../03-modules/PUBLIC_ENQUIRIES.md).
- ~~Read PDF template assembly (`buildQuotationHtml.ts`, `context.ts`, `generateQuotationPdf.ts`)~~ — done, see [MODULES.md](../03-modules/MODULES.md#pdf-generation--verified). `measureTermsLayout.ts`/`htmlRenderer.ts`/`format.ts` internals and `quotationPdfDefaults.ts` still not individually read (low value — effects already confirmed via call sites).
- Remaining (low priority — mostly presentation/formatting detail, not business rules): `lib/products.ts`, `lib/leadImport.ts`/`leadOwnerReassign.ts`, the raw `quotationSheetCatalog.ts`/`quotationHeadingOverrides.ts`/`QUOTATION_HEADING_BINDINGS` content, `quotationWizardSteps.ts` internals, `quotationDefaults.ts`/`wizardTemplateDefaults.ts`, `worldCountries.ts`.
- Automated test suite review (read-only) — not started. This is the main remaining gap of real value: it would surface edge-case business rules not visible from route/lib code alone.
- Trace all writers of `EditAuditLog` to document exactly what is audited.
- ~~Review the 70+ backend test files (read-only)~~ — **corrected 2026-12-12 (CRM-01 correction round):** `find apps/api -name "*.test.*"` confirms only one test file exists in this workspace, `security-tests/entityIsolation.test.ts` (87 cases). No separate "70+ backend test files" exist here to review — this line most likely described files from the original pre-recovery production codebase, not anything recoverable in this workspace. See [IMPLEMENTATION_STATUS_REGISTER.md](IMPLEMENTATION_STATUS_REGISTER.md) Section D.
- **New (2026-12-12, CRM-01 correction round):** `DELETE /api/lead-workspace/:id/documents/:documentId` has no guard preventing deletion of a released quotation's PDF document (any `quotationRevision`-tagged `LeadDocument`) — found while verifying immutable-PDF retention for CRM_TARGET_ARCHITECTURE.md §8. Not fixed (discovery-only). Tracked as REQ-CRM-12.1 in [REQUIREMENTS_TRACEABILITY_MATRIX.md](REQUIREMENTS_TRACEABILITY_MATRIX.md), scheduled under roadmap phase CRM-P8.
- If approved: bring the compiled frontend bundle into the workspace and complete the local-run feasibility check ([FRONTEND_RECOVERY.md](../02-architecture/FRONTEND_RECOVERY.md)).

## Future development (post-discovery, future ERP/company-centric phase)
See [REQUIREMENTS_REGISTER.md](REQUIREMENTS_REGISTER.md) and [DEFERRED_REQUIREMENTS.md](DEFERRED_REQUIREMENTS.md) — not actioned here.

## Sprint FE-0.1 — Frontend Reconstruction Feasibility and Architecture Planning — DONE (2026-12-08)

No code written; no `apps/web` created; nothing committed. Two passes:

- **First pass (2026-12-08):** feasibility finding via bundle string inspection — the recovered compiled bundle (`reference/frontend/`) is compatible with the existing backend without rebuilding (relative API paths, cookie-based session, no explicit entity param). Initially framed serving the bundle as an unexecuted next step (a since-corrected error — see below).
- **Second pass (2026-12-08, "Sprint FE-0.1 Completion"):** corrected that error — review of local Git history confirmed serving the recovered bundle against the isolated backend was **already completed in Phase 1B**, commit `71c6bcb` ("Phase 1B: serve recovered frontend locally against isolated backend"), via `scripts/local-frontend-server.mjs` and `npm run local:recovered-frontend` (port 5173, backend on 3001), with working login/API connectivity/entity selection already verified then. [FRONTEND_RECOVERY.md](../02-architecture/FRONTEND_RECOVERY.md) corrected to match. **No new sprint was created to repeat this.** Completed the remaining FE-0.1 deliverables that were still outstanding: [FRONTEND_ARCHITECTURE_PLAN.md](../02-architecture/FRONTEND_ARCHITECTURE_PLAN.md) (page inventory, page-to-API mapping, tech stack, folder structure, component/API-client/state/form/routing/table/document/layout architecture, module roadmap, acceptance criteria) and [FRONTEND_PARALLEL_DEV.md](../02-architecture/FRONTEND_PARALLEL_DEV.md) (5173/5174 parallel-dev evaluation). Business-development module documentation completed separately: [FUTURE_MODULES.md](../03-modules/FUTURE_MODULES.md) (P0 CRM foundation, P1 quotation management, P2 ERP expansion — purpose/dependencies/sequence only, no implementation).

**ON HOLD (2026-12-08):** FE-0.2 and all subsequent frontend implementation are on hold until Sprint 0.2E/0.2F foundation verification is complete, per the project owner's 2026-12-08 reactivation decision. This documentation is retained unchanged in the meantime.

**Revised next steps, not yet approved or scheduled, and now on hold:**
- **FE-0.2+ (reconstruction):** build `apps/web` per [FRONTEND_ARCHITECTURE_PLAN.md](../02-architecture/FRONTEND_ARCHITECTURE_PLAN.md)'s module roadmap (section 13), staged shell/auth → dashboard → leads → quotations → products/entities/users/reports, each verified against the live isolated backend and against the recovered frontend (port 5173, kept unchanged) per that plan's acceptance criteria (section 14). The parallel 5173/5174 configuration in [FRONTEND_PARALLEL_DEV.md](../02-architecture/FRONTEND_PARALLEL_DEV.md) supports this once `apps/web` exists. All reconstructed frontend code must follow email-and-password-only authentication — no 2FA/MFA/OTP UI.
- **Business development planning:** scope now documented in [FUTURE_MODULES.md](../03-modules/FUTURE_MODULES.md); no module there is approved for implementation — detailed specs remain a separate, per-module approval.

### Known compatibility issue — recovered frontend's entity selector (closed into FE-0.3A, 2026-12-08)

Closed out of Sprint 0.2E.2/0.2E.2A (commit `4ef7dd8`): the recovered compiled frontend's entity-switcher component hides itself whenever `activeEntityId` is falsy — including the backend's new, correct "no entity currently selected, pick one explicitly" state introduced by that fix. **Not a defect in the backend fix** — the backend now correctly reports "nothing selected" instead of wrongly reporting an unselected entity as active; the gap is that the existing, unmodified recovered frontend has no UI for that state. **Accepted for local development**: logging out and back in resolves it (login now selects the first active granted entity directly). This workaround is **accepted subject to manual browser verification during Sprint 0.2F** — not yet performed; do not treat it as confirmed working in the browser until that verification happens.

**Mandatory requirement added to Sprint FE-0.3A** (new label, 2026-12-08 — no prior FE-0.3A scope existed before this): when `apps/web` is reconstructed, the entity selector must:
- Remain accessible/visible when no entity is currently selected (not hidden, as the recovered frontend's switcher is today).
- Display an appropriate entity-selection prompt in that state.
- Allow explicit selection of an available entity.
- Display an appropriate message when no entities are available at all.
- Resume normal application operation immediately after a successful selection.

This is a mandatory acceptance criterion for whichever FE-0.3+ step reconstructs the entity switcher, not a standalone sprint — recorded here for when FE-0.2+ is eventually approved to resume.

## REMOVED — optional two-factor authentication (withdrawn by project owner, 2026-12-08)

An earlier same-day backlog item proposing optional TOTP two-factor authentication (Google/Microsoft Authenticator) has been **withdrawn, not merely deferred**, by the project owner's final authentication decision: email and password is the only supported authentication method for the entire application, current and future modules. This item, and any 2FA/MFA/hardware-key/WebAuthn/passkey/OTP/biometric authentication proposal, must not be reintroduced into this backlog without a new, separate project-owner decision. See [REQUIREMENTS_REGISTER.md](REQUIREMENTS_REGISTER.md#authentication-requirements--superseded-project-owner-2026-12-08--email-and-password-only) for the full history.

## Entity architecture follow-ups (Sprint 0.1/0.1A, 2026-12-08)

- ~~Diagnose and correct local "No entity access configured" for the synthetic super_admin~~ — done and verified (P0-001 RESOLVED LOCALLY), see [ENTITY_MANAGEMENT.md](../03-modules/ENTITY_MANAGEMENT.md) and [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md).
- REQ-ENT-01 through REQ-ENT-09 (entity currency, numbering, tax, timezone, financial year, tab isolation, last-admin protection, access revocation, config audit) — recorded in [REQUIREMENTS_REGISTER.md](REQUIREMENTS_REGISTER.md), not scheduled.
- P0-R02 (cross-entity scoping verified by source reading only, not live black-box testing) — a follow-up pass with two real entity-scoped non-admin users is recommended before this is closed out.

## Sprint 0.2 follow-ups (2026-12-08)

- ~~P0-002 (deactivated entity still usable)~~ — **resolved locally, Sprint 0.2B (2026-12-08)**: see [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md#p0-002--resolved-locally-sprint-02b-2026-12-08). Local environment only, not deployed/verified in production.
- ~~P0-003 (combined last-admin/super_admin gap, carried over)~~ — **resolved locally, Sprint 0.2C (2026-12-08)**: see [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md#p0-003--resolved-locally-sprint-02c-2026-12-08). Local environment only, not deployed/verified in production.
- P0-004 (quotation-sheets preview not entity-grant-checked) — remains a known, uncorrected defect-reproduction test, deliberately untouched (out of Sprint 0.2B/0.2C scope).
- ~~Live execution of [ENTITY_ISOLATION_TEST_MATRIX.md](ENTITY_ISOLATION_TEST_MATRIX.md)~~ — done, Sprint 0.2A (2026-12-08): 29 test cases built and run twice (29/29 passing both runs). P0-002 and P0-004 runtime-confirmed; P0-R01 narrowly runtime-confirmed (session-level entity-change visibility only, not a confirmed wrong-entity transaction); P0-003 remains not runtime-tested.

## Sprint 0.2B follow-ups (2026-12-08)

- Manual browser verification of the corrected entity-switcher/dropdown behavior was not performed (all verification was through the isolated automated suite). `dev.local.sqlite` currently has only one synthetic user with a single entity grant, so there is no live multi-entity scenario to click through yet — worth doing once one exists.
- The `requireEntity` fallback behavior for a fully *revoked* grant (as opposed to a deactivated entity) was deliberately left unchanged in Sprint 0.2B. If the project owner wants that path to also never silently redirect a pending write to a different entity, that is separate, unscoped follow-up work.

## Sprint 0.2C — P0-003 live reproduction and fix (2026-12-08, done)

- ~~Build a true two-actor runtime reproduction of the combined last-admin/last-super_admin removal gap (P0-003)~~ — **done**. Live reproduction found the real gap is a concurrency (TOCTOU) race, not a reachable sequential two-step (the self-action and admin-cannot-manage-super_admin guards already block every sequential case). Fixed via an atomic conditional `UPDATE` in `lib/lastAdmin.ts`. Details: [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md#p0-003--resolved-locally-sprint-02c-2026-12-08).
- Manual browser verification of the P0-003 fix was not performed, for the same reason as Sprint 0.2B's: `dev.local.sqlite` has only one user, so there is no multi-admin scenario in it to exercise this against yet.
- **New, final-verification round:** P0-R04 — an actor's own authorization can go stale mid-request if a concurrent request revokes/demotes them after their own request was already authorized (architectural, app-wide, distinct from P0-003). Not approved for implementation; needs a project-owner decision on whether re-checking authorization immediately before every write is worth the scope expansion. See [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md#sprint-02c-final-verification-and-closure-2026-12-08) / [ENTITY_SECURITY_MODEL.md](../04-standards/ENTITY_SECURITY_MODEL.md#g-04-an-actors-own-authorization-can-go-stale-mid-request-same-pattern-as-g-03-found-during-sprint-02cs-final-verification).
- A narrow, pre-existing inconsistency in `PATCH /:id/active`: open-lead reassignment can commit even when the subsequent admin-tier guard then rejects the deactivation (only reachable inside the exact race window the fix already closes to one-success-one-rejection). Not fixed — reordering is a larger change than this sprint's scope; flagged for a possible dedicated follow-up.

## Sprint 0.2C.1 — Administrative Transaction Integrity — RESOLVED LOCALLY (2026-12-08)

Scope corrected during Sprint 0.2D's final verification (2026-12-08) to hold only the administrative-mutation-ordering items; the authorization-timing/session items were moved out to Sprint 0.2E (still not started, below). Implemented and verified:

- **Lead reassignment ordering** — `PATCH /:id/active` reassigned a deactivating admin's open leads *before* the atomic admin-tier guard ran, so a request the guard then rejected (the P0-003 race) could still leave its lead reassigned. Fixed by running the atomic `applyAdminTierChange` UPDATE and the lead reassignment inside one `prisma.$transaction`, with the reassignment only attempted after the atomic update succeeds — a rejection or a reassignment failure now rolls back both. See [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md#sprint-02c1--administrative-transaction-integrity--resolved-locally-sprint-02c1-2026-12-08).
- **Transaction rollback and business-data consistency** — covered by the same fix: the admin-tier update and the lead-ownership/activity-record mutations it may require now succeed or fail together, in one database transaction.
- **Preserved atomic administrator headcount protection** — the same single raw `UPDATE` statement is used, just issued via the transaction-scoped client (`tx.$executeRaw` instead of `prisma.$executeRaw`); the invariant itself is unchanged.

A reusable **transaction integrity standard**, generalizing this fix for future modules (Customer Master, quotation/order/inventory/finance), is recorded in [ENTITY_SECURITY_MODEL.md](../04-standards/ENTITY_SECURITY_MODEL.md#transaction-integrity-standard-recorded-sprint-02c1-2026-12-08) — not itself applied to any other existing route in this sprint.

## Sprint 0.2E — Entity Context and Authorization Consistency — REACTIVATED (2026-12-08)

Also corrected out of the original combined Sprint 0.2C.1 draft during Sprint 0.2D's final verification (2026-12-08). **Sprint 0.2E.1 (investigation) is complete, 2026-12-08** — see [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md#sprint-02e1--entity-context-and-authorization-investigation-2026-12-08). No application source was changed in 0.2E.1; 4 new isolated regression tests were added, documenting (not yet fixing) the findings below.

**Reactivated 2026-12-08:** the project owner has decided to complete Sprint 0.2E and Sprint 0.2F (defined below) **before** any frontend implementation (FE-0.2+) proceeds. FE-0.2+ is on hold accordingly; FE-0.1's completed architecture documentation is retained unchanged (see the FE-0.1 section above).

Proposed subdivision for the rest of Sprint 0.2E, not yet approved or scheduled:

- **0.2E.1 — Investigation and architecture planning.** Done.
- **0.2E.2 — Entity context and revoked-grant protection. Closed, commit `4ef7dd8`.** Reject explicitly on a revoked-grant fallback instead of silently substituting another granted entity; 0.2E.2A additionally fixed the display-consistency gap this surfaced. See [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md#sprint-02e2a--entity-display-consistency-implemented-2026-12-08-not-committed).
- **0.2E.3 + 0.2E.3A — Concurrent actor authorization and user-admin transaction integrity. Closed, committed `e1aab54`.** Re-validates the acting user's own authorization inside the same write transaction for the four prioritized sensitive mutations (user administration, entity administration, lead reassignment, quotation submission), reusing the Sprint 0.2C.1 transaction-integrity standard; closes the full originally-approved scope for `PATCH /api/users/:id` (role/active, reassignment, module-grant sync, entity-access sync, profile update all in one transaction). 82/82 regression tests passing (twice), TypeScript clean.
- **0.2E.4 — Cross-module integration verification. Done, 2026-12-08, not committed (verification-only, no application source changed).** Verified the combined behaviour of 0.2E.2/0.2E.2A/0.2E.3/0.2E.3A across every module in the stated verification scope, reusing existing coverage; added 4 focused tests for lead creation, the products module, the reminders module, and a dashboard/reports regression check, closing the only real gaps found (no prior coverage at all for lead creation, products, or reminders). 86/86 regression tests passing (twice), TypeScript clean, SQLite `PRAGMA integrity_check`/`foreign_key_check` both clean on the isolated test database, `dev.local.sqlite` re-confirmed unchanged. See [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md#sprint-02e4--cross-module-integration-verification-2026-12-08).
## Sprint 0.2F — Complete Foundation Regression and Application Acceptance Testing (automated verification done 2026-12-08, not committed; manual browser acceptance pending)

**Update (2026-12-08):** automated verification complete — full regression suite (87/87, 86 prior + 1 new quotation-revision fixture test), backend/shared TypeScript builds, SQLite integrity/foreign-key checks, and the original recovered test inventory review are all done. One pre-existing, already-documented coverage gap closed with synthetic fixture data (quotation revision creation, which needs a released quotation the seeded fixture didn't have). A manual browser acceptance checklist was prepared ([MANUAL_BROWSER_ACCEPTANCE_CHECKLIST.md](MANUAL_BROWSER_ACCEPTANCE_CHECKLIST.md)) but **not performed** — that step is the project owner's own action, not something this sprint can complete. Full detail: [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md#sprint-02f--complete-foundation-regression-and-application-acceptance-testing-automated-portion-2026-12-08).

Approved scope, per the project owner's 2026-12-08 instruction. Runs after Sprint 0.2E (0.2E.2 and, if approved, 0.2E.3/0.2E.4) is complete, as the final foundation-verification gate before FE-0.2+ frontend implementation is allowed to proceed. **Not executed yet** — defining its scope here is documentation only.

- Complete existing automated regression suite (full run, not a subset).
- Additional tests introduced during Sprint 0.2E (0.2E.1's 4 tests, plus whatever 0.2E.2/0.2E.3/0.2E.4 add).
- Backend TypeScript compilation (`tsc --noEmit`).
- Backend application build.
- Shared package (`@testron/shared`) build.
- Email and password login.
- Entity selection and switching.
- User management.
- Lead management.
- Quotation management.
- Products and masters.
- Dashboard and reports.
- Reminders and document management.
- Database integrity (isolated local SQLite, synthetic data only).
- Recovered frontend compatibility (`reference/frontend` served via `scripts/local-frontend-server.mjs`, unchanged).
- Manual browser acceptance testing (exercising the application through the recovered frontend, not automated).
- Git and documentation verification (working tree clean, docs consistent with actual code state).
- Development environment readiness (local setup still reproducible from `LOCAL_SETUP.md`).

No scope beyond this list is assumed. Detailed test plans/scripts for each bullet are not written here — that is Sprint 0.2F's own execution work, once approved to begin.

Findings as of Sprint 0.2E.1 (status corrected below against what 0.2E.2/0.2E.3 actually fixed — this list was not updated at the time those sprints landed):

- **P0-R01** — session-based `activeEntityId` shared across all browser tabs on one session cookie. Live-reproduced in 0.2E.1: a stale-tab form submission or update is **rejected**, not silently misapplied, by pre-existing record-level checks — no cross-entity write was produced. **Still outstanding** — not addressed by any later sprint. See [ENTITY_ISOLATION_TEST_MATRIX.md](ENTITY_ISOLATION_TEST_MATRIX.md#p0-r01--precise-scope-of-what-was-and-was-not-tested).
- **Revoked entity-grant fallback** — `requireEntity`'s fallback-to-another-granted-entity behavior for a fully *revoked* grant, deliberately left unchanged since Sprint 0.2B when this list was first written. **Resolved in Sprint 0.2E.2 (commit `4ef7dd8`)** — the fallback now rejects explicitly instead of silently substituting another granted entity; the resulting session-display inconsistency was also fixed, in the same commit's 0.2E.2A. Not outstanding.
- **P0-R04** — concurrent actor authorization: an actor's own privileges can be revoked by a concurrent request after their own request was already authorized; confirmed in 0.2E.1 as uniform across every route category reviewed. **Partially mitigated in Sprint 0.2E.3/0.2E.3A** — the acting user's authorization is now re-validated inside the same write transaction, immediately before the write, for the four highest-value mutations (user administration, entity administration, lead reassignment, quotation submission) only, not universally across every route. **Genuine simultaneous-request testing has not been verified anywhere in this project's test suite** — every test added for this finding (0.2E.1 through 0.2E.4) is sequential/deterministic by design, never a true concurrent-request reproduction.

Recommended long-term architecture (0.2E.1, not approved or scheduled): explicit per-request entity context, deferred until frontend reconstruction is separately approved — the recovered compiled frontend does not send an explicit entity parameter today, confirmed by inspection.

## Required before production deployment (not scheduled to a sprint)

- **Administrative audit-trail coverage** — there is no `EditAuditLog` (or other audit-trail) write anywhere in the `users` routes; administrative mutations (role changes, activation/deactivation) leave no audit record at all. Tracked here as a standalone pre-production requirement, separate from Sprint 0.2C.1/0.2E, per explicit instruction not to bundle it with either. Not implemented in Sprint 0.2D.

## Planned — Sprint 0.3: Entity Configuration Master (not started)

- **Database-driven entity resolution** — investigate and implement resolving entity codes throughout the application (quotation preview and any other call sites found during the investigation) against live database records, rather than the current hardcoded `uae`/`india` literals (`parsePreviewEntity`) and the static two-entity seed list (`ENTITY_SEED` in [lib/entity.ts](../../apps/api/src/lib/entity.ts)). Found not-yet-a-defect, but not scalable past two entities, during Sprint 0.2D's P0-004 fix (2026-12-08). See [TECHNICAL_DEBT.md](TECHNICAL_DEBT.md#confirmed--observed-sprint-02--entity-security-investigation). Not implemented in Sprint 0.2D; no scope or approach decided yet.

None of the items above are approved for implementation. No scope, approach, or priority among them has been decided.

## Sprint 0.2F — Final closure (2026-12-10)

Project owner authorized final closure, subject to final verification. 139/139 owner-confirmed
manual acceptance checks across 11 of 12 modules (Module 9, Reports and analytics, deferred to
P0-0.10); 87/87 automated regression passing twice; backend and shared builds clean; both
`dev.local.sqlite` and `security.test.sqlite` integrity/foreign-key-checked clean. Database path
reconciled: the runtime path is `apps/api/prisma/dev.local.sqlite`, not the bare
`apps/api/dev.local.sqlite` shorthand used in some earlier reports. No "Sales" role user exists in
`dev.local.sqlite` (2 users total, both `super_admin`) — see [SESSION_HANDOVER.md](SESSION_HANDOVER.md#sprint-02f--final-closure-2026-12-10)
for this discrepancy against the closure brief. `apps/api/uploads-local/` added to `.gitignore`
(was not previously excluded). Full detail: [SESSION_HANDOVER.md](SESSION_HANDOVER.md#sprint-02f--final-closure-2026-12-10).

Foundation accepted for continued local development, not certified production-ready. FE-0.2+
remains on hold; next approved activity is FE-0.1 final architecture review.

## FE-0.1 Final Architecture Review (2026-12-10) — planning only, no code

Completed the final frontend architecture review on top of the existing FE-0.1 plan (no
discovery repeated). Full detail: [FRONTEND_ARCHITECTURE_PLAN.md](../02-architecture/FRONTEND_ARCHITECTURE_PLAN.md#fe-01-final-architecture-review-2026-12-10--stack-versions-and-sprint-breakdown)
(stack versions, sprint-by-sprint deliverables FE-0.2 through FE-0.4, complexity estimates) and
[FRONTEND_PARALLEL_DEV.md](../02-architecture/FRONTEND_PARALLEL_DEV.md#session-cookie-sharing--confirmed-by-source-review-fe-01-final-review-2026-12-10)
(confirmed by source review, not assumption: the session cookie is **not** port-scoped — ports
5173/5174 on the same host share one session, same mechanism as the existing P0-R01 finding).
No dependency installed, no `apps/web` created, no backend/database change. FE-0.2 is the next
sprint awaiting project-owner approval to begin.

## FE-0.2 — Editable Frontend Foundation (2026-12-10, implemented, not committed)

Approved and implemented: `apps/web` (`@testron/web`) scaffold — Vite 7 + React 19 + TypeScript
5.9 + Tailwind CSS 4, React Router 7, TanStack Query 5, React Hook Form 7, TanStack Table 8,
Zod 3.x, Vitest 4 + RTL 16; exact resolved versions, directory structure, API client design,
and full validation results (87/87 backend, 15/15 frontend, clean typecheck/build) in
[SESSION_HANDOVER.md](SESSION_HANDOVER.md#fe-01-approval-checkpoint-and-fe-02--editable-frontend-foundation-2026-12-10)
and [LOCAL_SETUP.md](../05-operations/LOCAL_SETUP.md#fe-02--editable-frontend-foundation-2026-12-10).
Recharts, dnd-kit, ExcelJS, Framer Motion deferred to their respective future sprints, per
instruction — not installed. No backend/schema change, no seed execution, no recovered-frontend
file touched. **Not committed** — awaiting project-owner review.

**Carried-forward requirement — synthetic Sales user (unchanged from Sprint 0.2F):** no
Sales-role account exists in `dev.local.sqlite`. Explicitly **not created during FE-0.2** per
instruction. Must be created and verified **before FE-0.3C's role-specific acceptance
testing** — tracked here as a prerequisite for that sprint, not a general backlog item to pick
up whenever convenient.

## FE-0.2 closure (`b511df7`) and FE-0.3A — Shell, Authentication, Dashboard (2026-12-10, implemented, not committed)

FE-0.2 closed and committed after re-verification (TypeScript 5.9.3 confirmed compatible and
retained, not downgraded; foundation re-confirmed working). FE-0.3A implemented: login
(validation, show/hide password, API error display, session restore, protected routes,
forced-password-change flow), app shell (collapsible sidebar, breadcrumb, entity selector,
user menu, logout confirmation, light/dark theme), and the dashboard reconstructed against
the real `GET /api/dashboard` contract (no fabricated metrics). Only `@hookform/resolvers`
added as a new dependency. Full detail, exact test/build results, and the browser-verified
login/CSRF flow:
[SESSION_HANDOVER.md](SESSION_HANDOVER.md#fe-02-closure-and-fe-03a--application-shell-authentication-dashboard-2026-12-10).
Manual acceptance checklist prepared:
[FE_0_3A_MANUAL_ACCEPTANCE_CHECKLIST.md](FE_0_3A_MANUAL_ACCEPTANCE_CHECKLIST.md). **Not
committed** — awaiting project-owner manual acceptance and approval.

**Known limitation carried into FE-0.3A, not resolved:** dashboard pipeline-value figures are
shown without a currency symbol — the backend does not tie a single currency to an entity or
to that aggregate (each quotation carries its own `currency` field). No approved single-
currency/conversion policy exists to act on; inventing a label would be an unverified
assumption. Flag for a future sprint once the project owner decides a policy.

**Correction 03 (2026-12-10):** logo sizing reduced (sidebar ~190px→~142.5px, auth pages
64px→48px). **Detailed mobile/tablet responsive testing deferred to FE-0.4** — desktop/laptop
acceptance requirements remain in force for FE-0.3A; existing responsive CSS untouched.

**FE-DS.1 — shadcn/ui design-system research (2026-12-10, research only, no code written):**
owner selected official shadcn/ui (Dashboard 01 block as primary visual reference) as the
application-wide design system. Development sequence revised: **FE-DS.1–FE-DS.4 now precede
FE-0.3B.** Full findings, dependency recommendations, component migration inventory, dashboard
parity audit and decisions requiring approval:
[FRONTEND_ARCHITECTURE_PLAN.md](../02-architecture/FRONTEND_ARCHITECTURE_PLAN.md#fe-ds1-design-system-architecture-proposal-2026-12-10--research-only-not-implemented).
Summary: no backend dashboard-data gap exists (every requested metric is already in
`DashboardStats` and already consumed by `dashboard-page.tsx` — it's a presentation gap only);
recommend Radix UI primitives (not shadcn's new Base UI default) and a self-hosted Inter
Variable font; Sonner's React 19 support needs re-verification at install time. **Stopped for
owner approval — no dependency installed, no FE-DS.2 started.**

- **FE-DS.2A (2026-12-10, implemented, not committed):** foundation — `components.json`,
  design tokens, self-hosted Inter Variable, motion tokens, dev-only component demo. Installed
  `tw-animate-css`, `@fontsource-variable/inter`, `sonner` (React-19-compatible, verified
  against registry peer deps before install); React/TypeScript/Vite/Tailwind resolutions
  unchanged. 67/67 frontend tests, 87/87 backend, both DBs integrity-checked. Bundle: 151.81 KB
  gzip JS (target ≤200 KB), 27.30 KB CSS (target ≤45 KB), 48.26 KB font (target ≤100 KB) — all
  met. Full detail:
  [FRONTEND_ARCHITECTURE_PLAN.md](../02-architecture/FRONTEND_ARCHITECTURE_PLAN.md#fe-ds2a--shadcnui-foundation-implementation-2026-12-10).
  **Stopped for owner review — no component migrated, no shell/dashboard change, not
  committed.**
- **FE-DS.2A supplemental (2026-12-10, implemented, not committed):** Manrope Variable replaces
  Inter Variable (smaller files: 24.53 KB + 15.16 KB vs. Inter's 48.26 KB + 85.07 KB); named
  typography/surface/motion token system added; Motion for React evaluated and **not**
  installed (CSS tokens cover every current need at zero bundle cost; revisit only if a future
  drag-and-drop or shared-layout need arises, e.g. FE-0.3B's `LeadBoard`). Full detail:
  [FRONTEND_ARCHITECTURE_PLAN.md](../02-architecture/FRONTEND_ARCHITECTURE_PLAN.md#fe-ds2a-supplemental--manrope-typography-and-motion-enhancement-2026-12-10).
  **Stopped for owner visual acceptance — not committed.**
- **FE-DS.2A Independent Audit Corrections and Design Vision Validation (2026-12-10, implemented,
  not committed):** corrected dark-mode contrast (new tokens, ≥4.5:1 verified live both themes),
  motion terminology (`--motion-ease-spring` → `--motion-ease-decelerate` + a genuine
  `--motion-ease-overshoot`), production build isolation (re-verified with 2 dev pages + 4
  prototypes — zero leakage), typography/glyph claims (live browser verification; μ/µ framing
  corrected per reviewer instruction), and ran an accessibility pass within this session's
  tooling limits. Added `/dev/design-vision` with four working prototypes (premium dashboard,
  premium login, enterprise data workspace, refined interaction system) built from the owner's
  reference SVGs. Refined the extruder/gearbox illustrations. Built a dashboard field-by-field
  parity table. Full evidence: `Testron-ONE-Design-Vision-Validation.zip` (delivered to owner).
  **Stopped for reviewer approval — not committed.**
- FE-DS.2B: shared component migration (Sidebar, Button, Card, Badge, Breadcrumb, Avatar,
  Dropdown Menu, Dialog, Alert Dialog, Input, Label, Tooltip, Separator, Skeleton, Chart,
  Toast) — includes migrating `StatusBadge`/`EmptyState`/`LoadingState` to the corrected contrast
  tokens and new illustrations — **complete**, committed as `54aab36`.
- **FE-DS.2C (2026-12-11, implemented, not committed): premium authentication, grouped
  application shell, and restructured My Profile.** Independently reviewed and approved for
  visual direction; a follow-up closure round fixed a real isolation gap in the dev-only visual
  test harness (real `fetch`/localStorage/navigation are now structurally blocked, not just
  avoided by convention — see `SESSION_HANDOVER.md`'s "FE-DS.2C closure" section), fixed a
  dark-mode link/status-color contrast defect app-wide, added accessible `title` attributes to
  truncated header/entity text, and reconciled the evidence package. Regression: 88/88 frontend,
  87/87 backend. **Stopped for a local Git checkpoint — see the Decision Log for the commit.**
- **FE-DS.3 (2026-12-11, APPROVED FOR CLOSURE — round 3, 87/100 — and COMMITTED LOCALLY; see the Decision Log for the commit hash): interactive dashboard — KPI cards (open
  leads, overdue/due-today follow-ups, won/lost this month with month-on-month deltas, win rate
  with a genuine zero-vs-unavailable distinction), a lead-distribution doughnut chart (Recharts
  3.11.3 via a trimmed shadcn/ui Radix chart wrapper, `--chart-1..7` theme-aware tokens, all 7
  statuses in the legend including zero-count ones, `prefers-reduced-motion` respected for the
  chart's own entrance animation), a real open-leads preview table (plain text rows, no
  drill-down links — Leads stays Coming Soon this sprint), and preserved follow-ups/recent-activity
  cards.** Independently reviewed, round 1 (approved FE-DS.2C visual direction carried forward
  unchanged); **round 2 (2026-12-11, 85/100, conditionally approved)** made ten further
  corrections — pipeline/forecast totals are now WITHHELD entirely when currency consistency
  can't be confirmed (not shown as "approximate," which round 1 did); a second real chart bug
  (CSS variable scoping between the chart and its legend) found and fixed, alongside a larger
  centered-total doughnut and a realigned legend; KPI deltas now separate numeric direction from
  favorability (round 1's sign-flip on the lost-deal delta disguised a real increase as good
  news); recent activity/follow-ups show more of the backend's own fields (icon, creator,
  customer, Overdue/Due Today badges); `react-is` pinned via an `overrides` entry to match React
  exactly; and the dev-only visual harness is REMOVED from the router entirely, replaced by a
  separate, non-bundled fixture-preview entry with no global patching. **Round 3 (87/100,
  approved for closure)** made five final corrections: legend labels no longer truncate (wrap
  instead), the tooltip now shows the actual percentage, the pipeline-value card keeps both
  "Open pipeline value"/"Weighted forecast" labels visible with an "Unavailable" indicator each
  (not one combined withholding block), the `react-is` override is now scoped to `recharts`
  specifically (a package-wide override was found to bump an unrelated `pretty-format` dev
  dependency), and a stale comment describing `ChartContainer` as owning the chart's color
  variables was corrected. Final regression: 98/98 frontend, 87/87 backend.
  **Known limitation carried into the CRM restructuring sprint, not fixed here (no backend
  change authorized):** `pipelineValueReport.ts` sums `Quotation.grandTotal` across quotations
  without checking they share one currency — `Quotation.currency` is free text with no
  entity-level default (`quotationDefaults.ts` sets "USD" for one entity and "INR" for another),
  and the dashboard API returns no currency field at all for `openPipelineValue`/
  `weightedForecast`. (Also checked per round 2's request: the unordered `quotations: { take: 1
  }` selection is NOT a bug — `Quotation.leadId` is `@unique`, so a lead has at most one
  quotation row; see `P0_RISK_REGISTER.md`'s `P0-R05`.) **Committed locally — see the Decision
  Log for the commit hash. Stopped for FE-DS.4 authorization.**
- **FE-DS.4 (2026-12-11, FINAL INDEPENDENT ACCEPTANCE — accepted for continued local development,
  not production readiness — and COMMITTED LOCALLY; see the Decision Log for the commit hash):
  final design-system and integration verification** — visual consistency audit (no genuine
  inconsistency found, no redesign made), accessibility verification via the existing toolchain
  only (no new dependency installed), integrated functional verification via the existing
  automated suite, dashboard acceptance re-verified field-by-field against the backend contract,
  entity-isolation re-confirmed (query-key scoping plus the existing passing stale-data test, with
  a corrected, precise statement of what that scoping does and doesn't guarantee — see the design
  standard's §18), production performance measurements (login's own gzip JS ~179.5KB, under the
  200KB target; harness/fixture-preview confirmed excluded), and a new
  `docs/04-standards/FRONTEND_DESIGN_SYSTEM_STANDARD.md` implementation guide for future modules,
  through two independent review rounds (91/100 documentation review, then final acceptance at the
  application's existing 87/100 design score — the original 90/100 target was not independently
  demonstrated and is not claimed). Final regression: 98/98 frontend, 87/87 backend (185 total),
  matching the stated baseline exactly — no application code change was needed this sprint, only
  documentation. See `SESSION_HANDOVER.md`'s FE-DS.4 sections for full detail and every retained
  limitation (multi-currency `P0-R05`, the `P0-R01` shared-session cross-tab risk, per-slice chart
  keyboard nav, no live two-entity demonstration, no full WCAG audit, no full-resolution
  screenshots, and a newly observed narrow-viewport KPI-card overflow recorded for FE-0.4's own
  review) — none resolved or claimed resolved by this acceptance.
- FE-0.3B (Leads and Reminders) now follows FE-DS.4, using the accepted design system and its new
  implementation guide — not started, pending owner approval.

**Documents Management roadmap (verified 2026-12-10, FE-0.3A closure):** no dedicated
"Documents" navigation entry exists in `nav-config.ts`, and none is missing from FE-0.3A scope
— `@testron/shared`'s `APP_MODULES` has no standalone `documents` module to gate one on.
Document functionality is planned within its owning business modules instead: per-lead
attachments ship with **FE-0.3B** (Leads), quotation preview/export with **FE-0.3D**; a
**FE-0.3E** item ("Reports and documents") already recorded in
`FRONTEND_ARCHITECTURE_PLAN.md`'s sprint table adds centralized document viewing beyond
per-lead attachments, reusing the backend's existing document endpoints only — a full
standalone Document Management module redevelopment remains a separate, unapproved
future-module item, not something silently dropped from this frontend's roadmap. Not a
closure blocker.

**Correction 06 (2026-12-10):** fixed the shared `Dialog` component's confirmation-dialog
positioning (was top-left instead of centred — Tailwind Preflight's global margin reset broke
`<dialog>`'s native centering), its dark-mode overlay (was using an invertible color token that
flipped to near-white), and `DropdownMenu` leaving itself open behind whatever it triggered.
Fixed at the shared-component level, so every reusable confirmation dialog benefits going
forward, not just the logout one.

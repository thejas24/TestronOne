# P0 Risk Register

Started 2026-12-08 (Sprint 0.1 — Entity Architecture Investigation). Confirmed items are backed by source inspection or a read-only query against the local isolated database; potential items are flagged for awareness, not proven exploitable.

## Confirmed issues

| ID | Issue | Scope | Evidence |
|---|---|---|---|
| P0-001 | Local synthetic `super_admin` account has no `UserEntityAccess` rows, causing "No entity access configured" (403) on entity-scoped routes. | Local dev setup only — not a production/application defect. | `apps/api/scripts/seed-local-dev.ts` creates the user via raw `prisma.user.upsert`, bypassing `grantAllEntityAccess()` that `routes/users.ts`/`migratePromoteSuperAdmins.ts` normally call. See [ENTITY_MANAGEMENT.md](../03-modules/ENTITY_MANAGEMENT.md). |

## Potential risks (not confirmed exploitable)

| ID | Risk | Notes |
|---|---|---|
| P0-R01 | Session-based `activeEntityId` is shared across all browser tabs on the same session cookie. | Not tested as an exploit; flagged as a UX/behavior question for the project owner, not a security defect. |
| P0-R02 | Cross-entity record access and entity-scoping were verified by source reading only, not by live black-box testing (no requests were sent attempting to bypass `requireEntity`/`activeEntityId` scoping). | Recommend a follow-up pass with actual authenticated requests across two entities if/when two real entity-scoped users exist locally. |
| ~~P0-R03~~ | ~~Combined admin+super_admin last-user removal gap~~ | **Resolved locally, Sprint 0.2C** — see [P0-003 section](#p0-003--resolved-locally-sprint-02c-2026-12-08) below. |
| P0-R04 | **Identified during Sprint 0.2C's final verification, source-confirmed only.** An actor whose own role/active status is revoked by a *second, concurrent* request may still complete the administrative mutation their *first* request was already mid-flight on, because `requireAuth`/`requireRole` fetch and authorize the actor's identity exactly once, at the start of the request — not again immediately before the final write. | This is a distinct authorization-timing property, not the last-administrator headcount race (P0-003, now closed). It is architectural and app-wide — every route in this codebase authorizes once at request start, never re-checks immediately before its write — and is the same underlying pattern already documented as safe-by-self-correction for entity grants (see [ENTITY_SECURITY_MODEL.md](../04-standards/ENTITY_SECURITY_MODEL.md) G-03). **Not fixed in Sprint 0.2C** — fixing it for the `users` routes alone would be an unrelated, scope-expanding architectural change (re-checking authorization immediately before every write across the app), which Sprint 0.2C's instructions require approval for before expanding scope. Flagged here for the project owner's decision; no live reproduction attempted this pass. |
| P0-R05 | FE-DS.3's independent review raised, as a mandatory financial-correctness check, whether `pipelineValueReport()` (`apps/api/src/lib/pipelineValue.ts`) selects a lead's quotation with an unordered `take: 1` — i.e. whether which quotation row is picked is non-deterministic when a lead has more than one. **Verified NOT a bug**: `Quotation.leadId` is `@unique` in `schema.prisma` (line 228), so a lead has at most one `Quotation` row by database constraint — there is never more than one candidate for `take: 1` to choose between. Recorded here because the review asked for it to be checked and documented, not because a defect was found. | The real, separate, and still-open issue is the one `pipelineValue.ts` does not address at all: it sums `grandTotal` across every open lead's single quotation without checking they share one currency (`Quotation.currency` is free text, no entity-level default — see `quotationDefaults.ts`). The dashboard withholds the affected totals rather than showing an unverified sum (FE-DS.3, 2026-12-11); the underlying multi-currency aggregation question is carried into the planned CRM restructuring sprint, not fixed here (no backend change authorized this sprint). |

## P0-001 — RESOLVED LOCALLY (Sprint 0.1A, 2026-12-08)

Corrected: `seed-local-dev.ts` now calls the application's own `grantAllEntityAccess()`. Verified idempotent (two runs, no duplicate grants, password hash unchanged); full-column diff against a pre-correction backup confirmed `User`, `Entity`, `EntityCountry`, and `UserModuleGrant` unchanged, and row counts across all 18 tables matched except the intended `UserEntityAccess` change (0→2) and incidental `Session` churn (8→10) from the verification requests themselves. Login, entity switching, and dashboard confirmed working for both entities, including a manual browser check by the project owner. Full detail in [ENTITY_MANAGEMENT.md](../03-modules/ENTITY_MANAGEMENT.md#sprint-01a--correction-applied-and-verified-2026-12-08). Local-only; no application source authorization logic was changed; no super_admin bypass introduced.

## Sprint 0.2 — Entity Security and Data Isolation (2026-12-08)

Read-only code investigation. No test users, test records, database changes, or application-source changes were made in this pass. Full architecture detail: [ENTITY_SECURITY_MODEL.md](../04-standards/ENTITY_SECURITY_MODEL.md).

**Evidence-status distinction (applies to every row below):** "Confirmed (by source)" means the behaviour was traced directly in the application's own code and is not in question — it is not the same as a runtime-verified defect, since no live request was sent to reproduce it against running services or real test data. "Not Yet Tested (live)" explicitly marks that gap. None of P0-002, P0-003, or P0-004 has been reproduced live; all three are source-confirmed only, pending Sprint 0.2A's test matrix execution.

| Risk ID | Description | Affected files/functions | Current behaviour | Expected secure behaviour | Reproduction scenario | Business impact | Security impact | Severity | Evidence status | Recommended correction | Dependencies | Acceptance criteria | Regression tests required |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| P0-002 | Deactivated entities remain usable by existing grant-holders | `middleware/requireEntity.ts`, `routes/auth.ts` (`PATCH /entity`) | `requireEntity` and the entity-switch endpoint check only `UserEntityAccess` grants, never `Entity.active` | Switching to, or continuing to operate in, a deactivated entity should be blocked for all non-super_admin users (and arguably super_admin too, pending a product decision) | Deactivate an entity (via `/api/entities/:id`, blocked only while leads exist) that a user already holds a grant to; that user can still switch to it and act within it | Medium — stale access to a deliberately retired business entity could let records be created/modified under a legal entity the business no longer intends to operate | Medium — authorization gap, not a data leak between *different* legitimate users; limited to entities the user was already legitimately granted | Medium | Confirmed (by source) / Not Yet Tested (live) | Add an `Entity.active` check in `requireEntity` and in the entity-switch validation, alongside the existing grant check | None — isolated to two files | A deactivated entity cannot be selected as `activeEntityId` by any request, confirmed by a live test once Sprint 0.2A test users exist | Re-run full entity-switch and dashboard/leads/quotations smoke tests after the fix, for both an active and a just-deactivated entity |
| P0-003 | ~~Combined last-admin + last-super_admin removal gap~~ — **RESOLVED LOCALLY, Sprint 0.2C** (see dedicated section below; live reproduction found the real gap is a concurrency race, not a reachable sequential two-step) | `lib/lastAdmin.ts` (`applyAdminTierChange`, replacing the separate `wouldRemoveLastAdmin`/`wouldRemoveLastSuperAdmin` count-then-act pattern as the authoritative gate), `routes/users.ts` | Fixed: the invariant check and the role/active write now happen as one atomic SQL `UPDATE` | A combined, atomic check closes the race regardless of request interleaving | Two concurrent requests, each racing the other's count-check against the other's not-yet-committed write | Medium — could lock the org out of user/permission management entirely | Low-Medium — requires either a single actor firing two concurrent requests or two coordinated actors; not remotely exploitable by an outsider | Medium | **Confirmed (by runtime test)** — 20/20 reproduction attempts pre-fix | Done — atomic conditional `UPDATE` | None | Confirmed: concurrent attempts to reduce combined `admin`+`super_admin` active count to zero now resolve to exactly one success | Done — 2 concurrency regression cases, run 10 times total post-fix with 0 double-successes |
| P0-004 | Quotation-sheets `/preview` route accepts an arbitrary entity code via query param, not scoped to the caller's own entity grants | `routes/quotationSheets.ts:38` (`GET /preview`), `lib/previewQuotationSheetHtml.ts` (`buildReferenceQuotationPreviewHtml`) | `GET /preview?entity=<code>` is gated only by `requireModule("quotation_sheets")` (admin-tier module); it renders a **fixture/reference** quotation preview (not a real customer quotation) for whichever entity code is passed, with no check against `UserEntityAccess` | A user without a grant to an entity arguably shouldn't see that entity's branding/legal/bank-detail template text via this route either, even though it's fixture data | A UAE-only admin requests `/api/quotation-sheets/preview?entity=india` and receives India's reference template (legal name, bank details placeholder text, terms) | Low — content is fixture/reference data, not a real customer quotation or financial record | Low — branding/legal-text disclosure across entities for users who already hold the `quotation_sheets` module grant (an admin-tier capability); no customer or financial data exposed | Low | Confirmed (by source) | Add an entity-grant check (or restrict the `entity` param to the caller's own granted entities) alongside the existing module check | None | Requesting another entity's preview without a grant to it is rejected (403 or filtered to granted entities only) | Test: single-entity admin requests the other entity's preview, confirm rejection post-fix |

## Sprint 0.2A — Security Testing Foundation: live reproduction results (2026-12-08)

Isolated runtime test harness (`apps/api/security-tests/`, dedicated `security.test.sqlite`, in-process `supertest` against `createApp()`, 8 synthetic personas, 29 test cases). Executed twice (`npm run test:security -w @testron/api`), 29/29 passing both runs — repeatability demonstrated. All denial cases were followed by a direct Prisma query confirming no unauthorized database change occurred. No application source, `dev.local.sqlite`, or `apps/api/.env` was modified; both already-running local dev services remained up and unaffected throughout.

| Risk ID | Evidence status (updated) | Live result |
|---|---|---|
| P0-002 | **Confirmed (by runtime test)** | Deactivating the UAE entity, then switching an existing UAE grant-holder to it via `PATCH /api/auth/entity`, returned `200` and the user could still reach `/api/dashboard` in that entity — defect reproduced live, exactly as source-predicted. |
| P0-003 | **Not Yet Tested (live)** — unchanged | A true two-actor reproduction (one request reducing the last `super_admin`, a second independently reducing the last `admin`) needs two further dedicated personas not created in this pass, to avoid depleting this fixture set's own admin-tier headcount for other test cases. The code-level gap (`lib/lastAdmin.ts` — two independent counts, no combined check) was re-confirmed by source reading only. Recommend a dedicated follow-up test file. |
| P0-004 | **Confirmed (by runtime test)** | An admin persona explicitly granted the `quotation_sheets` module (a realistic Permissions-screen grant) but holding only a UAE `UserEntityAccess` row successfully fetched `GET /api/quotation-sheets/preview?entity=india` (`200`) — confirms the route checks only the module grant, never the caller's entity grants or `activeEntityId`, regardless of the `entity` query param. |
| P0-R01 | **Session-sharing behaviour confirmed by runtime test, narrowly** — reclassified from "potential risk" to a confirmed, current *behaviour* (not a confirmed security defect; see scope note) | A session cookie reused across two independent requests ("tab A" and "tab B") shared the same `activeEntityId` after tab A switched entities — tab B immediately saw the new entity with no action of its own. **Scope of what was actually tested:** only the shared entity-change-visibility itself, via one HTTP response field (`GET /api/auth/me`). **Not tested:** a stale form submission, an actual business record (`Lead`/`Quotation`/etc.) created or modified under the unintended entity, concurrent requests racing an in-flight entity switch, or any resulting database entity association — no business record was created or inspected in this reproduction. **Do not read this as "confirmed wrong-entity transactions are possible"** — that specific claim has no runtime evidence from this pass. Full precise scope: [ENTITY_ISOLATION_TEST_MATRIX.md](ENTITY_ISOLATION_TEST_MATRIX.md#p0-r01--precise-scope-of-what-was-and-was-not-tested). Matches REQ-ENT-06 (still pending a product decision on whether this should be per-tab). |

Additional runtime-confirmed-safe findings from this pass (new, not previously in this register):
- Fresh-query authorization re-confirmed live: revoking a user's only `UserEntityAccess` row mid-session (no logout) caused their very next request to receive `403 "No entity access configured"`, with no session invalidation needed — matches the source-level "fresh query every request" finding from Sprint 0.2.
- CSRF enforcement confirmed live: a state-changing request with no `X-CSRF-Token` header is rejected (`403`); the same request with a valid token succeeds.
- Cross-entity lead/document/quotation-changes access confirmed live as `404` (not `403`), matching the no-existence-disclosure pattern documented in Sprint 0.2.
- `sales` role confirmed live to have no default grant to the `reports` module and is blocked (`403`) from `/api/reports` entirely — a stricter outcome than the admin-only `edit-audit` sub-route alone would suggest.

Full test file: [entityIsolation.test.ts](../../apps/api/security-tests/entityIsolation.test.ts) (not committed to git without further approval, per Sprint 0.2A instructions — see [SESSION_HANDOVER.md](SESSION_HANDOVER.md)).

**DB-C03 closure note (2026-12-13), does not resolve P0-R01:** DB-C03's targeted closure added
environment-specific session-cookie *namespacing* (`testron.sid.<environment-id>`), so two
different local/verification environments sharing the browser's `localhost` cookie jar cannot
read or overwrite each other's session cookie. This is a separate concern from P0-R01, which is
about two tabs *within the same environment* sharing one session's `activeEntityId` — namespacing
by environment does nothing to change that per-tab sharing. P0-R01 remains open and unchanged.

**DB-C04 Final Architecture Resolution note (2026-12-13):** `deriveSessionCookieName(environmentId)`
is unchanged by this round. DB-C03 itself now authorizes through a RUN_SCOPED environment
(`H-RUNSCOPED`) instead of the previous fixed environment `H`, but `environmentId` is still the
same real, validated identity either way — the cookie-namespacing property above and P0-R01's own
open status are both unaffected by which policy type established that identity.

## P0-002 — RESOLVED LOCALLY (Sprint 0.2B, 2026-12-08)

**Scope limited exclusively to P0-002**, per instruction. P0-003, P0-004, and P0-R01 were explicitly not touched this sprint; P0-004 remains a live defect-reproduction test, P0-003 and P0-R01 remain outstanding.

**Root cause:** `requireEntity` ([middleware/requireEntity.ts](../../apps/api/src/middleware/requireEntity.ts)) queried only `UserEntityAccess`, never joining `Entity.active`; `PATCH /api/auth/entity` ([routes/auth.ts](../../apps/api/src/routes/auth.ts)) validated the requested entity ID only against the caller's grants, never against `Entity.active`; and `toSessionUser` ([lib/sessionUser.ts](../../apps/api/src/lib/sessionUser.ts)) built the entity-switcher list and picked the default `activeEntityId` from all granted entities regardless of whether they were active. None of the three paths distinguished "the entity itself is operationally retired" from "the user holds a grant to it."

**Fix (all three files, minimal, no schema change):**
- `requireEntity`: now computes `activeGrantedIds` (grants where `entity.active`) separately from `grantedIds` (all grants). If zero active grants remain, 403 `"No entity access configured"` (unchanged wording, now also covers "all your grants are to inactive entities"). If the session's current `activeEntityId` is still granted but the entity is now inactive, 403 `"This entity is no longer active. Select another entity to continue."` — **no silent fallback to a different entity for an in-flight session**. The pre-existing fallback-to-another-granted-entity behavior for a *fully revoked* grant (not an inactive entity) is unchanged, since that was out of this sprint's scope.
- `PATCH /api/auth/entity`: now rejects with a field error (403, `"This entity is not currently active."`) when the requested entity's grant exists but `Entity.active` is false — applies to every role, including `super_admin`.
- `toSessionUser`: `mapEntityAccess` now filters out inactive entities before building the switcher list; default `activeEntityId` selection is computed from that filtered list, so an inactive entity is never the default even when it has the lowest id.

**Before/after:** before the fix, a grant-holder could switch into, and continue operating in, a deactivated entity indefinitely (the original P0-002 finding). After the fix: switching is denied; an already-active session is denied on its very next request once the entity goes inactive; `super_admin` is denied identically; default selection skips inactive entities; reactivation restores access; existing grants, leads, quotations, and documents are untouched by deactivation/reactivation (deletion was never part of the deactivate/reactivate flow and remains unchanged).

**Test-first evidence:** the three source files were temporarily reverted (`git stash`, test file excluded) and the full suite re-run. 7 of the new/updated P0-002 regression cases failed exactly as predicted (actual `200`, expected `403`); the pre-existing 29 cases all still passed, confirming the failures were the defect itself, not a fixture or configuration error. The fix was restored and the suite re-run.

**Test results:** 36 total cases (29 from Sprint 0.2A + 7 new/updated for Sprint 0.2B), **36 passed, 0 failed, 0 blocked**, run twice in direct succession — **36/36 both runs**, repeatability demonstrated. No `dev.local.sqlite`, `.env`, or other application file outside the three listed was touched. `tsc --noEmit` passes with no new errors.

**Remaining risks/limitations:** this closes P0-002 only in this local, isolated development environment — it has **not** been deployed to or verified against any production system, and no such claim is made. The `requireEntity` fallback behavior for a *fully revoked* (as opposed to deactivated-entity) grant was deliberately left unchanged, matching the sprint's scope limit; if the project owner later decides that behavior should also never silently redirect a pending write, that is separate, unscoped follow-up work. P0-003, P0-004, and P0-R01 are unaffected and remain exactly as previously classified.

**Manual browser verification:** not performed as part of this sprint (all verification was through the isolated automated test suite, per instruction to reuse the existing isolated infrastructure and avoid touching `dev.local.sqlite`). If the project owner wants to see the corrected entity-switcher behavior in the actual browser against `dev.local.sqlite`, that would need its own manual check — the local dev database currently has only the single synthetic super_admin and no second entity grant scenario to exercise it against.

## P0-003 — RESOLVED LOCALLY (Sprint 0.2C, 2026-12-08)

**Scope limited exclusively to P0-003**, per instruction. P0-004 and P0-R01 were explicitly not touched this sprint; P0-004 remains a live defect-reproduction test, P0-R01 remains outstanding.

**Root cause:** `lib/lastAdmin.ts`'s `wouldRemoveLastAdmin`/`wouldRemoveLastSuperAdmin` each performed a plain `prisma.user.count()` read, separately from the later `prisma.user.update()` that actually changed the row — a classic check-then-act (TOCTOU) pattern with no atomicity between the two. Two concurrent requests could each run their count query before either request's update committed, both observe a count that still satisfied the "more than one active" condition, and both proceed to update — leaving the final active count at zero for that role.

**Business-rule investigation (source review before any runtime test):** the originally-documented gap description — "two sequential, individually valid requests, one per role" — does not describe an HTTP-reachable scenario in this application. Two separate, pre-existing guards already prevent it: (a) a user can never act on their own account (self-deactivation/self-role-change is blocked unconditionally, independent of headcount), and (b) an `admin`-role actor can never manage a `super_admin`-role target at all (`adminCannotManageSuperAdmin`). Together these mean that once a role's active headcount reaches exactly 1, there is no longer any eligible actor who could even attempt a *further* sequential reduction of that same role — the existing single-role count check already blocks every sequential case reachable through the API. The gap that remains, and that live reproduction confirmed, is narrower: a genuine **concurrency race**, reachable only when two requests' count-read-then-write pairs interleave.

**Runtime reproduction:** built two additional personas (`raceAdmin`, a third `admin` with no owned leads; `secondSuperAdmin`, a second `super_admin`) so the admin-tier and super_admin-tier pools could each be pinned to exactly 2 active members without disturbing the personas other test cases depend on. Fired two concurrent `PATCH /api/users/:id/active` requests at both members of each pool (pre-fetching a single CSRF token before dispatch — refreshing it per-call on a shared agent is itself a race that would mask the real one under test). Against the unfixed code: **20/20 attempts reproduced the prohibited final state** (`[200, 200]` — both requests succeeded, leaving 0 active members of that role). This is a genuine runtime confirmation, not a source-level inference: the actual database state after each attempt showed the admin-tier headcount at zero.

**Fix (2 files, minimal, no schema change, no new dependency):**
- [`lib/lastAdmin.ts`](../../apps/api/src/lib/lastAdmin.ts): new `applyAdminTierChange(id, nextRole, nextActive)` performs the invariant check and the role/active write as **one atomic SQL `UPDATE`** — the `WHERE` clause's subquery (counting *other* active admin-tier users, excluding the target row) and the write happen inside a single statement, so SQLite's single-writer lock makes the two inseparable regardless of how two requests' `await` points interleave. Returns whether the row was actually updated; the caller treats this as the authoritative decision, not the earlier advisory pre-check.
- [`routes/users.ts`](../../apps/api/src/routes/users.ts): both `PATCH /:id/active` and `PATCH /:id` keep their existing pre-checks (fast, friendly error messages in the common case) but now call `applyAdminTierChange` as the actual gate before proceeding with lead reassignment / module sync / the remaining field updates. If the atomic update reports it was blocked, the request is rejected with the same existing error messages (`"Cannot remove the last active admin."` / `"Cannot remove the last active Super Admin."`), determined deterministically from the target's own role (unambiguous, since a user has exactly one role).

**Before/after:** before the fix, two concurrent requests reducing the last two members of either admin-tier role could both succeed, zeroing that role's headcount. After the fix: exactly one request in such a pair succeeds, the other is rejected, and the role's active headcount never drops below 1 — confirmed over 10 total race attempts across the initial run plus 5 additional standalone re-runs, with zero double-successes. Sequential removal, role demotion, and the (deliberately not implemented) deletion path are all covered by the atomic path identically. Existing role/entity authorization (self-action block, admin-cannot-manage-super_admin) is unchanged and re-confirmed by a dedicated regression case.

**Test-first evidence:** the two changed source files were reverted (`git stash`, test file excluded) and the suite re-run. The 2 new concurrency-reproduction cases failed exactly as predicted (`[200, 200]` instead of one success/one rejection); the other 42 cases (including the 7 new non-concurrency P0-003 regression cases, which exercise paths the original sequential checks already protected) passed unaffected — confirming the 2 failures were the defect itself, not a fixture or configuration error. The fix was restored and the suite re-run.

**Test results:** 44 total cases — the single pre-existing P0-003 placeholder case (which made no combined-removal assertion at all) was replaced with 9 real cases (2 live concurrency reproductions + 7 regression/preservation cases), a net change of +8 over the prior 36-case total (36 − 1 + 9 = 44). **44 passed, 0 failed, 0 blocked**, run twice in direct succession — **44/44 both runs** — plus 5 additional standalone re-runs of just the 2 race cases (10 total race attempts post-fix, 0 double-successes). No `dev.local.sqlite`, `.env`, or schema/dependency file was touched. `tsc --noEmit` passes with no new errors.

**Remaining risks/limitations:** this closes P0-003 only in this local, isolated development environment — it has **not** been deployed to or verified against any production system, and no such claim is made. The fix addresses exactly the race between the invariant check and the role/active write; it does not add any new business rule (no deletion support was added, no new administrative tier was introduced). P0-004 and P0-R01 are unaffected and remain exactly as previously classified.

**Manual browser verification:** not performed (all verification was through the isolated automated test suite, to avoid touching `dev.local.sqlite` or the running services beyond the unavoidable `tsx watch` auto-restart). `dev.local.sqlite` currently has only one user, so there is no multi-admin scenario in it to exercise this fix against in the browser.

## Sprint 0.2C Final Verification and Closure (2026-12-08)

**1. Atomic SQL security review:** `applyAdminTierChange` ([lib/lastAdmin.ts](../../apps/api/src/lib/lastAdmin.ts)) uses only `prisma.$executeRaw` (the tagged-template, auto-parameterized API) — never `$executeRawUnsafe` or string concatenation; every interpolated value (`id`, `nextRole`, the converted `nextActiveInt`) is bound as a parameter, not inlined into the SQL text. The invariant check (the `WHERE`-clause subqueries) and the write happen inside the one `UPDATE` statement. The affected-row count (`0` or `1`, since `WHERE "id" = ${id}` is a primary-key equality) is interpreted correctly as `changed > 0`. A rejected (0-row) update produces a controlled `fieldError` response (400) in both call sites, never an unhandled state. No retry or fallback logic exists anywhere in this path — there is nothing that could bypass the invariant on a retry, because there is no retry. SQLite contention: `ensurePrismaReady()` already sets `PRAGMA busy_timeout = 5000`, so a genuinely contended write waits up to 5s before SQLite would raise `SQLITE_BUSY`, rather than failing immediately; if that timeout were ever exceeded, the thrown error would propagate to the same global `errorHandler` middleware every other `await prisma...` call in this codebase already relies on (returns a safe 500, no crash, no partial state — SQLite statement execution is atomic by construction, so a failed `UPDATE` makes no partial change). This reliance on the app's existing, pre-existing error-handling pattern (not introduced by this fix) is a known, systemic property of the whole codebase (Express 4 does not auto-forward async rejections; this app has no `express-async-errors`/wrapper), out of scope to change here.

**2. Administrative mutation coverage:** account deactivation, role demotion, concurrent deactivation, concurrent demotion, and mixed concurrent deactivation+demotion are now all covered by dedicated regression tests (cases 23, 23c (demotion, sequential — see note below), 23j (demotion race), 23k (mixed race) — see [ENTITY_ISOLATION_TEST_MATRIX.md](ENTITY_ISOLATION_TEST_MATRIX.md)). Confirmed (again) that no `DELETE` route exists for users. Self-action restrictions and admin-vs-super_admin authorization are unchanged and re-confirmed by existing regression cases (23g and the self-action checks in the base route code, untouched by this fix). No new administrative business rule was introduced.

**3. Concurrent actor authorization — a separate finding, documented, not fixed:** investigated whether an actor whose own privileges are revoked mid-request could still complete an unauthorized mutation. Found this is real but **distinct** from the P0-003 headcount race: `requireAuth`/`requireRole` authorize the actor once, at the very start of the request, via a fresh DB read — not again immediately before the final write. If a second, concurrent request revokes/demotes that actor between those two points, the first request's already-granted authorization is not re-checked and the mutation proceeds. This is the same underlying "fresh-check-once-per-request, not per-write" pattern already documented safe-by-self-correction for entity grants in [ENTITY_SECURITY_MODEL.md](../04-standards/ENTITY_SECURITY_MODEL.md) (G-03) — architectural, app-wide, and **not introduced by the P0-003 fix**. Recorded as **P0-R04** in the Potential Risks table above. **Not fixed this sprint** — closing it would mean re-checking authorization immediately before every write across the application, a scope expansion this sprint's instructions require approval for before attempting. No live reproduction was attempted; this is a source-level finding, explicitly marked as such.

**4. Audit and session integrity:** this codebase has no `EditAuditLog` (or other audit-trail) writes anywhere in the `users` routes, before or after this fix — so "retains existing audit behaviour" and "no misleading success audit records" are trivially satisfied (there is no audit behaviour to preserve or corrupt). Session invalidation (`invalidateUserSessions`) is called only after `applyAdminTierChange` reports `applied === true`, in both routes — a denied mutation never reaches it, confirmed by the existing regression case checking the target's session/state is untouched after a denial. **One narrow, pre-existing inconsistency identified (not a regression):** in `PATCH /:id/active`, open-lead reassignment happens *before* the atomic admin-tier guard; if the atomic guard is the one that blocks a request (only reachable via the same concurrency race this fix closes), that request's lead reassignment would already have been committed even though the deactivation itself was then rejected. This existed in the original code too (same ordering), is reachable only inside the exact race window this fix already closes to one-success-one-rejection, and does not touch user role/active state — reordering it is a larger behavioral change than "the smallest necessary correction for P0-003" calls for, so it is documented here, not fixed, pending the project owner's view on whether it is worth a dedicated follow-up.

**5. Regression test reconciliation:** the single pre-existing P0-003 placeholder case (made no combined-removal assertion at all) was **replaced**, not merely added to, bringing the P0-003 section from 1 case to 9 (2 original concurrency reproductions + 7 regression cases), plus 2 additional concurrency variants added in this review round (role-demotion race, mixed deactivation+demotion race) for item 2's explicit coverage request — 11 cases in the P0-003 section total. Net change over the Sprint 0.2B 36-case baseline: 36 − 1 + 11 = **46**. `npm run test:security -w @testron/api` run twice in this review: **46/46 passing both runs**, plus 3 additional standalone re-runs of just the 4 race cases (12 more race attempts, 0 double-successes) on top of the 10 from the original pass, for 22 total race attempts post-fix with zero failures.

**6. Database and environment verification:** all state-changing tests ran only against `security.test.sqlite`. `dev.local.sqlite` re-queried: 1 user (`super_admin`, active), both entities (`uae`, `india`) active, 2 `UserEntityAccess` grants — unchanged throughout this review. Both dev services confirmed operational and localhost-bound (`127.0.0.1:3001` → 401, `127.0.0.1:5173` → 200; backend PID changed again via `tsx watch`'s normal auto-restart from this round's additional test-file edits — no manual restart). No production access at any point. `git stash list` empty both before and after this review's additional stash/pop cycle for the 2 new race variants' test-first verification.

## P0-004 — RESOLVED LOCALLY (Sprint 0.2D, 2026-12-08)

**Root cause:** `GET /api/quotation-sheets/preview` ([routes/quotationSheets.ts](../../apps/api/src/routes/quotationSheets.ts)) authorized the request on the `quotation_sheets` module grant alone (via `requireModule`). The route accepts an explicit `entity` query parameter independent of the caller's session `activeEntityId`, but never checked whether the caller held a per-entity access grant for the *requested* entity, nor whether that entity was active. A user with `quotation_sheets` and only a UAE entity grant could fetch the India preview (and vice versa) by passing `?entity=india`.

**Fix:** added, after the existing `requireModule` check and the existing `parsePreviewEntity` validation: (1) a fresh `prisma.userEntityAccess.findUnique` grant check for the specific requested entity (not the cached entity object, not the session's active entity) — no grant → 403 `"Forbidden"`; (2) a fresh `prisma.entity.findUnique` read of the live `active` flag — inactive → 403 `"This entity is not currently active."`, no silent fallback to another entity. `super_admin` receives no bypass code path — it is authorized by the same grant query, which it satisfies because `grantAllEntityAccess` grants it every entity at creation.

**Implementation note (bug caught by self-verification, not reported as a residual risk):** the first version of the active-status check used the in-memory `entitiesByCode` cache ([lib/entity.ts](../../apps/api/src/lib/entity.ts)) rather than a fresh DB read; that cache is populated once at boot/test-`beforeAll` and is never refreshed on `Entity.active` changes made afterward. The "deactivated entity" regression test (which deactivates the entity with a direct `prisma.entity.update` mid-test) caught this: the route returned 200 instead of 403. Replaced with a fresh `prisma.entity.findUnique({ select: { active: true } })` read, keeping the cache only for the static `code → id` mapping. This is the same "fresh query every request" principle already applied in `requireAuth`/`requireEntity` — recorded here as a worked example, not as an open risk.

**Regression evidence:** 12 cases added/replacing the single prior P0-004 defect-reproduction case (see [ENTITY_ISOLATION_TEST_MATRIX.md](ENTITY_ISOLATION_TEST_MATRIX.md)), covering both cross-entity directions, both-grants access, the module-grant-without-entity-grant case, deactivated-entity rejection, revoked-grant rejection, invalid entity code, unauthenticated request, and no-business-data-change-on-denial. Test-first run against the unfixed route (`git stash push -- apps/api/src/routes/quotationSheets.ts`) reproduced exactly 5 genuine failures (all `expected 403, got 200`); stash popped, fix restored, full suite run twice post-fix: **57/57 passing both runs**. `dev.local.sqlite` and both dev services confirmed unaffected (scratch `dbcheck5.cjs`, deleted after use).

**Scope held:** no change to `previewQuotationSheetHtml.ts`'s template rendering, fixture data, PDF layout, numbering, or pricing — only the authorization gate in the route handler changed.

## Sprint 0.2C.1 — Administrative Transaction Integrity — RESOLVED LOCALLY (2026-12-08)

**Root cause:** `PATCH /api/users/:id/active` ([routes/users.ts](../../apps/api/src/routes/users.ts)) reassigned a deactivating admin's open leads (`reassignOpenLeads`) *before* calling `applyAdminTierChange`, the atomic SQL `UPDATE` that enforces the P0-003 last-admin/last-super_admin invariant. Within the exact concurrency race window the P0-003 fix already closes to one-success-one-rejection, the *rejected* request's lead reassignment had already committed — even though the deactivation itself was then refused. **Runtime-confirmed**: a new test (reusing the existing P0-003 concurrent-deactivation race fixture, both targets holding an open lead) reproduced this against the unfixed code — the rejected request's lead ownerId changed despite its `400` response.

**Fix:** `applyAdminTierChange` ([lib/lastAdmin.ts](../../apps/api/src/lib/lastAdmin.ts)), `reassignOpenLeads`/`countOpenLeadsForOwner` ([lib/leadOwnerReassign.ts](../../apps/api/src/lib/leadOwnerReassign.ts)), `findOwnerCandidate` ([lib/leadAccess.ts](../../apps/api/src/lib/leadAccess.ts)) and `recordActivity` ([lib/leadStatus.ts](../../apps/api/src/lib/leadStatus.ts)) now all accept an optional transaction-scoped Prisma client (defaulting to the global client, so every other call site is unaffected). `PATCH /:id/active` wraps the atomic admin-tier `UPDATE` and the lead reassignment it may require in one `prisma.$transaction`: the atomic `UPDATE` runs first (same single raw-SQL statement as before, same invariant, unweakened — just issued via `tx.$executeRaw`); if it reports no row changed, the handler throws, rolling back the transaction before any lead mutation is attempted; if the subsequent lead reassignment itself fails (e.g. an invalid new-owner candidate), that error also rolls back the already-applied admin-tier change, so the target is never left deactivated with its leads unmoved and unexplained. Session invalidation remains outside the transaction, still gated on the transaction's overall success, matching existing behaviour.

**Comparison with `PATCH /:id` (role-change route):** that route already called `applyAdminTierChange` *before* its own lead-reassignment step (gated on the atomic update's result), so it did not share this ordering defect — confirmed by reading, not independently reproduced, since no live defect was expected there.

**Business rules preserved, unchanged:** self-action restrictions, Admin-vs-Super-Admin authorization, the reassignment-target validation rule (must be an active admin/sales user with access to every affected entity), and session-invalidation-only-after-success. No new lead-ownership or reassignment business rule was introduced.

**Regression tests:** 3 new cases added to `entityIsolation.test.ts` section 10 — a live reproduction (rejected concurrent deactivation must not reassign its lead), a legitimate-deactivation regression (successful case still reassigns as before), and an unexpected-reassignment-failure rollback case. The third was strengthened during final verification to explicitly confirm it exercises a genuine mid-transaction rollback (the admin-tier `UPDATE` would otherwise have applied — `activeAdminCount() >= 2` at the point of the request — before the paired reassignment throws), and to additionally assert no orphaned `Activity` record survives the rollback; it uses only a safe, ordinary application-level failure mode (an existing new-owner validation rule), not a production-only test hook. Additionally, 3 **pre-existing** Sprint 0.2C race tests were found, during this investigation, to mutate `ctx.leadIds.uae`/`ctx.leadIds.india` ownership as a side effect of a deactivation they did not previously restore in their `finally` blocks — fixed by adding a shared `restoreFixtureLeadOwners()` helper, called from all three, added strictly after each test's own assertions so no existing assertion was weakened or short-circuited. This was a pre-existing test-hygiene gap (not a defect in application code) that the new coverage surfaced. Test-first run against the unfixed route reproduced exactly 1 genuine failure (the live-reproduction case); fix restored; full suite run twice: **60/60 passing both runs** (0 failed, 0 blocked), plus 5 additional standalone re-runs of the 8 race/reproduction/rollback cases together (40 attempts, 0 failures). `npx tsc -p tsconfig.json --noEmit` clean.

**Session integrity:** `invalidateUserSessions` is called only after the transaction's `try` block completes without throwing — every rejection/rollback path returns from the `catch` block before reaching it, so a rejected or rolled-back deactivation never invalidates sessions, and a successful one is invalidated exactly as before this fix. **Known, pre-existing, undocumented-until-now limitation:** this codebase has no `express-async-errors`-style wrapper (noted previously for Sprint 0.2C's error-handling review), so if `invalidateUserSessions` itself were to throw after a successful commit, that rejection would not be caught by any route-level handler — a systemic property of the whole codebase, not introduced by this fix, and out of this sprint's scope to change.

**Transaction integrity verification:** confirmed by code review that every write inside the new `prisma.$transaction` — the admin-tier `UPDATE`, the lead `updateMany`, the new-owner validation read, and the `Activity` creation — is issued against the `tx` client passed explicitly through `applyAdminTierChange`, `reassignOpenLeads`, `findOwnerCandidate`, and `recordActivity`; none falls back to the global `prisma` client within this path. Every other existing call site of these four functions (in `documents.ts`, `followUp.ts`, `leadReports.ts`, `routes/leads.ts`, `routes/publicEnquiries.ts`) omits the new client parameter and is therefore unaffected, confirmed by inspection. The atomic invariant's raw SQL is unchanged — same parameterized tagged-template statement, now issued via `tx.$executeRaw` instead of `prisma.$executeRaw`.

A reusable **transaction integrity standard**, generalizing this fix's pattern for future modules, is recorded in [ENTITY_SECURITY_MODEL.md](../04-standards/ENTITY_SECURITY_MODEL.md#transaction-integrity-standard-recorded-sprint-02c1-2026-12-08).

## Sprint 0.2E.1 — Entity Context and Authorization Investigation (2026-12-08)

**Investigation only — no application source was modified. No commit was made.** New isolated regression tests were added (4 new cases, 64/64 total passing); documentation was updated; no implementation.

**P0-R01 — shared `activeEntityId`, runtime-confirmed scope:**
- `req.session.activeEntityId` is the sole source of per-request entity context; `PATCH /api/auth/entity` ([routes/auth.ts](../../apps/api/src/routes/auth.ts)) validates the grant and active status fresh, sets it, and explicitly `await`s `req.session.save()` before responding — so a second request sharing the same session cookie sees the new value as soon as it is persisted.
- **Live-reproduced (new cases 25b/25c):** a lead-create request prepared for UAE but submitted after the shared session switched to India is **rejected** (`400`, country/entity mismatch) — not silently created under either entity. An update to an existing UAE lead, attempted after the same switch, is **rejected** (`404`) because `loadAccessibleLead` scopes by the *current* request's resolved `activeEntityId`, not a session-wide trust decision.
- **Root cause of why this is safe despite the shared session:** neither finding is itself a fix for P0-R01 — they are pre-existing, independently-motivated checks (the lead-create country/entity cross-check in `routes/leads.ts`, and the "no cross-entity disclosure" 404 pattern in `loadAccessibleLead`/`assertQuotationLeadAccess`) that happen to also close the specific stale-tab scenarios tested here. Quotation mutations inherit the same protection via their parent lead's `entityId` check. Lead/quotation numbering is global per calendar year, not per-entity (`NumberSequence` keyed `LD-<year>`), so no numbering corruption is possible from this scenario either way.
- **Confirmed NOT a defect:** no scenario tested in this pass (A–D of the six requested) produced an actual cross-entity database write. P0-R01 remains confirmed only as "session state is shared across tabs with no per-tab isolation" — an architectural/UX property, not a demonstrated data-integrity breach.
- **Scenarios E/F (concurrent switching, or switching between form-preparation and submission):** architecturally identical to A–D from the server's perspective — each HTTP request resolves its own `activeEntityId` once, at `requireEntity`'s invocation for *that* request, independent of what any other concurrent request does to the session afterward; a request already past `requireEntity` is not retroactively affected by a later switch. Not independently re-tested beyond A–D, since the underlying mechanism is the same.
- **UX cost, not a security cost:** the practical effect of this shared-session architecture is that a user with two tabs open can have a prepared form rejected (lost work, needs re-submission) if they switch entities in the other tab first — a confusing but safe failure mode, not a silent corruption one.

**Revoked entity-grant fallback — runtime-confirmed, DOCUMENTS (behaviour, not yet classified as a confirmed defect):**
- `requireEntity.ts` ([middleware/requireEntity.ts](../../apps/api/src/middleware/requireEntity.ts)) has three branches: (1) session entity still actively granted → use it; (2) session entity still granted but the *entity* has been deactivated → **explicit `403` rejection**, no fallback (this is P0-002's fix); (3) session entity **no longer granted at all** (revoked) → **silent fallback** to the lowest-id remaining actively-granted entity, which also silently overwrites `req.session.activeEntityId`.
- **Live-reproduced (new cases 25d/25e):** revoking a user's only-currently-selected entity grant does not deny their next request — it transparently switches their session to another entity they hold a grant to, with no error, no re-prompt, and no indication to the frontend that a substitution occurred. A subsequent write (lead creation) under the silently-adopted entity succeeds and is created consistently under that entity (no cross-entity leak on this specific path — the created record's `entityId` matches the country submitted, which matched the new, silently-adopted active entity).
- **Distinction from P0-002:** P0-002 (deactivated entity) rejects explicitly. This case (revoked entity grant) falls back silently. The asymmetry itself — same middleware, two different grant-loss causes, two different behaviors — is the finding, not a new bypass.
- **Recommended safe behaviour (not implemented):** treat a revoked grant on the currently-selected entity the same as a deactivated one — reject explicitly and require the user to actively re-select a remaining entity — rather than silently substituting. This introduces no new business rule; it only makes behaviour consistent between the two existing failure causes.

**P0-R04 — concurrent actor authorization, confirmed scope across all 7 reviewed areas:** `requireAuth`/`requireRole`/`requireModule`/`requireEntity` each perform exactly one fresh DB read at the start of a request's middleware chain, with no second check immediately before the mutation further down the same handler. Confirmed by source review that this identical pattern is used, unmodified, by `routes/users.ts` (user management), `routes/entities.ts` (entity access management), `routes/leads.ts` (lead creation/modification/reassignment), `routes/quotations.ts` (quotation creation/modification), and `routes/auth.ts` (entity switching) — this is not specific to any one route category; it is the application's one authorization pattern, applied uniformly. **No new controlled concurrency test was added for P0-R04 beyond what Sprint 0.2C's final verification already established (G-04):** reliably forcing a concurrent revoke to land between an already-passed authorization check and a later write, without either a synthetic delay (a production-style test hook, explicitly disallowed) or non-deterministic timing, could not be done safely within this investigation's constraints — reported explicitly per instruction rather than built as a flaky or misleading test. The existing P0-003 TOCTOU races differ in kind: both racing requests hit the *same* atomic SQL guard, which is what makes them deterministically reproducible; P0-R04 is about a request's authorization and its eventual write being in two different, unguarded places, which an external test cannot reliably sequence without internal instrumentation.
- Distinguishing the five categories requested: a request **authorized before revocation** that **began before revocation** completes exactly as it would without the revocation (confirmed by the identical, unmodified code path — no new behavior to test). A request **beginning after revocation** reads the then-current (revoked) state and is correctly denied (already covered by every other `403`/`404` test in this suite — authorization is always fresh at that read). Whether a mutation **commits after revocation** depends only on where in its own handler it already was when the revoke landed — not on any additional check. No **genuine authorization bypass** was found or is claimed; this is "expected in-flight request semantics," as the instruction anticipated, not a new confirmed defect.
- **Recommended authorization consistency policy (not implemented):** for the small set of sensitive, slow-enough-to-matter mutations (the admin-tier change is the clearest example, already closed for its own TOCTOU by Sprint 0.2C/0.2C.1's atomic SQL), consider re-validating the actor's own role/active status as part of the same atomic write, rather than trusting the request-start read for the whole request lifetime. This does **not** mean every in-flight operation must be cancellable — ordinary, fast mutations (a lead field edit) are not worth this cost, and the instruction's framing ("do not assume every in-flight operation must be cancelled") is agreed with.

A reusable **transaction integrity standard** already exists from Sprint 0.2C.1 ([ENTITY_SECURITY_MODEL.md](../04-standards/ENTITY_SECURITY_MODEL.md#transaction-integrity-standard-recorded-sprint-02c1-2026-12-08)) for *multi-write* atomicity; P0-R04's "re-validate the actor itself inside the write" is a related but distinct concern (authorization freshness, not multi-write atomicity) and is not yet itself written up as a standard — recommended as a Sprint 0.2E.3 deliverable.

**Recovered frontend compatibility — the bundle IS present in this workspace** (`reference/frontend/assets/`), correcting [FRONTEND_RECOVERY.md](../02-architecture/FRONTEND_RECOVERY.md)'s earlier "not present" status (written before the bundle was added; not corrected as part of this investigation-only sprint — flagged for someone to update that file's status separately). Inspected `index-COZYZv-h.js` (the real app-shell chunk; the larger `index-CRTiLXmr.js` is almost entirely a bundled XML-parser library, not entity-switching UI) by searching for literal strings (object property names and string literals survive esbuild's default minification; local variable names do not):
- Entity switching: `PATCH /api/auth/entity` with `{entityId}` in the body, triggered from a `<select>` bound to `activeEntityId` — matches the backend exactly; no separate client-side entity-selection mechanism exists.
- **No `localStorage`/`sessionStorage` usage anywhere in this chunk** (`grep -c` returns `0`) — the frontend holds `activeEntityId` only in React state populated from the session-derived `/api/auth/me` response; there is no tab-specific client-side storage of any kind that could isolate or override it per tab.
- Lead/quotation creation calls serialize the form fields object directly (e.g. `POST /api/leads` with `JSON.stringify(t)`) with no explicit `entityId` field added by the client — confirms the client already matches the backend's implicit-context design (country-derived entity, not a request-supplied one).
- No handling found for the specific error strings `"This entity is no longer active..."` or `"No entity access configured"` — the frontend does not auto-retry or auto-switch entities on these errors; it surfaces whatever `error`/`field` the API returns through its generic error-display path.
- **Limitation of inspecting compiled, minified assets:** control flow, exact component boundaries, and anything expressed only through local variable names (minified beyond recognition) cannot be reconstructed from this inspection — only literal strings and object property names are reliable. This is sufficient to answer the six specific compatibility questions asked, but not sufficient for a full behavioral audit of the frontend.
- **Explicit-context-contract compatibility:** the frontend, as compiled, does **not** send an explicit `entityId` on business-mutation requests — adopting Architecture Comparison approach B (below) as-is would require a frontend code change (not just a backend one), which is unavailable without reconstruction (editable `apps/web` source was not recovered, per [FRONTEND_RECOVERY.md](../02-architecture/FRONTEND_RECOVERY.md)).

### Architecture comparison (Sprint 0.2E.1, recommendation only — nothing implemented)

| Approach | Security | Business-data integrity | Backward compat | Frontend reconstruction | DB impact | Complexity | Performance | Future ERP suitability |
|---|---|---|---|---|---|---|---|---|
| **A. Session-based, stricter fallback** (make the revoked-grant fallback reject explicitly, like P0-002) | Improves — closes the one asymmetry found | No change (no leak found either way) | Full — no frontend or API contract change | None | None | Smallest — one `requireEntity` branch change | No change | Still shared-session; same class of future risk recurs per module |
| **B. Explicit entity context per request** (client sends `entityId` on every business mutation, server validates it, no session fallback) | Strongest — removes shared-session ambiguity entirely | Improves — context is explicit, not inferred | **Breaks** the recovered compiled frontend, which does not send this field (confirmed above) | **Required** — not available without reconstruction | None | Highest of the three — every mutating endpoint across every module needs the same new parameter + validation | Negligible | Best long-term fit for multiple concurrent entity-scoped operations (orders, invoices, inventory) |
| **C. Tab-specific context with backend verification** (e.g. a per-tab token the backend cross-checks against the session) | Strong, but only as strong as how the per-tab token is bound to the session — needs careful design to avoid becoming its own bypass | Improves | Needs frontend changes to mint/carry a tab token — same reconstruction blocker as B | **Required** | Possibly none (token could be opaque, not persisted) or a new tracking table, depending on design | High — new concept, new validation layer | Minor overhead (one more check) | Good fit, but most novel/least precedented in this codebase |
| **D. Staged compatibility** (ship A now against the current frontend; design B/C as the target contract for new modules, adopted when the frontend is eventually reconstructed) | A's improvement now, B/C's improvement later | A's improvement now | Full now; migration needed later | Deferred, not required immediately | None now | Lowest overall risk — two small steps instead of one large one | No change now | Keeps the door open for the ERP-suitable long-term design without blocking on reconstruction |

**Recommended smallest safe short-term correction:** Approach A — reject explicitly on a revoked-grant fallback, matching the existing deactivated-entity behavior. No frontend change, no new business rule, closes the one confirmed asymmetry.

**Recommended long-term architecture:** Approach B (explicit per-request entity context), adopted via Approach D's staged path — i.e. do not attempt B until frontend reconstruction is separately approved and scheduled, since B cannot be served by the current compiled frontend.

**Proposed implementation sequence (recommendation only, nothing scheduled or approved):**
1. Sprint 0.2E.1 — this investigation (done).
2. Sprint 0.2E.2 — implement Approach A (revoked-grant fallback → explicit rejection) plus its regression tests. Smallest, frontend-compatible, closes the confirmed asymmetry.
3. Sprint 0.2E.3 — investigate and, if approved, implement an authorization-consistency correction for P0-R04's highest-value sensitive mutations (building on Sprint 0.2C.1's transaction-integrity standard).
4. Sprint 0.2E.4 — integration and full regression verification of 0.2E.2 + 0.2E.3 together.
5. Separately, and only once frontend reconstruction is independently approved: design and implement Approach B/C as the long-term entity-context contract.

## New planning requirements raised during this investigation

REQ-ENT-01 through REQ-ENT-09, recorded in [REQUIREMENTS_REGISTER.md](REQUIREMENTS_REGISTER.md#entity-level-planning-requirements-sprint-01a-2026-12-08) — not approved for implementation.

## Planned follow-on work — not implemented

**Sprint 0.2C.1 — Administrative Transaction Integrity is now resolved** (above). The remaining items below were split out of the original combined draft during Sprint 0.2D's final verification (2026-12-08) and remain not implemented, per explicit instruction:

- **Sprint 0.2E — Entity Context and Authorization Consistency**: **P0-R01** (shared `activeEntityId` across tabs, above), the revoked-entity-grant fallback behavior of `requireEntity` (unchanged since Sprint 0.2B), and **P0-R04** (concurrent actor authorization, above).
- **Required before production deployment (unscheduled)**: the absence of any administrative audit-trail writes (Sprint 0.2C Final Verification item 4) — tracked standalone, not bundled into Sprint 0.2E.

See [BACKLOG.md](BACKLOG.md#sprint-02c1--administrative-transaction-integrity--resolved-locally-2026-12-08) for the full consolidated list, and [TECHNICAL_DEBT.md](TECHNICAL_DEBT.md) for the separately-tracked Sprint 0.3 static-entity-mapping item found during the P0-004 fix.

## Not a risk (verified safe)

- `POST /api/auth/entity` validates the requested entity ID against the caller's own `UserEntityAccess` grants before switching — rejects with 403 otherwise. No arbitrary/manipulated entity ID bypass found.
- Entity deactivation is blocked while the entity still has leads, and the fallback entity cannot be deactivated at all — reduces risk of orphaning records from their entity context.

## Sprint 0.2E.2 implementation brief (prepared 2026-12-08, not implemented)

Prepared per the project owner's 2026-12-08 reactivation instruction, from the existing Sprint 0.2E.1 findings only (no new investigation performed). **Not implemented — requires separate approval.**

**Intended business behaviour (as stated by the project owner):**
- Users work under an explicitly selected legal entity.
- Business records remain associated with the intended entity.
- If the selected entity becomes unavailable, display an appropriate message.
- Require explicit selection of another available entity.
- Do not silently move business operations to another entity.
- Preserve normal login and initial entity selection.

**Root cause (confirmed, Sprint 0.2E.1):** `requireEntity.ts` has three branches. Branch 1 (session entity still granted and active) and branch 2 (session entity granted but entity deactivated → explicit 403, no fallback, matches P0-002's existing fix) already satisfy the intended behaviour. **Branch 3** — the session entity's grant is fully *revoked* — currently falls back **silently** to the lowest-id remaining granted entity and overwrites `req.session.activeEntityId` without informing the caller. This is the one branch that violates "do not silently move business operations to another entity."

**Affected modules:**
- `apps/api/src/middleware/requireEntity.ts` — branch 3 is the only code path requiring a change.
- `apps/api/src/lib/sessionUser.ts` — read-only; confirms `toSessionUser`'s active-entity computation, not itself a defect.
- `apps/api/src/routes/auth.ts` (`GET /me`, `PATCH /entity`) — unaffected in behaviour, but the explicit-rejection response from branch 3 must flow through these existing response shapes rather than inventing a new one.
- No other route file needs a direct change; every other route relies on `requireEntity` having already run.

**Expected behaviour after the fix:** branch 3 responds the same way branch 2 already does today — an explicit `403` with a clear message (e.g. reusing or closely matching the existing "This entity is no longer active" family of messages, substituting revoked-access wording) — instead of silently substituting another entity and continuing the request.

**Acceptance criteria:**
1. A request whose session `activeEntityId` has had its grant fully revoked (not merely deactivated) receives an explicit `403`, not a silently-substituted-entity `200`.
2. The response clearly states that entity access was revoked and that another entity must be explicitly selected — mirrors branch 2's existing message pattern.
3. `req.session.activeEntityId` is **not** silently overwritten by this request.
4. A subsequent explicit `PATCH /api/auth/entity` to a still-granted entity continues to work exactly as today (no regression to the explicit-switch path).
5. Branches 1 and 2 of `requireEntity.ts` are unchanged (no behavioural change to the already-correct deactivated-entity case).
6. All 64 existing regression tests continue to pass unmodified, plus new tests per below.
7. No frontend change is required — the recovered compiled frontend already surfaces generic error strings without auto-retry/auto-switch (confirmed in Sprint 0.2E.1/FE-0.1), so an explicit 403 here degrades no worse than today's silent substitution did, and is more correct.

**Compatibility considerations:**
- The recovered compiled frontend (and any future reconstructed frontend, per [FRONTEND_ARCHITECTURE_PLAN.md](../02-architecture/FRONTEND_ARCHITECTURE_PLAN.md)) does not currently have any special handling for this specific new 403 case beyond generic error display — acceptable per the project owner's "preserve normal login and initial entity selection" instruction, since this is a boundary case (revoked mid-session), not the normal path.
- Must not change branch 1 or 2's behaviour, per CLAUDE.md's "preserve existing application behaviour."
- Must not change the explicit entity-switch flow (`PATCH /api/auth/entity`), which already validates grants correctly (confirmed safe, see "Not a risk" above).

**Required tests (new, in addition to the existing 4 from Sprint 0.2E.1):**
1. Revoke the session entity's grant (leaving at least one other grant), issue a request through any entity-scoped route → expect `403`, explicit revoked-access message, `req.session.activeEntityId` unchanged.
2. Same setup, then issue `PATCH /api/auth/entity` to a still-granted entity → expect `200`, explicit switch succeeds normally.
3. Regression: branch 2 (deactivated entity, not revoked) still returns its existing `403` unchanged.
4. Regression: branch 1 (entity still granted and active) is unaffected.
5. Full 64-test suite re-run after the change, twice, same as this session's baseline verification.

**Not included in this brief:** Sprint 0.2E.3 (P0-R04 concurrent actor authorization) and Sprint 0.2E.4 (integration) remain separate, not addressed here.

## Sprint 0.2E.2 — implemented (2026-12-08, not committed), plus a frontend-compatibility limitation found during implementation

`requireEntity.ts`'s revoked-grant branch now rejects explicitly (`403`, "Access to the selected entity has been revoked. Select another entity to continue.") instead of silently substituting another granted entity. Branches 1 (active, granted) and 2 (deactivated, granted — pre-existing explicit `403`) are unchanged. No-session-selection-yet (first login) still falls back silently to the lowest-id granted entity — this remains normal initial selection, not a mid-session substitution, per the approved business requirement to preserve it.

**Frontend-compatibility limitation found (reported, not fixed — out of this brief's narrow scope):** `GET /api/auth/me` does not pass through `requireEntity.ts`; it computes its own display value via `toSessionUser()` (`apps/api/src/lib/sessionUser.ts`), which has its own **separate, pre-existing** fallback: if the session's `activeEntityId` is no longer in the user's granted-and-active list, `toSessionUser` returns the first remaining granted entity as `activeEntityId` instead. This means that after a grant is revoked, `/me` will report the fallback entity (e.g. India) as active, while the session cookie's actual stored `activeEntityId` is still the revoked one (UAE) — so the next entity-gated request (e.g. a lead create) is correctly rejected with the new explicit `403`, but the UI may have just displayed the fallback entity as if it were already active, which is confusing even though no unauthorized data is ever served. Confirmed via bundle inspection (`grep` for the existing error strings in `index-COZYZv-h.js`) that the recovered frontend does not special-case either message — both display generically, so there is no risk of an auto-retry or silent client-side acceptance of the stale display, but the discrepancy itself is a real UX gap. **Fixing this would require changing `toSessionUser`'s fallback behavior, which is outside `requireEntity.ts` and outside this brief's named affected modules — reported here per instruction rather than expanded into scope.**

## Sprint 0.2E.2A — Entity Display Consistency (implemented 2026-12-08, not committed)

Fixes the limitation found while implementing 0.2E.2 above: `toSessionUser()` (`apps/api/src/lib/sessionUser.ts`) now returns `activeEntityId: undefined` when the session's previously-selected entity is no longer available (deactivated or revoked), instead of silently substituting the next granted entity as if it had been chosen. The still-available entities remain listed in `entities`, so the user can explicitly select one. Genuine initial selection (no prior selection at all) is unaffected — but its source was found to be `initializeSessionEntity()` in `apps/api/src/routes/auth.ts`, which previously picked the lowest-id *granted* entity at login regardless of whether it was active, relying on `toSessionUser`'s old fallback to silently correct it. That login-time function was also corrected to pick the lowest-id *active* granted entity directly — the smallest change that preserves normal initial selection while letting `toSessionUser`'s mid-session behavior become strict.

**Frontend-compatibility finding:** the recovered compiled frontend's entity-switcher component (`Dn()` in `index-COZYZv-h.js`) is itself gated on `activeEntityId` being truthy — it returns `null` (renders nothing) whenever `activeEntityId` is falsy, which is now also true in the new "no entity currently selected, please pick one" state. No other in-app UI element was found (by string search) that lets a user pick an entity without going through this gated switcher. **Practical workaround that already works today, confirmed by code review, requiring no frontend change:** logging out and back in calls `initializeSessionEntity()` fresh, which now correctly selects the lowest-id *active* granted entity, resolving the "no entity selected" state. **Not fixed in-bundle** (restricted: "Do not modify compiled frontend assets"); **proposed resolution for a future, separately-approved change:** when `apps/web` is eventually reconstructed (FE-0.2+, currently on hold), the entity-switcher's visibility condition should not require `activeEntityId` to be truthy — it should also render, with a prompt such as "select an entity to continue," when entities are available but none is currently selected. **Closed 2026-12-08** into a mandatory FE-0.3A acceptance criterion — see [BACKLOG.md](BACKLOG.md#known-compatibility-issue--recovered-frontends-entity-selector-closed-into-fe-03a-2026-12-08).

## Sprint 0.2E.3 — Simultaneous Operation Consistency (planning and assessment only, 2026-12-08, not implemented)

Approved scope: planning only, reusing existing findings (**P0-R04**, [ENTITY_SECURITY_MODEL.md](../04-standards/ENTITY_SECURITY_MODEL.md#g-04-an-actors-own-authorization-can-go-stale-mid-request-same-pattern-as-g-03-found-during-sprint-02cs-final-verification) and the [transaction integrity standard](../04-standards/ENTITY_SECURITY_MODEL.md#transaction-integrity-standard-recorded-sprint-02c1-2026-12-08)) rather than a new investigation. No application-source change in this entry.

**Confirmed finding vs. theoretical concern, stated plainly:** P0-R04 — every route in this codebase authorizes the acting user once, via a fresh DB read at the start of the request, never again immediately before the final write — is **source-confirmed**, not live-reproduced under real concurrency (doing so safely would require either a disallowed synthetic delay or non-deterministic `Promise.all` timing that cannot reliably force the exact interleaving). Treat the pattern itself as confirmed; treat any specific "this will definitely happen in production" claim as theoretical until a real incident or load test says otherwise.

### 1. Expected behaviour for operations already in progress

An operation that has already passed its authorization check should be allowed to complete under the authorization state that was valid when it was authorized, **provided** its write is wrapped in a transaction that re-validates any invariant the operation itself depends on (e.g. P0-003's atomic admin-headcount check). It should not be silently rolled back merely because a concurrent, unrelated change happened — only when it violates a business invariant the write itself is responsible for protecting.

### 2. Expected behaviour for newly initiated operations

A newly initiated operation must always authorize against current state — already true everywhere (the one-read-at-request-start pattern); the gap is only between that single read and the operation's own final write, not at initiation.

### 3. Business operations requiring transactional consistency (prioritized per instruction)

- **User administration** — admin deactivation + lead reassignment (already fixed, Sprint 0.2C.1); role/tier changes while a role-dependent action is mid-flight (not yet assessed).
- **Entity administration** — entity deactivation while a request is mid-flight under that entity (requireEntity's single read already prevents *starting* new work under a deactivated entity; an in-flight write started just before deactivation is the open question).
- **Lead management** — lead reassignment/ownership change concurrent with another in-flight update to the same lead.
- **Quotation management** — quotation revision/submission concurrent with a concurrent edit to the same quotation (`quotationChanges.ts`/`quotationWizard.ts` already enforce entity/lead access per operation, but not a re-check of the *actor's own* authorization immediately before commit).

### 4. Existing transaction patterns that can be reused

The Sprint 0.2C.1 transaction-integrity standard directly: transaction-scoped clients (optional `client` parameter defaulting to the global `prisma`), one orchestrating `$transaction` per business operation, atomic invariant checks via a single `UPDATE ... WHERE ...` with a subquery count (as `applyAdminTierChange` already does), explicit throw-to-rollback for a guarded zero-row update, and post-commit-only side effects. No new pattern needs inventing — only applying the existing one more broadly, where justified.

### 5. Expected database outcomes when an operation cannot complete

No partial write: the full set of related mutations for one business operation either all commit or none do (the standard's own requirement). For a stale-authorization case specifically, the expected outcome is **zero rows changed by the rejected operation**, with any already-applied step of the *same* transaction rolled back, not left in place.

### 6. Appropriate application messages

For a stale authorization discovered at the write itself (not at the initial read), a `403` distinguishing "your access changed since this action was started — refresh and retry" from the existing initial-request `403`s. Reuses the plain, generic error-display pattern the recovered frontend already uses (confirmed by bundle inspection — no auto-retry, no special-casing of specific error text), so no frontend change would be required to surface a new, distinct message string.

### 7. Practical automated verification methods

- **Sequential, not concurrent, reproduction**: issue the authorizing request, then explicitly revoke/demote the actor via a direct DB write (not a race), then issue the actor's own already-in-flight write using a second, separately-authorized request object — deterministically reproduces "authorization went stale between read and write" without timing dependence, the same technique already used for the Sprint 0.2E.1 P0-R01/revoked-grant tests and the Sprint 0.2C.1 rollback test.
- This is **not** a true concurrency test — it proves the specific, deterministic "write finds stale authorization" code path behaves correctly. A full concurrency/load test remains separate (if ever approved), requiring real parallel clients against a running server, not unit/integration-level Vitest.

### 8. Limitations that cannot currently be verified

- True simultaneous-request race timing (as opposed to the deterministic before/after reproduction above) cannot be verified without either a disallowed synthetic delay or a real multi-client load-testing setup — out of scope for this planning pass and likely for Sprint 0.2E.3's implementation too.
- Whether any specific route's stale-authorization window is practically exploitable (vs. only theoretically possible) has not been measured and would need production-representative timing data this project does not have.

### Recommended Sprint 0.2E.3 implementation scope (smallest necessary, not yet approved)

Re-validate the acting user's own current role/grant **inside the same atomic write transaction**, immediately before the write, only for the highest-value sensitive mutations identified above (user administration's role/tier changes, entity deactivation's effect on in-flight entity-scoped writes, lead ownership reassignment, quotation submission) — not universally across every route. This follows the project's own "smallest necessary correction" precedent (Sprint 0.2C.1 was scoped narrowly to one ordering defect, not every route). A broader, application-wide re-check-before-every-write policy would need its own separate approval and is not recommended as a first step.

## Sprint 0.2E.3 — implemented (2026-12-08, not committed)

A new shared helper, `assertActorStillAuthorized(tx, actorId, allowedRoles)` (`apps/api/src/lib/staleActorAuthorization.ts`), re-reads the acting user fresh inside the same transaction as the sensitive write and throws `StaleActorAuthorizationError` if they are no longer active or no longer hold an allowed role — reusing the Sprint 0.2C.1 transaction-integrity standard rather than inventing a new pattern. Applied to the four prioritized operations:

- **User administration** — `PATCH /api/users/:id/active` (already transaction-wrapped since Sprint 0.2C.1: the check was added as the transaction's first statement) and `PATCH /api/users/:id` (role/tier change — not previously wrapped in a transaction; the check was added as a direct pre-check immediately before the existing atomic `applyAdminTierChange` call, without wrapping the route's later, unrelated steps — see limitation below).
- **Entity administration** — `PATCH /api/entities/:id` (already transaction-wrapped for its fallback/countries/update logic): the check was added as the transaction's first statement.
- **Lead reassignment** — `PATCH /api/leads/:id`: the lead update and its owner-change activity record, previously two separate un-transacted statements, are now wrapped in one `$transaction` together, with the check applied only when an actual owner reassignment is requested (an ordinary field edit by a non-admin owner needs no re-check).
- **Quotation submission** — `finalizeSubmitRelease` (inside `submitQuotation.ts`, already transaction-wrapped for its atomic status-transition `updateMany` invariants): the check, plus a fresh `canAccessLead` re-evaluation, was added as the transaction's first statement — the highest-value case, since a genuinely long pipeline (draft save, PDF generation, document storage) runs between the function's initial access check and this commit.

**Existing implementations retained unchanged:** the atomic admin-headcount guard (`applyAdminTierChange`'s single `UPDATE ... WHERE ...` subquery), the quotation/lead status-transition `updateMany` invariants, and `recordActivity`'s existing optional-transaction-client parameter — all reused as-is, not redesigned.

**Limitation, reported rather than expanded into scope:** `PATCH /api/users/:id` (role/tier change) still performs several steps *after* the atomic `applyAdminTierChange` call — `syncModuleGrantsForRole`, `grantAllEntityAccess`, and the `prisma.user.update` for name/email/password — outside any transaction, unchanged from before this sprint. The new actor re-check runs immediately before `applyAdminTierChange`, closing the gap for that specific atomic decision, but a vanishingly narrow window remains between that check and the later, separate steps. Wrapping this entire route in one transaction would be a larger change than this sprint's "smallest necessary correction" scope, and was not done.

**Testing distinction (as instructed):** `assertActorStillAuthorized` is unit-tested directly and deterministically (active+allowed-role passes; deactivated, wrong-role, and nonexistent-user all correctly throw). Each of the four routes has a regression test confirming normal operation is unchanged when the actor's authorization is valid throughout. **No test in this sprint demonstrates genuine simultaneous-request behavior** — doing so would require either a disallowed synthetic delay or real concurrent request timing, neither of which this suite uses. The helper's correctness is demonstrated; its narrow mid-single-request window under true concurrency is not and is not claimed to be.

## Sprint 0.2E.3 closure review (2026-12-08) — one confirmed defect found and fixed as Sprint 0.2E.3A

**Confirmed defect, found during review, not introduced by Sprint 0.2E.3:** `PATCH /api/users/:id` (role/tier change) ran `applyAdminTierChange` (atomic, committed immediately) and, when deactivating a user with open leads, `reassignOpenLeads` **afterward, un-transacted** — a reassignment failure (e.g. an invalid reassignment target) left the role/active change, and the name/email/password update, already committed, with the open leads never reassigned. This is the same ordering/atomicity gap Sprint 0.2C.1 fixed in `PATCH /:id/active`; it was not previously applied to this route because only *ordering* (tier-change before reassignment attempt) had been checked, not *atomicity* (whether they share one transaction) — they did not.

**Fix (Sprint 0.2E.3A, implemented 2026-12-08, not committed):** `applyAdminTierChange` and `reassignOpenLeads` now run inside one `prisma.$transaction` in this route too, mirroring `/:id/active`'s existing pattern exactly, with the Sprint 0.2E.3 actor-staleness check as the transaction's first statement (replacing the separate pre-check that previously ran outside it). The profile update (name/email/password) and module-grant sync remain outside the transaction, unchanged — per "smallest necessary correction," since no correctness invariant depends on them committing together with the role/active change.

**Minor inconsistency found, not fixed (reported only):** quotation submission's existing failure-cleanup path (`deleteLeadDocument`) writes a "document deleted" activity note to the lead's history even when the submission that generated the document never succeeded — cosmetic audit-trail noise, not a data-integrity defect. No correction made; awaiting direction.

**Regression coverage gap addressed:** one new deterministic test (`entityIsolation.test.ts`) proves the Sprint 0.2E.3A fix — an invalid reassignment target during a `PATCH /:id` deactivation now rolls back the role/active change, mirroring the existing `/:id/active` rollback test. **A second gap — demonstrating `StaleActorAuthorizationError` itself rolling back a route's transaction — was found to be undemonstrable by the same sequential-testing constraint that applies everywhere else in this sprint**: any actor state change applied before an HTTP request is sent is already caught by `requireAuth`/`requireRole`'s own fresh per-request read, before the request ever reaches the new in-transaction check, so no deterministic HTTP-level test can reach that specific code path. The helper itself is already unit-tested directly; this residual, undemonstrable window is identical to the general P0-R04 concurrency limitation already documented above, not a new one.

77/77 regression tests passing (twice; 76 prior + 1 new), `tsc --noEmit` clean.

## Sprint 0.2E.3A final scope correction (2026-12-08) — originally approved scope now fully satisfied

**Gap found in the Final Scope Confirmation review:** the fix above only wrapped `applyAdminTierChange` and `reassignOpenLeads` in the transaction. The originally approved scope ("all related user administration database updates within a single transaction") also covered module-permission sync, entity-access sync, and the name/email/password update — all three were still running after the transaction committed, so a failure in any of them still left a partial update (role/active changed, but modules/entity access/profile not, or vice versa).

**Fix (implemented 2026-12-08, not committed):**
- `grantModules`, `grantAllEntityAccess`, `syncModuleGrantsForRole` (`apps/api/src/lib/userPermissions.ts`) each gained an optional transaction-client parameter, defaulting to the global `prisma` singleton — identical to the existing pattern in `applyAdminTierChange`/`reassignOpenLeads`/`recordActivity`. No other existing call site's behavior changed.
- `PATCH /api/users/:id` (`apps/api/src/routes/users.ts`) now runs the actor re-validation, the atomic role/active update, the conditional lead reassignment, the module-grant sync, the entity-access grant (on promotion to `super_admin`), and the final `tx.user.update` (name/email/password) **all inside the same `prisma.$transaction`**, all against the same `tx` client. Session invalidation (`invalidateUserSessions`) remains the sole post-commit step, run only after the transaction above resolves successfully.

**Final transaction boundary table — `PATCH /api/users/:id`:**

| Operation | Inside the transaction? | Partial update possible? |
|---|---|---|
| Actor authorization re-validation (`assertActorStillAuthorized`) | Yes — first statement | No |
| Role and active status update (`applyAdminTierChange`) | Yes | No |
| Lead reassignment on deactivation (`reassignOpenLeads`) + its activity record | Yes | No |
| Module permission synchronization (`syncModuleGrantsForRole`) | Yes | No |
| Entity access synchronization (`grantAllEntityAccess`, on promotion to super_admin) | Yes | No |
| Name, email, password update (`tx.user.update`) | Yes | No |
| Session invalidation (`invalidateUserSessions`) | No — post-commit by design | N/A (not a database write; must only run after a successful commit) |

All six business-data writes now share one Prisma transaction client; the database operations either all succeed together or none are committed. Session invalidation is the only step outside it, as required.

**Regression coverage added:** 5 new deterministic tests in `entityIsolation.test.ts` — a successful complete update (role + modules + profile together); a failed update (duplicate email, pre-check) leaving the original record unchanged; role/module-grant consistency across a promotion and demotion; role/entity-access consistency on promotion to super_admin; and a direct transaction-composition test proving a failure in the final write step (`tx.user.update`) rolls back the role change and module sync already issued on the same `tx` client. None of these claim genuine concurrent-request coverage — all are sequential/deterministic, consistent with the limitation already documented for this sprint.

82/82 regression tests passing (twice; 77 prior + 5 new), `tsc --noEmit` clean.

**Combined Sprint 0.2E.3 / 0.2E.3A closure readiness:** the originally approved scope for `PATCH /api/users/:id` is now fully satisfied — all related business-data writes share one transaction, and no module-permission, entity-access, or profile update remains outside it. Not yet committed.

## Sprint 0.2E.4 — Cross-module integration verification (2026-12-08)

**Scope:** verification only, per explicit instruction — no application source changed, no commit. Reused existing coverage for every module already exercised by `entityIsolation.test.ts` (auth, CSRF, entity switching/selection, user administration, entity administration, lead isolation/reassignment, quotation isolation/preview authorization/submission actor-revalidation, document access, module/role enforcement, permission revocation, reports) rather than repeating any of it.

**Module-wise verification results:**

| Module | How verified | Result |
|---|---|---|
| Email/password login | Reused: describe block 1 | Unaffected |
| Entity selection and switching | Reused: describe blocks 3, 12, 12b | Unaffected |
| User administration | Reused: describe blocks 10, 15, 16 (new tests this sprint) | Correct — transaction boundary confirmed in 0.2E.3A |
| Entity administration | Reused: describe block 15 | Unaffected |
| Lead creation | **New** — no prior coverage | Correct: `entityId` set from the actor's active entity, not request input |
| Lead reassignment | Reused: describe blocks 10, 15 | Unaffected |
| Quotation creation/revision/preview/submission | Reused: describe blocks 5, 11, 15 (preview, isolation, submission actor re-check) | Unaffected — a live revision-creation HTTP test was attempted but requires a *released* quotation (the fixture is a draft), so would need new fixture state unrelated to this sprint's actual scope; not added, to avoid scope creep |
| Products and masters | **New** — no prior coverage at all | Correct: entity-scoped identically to leads/quotations (same `requireEntity` pattern) |
| Dashboard and reports | Reused extensively as a liveness probe throughout the suite, plus a new explicit regression check this sprint | Unaffected |
| Reminders | **New** — no prior coverage at all | Correct: reuses `visibleLeadWhere`, the same lead-visibility rule already proven for the leads module |
| Document management | Reused: describe block 6 | Unaffected |

**New regression tests (4), all passing:**
1. Lead creation gets its `entityId` from the actor's active entity.
2. Products module: a product created while active in one entity is invisible while active in the other, visible again on switching back.
3. Reminders module: an overdue-reminder list is scoped to the caller's active entity on both sides.
4. Dashboard and reports remain reachable and entity-scoped (regression check reusing existing endpoints).

**Regression results:** full suite run twice via `npm run test:security -w @testron/api`: **86/86 passing both runs** (82 prior + 4 new).

**TypeScript and database integrity results:** `tsc --noEmit` clean. `PRAGMA integrity_check` returns `ok` and `PRAGMA foreign_key_check` returns zero rows on both `security.test.sqlite` and `dev.local.sqlite`. `dev.local.sqlite` re-queried directly: 1 user, 2 entities (`uae`, `india`, both active), 2 `UserEntityAccess` grants — identical to every prior sprint's confirmed baseline, unchanged by this sprint's work. (Re-confirmed accurate as of this sprint's own timestamp — see the Sprint 0.2F Verification Correction section below for the counts as they stand now, after manual acceptance testing legitimately added a second user and more grants.)

**Confirmed defects:** none found. This sprint's additions document correct behaviour across every module checked; no new DEFECT-classified test was produced.

**Outstanding limitations:** unchanged from prior sprints — the recovered frontend's entity-selector hides itself when no entity is selected (tracked as mandatory FE-0.3A criterion, not touched here); genuine concurrent-request coverage is still not claimed anywhere in the suite (all tests remain sequential/deterministic); a live HTTP-level quotation-revision test was not added (see table above) — the lib-level `createQuotationRevision`/transaction logic itself was not changed by any sprint in this series, so this is a pre-existing coverage gap, not one introduced here.

**Manual browser verification requirements:** none of this sprint's verification used the browser; it is all automated-suite verification against the isolated test database, consistent with every prior sprint in this series. No multi-entity scenario exists in `dev.local.sqlite` beyond the super admin's own two grants, so manual browser verification of entity switching specifically would still need that if performed.

**Sprint 0.2E.4 closure readiness:** complete. The combined behaviour of 0.2E.2/0.2E.2A/0.2E.3/0.2E.3A has been verified across every module in the stated scope; all gaps found (lead creation, products, reminders had zero prior coverage) are now closed.

**Sprint 0.2F execution readiness:** not assessed as part of this sprint beyond what is already recorded in `BACKLOG.md`'s Sprint 0.2F scope definition; 0.2F itself remains not started, per instruction.

**Git working tree:** one file changed — `entityIsolation.test.ts` (test additions only). No application source, schema, dependency, or `.env` change. Not committed — awaiting project-owner review.

## Sprint 0.2F — Complete Foundation Regression and Application Acceptance Testing (automated portion, 2026-12-08)

**Scope:** automated verification per the approved `BACKLOG.md`/`CLAUDE.md` scope, plus closing the one documented quotation-revision test-coverage gap with synthetic fixture data. Manual browser acceptance is a separate, project-owner-performed step — not claimed complete here.

**Results:**
- Full regression suite (`npm run test:security -w @testron/api`), run twice: **87/87 passing both runs** (86 prior + 1 new).
- Backend TypeScript compilation (`tsc --noEmit -p apps/api/tsconfig.json`): clean.
- Backend application build (`npm run build -w @testron/api`): clean.
- Shared package build (`npm run build -w @testron/shared`): clean.
- `PRAGMA integrity_check` → `ok`, `PRAGMA foreign_key_check` → zero rows, on both `security.test.sqlite` and `dev.local.sqlite`.
- `dev.local.sqlite` re-confirmed unchanged: 1 user, 2 active entities, 2 grants — identical to every prior sprint's baseline. (Accurate as of this sprint's own timestamp, before manual acceptance testing began — see the correction section below for the current state and for a methodology fix applied to how this check is now done.)
- Recovered frontend serving configuration (`scripts/local-frontend-server.mjs`, `local:recovered-frontend` npm script, `reference/frontend/`, `.env`'s `WEB_ORIGIN`) confirmed present and unmodified; not re-executed/re-verified live this sprint to avoid an unnecessary local-service restart, since it was already fully verified working in Phase 1B and FE-0.1.

**Original recovered test inventory review:** `docs/00-discovery/SOURCE_INVENTORY.md` lists 72 original backend/frontend test files (`apps/api/tests/*.test.ts`/`.test.tsx`, including an `integration/` subfolder) from the recovered production backup. None of these were selectively copied into this workspace during Phase 1B — only `apps/api/security-tests/` (Phase 1B's own isolated suite) exists here. **These 72 original tests remain unavailable in this workspace and have not been executed** — this is a pre-existing condition from the workspace's own selective-copying setup, already noted in `TECHNICAL_DEBT.md` ("70+ backend test files exist but have not been read or executed"), not something this sprint introduced or can resolve without copying additional source from the recovery archive (out of this sprint's scope).

**Quotation revision coverage gap — closed with synthetic fixture data:** the fixture quotation seeded for `entityIsolation.test.ts` is a `draft`, but `createQuotationRevision` only accepts a `released`/`accepted`/`rejected`/`expired` quotation. Added one test that directly sets the fixture lead/quotation to `quotation_released`/`released` via Prisma (not through the application's own release workflow, which remains untested here and is out of scope), exercises the real `POST /:leadId/revision` route, confirms the new revision is attached to the same lead/entity with an incremented revision number and a `draft` status, then restores the original fixture state exactly. No application code was changed.

**Confirmed defects:** none found.

**Outstanding technical debt (unchanged, not addressed this sprint):**
- The 72-file original test inventory gap above.
- The recovered frontend's entity-selector visibility limitation — **closed in FE-0.3A**
  (2026-12-10, owner-accepted): the editable frontend's entity selector is always rendered,
  including with no active entity, per `FRONTEND_ARCHITECTURE_PLAN.md`'s FE-0.3A acceptance
  criteria. The recovered frontend itself (port 5173) is unmodified.
- Shared `activeEntityId` across browser tabs (P0-R01) — **still outstanding**, not
  independently re-verified during FE-0.3A closure; remains an architectural/UX property, not
  a demonstrated data-integrity breach, per this register's own prior finding above.
- No `EditAuditLog`/audit-trail coverage for administrative mutations — outstanding, standalone pre-production requirement.
- Genuine simultaneous-request (concurrency) testing — not verified anywhere in this test suite; every test remains sequential/deterministic by design.

**Resolved, not outstanding (correcting this document's own prior phrasing):** the revoked-grant fallback's silent entity substitution was fixed in Sprint 0.2E.2 (commit `4ef7dd8`) — `requireEntity.ts`'s revoked-grant branch now rejects explicitly instead of silently substituting another granted entity. The resulting session-display inconsistency was fixed in the same commit's Sprint 0.2E.2A (`toSessionUser` no longer silently substitutes a different `activeEntityId` for display either). An earlier draft of this sprint's own outstanding-technical-debt list incorrectly re-listed silent entity substitution as unresolved; corrected here against the actual commit history.

**Manual browser acceptance:** prepared, not performed — see [MANUAL_BROWSER_ACCEPTANCE_CHECKLIST.md](MANUAL_BROWSER_ACCEPTANCE_CHECKLIST.md). **Not claimed complete.**

**Foundation closure readiness:** the automated-verification portion of Sprint 0.2F is complete; the sprint's own completion is gated on the project owner's manual browser acceptance pass, per instruction.

**Git working tree:** one file changed (`entityIsolation.test.ts`, the one new fixture-based test), plus this round's documentation. No application source, schema, dependency, or `.env` change. **Not committed — awaiting review**, per instruction.

## Sprint 0.2F Verification Correction (2026-12-08) — database verification methodology fix and current reconciliation

**What happened:** while seeding synthetic leads for manual acceptance testing (see below), a one-off verification script in this session used a malformed absolute-path SQLite connection string. Because of how that override resolved, it silently opened — and then ran `PRAGMA integrity_check`/`foreign_key_check` against — a brand-new, empty 0-byte database file at the wrong location (`apps/api/dev.local.sqlite`, missing the `prisma/` subfolder the real file lives in), rather than erroring when the intended file wasn't found there. An empty database trivially passes both PRAGMA checks, which could have produced a false "clean" result.

**Reconstruction — the earlier Sprint 0.2E.4 and 0.2F reports were not affected.** Both of those reports' verification scripts were invoked with the correct relative target (`prisma/dev.local.sqlite`, `prisma/security.test.sqlite`), which this session has now re-tested and confirmed resolves correctly to the real files even using the same absolute-path construction. Their reported counts (1 user, 2 entities, 2 grants, at their own point in time) were genuine, not decoy-database artifacts. The stray empty file was created only by this session's own later, separate script (used right before adding dummy leads) and has been deleted; it was gitignored and never committed.

**Corrected verification methodology (applied below, and to use going forward):**
1. Canonical absolute paths resolved explicitly, not assumed:
   - Development database: `E:\Testron-ONE-Workspace\apps\api\prisma\dev.local.sqlite`
   - Isolated security test database: `E:\Testron-ONE-Workspace\apps\api\prisma\security.test.sqlite`
2. Existence confirmed with `fs.existsSync()` before opening either file.
3. Opened with Node's built-in `node:sqlite` `DatabaseSync` in **explicit read-only mode** (`{ readOnly: true }`), which throws immediately if the file doesn't exist, instead of silently creating one — the actual root cause of the earlier false-clean risk.
4. Expected tables (`User`, `Entity`, `UserEntityAccess`, `Lead`, `Quotation`, `QuotationLineItem`, `LeadDocument`) confirmed present in both databases (19 tables total in each, matching `schema.prisma`'s 18 models + `sqlite_sequence`).
5. `PRAGMA integrity_check` → `ok` and `PRAGMA foreign_key_check` → zero rows, on both databases.
6. The automated security regression suite's use of the correct isolated database is independently guaranteed by its own existing, unmodified runtime guard (`security-tests/setup/dbGuard.ts`'s `assertSecurityTestDatabase()`), which queries `PRAGMA database_list` on the actual open connection (not a config string) and aborts the entire run on any path mismatch — this guard passed on every regression run in this project, including this sprint's 87/87.

**Current user inventory, reconciled, nothing modified:** `dev.local.sqlite` now has 2 users — `admin@local.test` (the original Sprint 0.1A seeded super admin, unchanged) and `thejas@thejas.com` (super_admin, created 2026-12-08 during this session's own manual acceptance testing of Module 3/4, not something introduced by any automated script). Both are active `super_admin`, each holding both entity grants (4 `UserEntityAccess` rows total). No account was deleted, deactivated, or had its password reset.

**Current lead count:** 16 (8 UAE + 8 India), from the synthetic seed described below — 0 before that seed ran.

## Sprint 0.2F final closure re-verification (2026-12-10)

Independently re-ran the same corrected methodology above (via `sqlite3 -readonly`, not the
project's own `verify-db-integrity.cjs`, as a cross-check): both `dev.local.sqlite` and
`security.test.sqlite` confirmed `PRAGMA integrity_check` = `ok`, `PRAGMA foreign_key_check` =
no violations, all expected tables present. User inventory unchanged from the entry above: 2
users, both `super_admin`, both active, each with both entity grants. **No "Sales" role user
exists** — the closure brief's reference to "the Sales user used during manual acceptance" does
not match this database's actual state; recorded as a discrepancy, not resolved by creating a
matching account. Business-record counts unchanged and intact: 16 leads, 16 products, 4
quotations, 2 revision snapshots, 2 lead documents. Automated regression re-confirmed 87/87
(twice); backend and shared builds clean. `apps/api/uploads-local/` found missing from
`.gitignore` and added before any staging. No application source, schema, or account changed.

## CRM-01 Correction Round — P0-R01/P0-R04 Scheduling (2026-12-12)

Per the independent review's correction: P0-R01 and P0-R04 are no longer
recorded as merely "outstanding, unscheduled." They are now a **mandatory
prerequisite** to any Company Master write operation, with a proposed
design in [ENTITY_SECURITY_FOUNDATION.md](../04-standards/ENTITY_SECURITY_FOUNDATION.md)
and a dedicated roadmap phase, CRM-P0-SEC, scheduled ahead of CRM-P1's
write path in [MASTER_DEVELOPMENT_ROADMAP.md](MASTER_DEVELOPMENT_ROADMAP.md).
Tracked as REQ-SEC-01..03 in [REQUIREMENTS_TRACEABILITY_MATRIX.md](REQUIREMENTS_TRACEABILITY_MATRIX.md).

**Explicitly not resolved by this scheduling change:** no application
source was modified; `requireEntity`/`sessionStore`/`activeEntityId`
remain exactly as previously documented. The existing fresh-query
read-path pattern remains safe and unaffected (ENTITY_SECURITY_FOUNDATION.md
§1); only the write-path gap is newly scheduled for a fix, not fixed.

## CRM-P0-SEC Implementation — Evidence-Backed Partial Progress (2026-12-12)

Per the owner's explicit CRM-P0-SEC implementation authorization. **P0-R01 and P0-R04 are
NOT marked resolved by this entry** — a genuine partial-mitigation status, evidence-backed,
is recorded instead.

**P0-R01 (shared-session cross-tab entity context):** `requireEntity` (middleware/
requireEntity.ts) now accepts an explicit, request-bound `?entityId=` query parameter,
validated fresh against live grants with no silent fallback, applied uniformly across all
seven route files that use this middleware (dashboard, leads + lead workspace, products,
quotations, reminders, reports). Proven with a genuine concurrent cross-tab test (two
simultaneous requests sharing one session, one switching entity, one holding an explicit
different entity — security-tests/entityIsolation.test.ts describe block 17) — 95/95 passing.
**Not resolved:** the frontend has not been migrated to send `?entityId=`; until it is, the
real application's requests still rely on the pre-existing session-default path, so the
cross-tab risk in actual use is unchanged by this backend-only mechanism. Candidate
resolution only once the frontend migration (not in this phase's scope as implemented) lands
and is itself tested.

**P0-R04 (concurrent authorization):** demonstrated and fixed on one representative write
path only — `POST /api/leads`, using a `prisma.$transaction`-scoped re-check of the caller's
live grant immediately before the insert, proven with a genuine concurrent-request test
(grant revoked mid-request; no row commits under the revoked grant in either race outcome).
**Not resolved generally:** every other entity-scoped mutation (quotations, products,
reminders, document upload/delete) still has the same middleware-check-then-later-write gap
this phase set out to close; only one instance of the pattern was actually applied and
tested.

**Evidence:** 95/95 backend security tests passing (87 pre-existing + 8 new), 98/98 frontend
(unchanged, no frontend source touched), clean TypeScript build both sides, dev.local.sqlite
checksum unchanged (`eeaf0807f0bca1cb9a02e52da76a888c40a4254da8c8858f28c946802c17e92b`,
confirmed before and after). No schema, dependency, or production change.

Status: **REVIEW_PENDING.** Stopped for independent review per the owner's explicit
instruction; HEAD remains `9235cf4` (no commit made this phase).

## CRM-P0-SEC Completion Round — Independent Review Corrections Applied (2026-12-12)

The entry immediately above describes the FIRST implementation pass, which independent
review found insufficient (session fallback still present for business operations; the
"transaction-scoped" P0-R04 check queried the global Prisma client, not the transaction
client, so it was not actually transaction-scoped; frontend migration incorrectly treated as
out of scope; weak, non-deterministic concurrency evidence). Corrections applied:

- **Session fallback removed entirely** for every entity-scoped business route. No business
  request can rely on `req.session.activeEntityId` any more; it remains meaningful only for
  `PATCH /api/auth/entity` / `GET /api/auth/me` (UI selection).
- **Transaction-client defect fixed.** `resolveEntityContext` now accepts the actual `tx`
  client; `routes/leads.ts` passes it, so the create/update re-check is genuinely
  transaction-scoped against SQLite's single-writer serialization, not a separate
  unprotected read that happened to be written inside a transaction callback.
- **Frontend migration completed**, not deferred: the dashboard (the one existing
  entity-scoped business consumer in the editable application) now sends its captured
  `activeEntityId` explicitly.
- **Deterministic concurrency evidence added** (sequential-ordering scenarios A/B proving
  the exact race outcome, plus scenario C for genuine concurrent contention, plus real
  authenticated-endpoint-driven actor deactivation), not relying on `Promise.all` outcome
  ambiguity alone.

**P0-R01: still NOT marked resolved.** The mechanism and its one frontend consumer are now
both implemented and tested. Not resolved because: the mechanism has not been proven for
every entity-scoped business flow in actual end-user traffic beyond the dashboard (there is,
at present, no other business-data frontend to migrate — see IMPLEMENTATION_STATUS_REGISTER.md
Section C — so this is complete for what exists today, but P0-R01 as a general application
property remains open pending every future frontend module repeating this pattern), and
cross-tab/stale-cache frontend behaviour (query-key consistency, stale-response protection)
has only one consumer's worth of verification, not a general audit.

**P0-R04: still NOT marked resolved generally.** Demonstrated correctly, with a genuinely
transaction-scoped mechanism and deterministic evidence, on exactly two routes (`POST`/
`PATCH /api/leads/:id`). Every other listed mutation in ENTITY_SECURITY_FOUNDATION.md's route
coverage matrix still has only the middleware-level check.

**Evidence:** 111/111 backend security tests (87 pre-existing + 24 new/corrected this
completion round), 98/98 frontend, clean TypeScript both sides, clean production build,
dev.local.sqlite checksum unchanged (confirmed before/after), zero schema/dependency/
production changes. Re-run three times to confirm the concurrency tests are not flaky.

Status: **REVIEW_PENDING.** Not self-declared accepted. Stopped for independent review before
any Git checkpoint, per the owner's explicit instruction; HEAD remains `9235cf4`.

## CRM-P0-SEC final source-review corrections (2026-12-12)

**Correcting a framing error from the prior final-verification pass:** that pass's own report
stated "this pass did not touch session/entity-context code" and treated P0-R01/P0-R04 as
untouched. The independent review correctly rejected the P0-R04 half of that framing — P0-R04
("an actor's own authorization, or any permission re-checked only once at request start, can go
stale before a later write actually commits") is not a side concern CRM-P0-SEC happens not to
touch; it is this phase's central subject. The corrected, accurate statement:

- **P0-R04 — mitigation broadened and more thoroughly verified, NOT newly "resolved."** This
  correction round extended the same transaction-scoped fresh-authorization pattern
  (`authorizeMutation`) to cover: the quotation submission pipeline's own internal persistence
  boundaries (`submitQuotation.ts` — draft save, documentContent save, document storage, and
  the release+snapshot step, previously using a narrower actor-only check or no check at all);
  a genuinely global resource via a new sibling helper, `authorizeGlobalMutation` (the
  quotation-sheet layout, and the Users administration routes, previously role-only at the
  write boundary); and issuing-entity eligibility specifically (previously checked only before
  the transaction, in `quotationWizard.ts` and now also `submitQuotation.ts`). Each of these is
  now backed by a deterministic test — most as service-level evidence (calling the helper
  directly, not through HTTP), per the independent review's own instruction to distinguish that
  from concurrent-HTTP evidence, which this codebase still cannot safely construct (see the
  existing P0-R04 entries above for why). **Still not claimed:** full, uniform coverage of
  every mutation in the codebase (this round's scope was the specific gaps the review named,
  not an exhaustive sweep), and no live concurrent-request reproduction (the same constraint
  documented throughout this risk register).
- **P0-R01 (shared `activeEntityId` across browser tabs)** genuinely was not touched by this
  correction round — none of the six corrections (submission authorization, global mutation
  authorization, lead-file cleanup ordering, the two test fixes, issuing-entity re-checks) is
  session or tab-context code. This is accurately unaffected, not dismissed.

A real, previously-undetected bug was also found and fixed during this round, independent of
P0-R01/P0-R04: Lead deletion's file cleanup queried `LeadDocument` rows by `leadId` AFTER the
`Lead` row (and its cascade-deleted `LeadDocument` rows) had already been deleted, so it always
found zero documents and silently orphaned every deleted lead's uploaded files. Fixed by
capturing document paths inside the same transaction, before the delete. See
[CRM_P0_SEC_FINAL_CORRECTIONS_RESPONSE_MATRIX.md](CRM_P0_SEC_FINAL_CORRECTIONS_RESPONSE_MATRIX.md)
for the full finding-by-finding response and
[CRM_P0_SEC_FINAL_VERIFICATION_REPORT.md](CRM_P0_SEC_FINAL_VERIFICATION_REPORT.md) for the prior
round this one corrects.

## CRM-P0-SEC round-3 minimal corrections (2026-12-12, same day, third round)

A second independent inspection accepted round 2's results and returned four further targeted
corrections, all applied — full finding-by-finding detail in
[CRM_P0_SEC_FINAL_CORRECTIONS_RESPONSE_MATRIX.md](CRM_P0_SEC_FINAL_CORRECTIONS_RESPONSE_MATRIX.md)'s
"Round 3" section. Relevant to P0-R04 specifically:

- A critical defect in round 2's own fix was found and corrected: `submitQuotation.ts`'s
  failure-cleanup path still called `deleteQuotationRevisionSnapshot(leadId, revision)`
  unconditionally, even though `freezeQuotationRevisionSnapshot` now runs inside
  `finalizeSubmitRelease`'s own transaction (and therefore rolls back automatically on
  failure). That call was scoped only by (leadId, revision) — not a key that identifies one
  individual submission attempt's own snapshot — so a losing attempt in a genuine concurrent
  double-submission could have deleted a winning, already-committed attempt's snapshot. This
  is now removed entirely (confirmed as its only caller in the codebase), closing a real,
  self-inflicted gap in this phase's own P0-R04 mitigation rather than merely narrowing it.
  Verified by a new test using two real, concurrent `submitQuotation()` calls against the same
  quotation (SQLite's single-writer serialization makes the outcome deterministic, not racy).
- Issuing-entity re-authorization (P0-R04-relevant: an actor's eligibility to issue from a
  given entity can change between an initial check and a later write) is now applied
  consistently across every real persistence step in `submitQuotation.ts`, not only the draft
  save and the release — the documentContent save and the document-storage step were missed in
  round 2 and are now covered. `loadIssuableEntities` also gained a missing `entity.active`
  filter on its ordinary-user path (the super_admin path already had it), so a user's retained
  grant on a since-deactivated entity can no longer be treated as issuable.
- `users.ts`'s three admin routes now explicitly handle `MutationAuthorizationError` in their
  catch blocks (it was previously unhandled there, even though the routes' own transactions
  throw it via `authorizeGlobalMutation`) — a correctness gap in round 2's own rollout, not a
  new finding about P0-R04 itself.

**Still not claimed, unchanged from round 2:** full, uniform coverage of every mutation in the
codebase; no live concurrent-request reproduction beyond the deterministic SQLite-serialization
technique used in this round's and prior rounds' tests. **P0-R01** was not touched by this
round either — none of its four corrections is session or tab-context code.

136/136 backend security (up from 133) + 100/100 frontend. Clean typecheck/build/
`git diff --check`/DB integrity on both ends. Before/after `dev.local.sqlite` checksums
identical. HEAD remains `9235cf4`. Nothing committed. Stopped again for independent review.

## P0-R06 (new) — DB-C00 test-isolation gap allowed a disposable-suite test file to write into
## the preserved security database (2026-12-12)

**Risk, as it actually occurred (not hypothetical):** `vitest.security.config.ts`'s own test
discovery was a broad glob (`include: ["security-tests/**/*.test.ts"]`) plus a hand-maintained
`exclude` list. When `security-tests/dbC00/dbC00.test.ts` was added (its own disposable-database
suite, meant to run only under `vitest.dbc00.config.ts`), the `exclude` list was not updated in
the same step, so one `npm run test:security` invocation picked up `dbC00.test.ts` and ran its
`beforeAll` fixture — real `Entity`/`NumberingConfiguration`/`NumberingAllocation`/
`NumberingSequenceState`/`EntityConfiguration`/`EntityConfigurationAuditLog` writes — against
`crm.security.v3.test.sqlite`, the preserved DB-A security database, instead of its own fresh
`crm.security.db-c00.test.sqlite`. This is a genuine preservation-boundary violation: a database
this project treats as "preserved" (not a freely disposable/recreatable one, unlike `dbB`'s and
`dbC00`'s own databases) received unintended writes from an unrelated test suite.

**What was found and corrected, same session:**
1. `vitest.security.config.ts` (and, defensively, `vitest.dbb.config.ts`/`vitest.dbc00.config.ts`)
   changed from a glob-plus-exclude pattern to an explicit, single-file `include` list per suite
   — see DECISION_LOG.md's matching entry. This removes the actual mechanism of the defect: a
   new file anywhere under `security-tests/` can no longer be auto-discovered by a config that
   does not explicitly name it.
2. The specific stray rows the incident run inserted were identified by direct query
   (four `Entity` rows with `dbc00`-pattern codes/names, and everything referencing them) and
   removed in foreign-key-safe order via `sqlite3`, confirmed clean by
   `PRAGMA integrity_check`/`PRAGMA foreign_key_check` immediately after, and by a subsequent full
   179/179 `test:security` re-run (which itself further rewrote the database via its own normal,
   pre-existing wipe-and-reseed fixture cycle — see the limitation below).

**What this does NOT establish, and must not be claimed (per the owner's focused-closure
instruction, section 2) — recorded here precisely, not minimized or overstated:**
- **No pre-incident checksum exists.** This project never recorded a SHA-256 (or other) checksum
  of `crm.security.v3.test.sqlite` before this incident occurred — there was no standing practice
  of checksumming this particular database between ordinary test runs (unlike `dev.local.sqlite`,
  which prior sprints did checksum before/after). Without a pre-incident checksum or an
  independent backup, **it is not possible to prove the database is byte-identical to, or fully
  restored to, its exact pre-incident state** — only that the specific stray rows this incident is
  known to have added are now absent, and that `integrity_check`/`foreign_key_check` both pass.
- **The database has been written to again since the cleanup**, by this project's own normal,
  pre-existing test lifecycle: `seedSecurityTestData()`'s `beforeAll` wipes and recreates its
  fixture rows (personas, UAE/India entities, leads, quotations, documents) on every
  `test:security` run, by design, since Sprint 0.2A — this is not new behaviour introduced by this
  incident or its correction, but it does mean autoincrement ids have advanced further
  (e.g. the fixture's own `uae`/`india` `Entity` rows are now ids 11/12, having been 5/6 at one
  point and lower before that, purely from this database's own normal recreate-every-run
  lifecycle) and the file's own checksum changes on every run regardless of this incident.
- **Current state, recorded as of this entry, read-only (no further write performed to produce
  these numbers):** canonical absolute path
  `E:\Testron-ONE-Workspace\apps\api\prisma\crm.security.v3.test.sqlite`; current SHA-256
  `f55860c5ff6b100108507a3649144abbc2e1ee111a03805124fc858fee62acd9`; no `-wal`, `-shm`, or
  `-journal` sidecar files present (fully checkpointed, single-file state); `PRAGMA
  integrity_check` → `ok`; `PRAGMA foreign_key_check` → no violations; `Entity` table contains
  exactly 2 rows (`uae`, `india`, ids 11/12 — the fixture's own real entities, no `dbc00`-pattern
  code present); `NumberingConfiguration`/`NumberingAllocation`/`NumberingSequenceState`/
  `EntityConfiguration`/`EntityConfigurationAuditLog` all contain 0 rows (this fixture's own
  `seedSecurityTestData()` never writes to these four tables, so 0 is the expected steady state,
  not merely "stray rows absent"). This is the state as of the last `test:security` run performed
  before this focused-closure instruction's "discontinue writable testing" directive took effect;
  **no further write to this file has been or will be performed** without separate owner
  authorization.
- **Data sensitivity**: every row in this database, including the incident's stray rows, is
  synthetic fixture data under `@security-test.invalid` emails and fictional entity codes — this
  is not, and must not be characterized as, real customer data loss.

**Status: OPEN, not resolved.** The preservation-boundary violation itself is corrected (cause
fixed, known stray rows removed, integrity verified); the inability to prove byte-identical
restoration is a permanent evidentiary limitation of this incident, not something further
cleanup can fix retroactively. No further write to `crm.security.v3.test.sqlite` is authorized
pending owner decision on whether a going-forward checksum baseline should be established for it
(mirroring `dev.local.sqlite`'s own existing practice).

Status: **REVIEW_PENDING.** HEAD remains `9235cf4`. No commit made.

**DB-C02 note (2026-12-13), does not resolve P0-R06:** DB-C02 (REVIEW_PENDING — see
IMPLEMENTATION_STATUS_REGISTER.md and SESSION_HANDOVER.md) added a single environment registry
(`environmentRegistry.cjs`) plus a fail-closed TypeScript path/filesystem-identity guard
(`databasePathGuard.ts`) consulted by every dev/test entry point this session touched. Had that
registry and guard existed at the time, the specific mechanism of this incident — a test suite's
own config silently writing into `crm.security.v3.test.sqlite` instead of its intended disposable
target — is a materially different class of mistake (test-discovery `include`/`exclude` scope,
not a `DATABASE_URL`/path resolution error) and is **not** claimed to be prevented by DB-C02's
guard; the two are separate defenses for separate failure modes, and this entry's "no further
write... pending owner decision" restriction is unaffected and still in force.
`crm.security.v3.test.sqlite`'s checksum was re-confirmed identical
(`f55860c5ff6b100108507a3649144abbc2e1ee111a03805124fc858fee62acd9`) throughout DB-C02's work.

**DB-C04 note (2026-12-13) — a new risk found and closed, not previously tracked:** during
DB-C04's mandatory existing-suite integration, direct inspection found `src/lib/mailer.ts`'s
`smtpConfigured()` was presence-only (checked only that `SMTP_HOST`/`SMTP_USER`/`SMTP_PASS`
were non-empty), with no environment-level check at all — a local-development `.env` with a
reminders/release/enquiry email flag enabled and synthetic-looking SMTP values present would
have genuinely attempted a real outbound send, nothing in the application itself stopped it.
Fixed: `smtpConfigured()` now also requires `process.env.NODE_ENV === "production"`. This was
not previously a tracked P0 risk; it is recorded here as closed on fix, with a test
(`security-tests/dbC04/dbC04ProhibitedIntegrationRefusal.test.ts`) demonstrating refusal with
full synthetic credentials present. P0-R01 is unaffected by this entry — the new cross-session
CSRF-secret-binding test added alongside this (`security-tests/entityIsolation.test.ts`) is
reasoning in support of DB-C03's own cookie-namespacing fix, not a claim that P0-R01 itself is
resolved; it remains open exactly as DB-C03's own section above states.

**DB-C04 Final Evidence Closure note (2026-12-13) — the same risk area reopened and closed more
strongly:** the `NODE_ENV === "production"` fix above was itself still gated by a second,
independent caller-controlled flag (`EXTERNAL_DELIVERY_AUTHORIZED`), which direct inspection
confirmed was just another ordinary environment variable — not tied to anything the application
had actually verified about its own running environment. Fixed: `smtpConfigured()` now instead
requires the positively-validated environment identity `runStartupDatabaseGate()` establishes at
startup (`src/lib/validatedEnvironment.ts`) to resolve, in the registry (`environmentRegistry.cjs`
via `environmentRegistryAccess.ts`), to an environment whose own `permissions.externalDelivery`
is explicitly `true`. No environment defined today sets this, including "G" (the still-
unauthorized future-production placeholder), and the validated identity is never set inside an
ordinary test run — so no currently authorized local-development or disposable test environment
can activate real delivery under any combination of `NODE_ENV`, feature flags, or environment
variables. Confirmed by a fresh full regression (465/465) and the updated
`dbC04ProhibitedIntegrationRefusal.test.ts` cases after this change.

**DB-C04 Independent Source Review note (2026-12-13) — transport-level enforcement added, one
level deeper than the registry check above:** a second independent review directly executed
`sendMail()` and found it created a transport and attempted delivery unconditionally, trusting
every caller to have already checked `smtpConfigured()` first — the registry-backed check above
was real and correct, but was not itself enforced at the one place a transport is actually
constructed. `sendMail()` now calls `smtpConfigured()` itself and throws, before constructing
any transport, if authorization is absent. No new environment-variable override was
introduced — the same validated-environment-identity mechanism is reused, enforced at one
additional point. New mocked-transport tests prove `nodemailer.createTransport` is never
reached when unauthorized.

## P0-R07 (new, closed on fix) — abandoned run-owned environments retained authorization
(DB-C04 Independent Source Review, 2026-12-13)

A second independent review directly executed `assertRunOwnedDatabaseConfigured()`/
`assertRunScopedStartupAuthorization()` in an isolated scratch environment and reproduced: a
child process creates a genuine run-owned environment, exits without cleanup, its pid is
confirmed no longer running, and the abandoned run was still accepted by the authorization
guard. The guard checked only structural identity (an OWNER.json marker plus the central
append-only registry entry's cross-check, both already DB-C04's own corrections) and never
checked whether the owning process was still alive at all — not "an imperfect liveness check,"
but no check of that kind whatsoever.

**Fixed:** `scripts/lib/runOwnedEnvironment.cjs` gained `getProcessStartTimeMs(pid)` (the OS's
own record of a process's start time — PowerShell `Get-Process` on Windows, `/proc/<pid>/stat`
on POSIX; any failure returns `null`, never a false "alive") and `verifyLiveOwnership(marker)`,
which requires both `isPidAlive(marker.pid)` AND a current start time matching the one recorded
once, at creation, in the run's own marker (`ownerStartTimeMs`). This specifically defeats PID
reuse: a reused pid is reported "alive" by a bare existence check, but it receives a brand-new
OS-recorded start time the instant a different process is assigned that pid number, so the
comparison fails and the run is correctly treated as abandoned. A marker with no recorded start
time (predates this fix) or an undeterminable start time fails closed, never open. Wired into
the single shared authorization path every suite and real application startup
(`assertRunScopedStartupAuthorization`) goes through. `listAbandonedRuns()` (still read-only,
never deletes) now uses the same mechanism, which also resolves the previously-noted `EPERM`-
as-alive limitation for that inventory tool as a side effect (an `EPERM` pid's start time
cannot normally be queried either, so it now also fails closed and is correctly reported
abandoned). No automatic garbage-collection system was added. Confirmed resolved by direct,
faithful reproduction tests (owner-exits-without-cleanup using a genuinely-exited child
process's own dead pid; a controlled PID-reuse simulation; a stale registry entry) in
`security-tests/dbC04/dbC04IndependentReviewCorrections.test.ts`, not merely re-asserted.

## P0-R08 (new, closed on fix) — filesystem aliases bypassed run-scoped authorization
(DB-C04 Independent Source Review, 2026-12-13)

The same review independently created synthetic symlink and hard-link database/upload-root
aliases and confirmed both were accepted by the run-scoped authorization guard
(`testRunEnvironment.ts`), which had no filesystem-alias protection of any kind — unlike the
STATIC registry path (`databasePathGuard.ts`), which already had some, but whose own hard-link
claim was also found to be factually incorrect (`realpath()` resolves symlink chains only; a
hard link's own realpath is simply itself, so the prior code could never have caught one).

**Fixed:** `databasePathGuard.ts`'s leaf-alias check now additionally rejects a database or
sidecar file with more than one hard link (`nlink > 1`), and its misleading comment was
corrected. A new shared `assertNoFilesystemAliasing(targetPath, root, options)` combines the
ancestor-reparse-point check with the corrected leaf-alias check into one implementation, now
applied identically to both the STATIC path (`validateDatabaseUrl`/`validateUploadRoot`) and
the RUN_SCOPED path (`assertPreConnectRunOwnership`/`assertUploadRootBelongsToRun`/
`assertRunOwnedDatabaseConfigured`) — one function, not two divergent ones. Confirmed resolved
by direct tests creating real hard-linked database files and symlinked ancestor directories
against the actual run-owned guard, plus new hard-link/upload-root-symlink tests against the
STATIC guard.

**DB-C05 note (2026-12-14): P0-R01, P0-R04, P0-R05, P0-R06 all preserved, unchanged, untouched.**
DB-C05 (configuration-initialization only) added no HTTP route, no session/entity-context
change, no quotation/pipeline logic change, and no test-isolation mechanism of its own — it
reuses the existing DB-C03/DB-C04 run-owned + capability-token authorization and schema-identity
verification exactly as they are. None of the four risks above are within its scope, and none
of its new code paths interacts with any of them.

**DB-C06 note (2026-12-14): P0-R01, P0-R04, P0-R05, P0-R06 all preserved, unchanged, untouched.**
DB-C06 (administrator provisioning only, against run-owned disposable databases with synthetic
credentials this phase) added no HTTP route, no session/entity-context change, no quotation/
pipeline logic change, and reuses the existing DB-C03/DB-C04/DB-C05 run-owned + capability-token
authorization and schema-identity verification exactly as they are, plus one additive Prisma
model with no column change to any existing table. None of the four risks above are within its
scope, and none of its new code paths interacts with any of them. No real owner credential was
collected or handled anywhere in this phase.

# Entity Isolation Test Matrix

Status: **EXECUTED** (Sprint 0.2A, 2026-12-08; extended Sprint 0.2B, 2026-12-08; extended Sprint 0.2C, 2026-12-08; extended Sprint 0.2D, 2026-12-08). The isolated test suite described in this document has been built, run, and reviewed, then extended with P0-002, P0-003 and P0-004 remediations and their regression tests. Execution command and environment are documented in [SESSION_HANDOVER.md](SESSION_HANDOVER.md#sprint-02a--security-testing-foundation-2026-12-08). Live/runtime results for the flagged risks are in [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md#sprint-02a--security-testing-foundation-live-reproduction-results-2026-12-08).

**A passing test is not, by itself, evidence that the application is secure.** Several of the cases below are *defect-reproduction* tests: the assertion documents known-insecure behaviour, and the test passes *because* the application currently behaves insecurely. These are marked **DEFECT** in the classification column. A passing **SECURE** test enforces an expected security boundary. A passing **DOCUMENTS** test records existing application behaviour that is neither a confirmed defect nor a security boundary claim (a capability, a default, or a pending product decision).

**Sprint 0.2B update:** the P0-002 defect-reproduction case (row 22 below) has been converted into a secure-behaviour assertion and is now classified **SECURE**, following the application fix described in [SESSION_HANDOVER.md](SESSION_HANDOVER.md#sprint-02b--inactive-entity-access-protection-2026-12-08). P0-004 was still a **DEFECT** case at this point in the project's history (fixed later, Sprint 0.2D — see below); P0-003 and P0-R01 remained untouched that sprint.

**Sprint 0.2C update:** P0-003 (row 23, previously a non-reproducing DOCUMENTS placeholder) has been replaced with 9 real cases, 2 of which are genuine live reproductions of the TOCTOU race and 7 of which are regression/preservation cases for the fix (then extended to 11 cases, see below). Classified **SECURE** below. P0-004 and P0-R01 remain untouched, per Sprint 0.2C's explicit scope limit to P0-003 only.

**Sprint 0.2D update:** P0-004 (row 24, previously a single live-reproduction **DEFECT** case) has been replaced with 12 cases (24a–24l) following the fix described in [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md#p0-004--resolved-locally-sprint-02d-2026-12-08). P0-R01 and the newly identified P0-R04 remain untouched, per Sprint 0.2D's explicit scope limit to P0-004 only.

## Execution summary

- Command: `npm run test:security -w @testron/api` (run from the repository root as a workspace script, or `npm run test:security` from `apps/api`).
- Test file: [`apps/api/security-tests/entityIsolation.test.ts`](../../apps/api/security-tests/entityIsolation.test.ts).
- Sprint 0.2A baseline: executed **twice** in direct succession, **29/29 passing both runs**.
- Sprint 0.2B: test-first evidence captured by temporarily reverting the application fix (`git stash` on the three changed source files only, never the test file) and re-running — **7 of the new/updated P0-002 cases failed exactly as predicted** (actual `200`, expected `403`), while all 29 pre-existing cases kept passing, confirming the failures were the defect itself, not a fixture or configuration error. The fix was then restored and the full suite — now 36 cases — was run **twice** in direct succession, **36/36 passing both runs**.
- Sprint 0.2C: test-first evidence captured the same way (`git stash` on `lib/lastAdmin.ts` and `routes/users.ts` only). Against the unfixed code, the concurrency-race cases failed with the genuine prohibited final state (`[200, 200]` — both concurrent requests succeeded, zeroing the active admin/super_admin-tier headcount), confirmed reproducible in a 20-iteration stress probe run separately before committing to the final assertions (20/20 double-successes against the unfixed code). The other, non-concurrency P0-003 cases passed even against the unfixed code, since they exercise paths the original per-role, non-atomic checks already protected sequentially (only genuine concurrency opened the gap — see [ENTITY_SECURITY_MODEL.md](../04-standards/ENTITY_SECURITY_MODEL.md#g-02-combined-adminsuper_admin-removal--resolved-locally-sprint-02c-2026-12-08)). The fix was restored and the full suite — now 44 cases — was run **twice** in direct succession, **44/44 passing both runs**, plus 5 additional standalone re-runs of just the 2 race cases (10 total race attempts).
- Sprint 0.2C final verification round: 2 more concurrency variants added (role-demotion race, mixed deactivation+demotion race — rows 23j/23k below), per an explicit request to cover concurrent demotion and mixed concurrent cases. Test-first verified the same way: both failed against the unfixed code with the genuine `[200, 200]` prohibited state (4 total race failures that round, all genuine). The full suite — now **46 cases** — was run **twice** in direct succession, **46/46 passing both runs**, plus 3 further standalone re-runs of all 4 race cases (12 more race attempts) — **22 total race attempts across the whole sprint, 0 double-successes post-fix**.
- Sprint 0.2D: test-first evidence captured by reverting only `routes/quotationSheets.ts` (`git stash push -- apps/api/src/routes/quotationSheets.ts`). Against the unfixed route, exactly 5 of the 12 new/replaced P0-004 cases failed as predicted (actual `200`, expected `403`), while the other 52 pre-existing cases passed unaffected — confirming the failures were the defect itself. Fix restored (`git stash pop`, `git stash list` confirmed empty). The full suite — now **57 cases** — was run **twice** in direct succession, **57/57 passing both runs**.
- Fixture reset mechanism: `seedSecurityTestData()` (called once in a top-level `beforeAll`) deletes all rows this fixture set owns (`UserModuleGrant`, `UserEntityAccess`, `EditAuditLog`, `QuotationLineItem`, `Quotation`, `LeadDocument`, `Activity`, `Lead`, `User`, `EntityCountry`, `Entity`, `NumberSequence`) and recreates them from scratch on every run, so the two executions started from an identical, deterministic state rather than relying on idempotent upserts. Individual tests that mutate a row mid-test (permission revocation, P0-002/0.2B cases) explicitly restore it in a `finally` block before returning, so test order within the file does not matter.
- Every test that asserts a denial (401/403/404) is followed, where the assertion itself does not already prove it, by the natural absence of any further successful mutation in that test — several Sprint 0.2A and 0.2B cases explicitly re-query the database (grant counts, lead counts, quotation counts) after the denial to confirm no unauthorized state change occurred beyond the one the test itself made and then reverted.

## Synthetic test personas (as implemented)

Defined in [`apps/api/security-tests/fixtures/personas.ts`](../../apps/api/security-tests/fixtures/personas.ts); emails are fixed `@security-test.invalid` fixture values, never real addresses.

| Persona key | Role | Entity grants | Module grants | Active | Notes |
|---|---|---|---|---|---|
| `superAdmin` | super_admin | UAE + India (`grantAllEntityAccess`) | all (implicit, role-based bypass) | yes | |
| `secondSuperAdmin` | super_admin | UAE + India | all (implicit) | yes | **New, Sprint 0.2C** — the second super_admin needed for a genuine (non-self) last-super_admin reproduction |
| `adminUae` | admin | UAE only | role-default admin set **+ explicit `quotation_sheets`** | yes | The explicit extra grant is the P0-004 test fixture — see cases 24a–24l below |
| `adminIndia` | admin | India only | role-default admin set | yes | |
| `raceAdmin` | admin | UAE only | role-default admin set | yes | **New, Sprint 0.2C** — a third admin with no owned leads, used to pin the admin-tier pool to exactly 2 for the race reproduction without disturbing `adminUae`/`adminIndia`'s other-test dependencies |
| `salesUae` | sales | UAE only | role-default sales set (`dashboard`, `leads`, `reminders`, `quotations` — no `reports`) | yes | |
| `salesIndia` | sales | India only | role-default sales set | yes | |
| `noAccess` | sales | none (0 grants) | role-default sales set | yes | Reproduces the original Sprint 0.1 condition deliberately |
| `revoked` | sales | UAE (revoked and restored mid-test) | role-default sales set | yes | |
| `inactive` | sales | UAE | role-default sales set | **no** (`active: false`) | |
| *(unauthenticated)* | — | — | — | — | No persona row; tests send no session cookie at all |

The second `admin`/`super_admin` pair planned for a true P0-003 reproduction (`raceAdmin`, `secondSuperAdmin`) was added in Sprint 0.2C — see the P0-003 rows below.

## Test cases, as implemented, with classification

Classification: **SECURE** = enforces an expected security boundary (a passing test is good news). **DEFECT** = reproduces known-insecure behaviour (a passing test documents a live defect — do not read it as "secure"). **DOCUMENTS** = records existing, non-boundary behaviour (a capability, a default, session architecture, or a check too weak to prove the property it's named for).

| # | Test (describe > it) | Classification | Expected result | Verifies / documents |
|---|---|---|---|---|
| 1 | 1. Authentication > case 1: inactive user cannot log in | SECURE | 401 | Inactive users cannot authenticate |
| 2 | 1. Authentication > case 2: wrong password returns generic 401 | SECURE | 401, generic message | No user-existence disclosure via login error |
| 3 | 1. Authentication > case 3: unauthenticated `/api/auth/me` rejected | SECURE | 401 | Baseline auth gate |
| 4 | 1. Authentication > case 3b: unauthenticated entity-gated route rejected | SECURE | 401 | Auth gate runs before any entity check |
| 5 | 2. CSRF > rejects request with no CSRF token | SECURE | 403, "session expired" | CSRF enforcement on state-changing requests |
| 6 | 2. CSRF > accepts request with correct CSRF token | DOCUMENTS | 200 | Confirms the CSRF mechanism itself works (positive control for case 5 — without this, case 5 could pass for the wrong reason) |
| 7 | 3. Entity switching > case 4: cannot switch to an ungranted entity | SECURE | 403 | Entity-switch validates against the caller's own grants |
| 8 | 3. Entity switching > case 5: super admin switches between granted entities | DOCUMENTS | 200, `activeEntityId` updates | Capability confirmation, not a boundary test |
| 9 | 3. Entity switching > default entity on login | DOCUMENTS | `activeEntityId` = lowest granted entity id | Existing default-selection behaviour (relevant to REQ-ENT planning items) |
| 10 | 4. Lead isolation > case 7: sales sees only own-entity, own-owner leads | SECURE | 200, filtered list | Entity + ownership scoping for `sales` |
| 11 | 4. Lead isolation > case 8: admin sees all leads in active entity | DOCUMENTS | 200, includes fixture lead | Confirms intended admin scope (entity-wide, not ownership-limited) — a capability, not a boundary |
| 12 | 4. Lead isolation > case 9: cross-entity lead → 404 | SECURE | 404 (not 403) | No cross-entity existence disclosure |
| 13 | 4. Lead isolation > case 10: right entity, wrong owner → 403 | SECURE | 403 | Ownership check distinct from entity check |
| 14 | 4. Lead isolation > direct record-ID manipulation (non-existent vs cross-entity) | SECURE | Identical status + body shape | Confirms a manipulated ID cannot be distinguished from a genuinely non-existent one |
| 15 | 5. Quotation isolation > case 12: `/:leadId/changes` cross-entity → 404 | SECURE | 404 | The route's own inline entity check (bypasses router-level `requireModule`) |
| 16 | 5. Quotation isolation > quotation detail reachable (own entity) | DOCUMENTS | 200 | Positive-path confirmation, not a boundary test |
| 17 | 6. Document isolation > case 14: cross-entity document download → 404 | SECURE | 404 | Document access inherits lead-level entity isolation |
| 18 | 6. Document isolation > right document, right entity succeeds | DOCUMENTS | 200 | Positive-path confirmation |
| 19 | 7. Module/role enforcement > sales blocked from edit-audit export | SECURE | 403 | Role gate independent of entity/module |
| 20 | 7. Module/role enforcement > no entity grants → 403 "No entity access configured" | SECURE | 403 | Reproduces/confirms the original Sprint 0.1 finding still holds for a genuinely-ungranted user (this is the *correct* behaviour for this persona, not the P0-001 defect — P0-001 was the local seed script bypassing this same correct check) |
| 21 | 8. Permission revocation > revoking the only grant takes effect on the next request | SECURE | 403 on the very next request, no logout needed | Fresh-query authorization — no stale-permission caching |
| 22 | 9. P0-002 > denies switching into a just-deactivated entity | **SECURE** (Sprint 0.2B — converted from DEFECT) | 403; grant and lead counts unchanged | P0-002 fix: entity-switch now checks `Entity.active` |
| 22b | 9. P0-002 > denies continuing an existing session's operations once the entity goes inactive mid-session | **SECURE** (Sprint 0.2B, new) | 403, `"This entity is no longer active. Select another entity to continue."` | No silent fallback to a different entity for an in-flight session |
| 22c | 9. P0-002 > super_admin does not bypass the inactive-entity restriction | **SECURE** (Sprint 0.2B, new) | 403 on both an in-flight session and a fresh switch attempt | Confirms no role, including `super_admin`, bypasses this check |
| 22d | 9. P0-002 > authorized switching to an active entity still succeeds | **SECURE** (Sprint 0.2B, new — regression) | 200 | Confirms the fix does not block legitimate switches |
| 22e | 9. P0-002 > reactivating an entity restores operational eligibility | **SECURE** (Sprint 0.2B, new) | 403 before reactivation, 200 after | Reactivation path works; no permanent lockout |
| 22f | 9. P0-002 > default entity selection never selects an inactive entity | **SECURE** (Sprint 0.2B, new) | `activeEntityId` skips the inactive, lower-id entity | Confirms `sessionUser.ts` default-selection fix |
| 22g | 9. P0-002 > a user whose only granted entity is deactivated gets a controlled 403 | **SECURE** (Sprint 0.2B, new) | 403 `"No entity access configured"` | Zero-eligible-active-entity case; distinct from case 22b's "other active grant remains" case |
| 22h | 9. P0-002 > a denied switch attempt makes no unauthorized business-data change | **SECURE** (Sprint 0.2B, new) | Lead/quotation counts unchanged after the denial | Explicit no-side-effect check |
| 23 | 10. P0-003 > concurrent requests deactivating the last two active admins cannot both succeed | **SECURE** (Sprint 0.2C — live reproduction + fix) | exactly one `200`, one `400`; active-admin count stays ≥1 | **Live reproduction of the P0-003 race** — pre-fix, 20/20 attempts returned `[200,200]` (both succeeded); see "P0-003 — administrator removal protection" below |
| 23b | 10. P0-003 > sequential two-actor removal: the second deactivation is blocked once one admin remains | **SECURE** (Sprint 0.2C, new) | `200` then `400` `"Cannot remove the last active admin."` | Confirms the simple sequential case was already safe; isolates that only concurrency opened the gap |
| 23c | 10. P0-003 > denies demoting the last active admin to a non-admin role | **SECURE** (Sprint 0.2C, new) | `400` `"Cannot remove the last active admin."`; role unchanged in DB | Role-change path uses the same atomic guard as the active-flag path |
| 23d | 10. P0-003 > concurrent requests deactivating both remaining active super_admins cannot both succeed | **SECURE** (Sprint 0.2C — live reproduction + fix) | exactly one success, one rejection; active-super_admin count stays ≥1 | Mutual concurrent deactivation — the only HTTP-reachable shape of this race, given the pre-existing self-action and admin-cannot-manage-super_admin guards |
| 23e | 10. P0-003 > user deletion is not a supported operation | DOCUMENTS (Sprint 0.2C, new) | `404`/`405`; row unchanged | No `DELETE` route exists for users — confirms deletion cannot be used to bypass admin-removal protection |
| 23f | 10. P0-003 > legitimate admin removal still succeeds while others remain active | **SECURE** (Sprint 0.2C, new — regression) | `200` | Confirms the fix does not block ordinary admin deactivation |
| 23g | 10. P0-003 > an admin-role actor still cannot touch a super_admin account, regardless of headcount | DOCUMENTS (Sprint 0.2C, new) | `403` `"Forbidden"` | Pre-existing, unrelated guard (`adminCannotManageSuperAdmin`) re-confirmed unaffected |
| 23h | 10. P0-003 > a blocked administrative-removal attempt leaves role, active flag and grants unchanged | **SECURE** (Sprint 0.2C, new) | target row and grants unchanged after `400` | Explicit no-side-effect check |
| 23i | 10. P0-003 > session invalidation still occurs after a legitimate admin deactivation | **SECURE** (Sprint 0.2C, new) | victim's prior session gets `401` on its next request | Confirms existing session-invalidation behaviour is preserved by the fix |
| 23j | 10. P0-003 > concurrent requests demoting the last two active admins to a non-admin role cannot both succeed | **SECURE** (Sprint 0.2C, final-verification round — live reproduction + fix) | exactly one `200`, one `400` | Role-demotion variant of the same race, requested explicitly in final verification item 2 |
| 23k | 10. P0-003 > a mixed concurrent pair (one deactivation, one demotion) targeting the last two active admins cannot both succeed | **SECURE** (Sprint 0.2C, final-verification round — live reproduction + fix) | exactly one `200`, one `400` | Mixed-operation variant, confirms the atomic guard is agnostic to which specific field transition is being attempted |
| 24a | 11. P0-004 > UAE-only user (quotation_sheets) requesting UAE preview succeeds | **SECURE** (Sprint 0.2D, new) | `200` | Legitimate-access regression |
| 24b | 11. P0-004 > UAE-only user requesting India preview is denied | **SECURE** (Sprint 0.2D — live reproduction + fix) | `403` `"Forbidden"`, no India branding leaked in body | Replaces the old defect-reproduction case; confirms the P0-004 fix |
| 24c | 11. P0-004 > India-only user (temp-granted quotation_sheets) requesting India preview succeeds | **SECURE** (Sprint 0.2D, new) | `200` | Opposite-direction legitimate-access regression |
| 24d | 11. P0-004 > India-only user requesting UAE preview is denied | **SECURE** (Sprint 0.2D — live reproduction + fix) | `403` `"Forbidden"` | Opposite-direction defect reproduction |
| 24e | 11. P0-004 > a user with both entity grants (super_admin) can preview either entity | **SECURE** (Sprint 0.2D, new) | both `200` | Confirms the fix does not over-restrict a legitimately multi-granted user |
| 24f | 11. P0-004 > super_admin's effective entity grants are exactly 2, not a bypass | DOCUMENTS (Sprint 0.2D, new — data-assumption guard) | grant count `=== 2` | Confirms super_admin is authorized via its real grants, not special-case code |
| 24g | 11. P0-004 > a user without the quotation_sheets module permission is denied regardless of entity grants | DOCUMENTS (Sprint 0.2D, new) | `403` `"Forbidden"` | Pre-existing `requireModule` behaviour, unaffected by this fix |
| 24h | 11. P0-004 > a grant-holder is denied when the requested entity has been deactivated | **SECURE** (Sprint 0.2D — live reproduction + fix) | `403` `"This entity is not currently active."` | No silent fallback; caught the stale-in-memory-cache bug during self-verification — fix reads `Entity.active` fresh, not from the boot-time cache |
| 24i | 11. P0-004 > a revoked entity grant is denied even though the quotation_sheets module grant remains | **SECURE** (Sprint 0.2D — live reproduction + fix) | `403` `"Forbidden"` | Confirms the per-entity grant check, not just the module grant, gates access |
| 24j | 11. P0-004 > an invalid entity code is rejected with the existing 400 field-error format, unchanged | DOCUMENTS (Sprint 0.2D, new) | `400`, `res.body.field === "entity"` | Confirms the pre-existing validation path is untouched |
| 24k | 11. P0-004 > an unauthenticated request is rejected | DOCUMENTS (Sprint 0.2D, new) | `401` | Pre-existing `requireAuth`, unaffected |
| 24l | 11. P0-004 > a denied preview request makes no unauthorized business-data change | **SECURE** (Sprint 0.2D, new) | `lead`/`quotation` row counts unchanged after a `403` | No-side-effect check |
| 25 | 12. P0-R01 > entity switch in one request visible to a second request sharing the session cookie | DOCUMENTS (see "P0-R01 precise scope" below — not claimed as a confirmed defect) | 200, shared `activeEntityId` | Session-architecture behaviour pending a product decision (REQ-ENT-06) |
| 26 | 13. Reports scoping > sales blocked from `/api/reports` (no module grant) | SECURE | 403 | Module-grant gate |
| 27 | 13. Reports scoping > admin reads report summary | DOCUMENTS | 200 | Positive-path confirmation |
| 28 | 13. Reports scoping > CSV export entity-scoped | SECURE | 200, no cross-entity company name in the CSV body | Export respects entity scoping |
| 29 | 14. Concurrency > two concurrent requests, same session | DOCUMENTS (weak — see note) | Both 200 | **Note:** both requests target the *same* already-selected entity; this does not exercise a genuine race between two different `activeEntityId` values and should not be read as proof the application has no concurrent-request/stale-entity-context issue. No stronger concurrency test was attempted in this pass. |

## Assertion changes required on remediation

These are the exact lines that must change — and only once the corresponding application fix has landed, never pre-emptively — per the standing instruction not to weaken or pre-adjust security assertions:

- **P0-002 — RESOLVED LOCALLY (Sprint 0.2B, 2026-12-08).** The assertion was converted exactly as anticipated here (`expect(res.status).toBe(200)` → `expect(res.status).toBe(403)`), and the previously-flagged complementary scenario (an entity deactivated *while already active* for a user's current session) was added as its own case (22b above) rather than folded into the original one, since the two paths produce different response messages in the corrected application code (`"No entity access configured"` when zero active grants remain at all, vs. `"This entity is no longer active. Select another entity to continue."` when the user still holds another active grant). Full root-cause/before-after detail: [SESSION_HANDOVER.md](SESSION_HANDOVER.md#sprint-02b--inactive-entity-access-protection-2026-12-08).
- **P0-003 — RESOLVED LOCALLY (Sprint 0.2C, 2026-12-08).** The old placeholder case (23) was replaced entirely rather than having its assertion flipped, since it never made a combined-removal assertion in the first place. The new cases assert `expect(statuses).toEqual` a one-success/one-rejection pair for the two concurrency reproductions, and standard `fieldError` messages for the sequential/role-change paths. Full root-cause/before-after/concurrency-approach detail: [SESSION_HANDOVER.md](SESSION_HANDOVER.md#sprint-02c--administrator-removal-protection-2026-12-08).
- **P0-004 — RESOLVED LOCALLY (Sprint 0.2D, 2026-12-08).** The old single defect-reproduction case (24) was replaced by 12 cases (24a–24l above). The core assertion changed exactly as anticipated here (`expect(res.status).toBe(200)` → `expect(res.status).toBe(403)`), outright rejection rather than filtered content. Full root-cause/before-after/test-first-evidence detail: [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md#p0-004--resolved-locally-sprint-02d-2026-12-08).
- **P0-R01**: no single assertion flip is possible here, because this is not classified as a defect pending a specific code fix — it is current session architecture, and remediation (if the project owner decides one is wanted) depends entirely on the product decision in REQ-ENT-06. If per-tab entity context is implemented via something other than a pure session value (e.g., a tab-scoped parameter), this test would need to be restructured, not just have its expected status changed.

## P0-003 — administrator removal protection (Sprint 0.2C, closed)

Live reproduction found the previously-documented gap description ("two sequential individually-valid requests, one per role") does not actually describe an HTTP-reachable scenario in this application: the pre-existing self-action guard and the admin-cannot-manage-super_admin guard mean that, by the time a role's headcount is down to its true last member, no eligible actor remains to attempt a *further* sequential reduction — the original per-role count check already blocks every reachable sequential case. The real, reproducible gap is narrower and different in kind: a **concurrency (TOCTOU) race** between the count-check and the update, reachable when two requests' reads interleave before either write commits. This was confirmed live: 20/20 attempts against the unfixed code produced the prohibited final state (both concurrent requests returning `200`, zeroing the admin-tier headcount for that role). See cases 23 and 23d above, and [SESSION_HANDOVER.md](SESSION_HANDOVER.md#sprint-02c--administrator-removal-protection-2026-12-08) for the full fix description. P0-003 is now **RESOLVED LOCALLY** in [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md) and [ENTITY_SECURITY_MODEL.md](../04-standards/ENTITY_SECURITY_MODEL.md#g-02-combined-adminsuper_admin-removal--resolved-locally-sprint-02c-2026-12-08).

## P0-R01 — precise scope of what was and was not tested

Per the instruction to document this precisely rather than claim more than was run:

- **What was reproduced:** only the shared *session entity change* itself. One request ("tab A") switches `activeEntityId` via `PATCH /api/auth/entity`; a second, independent request carrying the same raw session cookie ("tab B") immediately observes the new `activeEntityId` on `GET /api/auth/me`. This is the entire scope of case 25.
- **Stale form submission:** **not tested.** No test in this pass simulates a "tab B" that loaded a page under the old entity, then submits a form (e.g. creating a lead) after tab A has switched entities.
- **Actual business record created/modified under the unintended entity:** **not tested.** No test in this pass creates or modifies a `Lead`, `Quotation`, `Activity`, or other business record from "tab B" after the entity switch, so there is no runtime evidence of a record actually landing in the wrong entity as a consequence of this shared state.
- **Concurrent requests:** **not tested in this scenario.** Case 29 ("14. Concurrency") tests two simultaneous requests under a *single*, already-settled `activeEntityId` — it does not test a request racing an in-flight entity switch.
- **Resulting database entity association:** no database row was created or inspected as part of this reproduction; the test only inspects the HTTP response body (`activeEntityId` in the `/me` payload), never a persisted record's `entityId` column.
- **Remaining untested scenarios:** a stale-form-then-submit race; an actual record created under the "wrong" (just-switched-to) entity from a second tab's perspective; concurrent requests racing an in-flight `PATCH /api/auth/entity`; and whether the behaviour differs for two genuinely separate HTTP clients (e.g. two real browser tabs with WebSocket/SSE push, if any exists) versus this test's two sequential `supertest` requests reusing one cookie value.

**Conclusion:** P0-R01 is confirmed only as "session-level `activeEntityId` is shared across requests using the same session cookie, with no per-tab isolation." It is **not** confirmed as "a wrong-entity business transaction can be produced" — that claim is not supported by any runtime evidence from this pass and is not made in [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md).

## Cases from the original plan not implemented in this pass

The original plan (Sprint 0.2) listed 25 candidate cases; this execution covers the core cross-cutting matrix in 29 concrete test cases but does not implement every originally-listed scenario. Explicitly deferred, not forgotten:

- Country-to-entity consistency on lead creation (`POST /api/leads` with a mismatched country).
- The `quotations`-module-removed variant of the `/:leadId/changes` inline check (only the entity-mismatch path was tested).
- Mid-session deactivation of a user (as opposed to an entity) and the resulting session-destroy behaviour.
- ~~True two-actor P0-003 reproduction~~ — **done, Sprint 0.2C**: see "P0-003 — administrator removal protection" above. (The reproduction turned out to be a concurrency race rather than a literal two-actor sequential case — see that section for why.)
- CSV lead import entity-routing consistency.
- `/api/products` and `/api/products/manage` module/entity gating.

None of these affect the P0-002/P0-003/P0-004/P0-R01 results reported above; they are additional coverage for a future pass if the project owner wants it.

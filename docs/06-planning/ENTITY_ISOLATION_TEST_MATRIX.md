# Entity Isolation Test Matrix

Status: **EXECUTED** (Sprint 0.2A, 2026-12-08; extended Sprint 0.2B, 2026-12-08). The isolated test suite described in this document has been built, run, and reviewed, then extended with a P0-002 remediation and its regression tests. Execution command and environment are documented in [SESSION_HANDOVER.md](SESSION_HANDOVER.md#sprint-02a--security-testing-foundation-2026-12-08). Live/runtime results for the flagged risks are in [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md#sprint-02a--security-testing-foundation-live-reproduction-results-2026-12-08).

**A passing test is not, by itself, evidence that the application is secure.** Several of the cases below are *defect-reproduction* tests: the assertion documents known-insecure behaviour, and the test passes *because* the application currently behaves insecurely. These are marked **DEFECT** in the classification column. A passing **SECURE** test enforces an expected security boundary. A passing **DOCUMENTS** test records existing application behaviour that is neither a confirmed defect nor a security boundary claim (a capability, a default, or a pending product decision).

**Sprint 0.2B update:** the P0-002 defect-reproduction case (row 22 below) has been converted into a secure-behaviour assertion and is now classified **SECURE**, following the application fix described in [SESSION_HANDOVER.md](SESSION_HANDOVER.md#sprint-02b--inactive-entity-access-protection-2026-12-08). P0-004 remains a **DEFECT** case; P0-003 and P0-R01 remain untouched, per Sprint 0.2B's explicit scope limit to P0-002 only.

## Execution summary

- Command: `npm run test:security -w @testron/api` (run from the repository root as a workspace script, or `npm run test:security` from `apps/api`).
- Test file: [`apps/api/security-tests/entityIsolation.test.ts`](../../apps/api/security-tests/entityIsolation.test.ts).
- Sprint 0.2A baseline: executed **twice** in direct succession, **29/29 passing both runs**.
- Sprint 0.2B: test-first evidence captured by temporarily reverting the application fix (`git stash` on the three changed source files only, never the test file) and re-running — **7 of the new/updated P0-002 cases failed exactly as predicted** (actual `200`, expected `403`), while all 29 pre-existing cases kept passing, confirming the failures were the defect itself, not a fixture or configuration error. The fix was then restored and the full suite — now 36 cases — was run **twice** in direct succession, **36/36 passing both runs**.
- Fixture reset mechanism: `seedSecurityTestData()` (called once in a top-level `beforeAll`) deletes all rows this fixture set owns (`UserModuleGrant`, `UserEntityAccess`, `EditAuditLog`, `QuotationLineItem`, `Quotation`, `LeadDocument`, `Activity`, `Lead`, `User`, `EntityCountry`, `Entity`, `NumberSequence`) and recreates them from scratch on every run, so the two executions started from an identical, deterministic state rather than relying on idempotent upserts. Individual tests that mutate a row mid-test (permission revocation, P0-002/0.2B cases) explicitly restore it in a `finally` block before returning, so test order within the file does not matter.
- Every test that asserts a denial (401/403/404) is followed, where the assertion itself does not already prove it, by the natural absence of any further successful mutation in that test — several Sprint 0.2A and 0.2B cases explicitly re-query the database (grant counts, lead counts, quotation counts) after the denial to confirm no unauthorized state change occurred beyond the one the test itself made and then reverted.

## Synthetic test personas (as implemented)

Defined in [`apps/api/security-tests/fixtures/personas.ts`](../../apps/api/security-tests/fixtures/personas.ts); emails are fixed `@security-test.invalid` fixture values, never real addresses.

| Persona key | Role | Entity grants | Module grants | Active | Notes |
|---|---|---|---|---|---|
| `superAdmin` | super_admin | UAE + India (`grantAllEntityAccess`) | all (implicit, role-based bypass) | yes | |
| `adminUae` | admin | UAE only | role-default admin set **+ explicit `quotation_sheets`** | yes | The explicit extra grant is the P0-004 reproduction fixture — see case 24 below |
| `adminIndia` | admin | India only | role-default admin set | yes | |
| `salesUae` | sales | UAE only | role-default sales set (`dashboard`, `leads`, `reminders`, `quotations` — no `reports`) | yes | |
| `salesIndia` | sales | India only | role-default sales set | yes | |
| `noAccess` | sales | none (0 grants) | role-default sales set | yes | Reproduces the original Sprint 0.1 condition deliberately |
| `revoked` | sales | UAE (revoked and restored mid-test) | role-default sales set | yes | |
| `inactive` | sales | UAE | role-default sales set | **no** (`active: false`) | |
| *(unauthenticated)* | — | — | — | — | No persona row; tests send no session cookie at all |

Planned personas **not** created in this pass: a second `admin`/`super_admin` pair for a true two-actor P0-003 reproduction (see "Outstanding — P0-003" below).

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
| 23 | 10. P0-003 > deactivating the only super_admin in isolation | DOCUMENTS (not a P0-003 reproduction — see below) | n/a (asserts only that the request was makeable) | Does **not** reproduce the combined-removal gap; see "Outstanding — P0-003" |
| 24 | 11. P0-004 > UAE-only admin fetches India's preview template | **DEFECT** | **200 (should be 403/filtered once fixed)** | **Live reproduction of P0-004** — see "Assertion changes required on remediation" below |
| 25 | 12. P0-R01 > entity switch in one request visible to a second request sharing the session cookie | DOCUMENTS (see "P0-R01 precise scope" below — not claimed as a confirmed defect) | 200, shared `activeEntityId` | Session-architecture behaviour pending a product decision (REQ-ENT-06) |
| 26 | 13. Reports scoping > sales blocked from `/api/reports` (no module grant) | SECURE | 403 | Module-grant gate |
| 27 | 13. Reports scoping > admin reads report summary | DOCUMENTS | 200 | Positive-path confirmation |
| 28 | 13. Reports scoping > CSV export entity-scoped | SECURE | 200, no cross-entity company name in the CSV body | Export respects entity scoping |
| 29 | 14. Concurrency > two concurrent requests, same session | DOCUMENTS (weak — see note) | Both 200 | **Note:** both requests target the *same* already-selected entity; this does not exercise a genuine race between two different `activeEntityId` values and should not be read as proof the application has no concurrent-request/stale-entity-context issue. No stronger concurrency test was attempted in this pass. |

## Assertion changes required on remediation

These are the exact lines that must change — and only once the corresponding application fix has landed, never pre-emptively — per the standing instruction not to weaken or pre-adjust security assertions:

- **P0-002 — RESOLVED LOCALLY (Sprint 0.2B, 2026-12-08).** The assertion was converted exactly as anticipated here (`expect(res.status).toBe(200)` → `expect(res.status).toBe(403)`), and the previously-flagged complementary scenario (an entity deactivated *while already active* for a user's current session) was added as its own case (22b above) rather than folded into the original one, since the two paths produce different response messages in the corrected application code (`"No entity access configured"` when zero active grants remain at all, vs. `"This entity is no longer active. Select another entity to continue."` when the user still holds another active grant). Full root-cause/before-after detail: [SESSION_HANDOVER.md](SESSION_HANDOVER.md#sprint-02b--inactive-entity-access-protection-2026-12-08).
- **P0-004** (`entityIsolation.test.ts`, describe block 11): `expect(res.status).toBe(200)` → `expect(res.status).toBe(403)`, or an assertion on filtered/empty content if the chosen fix is to scope the response rather than reject it outright. Which of those the assertion should become depends on the remediation approach chosen — not on this test file.
- **P0-R01**: no single assertion flip is possible here, because this is not classified as a defect pending a specific code fix — it is current session architecture, and remediation (if the project owner decides one is wanted) depends entirely on the product decision in REQ-ENT-06. If per-tab entity context is implemented via something other than a pure session value (e.g., a tab-scoped parameter), this test would need to be restructured, not just have its expected status changed.

## Outstanding — P0-003 (deferred to Sprint 0.2C)

The existing test (case 23 above) does **not** reproduce the P0-003 combined last-admin/last-super_admin removal gap. It only confirms that a request can be made; it makes no assertion about the combined-removal property at all. A true live reproduction requires:

- **Two additional, dedicated personas** beyond the current eight: a second `admin` and a second `super_admin`, so that each role's "last remaining" count can be independently reduced to exactly one before the reproduction step, without touching the `superAdmin`/`adminUae`/`adminIndia` personas the rest of the matrix depends on.
- **Two additional fixture steps**: (a) deactivate every `admin`-role user except one, (b) deactivate every `super_admin`-role user except one — so that going into the reproduction, there is exactly one of each.
- **The reproduction itself**: two independent `PATCH /api/users/:id/active` requests — one deactivating the last remaining `admin`, one deactivating the last remaining `super_admin` — asserting that **both individually succeed** (confirming the gap: neither check is aware of the other role), leaving the combined admin-tier headcount at zero.
- **A restore step** in a `finally` block reactivating both affected users, to keep the fixture set deterministic for repeated runs.

This is deliberately not implemented in this pass, to avoid depleting the current fixture set's own admin-tier headcount for the other 28 test cases, several of which depend on `adminUae`/`adminIndia`/`superAdmin` remaining active throughout a single test run. **Execution is deferred to Sprint 0.2C** per instruction. P0-003 remains **Confirmed (by source)** / **Not Yet Tested (live)** in [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md).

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
- True two-actor P0-003 reproduction (see "Outstanding — P0-003" above).
- CSV lead import entity-routing consistency.
- `/api/products` and `/api/products/manage` module/entity gating.

None of these affect the P0-002/P0-003/P0-004/P0-R01 results reported above; they are additional coverage for a future pass if the project owner wants it.

# Entity Security Model

Status: VERIFIED from source inspection, 2026-12-08 (Sprint 0.2). Read-only investigation — no application source, database, or schema was modified. No test users or records were created.

## Architecture summary

Authorization is layered per request, re-evaluated fresh every time (no stale session cache for permissions):

1. **`requireAuth`** — re-fetches the `User` row from the DB on every request (not from session data), checks `active`; destroys the session if the user is gone or inactive. Role changes and deactivation take effect on the very next request, with no propagation delay.
2. **`requireFreshPassword`** — blocks further access if `mustChangePassword` is set (not investigated further in this pass — out of scope of entity isolation).
3. **`requireRole(...)`** — static role allow-list per router.
4. **`requireEntity`** — fetches `UserEntityAccess` fresh every request; resolves/validates `req.session.activeEntityId` against the current grant list; defaults to the lowest granted entity ID if the session's value is missing or no longer granted. No `super_admin` bypass — super_admin relies on real grant rows (see [ENTITY_MANAGEMENT.md](../03-modules/ENTITY_MANAGEMENT.md)).
5. **`requireModule(module)`** — fetches `UserModuleGrant` fresh every request; `super_admin` is bypassed explicitly in code.
6. **Record-level checks** — `canAccessLead`/`loadAccessibleLead` ([lib/leadAccess.ts](../../apps/api/src/lib/leadAccess.ts)) and `assertQuotationLeadAccess`/`getQuotationChanges` additionally check `lead.entityId === activeEntityId` (404 if not — avoids disclosing cross-entity record existence) and, for non-admin roles, `lead.ownerId === user.id` (403 if not).

Because every layer re-queries the database on every request, there is no permission-caching gap: entity/module-grant revocation, role changes, and deactivation are all effective immediately, without needing an explicit session-invalidation call (though `invalidateUserSessions()` is additionally called for deactivation/password/role changes via `/api/users`, as defense-in-depth).

## Verified-safe patterns

- **No cross-entity existence disclosure**: every lead/quotation-by-ID lookup inspected (`loadAccessibleLead`, `assertQuotationLeadAccess`, `getQuotationChanges`) returns `404` (not `403`) when the record belongs to a different entity than the caller's active one — a user cannot distinguish "doesn't exist" from "exists in another entity."
- **Fresh-query authorization**: no permission layer reads from session-cached role/grants; all are re-queried per request (see Architecture summary).
- **Document access**: download/view/delete of lead documents all re-check `loadAccessibleLead` first, then scope the document query itself by `leadId`, before touching the filesystem.
- **Entity switch validation**: `PATCH /api/auth/entity` validates the requested entity ID against the caller's own grants before accepting it (403 otherwise) — no arbitrary entity-ID injection found.
- **Last-admin/last-super_admin protection**: `/api/users` blocks deactivating or demoting the last active `admin` or the last active `super_admin`, checked independently per role (see gap below).
- **Lead creation entity consistency**: `POST /api/leads` and `PATCH /api/leads/:id` both re-derive the entity from the submitted country and reject if it doesn't match the caller's active entity — a user cannot create/move a lead into an entity context inconsistent with the country routing.

## Confirmed gaps

### G-01: Deactivated entities are not blocked by `requireEntity` or the entity-switch endpoint — **RESOLVED LOCALLY (Sprint 0.2B, 2026-12-08)**

~~`requireEntity` ([middleware/requireEntity.ts](../../apps/api/src/middleware/requireEntity.ts)) only checks `UserEntityAccess` grants, never joining or filtering on `Entity.active`. `PATCH /api/auth/entity` ([routes/auth.ts:182-218](../../apps/api/src/routes/auth.ts)) likewise only validates the requested entity ID against the user's grants, not against `Entity.active`.~~ This was P0-002, tracked in [P0_RISK_REGISTER.md](../06-planning/P0_RISK_REGISTER.md). Corrected in Sprint 0.2B: `requireEntity` now joins `UserEntityAccess` to `Entity.active`, rejects with a controlled 403 when a session's currently-selected entity has gone inactive (rather than silently falling back to a different entity mid-operation), and never defaults to an inactive entity. `PATCH /api/auth/entity` now rejects switching into an inactive entity for every role, including `super_admin`. `lib/sessionUser.ts`'s entity-switcher list and default-entity selection also exclude inactive entities for every role. Full before/after detail, regression test results, and the exact lines changed: [SESSION_HANDOVER.md](../06-planning/SESSION_HANDOVER.md#sprint-02b--inactive-entity-access-protection-2026-12-08). **This closes the gap only in this local, isolated environment — it has not been deployed to or verified against any production system.**

### G-02: Combined admin+super_admin removal — **RESOLVED LOCALLY (Sprint 0.2C, 2026-12-08)**

~~Already tracked in [TECHNICAL_DEBT.md](../06-planning/TECHNICAL_DEBT.md). `wouldRemoveLastAdmin`/`wouldRemoveLastSuperAdmin` check their own role count independently — two separate requests, one against the last `admin` and one against the last `super_admin`, could each pass validation individually and together leave the org with no admin-tier user.~~ This was P0-003, tracked in [P0_RISK_REGISTER.md](../06-planning/P0_RISK_REGISTER.md). **Live reproduction confirmed the gap is specifically a concurrency (TOCTOU) race**, not a reachable sequential two-step: given the pre-existing self-action and admin-cannot-manage-super_admin guards, a lone sequential attempt to remove the true last admin-tier user of either role was already blocked by the original per-role count check in every case this app's authorization rules allow a different actor to even reach it — the gap only opened when two requests' count-check-then-update pairs genuinely interleaved. Reproduced live 20/20 attempts pre-fix (two concurrent deactivations both returning `200`, leaving 0 active admins); reproduced for the `super_admin` tier as two concurrent mutual deactivations. Corrected in Sprint 0.2C: [`lib/lastAdmin.ts`](../../apps/api/src/lib/lastAdmin.ts)'s new `applyAdminTierChange` performs the invariant check and the role/active write as a single atomic SQL `UPDATE` (the count-of-other-active-admin-tier-users subquery and the write happen inside one statement), closing the race regardless of request interleaving — rather than a separate count query followed by an unprotected update. Full before/after detail, regression test results, and the exact lines changed: [SESSION_HANDOVER.md](../06-planning/SESSION_HANDOVER.md#sprint-02c--administrator-removal-protection-2026-12-08). **This closes the gap only in this local, isolated environment — it has not been deployed to or verified against any production system.**

### G-03: Entity-access revocation has no forced session/entity re-pick

Revoking a user's only remaining grant to their *currently active* entity via `PUT /api/permissions/users/:id` does not force `req.session.activeEntityId` to re-resolve immediately — but because `requireEntity` re-validates `grantedIds.includes(activeEntityId)` on every subsequent request and falls back to the first remaining granted entity (or 403s if none remain), this self-corrects on the user's very next request. Not a security gap in itself, but the user's *current* request in flight at the moment of revocation (if any) was authorized under the old grant — an inherent, extremely narrow race window common to this style of fresh-check authorization, not unique to this app. Classified as a potential risk, not a confirmed defect.

### G-04: An actor's own authorization can go stale mid-request (same pattern as G-03, found during Sprint 0.2C's final verification)

`requireAuth`/`requireRole` authorize the acting user exactly once, via a fresh DB read at the very start of a request — never again immediately before that request's final write. If a second, concurrent request revokes or demotes that same actor between those two points, the first request's already-in-flight authorization is not re-checked and its mutation proceeds. This is architectural and app-wide (every route in this codebase follows this same pattern), not specific to the `users` routes or to P0-003 — and is **distinct** from the P0-003 last-administrator headcount race, which is now closed. Tracked as **P0-R04** in [P0_RISK_REGISTER.md](../06-planning/P0_RISK_REGISTER.md). Not fixed — closing it would mean re-checking authorization immediately before every write across the app, an architectural change requiring its own approval before any implementation. Source-confirmed only; no live reproduction attempted.

### G-05: Module-grant-only authorization on an entity-parameterized route — **RESOLVED LOCALLY (Sprint 0.2D, 2026-12-08)**

`GET /api/quotation-sheets/preview` took an explicit `entity` query parameter decoupled from the caller's session `activeEntityId`, but authorized the request on the `quotation_sheets` module grant alone — it never checked whether the caller held a per-entity access grant for the *specific* entity requested, nor whether that entity was active. A user granted `quotation_sheets` and only a UAE entity grant could preview India's quotation template (and vice versa) by passing `?entity=india`. Fixed with a fresh per-entity `UserEntityAccess` grant check and a fresh (non-cached) `Entity.active` read, both independent of `activeEntityId`, with no silent fallback and no `super_admin` bypass code path (super_admin satisfies the same check via its own grants). Full detail in [P0_RISK_REGISTER.md](../06-planning/P0_RISK_REGISTER.md#p0-004--resolved-locally-sprint-02d-2026-12-08).

## Not yet tested (requires live requests against real multi-role data — see test matrix)

- ~~Actual behavior when switching to, or being routed into, a deactivated entity end-to-end~~ — **done, Sprint 0.2A/0.2B**: 36 security-test cases, including 8 regression cases specifically for this (switch-denial, mid-session denial, super_admin non-bypass, reactivation, default-selection, zero-eligible-entity controlled response, grant/record preservation, and no-unauthorized-data-change).
- Concurrent/race-condition behavior under simultaneous requests (code reading cannot confirm timing-dependent behavior).
- Bulk CSV lead import's entity-scoping behavior under a crafted file (code shows entity is taken from `activeEntityId(res)`, not from file contents, which looks safe, but was not exercised).
- Quotation-sheets `/preview` route — **now confirmed** (not merely flagged) as P0-004 in [P0_RISK_REGISTER.md](../06-planning/P0_RISK_REGISTER.md): it accepts an arbitrary `entity` query param, gated only by the `quotation_sheets` module grant, not by the caller's own `UserEntityAccess` grants. Low severity — fixture/reference content, not real customer data.

## Future architecture compatibility (Sprint 0.2 assessment — no design/implementation)

| Planned requirement | Compatibility with current entity model |
|---|---|
| Customer company master | Additive — new model, no collision with `Entity` |
| Shared company identity with entity-specific access/commercial profiles | Needs a `CompanyEntityAccess`-style join, structurally analogous to `UserEntityAccess` — no architectural blocker |
| Company branches across multiple countries | Additive; would reuse the existing country-matching pattern (`EntityCountry`) as a model, not the same table |
| Multiple contacts/enquiries per company | Additive — new `Contact`/`Enquiry` models |
| Country-specific compliance information | Already has a precedent at the `Entity` level (`trn`, `tradeLicense`); a Company-level equivalent is structurally the same shape |
| Company duplicate detection without disclosure | The existing 404-on-cross-entity pattern is a good precedent to extend — duplicate checks should be designed to confirm "a match exists" only within the caller's authorized scope, following the same no-leak principle already used for leads |
| Separate incoming enquiry inbox | No existing model — today's `PublicEnquiry` flow goes directly to `Lead`; new work |
| Mandatory company assignment before lead progression | Would need a new NOT-NULL-after-a-point `companyId` on `Lead`, with migration of existing rows — compatible, needs a migration plan |
| Entity-specific configurable Company/Lead/Quotation numbering | Current numbering is global (`buildLeadNumber`/`buildQuotationNumber`); `NumberSequence` exists but is unused by current logic — would need real design work, not just a flag flip |
| Entity-specific currency/tax configuration | `Entity` has no `currency`/tax-rate fields today (REQ-ENT-01/03) — additive, no blocker |
| Company-centric dashboards/reporting/exports | The existing `activeEntityId`-scoped query pattern (`visibleLeadWhere`, `dashboardStats`) generalizes reasonably to an added `companyId` filter — no redesign of the authorization layer needed, just additional `where` clauses |
| Future orders/invoices/payments/ERP modules | No assessment possible from the current schema — out of scope for this entity-focused pass |

No implementation of any of the above was performed.

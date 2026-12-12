# Entity Security Foundation — P0-R01/P0-R04 Mandatory Prerequisite Design

> **Reader's note (added 2026-12-12, SEC-A/B/C/D completion round):** the sections
> immediately below ("Status: PROPOSED DESIGN... Not implemented") are HISTORICAL — they
> describe the state of this document BEFORE CRM-P0-SEC implementation began, and are kept
> verbatim for the decision trail, not as a statement of the application's current behaviour.
> For the actual current implementation state, go directly to this document's "Route coverage
> matrix (CRM-P0-SEC completion, 2026-12-12)" section below, and to
> `docs/06-planning/SESSION_HANDOVER.md`'s most recent CRM-P0-SEC entry.

Status (historical, as of first drafting): PROPOSED DESIGN, discovery/documentation only. **Not implemented.**
Revised per the second independent review's correction round (2026-12-12):
the request-bound entity architecture is **accepted as the direction for
implementation planning**, but this revision extends it to every
entity-scoped operation (not mutations alone), replaces the P0-R04
mitigation's loose "one combined check" wording with specific
transaction-boundary/atomic-conditional mechanisms, adds explicit
acceptance scenarios, and requires actual concurrent-request tests at
implementation time. **Accepting a design direction is not the same as
resolving the underlying risk — P0-R01 and P0-R04 remain UNRESOLVED
until implemented and verified; nothing in this document should be read
as claiming otherwise.**
This document exists because the CRM-01 independent review correctly
rejected treating existing entity-scoping query patterns or the passing
historical security-test suite as resolving P0-R01 — those tests confirm
that *existing* reads/writes are correctly scoped to the session's
`activeEntityId`; they do not confirm that `activeEntityId` itself is a
safe, request-bound authority when a Company Master (or any other new
CRM write surface) is introduced. This document is scheduled as a
mandatory prerequisite to any Company Master write operation in
[MASTER_DEVELOPMENT_ROADMAP.md](../06-planning/MASTER_DEVELOPMENT_ROADMAP.md)
(phase CRM-P0-SEC).

## 1. Actual current source (re-inspected for this correction)

- `requireEntity` middleware (`apps/api/src/middleware/requireEntity.ts`)
  reads `req.session.activeEntityId` and attaches it to `req` for the
  route handler to use. This value is **session-scoped**, not
  **request-scoped** — it is set once by `PATCH /api/auth/entity` and
  persists for every subsequent request on that session cookie, across
  every browser tab sharing that cookie.
- Route handlers that need an entity value for a write (e.g.
  `routes/leads.ts` creating a `Lead`) read `req.activeEntityId` set by
  that middleware — they do not take an explicit `entityId` parameter
  from the request body for this purpose today.
- `loadAccessibleLead` (read path) re-checks the *target row's* entity
  against the session's `activeEntityId` fresh on every call — this is
  the "fresh query, no caching" pattern already documented as safe in
  [ENTITY_SECURITY_MODEL.md](ENTITY_SECURITY_MODEL.md). It is safe for
  what it does (deciding whether an existing row may be read/modified),
  but it is not the same question as "which entity should this *new*
  write be filed under," which is what P0-R01 is actually about.

## 2. Why the existing pattern does not resolve P0-R01

The existing fresh-query pattern protects against stale *authorization*
(a revoked grant, a deactivated entity) because it re-checks the grant at
request time. It does **not** protect against stale *intent*: if a user
switches their active entity from UAE to India in Tab B, Tab A's
in-flight or subsequently-submitted request still carries the shared
session cookie and will silently write under India, even though the user
intended it for UAE when they opened Tab A. The user remains authorized
for both entities throughout — so the existing grant-check tests pass —
but the *wrong entity* can be written to. This is exactly the gap
P0-R01 already documented; the correction's point is that it has not
been fixed, only observed, and must not be allowed to block Company
Master writes from day one of the CRM tier.

## 3. Proposed architecture: request-bound, server-validated intended entity

### 3.1 Core change — REVISED (scope widened to every entity-scoped operation)

**Correction applied:** the prior version scoped this to "every state-
changing CRM request," which the review correctly rejected — a read,
list, search, report, preview, or download can leak or mis-scope data
across entities just as a write can, and limiting the fix to mutations
would leave every GET endpoint dependent solely on the shared, stale-
prone session `activeEntityId`. The design now applies uniformly:

**Every entity-scoped operation — read or write — must carry an explicit
`entityId` (or an unambiguous `companyId`-implying-entity) as part of the
request** (query parameter for reads/lists/reports/previews/downloads;
body field for mutations/uploads), re-validated fresh against the
caller's current grants and the target entity's active status on every
single request, with no exception for "this one is just a read." The
session's `activeEntityId` becomes only a UI default/convenience for the
frontend to pre-fill forms and query parameters, never the authority any
operation is actually filed or scoped under. This explicitly includes:

- **Reads** of a specific object (e.g. `GET /api/leads/:id`).
- **Lists and searches** (e.g. `GET /api/leads?...`) — the entity filter
  must be an explicit query parameter, validated, not an implicit
  `WHERE entityId = session.activeEntityId` the caller cannot see or
  control.
- **Reports** (`/api/reports/*`) — every report query takes an explicit
  entity scope.
- **Previews** (e.g. the quotation-sheets preview route already fixed
  for P0-004 — that fix is the one place in the existing codebase that
  already does this correctly, and is the pattern to generalize, not a
  one-off).
- **Downloads** (document download routes) — the explicit entity must be
  validated against the document's actual owning Lead/Company's entity,
  not assumed from session state.
- **Document uploads** — the upload's target entity is validated the
  same way as any other mutation.
- **Existing-object associations** (§3.6, unchanged from the prior
  version, now explicitly cross-referenced here as part of the same
  uniform rule rather than a separate concern).

### 3.2 Frontend implications (new — not previously assessed)

**Correction applied:** the prior version was backend-only. Making every
request carry an explicit entity value requires:

- **Form capture:** every CRM form (Company create/edit, Order create,
  quotation actions) must capture or default-populate an explicit entity
  value from the frontend's own current UI state, not omit it and let
  the backend infer it from session state.
- **Query keys:** TanStack Query cache keys for any entity-scoped list/
  detail query must include the entity value, so switching entities (or
  having two tabs on different entities) does not serve one tab's cached
  data to the other under a mismatched key — today's query keys were not
  designed with this requirement and must be audited once implementation
  begins (not audited in this discovery/correction round).
- **Response handling:** a response's own returned objects should be
  checked client-side against the entity the request was made for (a
  defense-in-depth UI consistency check, not a security boundary — the
  security boundary is the server-side validation in §3.1).
- **Request context consistency:** the frontend must be internally
  consistent about which entity value a given screen/action is "for" at
  the moment of submission — e.g. a long-open form must submit the
  entity value that was current when the form was opened/last confirmed,
  not silently pick up a session value that changed after the form was
  opened. This is the frontend half of the cross-tab fix in §3.3 below.

This frontend work is **not scoped or estimated in this document** —
it is flagged as a real, non-trivial implementation dependency of
REQ-SEC-01, to be sized when CRM-P0-SEC is actually planned for
implementation (see the phase-start summary in SESSION_HANDOVER.md).

### 3.2 Same-tab switching

Already safe under the proposed design: the next request after a switch
carries the new explicit entity, validated fresh.

### 3.3 Cross-tab switching

Resolved by the explicit-entity requirement: Tab A's in-flight request
still carries the entity value that was current when Tab A's form was
loaded/submitted, independent of what Tab B later changes the session to.
This is the structural fix — it removes the shared-mutable-session-state
hazard entirely rather than trying to detect it after the fact.

### 3.4 Concurrent requests / in-flight mutations

Each request's explicit entity value is validated independently; two
concurrent requests from two tabs each validate and apply against their
own carried entity, with no shared mutable state between them to race on.
This also removes the P0-R04 concern for *entity* context specifically
(it does not address P0-R04's broader "role/grant revoked mid-request"
concern for every other authorization dimension — see §3.7).

### 3.5 Revoked permissions / inactive entities

The fresh per-request grant-check and `Entity.active` check (already the
pattern proven safe for P0-002/P0-004) is reused unchanged — the only
change is that it now validates the request's explicit `entityId`
instead of the session's `activeEntityId`.

### 3.6 Object-level authorization

For a write against an existing object (e.g. attaching a Company to an
existing Lead), the object's **own** stored `entityId` must match the
request's validated entity — this is a new check, since today's pattern
implicitly assumes the session's entity already matches the object
(enforced by the read path's own entity filter, not by the write path
independently). Must be added explicitly wherever a CRM write path
accepts an existing object's ID.

### 3.7 Cross-entity relationship constraints

A `Company` (per-entity scoped, per CRM_TARGET_ARCHITECTURE.md §2.1) must
never be linked to a `Lead`/`Order` whose `entityId` differs from the
Company's own `entityId`. This is a straightforward equality constraint,
enforced server-side at write time, independent of the P0-R01 fix itself
— recorded here because it is the first concrete "cross-entity
relationship constraint" the new CRM tier introduces.

### 3.8 P0-R04 (concurrent-actor authorization) — REVISED, specific mechanisms required

**Correction applied:** the prior version's "re-validate at the same
point" wording was correctly flagged as implying a fresh check alone is
sufficient. A fresh authorization check at the start of request
processing does **not** close the race if the grant can be revoked
**between** that check and the eventual write — the same TOCTOU
(time-of-check-to-time-of-use) class of defect P0-003 already
demonstrated for admin-tier headcount. A "re-check" that is not atomic
with the write it guards is not a fix, only a narrower window.

**Required mechanism (specific, not generic "re-validate"):** every
CRM write that depends on an entity grant or role/module grant must use
one of the two patterns already proven in this codebase for exactly this
class of problem:

1. **Atomic conditional write** (the P0-003 `applyAdminTierChange`
   pattern): the grant/entity condition is embedded in the `WHERE`
   clause of the write statement itself (e.g. `UPDATE ... WHERE
   EXISTS (SELECT 1 FROM UserEntityAccess WHERE ... AND Entity.active)`),
   so the database's own single-writer lock makes the check and the
   write indivisible — no window exists for a concurrent revocation to
   land between them. Preferred for single-row writes.
2. **Explicit transaction with a re-read inside it** (the Sprint
   0.2C.1 `prisma.$transaction` pattern): for a write that spans more
   than one table (e.g. creating a Company and its first Address in one
   logical operation), the grant/entity check is re-read **inside** the
   same transaction that performs the write, not before it starts —
   closing the gap between check and commit for multi-statement
   operations where a single atomic `UPDATE` isn't expressive enough.

Which pattern applies to which CRM write path is a per-endpoint design
decision at implementation time, not decided generically here.

### 3.9 Required concurrent-request tests (new — explicit requirement, not optional)

**Correction applied:** the prior version proposed a design but did not
require tests to prove it. Per the correction, implementation of
REQ-SEC-01..03 **must** include actual concurrent-request tests — not
source-review-only claims — following the same methodology already
proven for P0-003 (two genuinely concurrent HTTP requests via a shared
agent, pre-fetching any shared token to avoid masking the race under
test, verifying actual database state after each attempt, not inferring
it). A design document or passing non-concurrent test is not acceptable
evidence that P0-R01/P0-R04 are resolved for the CRM write paths.

### 3.10 Explicit acceptance scenarios (new, required by the correction)

Every CRM-P0-SEC implementation must be verified, at minimum, against
each of these scenarios, with a concurrent-request test for the ones
marked (concurrent):

| Scenario | Expected outcome |
|---|---|
| Missing entity context on an entity-scoped request | 400/422 rejection — never silently defaulted to the session's `activeEntityId` |
| Mismatched entity context (request's entity ≠ target object's entity) | 403/404 rejection (per the existing "404, not 403, to avoid existence disclosure" convention already established for `Lead`) |
| Unauthorized entity (caller has no grant for the requested entity) | 403 rejection |
| Inactive entity (requested entity itself is deactivated) | 403 rejection, reusing the P0-002/P0-004 pattern |
| Revoked permission mid-request (concurrent) | The request that started before revocation either completes under the pre-revocation grant with no further write possible afterward, or is rejected — never a silent partial success after revocation lands; verified by an actual concurrent test, not a sequential approximation |
| Cross-tab stale entity (concurrent) | Tab A's in-flight request completes under the entity it was opened with, unaffected by Tab B's later switch; verified by an actual concurrent test |

## 4. Scheduling

This design is a **mandatory prerequisite** to any Company Master write
operation (CRM-P1 in the roadmap). It is explicitly *not* scheduled
before CRM-P1's read-only/schema groundwork, since reads already use the
safe fresh-query pattern — only writes are at risk. See
MASTER_DEVELOPMENT_ROADMAP.md's phase CRM-P0-SEC for exact sequencing.

## 5. Explicitly not done here

No application source change. No middleware rewritten. No new
`entityId` parameter added to any existing route. This document is the
proposed design only, pending its own implementation approval separate
from CRM-P1.

## Route coverage matrix (CRM-P0-SEC completion, 2026-12-12)

Inspected from actual route registrations (`routes/*.ts`), including nested routers
(`leadWorkspace.ts` mounted inside `leads.ts` via `registerLeadWorkspace`). Coverage is not
inferred from a middleware being mounted somewhere in the parent router — each row reflects
the actual chain for that specific route.

Legend: **Mech** = explicit-context enforcement mechanism. **Tested** = covered by an
automated test in `security-tests/entityIsolation.test.ts` describe block 17 (✓) or by a
pre-existing describe block 1-16, now migrated to pass explicit context (✓*).

| Method & path | Classification | Authz middleware | Explicit context | Object-level | Mutation authz | Frontend consumer | Tested | Limitation |
|---|---|---|---|---|---|---|---|---|
| GET /api/dashboard | Entity-scoped read | requireAuth, requireRole, requireEntity, requireModule | Required, no fallback | N/A (aggregate) | N/A | dashboard-page.tsx (migrated) | ✓ | None |
| GET /api/leads | Entity-scoped read | same chain | Required | Row-filtered by entityId | N/A | None | ✓* | None |
| GET /api/leads/owners | Entity-scoped read | same chain | Required | N/A | N/A | None | ✓* | None |
| GET /api/leads/duplicates | Entity-scoped read | same chain | Required | N/A | N/A | None | Not directly tested this round | Inherits mechanism via shared middleware; no dedicated new test |
| GET /api/leads/import/template | Entity-scoped, no data | same chain | Required | N/A | N/A | None | Not directly tested | Static template; low risk, not separately tested |
| POST /api/leads/import | Entity-scoped mutation, bulk | same chain | Required | Per-row entity validated pre-insert in `leadImport.ts` | **SEC-B: fresh `authorizeMutation` re-check + the bulk `createMany` now run inside one transaction, immediately before the insert — closes the TOCTOU gap that CSV parsing/validation/dedup-checking time could otherwise open.** Partial-failure policy: all-or-nothing — either every row that passed per-row validation is inserted, or (fresh authorization failure) none are. | None | ✓ (revocation-before-insert test) | None remaining for this route |
| GET /api/leads/:id | Entity-scoped read, object-level | same chain | Required | Yes (`loadAccessibleLead`, 404 on mismatch) | N/A | None | ✓* | `leadOpen.upsert` side effect assessed (SEC-B) — own-record viewer marker, gated by the same `loadAccessibleLead` check, intentionally not wrapped in its own transaction; see code comment at the call site |
| POST /api/leads | Entity-scoped mutation | same chain | Required | Yes (create: assigned-owner eligibility) | **SEC-A: full `authorizeMutation` + `authorizeOwnerCandidate` chain, all inside `tx`; creation activity also moved inside `tx`** | None | ✓ | None remaining for this route |
| PATCH /api/leads/:id | Entity-scoped mutation, object-level | same chain | Required | Yes — **re-loaded inside `tx` via `authorizeLeadTarget`, not trusted from the pre-transaction read** | **SEC-A: full `authorizeMutation` + `authorizeLeadTarget` + `authorizeOwnerCandidate` chain, all inside `tx`** | None | ✓* plus 3 new SEC-A/D regression tests (role-demotion note, owner-deactivation, real concurrent reassignment-vs-deactivation) | None remaining for this route |
| DELETE /api/leads/:id | Entity-scoped mutation, object-level | same chain | Required (inherits from router) | Yes — **re-loaded inside `tx` via `authorizeLeadTarget`** | **SEC-C: DB delete now happens first, inside the authorization `tx`; `deleteLeadFiles` (filesystem) now runs only AFTER the transaction has committed — a rejected/unauthorized delete can no longer remove files** | None | Not yet given a dedicated new test this round | A crash between the committed DB delete and the filesystem delete can still leave orphaned files on disk (no DB row, but the file remains) — documented as a known, non-security limitation, not solved this round |
| PATCH /api/leads/:id/status | Entity-scoped mutation, object-level | same chain | Required (inherits) | Yes — **re-loaded inside `tx` via `authorizeLeadTarget`; the status-transition legality check (`allowedTransitions`) now runs against the FRESH status inside the transaction, not the pre-transaction read** | **SEC-B: full `authorizeMutation` + `authorizeLeadTarget` + `transitionStatus(..., tx)` chain, all inside one transaction; `transitionStatus` and `ensureDraftQuotation` both extended to accept a transaction client** | None | ✓ (revocation-before-write + cross-entity-mismatch tests) | None remaining for this route |
| PATCH /api/leads/:id/follow-up | Entity-scoped mutation | same chain | Required (inherits) | Yes — re-loaded inside `tx` | **SEC-B: full chain inside one transaction; `rescheduleFollowUp` extended to accept a transaction client** | None | ✓ (revocation-before-write, no-audit-leak assertion) | None remaining for this route |
| POST /api/leads/:id/activities | Entity-scoped mutation | same chain | Required (inherits) | Yes — re-loaded inside `tx` | **SEC-B: activity creation + any follow-up reschedule all inside one transaction with the authorization re-check** | None | ✓ (revocation-before-insert, no-row-leaked assertion) | None remaining for this route |
| PATCH /api/leads/:id/activities/:activityId | Entity-scoped mutation, object-level | same chain | Required (inherits) | Yes — the activity itself is re-loaded inside `tx` by id+leadId | **SEC-B: edit-audit-log write + activity update both inside one transaction with the authorization re-check** | None | Covered by existing pre-existing-behaviour tests; no dedicated new revocation test added this round | Minor remaining gap: no dedicated new revocation-before-write test for this specific route (the pattern is identical to the activity-create route immediately above, which IS covered) |
| POST /api/leads/:id/documents | Entity-scoped mutation, file effect | same chain | Required (inherits) | Yes — **fresh `authorizeMutation` + `authorizeLeadTarget` re-check runs in its own short transaction immediately before the (necessarily non-transactional) file write** | **SEC-C: see Object-level column; `storeQuoteDocument`'s own DB writes (leadDocument.create + activity) extended to accept a transaction client for future use, though this route calls it un-wrapped after the check — see Limitation** | None | ✓ (revocation-before-write test, no-row-leaked assertion) | A small gap remains between the authorization check's transaction committing and `storeQuoteDocument`'s own create committing (the file write, which must not hold a DB lock, sits between them) — narrower than the original gap (which spanned the whole multipart upload) but not provably zero; documented in code and here, not claimed fully closed |
| GET /api/leads/:id/documents/:documentId/download | Entity-scoped read, object-level | same chain | Required (inherits) | Yes (existing, 404 cross-entity) | N/A | None | ✓* | None |
| GET /api/leads/:id/documents/:documentId | Entity-scoped read, object-level | same chain | Required (inherits) | Yes (existing) | N/A | None | Not directly tested this round | Covered indirectly by the download test's sibling route |
| DELETE /api/leads/:id/documents/:documentId | Entity-scoped mutation, object-level | same chain | Required (inherits) | Yes — **re-loaded inside `tx` via `authorizeLeadTarget`** | **SEC-C: `deleteLeadDocument` rewritten — authorization re-check, document lookup, DB row delete and the activity record all run inside one transaction; the filesystem unlink now runs only AFTER that transaction commits (mirrors the DELETE /api/leads/:id ordering fix)** | None | ✓ (revocation-before-delete test; row and file both confirmed to remain) | REQ-CRM-12.1 (released-PDF protection) still outstanding, unrelated to this phase |
| GET /api/products | Entity-scoped read | requireAuth, requireFreshPassword, requireRole, requireEntity, requireModule | Required | Row-filtered | N/A | None | ✓* | None |
| GET /api/products/manage | Entity-scoped read | same chain | Required (inherits) | N/A | N/A | None | Not directly tested | — |
| POST /api/products | Entity-scoped mutation | same chain | Required (inherits) | N/A (create) + duplicate-code check inside `tx` | **SEC-B: full `authorizeMutation` chain + duplicate-code check + create, all inside one transaction** | None | ✓ (revocation-before-create test, plus pre-existing cross-entity-visibility test) | None remaining for this route |
| PATCH /api/products/:id | Entity-scoped mutation, object-level | same chain | Required (inherits) | Yes — **re-loaded inside `tx` via `authorizeProductTarget`** | **SEC-B: full chain inside one transaction** | None | ✓ (cross-entity-mismatch 404 test) | None remaining for this route |
| DELETE /api/products/:id | Entity-scoped mutation, object-level | same chain | Required (inherits) | Yes — re-loaded inside `tx` | **SEC-B: full chain inside one transaction** (soft-delete via `active: false`) | None | Not directly given a dedicated new test this round (identical pattern to PATCH, which IS tested) | Minor remaining gap: no dedicated new test for this specific route |
| GET /api/quotations | Entity-scoped read | requireAuth, requireRole, requireEntity, requireModule (×2 mount points) | Required | Row-filtered | N/A | None | Not directly tested this round | — |
| GET /api/quotations/line-item-sources | Entity-scoped read | same chain | Required | N/A | N/A | None | Not directly tested | — |
| GET /api/quotations/:leadId | Entity-scoped read, object-level | same chain | Required | Yes (existing) | N/A | None | ✓* | None |
| GET /api/quotations/:leadId/changes | Entity-scoped read, object-level | same chain | Required | Yes (existing) | N/A | None | ✓* | None |
| POST /api/quotations/:leadId/start | Entity-scoped mutation, object-level | same chain | Required (inherits) | Yes — **re-loaded inside `tx` via fresh `authorizeMutation` + an inline re-check (mirrors `authorizeLeadTarget`)** | **SEC-C: the status transition (`transitionStatus`) and draft creation (`ensureDraftQuotation`) now run inside one transaction with the fresh authorization re-check — business-rule checks (issuance eligibility) stay outside the tx, as they read entity configuration, not an authorization grant** | None | Not directly given a dedicated new test this round | No dedicated new revocation test added for this specific route this round — the identical pattern is tested on `autosaveQuotationDraft` and `saveQuotationWizardStep` below |
| PATCH /api/quotations/:leadId/outcome | Entity-scoped mutation, object-level | same chain | Required (inherits) | Yes — **re-loaded inside `tx` via fresh `authorizeMutation` + `authorizeQuotationTarget`** | **SEC-C: both the `follow_up` and `accepted`/`rejected` branches' existing `$transaction` calls now re-check authorization fresh, inside the same transaction, before their writes; the `requote` branch delegates to the now-fixed `createQuotationRevision` (see below)** | None | Not directly given a dedicated new test this round | No dedicated new revocation test added for this specific route this round — the identical `authorizeQuotationTarget` pattern is tested via the document and copy-line-items routes |
| POST /api/quotations/:leadId/copy-line-items | Entity-scoped mutation, object-level (×2 leads) | same chain | Required (inherits) | Yes — **both the target and source lead/quotation re-loaded fresh inside `tx`; `authorizeLeadTarget`'s single-lead shape doesn't fit two leads, so both are re-checked inline against the same freshly-resolved `entityId`** | **SEC-C: full `authorizeMutation` chain + both leads' re-checks + the line-item delete/insert/total-recompute, all inside one transaction** | None | ✓ (revocation-before-write test, line-item-count-unchanged assertion; regression: fails if the re-check is removed) | None remaining for this route |
| POST /api/quotations/:leadId/revision | Entity-scoped mutation, object-level | same chain | Required (inherits) | Yes — **re-loaded inside `tx` via fresh `authorizeMutation` + `authorizeQuotationTarget`; also re-checks the quotation's id/revision still match the pre-transaction read, rejecting with 409 if it changed underneath the request** | **SEC-C: `createQuotationRevision` rewritten — the status transition and `bumpReleasedQuote` write now run inside one transaction with the fresh re-check; `activeEntityId` added as a required parameter at both call sites (`quotations.ts`'s `/revision` route and `quotationOutcome.ts`'s `requote` branch)** | None | ✓* (existing route test, now exercising the rewritten path) | No dedicated new revocation-specific test added this round for this exact route — the identical `authorizeQuotationTarget` pattern IS covered by the copy-line-items and document tests |
| PATCH /api/quotations/:leadId/draft | Entity-scoped mutation, rate-limited | same chain | Required (inherits) | Yes — **re-loaded inside `tx` via fresh `authorizeMutation` + `authorizeQuotationTarget`, not trusted from the pre-transaction read used only to compute the merged draft body** | **SEC-C: `autosaveQuotationDraft` rewritten — the authorization re-check, the lead/quotation-status re-check, `saveQuotationDraftData`, and the `wizardStep` update all run inside one transaction** | None | Not directly given a dedicated new test this round | The merge-source read (`toQuotationDetail`) still happens before the transaction, for business-logic reasons (merging partial autosave fields), not security ones — a concurrent edit could theoretically be overwritten by a stale merge base; this is a pre-existing autosave-conflict characteristic, not a new gap introduced here |
| PATCH /api/quotations/:leadId/step/:step | Entity-scoped mutation | same chain | Required (inherits) | Yes — **re-loaded inside `tx` via fresh `authorizeMutation` + `authorizeQuotationTarget`, not trusted from the pre-transaction `initialCheck` read** | **SEC-C: `saveQuotationWizardStep` rewritten — body parsing/validation (layout- and entity-issuance-rule checks, no state mutation) stays outside the transaction; the actual write (entity-step `quotation.update`, or `applySheetStepSave`, now extended to accept a transaction client) runs inside one transaction with the fresh re-check** | None | Not directly given a dedicated new test this round | No dedicated new revocation test added for this specific route this round — the identical pattern is exercised via `autosaveQuotationDraft`'s and `startQuotation`'s rewritten code paths |
| POST /api/quotations/:leadId/preview-pdf, preview-html | Entity-scoped read/generate, rate-limited | same chain | Required (inherits) | Yes (existing) | N/A — verified this round: `previewQuotationPdf`/`previewQuotationHtml` perform no `prisma.*.create/update/delete/upsert` calls; genuinely read-only rendering, not merely assumed | None | Not directly tested | — |
| POST /api/quotations/:leadId/submit | Entity-scoped mutation, file effect (PDF persist) | same chain | Required (inherits) | Yes (existing) | `finalizeSubmitRelease`'s final DB commit (status transitions + activity) was ALREADY transaction-bound with its own fresh `assertActorStillAuthorized`/`canAccessLead` re-check (Sprint 0.2E.3, pre-existing) — verified this round, not newly fixed; the draft save and PDF generation/document storage steps before it remain outside any single transaction, since PDF generation and the document write cannot safely hold a DB lock for their duration | None | Not directly tested this round | REQ-CRM-12.1 unrelated gap still open here; the pre-release pipeline's own staleness window (between `submitQuotation`'s initial check and `finalizeSubmitRelease`'s fresh re-check) is bounded by that existing re-check, which is confirmed still in place |
| GET/PUT /api/quotation-sheets/* | Entity-scoped (own mechanism) | requireModule only — does NOT use `requireEntity`; already P0-004-compliant with its own per-request `?entity=` param (pre-existing, unrelated naming) for `GET /preview` only | Already explicit (pre-existing), `GET /preview` only | Yes (existing), `GET /preview` only | **N/A for `PUT /layout` — verified this round against the actual `QuotationWizardLayout` Prisma model: it is a single global singleton row (`id: WIZARD_LAYOUT_ROW_ID = 1`) with no `entityId` column at all, so there is no entity dimension for a mutation-authorization re-check to protect. This corrects the prior "N/A" classification from an unverified assumption to a verified finding.** `GET /`, `GET /layout`, `PUT /layout` carry no entity parameter and are gated by role + module grant only (no `authorizeMutation`-style staleness re-check) — acceptable given there is no entity/ownership dimension and the data is low-sensitivity (document heading display config, not business or financial records) | None | Pre-existing coverage, unchanged | None — out of this phase's scope for `GET /preview`; `PUT /layout`'s classification corrected but no code change needed, since there is nothing entity-scoped to protect |
| GET /api/reminders | Entity-scoped read | requireAuth, requireRole, requireEntity, requireModule | Required | Row-filtered | N/A | None | ✓* | None |
| GET /api/reports, /api/reports/edit-audit, /api/reports/export/:tab | Entity-scoped read/export | requireAuth, requireRole, requireEntity, requireModule (edit-audit requires admin/super_admin additionally) | Required | Row-filtered | N/A | None | ✓* | None |
| GET /api/auth/me | Session/auth, NOT business-scoped | requireAuth only | N/A by design — session preference display | N/A | N/A | session-context.tsx | Pre-existing coverage | By design, per item 2 |
| PATCH /api/auth/entity | Initial/UI selection, NOT business-scoped | requireAuth only | N/A by design — this IS the session-preference-setting route | N/A | N/A | entity-selector.tsx | Pre-existing coverage | By design, per item 2 |
| POST /api/auth/login, /logout, /forgot-password | Authentication, public/global | none/IP+email rate limiters | N/A | N/A | N/A | login-page.tsx | Pre-existing coverage | Out of scope by design |
| PATCH /api/auth/profile | Global (self-service, not entity-scoped) | requireAuth only | N/A | N/A | N/A | profile-page.tsx | Pre-existing coverage | Out of scope by design |
| POST /api/public/enquiries | Public, server-controlled routing | enquiryLimiter only; entity resolved server-side, never client-supplied | N/A — public caller never supplies an entity | N/A | N/A | (external site) | Pre-existing coverage | Out of scope by design, preserved unchanged |

**Summary (updated through SEC-C, 2026-12-12):** every entity-scoped mutation route in the
matrix above now re-checks authorization fresh, inside the same transaction as its write
(SEC-A: lead create/update/delete; SEC-B: lead status/follow-up/activities/import, products;
SEC-C: documents, quotation lifecycle). The handful of rows still marked with a minor gap are
routes that got the identical code fix but no dedicated new regression test this round
(`PATCH /api/leads/:id/activities/:activityId`, `DELETE /api/products/:id`, and several
quotation-wizard routes) — documented per-row above, not silently omitted. No row in this
table remains an unexplained middleware-only gap.

### Non-entity-scoped administration routes (`routes/users.ts`, `routes/entities.ts`) — SEC-D review

These two route files are deliberately **not** in the matrix above: user and entity
administration are global operations (there is no "entity" to scope a user-management or
entity-management mutation to in the same sense leads/products/quotations are scoped), so
`requireEntity`/`authorizeMutation` do not apply here. They were reviewed separately, per
SEC-B/SEC-D's own instruction to review "entity and user administration paths identified in
the existing P0-R04 risk definition."

Finding: both files already follow an equivalent, pre-existing pattern from Sprint
0.2E.3/0.2E.3A — `assertActorStillAuthorized(tx, actorId, allowedRoles)` re-checked fresh,
inside the same transaction as the write — for their most sensitive routes
(`PATCH /api/users/:id/active`, `PATCH /api/users/:id`, `PATCH /api/entities/:id`). Two routes
had NOT been given this treatment and were fixed this round for consistency with their own
sibling routes in the same file:

- `POST /api/users` (user creation): now wraps the create + entity/module-grant provisioning
  in one transaction with a fresh `assertActorStillAuthorized(tx, actor.id, ["admin",
  "super_admin"])` re-check, re-validating the super-admin-creation role restriction against
  the fresh actor, not the request-start one.
- `POST /api/entities` (entity creation): now re-checks `assertActorStillAuthorized(tx,
  actor.id, ["super_admin"])` fresh inside its existing transaction, before the fallback-entity
  bookkeeping and the create.

Honest limitation, not claimed as closing a provable gap: for these two specific routes, a
role/active-status change committed BEFORE the request is sent is already caught by
`requireAuth`'s own fresh per-request user read (same class as the SEC-A role-demotion "note"
finding for leads.ts) — there is no additional async gap between that read and these routes'
own transaction for the fresh re-check to catch something `requireAuth` does not already
catch. The fix was made anyway, for consistency with the pattern already established by these
files' own sibling PATCH routes, and because it is technically correct regardless; it is not
presented as evidence of closing a TOCTOU window distinct from what `requireAuth` already
closes.

## Update (2026-12-12) — final-corrections rounds, superseding specific rows above

Three further independent-review rounds corrected real gaps in the matrix above. Rather than
rewriting every affected row, the changes are summarized here, by the row(s) they supersede:

- **`POST /api/quotations/:leadId/submit`** (row above, "SEC.0.2E.3, pre-existing"
  classification): superseded. `submitQuotation.ts`'s entire pipeline — draft save,
  documentContent save, document storage (previously a no-op `authorize` callback), and
  release+snapshot — now re-authorizes fresh at each real persistence boundary via
  `authorizeMutation` + `authorizeQuotationTarget`, with an `updatedAt`-based optimistic-
  concurrency guard at the two steps most exposed to the slow PDF-generation gap, and fresh
  `userMayIssueFromEntity` re-checks at every step, not only the draft save and release. The
  revision-snapshot freeze now runs inside `finalizeSubmitRelease`'s own transaction,
  immediately before release, instead of as a separate earlier step — and a dangerous,
  unconditional `deleteQuotationRevisionSnapshot(leadId, revision)` call that briefly existed
  in the failure-cleanup path (which could have deleted a *different*, successful submission's
  snapshot in a genuine concurrent double-submit) has been removed, confirmed as its only
  caller codebase-wide. Verified by a new deterministic concurrent-submission test (two real
  `submitQuotation()` calls, SQLite's single-writer serialization making the outcome
  deterministic). **Named limitation, not a defect:** this test proves the outcome but does not
  instrument which internal step the losing call failed at — see
  REQUIREMENTS_TRACEABILITY_MATRIX.md's REQ-SEC-03.1, scheduled for CRM-P6.
- **`DELETE /api/leads/:id`** (row above): superseded. A real, previously undetected bug was
  found and fixed — the old cleanup queried `LeadDocument` by `leadId` AFTER the cascade-delete
  had already removed those rows, so it always found zero rows and silently orphaned every
  deleted lead's files. Fixed by capturing document paths inside the transaction before the
  delete, then cleaning up with those captured paths after commit (`unlinkStoredFiles`,
  replacing the broken `deleteLeadFiles`). Now has a dedicated regression test proving the file
  is actually removed on success and left alone on a rejected delete. The row's own crash-
  window caveat (a crash between DB commit and filesystem cleanup can still leave an orphaned
  file) is unchanged and still applies.
- **`GET/PUT /api/quotation-sheets/*`** (row above, "N/A for `PUT /layout`" classification):
  refined, not reversed. The row's finding that `QuotationWizardLayout` is a genuine global
  singleton with no `entityId` column is still correct — but "no entity dimension" does not
  mean "no re-check needed at all." A new `authorizeGlobalMutation` helper now re-checks actor
  activation, role, and the `quotation_sheets` module grant, fresh inside `PUT /layout`'s own
  transaction — closing the gap that role/module were previously checked only at request entry.
- **`routes/users.ts`** (SEC-D section above): the three routes using
  `assertActorStillAuthorized` are now upgraded to `authorizeGlobalMutation` (adding a fresh
  `users` module-grant re-check, not only role), and all three routes' catch blocks now
  explicitly handle the resulting `MutationAuthorizationError` (previously unhandled there,
  which would have surfaced as an unrouted exception instead of a 403).
- **`loadIssuableEntities`/`userMayIssueFromEntity`** (`userPermissions.ts`, not previously its
  own row — referenced from the quotation-wizard and submission routes' "Object-level" column):
  now accept an optional transaction client, re-checked fresh inside `startQuotation`'s,
  `saveQuotationWizardStep`'s, and `submitQuotation`'s own transactions, not only before them.
  A real gap was also found and fixed: the ordinary-user path never filtered `entity.active`
  (only the super_admin path did), so a user's retained grant on a since-deactivated entity
  would still be treated as issuable.

Final regression after these rounds: **136/136 backend security, 100/100 frontend.** Full
finding-by-finding detail:
[CRM_P0_SEC_FINAL_VERIFICATION_REPORT.md](../06-planning/CRM_P0_SEC_FINAL_VERIFICATION_REPORT.md)
and
[CRM_P0_SEC_FINAL_CORRECTIONS_RESPONSE_MATRIX.md](../06-planning/CRM_P0_SEC_FINAL_CORRECTIONS_RESPONSE_MATRIX.md).

## Mandatory security standard for future CRM and ERP modules

CRM-P0-SEC's accepted architecture is not optional prior art — it is the **required** baseline
for every future CRM/ERP module (CRM-P1 onward), subject to each phase's own authorization and
acceptance gate. A future phase's acceptance review must verify, where applicable to that
phase's own routes and data:

1. **Explicit request-bound entity context** — no silent fallback to shared-session
   `activeEntityId` for a business-data operation (see §3 above for the full design).
2. **Server-side authentication and authorization** — every route protected by `requireAuth`
   (and `requireFreshPassword` where applicable); no authorization decision trusted from the
   client.
3. **Fresh actor activation and role checks** — re-read inside the same transaction as the
   write, via `authorizeMutation` or `authorizeGlobalMutation`, not only at request entry.
4. **Fresh module/action permission checks** — the same helpers' `requiredModule` parameter,
   re-checked through the transaction, not only via request-entry `requireModule`.
5. **Entity activation and membership checks** — `authorizeMutation`'s entity-grant resolution
   (for entity-scoped resources) or the equivalent explicit design decision, documented, for
   why a resource has no entity dimension (as `QuotationWizardLayout` does, per
   `authorizeGlobalMutation`'s existence).
6. **Object ownership and relationship authorization** — a target object re-loaded and
   re-validated inside the transaction (the `authorizeLeadTarget`/`authorizeQuotationTarget`/
   `authorizeProductTarget` pattern), never trusted from a pre-transaction read.
7. **Transaction-bound mutation authorization** — the write and its authorization check commit
   or roll back together, atomically, as one `prisma.$transaction`.
8. **Consistent transaction-client propagation** — any helper a transaction-bound route calls
   (status transitions, snapshot/document/permission helpers) must accept and use the `tx`
   client, not silently fall back to the global `prisma` client (the specific defect found and
   fixed in `freezeQuotationRevisionSnapshot`, `saveWizardHeadingModes`, and
   `loadIssuableEntities` during this phase's correction rounds).
9. **Appropriate global-resource authorization** — `authorizeGlobalMutation` for resources with
   genuinely no entity dimension; never achieved by adding an unused or meaningless `entityId`
   column to force-fit the entity-scoped pattern.
10. **Safe handling of external filesystem effects** — any filesystem write/delete tied to a DB
    row follows the "authorize, then write/delete, with cleanup-on-rejection" or "capture
    identifying data inside the transaction before an external effect runs outside it" pattern
    established in `documents.ts`/`leads.ts` — never queried by a foreign key that a cascade
    delete may have already invalidated.
11. **Entity-bound frontend queries and mutations** — frontend API calls for business data
    carry the explicit entity parameter (the `dashboard.ts`/`dashboard-page.tsx` pattern), not
    an implicit session-wide assumption.
12. **Appropriate cache isolation and stale-response handling** — a frontend data cache (query
    keys, etc.) must not serve one entity's cached response as if it belonged to another after
    an entity switch.
13. **Requirement-level security tests** — each invariant above backed by an automated test,
    explicitly labeled as to what kind of evidence it is (request-entry vs. service-level
    direct-call vs. genuine concurrent-HTTP — this codebase has never achieved the last kind,
    and a test must never claim to be evidence of a kind it is not).

**Reuse existing helpers** (`authorizeMutation`, `authorizeGlobalMutation`,
`authorizeLeadTarget`/`authorizeQuotationTarget`/`authorizeProductTarget`,
`mutationAuthorization.ts`'s `MutationAuthorizationError`) rather than introducing a competing
authorization framework. A future phase proposing a different mechanism must document the
specific reason the existing helpers do not fit, as part of that phase's own architecture
review — this is an explicit bar, not a suggestion.

# Entity Security Foundation — P0-R01/P0-R04 Mandatory Prerequisite Design

Status: PROPOSED DESIGN, discovery/documentation only. **Not implemented.**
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

# Requirements Traceability Matrix — CRM-01 Stage D (Revised per Independent Review — Second Correction Round)

Status: REVISED. Adds granular, independently testable child requirements
for the immediate CRM scope (per the correction's §11), distinguishes
approved business requirements from proposed technical designs (§6's
correction, applied to REQ-CRM-11/12), and adds a new REQ-SEC-* series
for the entity-security prerequisite (§2's correction). Existing IDs are
preserved unchanged. Future ERP modules (REQ-ERP-*) remain at module
granularity, each with a recorded scope/dependency/mandatory-discovery-
gate note, per the correction's explicit allowance.

Statuses: NOT_STARTED, PLANNED, IN_PROGRESS, IMPLEMENTED, TESTING,
REVIEW_PENDING, ACCEPTED, BLOCKED, DEFERRED, SUPERSEDED.

For every PLANNED/NOT_STARTED/BLOCKED row below, "proposed acceptance
criteria" and "test-case references" are explicitly **proposed**, not
evidence of implementation — no code exists for them yet. This is stated
once here rather than repeated on every row.

## Application foundation (already implemented — unchanged from before this correction)

See the prior version of this matrix (preserved below in full for
continuity): REQ-FOUND-01..08, REQ-ENT-01..09, REQ-AUTH-01. No change to
these rows this round.

| ID | Title | Status | Checkpoint |
|---|---|---|---|
| REQ-FOUND-01 | Email+password-only authentication | ACCEPTED | `2524e9c` and earlier |
| REQ-FOUND-02 | Entity isolation enforcement (P0-001..004) | ACCEPTED (local dev) | `5e666d5`..`20d8c9c` |
| REQ-FOUND-03 | Administrator removal race protection (P0-003) | ACCEPTED (local dev) | Sprint 0.2C |
| REQ-FOUND-04 | Administrative transaction integrity | ACCEPTED (local dev) | Sprint 0.2C.1 |
| REQ-FOUND-05 | Design-system foundation | ACCEPTED (local dev) | `54aab36` |
| REQ-FOUND-06 | Application shell, auth UI, nav, Profile | ACCEPTED (local dev) | `7286bea` |
| REQ-FOUND-07 | Interactive dashboard | ACCEPTED (local dev) | `afe1201` |
| REQ-FOUND-08 | Final design-system verification | ACCEPTED (local dev, 87/100) | `2524e9c` |
| REQ-ENT-01, 03, 04, 05, 09 | Entity currency/tax-default/timezone/financial-year/config-audit | **PARTIALLY IMPLEMENTED (DB-B01 + DB-C00, REVIEW_PENDING)** — `EntityConfiguration`/`EntityConfigurationAuditLog` foundation + service (`entityConfiguration.ts`) exist and are tested; DB-C00 made the Masters module authorization unconditional (no longer a caller-optional parameter) and made `saveEntityConfiguration` own its own transaction boundary. No administrative route/UI exists yet to let an owner actually set these values on a real entity (service-only, as the master plan's DB-B scope requires) — recorded as the explicit future dependency, not silently treated as done. **DB-C05 (2026-12-14, REVIEW_PENDING) initialized the approved India/UAE currency+timezone defaults as system-seeded, not-yet-owner-confirmed data via a new, separate `configurationInitializer.ts` — this is initial data, still not the owner-facing route/UI REQ-ENT-09 (config-audit) itself ultimately needs.** | DB-B + DB-C00 (uncommitted); DB-C05 (uncommitted) |
| REQ-ENT-02 | Entity-specific numbering | **PARTIALLY IMPLEMENTED (DB-B02 + DB-C00 + DB-C01, REVIEW_PENDING)** — the configurable numbering engine (`numberingEngine.ts`, `NumberingConfiguration`/`NumberingSequenceState`) exists, tested including genuine independent-connection concurrency; DB-C00 added a real composite foreign key `NumberingAllocation(entityId, documentType, configId) -> NumberingConfiguration(entityId, documentType, id)` and made `setNumberingConfiguration` self-transacting. DB-C01 added database-level append-only triggers on `NumberingAllocation` (reject UPDATE/DELETE) and fixed an integer-range bug (`MAX_PADDING` 10→9, preventing a `currentValue`/`sequenceValue` write beyond Prisma's 32-bit `Int` range). Not yet wired into any live Company/Enquiry/Opportunity/SalesOrder create route (those routes do not exist yet — CRM-P1/P2/P3/P8). `Lead`'s own numbering unchanged | DB-B + DB-C00 + DB-C01 (uncommitted) |
| REQ-ENT-08 | Entity-access grant revocation route | Still DEFERRED — not addressed by DB-B; no route added this phase | — |
| REQ-ENT-06 | Multi-tab entity isolation (= P0-R01) | Addressed by REQ-SEC-01..03 (CRM-P0-SEC) | — |
| REQ-ENT-07 | Combined last-admin pair protection | Already resolved (= REQ-FOUND-03 / P0-003) | — |
| REQ-AUTH-01 | Email+password only (binding) | ACCEPTED | = REQ-FOUND-01 |

## NEW — Entity security prerequisite (REQ-SEC-*, REVISED second round — scope widened to reads, specific P0-R04 mechanism, required concurrent tests)

| ID | Title | Proposed acceptance criteria | Proposed test-case reference | Status | Blocks |
|---|---|---|---|---|---|
| REQ-SEC-01 | Request-bound, server-validated intended-entity architecture, applied uniformly to every entity-scoped operation (reads, lists, searches, reports, previews, downloads, uploads, mutations — not mutations alone) | Every entity-scoped request (not only state-changing ones) carries and re-validates an explicit `entityId` against fresh grant + active-status checks, independent of session `activeEntityId`; frontend form capture/query-key/request-context consistency audited | **Required, not optional:** actual concurrent-request test (two tabs, switch in one, submit/read from the other, assert the first tab's entity is honored) — a sequential approximation is not acceptable evidence | **PLANNED (mandatory prerequisite)** | CRM-P1's write path AND read path (scope widened) |
| REQ-SEC-02 | Object-level authorization for existing-object reads and writes | An operation referencing an existing object ID is rejected if the object's stored `entityId` differs from the request's validated entity — applies to reads/downloads/previews, not writes alone | New: cross-entity Company-Lead link attempt, and a cross-entity document-download attempt, expect 403/404 | PLANNED | REQ-CRM-01, REQ-CRM-14 |
| REQ-SEC-03 | Atomic conditional write OR transaction-scoped re-read for entity/role-grant checks (P0-R04 mitigation — specific mechanism, not generic "re-validate") | Each CRM write uses either an atomic conditional `UPDATE` (single-row, P0-003 pattern) or a `prisma.$transaction`-scoped re-read (multi-table, Sprint 0.2C.1 pattern) — a fresh check alone, not atomic with the write, is explicitly insufficient | **Required:** actual concurrent-request test (grant revoked mid-request), methodology matching the proven P0-003 test design — not a design claim alone | **PARTIALLY ADDRESSED — CRM-P0-SEC accepted for local development checkpoint (2026-12-12)**: the transaction-scoped re-read pattern (via `authorizeMutation`/`authorizeGlobalMutation`) is now applied across lead create/update, document upload, the quotation-submission pipeline, the quotation-sheet layout, and Users administration — not yet uniformly to every CRM write path in the codebase. Deterministic concurrency evidence (SQLite single-writer serialization, not synthetic delay) exists for module-revocation, entity-grant-revocation, and the quotation-submission race; genuine concurrent-HTTP evidence is still not attempted anywhere (documented, unchanged limitation). | All CRM-P* write paths |
| REQ-SEC-03.1 | Strengthen the CRM-P0-SEC round-3 concurrent-submission regression test (`entityIsolation.test.ts`, "a failed/losing concurrent submission attempt cannot delete another, successful submission's own revision snapshot") with step-level instrumentation proving the losing call specifically reached `finalizeSubmitRelease`'s failure-cleanup handler, not merely that the overall outcome (one fulfilled, one rejected, no cross-contamination) is correct | The losing `submitQuotation()` call's rejection is traceable to the `finalizeSubmitRelease` optimistic-concurrency branch specifically, not just asserted indirectly via final DB state | Not yet written — new test or added instrumentation (e.g. an injected spy/counter) scheduled for CRM-P6 | **PLANNED (CRM-P6)** — named as an accepted test-evidence limitation, not a defect, by the third independent review of CRM-P0-SEC | CRM-P6 |

**Explicit acceptance scenarios (required, see ENTITY_SECURITY_FOUNDATION.md §3.10):** missing entity context, mismatched entity context, unauthorized entity, inactive entity, revoked permission mid-request (concurrent), cross-tab stale entity (concurrent). None of REQ-SEC-01..03 may be marked ACCEPTED without evidence against all six — REQ-SEC-03 above remains PARTIALLY ADDRESSED, not ACCEPTED, pending full write-path coverage and REQ-SEC-03.1.

**CRM-P0-SEC implementation status (2026-12-12, completion round applied after independent
review): REVIEW_PENDING, not self-declared accepted.**

The first implementation pass was independently reviewed and found NOT to satisfy the
authorized phase requirements. The specific corrections below have been applied; see
ENTITY_SECURITY_FOUNDATION.md's route coverage matrix for full per-route detail and
SESSION_HANDOVER.md's completion entry for the finding-by-finding closure report.

- **Session fallback removed entirely for business operations.** `requireEntity` (middleware/
  requireEntity.ts) now REQUIRES an explicit `?entityId=` query parameter on every
  entity-scoped business route, strictly validated (one canonical positive safe-integer
  string; rejects missing/empty/whitespace/negative/decimal/exponential/leading-zero/
  duplicated/array/out-of-range input). There is no session-default path for a business
  operation; `req.session.activeEntityId` is used only by `PATCH /api/auth/entity` and
  `GET /api/auth/me` (initial/UI selection, not a business operation).
- **Critical transaction-client defect fixed.** The first pass's `resolveEntityContext`
  queried the global Prisma client even when called inside a `$transaction` callback — NOT
  actually transaction-scoped, contrary to what it claimed. `resolveEntityContext` now takes
  an explicit `client` parameter; `routes/leads.ts` passes the transaction's own `tx` client,
  so the grant re-read and the protected write are genuinely the same transaction.
- **Frontend migration completed for the one existing entity-scoped consumer.**
  `apps/web/src/api/dashboard.ts` and `apps/web/src/pages/dashboard-page.tsx` now capture
  `session.activeEntityId` once (the same value already used in the query key) and send it
  explicitly — this was not deferred as "out of scope"; per `IMPLEMENTATION_STATUS_REGISTER.md`
  Section C, the dashboard is the ONLY business-data frontend consumer that exists in the
  editable application today, so this is complete migration of every applicable consumer, not
  a partial one.
- **Deterministic concurrency evidence added**, replacing the first pass's weak
  `Promise.all`-only test: scenario A (revocation committed before the write — rejected, no
  row), scenario B (write committed before a later revocation — preserved), scenario C (two
  genuinely concurrent authorized writes — both complete safely, non-colliding), plus actor
  deactivation via the real `PATCH /api/users/:id/active` endpoint and entity deactivation
  (documented: no dedicated HTTP endpoint exists for entity-grant revocation specifically).
  The original racy test is retained as an additional stress case.
- **95/95 → 111/111 backend security tests** (87 pre-existing + 8 first-pass + 16 further
  corrections/strengthened assertions this round), including real object-level mismatch
  coverage (a dual-entity-granted actor explicitly requesting the wrong entity against a
  specific record) and genuine data-content assertions (not status-code-only checks).
- 98/98 frontend unchanged.

**Explicitly still NOT done, and not claimed as resolved:** the transaction-scoped re-check
(P0-R04) was extended to `POST`/`PATCH /api/leads/:id` only; every other listed mutation
(lead delete/status/activities/documents, products, quotations, document upload) still has
only the middleware-level (request-start) check — see ENTITY_SECURITY_FOUNDATION.md's route
coverage matrix for the complete, row-by-row list of what remains. A full fresh-mutation
authorization audit (actor activation/role/module permission/entity activation/membership/
target-record/ownership/linked-record/assigned-owner eligibility, per the independent
review's item 6) was performed for the two routes actually changed, not for every listed
route.

## Company Master (REQ-CRM-01, decomposed)

| ID | Title | Proposed acceptance criteria | Status | Depends on |
|---|---|---|---|---|
| REQ-CRM-01.1 | Company core record (permanent ID, configurable reference, legal/trading name, per-entity scope) | Creating a Company requires a valid `entityId`; permanent ID is immutable after creation | NOT_STARTED | REQ-SEC-01 |
| REQ-CRM-01.2 | Optional corporate-group hierarchy | A Company may reference a `parentCompanyId`; no cycle is permitted | NOT_STARTED | REQ-CRM-01.1 |
| REQ-CRM-01.3 | Company addresses (registered/billing/shipping/installation) with per-type default | Exactly one default address per type per company | NOT_STARTED | REQ-CRM-01.1 |
| REQ-CRM-01.4 | Company facilities | A facility may exist independent of a billing/shipping address record | NOT_STARTED | REQ-CRM-01.1 |
| REQ-CRM-01.5 | Tax/legal registrations (multiple, configurable type) | A Company may hold more than one active registration simultaneously; no hardcoded single tax-ID field | NOT_STARTED | REQ-CRM-01.1 |
| REQ-CRM-01.6 | Company compliance documents | Registration supporting documents are versioned the same way as REQ-CRM-05.x below | NOT_STARTED | REQ-CRM-01.5 |
| REQ-CRM-01.7 | Contacts and functional roles | Multiple contacts per company; at most one `isPrimary` | NOT_STARTED | REQ-CRM-01.1 |
| REQ-CRM-01.8 | Archive/restore only, no permanent deletion | Delete action always archives; no hard-delete endpoint exists | NOT_STARTED | REQ-CRM-01.1 |
| REQ-CRM-01.9 | Company change history (audit log) | Every field edit produces a `CompanyAuditLog` row | NOT_STARTED | REQ-CRM-01.1 |
| REQ-CRM-01.10 | Concurrent edit conflict protection | A stale-version update attempt is rejected (optimistic concurrency) | NOT_STARTED | REQ-CRM-01.1 |
| REQ-CRM-01.11 | Account ownership | A Company has an assignable `ownerId` | NOT_STARTED | REQ-CRM-01.1 |
| REQ-CRM-01.12 | Duplicate detection | Creating a Company with a matching name+tax-registration number surfaces a warning, not a hard block | NOT_STARTED | REQ-CRM-01.1, REQ-CRM-01.5 |
| REQ-CRM-01.13 | Search and filters | Company list is searchable by name, tax number, entity, owner, archive status | NOT_STARTED | REQ-CRM-01.1 |

## Enquiry Inbox (REQ-CRM-05, decomposed)

| ID | Title | Proposed acceptance criteria | Status | Depends on |
|---|---|---|---|---|
| REQ-CRM-05.1 | Public submission redirected to inbox | `/api/public/...` creates an `EnquiryInboxItem`, not a `Lead`, with the existing request contract preserved | NOT_STARTED | REQ-CRM-01.1 |
| REQ-CRM-05.2 | Idempotent public submission | A retried submission with the same idempotency key does not create a duplicate inbox item | NOT_STARTED | REQ-CRM-05.1 |
| REQ-CRM-05.3 | Company/branch assignment gate | An inbox item cannot be qualified into an Order without a valid Company (and branch, if applicable) association | NOT_STARTED | REQ-CRM-01.1 |
| REQ-CRM-05.4 | Transactional qualification | Qualification either fully creates the Order or leaves the inbox item untouched on any failure | NOT_STARTED | REQ-CRM-05.3 |
| REQ-CRM-05.5 | Link correspondence to existing Order | A later enquiry from the same contact can be linked to an existing Order instead of creating a new one | NOT_STARTED | REQ-CRM-05.3 |
| REQ-CRM-05.6 | Original submission preservation | The inbox item's as-submitted content is frozen at qualification time | NOT_STARTED | REQ-CRM-05.4 |

## Orders and Requirements (REQ-CRM-06/07, decomposed)

| ID | Title | Proposed acceptance criteria | Status | Depends on |
|---|---|---|---|---|
| REQ-CRM-06.1 | "Orders" label in UI | Every user-facing "Lead" string is replaced with "Order"; API paths/identifiers unchanged | NOT_STARTED | None (independent of schema work) |
| REQ-CRM-07.1 | Multiple structured requirements per Order | An Order may carry more than one requirement record, across more than one category | NOT_STARTED | REQ-CRM-06.1 |
| REQ-CRM-07.2 | Questionnaire-code association (TE-QF-001..005) | Each structured requirement references exactly one questionnaire code | NOT_STARTED | REQ-CRM-07.1; open question §5.2 of CRM_TARGET_ARCHITECTURE.md re: category count (3 vs 5) not resolved |

## Mandatory document gate (REQ-CRM-08, decomposed)

| ID | Title | Proposed acceptance criteria | Status | Depends on |
|---|---|---|---|---|
| REQ-CRM-08.1 | Configurable document mappings per questionnaire code | Admin can configure mandatory vs. optional document types per TE-QF-* code | NOT_STARTED | REQ-CRM-07.2 |
| REQ-CRM-08.2 | Document upload with versioning | A new upload against the same mapping creates a new version, referencing the superseded one; no in-place overwrite | NOT_STARTED | REQ-CRM-08.1 |
| REQ-CRM-08.3 | Server-side mandatory gate at every relevant transition | Order→Quotation-start AND quotation-submit/release both reject when a mandatory document is missing or only superseded without replacement | NOT_STARTED | REQ-CRM-08.2 |
| REQ-CRM-08.4 | No mandatory technical-approval step | Upload success alone satisfies the gate; no approval-state field blocks progression | NOT_STARTED | REQ-CRM-08.2 |
| REQ-CRM-08.5 | Released quotations unaffected by later requirement/document changes | A released quotation's frozen snapshot references the document versions current at release, unaffected by later edits | NOT_STARTED | REQ-CRM-08.2, REQ-CRM-12.1 |

## Multiple independent quotations (REQ-CRM-11 — approved requirement, scheduled into merged CRM-P6; REVISED second round)

**Correction applied:** "BLOCKED pending separate authorization" is
corrected to **"scheduled; subject to CRM-P6's own ordinary
implementation authorization, like every other CRM-P phase"** —
REQ-CRM-11 is an approved requirement, not an open business question;
only its *implementation* needs the same phase-start authorization every
other phase needs, which is not the same as being blocked. REQ-CRM-11.4's
"not yet decided" status is also corrected — see below.

| ID | Title | Proposed acceptance criteria | Status |
|---|---|---|---|
| REQ-CRM-11 (parent) | Multiple independent quotations and revisions per Order | — | **APPROVED (business requirement); technical design PROPOSED; implementation scheduled into CRM-P6, pending that phase's own authorization (not specially BLOCKED)** |
| REQ-CRM-11.1 | One-to-many `Lead → Quotation` relationship, designed in CRM-P0-DB, built in CRM-P6 | A Lead/Order may have more than one `Quotation` row | PLANNED (schema design scheduled CRM-P0-DB; build scheduled CRM-P6) |
| REQ-CRM-11.2 | `isPrimary` flag for navigation only (not financial/acceptance determination) | Exactly one quotation per Order may be primary at a time; `isPrimary` never drives pipeline value or Won confirmation (§7.4/§9.1, revised) | PLANNED |
| REQ-CRM-11.3 | Quote-numbering scheme extended for multiple quotations per lead | Numbers remain globally unique once a lead can have >1 quotation | PLANNED (depends on REQ-CRM-11.1) |
| REQ-CRM-11.4 | Pipeline/reporting policy for independent scopes, alternatives, revisions | **RESOLVED this round** — see CRM_TARGET_ARCHITECTURE.md §7.4: independent scopes may each contribute; mutually-exclusive alternatives are not double-counted; only the current revision of an offer contributes; ambiguous cases withhold the aggregate; currency reported separately (P0-R05 preserved) | **Policy RESOLVED; implementation PLANNED (CRM-P6)** |

## Immutable quotation PDFs (REQ-CRM-12 — resolved verification; protection rescheduled earlier, second round)

| ID | Title | Proposed acceptance criteria | Status |
|---|---|---|---|
| REQ-CRM-12 (parent) | Immutable released quotations and original issued PDFs | Verification resolved: released PDFs ARE retained as `LeadDocument` rows (source-confirmed) | **Verification RESOLVED** |
| REQ-CRM-12.1 | Delete/overwrite/replacement-path protection for released quotation PDF documents | `DELETE /api/lead-workspace/:id/documents/:documentId` rejects deletion of a `quotationRevision`-tagged document; any future replace action versions rather than overwrites | **PLANNED — rescheduled into CRM-P6 (moved earlier, no longer waiting for CRM-P8), per CRM_TARGET_ARCHITECTURE.md §8.2 (revised)** |
| REQ-CRM-12.2 | Extended snapshot freeze (Company fields + document versions) | `QuotationRevisionSnapshot` additionally freezes the Company fields and RequirementDocument versions current at release | PLANNED (CRM-P6) |
| REQ-CRM-12.3 | PDF-to-quotation-and-revision association (new, second round) | `LeadDocument`/successor carries an explicit `quotationId`, not `leadId`+revision number alone, once multiple quotations per lead exist | PLANNED (CRM-P6), per CRM_TARGET_ARCHITECTURE.md §8.2.2 |
| REQ-CRM-12.4 | Generation-success-before-release-finalization (new, second round) | A quotation is never reported as issued if its PDF was not successfully generated and persisted | **Already satisfied by existing `submitQuotation.ts` ordering (source-confirmed) — preserve, do not weaken, in CRM-P6** |

## Confirmed order foundation (REQ-CRM-15, REVISED second round — explicit acceptance, not auto-primary)

| ID | Title | Proposed acceptance criteria | Status | Depends on |
|---|---|---|---|---|
| REQ-CRM-15.1 | `SalesOrder` model, created on explicit acceptance (not auto-primary) | Marking Won requires explicitly identifying the accepted quotation revision(s) — never inferred from `isPrimary` alone; `SalesOrder` created from that explicit acceptance, may reference more than one accepted snapshot for independent-scope cases (§9.5) | NOT_STARTED | REQ-CRM-11.2 |
| REQ-CRM-15.2 | Duplicate-confirmation prevention | A retried "mark Won" action does not create a second `SalesOrder` | NOT_STARTED | REQ-CRM-15.1 |
| REQ-CRM-15.3 | No fabricated confirmed values | `SalesOrder` figures are derived/read-only from the referenced snapshot, never independently entered | NOT_STARTED | REQ-CRM-15.1 |
| REQ-CRM-15.4 | Confirmed order ≠ invoiced revenue ≠ payment received | `SalesOrder` carries no revenue-recognition or payment-received field; those remain future Finance-tier objects | NOT_STARTED (boundary decision, not an implementation task) | REQ-ERP-06 |
| REQ-CRM-15.5 | Future partial acceptance / split orders — structural accommodation only (new, second round) | CRM-tier schema avoids baking in "exactly one SalesOrder per Order" as an assumption in other tables' foreign keys, so relaxing it later is additive, not a redesign | NOT_STARTED (design constraint, not a feature) | REQ-CRM-15.1 |

## Remaining requirement coverage (REQ-CRM-16.x, new, second correction round)

| ID | Title | Proposed acceptance criteria | Status | Depends on |
|---|---|---|---|---|
| REQ-CRM-16.1 | Company website and industry fields | Company core record carries `website` and a configurable `industry` classification | NOT_STARTED | REQ-CRM-01.1 |
| REQ-CRM-16.2 | Customer relationship classification | Configurable classification independent of archive status | NOT_STARTED | REQ-CRM-01.1 |
| REQ-CRM-16.3 | Tax-registration verification metadata | Each registration carries verification status/verifier/timestamp, non-gating | NOT_STARTED | REQ-CRM-01.5 |
| REQ-CRM-16.4 | Duplicate detection without mandatory tax number | Detection runs on name/address regardless of whether a tax number exists; tax number only improves confidence when present | NOT_STARTED | REQ-CRM-01.12 (revised) |
| REQ-CRM-16.5 | Company archive with active opportunities | Archiving does not cascade or block on existing Orders; blocks only new-Order creation against an archived Company | NOT_STARTED | REQ-CRM-01.8 |
| REQ-CRM-16.6 | Manual enquiry intake | Staff can create an `EnquiryInboxItem` directly, same model/flow as public submission | NOT_STARTED | REQ-CRM-05.1 |
| REQ-CRM-16.7 | Enquiry ownership and statuses | `EnquiryInboxItem` has assignable owner and configurable status | NOT_STARTED | REQ-CRM-05.1 |
| REQ-CRM-16.8 | Orders search/filtering (Company-aware) | Orders list filterable by Company/branch/owner/status/category | NOT_STARTED | REQ-CRM-06.1, REQ-CRM-01.1 |
| REQ-CRM-16.9 | Orders DataTable | List view built on the existing installed-but-unused TanStack Table dependency | NOT_STARTED | REQ-CRM-16.8 |
| REQ-CRM-16.10 | Orders Kanban view | Status-column board on existing `Lead.status` data, presentation-layer only | NOT_STARTED | REQ-CRM-06.1 |
| REQ-CRM-16.11 | Company 360 | = REQ-CRM-14, cross-referenced, not duplicated | NOT_STARTED | REQ-CRM-14 |
| REQ-CRM-16.12 | Masters Company-awareness | Product catalog remains entity-scoped; gains Company visibility only via Order linkage, no catalog redesign | NOT_STARTED | REQ-CRM-06.1 |
| REQ-CRM-16.13 | Users and Access frontend | Existing backend-accepted capability gains a frontend (no new CRM-specific backend design) | NOT_STARTED | IMPLEMENTATION_STATUS_REGISTER.md Section B |

## Customer 360 / Company-centric reporting (REQ-CRM-14 — unchanged from prior version)

Retained unchanged: depends on REQ-CRM-01.1, REQ-CRM-06.1, and (soft)
REQ-CRM-08/REQ-CRM-15 being settled. No further decomposition this
round, since its own dependencies are still NOT_STARTED.

## Future ERP scope (module granularity, unchanged from prior version)

REQ-ERP-01..09 retained exactly as the prior version recorded them, each
with its existing module-level scope/dependency note, plus — per the
correction's explicit allowance — a recorded **mandatory detailed
discovery gate**: no REQ-ERP-* module may begin implementation without
its own dedicated discovery pass producing a decomposition equivalent in
detail to the REQ-CRM-*.x rows above, not implemented from the module-
level row alone.

## Carried-forward risks (unchanged)

P0-R01 (now tracked for resolution via REQ-SEC-01..03, not independently
"unresolved" — the correction is that it is now a scheduled prerequisite,
not a dropped item), P0-R04 (same, via REQ-SEC-03), P0-R05 (multi-
currency reporting, unresolved, now also related to REQ-CRM-11.4's open
policy decision).

## Gaps still open after this correction round

1. §5.2's category-count ambiguity (3 vs 5 top-level categories) —
   flagged, not resolved.
2. §7.1/§9.1's multi-quotation pipeline-value policy — flagged, not
   resolved.
3. FUTURE_MODULES.md's P1/P2 items remain at module granularity, each now
   carrying an explicit "mandatory detailed discovery gate before
   implementation" note, per the correction's explicit allowance to leave
   them at that level for now.

# CRM-P0-DB — Entity Configuration and Clean Database Foundation: Phase-Start Plan

**Status: READ-ONLY PLANNING. No implementation authorized by this document.** Prepared per
the owner's "CRM-P0-SEC Independent Acceptance and Local Checkpoint Authorization" instruction
(2026-12-12), section 6, which explicitly authorizes read-only phase-start planning only (see
that section's own list of what is and is not authorized). This plan does not re-run CRM-01's
architecture discovery; it synthesizes what CRM_TARGET_ARCHITECTURE.md,
REQUIREMENTS_TRACEABILITY_MATRIX.md, MASTER_DEVELOPMENT_ROADMAP.md, and
DATABASE_INITIALIZATION_STRATEGY.md already resolved, and identifies what remains to decide or
inspect before implementation could begin.

## 1. Existing Prisma models and migration history

Current `apps/api/prisma/schema.prisma` models: `Session`, `Entity`, `EntityCountry`,
`UserEntityAccess`, `UserModuleGrant`, `User`, `Lead`, `NumberSequence`, `LeadOpen`, `Activity`,
`LeadDocument`, `Product`, `EditAuditLog`, `Quotation`, `QuotationLineItem`,
`QuotationRevisionSnapshot`, `QuotationWizardLayout`, `ReminderDigestSend`. No `Company`,
`Branch`, `Contact`, `EnquiryInboxItem`, or `CompanyAuditLog` model exists yet.

**Migration history finding (inspected, not assumed): there is no Prisma migration history at
all.** `apps/api/prisma/` contains only `schema.prisma` and the SQLite database files
(`dev.local.sqlite` + its `-shm`/`-wal` sidecars, and a separate `security.test.sqlite`) — no
`migrations/` directory. The schema has evidently been applied via `prisma db push`
(schema-sync), not `prisma migrate`, throughout this project's history. **This is itself a
CRM-P0-DB planning input, not a defect to fix in passing:** introducing `Company`/`Branch`/
`Contact` is the first schema change substantial enough to warrant starting a real migration
history (per DATABASE_INITIALIZATION_STRATEGY.md §3, "Version-controlled schema changes
(future, not performed now)" — that "future" is this phase). Whether CRM-P0-DB establishes
`prisma migrate` from this point forward, or continues `db push` for local development and
defers real migrations to a later production-readiness phase, is an owner decision (see §17).

## 2. Target logical data architecture

Authoritative source: `docs/02-architecture/CRM_TARGET_ARCHITECTURE.md` §3 (Company Master,
full logical model — core fields, addresses/facilities, tax/legal registrations, contacts,
compliance records, archive/restore/ownership/duplicate-detection/search) and §7 (multiple
independent quotations per Order, merged into CRM-P6). This phase does not re-derive that
model; it designs the **schema and migration path** for it. Not yet decided, and explicitly
owner-level per CRM_TARGET_ARCHITECTURE.md's own "four open decisions" (§ references in that
document, not restated here): the exact Branch-vs-Company-address relationship shape, and the
Enquiry Inbox's own schema timing relative to Company (REQ-CRM-05.x is NOT_STARTED and depends
on REQ-CRM-01.1 landing first).

## 3. Required Company association for qualified opportunities

Per CRM_TARGET_ARCHITECTURE.md §4.2 and REQUIREMENTS_TRACEABILITY_MATRIX.md's REQ-CRM-05.3:
qualifying a public enquiry (or any new Order/Lead going forward) into a working business
record must require a valid Company (and Branch, where applicable) association — enforced at
the database level (a required, non-nullable foreign key from the qualified-Order table to
Company) and at the application level (REQ-CRM-05.4: qualification is transactional — it
either fully creates the Order with its Company link, or leaves the source inbox item
untouched on any failure). This phase designs that constraint's exact schema shape; it does
not implement the qualification flow itself (REQ-CRM-05.x is scheduled later, dependent on
REQ-CRM-01.1).

## 4. Separate company masters per Testron entity

Per CRM_TARGET_ARCHITECTURE.md §3.1 and REQ-CRM-01.1's acceptance criterion ("Creating a
Company requires a valid `entityId`"): `Company` is entity-scoped the same way `Lead` and
`Quotation` already are — one Company row belongs to exactly one Testron entity (UAE or
India), mirroring the existing `Entity`/`UserEntityAccess` isolation model this project already
enforces via `requireEntity` and `authorizeMutation`'s entity-grant resolution. A company that
does business with both entities is represented as two separate Company rows (optionally
linked via REQ-CRM-01.2's `parentCompanyId` corporate-group hierarchy), not one cross-entity
row — consistent with this project's standing multi-entity isolation principle and with
CRM-P0-SEC's own accepted architecture (ENTITY_SECURITY_FOUNDATION.md's mandatory standard,
item 5: "entity activation and membership checks").

## 5. Entity ownership and cross-entity relationship constraints

`Company.entityId` would be required and immutable after creation (REQ-CRM-01.1's acceptance
criterion), matching `Lead.entityId`'s existing immutability. `Company.ownerId` (REQ-CRM-01.11)
follows the existing `Lead.ownerId` pattern — an assignable user, re-validated at
transaction-write time via the same `authorizeOwnerCandidate`-style check CRM-P0-SEC already
established for Leads (ENTITY_SECURITY_FOUNDATION.md's `POST /api/leads`/`PATCH /api/leads/:id`
rows). Cross-entity relationship constraints to design explicitly in CRM-P0-DB: whether
`parentCompanyId` (REQ-CRM-01.2) may point to a Company in a *different* entity (a real
corporate group can span both UAE and India) — if so, read access to a linked parent/child
Company in the other entity needs its own explicit authorization rule, distinct from ordinary
same-entity access; this is a genuine open design question for this phase, not yet resolved by
CRM_TARGET_ARCHITECTURE.md's current text (flagged for owner decision, §17 below).

## 6. Required one-to-many quotation relationships

Already resolved in direction, scheduled in timing: REQ-CRM-11.1 — "the one-to-many
`Lead → Quotation` relationship is designed in CRM-P0-DB, built in CRM-P6"
(MASTER_DEVELOPMENT_ROADMAP.md, CRM_TARGET_ARCHITECTURE.md §7.2's proposed technical design).
Current schema: `Quotation.leadId` is a required foreign key, and `revision: Int` increments
per lead — meaning today's schema is already shaped as "many Quotation rows per Lead," but the
application layer currently treats them as a single linear revision chain (one "current"
quotation per lead at a time, via `createQuotationRevision`), not independent parallel
quotations. CRM-P0-DB's job is the schema-design half only: what additional field(s)
distinguish independent quotation "lines" from revisions of the same line (REQ-CRM-11.4's
pipeline/reporting policy, already RESOLVED in CRM_TARGET_ARCHITECTURE.md §7.4, assumes this
schema distinction exists) — the CRM-P6 phase builds the application logic on top of it.

## 7. Immutable internal IDs and configurable reference numbering

Every existing core model (`Lead`, `Quotation`, `User`, `Entity`) already follows the pattern
of an immutable internal `Int` primary key plus a separate, human-facing, configurable
reference string (`Lead.leadNumber`, `Quotation.quotationNumber`, both reserved via
`NumberSequence`/`reserveLeadNumber`-style helpers, entity-scoped). `Company` and any new
model this phase designs would follow the same pattern: immutable `id Int @id @default(autoincrement())`
for every internal/foreign-key reference, and a separate, versionable "Company numbering
scheme" (referenced but not yet fully specified in MASTER_DEVELOPMENT_ROADMAP.md's CRM-P0-DB
section) for the human-facing code — entity-scoped, reusing the existing `NumberSequence`
model's pattern rather than inventing a new numbering mechanism.

## 8. Entity configuration and required master records

REQ-ENT-01, 03, 04, 05, 08, 09 (entity currency, tax defaults, timezone, financial year,
entity-access-grant revocation route, entity-config audit history) are all disposed into this
phase's "master-configuration" and "secure-provisioning" steps per
MASTER_DEVELOPMENT_ROADMAP.md's CRM-P0-DB disposition table (already decided, not re-opened
here). This phase's own master-record design must specify: which of these become actual new
`Entity` columns (today's `Entity` model has only `id`, `code`, `name`, `active` plus the
`EntityCountry` join) vs. a separate `EntityConfig`-style table, and whether configuration
changes get their own audit log (REQ-ENT-09, explicitly bundled with REQ-CRM-01.9's
`CompanyAuditLog` pattern — "same mechanism, different target," already decided).

## 9. Separate clean development database strategy

DATABASE_INITIALIZATION_STRATEGY.md §2 ("Separate databases, by purpose") and §11 ("New
isolated development and security-test environments") already establish the target: a clean
development database, seeded with synthetic fixtures only, distinct from any historical data.
**Explicitly re-confirmed by this instruction's own restriction (brief §6, "The old application,
database and document files must be preserved separately" and "Do not preserve nullable
relationships solely to accommodate historical business records that will not be migrated" —
the owner has already approved no historical business-data migration):** CRM-P0-DB's clean-DB
strategy is a fresh schema applied to a fresh SQLite file (or fresh `dev.local.sqlite` after the
current one is archived, per §12 below), not a migration of `dev.local.sqlite`'s existing rows
(currently User 2 / Lead 16 / Quotation 4 / LeadDocument 2 / Activity 10 — all synthetic
security-test/demo fixtures already, not real business records) into the new Company-aware
schema.

## 10. Isolated security-test database strategy

Already in place and unaffected by this planning: `vitest.security.config.ts` points at its
own, fully separate `DATABASE_URL` (a temp SQLite file distinct from both
`dev.local.sqlite` and `security.test.sqlite`), confirmed throughout CRM-P0-SEC's three
correction rounds to never touch the development database. CRM-P0-DB's own implementation
(when separately authorized) would extend this same isolated-test-database mechanism to seed
the new Company/Branch/Contact fixtures the strengthened and new security tests will need —
no new isolation mechanism required, reuse the existing one.

## 11. Secure initialization and synthetic test fixtures

DATABASE_INITIALIZATION_STRATEGY.md §4 (initial entities and master configuration), §5 (secure
user/permission provisioning), §7 (synthetic test records, current state). This phase's
implementation (once authorized) would extend `security-tests/fixtures/seedSecurityTestData.ts`'s
existing synthetic-fixture pattern (already used for every CRM-P0-SEC test) to cover Company/
Branch/Contact — no real company names, addresses, or tax IDs; same fictional-but-structurally-
valid convention already used for every existing fixture (`"Security-test fixture company"`
etc.).

## 12. Historical database preservation

Per the brief's explicit instruction ("The old application, database and document files must
be preserved separately") and DATABASE_INITIALIZATION_STRATEGY.md §1 ("Legacy database
preservation," already established): the current `dev.local.sqlite` (and its uploaded document
files under the existing upload root) must be archived — copied aside, read-only, before any
CRM-P0-DB schema change touches the live development database — not deleted, not silently
overwritten by a fresh `db push`. This phase's implementation would need an explicit,
named archive step (e.g. a dated copy under a clearly-labeled "legacy" path) as its first
action, before any schema or data change, with that archive's location recorded in
SESSION_HANDOVER.md.

## 13. Backup and rollback strategy

DATABASE_INITIALIZATION_STRATEGY.md §9 (current backup/restore state) and §10 ("Future cutover
and rollback," already revised in the second CRM-01 correction round) are the authoritative
source. For CRM-P0-DB specifically: because there is no Prisma migration history (§1 above),
"rollback" for this phase's own schema change means restoring the archived pre-change SQLite
file (§12), not reversing a migration — until/unless this phase also establishes real
`prisma migrate` history, in which case `prisma migrate` rollback semantics would additionally
apply going forward. This distinction should be made explicit in this phase's own
implementation plan, not assumed.

## 14. Impact on existing API and authorization helpers

CRM-P0-SEC's accepted helpers (`authorizeMutation`, `authorizeGlobalMutation`,
`authorizeLeadTarget`/`authorizeQuotationTarget`/`authorizeProductTarget`,
`mutationAuthorization.ts`) are designed to extend to a new entity-scoped resource via a new
sibling `authorizeCompanyTarget`-style helper, following the exact same pattern — re-load the
target Company inside the transaction, verify its `entityId` against the fresh, transaction-
resolved entity grant. No existing helper requires modification; CRM-P0-DB's schema design
should confirm `Company` carries `entityId` as a directly-queryable column (not nested through
another join) so this pattern applies without added complexity. `loadIssuableEntities`/
`userMayIssueFromEntity` (userPermissions.ts) are quotation-specific and would not need
extension for Company itself, unless a future requirement ties company creation to
issuing-entity eligibility (not currently specified).

## 15. Regression test adaptation strategy

Existing `entityIsolation.test.ts` (currently 136 cases) is organized by describe blocks per
route/resource; CRM-P0-DB's own later implementation would add new describe blocks for Company
CRUD and its authorization boundary, following the same request-entry / service-level /
deterministic-concurrency evidence distinctions this phase's own CRM-P0-SEC correction rounds
established and insisted on labeling accurately. No existing test should need to change for
CRM-P0-DB's schema-only work; test changes belong to the later CRM-P1 (Company Master write
path) implementation phase, gated on both CRM-P0-SEC and CRM-P0-DB per
MASTER_DEVELOPMENT_ROADMAP.md.

## 16. Requirement-level acceptance criteria

Already specified, not invented here: REQUIREMENTS_TRACEABILITY_MATRIX.md's "Company Master
(REQ-CRM-01, decomposed)" table (REQ-CRM-01.1 through REQ-CRM-01.13, all currently
NOT_STARTED) gives per-requirement acceptance criteria. CRM-P0-DB's own phase-acceptance table
(PHASE_ACCEPTANCE_MATRIX.md's 26-point gate, filled in only once this phase's actual
implementation is complete and independently reviewed — not pre-filled here, per that
document's own "do not mark an untested requirement as passed" rule, the same principle applied
throughout CRM-P0-SEC's checkpoint note) would need to demonstrate: schema applied cleanly to a
fresh database; synthetic fixtures seed without error; the new `authorizeCompanyTarget`-style
helper is covered by the same request-entry/service-level/concurrency-evidence test pattern;
and REQ-ENT-01/03/04/05/08/09's master-configuration disposition is actually implemented, not
merely designed.

## 17. Remaining owner decisions, genuinely required before CRM-P0-DB implementation begins

1. **Migration strategy**: establish real `prisma migrate` history starting with this schema
   change, or continue `db push` for local development and defer migration history to a later,
   separately-authorized production-readiness phase? (§1 above — a genuine, not rhetorical,
   choice; this plan does not recommend one without the owner's input on production timeline.)
2. **Cross-entity `parentCompanyId` read access** (§5 above): does a corporate-group parent/
   child link spanning both UAE and India entities get its own explicit cross-entity
   authorization rule, or is cross-entity `Company` linkage out of scope for the initial
   CRM-P0-DB/CRM-P1 build (deferred to a later phase)?
3. **Entity-configuration storage shape** (§8 above): new `Entity` columns, or a separate
   `EntityConfig` table — affects how REQ-ENT-01/03/04/05 are actually implemented, not just
   disposed.
4. **Company numbering scheme's exact format** (§7 above) — referenced in
   MASTER_DEVELOPMENT_ROADMAP.md but not yet given a concrete pattern (c.f. `Lead.leadNumber`'s
   existing `TE-...` format) — needs an owner-approved format before implementation, not
   invented unilaterally.
5. **Archive location and retention policy for the legacy database/documents** (§12 above) —
   where the archived copy lives, and for how long, is an operational decision, not a technical
   one, and this plan does not presume it.

None of the above is resolved by this document; each is named here precisely so CRM-P0-DB's
own implementation authorization (when separately granted) can address them explicitly rather
than defaulting silently.

## What this plan does not authorize

Per the owner's own instruction: no Prisma schema change, no database migration, no database
initialization/reset/reseed, no business-data import, no Company Master implementation, no new
dependency, no production or GCP access, no production deployment. This document is read-only
planning, stopped here pending the owner's own separate, explicit implementation authorization
for CRM-P0-DB.

# Master Development Roadmap — CRM-01 Stage E (Revised per Independent Review)

## Current sequence | 19 December 2026

Resume from [SESSION_HANDOVER.md](SESSION_HANDOVER.md). DB-C07C-A5-D1 design requires owner direction, followed by approved A5 implementation and focused disposable tests, then A6 integrated acceptance. Separately authorize real administrator provisioning, independent verification and startup/login acceptance. Review sensitive exclusions before owner-approved Git consolidation.

Preserve DB-C08, DB-D and CRM-P phase identifiers and dependencies below. After foundation gates and consolidation, CRM-FLOW-01 is the first frontend workflow across applicable CRM phases, from lead creation through quotation readiness. Map actual screens, permissions, APIs and gaps with the owner. Require workflow acceptance before Quotation expansion, then Business.

> **DB-C07B | CLOSED — ACCEPTED | 15 December 2026** Integrated regression 618/618. Both permanent verification commands exited 0. All grants closed on DEV-CRM-LOCAL. DB-C07C requires separate owner approval. [H5 record and DB-C07C proposal](DB_C07B_H2C_RUNBOOK.md)

Status: PROPOSED sequencing only. Nothing below is scheduled or approved
for implementation. Revised to insert the entity-security prerequisite,
correct the CRM phase sequence per the corrected Company/Enquiry/Order/
Document/Quotation/Confirmed-Order architecture, and schedule
administrative/master functionality wherever it is a real prerequisite,
per the correction's explicit list.

## Already complete (reference only — unchanged)

Application foundation through FE-DS.4 (REQ-FOUND-01..08) ACCEPTED for
continued local development as of checkpoint `2524e9c`.

## Phase CRM-P0-SEC — Entity Security Foundation (NEW, mandatory prerequisite)

**Requirements:** REQ-SEC-01, REQ-SEC-02, REQ-SEC-03.
**Why first:** per the correction's explicit instruction, P0-R01 must be
resolved *before* any Company Master write operation — this phase is
inserted ahead of CRM-P1 for that reason specifically, not as a general
reordering.
**Depends on:** nothing new — read-only entity-isolation patterns already
in production use are unaffected and continue unchanged.
**Blocks:** CRM-P1's write path (not its schema/read-path groundwork).

**Status (2026-12-12): ACCEPTED for a local development checkpoint** — not production
deployment approval, not unrestricted security certification, and not a 26-point ACCEPTED
determination under PHASE_ACCEPTANCE_MATRIX.md's own template (see that document's CRM-P0-SEC
checkpoint note for the distinction). Committed to `master` as a single local checkpoint on
`9235cf4`. REQ-SEC-01/02 remain PLANNED (unchanged — this phase's accepted scope was REQ-SEC-03's
transaction-scoped re-check pattern, not the request-bound explicit-entity architecture or
object-level authorization requirements, which were separately addressed in earlier sprints,
not by this phase); REQ-SEC-03 itself is PARTIALLY ADDRESSED, not ACCEPTED (see
REQUIREMENTS_TRACEABILITY_MATRIX.md). CRM-P0-DB below may now proceed to read-only phase-start
planning on this basis, but CRM-P1's write path remains blocked on CRM-P0-SEC's full
REQ-SEC-01..03 acceptance, not merely this checkpoint.

## Phase CRM-P0-DB — Entity Configuration and Database Prerequisite (NEW, second correction round)

**Requirements:** target schema relationships for Company/Order/
Quotation (one-to-many from the outset, per the merged CRM-P6/P7
decision below — see "Multiple quotations" note), required-company-
association constraint design (database + application level, per
CRM_TARGET_ARCHITECTURE.md §1 revised), entity-level ownership,
referential integrity rules, the company numbering scheme (§ below),
master-data initialization (DATABASE_INITIALIZATION_STRATEGY.md §4),
new isolated dev/test environments with synthetic fixtures
(DATABASE_INITIALIZATION_STRATEGY.md §11), secure user/permission
provisioning (§5), backup/restoration strategy (§9/§10 revised).
**Disposition of REQ-ENT-01..09 (per correction §3's explicit
instruction — none left undisposed):**

| ID | Disposition |
|---|---|
| REQ-ENT-01 (entity currency) | DEFERRED to this phase's master-configuration step; not implemented in CRM-P0-DB itself unless the owner separately approves — recorded as in-scope-for-consideration, not silently dropped |
| REQ-ENT-02 (entity numbering) | **Superseded in part** by the new Company/Order/Opportunity numbering scheme (§ below), which is entity-specific by design; `Lead`'s own numbering is unchanged (quotation numbering stays as-is per correction §4) |
| REQ-ENT-03 (entity tax defaults) | DEFERRED to this phase's master-configuration step, same disposition as REQ-ENT-01 |
| REQ-ENT-04 (entity timezone) | DEFERRED, same disposition |
| REQ-ENT-05 (entity financial year) | DEFERRED, same disposition |
| REQ-ENT-06 (multi-tab entity isolation = P0-R01) | Addressed by CRM-P0-SEC (REQ-SEC-01..03), not this phase |
| REQ-ENT-07 (combined last-admin pair protection) | Already resolved under REQ-FOUND-03 (P0-003); no further disposition needed |
| REQ-ENT-08 (entity-access grant revocation route) | DEFERRED to this phase's secure-provisioning step |
| REQ-ENT-09 (entity-config audit history) | DEFERRED to this phase's master-configuration step, bundled with REQ-CRM-01.9's `CompanyAuditLog` pattern (same mechanism, different target) |

**Depends on:** CRM-P0-SEC must be ACCEPTED before this phase's own write
operations (schema/config writes are themselves entity-scoped
operations under the revised REQ-SEC-01 scope, §3.1 of
ENTITY_SECURITY_FOUNDATION.md) — read-only schema design work may
proceed in parallel.

**Status (2026-12-12): IN_PROGRESS, sub-divided into DB-A through DB-D per the owner's DB-C
implementation authorization — this is NOT a 26-point CRM-P0-DB ACCEPTED determination; see
PHASE_ACCEPTANCE_MATRIX.md's CRM-P0-DB entry for the distinction between a local-development
checkpoint and final phase acceptance.**

| Work package | Status | Note |
|---|---|---|
| DB-A — Authoritative fresh database definition, initial schema | Core architecture accepted for continued local development | Not a standalone 26-point acceptance |
| DB-B — Entity configuration + numbering engine foundation | Core foundation accepted for continued local development; targeted security/integrity closure assigned to DB-C00 | Not a standalone 26-point acceptance |
| DB-C00 — Targeted Foundation Closure | ACCEPTED for continued local development (core implementation) | Mandatory Masters authorization, self-transacting configuration/numbering saves, `NumberingAllocation` composite FK, isolated test databases (including a fresh, disposable per-run database for the security suite) — see SESSION_HANDOVER.md and CRM_P0_DB_C00_COMPLETION_REPORT.md |
| **DB-C01 — Authoritative fresh database definition (final)** | **IMPLEMENTED, NOT COMMITTED, REVIEW_PENDING** | Single authoritative `prisma/sql/initial_create.sql` (generated from Prisma 6.19.3 + custom constraints), `create_database.sh` adapted to consume it directly (retiring the former db-push-plus-separate-SQL path), a schema fingerprint tool proving two disposable databases match and detecting deliberate drift, `NumberingAllocation` append-only triggers, and a numbering integer-range fix (`MAX_PADDING` 10→9, guarding against an Int32 overflow in the `currentValue`/`sequenceValue` fields) — see SESSION_HANDOVER.md's DB-C01 entry |
| **DB-C02 — Database and storage environment protection** | **IMPLEMENTED, NOT COMMITTED, REVIEW_PENDING** | Environment registry (`environmentRegistry.cjs`), fail-closed path/filesystem-identity guard (`databasePathGuard.ts`), every dev/test write path PRAGMA-identity-checked, atomic race-free database creation, safe failure/interrupt handling, obsolete `ALLOW_PRESERVED_DEV_DB_WRITE` override and dead `prisma/seed.ts` reference retired — see SESSION_HANDOVER.md's DB-C02.1–.8 entries and IMPLEMENTATION_STATUS_REGISTER.md's DB-C02 section |
| **DB-C03 — Fail-closed application startup** | **COMPLETE, NOT COMMITTED, REVIEW_PENDING** | Startup database gate wired as the first startup operation, in-memory schema-fingerprint verification, legacy boot-migrator retirement, automatic entity-seeding removal, environment-scoped session-cookie isolation, loopback-only HOST enforcement, persisted real-process tests, shared-singleton FK/identity verification — see SESSION_HANDOVER.md's "DB-C03 Targeted Final Closure" entry and IMPLEMENTATION_STATUS_REGISTER.md's matching section |
| **DB-C04 — Unified disposable testing lifecycle** | **NOT COMMITTED, REVIEW_PENDING — all 5 suites integrated (final STATIC/RUN_SCOPED architecture); independent-source-review targeted corrections complete (2026-12-13)** | Common run-owned manager built, hardened, and fully verified (`npm run test:dbc04`, 58 tests). Security, DB-B, DB-C00, DB-C01, and DB-C03 (via run-scoped `H-RUNSCOPED`/`dbc03startup`) all run through it, each with their old fixed-name recreate scripts retired. A direct independent-source-review execution of the authorization functions (2026-12-13) found and fixed two critical defects the prior narrative-evidence closure had missed — abandoned runs retained authorization (no owner-liveness check existed at all; fixed with an OS-queried process-start-time check defeating PID reuse) and filesystem aliases bypassed run-scoped authorization (no alias protection existed on that path; fixed with a corrected, shared hard-link/symlink guard) — plus three further hardenings: atomic no-clobber database publication, registry-cross-checked cleanup, retirement of a stale writable registry entry for environment C, and transport-level SMTP enforcement inside `sendMail()` itself. Fresh regression: 381 backend + 100 frontend = 481, all passing; genuine `tsc --noEmit` exit-code evidence from each project's own directory; checksums for every preserved/protected database verified byte-identical before and after — see SESSION_HANDOVER.md's and IMPLEMENTATION_STATUS_REGISTER.md's matching entries |
| **DB-C05 — Clean system configuration initialization** | **IMPLEMENTED, NOT COMMITTED, REVIEW_PENDING** | `configurationInitializer.ts` — explicit, version-controlled configuration-initialization operation, separate from schema creation/ordinary startup/administrator provisioning/test fixtures; reuses the existing DB-C03/DB-C04 run-owned + capability-token authorization and schema-fingerprint verification unchanged; writes India/UAE entity defaults (code/currency/timezone), reuses the already-existing `seedApprovedRequirementTaxonomy()` (requirement categories + 5 questionnaire masters, unmodified), and initializes (never allocates) the 8 approved continuous-numbering configurations. Create-only/idempotent throughout; never invoked by ordinary startup (test-asserted); zero business-data/administrator-account verification passes. 19 new DB-C05 tests, full regression 404 backend passing — see SESSION_HANDOVER.md's DB-C05 entry. DB-C06 (administrator provisioning) and DB-C07 (permanent database) remain explicitly out of scope and NOT started. |
| **DB-C06 — Secure administrator provisioning** | **IMPLEMENTED, NOT COMMITTED, REVIEW_PENDING** | `administratorProvisioning.ts` — explicit, version-controlled provisioning operation (separate from schema creation/DB-C05/ordinary startup/test fixtures/admin-led user management); reuses the existing DB-C03/DB-C04/DB-C05 run-owned + capability-token authorization and schema-fingerprint verification unchanged, plus a new required-configuration check (India/UAE entities + `EntityConfiguration`, DB-C05 must have run first); reuses existing `bcryptjs` hashing and the existing `super_admin` role unchanged; grants explicit `UserEntityAccess` for india+uae by entity code (not `grantAllEntityAccess()`, which would grant any future entity); one new additive Prisma model (`AdministratorProvisioningAuditLog`); an interactive hidden-password CLI (`provision-administrator.cjs`, no new dependency) for this phase's run-owned disposable databases only, designed for DB-C07 to extend (not bypass) later; historical `seed-local-dev.ts` bootstrap permanently disabled. 15 new DB-C06 tests (including a real login through the app with synthetic credentials), full regression 419 backend passing — see SESSION_HANDOVER.md's DB-C06 entry. DB-C07 (permanent database, real owner credential collection) remains explicitly out of scope and NOT started. |
| DB-C07B - Permanent development database cutover | CLOSED — ACCEPTED | [H5 record and DB-C07C proposal](DB_C07B_H2C_RUNBOOK.md) |
| DB-C07C - Initial administrator | PENDING OWNER APPROVAL | Provisioning and startup separately gated |
| DB-C08 — Archive, recovery and final verification | PLANNED | Not started |
| DB-D | PLANNED | Not started; scope not yet detailed |

This execution sequence (DB-C00 through DB-C08, preceded by DB-A/DB-B) is the owner-approved
subdivision from the DB-C implementation authorization; it is not renumbered or replaced here,
and no CRM-P-phase dependency on CRM-P0-DB may be treated as satisfied until the relevant DB-C0x
items above are themselves ACCEPTED.

## Phase CRM-P1 — Company Master (schema + read path; write path gated by CRM-P0-SEC, config gated by CRM-P0-DB)

**Requirements:** REQ-CRM-01.1 through REQ-CRM-01.13, now including
REQ-CRM-01.14 (company numbering, see § below).
**Sequencing note (revised again, second correction round):** schema
definition and read-only listing/search may proceed in parallel with
CRM-P0-SEC/CRM-P0-DB; **no Company create/update/archive endpoint may be
implemented or enabled until both CRM-P0-SEC and CRM-P0-DB are
accepted.**
**Depends on:** CRM-P0-SEC (writes), CRM-P0-DB (schema/numbering
foundation).

### Company numbering (new, second correction round)

Per the correction: permanent internal database identifiers (unchanged
from the prior version, §3.1 of CRM_TARGET_ARCHITECTURE.md) **plus** a
configurable, entity-specific, human-readable numbering sequence.
Suggested defaults (configurable, not hardcoded):

| Record type | Example format |
|---|---|
| Company | `TE-IN-CMP-000001` / `TE-UAE-CMP-000001` |
| Enquiry (inbox item) | `TE-IN-ENQ-000001` / `TE-UAE-ENQ-000001` |
| Opportunity (Order) | `TE-IN-OPP-000001` / `TE-UAE-OPP-000001` |
| Sales Order (confirmed) | `TE-IN-SO-000001` / `TE-UAE-SO-000001` |

An assigned reference number remains stable after a later numbering-
configuration change (i.e. changing the configured format going forward
does not renumber already-issued records). **Existing quotation
numbering (`TE-QTN-<lead-core>-<revision>`) is explicitly unchanged** —
no change to it is proposed or approved here; a change would need its
own separate, justified proposal per the correction's explicit
instruction.

## Phase CRM-P2 — Enquiry Inbox

**Requirements:** REQ-CRM-05.1 through REQ-CRM-05.6.
**Revised:** the public-enquiry-route decision is no longer an open
blocker (resolved: all new enquiries enter the inbox, no bypass). This
phase can now be fully scoped.
**Depends on:** CRM-P1 (company/branch must exist for the assignment
gate), CRM-P0-SEC (inbox qualification is itself a write).

## Phase CRM-P3 — Orders (Leads) Company Linkage, Structured Requirements, UI Rename

**Requirements:** REQ-CRM-06.1, REQ-CRM-07.1, REQ-CRM-07.2.
**Unchanged in substance from the prior roadmap:** this remains FE-0.3B's
expanded scope, not a separate sprint.
**Depends on:** CRM-P1, CRM-P0-SEC.

## Phase CRM-P4 — Mandatory Document Management

**Requirements:** REQ-CRM-08.1 through REQ-CRM-08.5.
**Depends on:** CRM-P3 (structured requirements must exist to attach
document mappings to).

## Phase CRM-P5 — Orders Workspace (activities, reminders, follow-ups wired to Company-linked Orders)

**Requirements:** existing Activity/FollowUp functionality, re-pointed at
Company-linked Orders; no new REQ-CRM ID.
**Depends on:** CRM-P3, CRM-P4.

## Phase CRM-P6 — Quotations and Revisions, Built Against the One-to-Many Target Relationship (REVISED — merged with the former CRM-P7)

**Requirements:** REQ-CRM-11.1 through REQ-CRM-11.4 (the full
multiple-independent-quotations design), REQ-CRM-13 (company-info
refresh on draft), REQ-CRM-12.1 (released-PDF delete-protection,
**moved earlier into this phase** — see the dedicated note below).

**Correction applied (merging the former CRM-P6/P7 split):** REQ-CRM-11
is an **already owner-approved business requirement** (not a decision
pending), so building a single-quotation implementation first and then
restructuring it into one-to-many in a second, avoidable phase would be
rework against a requirement already settled. The *schema* for the
one-to-many `Lead → Quotation` relationship is designed during **CRM-P0-DB**
(above), so that when this phase actually builds the Quotations feature,
it is built against the correct target relationship **from its first
implementation**, not retrofitted. **This does not change the
implementation-authorization gate**: actually building this phase still
requires its own separate authorization, exactly as REQ-CRM-11 already
specified — what changes is that there is no longer a planned
intermediate single-quotation phase to later tear up.

**REQ-CRM-12.1 moved earlier (per correction §8 — do not wait for the
Sales Order phase):** the released-quotation-PDF delete-protection fix
is scheduled as part of **this** phase, before any new quotation-release
functionality ships, not deferred to CRM-P8. See
CRM_TARGET_ARCHITECTURE.md §8 (revised) for the expanded protection scope
(delete/overwrite/replacement paths, original-artifact downloads,
referenced technical-document versions, generation-success-before-
reporting-issued, and the artifact's association with the specific
quotation+revision rather than `leadId`+revision number alone).

**Depends on:** CRM-P3, CRM-P4, CRM-P0-DB (for the one-to-many schema).

## Phase CRM-P8 — Confirmed Order (SalesOrder) Foundation

**Requirements:** REQ-CRM-15.1 through REQ-CRM-15.4.
**Depends on:** CRM-P6 (the merged quotations phase — REQ-CRM-15.1 is
designed to identify the explicitly accepted commercial revision(s)
among potentially several independent quotations, per
CRM_TARGET_ARCHITECTURE.md §9, revised).

## Phase CRM-P9 — Customer 360, Masters/Users/Access Extensions, Dashboard and Reporting

**Requirements:** REQ-CRM-14, plus wiring the Users/Permissions frontend
(IMPLEMENTATION_STATUS_REGISTER.md Section B: currently backend-only) to
the now-existing Company data.
**Depends on:** CRM-P1, CRM-P3, CRM-P6, soft-depends on CRM-P8 for final
reporting semantics (confirmed-order counts, not just quotation counts).

## Phase CRM-P10 — Comprehensive Integration and Acceptance

**Scope:** full regression across every CRM-P1..P9 phase together
(entity isolation, document gate, multi- vs single-quotation mode as
approved, confirmed-order uniqueness), plus the FE-0.4 (mobile/tablet)
and FE-0.3C (role-specific testing) activities, run against whichever
CRM phases are complete at that point rather than withheld to the very
end.
**Depends on:** all prior CRM-P phases that were approved and completed.

## Revised dependency graph

```
CRM-P0-SEC (entity security — mandatory prerequisite to any entity-scoped
            read OR write; see ENTITY_SECURITY_FOUNDATION.md revised scope)
  │
  ▼
CRM-P0-DB (entity config + target schema prerequisite — one-to-many
           Quotation relationship designed here, numbering scheme,
           master init, new isolated dev/test environments;
           REQ-ENT-01..09 each disposed explicitly)
  │
  ▼
CRM-P1 (Company Master: schema+read parallel with P0-SEC/P0-DB;
        writes gated by P0-SEC, config gated by P0-DB)
  │
  ├─> CRM-P2 (Enquiry Inbox)
  │
  └─> CRM-P3 (Orders linkage, structured requirements, UI rename)
        │
        ▼
      CRM-P4 (Mandatory document management)
        │
        ├─> CRM-P5 (Orders workspace: activities/reminders/follow-ups)
        │
        └─> CRM-P6 (Quotations, built against the one-to-many target
            relationship from first implementation — merged former
            P6/P7; includes REQ-CRM-12.1 released-PDF protection,
            moved earlier per correction; own implementation
            authorization still required)
              │
              └─> CRM-P8 (Confirmed Order / SalesOrder foundation)
                    │
                    └─> CRM-P9 (Customer 360, Masters/Users/Access, Dashboard/Reporting)
                          │
                          └─> CRM-P10 (Comprehensive integration and acceptance)

Future ERP tier: starts only after the CRM tier above is ACCEPTED,
sequenced per FUTURE_MODULES.md's existing P0→P1→P2 backbone, each
module gated by its own mandatory detailed discovery pass before
implementation (per REQUIREMENTS_TRACEABILITY_MATRIX.md's gap note).
```

## Original ERP modules and dependencies — explicitly preserved, unchanged

Product master, Inventory, Procurement, Vendor management, BOM, Costing,
Engineering, Manufacturing, Quality, Dispatch, Installation, Finance,
Payments, Warranty, Installed machinery, Service and AMC, Reporting,
Central Documents, Future platform enhancements — all remain exactly as
scoped in [FUTURE_MODULES.md](../03-modules/FUTURE_MODULES.md) and the
REQ-ERP-* rows of the traceability matrix. None reordered, narrowed, or
implemented by this revision. Not scheduled prematurely.

## Mobile/tablet and role-specific testing (FE-0.4, FE-0.3C) — unchanged positioning

Still not a fixed phase number; recommended to run against whichever CRM
phase is current when the owner approves starting them, folded into
CRM-P10's comprehensive pass at minimum.

## Entity-level planning requirements (REQ-ENT-01..09) — REVISED, all disposed

Per the second correction round, every REQ-ENT item now has an explicit
disposition (see CRM-P0-DB's table above) rather than sitting outside
the roadmap undisposed: REQ-ENT-06 → CRM-P0-SEC; REQ-ENT-07 → already
resolved (REQ-FOUND-03); REQ-ENT-01/03/04/05/08/09 → deferred into
CRM-P0-DB's own master-configuration/secure-provisioning steps;
REQ-ENT-02 → partially superseded by the new numbering scheme.

## Not decided by this roadmap

Which phase, if any, is proposed to the owner next after CRM-01 closes —
reserved for after independent review of this correction round, per the
original authorization's §8.

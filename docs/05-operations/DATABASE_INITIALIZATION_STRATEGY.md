# Clean Database Initialization Strategy — CRM-01

> **DB-C07B H2-C | 14 Dec 2026 | STOPPED at Step 15 - REVIEW_PENDING.** The legacy development entry below is historical. Legacy write is retired. The permanent database and empty upload directory exist with all permanent grants closed. Do not replay initialization. [Current state and proposed continuation](../06-planning/DB_C07B_H2C_RUNBOOK.md). No execution authorized.

Status: PROPOSED strategy, discovery/documentation only. **No actual
initialization is performed by this document; no database is reset,
reseeded, or migrated.**

## 1. Legacy database preservation

The historical production database and its backups (already recovered
and checksum-verified per
[RECOVERY_STATUS.md](../00-discovery/RECOVERY_STATUS.md)) are retained
exactly as recovered, in their existing location, untouched by any
CRM-01 or future CRM-tier work. No historical business record is
imported into any new database (§1 of CRM_TARGET_ARCHITECTURE.md's
clean-business-data interpretation). The legacy database is reference-
only going forward.

## 2. Separate databases, by purpose (current state, confirmed unchanged)

| Database | Path | Purpose | Status |
|---|---|---|---|
| Legacy/production (recovered) | outside this workspace's active dev path, per SECURITY_BOUNDARIES.md | Historical reference only | Preserved, untouched |
| Local development | `apps/api/dev.local.sqlite` | Interactive local dev (currently 1 synthetic super_admin, 2 entities) | In use, unchanged by CRM-01 |
| Security-test (isolated) | `apps/api/prisma/security.test.sqlite` | Automated security regression suite, guarded by `assertSecurityTestDatabase()` | In use, unchanged by CRM-01 |
| Future clean production | Not yet provisioned | Eventual real deployment target | **Not addressed by CRM-01** — production access is explicitly out of scope |

## 3. Version-controlled schema changes (future, not performed now)

When the CRM-tier schema changes in §3/§7 of CRM_TARGET_ARCHITECTURE.md
are eventually approved for implementation, they must be delivered as
versioned Prisma migrations (`prisma migrate`), not ad hoc `db push`
against a live database — `db push` is acceptable for the throwaway
local-dev/security-test databases (as used today) but not for a
database that will eventually hold real data, since it does not produce
a reviewable, reversible migration history. This is a recommendation for
the eventual implementation phase, not applied to the current
`dev.local.sqlite`/`security.test.sqlite` setup, which may continue using
`db push` as it does today since nothing in either is production data.

## 4. Initial entities and master configuration (future)

A clean initialization of a genuinely new environment (e.g. a future
staging or production database) would need: the two Testron `Entity`
rows (`uae`, `india`) with their real (not placeholder) branding/legal
fields, the `DocumentMapping` configuration rows (§5.4 of
CRM_TARGET_ARCHITECTURE.md) for each TE-QF-* questionnaire code, and the
`QuotationWizardLayout` singleton row's real heading configuration. None
of this is performed now; it is recorded as the eventual initialization
checklist.

## 5. Secure user and permission provisioning (future)

Real administrator accounts (not the synthetic `super_admin` used in
local dev) would be provisioned with a project-owner-set initial
password and `mustChangePassword: true` (the field already exists and is
already honored by the existing auth flow per ARCHITECTURE.md), never a
hardcoded or committed credential. Not performed now.

## 6. Number sequences (future)

`NumberSequence` (existing model, currently unused by lead numbering per
REQ-ENT-02) would need either: (a) remain unused and lead numbering
stays on its current in-code `TE-YYYYMM##` scheme, or (b) be adopted
properly if entity-specific numbering (REQ-ENT-02) is ever approved. Not
decided or performed now — recorded as a dependency to resolve before a
genuinely clean production initialization, not before local dev
continues.

## 7. Synthetic test records (current state, unchanged)

The existing `security-tests/fixtures/` personas/entities/leads/
quotations (all `@security-test.invalid`) remain the only synthetic test
data this project uses, confined to `security.test.sqlite`. No new
synthetic data is created by this document. Any future CRM-tier
synthetic fixtures (e.g. test `Company` rows) would follow the same
`@security-test.invalid`-style convention and the same isolated-database
guard pattern already proven safe.

## 8. Separate document storage (current state, unchanged)

`UPLOAD_ROOT` is already set to a dedicated temp directory for the
security-test environment, distinct from the dev server's
`uploads-local` directory (confirmed in SESSION_HANDOVER.md's Sprint
0.2A entry). A future clean production environment would need its own
separate, backed-up storage location — not specified further here, since
it depends on the eventual hosting environment, which is out of this
discovery's scope.

## 9. Backup and restore (current state, unchanged)

Existing recovery/backup practice (checksum-verified backups before any
state-changing sprint, as already practiced throughout Sprints 0.1–0.2F.1
per SESSION_HANDOVER.md) is the established pattern; a future production
environment's actual backup/restore mechanism (frequency, retention,
tooling) is a deployment-environment decision not made here.

## 10. Future cutover and rollback (REVISED, second correction round)

**Correction applied:** the prior version suggested that reverting the
schema migration ("dropping the new, still-empty tables") was a
sufficient rollback strategy. The correction correctly rejects this: once
the CRM tier is live and in use, the new tables are **not** "still
empty" — real Companies, Orders, and quotations will have been entered.
Dropping them at that point would be a data-destroying operation, not a
safe reversal, regardless of how clean the pre-cutover state was.

**Revised rollback strategy:** rollback after go-live must use a
**reviewed backup/restore or deployment-rollback strategy** (e.g.
restoring the pre-cutover database snapshot and replaying or discarding
any writes made after it, per whatever point-in-time recovery mechanism
the eventual hosting environment provides), never an assumption that the
schema change itself is cheaply reversible. The only point at which
"drop the new, empty tables" is actually safe is **before** any real
business data has been entered into them — i.e. immediately after schema
deployment and before go-live, which this document now states
explicitly as the only window that structural rollback applies to. After
go-live, rollback is a data-recovery operation, not a schema operation,
and must follow §9's backup/restore practice.

## 11. New isolated development and security-test environments (new, second correction round)

**Correction applied:** the correction asked for a concrete plan for new
isolated dev/test environments with compatible synthetic fixtures, not
left implicit. When the CRM-tier schema changes are eventually approved
for implementation:

- A new `dev.local.sqlite`-equivalent (or a fresh copy of it, schema-
  migrated) is used for interactive local development against the new
  Company/Order tables — **not** the current `dev.local.sqlite` run
  in place without a plan, since the existing one predates the
  `companyId NOT NULL`-on-qualified-opportunity constraint and its
  existing `Lead` rows (if any remain from earlier sprints) are
  historical/synthetic, not subject to that constraint retroactively.
- A new or extended `security.test.sqlite` fixture set adds synthetic
  `Company` rows (following the existing `@security-test.invalid`
  persona convention) so the entity-isolation suite can exercise
  Company-scoped authorization the same way it already exercises
  `Lead`-scoped authorization — this is additive to the existing fixture
  set, not a replacement of it.
- Both environments are created, populated, and guarded (per §11's
  existing `assertSecurityTestDatabase()` pattern, re-numbered here from
  the prior §11 to this document's new §12) only at the point CRM-P0-DB
  (the new database/configuration prerequisite phase, see
  MASTER_DEVELOPMENT_ROADMAP.md) is actually authorized for
  implementation — not created by this documentation closure.

## 12. Preventing accidental legacy or production database modification

The existing `assertSecurityTestDatabase()` absolute-path guard pattern
(already proven in Sprint 0.2A, re-verified in Sprint 0.2A's final
review) is the established technique for this: any future automated
process (tests, seed scripts, migrations) that could reach more than one
database by mistake must resolve and verify the actual absolute database
path it is connected to before performing any write, exactly as that
guard already does for the security-test suite. This is a reusable
pattern, not a new mechanism to design.

## 13. Explicitly not performed

No database was created, reset, reseeded, or migrated to produce this
document. `dev.local.sqlite` and `security.test.sqlite` remain exactly as
they were before CRM-01 began.

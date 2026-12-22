# DB-C00 — Targeted Foundation Closure: Completion Report

**Status: IMPLEMENTED, NOT COMMITTED. REVIEW_PENDING.** HEAD unchanged at
`cd347750e2208dffef63be7d69dc22561fa215ac`. No git commit, no push, no remote configured.

This report has been updated once, after the owner's "DB-C00 Focused Closure and Evidence
Verification" instruction identified specific gaps in the original version (overclaiming the
preserved database's restoration, two tests that proved less than their names claimed, and a
test-isolation fix that only patched the one known symptom). The corrections are described below,
not papered over. Full narrative is in [SESSION_HANDOVER.md](SESSION_HANDOVER.md)'s "DB-C00 —
Targeted Foundation Closure" entry and its "DB-C00 Focused Closure" follow-up entry; read both for
the complete account, especially the preserved-database incident.

## Scope completed

| Item | Description | Files |
|---|---|---|
| 7 | Mandatory Masters module authorization — `requiredModule` removed as a caller-optional parameter; the check is now unconditional and non-weakenable | `apps/api/src/lib/entityConfiguration.ts` |
| 8 | `saveEntityConfiguration` owns its transaction boundary (self-transacting when given the top-level client) | `apps/api/src/lib/entityConfiguration.ts` |
| 9 | `setNumberingConfiguration` owns its transaction boundary (same self-transacting fix) | `apps/api/src/lib/numberingEngine.ts` |
| 10 | `NumberingAllocation` → `NumberingConfiguration` composite foreign key `(entityId, documentType, configId)` → `(entityId, documentType, id)` | `apps/api/prisma/schema.prisma` |
| 12 | New isolated, disposable test database `crm.security.db-c00.test.sqlite` | `apps/api/scripts/recreate-db-c00-test-database.cjs`, `apps/api/vitest.dbc00.config.ts`, `apps/api/security-tests/setup/dbGuardDbC00.ts`, `apps/api/security-tests/setup/globalSetupDbC00.ts`, `apps/api/security-tests/dbC00/dbC00.test.ts` |

Governance-reconciliation items 1–6 (superseded planning-question reconciliation, P0-002/003/004
classification correction, the DB-C subdivision cross-reference, and the five-document rewrite)
were **not completed this session** — see the handover entry's "Not done this round" list. This
is an explicit, recorded gap, not a silent omission.

## Required tests — status

All of item 7's ten required tests exist, split across `security-tests/dbB/dbB.test.ts` (the
Masters-authorization-specific ones, several pre-existing and two new/adjusted this session) and
`security-tests/dbC00/dbC00.test.ts` (the fresh-database-dependent ones). Item 9's and item 10's
required tests are in `security-tests/dbC00/dbC00.test.ts`, now including the
rollback-after-deactivation case (item 6) and the genuine audit-insert-failure case (item 5).

**Item 4/7 — the actual, inspected Masters authorization policy, stated precisely (nothing
invented):** `masters` is a per-user `UserModuleGrant` row, not a role-restricted list — any
active role holding that grant passes the check; `super_admin` bypasses the grant check entirely,
consistent with every other module-gated mutation in this codebase via `authorizeGlobalMutation`;
every other role without the grant is rejected regardless of its role. `allowedRoles` remains an
optional, caller-supplied NARROWING on top of this (it can only remove roles from consideration,
never add a bypass). Inactive actors and inactive target entities are both rejected, re-checked
fresh inside the same transaction (`authorizeGlobalMutation`'s fresh `user.findUnique`, and the
`targetEntity.active` check). Denied operations leave both the configuration and audit tables
unchanged — verified by explicit row-count assertions in the relevant tests.

## Verification results

**First round (before the focused-closure instruction):**

| Check | Result |
|---|---|
| `prisma validate` | valid |
| `prisma generate` | regenerated against the composite-FK schema |
| `tsc --noEmit` (apps/api) | clean |
| `tsc --noEmit` (apps/web) | clean |
| `npm run test:dbc00` (new isolated DB) | 9/9 |
| `npm run test:dbb` | 58/58 (was 57) |
| `npm run test:security` | 179/179 |
| `npm test` (apps/web) | 100/100 |
| `apps/api` build | clean |
| `apps/web` build | clean |
| `git diff --check` | clean (pre-existing CRLF-on-touch warnings only) |
| New dependencies | none |

**Second round (this focused-closure round, after adding the item 5/6/3 tests below) — only
suites using a fresh/disposable database were re-run, per the owner's instruction to discontinue
writable testing against the preserved security database:**

| Check | Result |
|---|---|
| `npm run test:dbc00` | **15/15** (was 9; +6: genuine audit-insert-failure rollback, numbering rollback-after-deactivation, audit-row-count precision on the concurrency race, 4-case guard negative control) |
| `npx tsc --noEmit` (apps/api) | clean |
| `npm run test:dbb` | **58/58** (re-run after the owner explicitly approved this one command once; confirms this round's rename/re-comment edit to the audit-rollback test — no assertion-logic change — still passes) |
| `npm run test:security` | **not re-run this round, deliberately** — superseded by the third round below |
| `npm test` (apps/web) | **100/100** |
| `npx tsc --noEmit` (apps/web) | clean |
| `apps/api` build (`tsc`) | clean |
| `apps/web` build (`tsc --noEmit && vite build`) | clean |

**Third round (DB-C00 Final Regression Authorization) — the security suite itself adapted to a
fresh, disposable, uniquely-named-per-run database, then the full regression re-run:**

| Check | Result |
|---|---|
| `npm run test:security` (now `scripts/run-fresh-security-test.cjs`, against `crm.security.fresh.<pid>.<timestamp>.test.sqlite`) | **179/179** |
| `npx tsc --noEmit` (apps/api) | clean |
| Fresh database integrity/FK check (via `create_database.sh`'s own gates) | `integrity_check: ok`, `foreign_key_check: no violations`, required custom constraints present |
| Fresh database removed after the run | confirmed — `prisma/crm.security.fresh.*` matches nothing on disk afterward |
| `crm.security.v3.test.sqlite` checksum, before this round's test run vs. after | **identical** — `f55860c5ff6b100108507a3649144abbc2e1ee111a03805124fc858fee62acd9` both times (not written to by this round at all) |
| `dev.local.sqlite` checksum, before vs. after | **identical** — `eeaf0807f0bca1cb9a02e52da76a888c40a4254da8c8858f28c946802c17e92b` both times |
| `git diff --check` | clean (pre-existing CRLF-on-touch warnings only) |

**Combined actual regression total, this phase: security 179 + DB-B 58 + DB-C00 15 + frontend
100 = 352.** This matches the owner's own stated comparison baseline exactly — reported because
it is what the suites actually produced, not targeted to match that number.

## Preserved-database incident: corrected characterization

The first-round report described the preserved `crm.security.v3.test.sqlite` as "clean after the
incident correction," without stating that no pre-incident checksum or backup of that specific
file exists. The owner's focused-closure instruction correctly rejected that as overstated — a
clean `integrity_check`/`foreign_key_check` and the absence of the known stray rows prove internal
consistency and the removal of what is known to have been added; they do **not** prove the
database is byte-identical to its exact pre-incident state. The full, corrected record — canonical
path, current checksum, sidecar-file inventory, exact row counts, and this limitation stated
plainly — is in [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md)'s new **P0-R06** entry; summarized
here:

- Canonical path: `E:\Testron-ONE-Workspace\apps\api\prisma\crm.security.v3.test.sqlite`.
- Pre-incident checksum: **none exists** — this file was never checksummed before the incident.
- Current SHA-256: `f55860c5ff6b100108507a3649144abbc2e1ee111a03805124fc858fee62acd9`.
- Sidecar files: none present (`-wal`/`-shm`/`-journal` all absent — fully checkpointed).
- `PRAGMA integrity_check` → `ok`; `PRAGMA foreign_key_check` → no violations.
- `Entity` table: exactly 2 rows (`uae`, `india`), no `dbc00`-pattern code present.
- `NumberingConfiguration`/`NumberingAllocation`/`NumberingSequenceState`/`EntityConfiguration`/
  `EntityConfigurationAuditLog`: all 0 rows (this fixture never writes to these tables — 0 is the
  expected steady state, not merely "stray rows absent").
- **No further write to this file has occurred since this state was recorded**, per the owner's
  "discontinue writable testing against it" instruction — the `test:security` re-run reported in
  the original (first-round) narrative below was the last write to this file.
- Every row involved, in the incident and in the fixture generally, is synthetic
  `@security-test.invalid` test data — not real customer data.

Original (first-round) incident narrative, preserved for the record: `vitest.security.config.ts`'s
`include` glob matched the new `security-tests/dbC00/**` directory because only
`security-tests/dbB/**` was excluded. One `test:security` run, executed before this gap was
noticed, ran `dbC00.test.ts` against the preserved database instead of its own fresh one,
inserting four stray `Entity` rows and their dependent numbering/configuration rows. Corrective
action taken at the time: identified every stray row by direct query and deleted them in
foreign-key-safe order; confirmed `integrity_check`/`foreign_key_check` clean; re-ran
`test:security` twice, 179/179 both times (this was the last write to the file — see above).

**This round's actual fix to the cause** (not merely the one missing exclude line): all three
original Vitest configs (`vitest.security.config.ts`, `vitest.dbb.config.ts`,
`vitest.dbc00.config.ts`) use an explicit, single-file `include` list per suite instead of a
glob-plus-exclude pattern, so a new test file anywhere under `security-tests/` can never be
auto-discovered by a config that does not name it. A new negative-control test block in
`dbC00.test.ts` proves each suite's own database-identity guard rejects a synthetic, nonexistent
target, and a well-formed URL naming a different suite's own database, before any connection is
attempted — without opening any real database file to prove it.

**Final round (DB-C00 Final Regression Authorization) — the security suite itself no longer
depends on the preserved database at all.** `npm run test:security` now runs
`scripts/run-fresh-security-test.cjs`, which: generates a name unique to the run
(`crm.security.fresh.<pid>.<timestamp>.test.sqlite`, directly inside `prisma/`, per
`create_database.sh`'s existing "direct child, not a subdirectory" requirement — the
instruction's "run-owned directory" preference is read as a run-owned *identity*, not a literal
filesystem subdirectory, since introducing one would mean modifying or bypassing the only
approved fresh-creation script); creates it through that same existing, approved
`create_database.sh` path (full current schema, all custom indexes/triggers/composite FKs,
integrity/FK-checked at creation); runs the suite against it via a new
`vitest.security.fresh.config.ts` and `security-tests/setup/dbGuardSecurityFresh.ts` (a guard
whose expected path is read from its own run's `DATABASE_URL`, validated against a strict naming
pattern and an explicit denylist of every preserved/fixed-suite database, both pre-connect and
post-connect); and deletes the database and its isolated upload-storage directory afterward,
pass or fail — it is this run's own disposable output, never a preserved asset. `vitest.
security.config.ts` and `security-tests/setup/dbGuard.ts` (the original, preserved-database-
targeting config/guard) are kept, unrun, as the historical record; no script points at them any
more. This closes the owner's open question from the prior round: the security suite does not
need to be folded into DB-C04 to stop depending on a preserved database — a suite-scoped,
run-owned database accomplishes that now, and DB-C04's own "comprehensive unified run-owned
database and upload lifecycle" remains a separate, broader scope (shared upload lifecycle across
every suite, a single mechanism instead of three near-duplicate guard/config pairs, etc.), not
implemented here.

The reviewer should independently spot-check `crm.security.v3.test.sqlite` rather than rely
solely on this report.

## Restrictions honored

No DB-C01 implementation, no initial SQL implementation, no archive creation/relocation, no
permanent development database creation, no historical migration, no preserved-database
*intentional* modification (the one *unintentional* modification above was found and reverted
within this same session), no production/GCP access, no new dependency, no Company Master
implementation, no Masters UI, no git commit, no push, no remote configuration.
`.claude/launch.json` was not touched by this work (its pre-existing modification predates this
session, per the git status captured at session start).

## Open question from the prior round — now resolved

The owner's "DB-C00 Final Regression Authorization" explicitly authorized the fresh disposable
security-test database described above, resolving the prior round's open question. The paragraph
below is kept for the record of what was asked at the time.

The owner's focused-closure instruction both requires a full security regression run (§9) and
requires discontinuing writable testing against the preserved `crm.security.v3.test.sqlite` (§2),
with no fresh/authorized alternative security-test environment established yet. These two
requirements conflict for this one suite specifically. Standing up a disposable-per-run database
for the security suite (mirroring `dbB`'s and `dbC00`'s own pattern, which would close this class
of risk permanently) is itself a change to a test architecture Sprint 0.2A established and the
owner has relied on since — judged out of scope to decide unilaterally in this subdivision.
Recommend the reviewer decide: (a) whether to authorize that architectural change now, and if so
whether it belongs to the remainder of DB-C00 or to DB-C04 (which already owns "the comprehensive
unified run-owned database and upload lifecycle"), or (b) authorize one more read-only-safe
exception to re-run `test:security` once against the current state for this round's own
verification.

## Stop condition

Stopped here for independent review, per the owner's authorization's own §6 (Final Regression
Authorization) / §15 (Focused Closure) / §11 (original authorization). Do not begin DB-C01 until
that review happens. Every verification item requested across all three rounds is now complete:
security 179/179 (fresh disposable database), DB-B 58/58, DB-C00 15/15, frontend 100/100 (352
combined), both typechecks and both production builds clean, `git diff --check` clean,
preserved-database checksums unchanged, HEAD unchanged at `cd347750e2208dffef63be7d69dc22561fa215ac`,
nothing staged or committed.

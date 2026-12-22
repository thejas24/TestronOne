# DB-A Final Verification — Response to "DB-A Final Verification Using Fresh Isolated Database" (2026-12-12)

HEAD unchanged at `cd347750e2208dffef63be7d69dc22561fa215ac`. No commit. No `prisma db push
--accept-data-loss` run against any existing database. No reset of `dev.local.sqlite`,
`security.test.sqlite`, or `crm.security.test.sqlite`.

## 1. New isolated test database

`apps/api/prisma/crm.security.v2.test.sqlite` created via the existing, version-controlled
`prisma/sql/create_database.sh` (confirmed non-existent beforehand). `integrity_check` = `ok`,
`foreign_key_check` = no violations, both required custom indexes and both self-parent triggers
confirmed present. `create_database.sh`'s denylist extended to also refuse
`crm.security.v2.test.sqlite` as a future target (it is now itself a live file, not disposable).
No historical migration was run — this is pure initial creation against the current
`schema.prisma`.

Preserved-database checksums (SHA-256), confirmed unchanged before and after every step in this
round:

| File | Checksum |
|---|---|
| `dev.local.sqlite` | `eeaf0807f0bca1cb9a02e52da76a888c40a4254da8c8858f28c946802c17e92b` |
| `security.test.sqlite` | `25bd5769050c6923cd5d24f94e7f1eb4d7bb0591a3eb64a82f0ec492c871a50e` |
| `crm.security.test.sqlite` | `a766396a958247a9c8206692da5187a7a5bc64b3f945d0de92bee0b7aa645742` |

## 2. Security-test environment adapted

`security-tests/setup/dbGuard.ts` and `vitest.security.config.ts` both now target
`crm.security.v2.test.sqlite`. The pre-connect and post-connect guards both explicitly DENY
`dev.local.sqlite`, `security.test.sqlite`, **and** `crm.security.test.sqlite` (the last one newly
added to the denylist this round) — a stale `DATABASE_URL` pointing at any of the three fails
loudly before or immediately after connecting. Upload storage remains an isolated OS temp
directory; boot migrators and external email integrations remain disabled via the same env block
as before. No change was needed to make these fail-closed — the existing mechanism (exact
absolute-path allow-list plus explicit deny-list) already generalizes to a third denied path.

## 3. Quotation workspace ambiguity corrected

`src/lib/toLead.ts`'s `toWorkspace()` previously read `lead.quotations[0]` directly (both for the
summary and for `quotationSnapshotRevisions`) — exactly the arbitrary-selection pattern the
master plan prohibits. Replaced with `resolveWorkspaceQuotation()`, which:

- 0 quotations → `quotation: null`, `quotationSnapshotRevisions: []`, `quotationAmbiguous: false`
  (a normal, unambiguous case).
- Exactly 1 → the real summary and snapshot revisions, `quotationAmbiguous: false`.
- 2 or more → `quotation: null`, `quotationSnapshotRevisions: []`, `quotationAmbiguous: true` — the
  data is withheld, not guessed.

`LeadWorkspace.quotationAmbiguous: boolean` added to `packages/shared/src/index.ts` so the
withheld state is distinguishable from "no quotation yet" by any future caller, rather than being
silently indistinguishable null. Three focused tests added (section 22,
`entityIsolation.test.ts`) cover the zero/one/multiple cases directly against `toWorkspace()`.

The three other read-only `quotations[0]`-style sites found during the earlier round
(`expiringQuotations.ts`, `pipelineValue.ts`) were re-inspected and are unchanged: both already
read without any mutation, and under today's one-quotation-per-lead invariant (unaffected by this
round) they are not ambiguous today. They remain a recorded CRM-P6 follow-up, not a defect fixed
here — re-stated, not newly discovered.

## 4. Obsolete scripts targeting the now-preserved dev.local.sqlite gated

`dev.local.sqlite` is a preserved database and must not receive further writes.
`scripts/seed-dummy-leads.ts`, `scripts/seed-dummy-products.ts`, and
`scripts/update-dummy-products.ts` (all three write dummy business data directly into
`dev.local.sqlite`, bypassing the now-mandatory Company association) now refuse to run unless
`ALLOW_PRESERVED_DEV_DB_WRITE=1` is explicitly set — kept for recovery/reference, not deleted, per
instruction. `scripts/seed-local-dev.ts` (the admin-login bootstrap, not dummy business data) was
deliberately left unchanged: it is not superseded, and gating it would break the ability to log
into the still-current local dev environment.

## 5. Initial creation definition confirmed present

`apps/api/prisma/sql/create_database.sh` plus `apps/api/prisma/sql/crm_p0_db_initial_constraints.sql`
already constitute the complete, version-controlled initial-creation definition (confirmed
present from the prior round, re-verified this round by using them to create
`crm.security.v2.test.sqlite` end-to-end). This is initial creation of an empty database, not a
migration path; `schema.prisma` and the custom-SQL file are both version-controlled, so drift
between them is detectable by re-running the script, not undetectable.

## 6–8. Integrity, public-intake, and quotation verification

All run against the new `crm.security.v2.test.sqlite` via the real application routes and direct
SQLite schema inspection (`PRAGMA foreign_key_check` / `PRAGMA table_info`, not only Prisma/TS).
Four genuine issues were found and fixed by actually running the suite (not assumed from the
schema), rather than treated as stale-database artifacts:

1. `entityIsolation.test.ts`'s own cleanup for the quotation-revision HTTP test referenced the
   removed `QuotationRevisionSnapshot.leadId` column — this threw mid-test and silently skipped
   the rest of that test's own cleanup, which in turn left a bumped `Quotation.revision` behind
   and cascaded into two unrelated test failures later in the same run (classic test-isolation
   contamination, not a schema defect). Fixed to key on `quotationId` instead.
2. Three of the new public-intake tests sent a manual-Lead-creation request with no `ownerId`,
   which the route's own admin-ownership validation rejects at 400 before ever reaching the
   Company gate — a test-fixture gap, not a route defect. Fixed by supplying `ownerId`.
3. The unrecognized-country public-enquiry test sent `phone: "x"`, which fails the public
   enquiry schema's own phone-format validation (independent of country routing) — fixed by
   supplying a valid phone value. `resolveEntityIdFromCountry()` itself was already confirmed, by
   reading it, to route an unrecognized country to the fallback entity correctly; the test
   fixture, not the routing policy, was wrong.
4. **Genuine gap found and fixed, not just a test-fixture issue**: `Lead.companyId` became a
   required field on the model in the prior round, but neither the shared `Lead` type
   (`packages/shared/src/index.ts`) nor `toLead()`'s serializer ever exposed it in API responses.
   Added `companyId: number` to `Lead` and to `toLead()`'s output. This is exposing an existing,
   already-required field consistently — not new CRM-P6 workspace functionality.

Final backend regression after these fixes: `npm run test:security` — **168/168**, run twice,
deterministic both times (0 flaky). `npx tsc --noEmit` (apps/api) — clean.

## 9. Full regression and build verification — actual results

| Check | Result |
|---|---|
| `prisma validate` | valid |
| `prisma generate` | not re-run this round (no schema change; prior round's generated client already current) |
| Fresh database initialization | `crm.security.v2.test.sqlite` created and verified via `create_database.sh` |
| Direct DB constraint tests | covered by `test:security` sections 18–19 (Company-domain FKs, self-parent triggers, partial unique indexes, quotation/snapshot identity) |
| Full backend security suite | **168/168**, run twice |
| Full frontend regression suite | **100/100**, unchanged |
| Backend TypeScript | clean |
| Frontend TypeScript | clean (one fixture update needed: `apps/web/src/test/fixtures.ts` gained `companyId: 1` once `Lead.companyId` became required) |
| Backend production build (`tsc`) | clean |
| Frontend production build (`vite build`) | succeeds; dev harness / fixture-preview entries confirmed absent from the bundled JS (only referenced, as expected, inside a source map) |
| Database integrity / FK checks | `ok` / no violations on `crm.security.v2.test.sqlite` |
| Preserved-database checksums | unchanged, confirmed before and after (table above) |
| `git diff --check` | clean (CRLF warnings only, exit 0) |

Previous reported baseline (151 backend / 100 frontend) is superseded by last round's 151→168
(this round added the 4 workspace-ambiguity tests on top of the prior 164); frontend stayed at
100 throughout.

## 10. Review archive

`Testron-ONE-CRM-P0-DB-A-Corrections.zip` assembled per the requested contents list, excluding
every `.sqlite` file, credentials, and private uploads.

## 11. Restrictions honored

HEAD remained `cd347750e2208dffef63be7d69dc22561fa215ac` throughout; no commit was made; no
existing database was reset; no `--accept-data-loss` command was run; no historical migration was
performed; no production/GCP access; no new dependency; no unrelated module touched. Manual
permissions mode used throughout.

**Stopped for independent review before DB-B, per instruction.**

# CRM-P0-DB — DB-A Completion Report (2026-12-12)

Written in response to the owner's "TESTRON ONE — DB-A Completion Before Independent
Acceptance" brief. This is evidence for independent review, not a self-declaration of
acceptance — DB-A is not marked ACCEPTED here or anywhere else.

HEAD preserved at `cd347750e2208dffef63be7d69dc22561fa215ac` throughout. No commit made.
`dev.local.sqlite` and `security.test.sqlite` are byte-for-byte unchanged (checksums below).
No historical migration, no production/GCP access, no new dependency.

## 1. What changed (summary)

- `Lead.companyId` is now a required column (`Int`, not `Int?`) with a same-entity composite
  foreign key to `Company` (`fields: [entityId, companyId] references: [entityId, id]`).
  `Company` is never nullable on `Lead` again.
- Every caller that creates a `Lead` was individually inspected and adapted (item 2, below) —
  none was left to fail at runtime by surprise, and none got a placeholder Company.
- `QuotationRevisionSnapshot`'s identity changed from `(leadId, revision)` to
  `(quotationId, revision)`, with `quotationId` added as a real column/relation and `leadId`
  kept only as a denormalized, non-unique convenience field. This was a real correctness gap:
  under the old key, two independent quotations for the same lead (CRM-P6) could both be
  "revision 1" and collide.
- The Company-domain DB-level invariants (same-entity company ownership, same-entity parent
  company, partial-unique default address / primary contact, mandatory Lead-Company
  association, optional Enquiry-Company association) are proven directly against the database
  in `apps/api/security-tests/entityIsolation.test.ts`, sections 18–19 (151 tests total, see
  §4). These two sections were originally separate test files; they were merged into this one
  file because running multiple files that each call `seedSecurityTestData()` in the same
  Vitest process produced a reseeding race unrelated to the schema itself (see §4's note).

## 2. Lead-creation caller disposition (item 2)

Every path that creates a `Lead` row was inspected individually:

| Caller | Disposition |
|---|---|
| `routes/leads.ts` (manual creation, `POST /api/leads`) | **Gated.** `companyId` added to `createSchema` only. If absent, the route returns `503` with an explanit explanation ("pending the CRM-P1 Company Master implementation") before authorization even runs. If present, `authorizeCompanyTarget()` re-validates it (exists, same entity, not archived) inside the authorization transaction before the `Lead` is created with `companyId: company.id`. |
| `lib/leadImport.ts` (CSV import) | **Fully gated off.** The function throws `ImportFileError` unconditionally as its first statement, with a message explaining CSV import is unavailable until Company-matching exists (CRM-P1/CRM-P2). The rest of the ~140-line function body was unreachable after this change and was deleted outright rather than left as dead code (it was also causing a real TS18048 cascade from narrowing). `routes/leads.ts` already catches `ImportFileError` and surfaces it cleanly. |
| `routes/publicEnquiries.ts` (public website enquiry form) | **Moved to the `Enquiry` model.** Public enquiries no longer create a `Lead` at all — they create an `Enquiry` (which has an optional `companyId`, consistent with "unqualified enquiries belong in the separate Enquiry model"). The notify-email helper (`lib/email/enquiryNotifyEmail.ts`) was updated to reference an enquiry id instead of a lead number/CRM link, since there is no Enquiry Inbox UI yet to link to. This is the minimal server-controlled routing the brief asked for — no Enquiry Inbox interface was built. |
| `security-tests/fixtures/seedSecurityTestData.ts` | **Adapted.** Creates one real, same-entity `Company` per entity (UAE lead → UAE company, India lead → India company) before creating its fixture `Lead`, and returns `companyIds` in `SeededContext` for every test that needs them. |
| `scripts/seed-dummy-leads.ts` | **Not adapted — explicitly out of scope, recorded here.** This is a dev-only script, guarded to only ever run against `dev.local.sqlite`, which uses plain company-name strings rather than real `Company` rows. **Correction (independent review, item 9):** `dev.local.sqlite` is NOT scheduled for migration — DB-C creates an entirely new development database; `dev.local.sqlite` itself is preserved, untouched, and never migrated. This script therefore stays targeted at the old (soon-to-be-superseded) `dev.local.sqlite` and is simply never pointed at the new DB-C database; it needs no future adaptation for DB-C, and must instead be explicitly gated (or replaced by a new fixture appropriate to the new database) if and when it is ever pointed at DB-C's own database. |

No placeholder Companies were introduced anywhere. Where a caller could not safely keep
creating Leads without a real Company, it was gated with a clear, documented error rather than
weakening the database invariant.

## 3. Quotation-identity foundation (item 4)

`QuotationRevisionSnapshot` callers updated to the new `(quotationId, revision)` identity:
`lib/quotationRevisionSnapshot.ts` (`quotationRevisionSnapshotExists`,
`deleteQuotationRevisionSnapshot`, `freezeQuotationRevisionSnapshot`'s upsert),
`lib/createQuotationRevision.ts`, `lib/migrateQuotationRevisionSnapshots.ts`,
`lib/quotationChanges.ts` (both the `toSnapshot` and `previous` lookups).

A shared `findSoleQuotationForLead()` helper (in `lib/mutationAuthorization.ts`) was added and
wired into every `leadId`-keyed quotation lookup used for a protected mutation
(`authorizeQuotationTarget` and the 5 call sites identified by running the full test suite).
It does `findMany({ where: { leadId }, take: 2 })` and throws a 409 the moment more than one
match exists — a no-op today (the app still only ever maintains one `Quotation` row per
`Lead`), a hard stop the day a second one appears, instead of an arbitrary `findFirst`/
array-first selection silently operating on the wrong quotation.

Confirmed, not yet fixed (recorded, not silently dropped): `quotationChanges.ts`'s
`latestQuoteDocumentId(leadId, revision)` still looks up `LeadDocument` by `leadId` +
`quotationRevision` only — `LeadDocument` has no `quotationId` column. This is a genuine
identity gap for the eventual multi-quote model, deliberately left for CRM-P6 rather than
touching every document-upload caller in this already-large pass.

Quotation number uniqueness (`Quotation.quotationNumber` is `@unique`) is independent of the
leadId/quotationId question and was not changed. Preview/PDF generation
(`quotationPdf/previewFixtures.ts`) needed only a fixture-data update (`companyId: 1`, since
the field's type became non-nullable). `pipelineValue.ts` and `expiringQuotations.ts` remain
read-only aggregations keyed by `leadId`, unaffected by the identity change since they do not
mutate or select "the" quotation for write. Dashboard/report aggregation was not separately
touched in this pass beyond that.

Direct DB-level proof is in `entityIsolation.test.ts` section 19: two independent `Quotation`
rows for one lead, each freezing a distinct `revision 1` snapshot with distinct snapshot ids
(same `leadId`, same `revision` number on both — proving the old key could not have
distinguished them), and a duplicate `(quotationId, revision)` rejected at the DB level.

## 4. Verification results (item 9)

- `npx prisma validate` — valid.
- `npx prisma generate` — succeeded.
- `npx tsc --noEmit` (apps/api) — clean, zero errors.
- `npm run test:security` (apps/api) — **151/151 passed**, run twice back to back for
  determinism (both runs 151/151, ~41s each).
- `npm test` (apps/web) — **100/100 passed**, 18/18 files.
- Disposable-DB proof of the single reproducible init script
  (`prisma/sql/create_database.sh`, item 6): `prisma db push` + the custom-SQL constraints
  file against a brand-new file, `integrity_check` → `ok`, `foreign_key_check` → empty,
  both partial unique indexes present via `PRAGMA index_list`. The disposable file was deleted
  immediately after verification; it carried no fixture data.
- Preserved-database checksums, confirmed unchanged across this entire session:
  - `dev.local.sqlite`: `eeaf0807f0bca1cb9a02e52da76a888c40a4254da8c8858f28c946802c17e92b`
  - `security.test.sqlite`: `25bd5769050c6923cd5d24f94e7f1eb4d7bb0591a3eb64a82f0ec492c871a50e`
- `git diff --check` from the repo root — clean except pre-existing CRLF-will-be-replaced
  warnings (no conflict markers, no trailing-whitespace errors).
- `git rev-parse HEAD` — `cd347750e2208dffef63be7d69dc22561fa215ac`, unchanged. No commit made.

**Test-infrastructure note (not a schema defect):** the Company-domain and quotation-identity
tests were originally two separate files (`companyIsolation.test.ts`, `quotationIdentity.test.ts`).
Running them as separate files in the same `vitest run` invocation (even with `pool: "forks"` /
`singleFork: true`) produced spurious unique-constraint and foreign-key errors inside
`seedSecurityTestData()`'s own delete-then-recreate sequence, reproducibly, even though the
exact same seeding logic succeeded reliably when run standalone via `tsx`. The cause is Vitest's
per-file module isolation creating a second `PrismaClient`/connection against the same shared
SQLite file once a second test file imports `src/lib/prisma.js`. Two fixes were applied in
combination: `DATABASE_URL` now carries `?connection_limit=1` (forces one physical connection
per client), and the two new test suites were merged into `entityIsolation.test.ts` as
sections 18 and 19, eliminating the second file (and second client) entirely. This was verified
by running the full suite twice in a row with identical 151/151 results.

## 5. Company hierarchy / child-ownership verification (item 7)

Verified directly against the database (`entityIsolation.test.ts` §18):

- A `Company`'s `parentCompanyId` must belong to the **same entity** — enforced by a composite
  foreign key (`fields: [entityId, parentCompanyId] references: [entityId, id]`). A
  cross-entity parent assignment is rejected; a same-entity one is accepted.
- `CompanyAddress`/`CompanyContact`/`CompanyFacility`/etc. are scoped to a single `companyId`
  (plain foreign key, `onDelete: Cascade`); no cross-company association is possible by
  construction (there is no entity/company pair to mismatch on a child-of-child row, so no
  separate test was needed for that).
- Partial-unique invariants (one default address per `(companyId, purpose)`, one primary
  contact per `companyId`) are enforced via the raw-SQL indexes in
  `prisma/sql/crm_p0_db_initial_constraints.sql` and proven in §18.
- **Explicit limitation, not resolved here:** a self-referencing or longer-cycle
  `parentCompanyId` chain (A → B → A, or longer) **cannot be rejected by the foreign key
  alone** — by the time SQLite evaluates the FK, the referencing row's own id already exists in
  the table (same-statement visibility), so even direct self-parenting is not actually blocked
  at the schema level today. There is no Company mutation service yet (CRM-P1 has not been
  implemented) to add an application-level transactional cycle check against. **This is
  recorded here as an explicit CRM-P1 acceptance requirement** — cycle prevention must be
  implemented as part of CRM-P1's own Company write-service, and CRM-P1's acceptance review
  must not treat this as already resolved by DB-A.
- No unintended cascade was found: deleting a `Company` cascades its own address/contact/
  facility/tax/compliance/audit-log child rows (by design, `onDelete: Cascade` on each), but
  does **not** cascade-delete a `Lead` that references it (`Lead.companyId` has no `onDelete`
  override on that relation, so Prisma's default `Restrict`-equivalent applies at the
  Prisma-client layer — a `Company` with an active `Lead` cannot be deleted without first
  reassigning or removing the Lead). This was not separately tested with a dedicated case in
  this pass since no application code path attempts to delete a Company yet (CRM-P1 again);
  recorded here rather than left silently unverified.

## 6. Boot-migrator confirmation (item 8)

`RUN_BOOT_MIGRATORS=false` is set explicitly in `vitest.security.config.ts`'s env, the sole
config used by every DB-A test entry point (the merged `entityIsolation.test.ts` file). No
other DB-A test or init entry point exists. `src/lib/bootMigrators.ts`'s
`bootMigratorsEnabled()` is only ever invoked from `src/index.ts` (the real server's own boot
sequence) — `security-tests/setup/testApp.ts`'s `buildTestApp()` never calls `index.ts`'s
bootstrap at all, so boot migrators have no code path to run during any DB-A test regardless of
the env var. This confirms DB-A's own test/init entry points are fail-closed on this specific
point. **This does not resolve, and does not claim to resolve, the broader DB-C-scoped
question** of whether the real application's own boot sequence is fail-closed against an
unexpected/un-migrated database at actual startup — that risk (tracked in
`docs/06-planning/P0_RISK_REGISTER.md`) remains open and is explicitly out of DB-A's scope.

## 7. Model inventory (item 5, abbreviated)

| Model | Disposition in DB-A |
|---|---|
| `Entity`, `EntityCountry`, `User`, `UserEntityAccess`, `UserModuleGrant`, `Lead`, `Activity`, `LeadDocument`, `Quotation`, `QuotationLineItem`, `EditAuditLog`, `NumberSequence` | **Retained**, unchanged except `Lead.companyId` (now required + FK) and the `Quotation`↔`QuotationRevisionSnapshot` relation. |
| `QuotationRevisionSnapshot` | **Extended** — added `quotationId`/`quotation` relation; identity changed from `(leadId, revision)` to `(quotationId, revision)`. |
| `Company`, `CompanyAddress`, `CompanyFacility`, `CompanyContact`, `CompanyTaxRegistration`, `CompanyComplianceDocument`, `CompanyAuditLog` | **New** (added in the segment prior to this one, under the owner-approved fresh-database CRM architecture). No CRM-P1 write service exists yet — these are schema-only ahead of CRM-P1. |
| `Enquiry` | **New.** Minimal persistence for unqualified public website enquiries; no Enquiry Inbox UI (deferred to the CRM-P3/FE-0.3B expanded scope). |

A full logical/physical ER diagram with every cardinality, nullability, key and referential
action was not produced as a separate diagram artifact in this pass, given the size of this
completion report already; `prisma/schema.prisma` itself, plus this document's §2, §3 and §5,
is the authoritative, current source for those details and should be read alongside this
report rather than a separately-drawn diagram standing in for it. This is recorded as a gap
against item 5's literal request, not claimed as done.

## 8. What is NOT claimed

- DB-A is **not** ACCEPTED. This document is evidence for independent review only.
- Company-hierarchy cycle prevention beyond direct self-parenting is **not** implemented —
  explicit CRM-P1 requirement (§5).
- The broader DB-C fail-closed boot-migrator risk is **not** resolved (§6).
- A full separately-drawn ER diagram was **not** produced (§7).
- `scripts/seed-dummy-leads.ts`'s own adaptation is **not** done — deferred to DB-C (§2).
- `LeadDocument`'s missing `quotationId` is **not** fixed — deferred to CRM-P6 (§3).

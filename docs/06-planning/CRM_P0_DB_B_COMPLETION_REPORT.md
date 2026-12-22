# CRM-P0-DB — DB-B Completion Report (REVIEW_PENDING, 2026-12-12)

Per the owner's "DB-A Architecture Acceptance and DB-B Implementation Authorization" brief.
HEAD unchanged at `cd347750e2208dffef63be7d69dc22561fa215ac`. No commit. No historical
migration. No production/GCP access. No new runtime/testing dependency. The previous DB-A
implementation is preserved unchanged; the schema-design exercise was not restarted.

## 1. DB-B preflight corrections (section 2 of the authorization)

- **2.1 Archived Company test.** The test now supplies `ownerId` (so the admin-ownership
  validation in `routes/leads.ts` no longer short-circuits before Company authorization runs)
  and asserts the specific rejection: `res.body.field === "companyId"`,
  `res.body.error === "This company is archived"`, plus a direct query confirming no Lead was
  created.
- **2.2 Composite foreign-key tests.** Added `entityIsolation.test.ts` section 23 (11 new
  tests): same-entity/cross-entity Enquiry qualification, optional unqualified Enquiry, same-
  company/optional/different-company/cross-entity compliance-registration association, and
  same-company/cross-company CompanyContact↔CompanyFacility integrity. The pre-existing raw-SQL
  `Lead.companyId` NOT NULL tests were strengthened to assert
  `/NOT NULL constraint failed/i` specifically (not merely `.rejects.toThrow()`), with an
  added raw-SQL positive control that inserts a valid row and reads it back.
- **2.3 Accurate documentation.** This report and the traceability-matrix update below
  distinguish what is schema-implemented from what is still service-only with no route/UI, and
  neither is marked resolved by the other.

Result: `npm run test:security` **179/179** (168 prior + 11 new), run twice, deterministic.

## 2. DB-B01 — Entity configuration foundation

`EntityConfiguration` (structured columns: `baseCurrency`, `timezone`,
`financialYearStartMonth`, `defaultPaymentTerms`/`defaultDeliveryTerms`/`defaultWarrantyTerms`,
`documentBrandingTemplateRef`) plus a single, explicitly-scoped `extendedSettingsJson` escape
hatch for genuinely flexible settings only — not a catch-all for business-critical values.
`EntityConfigurationAuditLog` records every create/update. `ownerConfiguredAt` stays `null`
until the owner's first explicit save, so repeated initialization code can tell "never
configured" apart from "configured with empty values" and never overwrite a real save.

**Deliberately NOT modeled**: bank-account configuration. No real owner-entered banking data
exists yet, and inventing fields for it is explicitly prohibited by the brief — this is recorded
as a DB-C/DB-D follow-up pending the owner's own data and a separate approval, not silently
added or silently dropped.

**Service only, no route**: `src/lib/entityConfiguration.ts` exposes
`getEntityConfiguration`/`upsertEntityConfiguration`. Authorization is the caller's
responsibility (documented in the module's own header, mirroring every other mutation helper in
this codebase) — no HTTP route exists yet because there is no administrative UI to call one.
That UI is the explicit, recorded future dependency.

Tests: `security-tests/dbB/dbB.test.ts`, "DB-B01" section (4 tests) — null-before-save, create +
`ownerConfiguredAt`, update preserving untouched fields + audit row count, and two entities'
configuration staying independent.

## 3. DB-B02 — Configurable numbering engine

Inspected the existing `NumberSequence`/`reserveLeadNumbers` (Lead numbering) first — left
completely unchanged, as instructed; quotation numbering (`buildQuotationNumber`) is likewise
untouched. The new engine is deliberately separate, per the brief's explicit 4-way split:

1. **Immutable internal identity** — each business record's own `id` (unchanged, pre-existing).
2. **Assigned business reference** — the formatted string this engine returns.
3. **Numbering configuration** — `NumberingConfiguration` (entity + documentType scoped,
   prefix/suffix/padding/periodType/resetPolicy, versioned, only one `active` row per
   (entityId, documentType) enforced by a DB-level partial unique index).
4. **Sequence state** — `NumberingSequenceState` (entity + documentType + periodKey scoped),
   kept separate from configuration so a format change never rewrites or resets a counter.

`src/lib/numberingEngine.ts`:
- `allocateNumberingReference` — a single atomic `UPDATE ... SET currentValue = currentValue + 1`
  (via Prisma `upsert`/`increment`), the same atomic-statement pattern `reserveLeadNumbers`
  already uses. Not count+1, not max+1, not a separate read-then-write pair.
- Must be called with the SAME transaction client as the business-record insert it is for —
  documented in the function's own header and proven by a direct test (a simulated post-
  allocation failure rolls the allocated value back with the rest of the transaction).
- `setNumberingConfiguration` — inserts a new version and deactivates the previous one in the
  same transaction; never touches sequence state.
- `withBoundedNumberingRetry` — retries only Prisma's `P2034`/`P2028` (write-conflict/
  transaction-API) error codes, bounded (default 3 attempts), re-running the WHOLE caller
  operation each time — never the allocation alone — so a retry can never leave an allocated
  reference with no inserted record or vice versa. Not a generic blind-retry wrapper.

**Not yet wired into any live route**: Company/Enquiry/Opportunity/SalesOrder creation routes
do not exist yet (CRM-P1/P2/P3/P8, none authorized for implementation). This is foundation only,
exactly as the brief scoped DB-B.

**Historical reference collision policy (section 7 of the authorization)**: no historical data
is imported, and no production/legacy numbering was inspected (explicitly prohibited). The
documented, verified cutover approach for when CRM-P1 actually goes live is: start each
entity+documentType's `NumberingSequenceState.currentValue` at an owner-approved high-water
mark (read from the owner, not invented or read from production) rather than `0`, which keeps
newly-issued references from colliding with any still-unknown legacy numbering. This is
recorded as a DB-C/CRM-P1 prerequisite decision, not implemented here (there is nothing to
cut over to yet).

### Concurrency (section 6 of the authorization)

`dbB.test.ts`'s "independent-connection concurrency" block uses two genuinely separate
`PrismaClient` instances (own connections, `PRAGMA busy_timeout = 5000` each, WAL mode
inherited from `ensurePrismaReady()`'s prior setup of the same database file) racing 20
concurrent allocations against the same (entityId, documentType, periodKey) counter. Verified:
zero duplicate references, sequence values exactly `1..20` with no gaps or reuse, final
`NumberingSequenceState.currentValue === 20`. This is explicitly distinct from, and does not
rely on, the DB-A security suite's `connection_limit=1`/`isolate:false` configuration, which
that suite's own comments already document as test-isolation only, not concurrency evidence.

Also verified directly: different entities and different document types maintain independent
sequences; a period-scoped sequence is independent from a non-periodic one; a configuration
(format) change does not rewrite or reset an existing counter and the newly-formatted next
reference does not collide with the previously-assigned one; repeated identical configuration
saves do not reset sequence state; `withBoundedNumberingRetry` retries only transient codes,
bounded, and re-runs the whole operation.

## 4. DB-B03 — Configurable master records

**Generic `MasterList`** (one table, not eleven): `category`/`code`/`label`/`entityId`
(`null` = global)/`sortOrder`/`active`/`metadata`. A global row is unique per `(category, code)`
via a DB-level partial unique index (Prisma's own `@@unique` with a nullable `entityId` would
allow duplicate global rows, since SQL treats `NULL` as distinct from `NULL`); an entity-specific
override with the same code is allowed alongside it. Retirement is `active = false` only — rows
are never deleted, preserving historical meaning, per the brief's explicit instruction.
Deliberately scoped to the simple, generic categories (country, currency, industry, company
classification, registration type, address purpose, contact role, loss reason, commercial term)
— no speculative dedicated table per category.

**Explicit, named models for the specifically-approved requirement taxonomy** (not generic
`MasterList` rows, because this content and its subcategory relationships are specifically
approved, not a configurable list): `RequirementCategory`, `RequirementSubcategory`,
`QuestionnaireMapping`. `src/lib/masterData.ts`'s `seedApprovedRequirementTaxonomy()` plants
exactly the three approved categories (New Machinery, Spares, Service) and five questionnaire
mappings (TE-QF-001..005), with Custom Machinery and Process Development/R&D as subcategories
of New Machinery — verbatim as specified, not re-derived or approximated. Idempotent by design
(`upsert` on `code`/`formCode`, create-only — never updates an existing row), verified directly:
re-running the seed after a simulated owner rename does not duplicate rows and does not revert
the owner's edit.

The full questionnaire-upload gating workflow (CRM-P4) is explicitly not implemented here —
only the mapping data it will depend on.

Tests: `dbB.test.ts`'s "DB-B03" section (6 tests).

## 5. Authorization (section 10 of the authorization)

A `masters` `AppModule` entry was added (`packages/shared/src/index.ts`), reusing the existing
module-grant mechanism rather than inventing a parallel one, and added to
`SUPER_ADMIN_ONLY_MODULES` alongside `quotation_sheets` (configuration/numbering/master-data
mutation is super-admin-only by default, matching the existing pattern for the one other
module with no end-user route today). No route exists yet to exercise it through HTTP — both
new service modules (`entityConfiguration.ts`, `numberingEngine.ts`) document, in their own
file headers, that the CALLER is responsible for running `authorizeMutation`/
`authorizeGlobalMutation` (or the equivalent) inside the same transaction before calling them,
exactly as every existing mutation helper in this codebase already does. This is tested at the
service boundary (the service functions themselves, with fixture actors) rather than through an
HTTP route, since no route exists; the future administrative route/UI is the explicit dependency
that would add that authorization call, not something assumed solved by this phase.

## 6. Database safety (section 11)

- `crm.security.db-b.test.sqlite` created via the SAME version-controlled
  `prisma/sql/create_database.sh` every other fresh database in this project uses (its required-
  index verification list extended to also check the two new partial indexes). A small wrapper,
  `scripts/recreate-db-b-test-database.cjs`, deletes and recreates this one disposable file
  before every `npm run test:dbb` run (it is not a preserved database — explicitly denied the
  same treatment the four preserved databases get).
- `dev.local.sqlite`, `security.test.sqlite`, and `crm.security.test.sqlite` — confirmed
  byte-for-byte unchanged (SHA-256, before/after table below).
- `crm.security.v2.test.sqlite` — no schema push, no `--accept-data-loss`, and no structural
  change of any kind was applied to it this round; its content differs from the prior
  checksum only because running `npm run test:security` against it exercises its normal fixture
  reseed cycle (delete-then-recreate fixtures), exactly as every prior DB-A test run has always
  done to this same file. This is ordinary test execution, not a schema or data modification —
  recorded explicitly so the distinction is not lost.
- `RUN_BOOT_MIGRATORS` remains `"false"` in every test config touched this round; no change to
  boot-migrator behavior was made or needed.
- No new runtime or testing dependency was added.

| File | SHA-256 | Status |
|---|---|---|
| `dev.local.sqlite` | `eeaf0807f0bca1cb9a02e52da76a888c40a4254da8c8858f28c946802c17e92b` | unchanged |
| `security.test.sqlite` | `25bd5769050c6923cd5d24f94e7f1eb4d7bb0591a3eb64a82f0ec492c871a50e` | unchanged |
| `crm.security.test.sqlite` | `a766396a958247a9c8206692da5187a7a5bc64b3f945d0de92bee0b7aa645742` | unchanged |
| `crm.security.v2.test.sqlite` | (varies run-to-run; normal fixture reseed, not a schema change) | preserved structurally |

## 7. Verification — actual results

| Check | Result |
|---|---|
| `prisma validate` | valid |
| `prisma generate` | succeeds |
| Fresh DB-B test database initialization | via `create_database.sh`; `integrity_check` ok, `foreign_key_check` no violations, both new partial indexes confirmed present |
| Configuration/authorization service tests | 4 tests (DB-B01) |
| Numbering engine tests (incl. rollback-on-failure, retry bounding) | 12 tests (DB-B02) |
| Independent-connection concurrency | 1 test, 20 concurrent allocations across 2 real connections, zero duplicates/gaps |
| Master-data tests (incl. idempotent reseed, partial-unique global index, retirement) | 6 tests (DB-B03) |
| `npm run test:dbb` total | **22/22**, run three times, deterministic every time |
| Full backend security suite | **179/179** (168 DB-A baseline + 11 preflight-correction tests), run twice |
| Full frontend regression suite | **100/100**, unchanged |
| Backend TypeScript | clean |
| Frontend TypeScript | clean |
| Backend production build (`tsc`) | clean |
| Frontend production build (`vite build`) | succeeds |
| `git diff --check` | clean (CRLF warnings only, exit 0) |
| HEAD | `cd347750e2208dffef63be7d69dc22561fa215ac`, unchanged; no commit |

Baseline before this round: 168 backend / 100 frontend (268 total). After: 179 backend (168 + 11
preflight-correction tests) / 100 frontend, plus 22 DB-B-specific tests in their own isolated
suite (`test:dbb`, not part of the 268/201 counts above since it targets its own database).

## 8. Outstanding — explicitly not claimed resolved by DB-B

Everything listed in sections 12 and 13 of the authorization (DB-C/DB-D/CRM-P1/CRM-P6
requirements) remains outstanding, unchanged by this round. In particular, not resolved here:
bank-account configuration (no fields modeled — see §2 above), the Masters administrative UI,
any Company/Enquiry/Opportunity/SalesOrder create route, the production-cutover high-water-mark
values themselves (only the strategy is documented), REQ-ENT-08 (entity-access grant revocation
route), and everything already listed as outstanding in `P0_RISK_REGISTER.md` and
`IMPLEMENTATION_STATUS_REGISTER.md` from prior rounds.

**DB-B is marked REVIEW_PENDING. Stopped for independent review before DB-C, per instruction.**

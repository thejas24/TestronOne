# CRM-P0-DB — DB-B Independent Review: Targeted Foundation Corrections — Response Matrix

Per "TESTRON ONE — DB-B Independent Review: Targeted Foundation Corrections" (2026-12-12).
HEAD at the start of this round: `cd347750e2208dffef63be7d69dc22561fa215ac`. No commit made
during this round (all changes remain in the working tree, matching the restriction in §12 of
the review brief). This is a finding-by-finding response, section-numbered to match the brief.

## 1. Independent review outcome — acknowledged

No action required. DB-A was not restarted and no broad architecture redesign was undertaken;
every change below is a targeted correction to the existing DB-B foundation.

## 2. Critical: numbering collisions across periods — FIXED

- `formatReference()` (`src/lib/numberingEngine.ts`) now embeds the period discriminator in the
  formatted reference whenever `periodType !== "none"` (e.g. `TE-UAE-OPP-2026-0001`). Continuous
  numbering (`periodType: "none"`) is unaffected and keeps the exact approved default formats.
- `assertValidPeriodResetPolicy()` rejects any `periodType`/`resetPolicy` pairing other than the
  three meaningful ones (`none`↔`never`, `year`↔`yearly`, `month`↔`monthly`); `setNumberingConfiguration`
  calls it before either database statement runs, so an invalid pair is never stored and never
  deactivates a previously valid configuration.
- `periodKeyFor()` now takes the owning entity's own `EntityConfiguration.timezone` as an explicit
  parameter and throws `NumberingConfigurationError` if it is missing or not a valid IANA zone —
  `processTimezone()` (the server process's own timezone) is no longer read anywhere in this
  engine. `allocateNumberingReferenceForEntity()` is the convenience wrapper that resolves it.
- Calendar-period vs. financial-year semantics are documented in `numberingEngine.ts`: `"year"`/
  `"month"` are plain Gregorian calendar periods in the entity's own timezone; `EntityConfiguration.
  financialYearStartMonth` is never read by this engine, and no financial-year-aligned reset
  behaviour exists or is implied.
- New tests (`security-tests/dbB/dbB.test.ts`): continuous allocation across the current year
  boundary, two different years never colliding, monthly allocation across two different months,
  an entity-local-timezone boundary case (a near-midnight UTC instant that is already the next
  calendar day in `Asia/Kolkata`), an invalid period/reset pair rejected without deactivating the
  prior valid configuration, and a periodic configuration with no entity timezone configured
  failing explicitly rather than guessing a default.
- The approved default continuous formats (`TE-IN-CMP-000001` etc.) are unchanged and still pass.

## 3. Numbering configuration changes and historical uniqueness — ADDRESSED (registry + version uniqueness)

Chosen approach: an **immutable allocation/reservation registry**, not a second numbering engine
and not a blanket restriction on changing formats.

- New model `NumberingAllocation` (`schema.prisma`): one row per allocation, written in the SAME
  transaction as the counter increment, with `@@unique([entityId, documentType, reference])` as
  the actual database-level uniqueness proof — not the running counter alone. A configuration
  change (prefix/suffix/padding/period) can now never silently reconstruct a previously issued
  string: the insert would violate this constraint and the whole transaction rolls back.
- `NumberingConfiguration` gained `@@unique([entityId, documentType, version])`, making the
  existing "deactivate-then-insert-next-version" invariant a database guarantee, not only an
  application convention.
- `setNumberingConfiguration` is unchanged in its atomic deactivate+insert transaction behaviour;
  an invalid incoming configuration (per §2's validation) now throws before either statement runs.
- Sequence exhaustion: `allocateNumberingReference` throws `NumberingConfigurationError` if the
  next value would exceed what the configured `padding` can represent, rather than overflowing the
  fixed-width string silently.
- Padding/prefix/suffix bounds are validated (`assertValidFormatBounds`).
- **Explicitly NOT done** (recorded, not silently dropped): Lead's own numbering transition to
  this engine remains a documented CRM-P3 future step (unchanged from the prior round); no
  historical cutover high-water mark was invented, since no real historical reference data is
  available to derive one from — this remains for the owner to supply when CRM-P3 is authorized.
- Gapless numbering is explicitly NOT claimed as a statutory guarantee anywhere in the updated
  documentation.

## 4. Transaction contracts and concurrency evidence — FIXED

- `allocateNumberingReference`'s first parameter is now typed `Prisma.TransactionClient |
  PrismaClient` directly — no call site anywhere in the codebase or its tests casts a transaction
  client to `PrismaClient` any longer (the one place that did, in `dbB.test.ts`, was corrected).
- `P2028` was removed from `RETRYABLE_PRISMA_ERROR_CODES`; only `P2034` (a write-conflict Prisma
  guarantees was rejected before any write took effect) is retried. The reasoning is documented
  inline: a transaction API error is not uniformly safe to retry without knowing the actual commit
  outcome.
- New test: "independent-connection transactions each authorize, allocate, and persist a synthetic
  business record atomically" — two genuinely independent `PrismaClient` connections, each running
  a full transaction that re-checks the actor is active, allocates a reference, and creates a real
  `Company` row, committing or rolling back as one operation. Asserts: no duplicate committed
  references, no partial/orphan business records, and no orphan `NumberingAllocation` rows beyond
  what committed.
- The existing rollback test was strengthened to also assert the `NumberingAllocation` row count is
  unchanged after a simulated post-allocation failure (previously only the counter was checked).
- `withBoundedNumberingRetry`'s own retry-limit and non-transient-error tests are unchanged and
  still pass; its docstring now states explicitly that a retried transaction body must be free of
  non-database side effects (email, webhook), since a retry re-runs the whole function.

## 5. Entity configuration validation and secure mutation boundary — FIXED

- `validateEntityConfigurationPatch()` (`src/lib/entityConfiguration.ts`) validates: `baseCurrency`
  (3-letter uppercase code), `timezone` (valid IANA zone via the existing `isValidTimeZone`
  helper — no new dependency), `financialYearStartMonth` (integer 1–12), the four free-text fields
  (length-capped at 2000 chars), and `extendedSettingsJson` (must be a plain object, at most 16 KB
  serialized, and its optional `version` field must equal `EXTENDED_SETTINGS_SUPPORTED_VERSION`
  (currently `1`) when present).
- New `saveEntityConfiguration()` is the secure, reusable boundary for a user-initiated change:
  calls `authorizeGlobalMutation` (the correct existing helper — entity configuration has no
  "target entity" distinct from the entity it configures, so the global variant applies, not the
  entity-grant-requiring `authorizeMutation`), re-checks the target entity exists and is active,
  re-checks a non-admin actor holds an explicit `UserEntityAccess` grant on that entity, validates
  the patch, and optionally rejects on an optimistic-concurrency conflict (new `EntityConfiguration.
  version` column) — authorization, validation, the configuration write, and the audit-log write
  all happen inside one transaction.
- `upsertEntityConfiguration` remains the low-level, UNAUTHORIZED, UNVALIDATED helper, now
  explicitly documented as reserved for trusted system initialization only (e.g. seeding a new
  entity's defaults) — never for a user-initiated request.
- Entity-field authoritative-relationship note (documented in `entityConfiguration.ts` and here):
  `Entity.legalName`/`address`/`tradeLicense`/`trn`/`standardTermsText`/`bankDetailsText` remain the
  existing, already-live fields on `Entity` itself (unchanged by DB-B); `EntityConfiguration` is a
  separate, additive foundation for currency/timezone/financial-year/commercial defaults/branding —
  it does not duplicate or shadow those `Entity` fields, and no migration of them is proposed here.
  Versioned commercial-template management (distinguishing mutable entity defaults from immutable
  released commercial snapshots) remains assigned to a later phase, not implemented — recorded as
  a requirement, not claimed done. Structured bank-account configuration remains explicitly
  deferred (no real banking values exist or were invented); its future data model, restricted-
  access policy, and phase remain an open requirement, not designed in this round.
- New service-level tests cover: authorized save, an unauthorized role via `allowedRoles`, a
  non-admin actor with no entity grant (rejected) and then with a grant (allowed), a revoked grant
  (rejected again), an inactive target entity, invalid currency/timezone/financial-year-month/JSON
  through the full boundary (not only the standalone validator), a concurrent-edit version
  conflict, and an audit-write failure inside the same transaction rolling back the configuration
  write with it. Independent-entity configuration isolation was already covered and still passes.

## 6. Questionnaire category/subcategory integrity — FIXED

- `RequirementSubcategory` gained `@@unique([categoryId, id])` (the referenced side of a composite
  FK — same pattern `CompanyFacility`/`CompanyTaxRegistration` already use).
- `QuestionnaireMapping.subcategory` now has a composite FK:
  `fields: [categoryId, subcategoryId], references: [categoryId, id]`. A mapping's `categoryId`
  and `subcategoryId` can no longer disagree — the database rejects it with `P2003`.
- `subcategoryId: null` still means "no subcategory"; the composite FK is not evaluated when any
  of its columns is null, so the optional association is unchanged.
- The approved taxonomy and the five questionnaire mappings (`masterData.ts`) are byte-for-byte
  unchanged; the idempotent, create-only seed still never overwrites an owner-entered label.
- New tests: a valid category/subcategory pair accepted, an optional (null) subcategory accepted,
  and a mismatched category/subcategory pair rejected with the specific `P2003` constraint error.

## 7. Master-data initialization and permissions — DOCUMENTED (inventory only; no new mutation service)

- A full inventory (physically modeled / approved defaults seeded / requiring owner configuration /
  mutation services implemented / mutation services deferred) is now in `masterData.ts`'s own
  module docstring and summarized here — see that file for the authoritative version.
- Global-vs-entity-specific `MasterList` semantics are documented explicitly: an entity-specific
  row is a supplementary **addition** alongside the global row of the same `(category, code)`, not
  a hiding override — both coexist in the table; which one a future consuming UI prefers is that
  UI's own decision, not assumed here. Deactivation (`active: false`) preserves the row; this round
  does not claim more than that about history preservation — a future mutation service must itself
  continue to use stable ids.
- No industry list, registration data, commercial terms, or other owner-specific business
  configuration was invented. No Masters UI or public administrative route was built.
- No existing module-grant/role policy was changed; the existing `masters` `AppModule` entry
  (added in the prior DB-B round, following the existing `quotation_sheets` pattern) is unchanged.
  No mutation service was introduced for `MasterList` this round, so there was no new
  authorization boundary to exercise for it (the entity-configuration boundary in §5 is the one
  concrete authorization-boundary deliverable this round).

## 8. Strengthen remaining DB-A constraint assertions — PARTIALLY FIXED

Changed from a generic `rejects.toThrow()` to the specific expected failure for the composite-FK
and NOT-NULL cases the review named directly (`security-tests/entityIsolation.test.ts`):

- Cross-entity Lead→Company, a Lead referencing a non-existent Company, and a cross-entity
  parent-Company association now assert `{ code: "P2003" }` (the composite-FK violation) instead
  of a bare `toThrow()`.
- The two partial-unique-index rejections (a second default `CompanyAddress` for the same
  `(companyId, purpose)`, a second primary `CompanyContact` for the same company) now assert
  `{ code: "P2002" }` — the correct mechanism for those (a unique-index violation, not a
  foreign-key one), rather than being miscategorized as the same kind of failure as the FK cases.
- The two raw-SQL missing/explicit-null `Lead.companyId` tests near line 2952 now assert the
  specific `NOT NULL constraint failed: Lead.companyId` message (the later, already-correct
  duplicate pair near line 3694 was left unchanged).
- **Not re-reviewed this round** (explicitly, per the brief's own "do not repeat the full DB-A
  review" instruction): the self-parent trigger-raised rejections (lines ~3110–3153) remain a
  generic `toThrow()` — a SQLite `RAISE(ABORT, ...)` trigger does not surface as a standard Prisma
  `P2003`/`P2002` code, and asserting its raw driver error text was judged lower-value than the
  cases above within this round's scope; and the `QuotationRevisionSnapshot` duplicate-revision
  unique-constraint test (not a composite-FK case) was left as-is, since §8 named composite-FK
  assertions specifically.

## 9. Database safety and full current-schema regression — FIXED

- A new isolated database, `crm.security.v3.test.sqlite`, was created via the existing, unmodified
  `prisma/sql/create_database.sh` (initial creation only — never `--accept-data-loss` against an
  existing file), containing the complete corrected DB-B schema (the `NumberingAllocation`
  registry, `NumberingConfiguration`'s version-uniqueness constraint, `EntityConfiguration.version`,
  the `QuestionnaireMapping` composite FK).
- `vitest.security.config.ts` and `security-tests/setup/dbGuard.ts` were updated together to point
  at `crm.security.v3.test.sqlite`; `crm.security.v2.test.sqlite` moves from "expected" to
  "explicitly denied," joining `dev.local.sqlite`, `security.test.sqlite`, and
  `crm.security.test.sqlite`. `create_database.sh`'s own exact-name denylist was extended to
  include both `crm.security.v2.test.sqlite` and the new `crm.security.v3.test.sqlite`, so neither
  can be accidentally recreated by a future round.
- The complete existing security suite (179 tests, unchanged baseline) now runs against
  `crm.security.v3.test.sqlite` and passes 179/179.
- `recreate-db-b-test-database.cjs` (the DB-B-specific disposable database) and its own fixed-
  target deletion were not modified this round — it already recreates only its own named,
  disposable file (`crm.security.db-b.test.sqlite`), never a preserved one, and nothing in this
  round's changes altered that behaviour or introduced any further unguarded deletion path.
- Preserved-database checksums (SHA-256, before = the prior round's recorded values in
  `CRM_P0_DB_B_COMPLETION_REPORT.md`, after = this round's actual run):

| File | SHA-256 | Status |
|---|---|---|
| `dev.local.sqlite` | `eeaf0807f0bca1cb9a02e52da76a888c40a4254da8c8858f28c946802c17e92b` | unchanged |
| `security.test.sqlite` | `25bd5769050c6923cd5d24f94e7f1eb4d7bb0591a3eb64a82f0ec492c871a50e` | unchanged |
| `crm.security.test.sqlite` | `a766396a958247a9c8206692da5187a7a5bc64b3f945d0de92bee0b7aa645742` | unchanged |
| `crm.security.v2.test.sqlite` | not touched this round (no longer run against; left on disk) | preserved, now denylisted |

- `RUN_BOOT_MIGRATORS` remains `"false"` in every test config touched this round. No new runtime
  or testing dependency was added.

## 10. Complete verification — actual results

| Check | Result |
|---|---|
| `npx prisma validate` | valid |
| `npx prisma generate` | succeeds |
| Fresh current-schema database initialization (`create_database.sh` → `crm.security.v3.test.sqlite`) | `integrity_check: ok`, `foreign_key_check: no violations`, custom constraints present |
| Backend security suite against the current schema (`npm run test:security`) | **179/179 passed** |
| DB-B foundation suite (`npm run test:dbb`) | **49/49 passed** (was 22; 27 new tests added this round, see §2–§6) |
| New period/reset/format tests | included in the 49 above |
| Independent-connection transaction tests | included in the 49 above (concurrency-counter test + the new business-record transaction test) |
| Configuration authorization and validation tests | included in the 49 above |
| Questionnaire composite-FK tests | included in the 49 above |
| Frontend regression suite (`npm test`, apps/web) | **100/100 passed**, unchanged |
| Backend TypeScript check (`npx tsc --noEmit`) | clean |
| Frontend TypeScript check + build (`npm run build`, apps/web) | clean; production build succeeds |
| Backend production build (`npx tsc -p tsconfig.json`) | succeeds |
| Database integrity / foreign-key checks | clean (via `create_database.sh`'s own gates) |
| Preserved-database before/after checksums | unchanged for the three byte-comparable files (§9 table) |
| `git diff --check` | clean (CRLF warnings only, same as the existing baseline) |

**Combined regression:** 179 security + 49 DB-B + 100 frontend = **328** (up from the review
brief's stated 301 baseline: +27 DB-B tests, 0 removed). No existing assertion was removed to
achieve a passing result; two assertions were tightened (specific error codes/messages replacing
generic `toThrow()`, per §8) and one existing test's expected literal reference strings were
updated to match the corrected, period-aware formatted output (§2), not weakened.

## 11. Evidence and documentation

This document is the finding-by-finding response matrix. A packaged delta archive
(`Testron-ONE-CRM-P0-DB-B-Corrections.zip`) was not produced in this round — zip packaging was
not available as a tool action in this session; the corrected source, this response matrix, and
the actual test/build output above (captured verbatim) are the evidence of record instead. The
owner or a later session can assemble the archive from the current working tree (all changes are
plain file edits, listed in `git status`) if a packaged artifact is specifically required before
the next review step.

Corrections made to prior claims (per the brief's explicit instruction not to repeat a
mischaracterization):
- No test introduced this round is described as an "authorization test" when it exercises only
  configuration validation or write mechanics — §5's service tests are explicitly labeled
  "authorized save" / "rejects an unauthorized role" etc. only where `authorizeGlobalMutation`'s
  own role/module/active-user re-check is the thing actually being exercised; the plain validation
  tests are labeled as validation tests.
- `crm.security.v2.test.sqlite` is not described as byte-identical anywhere in this document —
  it was not run against this round, and its prior-round caveat (content differs only by its own
  normal fixture-reseed cycle, not a schema change) is left exactly as the prior report stated it.
- No historical cutover strategy is marked verified anywhere in this document; §3 records it as
  still pending real historical reference data from the owner.

Outstanding DB-C, DB-D, CRM-P1, and CRM-P6 requirements are unchanged and are not addressed here.

## 12. Restrictions and stop condition — observed

HEAD remained `cd347750e2208dffef63be7d69dc22561fa215ac` throughout this round. No Git commit was
made. No historical migration was performed. No `--accept-data-loss` or other data-loss-accepting
operation was run. No preserved database (`dev.local.sqlite`, `security.test.sqlite`,
`crm.security.test.sqlite`, `crm.security.v2.test.sqlite`) was modified — see §9's checksum table.
No production or GCP access occurred. No new dependency was added (`package.json` files are
unchanged by this round). No Masters UI, no Company Master implementation, and no DB-C work was
built. This document stops here, for independent review, per §12's explicit instruction.

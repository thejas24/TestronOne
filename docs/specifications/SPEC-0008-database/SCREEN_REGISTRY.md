# SPEC-0008 · database

Module version: pending · API: 0.0.0-draft · Schema: pending · Registry revision: 002

Owner: Thejas Dharmaraj · Baseline acceptance pending

[API contract](API_CONTRACT.yaml) · [Data dictionary](DATABASE_SCHEMA.md) · [Relationships](ER_DIAGRAM.mmd) · [Policy](../VERSIONING_POLICY.md)

## Scope

Source inventory only. Confirm business workflow and scope against [module discovery](../../03-modules/MODULES.md).

## Screens

Sources: apps/web/src/app/router.tsx and nav-config.ts. Route presence does not establish working integration.

|Screen ID|Path|Frontend|API mapping|Permissions / entity|Tests / acceptance|
|---|---|---|---|---|---|

No dedicated route identified. Review embedded controls and backend-only work.

## Backend and API register

|API ID|Method|Path|Handler source|
|---|---|---|---|
|SPEC-0008-API-001|GET|/api/health|apps/api/src/app.ts|

## Field mappings and business rules

|Requirement ID|Screen / control|API property|Backend ID / rule|Table / column ID|Validation / audit|Test reference|
|---|---|---|---|---|---|---|

## Automated test references

IDs identify suites. Use the full test title to identify each assertion scenario. Registration alone does not imply execution or coverage.

|Test ID|Source|
|---|---|
|SPEC-0008-TC-001|apps/api/security-tests/dbB/dbB.test.ts|
|SPEC-0008-TC-002|apps/api/security-tests/dbC00/dbC00.test.ts|
|SPEC-0008-TC-003|apps/api/security-tests/dbC01/dbC01.test.ts|
|SPEC-0008-TC-004|apps/api/security-tests/dbC02/dbC02PathGuard.test.ts|
|SPEC-0008-TC-005|apps/api/security-tests/dbC03/dbC03ProcessStartup.test.ts|
|SPEC-0008-TC-006|apps/api/security-tests/dbC03/dbC03StartupGate.test.ts|
|SPEC-0008-TC-007|apps/api/security-tests/dbC04/dbC04IndependentReviewCorrections.test.ts|
|SPEC-0008-TC-008|apps/api/security-tests/dbC04/dbC04Lifecycle.test.ts|
|SPEC-0008-TC-009|apps/api/security-tests/dbC04/dbC04ProhibitedIntegrationRefusal.test.ts|
|SPEC-0008-TC-010|apps/api/security-tests/dbC04/dbC04RealSuiteConcurrency.test.ts|
|SPEC-0008-TC-011|apps/api/security-tests/dbC04/dbC04RegressionFailurePropagation.test.ts|
|SPEC-0008-TC-012|apps/api/security-tests/dbC04/dbC04RunScopedStartupPolicy.test.ts|
|SPEC-0008-TC-013|apps/api/security-tests/dbC05/dbC05ConfigurationInitializer.test.ts|
|SPEC-0008-TC-014|apps/api/security-tests/dbC05/dbC07bConfigurationVerification.test.ts|
|SPEC-0008-TC-015|apps/api/security-tests/dbC07b/dbC07bStaticAuthorization.test.ts|

## Addenda

|Addendum ID|Targets|Before and proposed behaviour|Impact and rollback|Acceptance criteria|Decision and date|
|---|---|---|---|---|---|

## Change history

|Change ID|Date / author|Targets and layer|Before → after and reason|Files / evidence|Addendum / approval|Versions / commit|
|---|---|---|---|---|---|---|
|CHG-000001|2026-12-19 / Codex|SPEC-0008 documentation|Initial source inventory for traceability|Four files in this folder|Owner requested setup|Unreleased|
|CHG-000003|2026-12-19 / Codex|SPEC-0008 quality|Quality tooling, Express request type relocation and test fixture cleanup in dbC04 and dbC07b|[Checks](../SESSION_HANDOVER.md)|Owner requested quality maintenance|No functional version change|
|CHG-000033|2026-12-23 / Claude|Dev database data only (A-LEGACY-ACTIVE dev.local.sqlite); no schema or code change to the app|Before: 19 sample companies (16 contacts, 18 addresses, 8 company history rows), 51 sample leads (94 activities, 5 documents with files, 4 draft quotations), 14 sample enquiries, 14 requirement-form requests; lead counter LD-2026=51; admin@local.test active. After: all removed; lead counter 0; admin@local.test deactivated (admin@admin.com already inactive). Kept: entities, settings, 257 entity countries, numbering formats, company counters and the append-only NumberingAllocation log (company numbers continue at TE-UAE-CMP-000012 / TE-IN-CMP-000009), Masters lists and audit, requirement-form setup, 16 demo products, permission history, all user rows. Owner decisions 2026-12-23: remove all CRM sample data incl. the 4 draft quotations; keep products; keep company counters (restart rejected because it would mean lifting the numbering log's delete protection); restart lead numbers; deactivate the two sample admins|apps/api/scripts/cleanup-sample-data.ts (dry run by default, --apply; dev-DB guard; one transaction; refuses unless the owner account is an active Super Admin and every document file is found). Backups: backups/local-dev/dev.local.sqlite.pre-cleanup-20261223 (VACUUM INTO, integrity ok) and backups/local-dev/uploads-pre-cleanup-20261223 (5 files). After: integrity ok, 0 foreign key violations, app pages load empty without errors. Empty folders under apps/api/uploads-local/lead-documents left in place|Owner approved 2026-12-23 ("yes go ahead with the backup and clean-up")|Committed 9054e6f (script and records; database files are not in git)|
|CHG-000034|2026-12-23 / Claude|API platform (apps/api/src/lib/asyncRouteErrors.ts, app.ts)|Review fix: an async route handler that failed was never passed to the error handler, so Node stopped the whole API server (reproduced with a Sales lead delete). Express's per-route call now forwards a rejected promise to next(err), so it becomes the existing logged 500 with a request id. No new dependency.|Security 247/247, web 139/139, API unit 53/53, typechecks, web build and spec check pass; checked in Chrome at 390 px as test Sales and Admin users; new test confirms a 500 and no unhandled rejection|Owner review 2026-12-23: "yes fix all with your recommendations"|Committed dc5fa23|
|CHG-000037|2026-12-23 / Claude|Root package.json devDependencies (no database change)|Added country-region-data ^4.1.0 (MIT, (c) Benjamin Keen), development only, read once by scripts/generate-states.cjs to write apps/web/src/data/states.json (248 countries, 4,380 state names). Nothing from the package ships; the generated JSON does. country-state-city was installed first, found to be GPL-3.0, removed, and package.json and the lockfile confirmed unchanged before the MIT package was added|npm ls shows only country-region-data; web build and tests pass|Owner chose country-region-data 2026-12-23 after the GPL finding|Unreleased, not committed|
|CHG-000038|2026-12-23 / Claude|Dev database data only (A-LEGACY-ACTIVE); no schema change|12 MasterList rows (category registrationType, country in metadata) and their MasterListAuditLog rows added by scripts/seed-master-lists.ts; browser check added tax numbers to test companies 26 and 27 (company 27 "Browser Check India Polymers Pvt Ltd" created). CompanyTaxRegistration used for the first time|Backups backups/local-dev/dev.local.sqlite.pre-regtypes-20261223 (before seeding) and dev.local.sqlite.pre-regbrowser-20261223 (before the browser check)|Owner approved the plan 2026-12-23; test data kept|Unreleased, not committed|
|CHG-000040|2026-12-23 / Claude|Lead table (schema change, additive)|Lead gains dealValueMinor BIGINT NULL and dealCurrency TEXT NULL (SPEC-0004-ADD-006). initial_create.sql regenerated (verify AGREE). Dev DB: backup pre-dealvalue-20261223, then the Lead table rebuilt in one transaction from the exact initial_create.sql definition (not ALTER TABLE ADD COLUMN, which would store a different DDL text and fail the startup schema-fingerprint gate); 5 rows kept, 10 indexes recreated, foreign_key_check and integrity_check ok, fingerprint MATCH. Browser-check data (backup pre-dealbrowser-20261223): two test leads TE-20261206 (Won, AED 130,000.50) and TE-20261207 (Lost, USD 40,000.00) on test company 26; TE-20261206 was set to Quotation Released directly in the dev DB first, because only the quotation wizard (on hold) can release; a temporary contact added and removed on company 26|Security 267/267 (4 new), web 162/162 (6 new or rewritten), API unit and shared 61/61 (4 new), typechecks, verify_initial_create_sql AGREE, web build and spec check (112 operations, no existing id shifted) pass; browser-checked at 1440, 1024 and 390 px as Super Admin and test Sales|Approved plan 2026-12-23|Unreleased|
|CHG-000089|2026-12-28 / Claude|QuoteRevision table (schema change, additive)|QuoteRevision gains updatedById INTEGER NULL with a foreign key to User (relation QuoteRevisionUpdater), added as the last column so no existing column id shifts; SPEC-0005 relation ids from REL-015 move up by one (used only in that DATABASE_SCHEMA.md). initial_create.sql regenerated (verify AGREE). Dev DB: backup pre-updatedby-20261228, then the QuoteRevision table rebuilt in one transaction from the exact initial_create.sql definition (legacy_alter_table on for the rename, because LeadDocument and QuoteRevisionCosting triggers name the table); 9 rows kept, 4 indexes and 6 triggers recreated, foreign_key_check and integrity_check ok, fingerprint MATCH (tried first on a copy)|Security suite (2 new tests; known leads-sort timeout only), API unit 211/211, typechecks, verify_initial_create_sql AGREE, spec check|Owner decision 2026-12-28|Unreleased|

## Versions and acceptance

|Date|Module|API|Schema|Revision|Changes|Decision / evidence|
|---|---|---|---|---|---|---|

## Pending work

Confirm ownership, history and versions. Review fields, permissions, workflows, tests and dependencies before acceptance. Preserve prior decisions and record superseding revisions here.

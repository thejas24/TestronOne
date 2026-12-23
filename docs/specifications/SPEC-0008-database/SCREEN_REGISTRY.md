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

## Versions and acceptance

|Date|Module|API|Schema|Revision|Changes|Decision / evidence|
|---|---|---|---|---|---|---|

## Pending work

Confirm ownership, history and versions. Review fields, permissions, workflows, tests and dependencies before acceptance. Preserve prior decisions and record superseding revisions here.

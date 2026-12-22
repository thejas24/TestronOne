# SPEC-0013 · quotation-sheets

Module version: pending · API: 0.0.0-draft · Schema: pending · Registry revision: 002

Owner: Thejas Dharmaraj · Baseline acceptance pending

[API contract](API_CONTRACT.yaml) · [Data dictionary](DATABASE_SCHEMA.md) · [Relationships](ER_DIAGRAM.mmd) · [Policy](../VERSIONING_POLICY.md)

## Scope

Source inventory only. Confirm business workflow and scope against [module discovery](../../03-modules/MODULES.md).

## Screens

Sources: apps/web/src/app/router.tsx and nav-config.ts. Route presence does not establish working integration.

|Screen ID|Path|Frontend|API mapping|Permissions / entity|Tests / acceptance|
|---|---|---|---|---|---|
|SPEC-0013-SCR-001|/masters|Retired 2026-12-23: the page now belongs to master-data as SPEC-0019-SCR-001 (SPEC-0019-ADD-001)|n/a|n/a|n/a|

## Backend and API register

|API ID|Method|Path|Handler source|
|---|---|---|---|
|SPEC-0013-API-001|GET|/api/quotation-sheets/preview|apps/api/src/routes/quotationSheets.ts|
|SPEC-0013-API-002|GET|/api/quotation-sheets/layout|apps/api/src/routes/quotationSheets.ts|
|SPEC-0013-API-003|GET|/api/quotation-sheets|apps/api/src/routes/quotationSheets.ts|
|SPEC-0013-API-004|PUT|/api/quotation-sheets/layout|apps/api/src/routes/quotationSheets.ts|

## Field mappings and business rules

|Requirement ID|Screen / control|API property|Backend ID / rule|Table / column ID|Validation / audit|Test reference|
|---|---|---|---|---|---|---|

## Addenda

|Addendum ID|Targets|Before and proposed behaviour|Impact and rollback|Acceptance criteria|Decision and date|
|---|---|---|---|---|---|

## Change history

|Change ID|Date / author|Targets and layer|Before → after and reason|Files / evidence|Addendum / approval|Versions / commit|
|---|---|---|---|---|---|---|
|CHG-000001|2026-12-19 / Codex|SPEC-0013 documentation|Initial source inventory for traceability|Four files in this folder|Owner requested setup|Unreleased|
|CHG-000003|2026-12-19 / Codex|SPEC-0013 quality|Unused schema import removed in quotationWizardSheetSave.ts|[Checks](../SESSION_HANDOVER.md)|Owner requested quality maintenance|No functional version change|

## Versions and acceptance

|Date|Module|API|Schema|Revision|Changes|Decision / evidence|
|---|---|---|---|---|---|---|

## Pending work

Confirm ownership, history and versions. Review fields, permissions, workflows, tests and dependencies before acceptance. Preserve prior decisions and record superseding revisions here.

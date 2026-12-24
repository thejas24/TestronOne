# SPEC-0015 · reports

Module version: pending · API: 0.0.0-draft · Schema: pending · Registry revision: 001

Owner: Thejas Dharmaraj · Baseline acceptance pending

[API contract](API_CONTRACT.yaml) · [Data dictionary](DATABASE_SCHEMA.md) · [Relationships](ER_DIAGRAM.mmd) · [Policy](../VERSIONING_POLICY.md)

## Scope

Source inventory only. Confirm business workflow and scope against [module discovery](../../03-modules/MODULES.md).

## Screens

Sources: apps/web/src/app/router.tsx and nav-config.ts. Route presence does not establish working integration.

|Screen ID|Path|Frontend|API mapping|Permissions / entity|Tests / acceptance|
|---|---|---|---|---|---|
|SPEC-0015-SCR-001|/reports|Placeholder|Review|Review|Pending|

## Backend and API register

|API ID|Method|Path|Handler source|
|---|---|---|---|
|SPEC-0015-API-001|GET|/api/reports/edit-audit/export|apps/api/src/routes/reports.ts|
|SPEC-0015-API-002|GET|/api/reports/edit-audit|apps/api/src/routes/reports.ts|
|SPEC-0015-API-003|GET|/api/reports/export/{tab}|apps/api/src/routes/reports.ts|
|SPEC-0015-API-004|GET|/api/reports|apps/api/src/routes/reports.ts|

## Field mappings and business rules

|Requirement ID|Screen / control|API property|Backend ID / rule|Table / column ID|Validation / audit|Test reference|
|---|---|---|---|---|---|---|

## Addenda

|Addendum ID|Targets|Before and proposed behaviour|Impact and rollback|Acceptance criteria|Decision and date|
|---|---|---|---|---|---|

## Change history

|Change ID|Date / author|Targets and layer|Before → after and reason|Files / evidence|Addendum / approval|Versions / commit|
|---|---|---|---|---|---|---|
|CHG-000001|2026-12-19 / Codex|SPEC-0015 documentation|Initial source inventory for traceability|Four files in this folder|Owner requested setup|Unreleased|
|CHG-000067|2026-12-24 / Claude|Pipeline value reads the new quotations (SPEC-0005-ADD-002 Phase 6)|Open pipeline, weighted forecast and released-by-month read the old Quotation table (grand total) → the new tables: each open lead's live issued revision total before tax, and each issued revision's total before tax in the month it was approved; drafts count 0 until issued. Currencies are still summed (P0-R05 unchanged; the dashboard withholds the totals)|apps/api/src/lib/pipelineValue.ts (used by lib/dashboardStats.ts and lib/leadReports.ts). Checks: security 282/282, API unit 128/128, shared 69/69, web 193/193, typecheck clean, lint 0 warnings, web build OK, spec check PASS (31 modules, 134 operations)|SPEC-0005-ADD-002 plan ("point pipelineValue, dashboardStats, expiringQuotations and leadReports at the new tables"), owner approval 2026-12-24|Committed as e1db8d9 on branch quotation-module; fast-forwarded into master 2026-12-24, unreleased|

## Versions and acceptance

|Date|Module|API|Schema|Revision|Changes|Decision / evidence|
|---|---|---|---|---|---|---|

## Pending work

Confirm ownership, history and versions. Review fields, permissions, workflows, tests and dependencies before acceptance. Preserve prior decisions and record superseding revisions here.

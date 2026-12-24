# SPEC-0016 · reminders

Module version: pending · API: 0.0.0-draft · Schema: pending · Registry revision: 002

Owner: Thejas Dharmaraj · Baseline acceptance pending

[API contract](API_CONTRACT.yaml) · [Data dictionary](DATABASE_SCHEMA.md) · [Relationships](ER_DIAGRAM.mmd) · [Policy](../VERSIONING_POLICY.md)

## Scope

Source inventory only. Confirm business workflow and scope against [module discovery](../../03-modules/MODULES.md).

## Screens

Sources: apps/web/src/app/router.tsx and nav-config.ts. Route presence does not establish working integration.

|Screen ID|Path|Frontend|API mapping|Permissions / entity|Tests / acceptance|
|---|---|---|---|---|---|
|SPEC-0016-SCR-001|/reminders|Placeholder|Review|Review|Pending|

## Backend and API register

|API ID|Method|Path|Handler source|
|---|---|---|---|
|SPEC-0016-API-001|GET|/api/reminders|apps/api/src/routes/reminders.ts|

## Field mappings and business rules

|Requirement ID|Screen / control|API property|Backend ID / rule|Table / column ID|Validation / audit|Test reference|
|---|---|---|---|---|---|---|

## Addenda

|Addendum ID|Targets|Before and proposed behaviour|Impact and rollback|Acceptance criteria|Decision and date|
|---|---|---|---|---|---|

## Change history

|Change ID|Date / author|Targets and layer|Before → after and reason|Files / evidence|Addendum / approval|Versions / commit|
|---|---|---|---|---|---|---|
|CHG-000001|2026-12-19 / Codex|SPEC-0016 documentation|Initial source inventory for traceability|Four files in this folder|Owner requested setup|Unreleased|
|CHG-000003|2026-12-19 / Codex|SPEC-0016 quality|Unused ExpiringRow type removed in expiringQuotations.ts|[Checks](../SESSION_HANDOVER.md)|Owner requested quality maintenance|No functional version change|
|CHG-000067|2026-12-24 / Claude|Expiring quotations read the new quotations (SPEC-0005-ADD-002 Phase 6)|Expiring and expired quotations from the old Quotation table (released, validity days from the sent or released date) → the new tables: an issued revision with a valid-until date, on an open quote with no answer and a lead that is not closed; expiring soon within 7 days as before|apps/api/src/lib/expiringQuotations.ts (routes/reminders.ts). Checks: security 282/282, API unit 128/128, shared 69/69, web 193/193, typecheck clean, lint 0 warnings, web build OK, spec check PASS (31 modules, 134 operations)|SPEC-0005-ADD-002 plan, owner approval 2026-12-24|Committed as e1db8d9 on branch quotation-module; fast-forwarded into master 2026-12-24, unreleased|

## Versions and acceptance

|Date|Module|API|Schema|Revision|Changes|Decision / evidence|
|---|---|---|---|---|---|---|

## Pending work

Confirm ownership, history and versions. Review fields, permissions, workflows, tests and dependencies before acceptance. Preserve prior decisions and record superseding revisions here.

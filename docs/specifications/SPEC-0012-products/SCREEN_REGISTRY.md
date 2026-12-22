# SPEC-0012 · products

Module version: pending · API: 0.0.0-draft · Schema: pending · Registry revision: 001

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
|SPEC-0012-API-001|GET|/api/products|apps/api/src/routes/products.ts|
|SPEC-0012-API-002|GET|/api/products/manage|apps/api/src/routes/products.ts|
|SPEC-0012-API-003|POST|/api/products|apps/api/src/routes/products.ts|
|SPEC-0012-API-004|PATCH|/api/products/{id}|apps/api/src/routes/products.ts|
|SPEC-0012-API-005|DELETE|/api/products/{id}|apps/api/src/routes/products.ts|

## Field mappings and business rules

|Requirement ID|Screen / control|API property|Backend ID / rule|Table / column ID|Validation / audit|Test reference|
|---|---|---|---|---|---|---|

## Addenda

|Addendum ID|Targets|Before and proposed behaviour|Impact and rollback|Acceptance criteria|Decision and date|
|---|---|---|---|---|---|

## Change history

|Change ID|Date / author|Targets and layer|Before → after and reason|Files / evidence|Addendum / approval|Versions / commit|
|---|---|---|---|---|---|---|
|CHG-000001|2026-12-19 / Codex|SPEC-0012 documentation|Initial source inventory for traceability|Four files in this folder|Owner requested setup|Unreleased|

## Versions and acceptance

|Date|Module|API|Schema|Revision|Changes|Decision / evidence|
|---|---|---|---|---|---|---|

## Pending work

Confirm ownership, history and versions. Review fields, permissions, workflows, tests and dependencies before acceptance. Preserve prior decisions and record superseding revisions here.

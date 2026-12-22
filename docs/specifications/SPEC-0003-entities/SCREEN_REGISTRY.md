# SPEC-0003 · entities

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
|SPEC-0003-API-001|GET|/api/entities|apps/api/src/routes/entities.ts|
|SPEC-0003-API-002|GET|/api/entities/admin|apps/api/src/routes/entities.ts|
|SPEC-0003-API-003|POST|/api/entities|apps/api/src/routes/entities.ts|
|SPEC-0003-API-004|PATCH|/api/entities/{id}|apps/api/src/routes/entities.ts|

## Field mappings and business rules

|Requirement ID|Screen / control|API property|Backend ID / rule|Table / column ID|Validation / audit|Test reference|
|---|---|---|---|---|---|---|

## Automated test references

IDs identify suites. Use the full test title to identify each assertion scenario. Registration alone does not imply execution or coverage.

|Test ID|Source|
|---|---|
|SPEC-0003-TC-001|apps/web/src/app/entity-selector.test.tsx|
|SPEC-0003-TC-002|apps/api/security-tests/entityIsolation.test.ts|

## Addenda

|Addendum ID|Targets|Before and proposed behaviour|Impact and rollback|Acceptance criteria|Decision and date|
|---|---|---|---|---|---|

## Change history

|Change ID|Date / author|Targets and layer|Before → after and reason|Files / evidence|Addendum / approval|Versions / commit|
|---|---|---|---|---|---|---|
|CHG-000001|2026-12-19 / Codex|SPEC-0003 documentation|Initial source inventory for traceability|Four files in this folder|Owner requested setup|Unreleased|
|CHG-000003|2026-12-19 / Codex|SPEC-0003 quality|Entity isolation test import cleanup and suite mapping|[Checks](../SESSION_HANDOVER.md)|Owner requested quality maintenance|No functional version change|
|CHG-000030|2026-12-23 / Claude|Entities (consumer of SPEC-0019-ADD-001)|Entity profile (existing PATCH /api/entities/{id}) and settings (saveEntityConfiguration, new PUT /api/masters/entities/{id}/configuration) are edited from Masters by Super Admin; Admin reads granted entities only. Country routing now accepts list display names via countryRoutingKey|See SPEC-0019 CHG-000030|SPEC-0019-ADD-001 approved 2026-12-23|Committed a7285fc|

## Versions and acceptance

|Date|Module|API|Schema|Revision|Changes|Decision / evidence|
|---|---|---|---|---|---|---|

## Pending work

Confirm ownership, history and versions. Review fields, permissions, workflows, tests and dependencies before acceptance. Preserve prior decisions and record superseding revisions here.

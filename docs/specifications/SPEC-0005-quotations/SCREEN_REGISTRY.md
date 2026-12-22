# SPEC-0005 · quotations

Module version: pending · API: 0.0.0-draft · Schema: pending · Registry revision: 002

Owner: Thejas Dharmaraj · Baseline acceptance pending

[API contract](API_CONTRACT.yaml) · [Data dictionary](DATABASE_SCHEMA.md) · [Relationships](ER_DIAGRAM.mmd) · [Policy](../VERSIONING_POLICY.md)

## Scope

Source inventory only. Confirm business workflow and scope against [module discovery](../../03-modules/MODULES.md).

## Screens

Sources: apps/web/src/app/router.tsx and nav-config.ts. Route presence does not establish working integration.

|Screen ID|Path|Frontend|API mapping|Permissions / entity|Tests / acceptance|
|---|---|---|---|---|---|
|SPEC-0005-SCR-001|/quotations|Placeholder|Review|Review|Pending|

## Backend and API register

|API ID|Method|Path|Handler source|
|---|---|---|---|
|SPEC-0005-API-001|GET|/api/quotations/{leadId}/changes|apps/api/src/routes/quotations.ts|
|SPEC-0005-API-002|GET|/api/quotations|apps/api/src/routes/quotations.ts|
|SPEC-0005-API-003|GET|/api/quotations/line-item-sources|apps/api/src/routes/quotations.ts|
|SPEC-0005-API-004|POST|/api/quotations/{leadId}/start|apps/api/src/routes/quotations.ts|
|SPEC-0005-API-005|PATCH|/api/quotations/{leadId}/outcome|apps/api/src/routes/quotations.ts|
|SPEC-0005-API-006|POST|/api/quotations/{leadId}/copy-line-items|apps/api/src/routes/quotations.ts|
|SPEC-0005-API-007|POST|/api/quotations/{leadId}/revision|apps/api/src/routes/quotations.ts|
|SPEC-0005-API-008|PATCH|/api/quotations/{leadId}/draft|apps/api/src/routes/quotations.ts|
|SPEC-0005-API-009|PATCH|/api/quotations/{leadId}/step/{step}|apps/api/src/routes/quotations.ts|
|SPEC-0005-API-010|GET|/api/quotations/{leadId}|apps/api/src/routes/quotations.ts|
|SPEC-0005-API-011|POST|/api/quotations/{leadId}/preview-pdf|apps/api/src/routes/quotations.ts|
|SPEC-0005-API-012|POST|/api/quotations/{leadId}/preview-html|apps/api/src/routes/quotations.ts|
|SPEC-0005-API-013|POST|/api/quotations/{leadId}/submit|apps/api/src/routes/quotations.ts|

## Field mappings and business rules

|Requirement ID|Screen / control|API property|Backend ID / rule|Table / column ID|Validation / audit|Test reference|
|---|---|---|---|---|---|---|

## Addenda

|Addendum ID|Targets|Before and proposed behaviour|Impact and rollback|Acceptance criteria|Decision and date|
|---|---|---|---|---|---|

## Change history

|Change ID|Date / author|Targets and layer|Before → after and reason|Files / evidence|Addendum / approval|Versions / commit|
|---|---|---|---|---|---|---|
|CHG-000001|2026-12-19 / Codex|SPEC-0005 documentation|Initial source inventory for traceability|Four files in this folder|Owner requested setup|Unreleased|
|CHG-000003|2026-12-19 / Codex|SPEC-0005 quality|Unused quotation imports and type cleanup in quotation.ts, expiringQuotations.ts and routes/quotations.ts|[Checks](../SESSION_HANDOVER.md)|Owner requested quality maintenance|No functional version change|

## Versions and acceptance

|Date|Module|API|Schema|Revision|Changes|Decision / evidence|
|---|---|---|---|---|---|---|

## Pending work

Confirm ownership, history and versions. Review fields, permissions, workflows, tests and dependencies before acceptance. Preserve prior decisions and record superseding revisions here.

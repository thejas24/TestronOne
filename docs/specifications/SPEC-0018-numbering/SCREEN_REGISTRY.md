# SPEC-0018 · numbering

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

No dedicated HTTP operation identified.

## Field mappings and business rules

|Requirement ID|Screen / control|API property|Backend ID / rule|Table / column ID|Validation / audit|Test reference|
|---|---|---|---|---|---|---|

## Addenda

|Addendum ID|Targets|Before and proposed behaviour|Impact and rollback|Acceptance criteria|Decision and date|
|---|---|---|---|---|---|

## Change history

|Change ID|Date / author|Targets and layer|Before → after and reason|Files / evidence|Addendum / approval|Versions / commit|
|---|---|---|---|---|---|---|
|CHG-000001|2026-12-19 / Codex|SPEC-0018 documentation|Initial source inventory for traceability|Four files in this folder|Owner requested setup|Unreleased|
|CHG-000030|2026-12-23 / Claude|Numbering (consumer of SPEC-0019-ADD-001)|Super Admin can change prefix, suffix and padding per entity and document type from Masters (PUT /api/masters/entities/{id}/numbering/{documentType}); each change is a new NumberingConfiguration version through setNumberingConfiguration, and issued numbers never change|See SPEC-0019 CHG-000030|SPEC-0019-ADD-001 approved 2026-12-23|Committed a7285fc|

## Versions and acceptance

|Date|Module|API|Schema|Revision|Changes|Decision / evidence|
|---|---|---|---|---|---|---|

## Pending work

Confirm ownership, history and versions. Review fields, permissions, workflows, tests and dependencies before acceptance. Preserve prior decisions and record superseding revisions here.

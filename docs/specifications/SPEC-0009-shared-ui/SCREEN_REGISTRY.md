# SPEC-0009 · shared-ui

Module version: pending · API: 0.0.0-draft · Schema: pending · Registry revision: 002

Owner: Thejas Dharmaraj · Baseline acceptance pending

[API contract](API_CONTRACT.yaml) · [Data dictionary](DATABASE_SCHEMA.md) · [Relationships](ER_DIAGRAM.mmd) · [Policy](../VERSIONING_POLICY.md)

## Scope

Source inventory only. Confirm business workflow and scope against [module discovery](../../03-modules/MODULES.md).

## Screens

Sources: apps/web/src/app/router.tsx and nav-config.ts. Route presence does not establish working integration.

|Screen ID|Path|Frontend|API mapping|Permissions / entity|Tests / acceptance|
|---|---|---|---|---|---|
|SPEC-0009-SCR-001|/dev/design-system|Development only|Review|Review|Pending|
|SPEC-0009-SCR-002|/dev/design-vision|Development only|Review|Review|Pending|

## Backend and API register

|API ID|Method|Path|Handler source|
|---|---|---|---|

No dedicated HTTP operation identified.

## Field mappings and business rules

|Requirement ID|Screen / control|API property|Backend ID / rule|Table / column ID|Validation / audit|Test reference|
|---|---|---|---|---|---|---|

## Automated test references

IDs identify suites. Use the full test title to identify each assertion scenario. Registration alone does not imply execution or coverage.

|Test ID|Source|
|---|---|
|SPEC-0009-TC-001|apps/web/src/App.test.tsx|
|SPEC-0009-TC-002|apps/web/src/api/http.test.ts|
|SPEC-0009-TC-003|apps/web/src/app/router.test.tsx|
|SPEC-0009-TC-004|apps/web/src/app/shell-notification.test.tsx|
|SPEC-0009-TC-005|apps/web/src/app/shell.test.tsx|
|SPEC-0009-TC-006|apps/web/src/components/illustrations/testron-extruder.test.tsx|
|SPEC-0009-TC-007|apps/web/src/components/ui/button.test.tsx|
|SPEC-0009-TC-008|apps/web/src/components/ui/chart.test.tsx|
|SPEC-0009-TC-009|apps/web/src/components/ui/empty-state.test.tsx|
|SPEC-0009-TC-010|apps/web/src/components/ui/status-badge.test.tsx|
|SPEC-0009-TC-011|apps/web/src/pages/coming-soon-page.test.tsx|

## Addenda

|Addendum ID|Targets|Before and proposed behaviour|Impact and rollback|Acceptance criteria|Decision and date|
|---|---|---|---|---|---|

## Change history

|Change ID|Date / author|Targets and layer|Before → after and reason|Files / evidence|Addendum / approval|Versions / commit|
|---|---|---|---|---|---|---|
|CHG-000001|2026-12-19 / Codex|SPEC-0009 documentation|Initial source inventory for traceability|Four files in this folder|Owner requested setup|Unreleased|
|CHG-000003|2026-12-19 / Codex|SPEC-0009 quality|Explicit prototype row selection branches and test mapping|[Checks](../SESSION_HANDOVER.md)|Owner requested quality maintenance|No functional version change|

## Versions and acceptance

|Date|Module|API|Schema|Revision|Changes|Decision / evidence|
|---|---|---|---|---|---|---|

## Pending work

Confirm ownership, history and versions. Review fields, permissions, workflows, tests and dependencies before acceptance. Preserve prior decisions and record superseding revisions here.

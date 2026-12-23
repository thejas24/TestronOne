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
|SPEC-0018-ADD-001|New document type "quotation" in the numbering engine (lib/numberingEngine.ts)|Before: company, enquiry, opportunity, sales_order. After: one quotation series per entity, monthly period; the number is allocated when a quotation is first approved (issued), so discarded drafts leave no gaps; Re-Quote revisions keep the number|Configuration rows per entity, seeded with the engine's existing versioned configuration; no change to issued numbers|Numbers unique under concurrent approval; none allocated for drafts; format per entity confirmed by owner (open question)|APPROVED by owner 2026-12-24 with SPEC-0005-ADD-002; format pending|

## Change history

|Change ID|Date / author|Targets and layer|Before → after and reason|Files / evidence|Addendum / approval|Versions / commit|
|---|---|---|---|---|---|---|
|CHG-000001|2026-12-19 / Codex|SPEC-0018 documentation|Initial source inventory for traceability|Four files in this folder|Owner requested setup|Unreleased|
|CHG-000030|2026-12-23 / Claude|Numbering (consumer of SPEC-0019-ADD-001)|Super Admin can change prefix, suffix and padding per entity and document type from Masters (PUT /api/masters/entities/{id}/numbering/{documentType}); each change is a new NumberingConfiguration version through setNumberingConfiguration, and issued numbers never change|See SPEC-0019 CHG-000030|SPEC-0019-ADD-001 approved 2026-12-23|Committed a7285fc|
|CHG-000061|2026-12-24 / Claude|SPEC-0018 documentation|Registered SPEC-0018-ADD-001 (quotation number series). No code yet|[SPEC-0005 plan](../SPEC-0005-quotations/QUOTATION_MODULE_PLAN.md); [handover spec](../SPEC-0005-quotations/HANDOVER_SPEC.md)|SPEC-0005-ADD-002 approved by owner 2026-12-24|Branch quotation-module, unreleased|
|CHG-000063|2026-12-24 / Claude|Quotation number series (SPEC-0018-ADD-001)|No quotation series → document type "quotation" per entity, monthly (TE-UAE-QTN-YYYY-MM-NNNN, TE-IN-QTN-YYYY-MM-NNNN; follows the existing TE-UAE-/TE-IN- prefixes), created by the quotation-masters seed and editable under Masters → Numbering. Allocated only at approval (allocateQuoteNumber); a Re-Quote keeps the number; drafts use none. Masters numbering preview now shows the current period of a yearly/monthly series. Configuration initializer unchanged|apps/api/src/lib/quotes.ts, routes/masters.ts, packages/shared/src/masters.ts (NumberingRow.periodKey), apps/web/src/pages/masters-page.tsx. Concurrency test: 8 parallel allocations unique. Security 291/291 (11 new), API unit 101/101, web 192/192 (2 new), typecheck, lint 0, web build, spec check (123 operations, 45 models)|SPEC-0005-ADD-002 Phase 2, owner approval 2026-12-24|Branch quotation-module, unreleased|

## Versions and acceptance

|Date|Module|API|Schema|Revision|Changes|Decision / evidence|
|---|---|---|---|---|---|---|

## Pending work

Confirm ownership, history and versions. Review fields, permissions, workflows, tests and dependencies before acceptance. Preserve prior decisions and record superseding revisions here.

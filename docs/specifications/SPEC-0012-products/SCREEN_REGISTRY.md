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
|SPEC-0012-API-006|GET|/api/products/{id}/history|apps/api/src/routes/products.ts|
|SPEC-0012-API-007|GET|/api/products/export|apps/api/src/routes/products.ts|
|SPEC-0012-API-008|POST|/api/products/import|apps/api/src/routes/products.ts|
|SPEC-0012-API-009|POST|/api/products/{id}/copy|apps/api/src/routes/products.ts|
|SPEC-0012-API-010|GET|/api/products/fields|apps/api/src/routes/products.ts|
|SPEC-0012-API-011|POST|/api/products/fields|apps/api/src/routes/products.ts|
|SPEC-0012-API-012|PATCH|/api/products/fields/{fieldId}|apps/api/src/routes/products.ts|
|SPEC-0012-API-013|POST|/api/products/fields/order|apps/api/src/routes/products.ts|
|SPEC-0012-API-014|GET|/api/machine-models|apps/api/src/routes/machineModels.ts|
|SPEC-0012-API-015|GET|/api/machine-models/{id}|apps/api/src/routes/machineModels.ts|
|SPEC-0012-API-016|POST|/api/machine-models|apps/api/src/routes/machineModels.ts|
|SPEC-0012-API-017|PATCH|/api/machine-models/{id}|apps/api/src/routes/machineModels.ts|
|SPEC-0012-API-018|GET|/api/machine-models/{id}/history|apps/api/src/routes/machineModels.ts|
|SPEC-0012-API-019|POST|/api/machine-models/{id}/copy|apps/api/src/routes/machineModels.ts|

## Field mappings and business rules

|Requirement ID|Screen / control|API property|Backend ID / rule|Table / column ID|Validation / audit|Test reference|
|---|---|---|---|---|---|---|

## Addenda

|Addendum ID|Targets|Before and proposed behaviour|Impact and rollback|Acceptance criteria|Decision and date|
|---|---|---|---|---|---|
|SPEC-0012-ADD-001|Product table and routes/products.ts as the quotation item catalogue|Before: Products managed under the quotation_sheets module, no screen. After: the item catalogue of SPEC-0005-ADD-002 (code, description, material, HSN/SAC, unit, default rate per currency) managed by Super Admin under Masters; rates fill quote lines and can be changed per quote|Management moves from quotation_sheets (retired with the old wizard) to Masters; no data loss|Rates fill in on spares lines; a changed catalogue rate never changes an issued revision|APPROVED by owner 2026-12-24 with SPEC-0005-ADD-002|

## Change history

|Change ID|Date / author|Targets and layer|Before → after and reason|Files / evidence|Addendum / approval|Versions / commit|
|---|---|---|---|---|---|---|
|CHG-000001|2026-12-19 / Codex|SPEC-0012 documentation|Initial source inventory for traceability|Four files in this folder|Owner requested setup|Unreleased|
|CHG-000061|2026-12-24 / Claude|SPEC-0012 documentation|Registered SPEC-0012-ADD-001 (Products become the quotation item catalogue). No code yet|[SPEC-0005 plan](../SPEC-0005-quotations/QUOTATION_MODULE_PLAN.md); [handover spec](../SPEC-0005-quotations/HANDOVER_SPEC.md)|SPEC-0005-ADD-002 approved by owner 2026-12-24|Branch quotation-module, unreleased|
|CHG-000068|2026-12-25 / Claude|Product catalogue step 1 (SPEC-0012-ADD-002)|No screen to manage products; selling price only → Catalogue → Products (/catalogue/products, Admin and Super Admin with the quotations module): source in house or bought in, make (master list) and model, category, assembly, cost and selling rate per currency with margin, custom field values, Confirmed flag, cost history, CSV export and all-or-nothing import, copy to the other entity (Super Admin), deactivate. New tables ProductFieldDefinition and ProductCostAudit (insert-only); Product gains source, makeCode, model, category, assembly, costs, customValues, confirmed. Costs are left out of every response for Sales. Product management moved from quotation_sheets to quotations + Admin tier|Owner plan approved 2026-12-25 (cost for Admin and Super Admin only; in-house cost typed by hand); security tests "products: costs reach only Admins…", "CSV import…"|Committed as eea68de on master, unreleased|
|CHG-000069|2026-12-25 / Claude|Machine models step 2 (SPEC-0012-ADD-003)|Machine models were a JSON quote master with no BOM or industry → Catalogue → Machine Models (/catalogue/models, /catalogue/models/{id}; Admin and Super Admin): cards by industry with BOM count and standard cost, selling value and margin (base currency, never converted); model page with BOM editor (products or free text, groups, quantity, optional lines, reorder), details and specification, history; save as new; copy to the other entity (Super Admin, products matched by code); deactivate, never delete. New tables MachineModel, MachineModelLine, MachineModelAudit (insert-only) with 7 triggers; each change raises the version and a content change returns the model to Unconfirmed. API /api/machine-models (appended after the product operations). Sales reads models without costs. Dev DB: the one existing "Custom" model seeded Unconfirmed|Owner plan approved 2026-12-25; "yes commit it and go ahead with step 2"; security tests "machine models: Admins manage…", "a quotation built from a model…"|Committed as fbaf8b6 on master, unreleased|

## Versions and acceptance

|Date|Module|API|Schema|Revision|Changes|Decision / evidence|
|---|---|---|---|---|---|---|

## Pending work

Confirm ownership, history and versions. Review fields, permissions, workflows, tests and dependencies before acceptance. Preserve prior decisions and record superseding revisions here.

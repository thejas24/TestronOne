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
|SPEC-0005-ADD-001|Quotation outcome (PATCH /api/quotations/{leadId}/outcome, lib/quotationOutcome.ts) and its future screen|Before: API only, no screen; outcomes accepted, rejected, requote and follow_up; accepted sets the lead Won without a deal value; rejected takes one of the fixed five lost reasons. Agreed: on a released quotation the screen offers Re-Quote (new revision, lead back to Quotation), Approved (asks the final deal value, pre-filled from the quote total, and wins the lead in one step) and Declined (reason from the Lost Reason master list, lead Lost). The follow_up outcome is dropped; chasing uses the lead's Follow-up card. Won is reached only through Approved (SPEC-0004-ADD-015)|Built with the quotation module; then the freeze of closed leads (SPEC-0004-ADD-015 PENDING) follows. No schema change expected|Approved requires a valid deal value; Declined requires a master-list reason; the outcome is refused unless the quotation is released; one activity per outcome|PENDING: agreed by owner 2026-12-23, build after the quotation module is worked out|
|SPEC-0005-ADD-002|New quotation module (new Quote* tables, /api/quotes, /quotations wizard, lead Quotation section, PDF); replaces the old /api/quotations/{leadId}/* backend|Before: old backend only, one quote per lead, generic wizard, no screens, no data. After: per [QUOTATION_MODULE_PLAN.md](QUOTATION_MODULE_PLAN.md): lead moved to Quotation becomes ready to quote (requirement frozen); the wizard picks it and keeps an autosaved draft (Continue / Start Over / Discard); one combined quotation per lead with a part per requirement; ported POC suggestion engine; any user prepares, an Admin or Super Admin other than the submitter approves, which numbers the quote, renders and stores the PDF; outcome Approved (Won, deal value before tax) / Re-Quote (next revision, change list) / Declined (Lost); GST/VAT calculated; masters per entity; Products as item catalogue. Supersedes SPEC-0005-ADD-001's "existing outcome API" detail; its agreed outcome behaviour is kept|Built on branch quotation-module in 6 phases, each owner-approved; rollback = switch back to master (9cbeb30). Old Quotation* tables left untouched|Acceptance list in HANDOVER_SPEC.md section 12 as adapted in the plan; phase tests listed in the plan|APPROVED by owner 2026-12-24 (plan approved; build phase by phase)|

## Change history

|Change ID|Date / author|Targets and layer|Before → after and reason|Files / evidence|Addendum / approval|Versions / commit|
|---|---|---|---|---|---|---|
|CHG-000001|2026-12-19 / Codex|SPEC-0005 documentation|Initial source inventory for traceability|Four files in this folder|Owner requested setup|Unreleased|
|CHG-000003|2026-12-19 / Codex|SPEC-0005 quality|Unused quotation imports and type cleanup in quotation.ts, expiringQuotations.ts and routes/quotations.ts|[Checks](../SESSION_HANDOVER.md)|Owner requested quality maintenance|No functional version change|
|CHG-000061|2026-12-24 / Claude|SPEC-0005 documentation|Registered SPEC-0005-ADD-002: module design and owner decisions (QUOTATION_MODULE_PLAN.md), owner handover spec copied (HANDOVER_SPEC.md); linked addenda SPEC-0004-ADD-016, SPEC-0012-ADD-001, SPEC-0018-ADD-001, SPEC-0019-ADD-004. No code yet|[SPEC-0005 plan](../SPEC-0005-quotations/QUOTATION_MODULE_PLAN.md); [handover spec](../SPEC-0005-quotations/HANDOVER_SPEC.md)|SPEC-0005-ADD-002 approved by owner 2026-12-24|Branch quotation-module, unreleased|
|CHG-000062|2026-12-24 / Claude|Quotation engine (packages/shared, Phase 1 of SPEC-0005-ADD-002)|No engine → POC rules, form mapping, BOM, sections, offer and revision change list ported to typed pure code with exact minor-unit money and per-quotation rule tables; added the combined offer across parts, tax by place of supply (CGST+SGST / IGST / export / UAE VAT), set-price layout, amount in words, review checks, document builder and combined revision diff. No database, API or screen change|packages/shared/src/quotation/* (new, exported as @testron/shared/quotation; package.json subpath export); tests quotationEngine.test.ts (24: 8 POC samples from PDF values and from our stored answers, re-quote R0→R1, pricing cases, field mapping for all 4 forms) and quotationCommercial.test.ts (16); [ENGINE_PORT_NOTES.md](ENGINE_PORT_NOTES.md) lists every difference from the POC. API unit 101/101, security 280/280, web 190/190, typecheck, lint 0, web build, spec check|SPEC-0005-ADD-002 Phase 1, owner approval 2026-12-24 ("go ahead with Phase 1")|Branch quotation-module, unreleased|

## Versions and acceptance

|Date|Module|API|Schema|Revision|Changes|Decision / evidence|
|---|---|---|---|---|---|---|

## Pending work

Confirm ownership, history and versions. Review fields, permissions, workflows, tests and dependencies before acceptance. Preserve prior decisions and record superseding revisions here.

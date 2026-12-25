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
|SPEC-0005-SCR-001|/quotations|Route present|Review|Review|Pending|

## Backend and API register

|API ID|Method|Path|Handler source|
|---|---|---|---|
|SPEC-0005-API-001|GET|/api/quotations/{leadId}/changes|apps/api/src/routes/quotations.ts (retired CHG-000067)|
|SPEC-0005-API-002|GET|/api/quotations|apps/api/src/routes/quotations.ts (retired CHG-000067)|
|SPEC-0005-API-003|GET|/api/quotations/line-item-sources|apps/api/src/routes/quotations.ts (retired CHG-000067)|
|SPEC-0005-API-004|POST|/api/quotations/{leadId}/start|apps/api/src/routes/quotations.ts (retired CHG-000067)|
|SPEC-0005-API-005|PATCH|/api/quotations/{leadId}/outcome|apps/api/src/routes/quotations.ts (retired CHG-000067)|
|SPEC-0005-API-006|POST|/api/quotations/{leadId}/copy-line-items|apps/api/src/routes/quotations.ts (retired CHG-000067)|
|SPEC-0005-API-007|POST|/api/quotations/{leadId}/revision|apps/api/src/routes/quotations.ts (retired CHG-000067)|
|SPEC-0005-API-008|PATCH|/api/quotations/{leadId}/draft|apps/api/src/routes/quotations.ts (retired CHG-000067)|
|SPEC-0005-API-009|PATCH|/api/quotations/{leadId}/step/{step}|apps/api/src/routes/quotations.ts (retired CHG-000067)|
|SPEC-0005-API-010|GET|/api/quotations/{leadId}|apps/api/src/routes/quotations.ts (retired CHG-000067)|
|SPEC-0005-API-011|POST|/api/quotations/{leadId}/preview-pdf|apps/api/src/routes/quotations.ts (retired CHG-000067)|
|SPEC-0005-API-012|POST|/api/quotations/{leadId}/preview-html|apps/api/src/routes/quotations.ts (retired CHG-000067)|
|SPEC-0005-API-013|POST|/api/quotations/{leadId}/submit|apps/api/src/routes/quotations.ts (retired CHG-000067)|
|SPEC-0005-API-014|GET|/api/quotes/ready|apps/api/src/routes/quotes.ts|
|SPEC-0005-API-015|GET|/api/quotes|apps/api/src/routes/quotes.ts|
|SPEC-0005-API-016|POST|/api/quotes|apps/api/src/routes/quotes.ts|
|SPEC-0005-API-017|GET|/api/quotes/{id}|apps/api/src/routes/quotes.ts|
|SPEC-0005-API-018|PUT|/api/quotes/{id}/draft|apps/api/src/routes/quotes.ts|
|SPEC-0005-API-019|POST|/api/quotes/{id}/start-over|apps/api/src/routes/quotes.ts|
|SPEC-0005-API-020|POST|/api/quotes/{id}/discard|apps/api/src/routes/quotes.ts|
|SPEC-0005-API-021|GET|/api/quotes/{id}/preview|apps/api/src/routes/quotes.ts|
|SPEC-0005-API-022|GET|/api/quotes/{id}/document|apps/api/src/routes/quotes.ts|
|SPEC-0005-API-023|GET|/api/quotes/stats/summary|apps/api/src/routes/quotes.ts|
|SPEC-0005-API-024|POST|/api/quotes/{id}/submit|apps/api/src/routes/quotes.ts|
|SPEC-0005-API-025|POST|/api/quotes/{id}/return|apps/api/src/routes/quotes.ts|
|SPEC-0005-API-026|POST|/api/quotes/{id}/approve|apps/api/src/routes/quotes.ts|
|SPEC-0005-API-027|POST|/api/quotes/{id}/sent|apps/api/src/routes/quotes.ts|
|SPEC-0005-API-028|POST|/api/quotes/{id}/outcome|apps/api/src/routes/quotes.ts|
|SPEC-0005-API-029|POST|/api/quotes/{id}/update-masters|apps/api/src/routes/quotes.ts|
|SPEC-0005-API-030|GET|/api/quotes/{id}/revisions/{revisionId}|apps/api/src/routes/quotes.ts|
|SPEC-0005-API-031|GET|/api/quotes/{id}/costing|apps/api/src/routes/quotes.ts|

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
|CHG-000063|2026-12-24 / Claude|Quotation record, database and API (Phase 2 of SPEC-0005-ADD-002)|No quote record → new tables RequirementVersion, Quote, QuoteRevision, QuoteLine, QuoteEvent, QuoteMasterVersion and LeadDocument quoteId/quoteRevisionId/sha256, with database guards (insert-only history, one open quote per lead, one open draft per quote, issued revisions frozen, cancelled quotes final, quotation files never deleted or renamed). New /api/quotes: ready-to-quote list, start (Rev 0 draft from the frozen requirement, race-safe), detail, list, autosave with lock version, Start Over, Discard Draft (Rev 0 cancels the quote and returns the lead to the ready list; a Re-Quote draft returns the lead to Quotation Released). Number allocator (allocateQuoteNumber) for the approval step, not yet called by a route. Old /api/quotations untouched|apps/api/prisma/schema.prisma, prisma/sql/crm_p0_db_initial_constraints.sql, initial_create.sql, create_database.sh, src/lib/startupDatabaseGate.ts, src/lib/quotes.ts, src/lib/requirementFreeze.ts, src/routes/quotes.ts, src/app.ts; dev DB upgraded (backup backups/local-dev/dev.local.sqlite.pre-quotes-20261224). Security 291/291 (11 new), API unit 101/101, web 192/192 (2 new), typecheck, lint 0, web build, spec check (123 operations, 45 models)|SPEC-0005-ADD-002 Phase 2, owner approval 2026-12-24 ("go ahead with Phase 2")|Branch quotation-module, unreleased|
|CHG-000064|2026-12-24 / Claude|Quotation PDF (Phase 3 of SPEC-0005-ADD-002)|No quotation pages → POC page code ported to packages/shared (pages.ts, layout.ts, drawings.ts, pageCss.ts, pageAssets.ts) for one combined quotation filled from the masters, with the model spec sheet, component makes, revision history page from Rev 1, amount in words, tax lines per place of supply, DRAFT mark and no signature on drafts. New SPEC-0005-API-021 GET /api/quotes/{id}/preview: draft preview PDF of the open revision, same visibility as the quote, never stored; printed offline with every request except data: images aborted (lib/quotationPdf/quotePdf.ts, withPdfPage in htmlRenderer.ts). Differences from the POC: ENGINE_PORT_NOTES.md (Phase 3)|packages/shared/src/quotation/{pages,layout,drawings,pageCss,pageAssets}.ts, document.ts, types.ts (QuoteChoices); apps/api/src/lib/quoteDocument.ts, src/lib/quotationPdf/quotePdf.ts, src/routes/quotes.ts; tests/quotePdf.test.ts (11), tests/support/pocQuoteSamples.ts, security-tests/entityIsolation.test.ts (1 new); scripts/quote-pdf-compare.ts (side-by-side with the POC)|SPEC-0005-ADD-002 Phase 3, owner approval 2026-12-24 ("go ahead with Phase 3")|Committed as b9e4a9c on branch quotation-module, unreleased|
|CHG-000065|2026-12-24 / Claude|Quotation wizard and screens (Phase 4 of SPEC-0005-ADD-002)|No quotation screens → /quotations (tabs Ready to Quote, Drafts, Awaiting Approval, Issued, All; counts), /quotations/new (pick a ready lead and its parts, start the Rev 0 draft), /quotations/{id} wizard with 11 steps (requirement and parts, customer and letter, inputs and model, scope, bill of materials with the Products item list, drawing, sections, pages, price, terms, review), live A4 preview from the same shared page code as the PDF (sandboxed frame), autosave with lock version, Continue / Start Over on reopen, Discard Draft, browser Back between steps. New SPEC-0005-API-022 GET /api/quotes/{id}/document (page context for the wizard: customer, masters with signatories reduced to name and title, frozen requirement; same visibility as the quote) and SPEC-0005-API-023 GET /api/quotes/stats/summary (counts over visible leads; open value per currency, before tax). Shared: docContext.ts (one page input for wizard and PDF, review with a non-blocking model-versus-inputs warning, bank placeholder check), annex.ts (Annexure: Requirement Record page, off by default), printShell.ts; price basis sentence now per part when the parts' Incoterms differ. Lead page Quotation section (SPEC-0004) and dashboard Quotations card (SPEC-0011) under the same change|packages/shared/src/quotation/{annex,docContext,printShell,pages,index}.ts, tests/quotationDocContext.test.ts; apps/api/src/lib/quoteDocument.ts, src/lib/quotationPdf/quotePdf.ts, src/routes/quotes.ts, security-tests/entityIsolation.test.ts (2 new); apps/web/src/api/quotes.ts, components/quote/*, pages/{quotations,quote-new,quote-wizard}-page.tsx, pages/lead-detail-page.tsx, pages/dashboard-page.tsx, app/{nav-config,router,shell}.tsx. Security 294/294 (2 new), API unit 124/124, shared 65/65 (12 new), web 192/192, typecheck, lint 0, web build, spec check (31 modules, 126 operations, 45 models). Browser walkthrough at 1440, 1024 and 390 px (no horizontal overflow, no page errors)|SPEC-0005-ADD-002 Phase 4, owner approval 2026-12-24 ("go ahead with Phase 4")|Committed as 36652f4 on branch quotation-module, unreleased|
|CHG-000066|2026-12-24 / Claude|Approval, outcomes, Re-Quote and revisions (Phase 5 of SPEC-0005-ADD-002)|Review step could not submit → Submit for Approval (server rechecks; no-changes confirm from Rev 1), Return with comment, Approve and Issue by an Admin or Super Admin other than the submitter (number, stored PDF with SHA-256, server totals and lines, lead Quotation Released), Mark as Sent, Customer's Answer (Approved → Won with deal value, Declined → Lost with reason, Re-Quote → Rev n+1 with pinned masters), Use Current Masters, revisions compare, history, Expired badge, Revision History page from Rev 1. New SPEC-0005-API-024..030|apps/api/src/lib/{quoteWorkflow,quoteDocument,quotes}.ts, src/routes/quotes.ts, security-tests/entityIsolation.test.ts (6 new); packages/shared/src/quotation/{docContext,pages,types}.ts, tests/quotationDocContext.test.ts (2 new); apps/web/src/api/{errors,http,quotes}.ts, components/quote/{quote-actions,quote-overview,wizard-steps,lead-quotation-card}.tsx, pages/{quote-wizard,quotations}-page.tsx. Security 300/300 (6 new), API unit 124/124, shared 67/67 (2 new), web 192/192, typecheck, lint 0, web build, spec check (31 modules, 133 operations, 45 models)|SPEC-0005-ADD-002 Phase 5, owner approval 2026-12-24 ("go ahead with Phase 5")|Committed as bc70748 on branch quotation-module, unreleased|
|CHG-000067|2026-12-24 / Claude|Quotation module wrap-up (Phase 6 of SPEC-0005-ADD-002)|Old /api/quotations/* routes (SPEC-0005-API-001..013) still mounted → removed and kept as retired ids (deprecated in API_CONTRACT.yaml, never reused); acceptance review against the handover list (ACCEPTANCE_REVIEW.md); change list matches customer BOM lines by name and specification, so reordering lists no changes; user and admin guides|apps/api/src/app.ts, src/routes/quotations.ts (removed), src/lib/{pipelineValue,expiringQuotations,leadStatus}.ts and 8 removed helpers; packages/shared/src/quotation/revisionDiff.ts, tests/quotationDocContext.test.ts (2 new); scripts/module-specs.cjs; security-tests/entityIsolation.test.ts; docs USER_GUIDE.md, ADMIN_GUIDE.md, ACCEPTANCE_REVIEW.md. Checks: security 282/282, API unit 128/128, shared 69/69, web 193/193, typecheck clean, lint 0 warnings, web build OK, spec check PASS (31 modules, 134 operations)|SPEC-0005-ADD-002 Phase 6, owner approval 2026-12-24 ("go ahead with Phase 6")|Committed as e1db8d9 on branch quotation-module; fast-forwarded into master 2026-12-24, unreleased|
|CHG-000068|2026-12-25 / Claude|Quotation costing (SPEC-0005-ADD-003, step 1)|No cost or margin → wizard item picker shows source, make and model; BOM lines can be linked to a product; internal Cost & margin panel (price before tax after discount, charges left out, never converted between currencies, missing costs listed) on the Price step, Review and the issued quotation, Admin and Super Admin only, never printed. The server works the costing out from the linked products (a browser cost is ignored) and freezes it at Submit in the new insert-only QuoteRevisionCosting table; GET /api/quotes/{id}/costing for approvers only. New review check: an Unconfirmed linked product blocks Submit|Owner plan approved 2026-12-25 (P&L per quotation); security test "costing: worked out by the server…"|Committed as eea68de on master, unreleased|
|CHG-000069|2026-12-25 / Claude|Model BOM in the quotation (SPEC-0005-ADD-003, step 2)|Machine model chosen by name from a JSON list → Inputs & model shows catalogue model cards (the lead's industry first, the model matching the rule-built size marked); loading copies the model's name, summary and specification into the part and adds its lines (optional ones unticked) while the rule-built lines go to Not needed (the user's own scope choices kept; form evidence given back if the model is taken out). Bill of materials: model banner, lines to add back, "Changed from model" markers, Reapply with a preview when the model has a newer version, Take the model out. The server writes each linked line's make and assembly on every draft save (browser values ignored) and drops a model that is not the entity's; the PDF make table is built from the BOM's bought-in lines; a changed make is listed in the revision change list. New review checks: Unconfirmed or unknown model, bought-in line with no make (both block). Quote detail carries the lead's industry|Owner plan approved 2026-12-25|Committed as fbaf8b6 on master, unreleased|

## Versions and acceptance

|Date|Module|API|Schema|Revision|Changes|Decision / evidence|
|---|---|---|---|---|---|---|

## Pending work

Confirm ownership, history and versions. Review fields, permissions, workflows, tests and dependencies before acceptance. Preserve prior decisions and record superseding revisions here.

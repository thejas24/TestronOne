# SPEC-0019 · master-data

Module version: pending · API: 0.0.0-draft · Schema: pending · Registry revision: 001

Owner: Thejas Dharmaraj · Baseline acceptance pending

[API contract](API_CONTRACT.yaml) · [Data dictionary](DATABASE_SCHEMA.md) · [Relationships](ER_DIAGRAM.mmd) · [Policy](../VERSIONING_POLICY.md)

## Scope

Source inventory only. Confirm business workflow and scope against [module discovery](../../03-modules/MODULES.md).

## Screens

Sources: apps/web/src/app/router.tsx and nav-config.ts. Route presence does not establish working integration.

|Screen ID|Path|Frontend|API mapping|Permissions / entity|Tests / acceptance|
|---|---|---|---|---|---|
|SPEC-0019-SCR-001|/masters|Route present|Review|Review|Pending|

## Backend and API register

|API ID|Method|Path|Handler source|
|---|---|---|---|
|SPEC-0019-API-001|GET|/api/master-lists/{category}|apps/api/src/routes/masterLists.ts|
|SPEC-0019-API-002|GET|/api/master-lists/{category}/manage|apps/api/src/routes/masterLists.ts|
|SPEC-0019-API-003|POST|/api/master-lists/{category}|apps/api/src/routes/masterLists.ts|
|SPEC-0019-API-004|PATCH|/api/master-lists/{category}/{code}|apps/api/src/routes/masterLists.ts|
|SPEC-0019-API-005|GET|/api/masters/entities|apps/api/src/routes/masters.ts|
|SPEC-0019-API-006|PUT|/api/masters/entities/{id}/configuration|apps/api/src/routes/masters.ts|
|SPEC-0019-API-007|PUT|/api/masters/entities/{id}/numbering/{documentType}|apps/api/src/routes/masters.ts|
|SPEC-0019-API-008|GET|/api/masters/countries|apps/api/src/routes/masters.ts|
|SPEC-0019-API-009|GET|/api/masters/countries/mismatches|apps/api/src/routes/masters.ts|
|SPEC-0019-API-010|GET|/api/quote-masters/{entityId}|apps/api/src/routes/quoteMasters.ts|
|SPEC-0019-API-011|GET|/api/quote-masters/{entityId}/{kind}/versions|apps/api/src/routes/quoteMasters.ts|
|SPEC-0019-API-012|PUT|/api/quote-masters/{entityId}/{kind}|apps/api/src/routes/quoteMasters.ts|
|SPEC-0019-API-013|POST|/api/quote-masters/{entityId}/{kind}/confirm|apps/api/src/routes/quoteMasters.ts|
|SPEC-0019-API-014|GET|/api/quote-masters/{entityId}/exchange-rates|apps/api/src/routes/quoteMasters.ts|
|SPEC-0019-API-015|PUT|/api/quote-masters/{entityId}/exchange-rates/{currency}|apps/api/src/routes/quoteMasters.ts|
|SPEC-0019-API-016|GET|/api/quote-masters/{entityId}/exchange-rates/{currency}/history|apps/api/src/routes/quoteMasters.ts|

No dedicated HTTP operation identified.

## Field mappings and business rules

|Requirement ID|Screen / control|API property|Backend ID / rule|Table / column ID|Validation / audit|Test reference|
|---|---|---|---|---|---|---|

## Addenda

|Addendum ID|Targets|Before and proposed behaviour|Impact and rollback|Acceptance criteria|Decision and date|
|---|---|---|---|---|---|
|SPEC-0019-ADD-001|Masters page: entities, numbering, company lists, lead lists, countries|Before: the Masters menu item is a placeholder; the lists are empty; lost reasons are fixed in code; countries are free text. Proposed: see below|Additive. Rollback: remove the page and routes, drop Lead.source and MasterListAuditLog (dev DB backup)|See below|Scope and access chosen by the owner 2026-12-23; spec and starting values APPROVED 2026-12-23 ("yes approve with your recommendations, go ahead"); IMPLEMENTED, awaiting owner acceptance|
|SPEC-0019-ADD-004|Masters page: new quotation tabs per entity|Before: Entities / Lists / Countries. After: versioned, audited quotation masters per entity, Super Admin only: company and letterhead, profile, bank details, signatories (signature only on issued PDFs), machine models and spec sheets, component makes, photo library, clause templates with fill-ins, tax rates, POC suggestion rules; each value Unconfirmed until the owner confirms it|New QuoteMasterVersion table (SPEC-0005-ADD-002); an issued quotation keeps the versions it used|A master edit never changes an issued revision; approval refused while used masters are Unconfirmed or bank details are placeholders|APPROVED by owner 2026-12-24 with SPEC-0005-ADD-002|
|SPEC-0019-ADD-006|Masters → Exchange Rates: tables ExchangeRate, ExchangeRateAudit (5 triggers); GET/PUT /api/quote-masters/{entityId}/exchange-rates[/{currency}[/history]] (SPEC-0019-API-014..016)|Before: no exchange rates. After: per entity, 1 currency = rate base currency (positive, at most 6 decimals, any ISO 4217 code except the base); Super Admin sets, changes or deactivates (never deletes); Admins read; every change kept in an insert-only history. An entity quotes in its base currency plus each currency with an active rate (India: INR only until a rate is added)|New tables only; rollback = drop the tab and routes|Security test "quote currency…"; web test "SPEC-0019-ADD-006: Exchange Rates…"|APPROVED by owner 2026-12-25 with SPEC-0005-ADD-004|

### SPEC-0019-ADD-001 - Masters module, first slice (APPROVED 2026-12-23, IMPLEMENTED 2026-12-23, awaiting owner acceptance)

**Owner decisions (2026-12-23).**
- Sections: Entities, Company lists, Lead lists and Countries.
- Products and Quotation sheets stay out, as does any quotation code.
- Access is split by section: Super Admin edits entities and numbering; Admin and Super Admin edit the lists.
- Numbering can be edited by Super Admin.
- The starting list values are proposed here for the owner to approve.

**Screen SCR-001 `/masters`.**
- The page has one tab per section. It is visible to Admin and Super Admin; the nav gate changes from the `quotation_sheets` grant to the admin tier, and the "Soon" badge is removed.
- A tab that the user cannot edit is shown read-only. Admin sees only the entities they are granted.

|Tab|Content|Who edits|Backed by|
|---|---|---|---|
|Entities: profile|Name, legal name, address, trade licence, TRN and its label, website, email, phone, bank details, standard terms|Super Admin|Existing PATCH /api/entities/{id}|
|Entities: settings|Base currency, timezone, financial year start month, default payment, delivery and warranty terms; last changed by and when|Super Admin|New route calling `saveEntityConfiguration` (expectedVersion, audit log)|
|Entities: countries served|Count with an expandable list, read-only. Moving countries between entities changes lead routing and is not in this slice|Nobody|EntityCountry|
|Entities: numbering|Per document type: format preview (for example TE-IN-CMP-000042), next number, version. Edit prefix, suffix and padding|Super Admin|New route calling `setNumberingConfiguration` (new version, never renumbers). Lead and quotation numbers use the older sequence and are shown "not configurable yet"|
|Company lists|Industry, Company classification: add, rename, reorder, deactivate|Admin, Super Admin|Existing /api/master-lists routes|
|Lead lists|Lead source, Lost reason: add, rename, reorder, deactivate|Admin, Super Admin|Same routes, two new categories|
|Countries|The fixed country list, the entity serving each, and a report of records whose country is not in the list|Nobody (fixed list)|New GET /api/masters/countries|

**Rules.**
- **R1: deactivated values.** A deactivated list value is hidden from new choices. It stays on, and stays valid for, records that already use it.
- **R2: lead source.** New column `Lead.source`, with values from the `leadSource` list. It shows on the new-lead form and the lead detail page, with a filter on the Leads list. Leads created from a website enquiry get source `website` automatically.
- **R3: lost reasons.** The lead "mark as lost" reasons come from the `lostReason` list, seeded with today's five codes so existing data stays valid. Quotation rejection keeps the fixed five (quotations are out of scope).
- **R4: countries on staff forms.** Countries are a fixed list of ISO 3166 English short names, India included, held in packages/shared. Staff create and edit of companies and leads accept only list values, or an unchanged stored value, so old records can still be edited.
- **R5: countries on the public form.** The public website enquiry form stays permissive: an unknown country is stored as sent and shown with a "not in country list" hint.
- **R6: no automatic rewrite.** Existing records are never rewritten automatically; staff fix them from the report.
- **R7: audit and authorization.** Every change is audited: entity settings and numbering already are, and list changes go to a new `MasterListAuditLog`. Every write rechecks authorization inside its transaction.
- **R8: starting values.** These are seeded once, after approval, by a guarded dev script that only creates missing rows.

**Starting values (approved 2026-12-23, seeded in the dev database by apps/api/scripts/seed-master-lists.ts).**

|List|Values|
|---|---|
|Industry|Plastics compounding; Masterbatch; Pipe and profile extrusion; Film and sheet; Recycling; Cable and wire; Packaging; Automotive; Chemicals; Food and pharma; Research and education; Other|
|Company classification|Prospect (current default); Customer; Distributor; OEM; Consultant; Supplier; Other|
|Lead source|Website; Email; Phone; Exhibition or trade fair; Referral; Existing customer; Distributor or agent; LinkedIn or social media; Other|
|Lost reason|Competitor; Budget; No response; Timing; Other (the current five, unchanged codes); Requirements not met; Project cancelled|

**API as built (new file routes/masters.ts, so no existing generated id shifts).** The proposed per-entity GETs became one read, and a mismatch report was added for R6.
- SPEC-0019-API-005 `GET /api/masters/entities`: profile, countries served, settings (with last editor) and numbering for every entity the caller may see (Super Admin all, Admin granted only), plus `canEdit`.
- SPEC-0019-API-006 `PUT /api/masters/entities/{id}/configuration`: Super Admin, `expectedVersion` (0 for a first save), 409 on a stale version.
- SPEC-0019-API-007 `PUT /api/masters/entities/{id}/numbering/{documentType}`: Super Admin, `expectedVersion`, prefix/suffix without spaces, padding 1-9; writes a new version and never renumbers.
- SPEC-0019-API-008 `GET /api/masters/countries`: any signed-in user.
- SPEC-0019-API-009 `GET /api/masters/countries/mismatches`: admin tier, scoped to the caller's entities; companies, leads and enquiries whose country is not in the list.
- Existing /api/master-lists also accepts `leadSource` and `lostReason`; `?all=true` also returns retired values; every write rechecks the actor in its transaction and writes a `MasterListAuditLog` row.
- Lead create and update accept `source`; the lead list accepts `?source=`.

**Built differently from the proposal (recorded for acceptance).**
- Leads take their country from their company (SPEC-0004-ADD-001), so the new-lead form has no country picker; the picker is on company create and edit, including the enquiry prefill.
- Company address country stays free text in this slice.
- The Masters nav item is shown by role (Admin, Super Admin) rather than by a module grant; the same rule guards the route. Saving entity settings and numbering still needs the `masters` module server-side, which Super Admin bypasses.
- Fixed while building: the lead detail owner change sent only `customerName` and `ownerId`, which the lead update route refuses (it validates the whole contact block). Owner and source changes now resend the unchanged contact fields.
- No new stale-actor test: the new writes use the existing `authorizeGlobalMutation` recheck, which existing tests already cover.

**Schema (additive).**
- `Lead.source` (String, default "").
- New table `MasterListAuditLog`: id, masterListId, actorId, action, before, after, createdAt.
- The dev DB is backed up and the affected tables rebuilt, as before.

**Tests.**
- Admin cannot edit entity settings or numbering, and Sales cannot edit lists.
- Admin reads only granted entities.
- Stale-actor recheck.
- A numbering change makes a new version and leaves old references unchanged.
- Rule R1 on deactivated values.
- Country validated on staff create, not on public intake.
- The lost-reason list leaves quotation rejection unchanged.
- Audit rows written.
- Web: tab visibility per role, list editor, country picker, lead source filter.

**Open questions (closed).**
- SPEC-0019-OQ-001: starting values approved as proposed (2026-12-23).
- SPEC-0019-OQ-002: common country names approved (for example "South Korea", "United States"); routing still uses the ISO key held in EntityCountry.

**Out of scope.** Products, quotation sheets, quotation numbering, moving countries between entities, currency list management, contact roles and designations.

### SPEC-0019-ADD-002 - Registration Types list (APPROVED by owner 2026-12-23; IMPLEMENTED CHG-000038, not committed)

**Request (owner, 2026-12-23).** Company tax and registration numbers (SPEC-0017-ADD-004) need types that differ by country, managed on the Masters page.

- New list category registrationType ("Registration Types") on the Company tab, admin tier, audited as the other lists.
- Each value may carry a country, stored in the existing MasterList.metadata JSON as { country }; empty means any country. No schema change. The country must be in the country list.
- API: list values of this category return country; create and patch accept an optional country (must be in the country list, stored with its list spelling); other lists refuse a country (400). On the Masters page the list shows each value's country ("Any country" when blank), and Add has a Country box; the new code starts with the country (for example oman_vat_no) so the same label can exist for two countries.
- Starting values (seeded once, missing rows only): United Arab Emirates uae_trn "TRN", uae_trade_licence "Trade Licence No"; India in_gstin "GSTIN (GST No)", in_pan "PAN", in_cin "CIN"; Saudi Arabia sa_vat "VAT No", sa_cr "CR No"; Oman om_vat "VAT No", om_cr "CR No"; Qatar qa_cr "CR No"; any country tax_no "Tax / VAT No", company_reg_no "Company Registration No".

### SPEC-0019-ADD-003 - Masters screen redesign (APPROVED by owner 2026-12-23; IMPLEMENTED CHG-000051, not committed)

- Owner: redesign the Masters page to match the other redesigned screens.
- Owner UX review 2026-12-23 (too many details): lighter, view-first layout.
- Tabs Entities, Lists, Countries (Company Lists and Lead Lists merged) as a segmented control with icons; the tab, list and office are kept in the address (?tab=, ?list=, &entity=). The entity picker shows only when there is more than one entity; Admins see an icon notice "Read only" and no Edit buttons.
- Entities: Identity, Contact and Bank and Terms cards and Settings show values as text (long text clamped with Show more); a Super Admin's Edit on a card opens its inputs with Save and Cancel and saves only changed fields. Numbering unchanged. Countries Served replaced by a line "n countries route enquiries and leads here · View in Countries".
- Lists: one list at a time. A side menu groups Company (Industry, Company classification, Registration Types) and Lead (Lead source, Lost reason) lists with icons and active counts (a select on phones). The list card shows "· n active", Add Value opens the add form, row actions (move, Rename, Retire) show on hover or keyboard focus on desktop and always on phones (icons only, names for screen readers), retired values fold into "Retired (n)" with Restore.
- Countries: Records to Correct shows only when there are some (otherwise a short note); office tiles (All offices and one per entity, with counts) filter the Country List, which has search, "shown of all" and entity code badges.
- Same API calls, rules and permissions. No API, schema or dependency change.

## Change history

|Change ID|Date / author|Targets and layer|Before → after and reason|Files / evidence|Addendum / approval|Versions / commit|
|---|---|---|---|---|---|---|
|CHG-000001|2026-12-19 / Codex|SPEC-0019 documentation|Initial source inventory for traceability|Four files in this folder|Owner requested setup|Unreleased|
|CHG-000029|2026-12-23 / Claude|SPEC-0019 documentation (no application code)|Added ADD-001 proposal: Masters page (entities, numbering, company lists, lead lists, countries), proposed starting values, OQ-001..002|This file|Scope and access chosen by owner 2026-12-23; values awaiting approval|Committed a7285fc|
|CHG-000030|2026-12-23 / Claude|SPEC-0019 SCR-001, API-001..009; SPEC-0004 Lead.source and lost reasons; SPEC-0017 company country; schema, API, web, tests|Before: Masters was a placeholder; lists held only industry and classification and were empty; lost reasons fixed in code; leads had no source; countries free text. After: Masters page with Entities (profile, settings, numbering, countries served), Company lists, Lead lists and Countries tabs; four list categories with audit; Lead.source; country list on company forms; mismatch report; enquiry "not in country list" hint. SPEC-0013-SCR-001 (/masters placeholder) retired in favour of SPEC-0019-SCR-001|packages/shared/src/{countries,masters,index}.ts; apps/api/prisma/schema.prisma, sql/initial_create.sql; apps/api/src/routes/{masters,masterLists,leads,companies,leadWorkspace}.ts; apps/api/src/lib/{companyMasterLists,leadStatus,toLead,entityRouting}.ts; apps/api/scripts/seed-master-lists.ts; apps/web/src/pages/{masters,leads,new-lead,lead-detail,companies,company-detail,enquiry-detail}-page.tsx; apps/web/src/components/company-fields.tsx; apps/web/src/app/{nav-config.ts,shell.tsx,router.tsx}; apps/web/src/context/use-permissions.ts; tests. Security 244/244 (7 new), web 134/134 (6 new or changed), API unit 53/53, shared 5/5, typechecks and build clean, module-specs 107 operations|ADD-001 approved by owner 2026-12-23|Committed a7285fc|
|CHG-000038|2026-12-23 / Claude|SPEC-0019 API (master-lists) and Masters page Company Lists tab|Four list categories → fifth, registrationType, whose values carry a country in MasterList.metadata (no schema change); 12 starting values seeded into the dev DB with audit rows|packages/shared/src/masters.ts; apps/api/src/routes/masterLists.ts, scripts/seed-master-lists.ts; apps/web/src/api/masters.ts, pages/masters-page.tsx and test; dev DB backup backups/local-dev/dev.local.sqlite.pre-regtypes-20261223 before seeding; Security 259/259 (4 new), web 151/151 (3 new), API unit and shared 57/57 (4 new), typechecks, web build and spec check (110 operations) pass; browser-checked at 1440 and 390 px as Super Admin on the owner's running dev servers: TRN, Trade Licence No (expired) added, a third number removed with confirm, history labels, same-TRN warning on company 20, India company 27 created with a GSTIN, Masters list with countries|ADD-002 approved by owner 2026-12-23|Unreleased|
|CHG-000051|2026-12-23 / Claude|Masters screen (SCR-001)|Four button tabs and always-editable cards → Entities / Lists / Countries tabs in the address; view-first entity cards with Edit per card; one list at a time with counts and hover actions; retired values folded; office tiles on Countries|masters-page.tsx and test (2 new); view-first entity cards, one list at a time, Countries summary after owner UX review; web 179/179, typecheck, web build and spec check pass; lint 13 (at HEAD); browser-checked at 1440, 1024 and 390 px as Super Admin and Review Admin, no data changed|ADD-003 owner request 2026-12-23|Unreleased|
|CHG-000053|2026-12-23 / Claude|Masters screen (SCR-001), Entities tab|"254 countries route here" counted the entity's rows, which also hold the routing spellings uae, usa, us, united states, uk, ksa (UAE) and bharat, in (India) seeded by lib/worldCountries.ts and re-added at startup → the count comes from the fixed country list (the Countries tab's query), so it matches the office tiles (UAE 248, India 1). The spellings are deliberate and stay: they route free-text enquiry countries such as "Bharat" to India. No data change|masters-page.tsx and test (count assertion); web 181/181; read-only check of the dev DB (257 rows: 249 list countries plus 8 spellings, every list country has one office)|Owner approval 2026-12-23 ("yes go ahead with the country fix")|Unreleased|
|CHG-000061|2026-12-24 / Claude|SPEC-0019 documentation|Registered SPEC-0019-ADD-004 (quotation masters). No code yet|[SPEC-0005 plan](../SPEC-0005-quotations/QUOTATION_MODULE_PLAN.md); [handover spec](../SPEC-0005-quotations/HANDOVER_SPEC.md)|SPEC-0005-ADD-002 approved by owner 2026-12-24|Branch quotation-module, unreleased|
|CHG-000063|2026-12-24 / Claude|Quotation masters (SPEC-0019-ADD-004)|No quotation masters → nine kinds per entity (company and letterhead, bank, signatories, machine models, component makes, clauses and terms, commercial terms and charges, tax, suggestion rules), versioned and insert-only; Admin reads own entities, Super Admin edits (each save a new Unconfirmed version, stale saves refused) and confirms (refused while required details are missing). New Masters tab "Quotations". Seeded Unconfirmed on the dev DB from the handover POC samples and engine defaults; bank account numbers, signatories, machine models, component makes and India profile text start empty|packages/shared/src/quotation/masters.ts, apps/api/src/routes/quoteMasters.ts, scripts/seed-quote-masters.ts, apps/web/src/components/masters/quotation-masters-tab.tsx, api/quote-masters.ts, pages/masters-page.tsx. Security 291/291 (11 new), API unit 101/101, web 192/192 (2 new), typecheck, lint 0, web build, spec check (123 operations, 45 models)|SPEC-0005-ADD-002 Phase 2, owner approval 2026-12-24|Branch quotation-module, unreleased|
|CHG-000068|2026-12-25 / Claude|Masters for the catalogue (SPEC-0019-ADD-005)|No product field master → Masters → Products tab: add, order, edit, remove and restore product fields (text, number, dropdown, yes/no; required; shown in the wizard) with a form preview, Super Admin writes; a field is never deleted and its key and type never change. New master-list categories Makes and Product categories (Catalogue group)|Owner plan approved 2026-12-25|Committed as eea68de on master, unreleased|
|CHG-000069|2026-12-25 / Claude|Retired quotation masters (SPEC-0019-ADD-005)|"Machine models" and "Component makes" quote masters editable → moved to the catalogue: no new versions or confirmations (409), shown read-only with a pointer to Catalogue; their old versions stay for issued revisions and no longer block approval|Owner plan approved 2026-12-25|Committed as fbaf8b6 on master, unreleased|
|CHG-000071|2026-12-25 / Claude|Exchange rates master (SPEC-0019-ADD-006)|No rates → Masters → Exchange Rates tab (entity switch, rate list, Add Currency, change, deactivate, history). Dev DB: schema upgraded (backup backups/local-dev/dev.local.sqlite.pre-currency-20261225); UAE USD 3.6725 added in the browser walk-through|apps/api/prisma/schema.prisma, prisma/sql/{crm_p0_db_initial_constraints,initial_create}.sql, create_database.sh, src/lib/startupDatabaseGate.ts, src/routes/quoteMasters.ts; apps/web/src/api/quote-masters.ts, components/masters/exchange-rates-tab.tsx, pages/masters-page.tsx(.test.tsx); scripts/module-specs.cjs|SPEC-0019-ADD-006, owner plan approved 2026-12-25|Uncommitted, awaiting owner approval|

## Versions and acceptance

|Date|Module|API|Schema|Revision|Changes|Decision / evidence|
|---|---|---|---|---|---|---|

## Pending work

Confirm ownership, history and versions. Review fields, permissions, workflows, tests and dependencies before acceptance. Preserve prior decisions and record superseding revisions here.

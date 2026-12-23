# SPEC-0017 · companies

Module version: pending · API: 0.0.0-draft · Schema: pending · Registry revision: 002 (draft addendum proposed, not approved)

Owner: Thejas Dharmaraj · Baseline acceptance pending

[API contract](API_CONTRACT.yaml) · [Data dictionary](DATABASE_SCHEMA.md) · [Relationships](ER_DIAGRAM.mmd) · [Policy](../VERSIONING_POLICY.md)

## Scope

A Company is the customer organisation a Lead (an "Order" in the future UI) belongs to. It is scoped to one Testron entity: the same real-world company that deals with both India and UAE is two separate Company records, one per entity (owner policy, CRM_TARGET_ARCHITECTURE.md section 3). Every Lead must point to a Company of its own entity; many Leads may point to the same Company.

Today the database model exists (7 Company tables, numbering engine, composite foreign key from Lead) but there is no HTTP route, no screen and no way to create a Company except directly in the database. Lead creation is blocked for that reason (see SPEC-0004). This revision drafts the first usable slice, Company Master. It is a proposal: nothing below is approved or implemented.

Sources: apps/api/prisma/schema.prisma (Company, CompanyAddress, CompanyFacility, CompanyContact, CompanyTaxRegistration, CompanyComplianceDocument, CompanyAuditLog), apps/api/src/lib/numberingEngine.ts, apps/api/src/lib/mutationAuthorization.ts (authorizeCompanyTarget), docs/02-architecture/CRM_TARGET_ARCHITECTURE.md sections 3 and 6, REQ-CRM-01.1 to 01.13 and REQ-CRM-16.1 to 16.5 in REQUIREMENTS_TRACEABILITY_MATRIX.md. Source reading only; nothing was run.

Boundaries: Lead is owned by [SPEC-0004](../SPEC-0004-leads/SCREEN_REGISTRY.md); numbering by SPEC-0018; audit patterns by SPEC-0020; entity and user by SPEC-0003 and SPEC-0002.

## Screens

Sources: apps/web/src/app/router.tsx and nav-config.ts. Route presence does not establish working integration.

|Screen ID|Path|Frontend|API mapping|Permissions / entity|Tests / acceptance|
|---|---|---|---|---|---|

No screen exists yet. Proposed screens (not implemented; IDs are reserved by this draft):

|Screen ID|Path|Frontend|API mapping|Permissions / entity|Tests / acceptance|
|---|---|---|---|---|---|
|SPEC-0017-SCR-001|/companies|Proposed|Addendum SPEC-0017-ADD-001 (list, search)|leads module grant; active entity|Pending|
|SPEC-0017-SCR-002|/companies/new|Proposed|ADD-001 (duplicate check, create)|leads module grant; active entity|Pending|
|SPEC-0017-SCR-003|/companies/:id|Proposed|ADD-001 (read, edit, owner, archive, restore, merge, linked leads)|leads module grant; admin tier for archive and merge|Pending|
|SPEC-0017-SCR-004|(embedded in lead create form)|Proposed|ADD-001 (search, duplicate check, quick create)|leads module grant|Pending|

## Backend and API register

|API ID|Method|Path|Handler source|
|---|---|---|---|
|SPEC-0017-API-001|GET|/api/companies|apps/api/src/routes/companies.ts|
|SPEC-0017-API-002|GET|/api/companies/duplicates|apps/api/src/routes/companies.ts|
|SPEC-0017-API-003|POST|/api/companies|apps/api/src/routes/companies.ts|
|SPEC-0017-API-004|GET|/api/companies/{id}|apps/api/src/routes/companies.ts|
|SPEC-0017-API-005|PATCH|/api/companies/{id}|apps/api/src/routes/companies.ts|
|SPEC-0017-API-006|PUT|/api/companies/{id}/address|apps/api/src/routes/companies.ts|
|SPEC-0017-API-007|POST|/api/companies/{id}/contacts|apps/api/src/routes/companies.ts|
|SPEC-0017-API-008|PATCH|/api/companies/{id}/contacts/{contactId}|apps/api/src/routes/companies.ts|
|SPEC-0017-API-009|POST|/api/companies/{id}/archive|apps/api/src/routes/companies.ts|
|SPEC-0017-API-010|POST|/api/companies/{id}/restore|apps/api/src/routes/companies.ts|
|SPEC-0017-API-011|POST|/api/companies/{id}/merge|apps/api/src/routes/companies.ts|
|SPEC-0017-API-012|GET|/api/companies/{id}/leads|apps/api/src/routes/companies.ts|

No dedicated HTTP operation identified. Proposed operations are described in addendum SPEC-0017-ADD-001 below and carry no API IDs until approved.

## Implementation status (revision 002, source-read, nothing executed)

|Item|Frontend|Backend|Database|Owner acceptance|Notes|
|---|---|---|---|---|---|
|Company core record and reference numbering|None|Numbering engine exists (lib/numberingEngine.ts); no Company route or service|7 tables present in schema and in the legacy dev database after the 2026-12-19 upgrade|Not accepted|Reference format TE-IN-CMP-000001 and TE-UAE-CMP-000001, continuous, 6 digits|
|Company to Lead link|None|authorizeCompanyTarget (same entity, not archived) is used by lead creation only|Lead.companyId NOT NULL with composite foreign key (entityId, companyId)|Not accepted|Many leads per company allowed; no unique rule on Lead.companyId|
|Addresses, facilities, contacts, tax registrations, compliance documents|None|None|Tables present, empty|Not accepted|Partial unique indexes (one default address per purpose, one primary contact) exist in initial_create.sql|
|Company audit log|None|None|CompanyAuditLog table present|Not accepted||
|16 placeholder companies|None|None|Created 2026-12-19 by a one-off upgrade of dev.local.sqlite: one per old lead, named from the lead company name, classification prospect|Needs owner review|Code comments say placeholder Companies must not be created for real business records. These came from synthetic development data|

## Business rules and open questions

Rules marked (design) come from the approved CRM design documents, rules marked (observed) from source. None is accepted by the owner yet.

|Rule ID|Rule|Basis|
|---|---|---|
|SPEC-0017-RULE-001|A Company belongs to exactly one entity. Cross-entity linking of two Company rows for the same real-world company is out of scope for now|Design section 3.1 and 3.3|
|SPEC-0017-RULE-002|The Company reference (for example TE-UAE-CMP-000001) is issued by the numbering engine inside the same transaction as the insert, is unique per entity, and never changes afterwards|Observed: schema, numberingEngine.ts|
|SPEC-0017-RULE-003|Legal name is required. Trading name is optional. Normalised name (lower case, trimmed, single spaces) is stored for matching only|Observed: schema comment on normalizedName|
|SPEC-0017-RULE-004|Same-company test (owner default, 2026-12-19): equal normalised legal name AND equal country within one entity. A match produces a warning that shows the existing company and lets the user open it. It never blocks creation. A tax number, when present, only raises match confidence|Owner default; design section 3.6|
|SPEC-0017-RULE-005|No hard delete. Archive records who, when and why. An archived company cannot receive new leads. Its existing leads are untouched. Restore re-enables new leads|Design section 3.6, REQ-CRM-16.5|
|SPEC-0017-RULE-006|Every edit increments version. An update that sends a stale version is rejected with 409 and changes nothing|REQ-CRM-01.10|
|SPEC-0017-RULE-007|Every change writes a CompanyAuditLog row (who, when, field, old, new) in the same transaction|REQ-CRM-01.9|
|SPEC-0017-RULE-008|A company has an owner (an active Admin or Sales user with access to the entity). Only the owner or an admin tier user can change it|REQ-CRM-01.11, mirrors Lead ownership|
|SPEC-0017-RULE-009|Merge (owner default): an admin tier user merges a duplicate company into a surviving company of the same entity. All leads and enquiries move to the survivor in one transaction, the duplicate is archived with reason "merged into <reference>", both audit logs record it. Merging is never automatic|Owner default 2026-12-19|
|SPEC-0017-RULE-010|The Company is the source of truth for company identity and details. Leads point to it. See SPEC-0004 for how lead capture fields are treated|Owner default 2026-12-19|
|SPEC-0017-RULE-011|Every Company route follows the entity security standard: explicit entity context, authorisation re-read inside the write transaction, object-level entity check, no cross-entity reads|ENTITY_SECURITY_FOUNDATION.md|
|SPEC-0017-RULE-012|Duplicate detection (owner decisions 2026-12-22). Step 1 deterministic normalisation: lower case, strip punctuation and dots, collapse spaces, map equivalent legal suffixes to one token (LLC = L.L.C., LTD = LIMITED, and similar; list in code, unit tested), and derive a core name without the suffix. Step 2 tiers, warnings only, never blocking, never automatic merge, never establishing identity: STRONG = same entity, same normalised name and same country. POSSIBLE = same core name with a different legal structure (for example LLC versus FZE); same website domain; or fuzzy core-name similarity at or above the threshold. Algorithm: normalised Levenshtein similarity, 1 minus edit distance divided by the longer core-name length, compared to the threshold. Threshold: 0.85 initially, held as one central constant in a single code module (no schema change, no admin screen); cores shorter than 4 characters are compared exactly only, so short names do not flood users. Slice 1 uses name, country, fuzzy and domain only. Tax and registration number matching is DEFERRED to its approved later slice (no temporary fields). Matches never cross entities and each shows its reason|Owner 2026-12-22, REQ-CRM-01|
|SPEC-0017-RULE-013|Synthetic placeholder companies (the 16 created from synthetic leads) exist only in isolated dev, test, UAT and demo data and must never be promoted to production. The in-code ban on placeholder companies for real business records stays enforced. Before any production load, their dependencies (leads, numbering allocations) are listed and verified. Genuine records and referential integrity are preserved. A verification status for genuine companies is assessed separately later|Owner 2026-12-22 (OQ-003)|
|SPEC-0017-RULE-014|Archive, restore and merge are admin tier only, enforced in the backend inside the write transaction and mirrored in the UI (controls hidden or disabled); entity boundaries apply. Ownership alone confers nothing. Owners may request these actions by contacting an admin (no workflow built now). Archive and restore keep all history and check dependencies. Merge needs explicit confirmation, dependency validation, one transaction and audit rows. Permanent deletion and automatic merging are prohibited|Owner 2026-12-22 (OQ-004)|
|SPEC-0017-RULE-015|Creating a company requires the existing Leads module grant with its create permission and authorised entity scope, checked in the backend. Module access alone does not allow create or edit. Other modules that may legitimately read companies keep read-only visibility. No new Company module grant|Owner 2026-12-22 (OQ-005)|
|SPEC-0017-RULE-016|Industry and classification are configurable master lists (REQ-CRM-16.1, 16.2) held in the existing MasterList table (categories industry and companyClassification), shared organisation-wide (entityId null) unless a later requirement says otherwise. Admins create, rename, deactivate and reactivate values; users select active values only. Codes are stable and unique per category. A value in use is never deleted; deactivating keeps historical meaning. Every change is audited. Hardcoded lists are not acceptable|Owner 2026-12-22 (OQ-006)|
|SPEC-0017-RULE-017|Architecture decision for CRM-P9, recorded now and not built: Company rows stay entity-specific with their own ids, owners, histories and transactions and are never merged across entities. A future shared company identity (preferred over pairwise row links) can tie rows that are the same verified legal company, and is kept distinct from parent, subsidiary and group relations. Linking never grants cross-entity data access. No schema, migration, API or UI work until CRM-P9|Owner 2026-12-22 (OQ-007)|
|SPEC-0017-RULE-018|Slice 1 contents: core record, ONE default business address, and multiple contacts with an optional primary contact. A company can be created with no address and no contact (enquiry-stage records). Deferred: tax registration management, facilities, multiple addresses, compliance documents, financial profiles, cross-entity identity link. No temporary fields for deferred items; existing functionality stays|Owner 2026-12-22 (OQ-008)|
|SPEC-0017-RULE-019|Company access by role (owner decision 2026-12-22), enforced in the backend and mirrored in the UI. Anyone with the Leads module in the entity may see companies, the default address and contacts, and may create one. Sales may edit core fields (legal and trading name, website, phone, email, industry, classification, address, contacts) ONLY on companies they own. Only Admin tier may change the owner, archive, restore or merge, and manage the industry and classification lists. No financial or restricted fields exist in slice 1; when they arrive, field-level rules apply to every read path (SPEC-0002 Rule 009). Permission grants themselves follow SPEC-0002 rules 001 to 011|Owner 2026-12-22 (OQ-009)|

Open questions (nothing here is decided):

|ID|Question|Why it matters / owner decision|
|---|---|---|
|SPEC-0017-OQ-001|Is "normalised name plus country" the right same-company test, or should website domain or tax number also count? Should the warning also catch near-matches such as "LLC" versus "L.L.C."?|ANSWERED 2026-12-22: Rules 004 and 012. Name plus country is primary, supplemented by tax and registration numbers, website domain and fuzzy name match. LLC and L.L.C. are equal after normalisation; different legal structures stay "possible match, review"|
|SPEC-0017-OQ-002|How should the 16 placeholder companies be marked "needs review"? Proposal: new column Company.dataStatus (confirmed or needs_review) set to needs_review for them. Alternative: reuse classification, which mixes two meanings. A new column changes schema.prisma and initial_create.sql and the startup fingerprint|SUPERSEDED 2026-12-22 by OQ-003 and confirmed through OQ-010: the earlier approval of Company.dataStatus is withdrawn. No column, badge or filter|
|SPEC-0017-OQ-003|Are placeholder companies acceptable at all, given the in-code rule against them for real business records? These came from synthetic data|ANSWERED 2026-12-22: Rule 013. The 16 are synthetic, allowed only in dev, test, UAT and demo data, never promoted to production, and the in-code placeholder rule stays. No schema or fingerprint change for them|
|SPEC-0017-OQ-004|Which role may archive, restore and merge: admin tier only (proposal), or the company owner too?|ANSWERED 2026-12-22: Rule 014. Admin tier only for archive, restore and merge; ownership alone gives no right; owners may request; no deletion; no automatic merge; no approval workflow now|
|SPEC-0017-OQ-005|Should creating a company need a module grant of its own, or reuse the existing leads module grant (proposal)?|ANSWERED 2026-12-22: Rule 015. Reuse the existing Leads module grant with its create permission; archive, restore and merge stay admin tier|
|SPEC-0017-OQ-006|Industry and classification lists: fixed lists in code, or configurable master lists (REQ-CRM-16.1 and 16.2 say configurable)?|ANSWERED 2026-12-22: Rule 016. Configurable master lists on the existing MasterList table, organisation-wide, admin managed. No schema change expected|
|SPEC-0017-OQ-007|When two entities deal with the same real company, should there ever be a link between the two Company rows (for a combined customer view in CRM-P9)?|ANSWERED 2026-12-22: Rule 017. Approved in principle; recorded now, built in CRM-P9; Company rows are never merged across entities|
|SPEC-0017-OQ-008|Which fields beyond the core record belong in the first slice? Proposal: core record plus one default address plus contacts. Tax registrations, facilities and compliance documents follow in a later slice|ANSWERED 2026-12-22: Rule 018. Slice 1 = core record, one default address, multiple contacts with an optional primary. Everything else deferred|
|SPEC-0017-OQ-009|Exact set of fields visible and editable by Sales versus Admin|ANSWERED 2026-12-22: see Rule 019 and SPEC-0002 access control design|
|SPEC-0017-OQ-010|Your answers to OQ-002 and OQ-003 disagree: OQ-002 approves a Company.dataStatus column (confirmed, needs_review) with a migration, audit and badges; OQ-003 says do not add it, and do not touch schema.prisma, initial_create.sql or the startup fingerprint for the synthetic placeholders. Which stands? Default used here: OQ-003 (no schema change). With that default the 16 are identified by a documented list of reference numbers and are excluded from any production data load, and no UI badge is built|RESOLVED 2026-12-22: no schema change. OQ-003 supersedes OQ-002. Placeholder reference numbers are kept in a documented list and the synthetic records are excluded from every production load after their dependencies are validated. schema.prisma, initial_create.sql and the startup fingerprint stay unchanged. Any verification status for genuine but incomplete companies is assessed separately|
|SPEC-0017-OQ-011|Fuzzy name match: proposed similarity threshold 0.85 on the core name, tunable by an admin-visible setting later. Accept this starting value?|RESOLVED 2026-12-22: initial threshold 0.85, see Rule 012|
|SPEC-0017-OQ-012|Tax and registration numbers live in CompanyTaxRegistration, whose screens are a later slice. Accept that number matching applies to numbers already stored (none in slice 1 UI) and becomes live when that slice lands?|RESOLVED 2026-12-22: tax and registration number matching goes live only with its approved later slice. Slice 1 matches on normalised name, country, fuzzy name and website domain. No temporary fields|
|SPEC-0017-OQ-013|Master list changes (industry, classification) have no audit table. Approve a second audit table, reuse PermissionAuditLog by adding a scope value (schema trigger change), or accept no audit for now?|Rule 016 gap|
|SPEC-0017-OQ-014|Please give the starting industry and classification values (code and label) to seed|Lists are empty today|

## Field mappings and business rules

|Requirement ID|Screen / control|API property|Backend ID / rule|Table / column ID|Validation / audit|Test reference|
|---|---|---|---|---|---|---|

## Addenda

|Addendum ID|Targets|Before and proposed behaviour|Impact and rollback|Acceptance criteria|Decision and date|
|---|---|---|---|---|---|
|SPEC-0017-ADD-001|SPEC-0017-SCR-001 to SCR-004; new Company API; SPEC-0004 lead create|Before: no Company route or screen; lead creation blocked. Proposed: Company Master slice (see section below)|Adds routes, screens and one optional schema column. Rollback: remove the routes and screens; no data is rewritten except the optional dataStatus column|See acceptance list below|PROPOSED, awaiting owner approval|

### SPEC-0017-ADD-001 - Company Master, slice 1 (APPROVED by owner 2026-12-22; backend and frontend IMPLEMENTED, uncommitted)

**Request.** Staff need to find, create and maintain customer companies, and to see every lead under a company, so leads can be created again and many leads can sit under one company.

**Slice split (revised 2026-12-22, Rule 018).** Slice 1: core record, search, tiered duplicate warning, owner, archive and restore, audit, merge, linked leads, ONE default address, contacts with optional primary, and configurable industry and classification lists. Later slices: tax registration management, facilities, multiple addresses, compliance documents, financial profiles, parent company, cross-entity identity (CRM-P9).

**Workflow.**
1. User opens Companies, searches by name, reference, country or owner (default: active entity, not archived).
2. To create: enter legal name and country (required), trading name, industry and classification (pick lists), website, phone, email, optional default address, optional contacts, owner (defaults to the user). Only legal name and country are required. The form calls the duplicate check first and shows STRONG and POSSIBLE matches, each with its reason, as a warning with links. The user can open a match or continue.
3. Create allocates the reference and writes the company, the audit row and the allocation in one transaction.
4. Company detail shows the fields, version, owner, audit history and a table of linked leads (lead number, status, owner, created). Edit sends the version it loaded.
5. Admin tier can archive (reason required), restore, or merge a duplicate into another company of the same entity.
6. In the lead create form the user searches a company or creates one inline (same duplicate warning), then submits the lead.

**Proposed API** (new, IDs reserved; all JSON; all require login, the leads module and an explicit active entity):

|Ref|Method and path|Purpose|Errors|
|---|---|---|---|
|SPEC-0017-ADD-001-A01|GET /api/companies|List with q, country, ownerId, archived, page, pageSize; entity scoped|400, 401, 403|
|SPEC-0017-ADD-001-A02|GET /api/companies/duplicates|Warning check by legalName and country|400, 401, 403|
|SPEC-0017-ADD-001-A03|POST /api/companies|Create; returns company with reference|400, 401, 403, 409|
|SPEC-0017-ADD-001-A04|GET /api/companies/{id}|Detail with audit summary and lead count|401, 403, 404|
|SPEC-0017-ADD-001-A05|PATCH /api/companies/{id}|Edit fields and owner with expectedVersion|400, 401, 403, 404, 409|
|SPEC-0017-ADD-001-A06|POST /api/companies/{id}/archive|Archive with reason (admin tier)|400, 401, 403, 404, 409|
|SPEC-0017-ADD-001-A07|POST /api/companies/{id}/restore|Restore (admin tier)|401, 403, 404, 409|
|SPEC-0017-ADD-001-A08|POST /api/companies/{id}/merge|Merge into targetCompanyId (admin tier, same entity)|400, 401, 403, 404, 409|
|SPEC-0017-ADD-001-A09|GET /api/companies/{id}/leads|Leads under the company, entity scoped|401, 403, 404|
|SPEC-0017-ADD-001-A10|GET, PUT /api/companies/{id}/address|The one default address (optional)|400, 401, 403, 404, 409|
|SPEC-0017-ADD-001-A11|GET, POST /api/companies/{id}/contacts and PATCH, DELETE-as-deactivate /api/companies/{id}/contacts/{contactId}|Multiple contacts; at most one primary|400, 401, 403, 404, 409|
|SPEC-0017-ADD-001-A12|GET /api/master-lists/{category} (and GET /api/master-lists/{category}/manage for admin tier, inactive values included)|Active values for pickers (industry, companyClassification); any logged-in user|401, 403, 404|
|SPEC-0017-ADD-001-A13|POST /api/master-lists/{category}, PATCH /api/master-lists/{category}/{code} (admin tier; one router, per-route guard)|Create, rename, deactivate, reactivate (admin tier); duplicate codes refused; value in use cannot be deleted|400, 401, 403, 404, 409|

**Validation.** industry and classification must be active codes in the master list (an inactive code already stored is still shown and kept). Archive, restore, merge and master-list admin routes require admin tier. legalName 1 to 255, required. country required, from the existing country list. website normalised like leads. email format. phone free text up to 50. expectedVersion integer required on every edit and state change. ownerId must be an active Admin or Sales user with access to the entity.

**Data and migration.** No schema change. Company.industry and Company.classification already hold text codes, and the MasterList table already supports categories industry and companyClassification. Work is: seed the starting values as ordinary rows (in the dev database only after your approval of the value list), and add the admin routes. The 16 synthetic placeholder companies are left untouched (Rule 013); the Company.dataStatus column is NOT added (OQ-010 resolved: no schema change). Existing classification values on Company rows are checked against the seeded list before any rename.

**Audit.** CompanyAuditLog row per create, edit, archive, restore, merge, owner change. Merge also writes a note on every moved lead through EditAuditLog (editKind company_merge).

**Financial impact.** None. Company-level totals are not shown in slice 1 because lead and quotation values may be in different currencies (risk P0-R05).

**Exceptions.** Stale version gives 409. Cross-entity id gives 404. Archived company cannot be chosen for a new lead (400). Merge into itself, into an archived company or across entities is refused.

**Dependencies.** Entity security foundation (explicit entity context). Numbering configuration rows for the company type (present in the upgraded dev database). SPEC-0004 addendum SPEC-0004-ADD-001 for lead create and link.

**Tests to define before coding** (case names; none exist yet):
- placeholder list: the documented 16 reference numbers exist, none is changed, and the production-load exclusion check lists their dependent leads and allocations
- create allocates reference TE-UAE-CMP-NNNNNN and a numbering allocation row atomically; two concurrent creates never share a number
- duplicate check finds same normalised name and country in the same entity only, never in the other entity
- stale version update returns 409 and leaves the row unchanged
- cross-entity read, edit, archive and merge are all refused with no data change
- archived company is refused for new lead creation; restore re-enables it
- merge moves every lead and enquiry, archives the duplicate, writes both audit rows, and rolls back completely on failure
- sales can edit only companies they own, and cannot change owner; sales role cannot archive, restore or merge; owner of the company cannot either; admin tier can; the creator needs the Leads create permission, module access alone is refused
- duplicate tiers: LLC versus L.L.C. is STRONG; LLC versus FZE is POSSIBLE; same domain is POSSIBLE; other entity never matches; warning never blocks, merges or links anything
- fuzzy cases at 0.85: spelling variation (Alfa Plast vs Alpha Plast) matches; punctuation and suffix variants match; short names (under 4 core characters) match only exactly; genuinely distinct names (Alfa Plast vs Delta Pack) do not match; boundary pair just below 0.85 does not match; threshold is read from the one central constant
- master lists: admin can add, rename, deactivate, reactivate; duplicate code refused; used value cannot be deleted; inactive value not selectable but still displayed on old records; changes audited; regular user cannot manage
- company with no address and no contact can be created; second default address and second primary contact are refused
- search by name, reference, country, owner and archived flag; pagination bounds
- frontend: list, create with duplicate warning, edit conflict message, archive dialog, lead create company picker

**Acceptance criteria for you (manual).** (1) Create a company in UAE and see its TE-UAE-CMP reference. (2) Create a second with the same name and country and see the warning, then continue anyway. (3) Open it and see the audit history. (3a) As an admin add a new industry in the list settings and pick it on a company. (4) Archive it and confirm it cannot be picked for a new lead, then restore it. (5) Merge the duplicate into the first and confirm leads moved. (6) Switch to India and confirm none of the UAE companies are visible.

**IMPLEMENTED 2026-12-22.** Backend: lib/companyMatching.ts (normalisation, tiers, 0.85 central constant, normalised Levenshtein), lib/companyMasterLists.ts, routes/companies.ts (A01 to A11), routes/masterLists.ts (A12, A13), mounted in app.ts. Frontend: api/companies.ts, components/company-fields.tsx, pages/companies-page.tsx (search, paging, archived filter, create dialog with live duplicate warning), pages/company-detail-page.tsx (details, address, contacts, linked leads, history, archive, restore, merge dialogs; controls disabled or hidden by the permission flags the API returns), route and sidebar entry Companies under the Leads module grant. Rules 004 to 019 enforced in the backend inside each write transaction (re-authorisation through the transaction, entity scope on every query, version check, audit row). Evidence: security suite 199/199 (181 existing, 8 SPEC-0002, 10 new SPEC-0017 backend cases covering numbering atomicity and concurrency, optional address and contacts, duplicate tiers, stale version, cross-entity read/edit/archive refusal, Sales owner-only edits and admin-only archive/restore/merge, archive and restore, merge with audit, master lists); default unit suite 31/31 (10 new matching cases incl. LLC vs L.L.C., FZE, domain, short names, boundary below 0.85); web 104/104 (4 new), web typecheck and production build clean; offline spec check passes.
**Known gaps and deviations (owner attention).**
1. Master list changes are NOT audited. Rule 016 asks for audit logging, but no suitable audit table exists and a second new audit table needs your approval (SPEC-0017-OQ-013).
2. The starting industry and classification lists are not approved or seeded. Until a category has at least one value, any text is accepted for it; once it has values, only active codes are accepted (inactive stored values stay editable). Seeding needs your approved list (SPEC-0017-OQ-014).
3. Country is free text (trimmed, required): there is no existing country list to validate against; the duplicate check compares it case-insensitively.
4. Owner change: RESOLVED 2026-12-22. The company page has an admin-tier Owner dropdown (eligible owners come from GET /api/leads/owners; saves through PATCH with ownerId and expectedVersion; no new endpoint).
5. The lead create form company picker (workflow step 6) belongs to SPEC-0004-ADD-001, which is not approved, so it is not built.
6. Merge moves leads, enquiries and contacts (contacts lose primary status); the duplicate's own address stays on the archived record.
7. Not run: a manual browser check of the new screens against the dev database, and the full backend regression beyond security, unit, DB-C01 and startup-gate suites.
8. Sales see only their own leads in a company's lead list (existing lead visibility rule), so the list can be shorter than the lead count shown.

**Rollback.** Remove the new routes and screens. Data created through them stays as ordinary Company rows.

## Change history

|Change ID|Date / author|Targets and layer|Before → after and reason|Files / evidence|Addendum / approval|Versions / commit|
|---|---|---|---|---|---|---|
|CHG-000001|2026-12-19 / Codex|SPEC-0017 documentation|Initial source inventory for traceability|Four files in this folder|Owner requested setup|Unreleased|
|CHG-000005|2026-12-19 / Claude|SPEC-0017 documentation (no application code)|Empty inventory → draft scope, status, 11 rules, 9 open questions and proposed addendum ADD-001 (Company Master slice 1)|This file. Sources listed in Scope|Proposed, owner approval pending|Unreleased, not committed|
|CHG-000006|2026-12-22 / Claude|SPEC-0017 documentation (no application code)|Owner answers to OQ-001 to OQ-008 recorded as rules 012 to 018; slice 1 widened to one address and contacts; master list routes A12 and A13 added; no schema change by default; conflict between OQ-002 and OQ-003 raised as OQ-010; OQ-011 and OQ-012 added|This file|Owner answers in session; ADD-001 still not approved|Unreleased, not committed|
|CHG-000008|2026-12-22 / Claude|SPEC-0017 documentation (no application code)|OQ-010, OQ-011, OQ-012 resolved; OQ-002 marked superseded by OQ-003; Rule 012 now documents the algorithm, the 0.85 central threshold and deferred tax matching; fuzzy and placeholder-list test cases added|This file|Owner decisions in session; ADD-001 still not approved|Unreleased, not committed|
|CHG-000010|2026-12-22 / Claude|SPEC-0017 documentation (no application code)|OQ-009 answered as Rule 019 (Sales edit own companies only); links to SPEC-0002 access control design|This file, SPEC-0002|Owner answers in session|Unreleased, not committed|
|CHG-000014|2026-12-22 / Claude|SPEC-0017 backend, frontend, tests, spec tooling|No Company routes or screens → Company Master slice 1 (A01 to A13, Companies list and detail screens, matching module); inventory tool mapped companies and master-data routers|apps/api/src/{lib/companyMatching.ts,lib/companyMasterLists.ts,routes/companies.ts,routes/masterLists.ts,app.ts}, apps/web/src/{api/companies.ts,components/company-fields.tsx,pages/companies-page.tsx,pages/company-detail-page.tsx,app/router.tsx,app/nav-config.ts}, tests, scripts/module-specs.cjs; security 199/199, unit 31/31, web 104/104|ADD-001 approved by owner 2026-12-22|Unreleased, not committed|
|CHG-000030|2026-12-23 / Claude|Companies (consumer of SPEC-0019-ADD-001)|Company country on create and edit must be a name from the shared country list (stored in its listed spelling); an unchanged stored value is still accepted. Industry and classification lists now have starting values and an audit log. Address country unchanged (free text)|See SPEC-0019 CHG-000030|SPEC-0019-ADD-001 approved 2026-12-23|Committed a7285fc|
|CHG-000034|2026-12-23 / Claude|New company dialog (companies-page.tsx CreateCompanyDialog)|Review fix: the dialog now has an address section (line 1 and 2, city, state or emirate, postal code; country from the company). Opened from the new-lead page it is required, because a lead copies the address; from Companies it stays optional. Before, a company created while qualifying an enquiry blocked the lead until the address was added elsewhere.|Security 247/247, web 139/139, API unit 53/53, typechecks, web build and spec check pass; checked in Chrome at 390 px as test Sales and Admin users|Owner review 2026-12-23: "yes fix all with your recommendations"|Committed dc5fa23|

## Versions and acceptance

|Date|Module|API|Schema|Revision|Changes|Decision / evidence|
|---|---|---|---|---|---|---|

## Pending work

All items below are open. No code is written until you approve an addendum.

1. OQ-009 to OQ-012 are resolved. The only decision still open for this module is approval of ADD-001 and the starting industry and classification lists; SPEC-0002 OQ-002 to OQ-004 affect permissions work.
2. Approve the starting industry and classification value lists, and approve SPEC-0017-ADD-001 (revised 2026-12-22) together with SPEC-0004-ADD-001.
3. After approval: define the tests, then build backend, then frontend against the approved revision, run only the affected tests plus reuse of earlier accepted evidence, then your manual acceptance.
4. Later slices: tax registrations, facilities, multiple addresses, compliance documents, parent company, CRM-P9 identity link.

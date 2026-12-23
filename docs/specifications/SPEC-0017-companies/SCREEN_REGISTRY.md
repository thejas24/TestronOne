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
|SPEC-0017-API-013|POST|/api/companies/{id}/registrations|apps/api/src/routes/companies.ts|
|SPEC-0017-API-014|PATCH|/api/companies/{id}/registrations/{regId}|apps/api/src/routes/companies.ts|
|SPEC-0017-API-015|DELETE|/api/companies/{id}/registrations/{regId}|apps/api/src/routes/companies.ts|
|SPEC-0017-API-016|GET|/api/companies/{id}/business|apps/api/src/routes/companies.ts|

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
|SPEC-0017-OQ-012|Tax and registration numbers live in CompanyTaxRegistration, whose screens are a later slice. Accept that number matching applies to numbers already stored (none in slice 1 UI) and becomes live when that slice lands?|RESOLVED 2026-12-22: tax and registration number matching goes live only with its approved later slice. Slice 1 matches on normalised name, country, fuzzy name and website domain. No temporary fields Live from 2026-12-23 with SPEC-0017-ADD-004 R5|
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

### SPEC-0017-ADD-002 - Companies list redesign (APPROVED by owner 2026-12-23; IMPLEMENTED 2026-12-23, browser-checked, not committed)

**Request (owner, 2026-12-23).** Better design for the Companies page: buttons, layout and how companies are shown. Owner choices: a table inside a card (following the validated data-workspace prototype); row details lead counts, main contact and last activity (no classification badge); filters country, industry, classification and owner; a reusable table component, used by Companies only for now (Leads, Enquiries and Users later).

|Item|Before|After|
|---|---|---|
|R1 labels|Industry showed the master code (e.g. film_sheet); classification not shown|Masters labels (retired values included) for industry and classification, on the company's second line with the reference|
|R2 layout|Plain table on the page background; reference first; only the name clickable; no hover|Table in a card with a toolbar and footer; company first with initials; whole-row click opens the company (the name stays a real link); hover; long text cut with the full value on hover|
|R3 row details|Reference, company, country, industry, owner|Company (name, trading name, reference, classification, industry), country, main contact (primary, else first active; phone and email on hover), leads ("open · total", links to the company's leads), last activity (latest activity on the company's leads, relative time), owner, Archived badge|
|R4 filters and sort|Search and a "Show archived" checkbox; no sort|Search with clear button; Country, Industry, Classification and Owner (Admin tier only) selects; Clear filters; Active / Archived switch; sortable headers with aria-sort (company, country, leads, last activity), sorted on the server; filters, sort and page kept in the address|
|R5 pagination and states|Secondary Previous/Next that looked disabled|"Showing 1–25 of N" in a live region, ghost Previous page / Next page buttons; skeleton rows while loading; empty state with Clear filters when filters match nothing|
|R6 phones|Record cards with reference, trading name, country, industry, owner|Record cards with initials, contact, lead counts and last activity; filters in a Filters dialog|
|R7 API|GET /api/companies: q, country, ownerId, archived, page, pageSize|Adds industry, classification and sort (name, country, leads, activity, "-" for descending; anything else 400). Each item adds openLeadCount, leadCount, mainContact, lastActivityAt; the response adds countries (distinct countries of the entity's companies). Everything stays limited to the active entity. No new route, no schema change, no new dependency (TanStack Table is already installed and was unused)|

**Who sees which counts.** Lead counts, last activity and the leads sort count only the leads the user may see (visibleLeadWhere): a Sales user sees their own leads, the same as the company's leads list and the Leads page it links to. The main contact comes from the company's active contacts, primary first.

**Widths.** From 1280 px all columns show; between 768 and 1279 px the Main contact column is left out so the table fits without sideways scrolling (the phone cards show it); below 768 px record cards. Filter boxes are labelled "Filter by country" and so on, so they never share a name with a form field.

**Implemented.** API: routes/companies.ts (list params industry, classification, sort; lastActivityByCompany; counts, contact, countries). Web: components/ui/data-table.tsx, lib/format-relative.ts, company-fields.tsx (useMasterLabel), api/companies.ts (CompanyRow, CompanySort), pages/companies-page.tsx (list only; the create dialog is unchanged). Tests: security-tests (4 cases: Admin counts, contact and activity; Sales own-lead counts; industry, classification and country filters by entity; server sorts and a bad sort refused), companies-page.test.tsx (4 cases: labels, contact, counts, activity and row click; sort headers, URL filters and Clear filters; Sales without Owner filter and the empty state; phone cards and the Filters dialog). Security 255/255 (4 new), web 145/145 (4 new), API unit 53/53, typechecks, web build and spec check pass; browser-checked at 1440, 1280, 1024 and 390 px as Super Admin and the review Sales user.

**Shared component.** apps/web/src/components/ui/data-table.tsx (SPEC-0009), built on @tanstack/react-table in server mode, follows FRONTEND_DESIGN_SYSTEM_STANDARD §6 and §8.

**Rollback.** Restore the old list markup; the extra API fields and params are additive and can stay.

### SPEC-0017-ADD-003 - New Company form, shared address block and State lists (APPROVED by owner 2026-12-23; IMPLEMENTED CHG-000037, not committed)

**Request (owner, 2026-12-23).** The New Company dialog looked "crumbled and out of sync" (every dialog was 384 px wide). Rename Legal name to Company Name and "State or emirate" to State; show the states of the chosen country in a dropdown; put the fields in a sensible order. Owner choices: wide dialog with sections and buttons always visible; states for every country, generated once from an open-source package used as a development tool only (country-state-city was considered first but is GPL-3.0, so country-region-data, MIT licence, was chosen with the owner on 2026-12-23); the same address block on the company page.

|Item|Before|After|
|---|---|---|
|R1 dialog|384 px, one long column, buttons at the very end|768 px dialog (SPEC-0009-ADD-002 size lg) with sections Company, Contact Details and Address; Cancel and Create Company always visible at the bottom; single column on phones|
|R2 order and words|Legal name, Country, Trading name, Industry, Classification, Website, Phone, Email, Address (line 1, line 2, city, "State or emirate", postal code)|Company: Company Name*, Trading Name, Industry, Classification (duplicate warning under it). Contact Details: Email, Phone, Website. Address: Country*, State, City, Postal Code, Address Line 1, Address Line 2. API field names unchanged (legalName)|
|R3 State|Free text|Shared AddressFields with a State picker: a list of the chosen country's states when the country has any, otherwise a text box. Changing the country clears a state not in the new list. A stored state not in the list stays shown as "(not in list)". Stored as text; no server validation change|
|R4 company page|Business address card with free-text Country and State|Same AddressFields block|
|R5 state data|None|apps/web/src/data/states.json, generated by scripts/generate-states.cjs from country-region-data 4.x (MIT licence, (c) Benjamin Keen; dev dependency only): state names per country name in COUNTRIES, no cities or coordinates; loaded on demand in its own chunk|

**Rollback.** Restore the old dialog and address card; delete states.json, the script and the dev dependency. No data change.

### SPEC-0017-ADD-004 - Tax and registration numbers (APPROVED by owner 2026-12-23; IMPLEMENTED CHG-000038, not committed)

**Request (owner, 2026-12-23).** Company details lack tax numbers, needed on documents and invoices; the name differs by country (UAE Trade Licence No, India GST No, and so on). Owner choices: types from a Masters list tagged by country (SPEC-0019-ADD-002); several numbers per company with an optional expiry; entered on the company page and in New Company; known formats checked, a number already on another company gives a warning, not a block. Note given to the owner: UAE invoices need the TRN (VAT, 15 digits); the Trade Licence No is a separate number, so both are offered.

|Item|Rule|
|---|---|
|R1 storage|The existing CompanyTaxRegistration table (DB-A04), unused until now. No schema change. Fields used: type (registrationType code), number (as typed, trimmed), country (the type's country, or the company's country for an any-country type), expiresAt (optional). jurisdiction, issuedAt and verified stay unused|
|R2 types|Active registrationType values whose country is the company's country, plus the any-country values. A stored retired type keeps its label and may stay|
|R3 format|Checked for built-in codes only (shared registrations.ts): uae_trn 15 digits; in_gstin GST format; in_pan AAAAA9999A; in_cin 21-character CIN; sa_vat 15 digits starting and ending with 3. Other types: 1 to 50 characters. Spaces, hyphens, dots and slashes are ignored for checks and matching|
|R4 same company|The same type and number twice on one company is refused|
|R5 other companies|A number already on another company in the same entity is a strong duplicate match ("Same TRN"), shown as a warning; never blocks. OQ-012 number matching is live with this addendum. Never searches other entities|
|R6 access|As for contacts and address: company owner or Admin tier, within the entity; archived companies are read only; each change bumps the company version (409 when stale) and writes a CompanyAuditLog row (editKind registration) with from and to values, so a removed number is kept in history|
|R7 screens|Company page card "Tax and Registration" (list, Add, Edit, Remove with confirm; Expired badge; "Expires in N days" within 30 days). New Company section "Tax and Registration" (optional rows, types follow the chosen Country), written in the same transaction as the company|
|R8 merge|A merge moves leads only, as before; numbers stay on the archived source company|
|R9 API|SPEC-0017-API-013 POST /api/companies/{id}/registrations, API-014 PATCH and API-015 DELETE /api/companies/{id}/registrations/{regId}, each with expectedVersion; API-003 create accepts registrations[] (max 20); API-002 duplicates accepts numbers (legalName optional with it); API-004 detail returns registrations. New routes placed last in companies.ts so earlier API numbers stay unchanged|
|R10 history|The company History card shows kinds in words (Created, Details Changed, Address Changed, Contacts Changed, Tax and Registration, Archived, Restored, Merged In, Merged Out)|

**Out of scope.** Compliance document uploads; printing numbers on quotations or invoices (Quotations excluded for now); verification workflow.

**Rollback.** Remove the routes, card and section; rows already in CompanyTaxRegistration stay and are harmless.

### SPEC-0017-ADD-005 - "Business With Us" on the company page (APPROVED by owner 2026-12-23; IMPLEMENTED CHG-000040, not committed)

- Owner choices: name "Business With Us"; deal values asked when a lead is marked Won or Lost (SPEC-0004-ADD-006); totals per currency, never converted; win rate and counts only.
- New route SPEC-0017-API-016 GET /api/companies/{id}/business: entity-scoped like the company detail; counts only the leads the user may see (Sales: own leads, shown as "Based on the leads you can see."). Returns open, won, lost, win rate (won / (won + lost), null with none closed), Revenue Won and Value Lost per currency with deal counts, and how many won or lost deals have no value.
- Card on the Overview tab: Open, Won, Lost and Win Rate tiles (Open, Won and Lost link to /leads?companyId=…&status=… only for users with the Leads module); one line per currency ("AED 130,000.50 · 1 deal"); "No won or lost deals yet." when nothing is closed.
- SPEC-0004-RULE-009 still holds: amounts in different currencies are never added together or converted.

### SPEC-0017-ADD-006 - Company page layout: header, tabs and view-first cards (APPROVED by owner 2026-12-23; IMPLEMENTED CHG-000040, not committed)

- Owner request: the page looked crowded and confusing; use icons wherever possible. Owner chose header + tabs and view first with an Edit button.
- Header: company icon, name, reference, classification and Archived badges; icon chips for location, industry, owner (a dropdown when the user may change it), and email, phone and website as links. New Lead button and a More menu holding Archive / Restore and Merge Into… (by permission). The version number is no longer shown.
- Tabs Overview / Leads / History, kept in ?tab=. The Leads tab shows how many leads are open ("0 open"; owner request 2026-12-23), counted like Business With Us (only leads the user may see).
- Overview: Business With Us, then Company Details and Tax and Registration (left), Business Address and Contacts (right). Details and Address show text with icons; Edit opens the form with Save and Cancel. Contacts show initials, role, mail and phone links and a row menu (Make Primary, Remove); Add Contact opens a dialog. Tax numbers use icon buttons (Edit, Remove) with names. A new address starts with the company's country.
- History is a timeline with an icon per change kind; dates as "23 Dec 2026, 11:31"; leads list dates as "31 Jan 2026".
- No API, permission, version-check, duplicate-warning or audit change. Lucide icons only, no new package.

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
|CHG-000036|2026-12-23 / Claude|Companies list (GET /api/companies, companies-page.tsx), shared DataTable|Plain table with raw industry codes and a checkbox → table in a card with Masters labels, main contact, lead counts, last activity, Country/Industry/Classification/Owner filters, server sort, address-kept filters, phone cards with a Filters dialog|routes/companies.ts, data-table.tsx, format-relative.ts, company-fields.tsx, api/companies.ts, companies-page.tsx and test, entityIsolation.test.ts; Security 255/255 (4 new), web 145/145 (4 new), API unit 53/53, typechecks, web build and spec check pass; browser-checked at 1440, 1280, 1024 and 390 px as Super Admin and the review Sales user|ADD-002 approved by owner 2026-12-23 (layout, row details, filters and scope chosen in session; plan approved)|Unreleased|
|CHG-000037|2026-12-23 / Claude|New Company dialog (companies-page.tsx), company page address card, shared AddressFields/StateField, states.json|384 px dialog with 13 squeezed fields, "Legal name", free-text "State or emirate" → 768 px dialog in Company / Contact Details / Address sections with pinned Cancel and Create Company; "Company Name"; Country, State, City, Postal Code, Address Line 1 and 2; State is a list of the chosen country's states (text box when the country has none; a stored off-list state kept as "(not in list)"); same block on the company page ("Business Address", "Save Address"). No API or schema change|address-fields.tsx, use-states.ts, data/states.json (generated by scripts/generate-states.cjs from country-region-data, MIT, dev dependency only; country-state-city rejected as GPL-3.0), dialog.tsx, companies-page.tsx, company-detail-page.tsx and tests; Security 255/255, web 148/148 (3 new), API unit 53/53, typechecks, web build (states.json in its own 60 KB chunk) and spec check pass; browser-checked at 1440, 1024 and 390 px as Super Admin (UAE 7 emirates, India 36, USA 62, Oman 11, Saudi Arabia 13, Svalbard text box; test company TE-UAE company id 26 "Browser Check Address Trading LLC" created with a Dubai address and shown on its page)|ADD-003 approved by owner 2026-12-23 (layout, every country, reuse, generated data; package choice country-region-data confirmed after the GPL finding)|Unreleased|
|CHG-000038|2026-12-23 / Claude|Company tax and registration numbers: API-002, 003, 004 and new API-013..015; company page and New Company; CompanyTaxRegistration first use|No tax numbers on companies (table unused, Rule 018 later slice) → several numbers per company with type from the Masters Registration Types list, number, optional expiry; built-in formats checked (TRN, GSTIN, PAN, CIN, Saudi VAT); same number on another company in the entity warns ("Same TRN"), never blocks; owner-or-admin edits, version and audit as for contacts. No schema change|packages/shared/src/{registrations,masters,index}.ts and tests/registrations.test.ts; apps/api/src/lib/{companyRegistrations,companyMasterLists}.ts, routes/companies.ts, entityIsolation.test.ts; apps/web/src/components/registration-fields.tsx, api/companies.ts, pages/{company-detail,companies}-page.tsx and test; Security 259/259 (4 new), web 151/151 (3 new), API unit and shared 57/57 (4 new), typechecks, web build and spec check (110 operations) pass; browser-checked at 1440 and 390 px as Super Admin on the owner's running dev servers: TRN, Trade Licence No (expired) added, a third number removed with confirm, history labels, same-TRN warning on company 20, India company 27 created with a GSTIN, Masters list with countries|ADD-004 approved by owner 2026-12-23 (types by country in Masters, several with expiry, company page and New Company, format check plus duplicate warning)|Unreleased|
|CHG-000040|2026-12-23 / Claude|Company page (SCR-002) and new API-016|ADD-005 Business With Us card and route; ADD-006 layout: header with icon chips and More menu, Overview / Leads / History tabs, view-first cards with Edit, contact dialog and row menu, history timeline|companies.ts (API-016 at the end), company-detail-page.tsx, components/company/* (new), api/companies.ts, companies-page.test.tsx, entityIsolation.test.ts; Security 267/267 (4 new), web 162/162 (6 new or rewritten), API unit and shared 61/61 (4 new), typechecks, verify_initial_create_sql AGREE, web build and spec check (112 operations, no existing id shifted) pass; browser-checked at 1440, 1024 and 390 px as Super Admin and test Sales|ADD-005 and ADD-006 approved by owner 2026-12-23 (plan approved)|Unreleased|
|CHG-000049|2026-12-23 / Claude|Companies list sort (GET /api/companies)|Name and country sorted by byte value (capitals first), lead-count sort for Admins in the database → every sort in memory over the matching companies with a case-insensitive collator; same counts (visibleLeadWhere), same keys, same 400 for unknown sorts; ties by name, then id|routes/companies.ts, entityIsolation.test.ts (1 new, a lowercase name and country); Security 276/276, API typecheck pass; browser-checked as Super Admin and Review Sales, no data changed|Owner request 2026-12-23 (with SPEC-0004 CHG-000048)|Unreleased|
|CHG-000058|2026-12-23 / Claude|Companies list at tablet widths; company page header owner|List: Owner cut at 768 px → Last Activity hidden below 1280 px. Header: the Owner dropdown saved on change → the owner is shown as text with Change (Admins), which opens a Change Owner dialog with a note ("… becomes the owner and can edit this company. Its leads keep their own owners."), Save only after a change, and Cancel. Same PATCH /api/companies/{id} and permissions|pages/companies-page.tsx, pages/company-detail-page.tsx; companies-page.test.tsx (2 new: dialog with Cancel sending nothing and Save sending ownerId, no Change without permission); browser-checked at 1024 and 768 px (and 1440 / 390 px regression, 3 roles × 16 pages × 4 widths: no overflow, errors or failed calls), no data changed; owner dialog opened and cancelled, 0 writes|Owner request 2026-12-23 ("yes go ahead with all four tablet fixes")|Unreleased|

## Versions and acceptance

|Date|Module|API|Schema|Revision|Changes|Decision / evidence|
|---|---|---|---|---|---|---|

## Pending work

All items below are open. No code is written until you approve an addendum.

1. OQ-009 to OQ-012 are resolved. The only decision still open for this module is approval of ADD-001 and the starting industry and classification lists; SPEC-0002 OQ-002 to OQ-004 affect permissions work.
2. Approve the starting industry and classification value lists, and approve SPEC-0017-ADD-001 (revised 2026-12-22) together with SPEC-0004-ADD-001.
3. After approval: define the tests, then build backend, then frontend against the approved revision, run only the affected tests plus reuse of earlier accepted evidence, then your manual acceptance.
4. Later slices: tax registrations, facilities, multiple addresses, compliance documents, parent company, CRM-P9 identity link.

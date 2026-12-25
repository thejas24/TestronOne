# SPEC-0004 · leads

Module version: pending · API: 0.0.0-draft · Schema: pending · Registry revision: 003 (draft addendum proposed, not approved)

Owner: Thejas Dharmaraj · Baseline acceptance pending

[API contract](API_CONTRACT.yaml) · [Data dictionary](DATABASE_SCHEMA.md) · [Relationships](ER_DIAGRAM.mmd) · [Policy](../VERSIONING_POLICY.md)

## Scope

A Lead (shown as "Order" in the future UI, API paths unchanged) is one sales opportunity. It belongs to one entity and, from now on, to one Company of that entity. Many leads can belong to the same company. Its lifecycle is new, contacted, quotation, won or lost, with activities, follow-ups, documents and (today) at most one quotation.

Current state, source-read (apps/api/src/routes/leads.ts, leadWorkspace.ts, lib/leadImport.ts, lib/toLead.ts, routes/publicEnquiries.ts, schema.prisma Lead and Enquiry):
- The database requires Lead.companyId (not null) and checks it belongs to the same entity.
- POST /api/leads answers 503 "Company selection is not yet available" unless a companyId is sent. No screen can send one, so no lead can be created from the product today.
- CSV import always fails ("temporarily unavailable").
- Website enquiries (/api/public) no longer create a lead. They create an Enquiry row that nothing can read or qualify yet (Enquiry Inbox is a later phase).
- PATCH /api/leads/{id} edits the lead's own text copy of the company name, address and contact fields. It cannot change the lead's company.
- Duplicate detection (GET /api/leads/duplicates) compares lead text fields only, not Companies.
- The workspace shows the quotation only when exactly one exists; two or more are withheld (quotationAmbiguous) and some quotation helpers return 409. Multiple quotations per lead are a later phase.
- No Leads screen exists. /leads is a placeholder.

This revision drafts the lead side of Company Master slice 1 together with [SPEC-0017](../SPEC-0017-companies/SCREEN_REGISTRY.md). It is a proposal. Nothing below is approved or implemented.

Boundaries: Company is owned by SPEC-0017; quotations by SPEC-0005; enquiries by SPEC-0014; reminders by SPEC-0016.

## Screens

Sources: apps/web/src/app/router.tsx and nav-config.ts. Route presence does not establish working integration.

|Screen ID|Path|Frontend|API mapping|Permissions / entity|Tests / acceptance|
|---|---|---|---|---|---|
|SPEC-0004-SCR-001|/leads|Route present|SPEC-0004-API-005 (proposed use, plus filter by company)|leads module grant; active entity|Pending (screen to be built under ADD-001)|

Proposed screens (not implemented; IDs reserved by this draft):

|Screen ID|Path|Frontend|API mapping|Permissions / entity|Tests / acceptance|
|---|---|---|---|---|---|
|SPEC-0004-SCR-002|/leads/new|Proposed|SPEC-0004-API-006 and SPEC-0017 company search|leads module grant; active entity|Pending|
|SPEC-0004-SCR-003|/leads/:id|Proposed|SPEC-0004-API-007, API-008, API-010 and workspace routes|leads module grant; owner or admin tier|Pending|
|SPEC-0004-SCR-004|(company card inside lead detail)|Proposed|SPEC-0004-API-007 plus ADD-001-A13|leads module grant|Pending|
|SPEC-0004-SCR-005|/form/:token|Route present|SPEC-0004-API-025, API-026 and API-027 (ADD-002)|public token link; no sign-in|Pending|
|SPEC-0004-SCR-006|/leads/:id/requirements|Route present|SPEC-0004-API-007 (workspace read) and the staff-answers route (ADD-004)|leads module grant; owner or admin tier (same as SCR-003)|ADD-009|

## Backend and API register

|API ID|Method|Path|Handler source|
|---|---|---|---|
|SPEC-0004-API-001|GET|/api/leads/owners|apps/api/src/routes/leads.ts|
|SPEC-0004-API-002|GET|/api/leads/duplicates|apps/api/src/routes/leads.ts|
|SPEC-0004-API-003|GET|/api/leads/import/template|apps/api/src/routes/leads.ts|
|SPEC-0004-API-004|POST|/api/leads/import|apps/api/src/routes/leads.ts|
|SPEC-0004-API-005|GET|/api/leads|apps/api/src/routes/leads.ts|
|SPEC-0004-API-006|POST|/api/leads|apps/api/src/routes/leads.ts|
|SPEC-0004-API-007|GET|/api/leads/{id}|apps/api/src/routes/leads.ts|
|SPEC-0004-API-008|PATCH|/api/leads/{id}|apps/api/src/routes/leads.ts|
|SPEC-0004-API-009|DELETE|/api/leads/{id}|apps/api/src/routes/leads.ts|
|SPEC-0004-API-010|PATCH|/api/leads/{id}/status|apps/api/src/routes/leadWorkspace.ts|
|SPEC-0004-API-011|PATCH|/api/leads/{id}/follow-up|apps/api/src/routes/leadWorkspace.ts|
|SPEC-0004-API-012|POST|/api/leads/{id}/activities|apps/api/src/routes/leadWorkspace.ts|
|SPEC-0004-API-013|PATCH|/api/leads/{id}/activities/{activityId}|apps/api/src/routes/leadWorkspace.ts|
|SPEC-0004-API-014|POST|/api/leads/{id}/documents|apps/api/src/routes/leadWorkspace.ts|
|SPEC-0004-API-015|GET|/api/leads/{id}/documents/{documentId}/download|apps/api/src/routes/leadWorkspace.ts|
|SPEC-0004-API-016|GET|/api/leads/{id}/documents/{documentId}|apps/api/src/routes/leadWorkspace.ts|
|SPEC-0004-API-017|DELETE|/api/leads/{id}/documents/{documentId}|apps/api/src/routes/leadWorkspace.ts|
|SPEC-0004-API-018|POST|/api/leads/{id}/company|apps/api/src/routes/leadWorkspace.ts|
|SPEC-0004-API-019|PATCH|/api/leads/{id}/documents/{documentId}|apps/api/src/routes/leadWorkspace.ts|
|SPEC-0004-API-020|PATCH|/api/leads/{id}/requirement-types|apps/api/src/routes/leadWorkspaceRequirements.ts|
|SPEC-0004-API-021|POST|/api/leads/{id}/requirement-request|apps/api/src/routes/leadWorkspaceRequirements.ts|
|SPEC-0004-API-022|POST|/api/leads/{id}/requirement-request/reopen|apps/api/src/routes/leadWorkspaceRequirements.ts|
|SPEC-0004-API-023|POST|/api/leads/{id}/requirement-request/revoke|apps/api/src/routes/leadWorkspaceRequirements.ts|
|SPEC-0004-API-024|PUT|/api/leads/{id}/requirement-request/answers|apps/api/src/routes/leadWorkspaceRequirements.ts|
|SPEC-0004-API-025|GET|/api/public/forms/{token}|apps/api/src/routes/publicForms.ts|
|SPEC-0004-API-026|PUT|/api/public/forms/{token}|apps/api/src/routes/publicForms.ts|
|SPEC-0004-API-027|POST|/api/public/forms/{token}/submit|apps/api/src/routes/publicForms.ts|
|SPEC-0004-API-028|GET|/api/leads/{id}/requirement-pdf|apps/api/src/routes/requirementPdf.ts|
|SPEC-0004-API-029|POST|/api/leads/{id}/requirement-pdf/preview|apps/api/src/routes/requirementPdf.ts|
|SPEC-0004-API-030|POST|/api/leads/{id}/requirement-pdf/apply|apps/api/src/routes/requirementPdf.ts|
|SPEC-0004-API-031|PATCH|/api/leads/{id}/deal-value|apps/api/src/routes/leadDealValue.ts|
|SPEC-0004-API-032|POST|/api/leads/{id}/reopen|apps/api/src/routes/leadDealValue.ts|

## Implementation status (revision 003, source-read, nothing executed)

|Item|Frontend|Backend|Database|Owner acceptance|Notes|
|---|---|---|---|---|---|
|Create lead (API-006)|None|Gated: 503 unless companyId given; then same-entity and not-archived check inside the transaction|companyId NOT NULL, composite foreign key|Not accepted|Cannot be used from the product until a company picker exists|
|List, read, edit, delete lead (API-005, 007, 008, 009)|None|Implemented, entity scoped|Present|Not accepted|Edit changes the lead's own company text only|
|Status, follow-up, activities (API-010 to 013)|None|Implemented|Present|Not accepted||
|Documents (API-014 to 017)|None|Implemented; delete has no guard for released quotation PDFs|Present|Not accepted|REQ-CRM-12.1 open|
|CSV import (API-003, 004)|None|Template works; import always refuses|n/a|Not accepted|Needs company matching|
|Duplicate check (API-002)|None|Lead text fields only|n/a|Not accepted|No company awareness|
|16 existing leads|None|n/a|Each linked to a placeholder company (2026-12-19 upgrade)|Needs review|8 per entity, synthetic data|

## Business rules and open questions

|Rule ID|Rule|Basis|
|---|---|---|
|SPEC-0004-RULE-001|Every lead belongs to exactly one company of the same entity. The database enforces this|Observed: schema|
|SPEC-0004-RULE-002|Any number of leads may belong to one company. There is no limit and no unique rule on the company link|Observed: schema; design|
|SPEC-0004-RULE-003|A lead cannot be created against an archived company or a company of another entity. The check is re-read inside the creating transaction|Observed: authorizeCompanyTarget|
|SPEC-0004-RULE-004|A lead can never move to another entity. Country must resolve to the active entity on create and edit|Observed: leads.ts|
|SPEC-0004-RULE-005|Owner default: the company holds company identity and details; the lead points to it. On create, the server copies the company's name, address, city, state, country, website and industry into the lead's own columns as a record of what was true at that time (they feed quotations and PDFs today)|Owner default 2026-12-19; keeps existing quotation code working|
|SPEC-0004-RULE-006|Owner default: after create, company identity fields on the lead (companyName, companyAddress, city, state, country, website, industryType) are no longer edited on the lead. They are changed on the Company, and the lead screen shows the Company's current values. Contact person fields stay editable per lead because the contact differs per enquiry|Owner default; changes PATCH contract, see open questions|
|SPEC-0004-RULE-007|Moving a lead to another company of the same entity is a separate, audited action with a reason (admin tier or lead owner). It writes an EditAuditLog entry and refreshes the lead's copied identity fields|Proposed, fills a gap found in review|
|SPEC-0004-RULE-008|When a lead is created, the existing duplicate check is extended with a soft warning that lists open leads already under the chosen company. It never blocks|Proposed|
|SPEC-0004-RULE-009|Money is never added across currencies or converted (risk P0-R05). Since SPEC-0004-ADD-006 / SPEC-0017-ADD-005 (2026-12-23) company totals of deal values are shown one line per currency|Observed: dashboard behaviour; amended by owner 2026-12-23|
|SPEC-0004-RULE-010|Archiving a company does not change its leads. Existing leads continue normally|Design section 3.6|

Open questions:

|ID|Question|Why it matters|
|---|---|---|
|SPEC-0004-OQ-001|Rule 006 changes PATCH /api/leads/{id}: company identity fields would be refused after create. Accept this contract change, or keep them editable on the lead as a copy?|Breaking change to API-008 and any consumer|
|SPEC-0004-OQ-002|Who may move a lead to a different company: admin tier only, or the lead owner too? Must the target company be in the same entity (yes by database rule)?|Permissions|
|SPEC-0004-OQ-003|When a lead moves company or the company's details change, should draft quotations refresh their company information? Released quotations never change. This overlaps REQ-CRM-13|Quotation integrity|
|SPEC-0004-OQ-004|Should the lead's contact person link to a Company contact record (slice 1B), or stay free text?|Data quality|
|SPEC-0004-OQ-005|CSV import: match company by exact normalised name and country and create nothing automatically, or require a company column with a reference? It stays off until decided|Import|
|SPEC-0004-OQ-006|Should the UI label change from Lead to Order now (REQ-CRM-06.1) or later?|Wording|
|SPEC-0004-OQ-007|Website enquiries are stored but unreadable. Is the Enquiry Inbox (CRM-P2) the next slice after this one, or must a minimal read-only list come with it?|Lost enquiries|
|SPEC-0004-OQ-008|Lead list filters needed in slice 1: company, status, owner, country, text search. Anything else?|Scope|

## Field mappings and business rules

|Requirement ID|Screen / control|API property|Backend ID / rule|Table / column ID|Validation / audit|Test reference|
|---|---|---|---|---|---|---|

## Automated test references

IDs identify suites. Use the full test title to identify each assertion scenario. Registration alone does not imply execution or coverage.

|Test ID|Source|
|---|---|
|SPEC-0004-TC-001|apps/api/tests/leadImport.test.ts|

## Addenda

|Addendum ID|Targets|Before and proposed behaviour|Impact and rollback|Acceptance criteria|Decision and date|
|---|---|---|---|---|---|
|SPEC-0004-ADD-001|SPEC-0004-SCR-001 to SCR-004; API-005, 006, 007, 008; new link and company endpoints|Before: leads cannot be created; no Leads screens; company not editable or visible. Proposed: lead list, create and detail with company (see below)|Contract change to PATCH API-008 (OQ-001) and additions to list and detail responses. Rollback: restore the 503 gate and hide the screens|See acceptance list below|PROPOSED, awaiting owner approval|

### SPEC-0004-ADD-001 - Leads with companies, slice 1 (PARTLY APPROVED 2026-12-22: the company picker and create path only; A12, A13, A14, A15 and the list and detail screens are NOT approved and NOT built)

**Request.** Staff must be able to create and work leads again, choose or create the company, and see all leads under a company.

**Workflow.**
1. Leads list (/leads): table with lead number, company (reference and name), contact, status, owner, entity country, created. Filters: text, status, owner, company. Default sort newest first. Only the active entity.
2. New lead (/leads/new): pick a company (search; create inline with duplicate warning). The form then shows the company's details read-only and asks for contact person, designation, email, phone, notes, reference, owner (admin tier) and optional follow-up. Submit calls create with companyId. The server copies company identity into the lead (Rule 005). If the company already has open leads, a soft warning lists them.
3. Lead detail (/leads/:id): company card (reference, name, link to the company), lead fields, status control, activities, follow-ups and documents (existing backend), quotation summary (existing behaviour).
4. Change company: admin tier or owner chooses another company of the same entity and a reason. The action is audited.
5. Company page (SPEC-0017) lists all leads under it.

**Proposed API changes.**

|Ref|Change|Notes|
|---|---|---|
|SPEC-0004-ADD-001-A11|POST /api/leads (API-006): companyId required; remove the 503 gate|Existing server-side checks stay|
|SPEC-0004-ADD-001-A12|GET /api/leads (API-005): add companyId filter; each row includes company {id, reference, legalName}|Compatible addition|
|SPEC-0004-ADD-001-A13|GET /api/leads/{id} (API-007): include company {id, reference, legalName, country, archived}|Compatible addition|
|SPEC-0004-ADD-001-A14|PATCH /api/leads/{id} (API-008): refuse company identity fields after create (Rule 006)|Breaking, needs OQ-001|
|SPEC-0004-ADD-001-A15|POST /api/leads/{id}/company: move to companyId with reason|New; audited|
|SPEC-0004-ADD-001-A16|GET /api/leads/duplicates (API-002): add openLeadsUnderCompany when companyId given|Compatible addition|

**Validation.** companyId positive integer, same entity, not archived. Reason for company move 1 to 500 characters. Existing lead field validation is unchanged.

**Data and migration.** No schema change for leads. The 16 existing leads keep their placeholder company links. Their copied identity fields already match.

**Audit.** Lead create is already recorded in Activity. Company move writes EditAuditLog (editKind company_change) with old and new company ids.

**Financial impact.** None.

**Exceptions.** Archived or cross-entity company on create or move gives 400 or 404 and changes nothing. Stale concurrent changes are refused.

**Dependencies.** SPEC-0017-ADD-001 (company search, create, archive state). Entity security standard.

**Tests to define before coding** (case names; none exist yet):
- create with a valid same-entity company succeeds and copies identity fields; with archived, other-entity or missing company fails with no lead created
- many leads can be created under one company
- list filter by company returns only that company's leads in the active entity
- PATCH refuses company identity fields after create and still edits contact fields
- company move: allowed roles succeed, others refused; audited; cross-entity target refused; lead stays in its entity
- duplicate check returns open leads under the company
- frontend: list, create with company picker and inline create, detail company card, move dialog

**Acceptance criteria for you (manual).** (1) Create a lead for an existing UAE company. (2) Create a second lead for the same company and see the open-lead warning. (3) Open the company and see both leads. (4) Try to change the company name on the lead and see it is read-only. (5) Move one lead to another UAE company with a reason and see it in the history. (6) Confirm India users cannot see or pick UAE companies. (7) Confirm the 16 old leads still open.

**IMPLEMENTED 2026-12-22 (owner instruction "build the lead company picker (SPEC-0004)"; interpreted as A11, A16 and SCR-002 only).**
- A11: POST /api/leads now requires companyId (the 503 gate is gone; a missing id is a 400 with field companyId). The company is read entity-scoped (404 if not found or in another entity, 400 if archived) and its identity is copied into the lead (name, address from the default address, city, state, country, website, industry); the request's own identity fields are only a fallback for a value the company lacks, and a lead cannot be created if the company still has no address, city, state or country (400 with the field and a message to complete the company first). The authoritative company check and a company-version check run again inside the transaction (409 if the company changed meanwhile). The existing country-to-entity check now runs on the company's country.
- A16: GET /api/leads/duplicates accepts companyId and returns openLeadsUnderCompany (open leads the caller may see, up to 20) and openLeadsUnderCompanyTotal (all open leads under the company in the entity; won and lost are closed). The warning never blocks.
- SCR-002: /leads/new (pages/new-lead-page.tsx): search or inline-create a company (shared create dialog with the duplicate warning), company card with links, open-leads warning, lead form (owner chooser for admin tier), submit goes to the company page because no lead detail screen exists yet. Reachable from a company's "New lead" button; there is no Leads list screen yet, so there is no other entry point.
- Behaviour changes to note: an existing test expecting 503 now expects 400; a cross-entity company attempt is refused as 404 "company not found" before the country check, not as a country 400.
- Evidence: security suite 202/202 (3 new cases: identity copy and many leads per company, refusals with nothing created, open-leads warning scoped by entity), web 106/106 (2 new), unit 31/31, web typecheck and build clean, offline spec check passes.
- Owner eligibility (owner decision 2026-12-22, after the dev database had no Admin or Sales user): an active Super Admin with access to the entity is now an eligible owner for leads and companies (lib/leadAccess.ts, lib/mutationAuthorization.ts); error text now reads "Owner must be an active Admin, Sales or Super Admin user". Evidence: security suite 203/203 with one new case.
- Not built: A12 and A13 (company on lead list and detail), A14 (lead edit refusing company fields, needs OQ-001), A15 (company move, needs OQ-002), lead list and detail screens, company-contact link on the lead (OQ-004). Not run: a browser check on the dev database.

**IMPLEMENTED 2026-12-22 (owner: "go ahead with the Leads list and detail on those defaults"; OQ-001 = company identity read-only on a lead, OQ-002 = admin tier only for company move).**
- A12: GET /api/leads attaches `company` {id, reference, legalName, country, archived} to every row and accepts a `companyId` filter (400 if not a number). A13: GET /api/leads/{id} returns the same `company`.
- A14: PATCH /api/leads/{id} refuses (400, field name returned) any company identity field (companyName, companyAddress, city, state, country, website, industryType) whose value differs from the stored one; unchanged values are accepted. The country-to-entity check was removed from PATCH because identity can no longer change there.
- A15: POST /api/leads/{id}/company (SPEC-0004-API-018, declared last in leadWorkspace.ts so existing route ids do not shift): admin tier, body {companyId, reason 1-500}, same-entity non-archived company with a full address and a country that maps to the entity, identity re-copied, EditAuditLog kind `company_change` (reason recorded) and an activity note, all in one transaction.
- SCR-001 /leads (pages/leads-page.tsx): company reference and name on each row, filters text, status, owner (admin tier), company (`?companyId=`), paging. SCR-003/004 /leads/:id (pages/lead-detail-page.tsx): company card with links, read-only address, editable contact fields, owner, activity, and a Change company dialog for admin tier with a required reason. Leads sidebar item is now live.
- Added after owner review (2026-12-22): detail screen now has a status control (allowed transitions, lost reason, optional reason), an add-note form, and an owner chooser for admin tier, all using existing endpoints; web 110/110.
- Added (owner: "build the follow-up scheduling and documents panels"): follow-up card (datetime-local plus browser timezone, clear) and documents card (list, download, upload, delete with confirm) on the detail screen, using existing endpoints PATCH /follow-up and POST/GET/DELETE /documents; web 111/111.
- OWNER DECISION 2026-12-22 (after manual check, "file upload should take anything and everything ... without limit"): POST /api/leads/{id}/documents (the Documents panel) now accepts any file type and size. It streams to disk (multer diskStorage under uploads/incoming, never memory) and is moved into the lead folder after fresh authorization; empty files and nameless files are refused. Safety kept: downloads and views are always attachments with application/octet-stream and nosniff (only PDFs may open inline), so an uploaded HTML or SVG file cannot run in the app origin. The strict PDF/Word/Excel, 10 MB, magic-byte guard (lib/uploads.ts storeQuoteUpload) is unchanged and still governs the quotation flow. Size is bounded only by free disk; revisit if disk or abuse becomes a concern. The screen shows a live percentage progress bar (XMLHttpRequest) and the file input stays disabled until the upload finishes. Security 208/208, web 111/111.
- Upload details (owner request): choosing a file opens a Name (prefilled with the filename, stored as the document name) and Details (up to 2000 characters) form; Upload starts the progress bar. Details are written to the lead activity log with the upload entry, not to a document column, because a new column would be a schema change needing separate approval. Security 208/208, web 111/111.
- Documents table (owner request 2026-12-22): the Documents card is a table (name, details, type, size, uploaded by, uploaded on, actions Download / Edit / Delete). Edit changes the name and details only (PATCH /api/leads/{id}/documents/{documentId}, SPEC-0004-API-019, appended last so ids do not shift; same lead authorization as other lead writes; recorded in the activity log). SCHEMA CHANGE (additive, owner-approved by request after the column was offered): LeadDocument.description TEXT NOT NULL DEFAULT ''. Dev database upgraded in place after backup backups/local-dev/dev.local.sqlite.pre-docdesc-20261222; initial_create.sql regenerated and verified.
- Not built (deviations): quotation panel on the detail screen (the quotation wizard is a separate module); quotation draft refresh on move (OQ-003); company-contact link on the lead (OQ-004).
- Evidence: security 207/207 (4 new cases; 4 existing PATCH tests adapted to omit identity), unit 31/31, web 109/109 (3 new), web typecheck and build clean, offline spec check passes (83 operations).

**Rollback.** Restore the 503 gate and hide the screens. Leads created through the new screens remain valid rows.

### SPEC-0004-ADD-002 - Lead requirement types and customer requirements form (APPROVED 2026-12-22, IMPLEMENTED, committed 41f02f9, browser-checked 2026-12-23)

**Request (owner, 2026-12-22).** Staff currently email four PDF forms and re-type the answers. After a lead exists, staff tick the requirement types the lead needs (Machinery, Spares, Process Development and R&D, Service; any combination). Staff send one link; the customer sees a tab per ticked type, fills it online, and the answers appear on the lead detail page. Enquiry inbox flow is unchanged (no tagging at enquiry stage).

**Owner decisions already given.** Types are chosen on the lead detail page. One link per lead with a tab per ticked type. Delivery is copy-link only (no email sending). No customer file uploads in this slice (customers list file names and email files as today). Quotations, quotation sheets, products, reminders and reports are not touched.

**Source forms (owner documents, labels transcribed unchanged, revision 00).**

|Type code|Form|Sections to build|
|---|---|---|
|machinery|TE-QF-001 New Machinery and Extrusion Line Requirements|01 Customer and company; 02 Project and application; 03 Raw materials and formulation; 04 Extruder configuration; 05 Feeding and degassing; 06 Downstream and line integration; 07 Utilities, controls and layout; 08 Performance and acceptance; T01 to T07 technical schedules (feedstock and recipe, extruder mechanical design, barrel zoning and thermal control, feeding liquid injection and venting, downstream equipment, electrical utilities and site interfaces, performance guarantees and acceptance protocol); 09 Commercial and delivery; 10 Supporting documents and confirmation|
|spares|TE-QF-002 Twin Screw Extruder Spare Parts Requirements|01 Customer and company; 02 Existing extruder specifications; 03 Spare parts required; 04 Screw elements (kneading blocks, internal spline, material, complete assembly); 05 Barrel and liner (ports, liner, housing, heating and cooling); 06 Spline shaft and adapter stud; 07 Side feeder and vent stuffer; 08 Die head and custom components; 09 Process and application; 10 Failure and wear analysis; 11 Material selection and performance; 12 Item-wise BOM (10-row table); 13 Reverse engineering and custom development; 14 Quality assurance and inspection; 15 Installation and technical support; 16 Commercial and delivery; 17 Supporting documents; 18 Additional requirements; 19 Customer confirmation|
|service|TE-QF-004 Service, Maintenance and Refurbishment Requirements|01 Customer and company; 02 Equipment identification and service scope; 03 Fault and operating history; 04 Inspection and refurbishment scope; 05 Site readiness and safety; 06 Testing, reporting and AMC; T01 to T08 technical schedules; 07 Commercial and delivery; 08 Supporting documents and confirmation|
|process_rd|TE-QF-005 Process Development and R&D Requirements|01 Customer and company; 02 Project objectives and confidentiality; 03 Feedstock and formulation; 04 Process conditions and equipment; 05 Experimental plan and measurement; 06 Safety, samples and waste handling; 07 Scale-up and deliverables; T01 to T09 technical schedules; 08 Commercial and delivery; 09 Supporting documents and confirmation|

TE-QF-003 was not supplied; no form is built for it.

**Behaviour.**

|Ref|Behaviour|
|---|---|
|ADD-002-R01|Lead detail gets a Requirements card with four checkboxes. Saving a change uses the lead's expectedVersion, needs the Leads grant, and writes a lead Activity line. The lead list shows type badges and a type filter; the company page's leads list shows each lead's types|
|ADD-002-R02|Form definitions are data in packages/shared (sections, fields; field types text, textarea, checkbox group, yes/no/N/A, table). One definition renders both the customer page and the staff card. T-sections are optional. QF-002 sections 04 to 08 allow "add another item" (they ask for one block per part number)|
|ADD-002-R03|"Send requirements form" creates one request per lead and shows the link once with its expiry (default 30 days) and a Copy button. The customer page is /form/{token}, outside sign-in. It shows tabs only for the ticked types, pre-fills section 01 from the lead and its company (answers stay editable), autosaves drafts, and has one Submit. After submit it is read-only|
|ADD-002-R04|Staff can reopen (new expiry), revoke, or enter answers on the customer's behalf from a returned PDF. Staff edits are logged|
|ADD-002-R05|Ticking a type later adds its tab to the same link. Unticking a type that already has answers keeps the answers (hidden from the customer, shown to staff as no longer requested) after a confirmation|
|ADD-002-R06|Status shown on the lead: Not sent, Sent, In progress, Submitted, Revoked. Link created, submitted, reopened, revoked and type changes write lead Activity lines|
|ADD-002-R07|Company master data is never changed automatically from answers; staff copy anything across by hand|

**Schema (additive; separate approval step before it is applied).** Lead.requirementTypes (JSON text array, default empty, appended at the end of the model). New table LeadRequirementRequest: id, entityId, leadId (RESTRICT, same-entity composite foreign key like Enquiry.company), tokenHash (unique SHA-256 of a 32-byte random token; the token itself is never stored), status (sent, in_progress, submitted, revoked), answers (JSON keyed by type code then field id), expiresAt, createdBy, createdAt, firstOpenedAt, submittedAt, updatedAt; at most one non-revoked request per lead. Dev database tables are rebuilt to match initial_create.sql exactly after a backup; SQL regenerated and verified; startup fingerprint checked.

**API (new routes appended last in each route file so existing ids do not shift).** Staff, under the existing chain (sign-in, fresh password, role, entity, Leads module, authorization re-checked inside the write transaction): PATCH /api/leads/{id}/requirement-types; POST /api/leads/{id}/requirement-request; POST reopen and revoke; PUT answers (staff entry). GET /api/leads/{id} returns types, status and answers. Public, token only, mounted under /api/public before CSRF like the enquiry intake: GET /api/public/forms/{token}; PUT (save draft); POST submit.

**Security rules for the public link (the part needing your closest review).**
- Token is unguessable, stored only as a hash. Expired, revoked, submitted or unknown tokens get one generic refusal that reveals nothing.
- Server-side validation against the form definition and the lead's ticked types: unknown field ids rejected; per-field and total size caps (answers about 200 KB); text only; nothing rendered as HTML.
- Rate limit per IP and per token. No cookies or session, so no CSRF exposure; Referrer-Policy no-referrer and Cache-Control no-store on these routes.
- A token reaches exactly one lead's form: no listing, and nothing beyond the pre-filled contact block the customer is asked to confirm.
- Entity isolation: the request carries the lead's entity; staff routes authorize entity and lead inside the transaction. Customer text is stored as submitted and never executed or used in a query.
- The forms state they are not binding offers and that typed confirmation is not a digital signature; that wording is shown unchanged on the page.

**Tests to define first.** Shared: unique field ids per form; every section above present. Security: token stored hashed; wrong, expired, revoked and submitted tokens refused; unknown field ids and oversize answers rejected; only ticked types accepted; draft and submit flow; staff cannot read or change another entity's lead or request; type change audited and uses expectedVersion; Sales without the Leads grant refused; rate limit configured; no token or answers in logs. Web: renderer per field type, tabs follow ticked types, autosave, submit lock, Reopen and Revoke, badges and filter.

**Acceptance criteria for you.** (1) Tick Machinery and Spares on a lead and see only those tabs on the customer page. (2) Open the link in a private window, fill, save, return later and continue, then submit. (3) The lead page shows the answers and status. (4) Reopen as staff lets the customer edit again; Revoke stops the link. (5) Unticking a type with answers keeps them after confirmation. (6) The old link does not work after Revoke or expiry.

**Owner answers (2026-12-22: "Approve with your recommendations", all recommendations accepted).** SPEC-0004-OQ-009: link expiry 30 days, staff can reopen [yes]. OQ-010: any user with the Leads grant may tick types and send the link, same as other lead edits [yes]. OQ-011: repeatable "add another item" blocks for QF-002 sections 04 to 08 [yes]. OQ-012: answers capped at about 200 KB per request [yes]. OQ-013: English only for now [yes]. OQ-014: Section 01 pre-fill comes from the lead and its company's primary contact [yes].

**Implementation record (2026-12-22).**
- Shared definitions: packages/shared/src/requirementForms.ts (four forms, field ids unique across each form, strict answer validation, section 01 pre-fill).
- Schema: Lead.requirementTypes (appended last) and table LeadRequirementRequest; initial_create.sql regenerated and verified; dev database backed up to backups/local-dev/dev.local.sqlite.pre-reqforms-20261222 then rebuilt to match exactly; startup check passes.
- Staff routes (API-020 to API-024) are in apps/api/src/routes/leadWorkspaceRequirements.ts, a file sorted after leadWorkspace.ts so existing generated route ids did not shift. Public routes (API-025 to API-027) are in publicForms.ts, mounted under /api/public before the CSRF layer.
- Deviation from R01: saving the type set does not send expectedVersion. The set is replaced as a whole and every change is written to the lead Activity, so a later save simply wins and is visible in the history.
- Public GET of a submitted link stays readable (read-only) so the customer sees the confirmation; every write to a submitted, revoked, expired or unknown token gets the same generic refusal. Revoked and expired tokens get the same refusal on GET.
- Customer-submitted activity lines are attributed to the staff member who created the link (there is no system user).
- Lead list: Requirement type filter (?requirementType=) and a Requirements column; the company page's leads table shows each lead's types.
- SPEC-0004-SCR-005 is the public page /form/{token}.
- Verification: security suite 229/229 (9 new), shared unit tests 5/5, web 123/123 (4 new), both typechecks and the spec tool clean.

**Out of scope.** Customer file upload, email sending, PDF export of answers, translation, the website enquiry form itself, quotation drafting from answers.

**Rollback.** Revert routes, screens and the two schema additions (restore the dev database backup); the enquiry inbox is untouched.

### SPEC-0004-ADD-003 - Requirements by emailed PDF as well as by link (APPROVED 2026-12-23 with OQ-015..018 as recommended; IMPLEMENTED 2026-12-23, committed b5c0c32, browser-checked)

**Request (owner, 2026-12-23).** "Let's have an option to upload the filled PDF in the requirements section so if the client sends us the filled PDF the same will be uploaded and the form will be auto filled based on the PDF." "Sometimes we send the link, sometimes we send the PDF via email, so find an approach."

**Approach: two ways out, one set of answers.** Whatever route a customer uses, the answers land in the same place: the lead's requirements record from ADD-002. Staff read them in the same "View or enter answers" view, and the lead list, company page and dashboard counts treat them the same.

|Route|Staff action|Customer action|How answers come back|
|---|---|---|---|
|R1 Link (exists, ADD-002)|Create customer link, copy link or email|Fills in online|Saved automatically|
|R2 Fillable PDF (new)|"Download PDF form" on the Requirements card, attach to own email (copy-ready email text provided, as for the link)|Fills in with any PDF reader (Acrobat, Edge, Chrome, Preview), saves, emails back|Staff press "Upload filled PDF"; the app reads the fields, shows a preview, staff apply|
|R3 Anything else (old TE-QF files, printed and scanned, handwritten)|Upload the file to Documents|—|Staff type the answers in "View or enter answers" (exists today). Not read automatically|

**R2 in detail.**
- **Generating the PDF.** Built on the server from the same form definitions as the online form (packages/shared requirementForms.ts), so the questions never drift. One file per lead containing the ticked forms in order, Testron header, form code and revision on each page, the standard disclaimer. Every answer box is a real PDF form field named after its question id; checkbox groups become PDF checkboxes; Yes/No/N/A becomes a choice field; tables become one field per cell; repeatable sections (QF-002 04-08) get 3 copies, with a note to email more if needed. Section 01 is pre-filled from the lead and company, and any answers already given online are pre-filled too. A hidden field carries the lead number, form codes and revisions so an upload can be checked against the right lead and form version. No password or link token is ever written into the PDF.
- **Reading it back.** Staff only, on the Requirements card. PDF only, up to 10 MB. The server reads form field values only: it never runs scripts, never follows links, never renders the PDF. Values are checked against the form definition and the lead's ticked types with the same validation as online answers (unknown field ids ignored and listed, size caps unchanged).
- **Safety checks.** The hidden lead number must match the lead it is uploaded to (refused otherwise, so a PDF cannot be applied to the wrong customer). A PDF from an older form revision is accepted only for questions that still exist; others are listed. A PDF with no readable fields (flattened, printed, scanned) is refused with "No form fields found. Upload it to Documents and enter the answers by hand", and nothing changes.
- **Preview before applying.** Each answer is shown with the current value beside it. Default: fill only questions that are empty now (online answers are not overwritten). A tick box "Replace answers already given" overwrites instead. Staff can then "Apply answers" or "Apply and mark submitted".
- **Record keeping.** The uploaded PDF is saved in the lead's Documents (same access and audit as other lead documents). Applying writes an activity line ("Requirements PDF applied: 42 answers, 3 not recognised"). The link status follows the same rules as staff-entered answers today.
- **Both routes at once.** A customer may start online and finish on PDF, or the other way round: the PDF download always includes the latest saved answers, and applying an upload fills what is still empty unless staff choose to replace.

**Security.** Same staff authorization chain and entity checks as the other requirement routes, rechecked inside the write transaction. The download is generated on request and not stored. Uploaded files are parsed in memory, never executed, and kept only as a lead document. Nothing leaves the machine: no outside service, no AI reading.

**New dependency (needs approval).** `pdf-lib` (MIT licence, pure JavaScript, no native code, server only) to create the fillable PDF and read the filled fields. The existing Puppeteer quotation PDF path is not changed.

**API.** `GET /api/leads/{id}/requirement-pdf` (download), `POST /api/leads/{id}/requirement-pdf/preview` (upload, returns the read answers and the comparison, stores nothing), `POST /api/leads/{id}/requirement-pdf/apply` (applies the previewed answers, saves the file to Documents, writes activity). Implemented in apps/api/src/routes/requirementPdf.ts (SPEC-0004-API-028..030), a file sorted after publicForms.ts so no existing API id shifts. Apply takes the same file again and re-reads it on the server; the client never sends answers.

**Schema.** No change: answers use LeadRequirementRequest.answers; the file uses LeadDocument. If a lead has no request yet, applying creates one without a link token (status in progress, or submitted if chosen), so the customer can still be sent a link later.

**Screens.** Requirements card gains "Download PDF form", "Copy email" for the PDF route, and "Upload filled PDF" with the preview dialog.

**Tests to write first.** PDF round trip for each of the four forms (generate, fill programmatically, read back, identical answers); wrong lead number refused; flat PDF refused with no change; unknown fields listed and ignored; size cap; empty-only default versus replace; entity isolation on all three routes; Sales sees only own leads; document and activity written in the same transaction; web: buttons, preview, apply.

**Open questions for approval.**
- SPEC-0004-OQ-015: approve adding `pdf-lib`. Recommended: yes.
- SPEC-0004-OQ-016: for emailed requirements, send the app's generated fillable PDF instead of the current TE-QF files. Recommended: yes (old files still go through R3).
- SPEC-0004-OQ-017: on upload, fill only empty questions by default, with an option to replace. Recommended: yes.
- SPEC-0004-OQ-018: 3 copies of each repeatable QF-002 section in the PDF. Recommended: yes.

**Out of scope.** Reading scanned or handwritten forms, AI extraction, sending email from the app, customer uploads through the public link.

**Rollback.** Remove the three routes, the card buttons and the dependency. No data migration to undo; applied answers stay as ordinary answers.

### SPEC-0004-ADD-004 - Customer and staff answers saved question by question; customer submission shown as the customer (APPROVED and IMPLEMENTED 2026-12-23)

**Request (owner, 2026-12-23, review "Later" list).** A customer's save could overwrite answers staff entered meanwhile (approved fix). The customer's submission was shown under the staff member who created the link ("make it right based on your suggestion").

|Item|Before|After|
|---|---|---|
|R1 partial saves|The customer page and the staff editor sent every answer of each form; the server replaced each sent form as a whole, so the later save dropped the other side's newer answers|Both screens send only the questions that differ from what they last loaded or saved (shared changedAnswers). The server merges question by question (shared mergeAnswers) onto the answers as stored now; the customer save reads them inside its transaction. A repeatable section counts as one answer. If both sides change the same question, the later save wins for that question only. A full-form save is still accepted|
|R2 pre-filled tabs|—|GET /api/public/forms/{token} adds prefilled: the ticked types shown with section 01 pre-filled but nothing stored. The page treats those as empty, so their pre-filled answers are saved in full the first time, as before|
|R3 customer submission|Activity "Customer submitted the requirements form." stored and shown under the link creator, and staff could edit it|Still stored under the link creator (an activity must name a user; no schema change). Shown as "Customer (form link)" on the lead API and the dashboard's recent activity (shared activityActorName, prefix CUSTOMER_FORM_SUMMARY_PREFIX). Staff cannot edit it (server refuses, editable false)|

The filled-PDF apply already merged question by question and is unchanged. The lead page's activity list shows no names, so R3 is visible on the dashboard. No schema change, no new route, no new dependency. Files: packages/shared (requirementForms.ts, index.ts), apps/api routes/publicForms.ts, routes/leadWorkspaceRequirements.ts, lib/toLead.ts, lib/dashboardStats.ts; apps/web api/requirementForms.ts, pages/public-form-page.tsx, components/requirement-form/lead-requirements-card.tsx; tests. Browser check 2026-12-23 on test lead TE-20261202: the customer saved, staff saved a different question, the customer saved again from the still-open page; both answers kept; submission shown as "Customer (form link)" on the dashboard.

**Rollback.** Send and merge whole forms again; show the creator's name. No data to undo.

### SPEC-0004-ADD-005 - Leads filters kept in the address; Follow-Up and Requirement Form filters (APPROVED by owner 2026-12-23 with SPEC-0011-ADD-001; IMPLEMENTED CHG-000039, not committed)

- The Leads list keeps search, status, owner, requirement type, source, follow-up, form and page in the address, so dashboard links, back, reload and shared links keep the view. Clear Filters resets them.
- Follow-Up filter (Overdue, Due Today, Upcoming) uses the existing followUp and timezone API parameters.
- Requirement Form filter (Awaiting Link, Sent, In Progress, Submitted, Expired): new GET /api/leads parameter form, built by the same rule as the dashboard counts (one shared where-builder), always within the leads the user may see. Invalid values give 400.

### SPEC-0004-ADD-006 - Deal value when a lead is won or lost (APPROVED by owner 2026-12-23 with SPEC-0017-ADD-005; IMPLEMENTED CHG-000040, not committed)

- Two new nullable Lead columns: dealValueMinor (BigInt, whole fils / paise, two decimals) and dealCurrency (code from DEAL_CURRENCIES: AED, INR, USD, EUR, GBP, SAR, OMR, QAR; default the entity's own, UAE AED, India INR). Existing leads keep empty values ("Value not recorded"). Rollback: drop the two columns (dev DB backup pre-dealvalue-20261223).
- Marking Won (PATCH /api/leads/{id}/status, API-008) requires dealValue and dealCurrency; marking Lost takes an optional estimated value. Up to 2 decimals, not negative, at most 999,999,999,999.99; checked inside the existing transaction; field errors on dealValue / dealCurrency. The status activity adds "Deal value: AED 125,000.00" (or "Estimated deal value").
- New route SPEC-0004-API-031 PATCH /api/leads/{id}/deal-value corrects the value of a won or lost lead (400 on an open lead; a won lead cannot be cleared). Same authorizeMutation and authorizeLeadTarget checks in one transaction; activity "Deal value changed from … to …". The route lives in leadDealValue.ts, read last by scripts/module-specs.cjs, so existing ids do not shift.
- Lead page: Deal Value and Currency boxes appear when Won or Lost is chosen; a won or lost lead shows its value with an Edit button.
- Won and Lost are final today (LEAD_TRANSITIONS), so a value is never carried back to an open lead. Quotation-driven Won (on hold) does not set a value yet; when Quotations return, the accepted quotation can prefill it.

### SPEC-0004-ADD-007 - Requirements chosen when a lead is created (APPROVED by owner 2026-12-23; IMPLEMENTED CHG-000041, not committed)

- Owner request: a manually added lead is already known to be about something, so New Lead lists the requirement types (Machinery, Spares, Process Development & R&D, Service) as tick boxes; the form link, PDF and answers stay on the lead page.
- Manual lead: at least one is required ("Requirements (choose at least one)"; Create Lead disabled until one is ticked). Qualifying a website enquiry: shown as optional; the enquiry flow is unchanged when none is ticked.
- POST /api/leads gains requirementTypes (known codes only, at most four). Without enquiryId an empty or missing list gets a 400 on requirementTypes ("Choose at least one requirement."). Stored once each in the fixed order inside the existing create transaction; the creation activity reads "Lead created. Requirements: Machinery, Service.". No schema change, no new route.

### SPEC-0004-ADD-008 - Company address not needed to create a lead (owner decision 2026-12-23; IMPLEMENTED CHG-000042, not committed)

- Owner: "The check for Company address need not be at creation of lead; the data is important while we create the quotation, so check for the address and tax details at the time of Quote."
- POST /api/leads and the lead company move (POST /api/leads/{id}/company) no longer refuse a company without address, city or state; the lead's copied address fields are left empty. The company country is still required, because it decides the entity (unchanged country-to-entity rule).
- New Lead shows a note instead of the blocking warning: "No address on this company yet. That is fine for now; the address and tax numbers are checked when a quotation is made."
- PENDING with Quotations (on hold): when a quotation is created, check the company has a complete address and the tax numbers its country needs (SPEC-0017-ADD-004), and copy the company's current address into the lead if the lead's copy is empty. Not built now.

### SPEC-0004-ADD-009 - Lead page redesign, requirements answers page and plain requirement names (APPROVED by owner 2026-12-23; IMPLEMENTED CHG-000043, not committed)

- Owner: the lead page looked clumsy, some buttons were not shown properly, it should match the redesigned company page, the TE-QF codes are not needed next to the requirement names, the top should read "lead number / contact person", and "View or Enter Answers" opened a very long form inside the card that looked different from the customer's form. Owner also asked for icons wherever possible.
- Names (all screens, the customer form, the copy-ready emails and the PDF): Machinery, Spares, Process Development, Service / Maintenance. The process form title is "Process Development Requirements". The TE-QF codes stay only as the PDF's document reference (used to read a returned PDF); they are no longer shown on screens. Old activity rows keep their old wording.
- Lead page (SCR-003): header with the lead number / contact person, status badge, lost reason, created date and icon chips (company, owner, source, follow-up, deal value, email, phone); Update Status opens a dialog (same fields and rules: new status, lost reason, deal value, reason); a More menu holds Other Leads of This Company and, for Admin and Super Admin only, Change Company. Main column: Requirements, Documents (Upload File button, icon actions, empty state), Activity (timeline with icons). Side column: Contact (read first, Edit opens the form) with Lead Source and Owner, Deal Value (won or lost), Follow-up, Company (address, edited on the company page).
- Requirements card: three steps. 1 Choose the forms (icon chips; Save Forms shows only after a change). 2 Send to the customer (online link actions, or the fillable PDF by email). 3 Review the answers (progress per form, Open per form, Review All Answers).
- New screen SCR-006 /leads/:id/requirements: the answers on their own page, laid out like the customer form (overall progress, a tab per form, section list). Summary first: only answered questions, grouped by section, with the count not answered; Edit Answers shows the full form with Save Answers and Save and Mark Submitted (off for a revoked link), and a warning before leaving with unsaved answers. Uses the existing lead workspace read and staff-answers save (SPEC-0004-ADD-004); no API, schema or permission change.
- Also fixed: primary and secondary buttons across the app were shown at the browser default text size instead of the 13.5 px button size, because the class-merge helper took the app's text sizes for colours (lib/cn.ts now knows the app's type scale).

### SPEC-0004-ADD-010 - Early warning on New Lead when the company's country belongs to another office (APPROVED by owner 2026-12-23; IMPLEMENTED CHG-000044, not committed)

- Owner request: warn on New Lead straight away instead of refusing only after Create Lead (seen with a company whose country is India inside the UAE office).
- GET /api/companies/{id} (SPEC-0017) gains one computed field, leadCountryWarning: null when a lead for the company is fine; otherwise the exact message lead create would return (country of another office, using the same country-to-office routing and countryEntityMismatchMessage; or "The company has no country. Add it on the company first."). The country used is the one lead create uses (company country, else the default address country).
- New Lead shows the message as a red alert under the company, with a link to open the company, and keeps Create Lead disabled. The server check on POST /api/leads is unchanged and still the real guard. No schema change, no new route, no permission change.

### SPEC-0004-ADD-011 - New Lead page redesign (APPROVED by owner 2026-12-23; IMPLEMENTED CHG-000045, not committed)

- Owner: redesign New Lead (SCR-002) to match the company and lead pages.
- Header with icon, title and the enquiry notice. Step 1 Company: search with results as rows (icon, name, reference, country), New Company button; once picked, a company tile (name, reference, place, website) with Open Company and Change Company, then the archived, country-of-another-office, open-leads (now linking to each lead, with status names) and no-address notices. Step 2 Lead Details in sections with icons: Contact, Lead (source, reference, owner), Requirements (icon chips), Notes. The footer says why Create Lead is off (another office's country, no requirement, no owner).
- Same fields, rules, payload and navigation as before; no API, schema or permission change. CardTitle gains an optional marker (used for the step numbers).

### SPEC-0004-ADD-012 - Leads list redesign (APPROVED by owner 2026-12-23; IMPLEMENTED CHG-000046, not committed)

- Owner: redesign the Leads list (SCR-001) to match the Companies list and the lead pages.
- The shared list table (components/ui/data-table.tsx) in a card: search (with clear) and the six filters in its toolbar, highlighted when set; the company filter shows as a removable chip with the company name, with the match count and Clear Filters. Columns: Lead (number with a dot for new activity, contact below), Company (initials mark, name, reference), Status, Requirements (type icons; names in the tooltip and for screen readers), Follow-up (date; overdue in the warning colour with an icon; none for won or lost), Deal Value (1280 px and wider), Owner, Updated (relative, full date in the tooltip). Whole rows open the lead. Footer with the range and Previous / Next. Heading "Leads · N" when unfiltered; empty state with New Lead or Clear Filters.
- Phones: the same cards with follow-up, deal value and updated added, and a Filters dialog with the active count.
- Same filters, address parameters, API and order (latest updated first); no sorting by column, because the list API has no sort parameter. No API, schema or permission change.

### SPEC-0004-ADD-013 - Leads list column sorting (APPROVED by owner 2026-12-23; IMPLEMENTED CHG-000047 c30fddc, case-insensitive names CHG-000048 cdc2e0c)

- Owner: add column sorting to the Leads list.
- GET /api/leads (API-005) accepts sort: lead, company, status, followUp, owner, updated, with "-" for descending; anything else gives 400. No sort keeps the old order (latest updated first; soonest follow-up first under the follow-up filter), so existing callers are unchanged. Company sorts by the company's legal name, owner by name, status by pipeline order (New … Lost, in memory), follow-up with no date last; ties go latest updated first. The follow-up filter and every sort work together. Sorting runs on the same visibleLeadWhere and entity filter as before, so a Sales user still sees only their own leads in the entity.
- Not sortable: Deal Value (leads carry different currencies, P0-R05) and Requirements.
- Screen: sortable headers with aria-sort (the DataTable already used on Companies); Updated shows as the default; the sort is kept in the address and survives Clear Filters; choosing the default again removes it from the address.
- Names sort ignoring case (CHG-000048, owner request): company and owner, like status, are sorted in memory with a base-sensitivity collator, because SQLite orders text by byte value (every capital before every small letter). The Companies list does the same since CHG-000049 (SPEC-0017).
- No schema, route, permission or dependency change.

### SPEC-0004-ADD-014 - Customer requirements form refresh (APPROVED by owner 2026-12-23; IMPLEMENTED CHG-000055, not committed)

- Owner: redesign the requirements pages. The staff Requirements page (/leads/{id}/requirements, CHG-000043) already follows the current layout and is unchanged; this addendum covers the public customer form (/form/{token}), the one page customers see.
- Header with the Testron logo. A welcome card: which forms the link holds, that answers save as the customer types, the date the link is open until (from expiresAt, already in the response), and that submitting locks the answers.
- Overall progress shows "n of N answered · p%". The save status shows an icon and "Saved at hh:mm", "Saving…" or "Not saved"; errors with an icon.
- Submit opens a dialog (no browser pop-up) listing each form's answered count, with Keep Editing and Submit; nothing is sent until Submit.
- Answers are also saved when the customer switches tab or app, and the browser warns before closing with unsaved answers.
- Submitted: a success panel (animated check right after submitting), answers read only. Unavailable link: a card with an icon, the server's message and a note that saved answers stay with Testron.
- Same API calls, payloads (changed questions only, SPEC-0004-ADD-004), credentials omitted and token handling. No API, schema or dependency change.

### SPEC-0004-ADD-015 - Lead stages: Won only through the quotation outcome; freeze of closed leads (APPROVED by owner 2026-12-23; stage rules IMPLEMENTED CHG-000060; freeze, deal value and reopen IMPLEMENTED CHG-000067, committed as e1db8d9)

- Owner's pipeline: New → Contacted → Follow-up Scheduled → Quotation (a quotation is created) → Quotation Released → outcome Re-Quote, Approved or Declined (SPEC-0005-ADD-001). Approved wins the lead and Declined loses it; either way the lead is then closed.
- Built now (stage rules, packages/shared LEAD_TRANSITIONS):
  - Quotation → Follow-up Scheduled or Lost. Quotation Released is no longer offered in Update Status; it is reached only by releasing a quotation (the server always refused it here).
  - Quotation Released → Quotation (with a reason) or Lost. Won is no longer offered in Update Status. PATCH /api/leads/{id}/status refuses won with "A lead is won by marking its released quotation Approved." (400, field status).
  - Every other open stage is unchanged and keeps Lost. Won and Lost have no further moves.
  - The quotation outcome code (lib/quotationOutcome.ts) and a quotation revision still move the lead directly, so the future quotation screens keep working.
  - Update Status: the Won deal-value branch is removed; Lost keeps its reason and optional estimated value.
- Effect accepted by the owner: until the quotation module is built, no lead can become Won in the app. Existing won test lead TE-20261206 is kept as is.
- Built in CHG-000067 (SPEC-0005-ADD-002 Phase 6), as agreed with the owner:
  - Freeze of Won and Lost leads. Still allowed: adding a note and uploading a file. Frozen: contact details, source and owner, requirement types and answers, customer form link (an open link is revoked when the lead closes, and the public form refuses saves), follow-ups, company move, delete, editing old notes, renaming or deleting files. Enforced in the server inside each route's transaction, with the screens hiding the controls.
  - Deal value of a closed lead: corrected by Admin and Super Admin only.
  - Reopen: Super Admin only, with a reason, back to the stage the lead had before it closed; a reopened Won lead's accepted quotation goes back to released.
  - New work for the same customer starts from the company page or from an enquiry (no "new lead from this lead" button).
  - How it is built: one check (lib/leadClosed.ts, assertLeadOpen, 409) inside each write route's transaction: lead edit, delete, company move, follow-up, editing a note, renaming or deleting a file, requirement types, customer link and answers, requirement PDF apply; the public form refuses saves on a closed lead. Closing a lead revokes its open customer link. POST /api/leads/{id}/reopen (SPEC-0004-API-032, Super Admin only, reason required): back to Quotation Released when the lead closed through the quotation's answer (the quote goes back to open with its outcome cleared, event outcome_cleared), otherwise to the stage named in the lead's last status change; the deal value is cleared and the activity keeps it. The deal-value route now allows Admin and Super Admin only (Sales were allowed before).
  - Screens: a closed-lead notice; contact, source and owner Edit, follow-up scheduling, Change Company and file rename/delete are hidden; Requirements card and answers page read only (also at the Quotation stages, which the server already refused); More → Reopen Lead… for Super Admin.
- No schema or dependency change. Permission change: the deal value of a closed lead is no longer correctable by Sales (as the addendum says).

### SPEC-0004-ADD-016 - Lead side of the quotation module (APPROVED by owner 2026-12-24 with SPEC-0005-ADD-002; not built)

- Moving a lead to Quotation freezes its requirement (insert-only RequirementVersion, may be empty; open customer link revoked) and makes it ready to quote; no quotation is created by the move. Every requirement write path is refused while frozen; cancelling a never-issued quotation unfreezes it.
- The lead page gains a Quotation section (number, status, revisions, PDFs, next action) and a Create Quotation button that opens the wizard with the lead chosen. The wizard takes the requirement from the lead; there is no file upload in the wizard.
- Approval moves the lead to Quotation Released; the outcome Approved wins it (deal value before tax), Declined loses it (Lost Reason list), Re-Quote returns it to Quotation. This builds SPEC-0004-ADD-015's pending outcome screen; its closed-lead freeze follows in the module's last phase.
- Design: [QUOTATION_MODULE_PLAN.md](../SPEC-0005-quotations/QUOTATION_MODULE_PLAN.md).

## Change history

|Change ID|Date / author|Targets and layer|Before → after and reason|Files / evidence|Addendum / approval|Versions / commit|
|---|---|---|---|---|---|---|
|CHG-000001|2026-12-19 / Codex|SPEC-0004 documentation|Initial source inventory for traceability|Four files in this folder|Owner requested setup|Unreleased|
|CHG-000003|2026-12-19 / Codex|SPEC-0004 quality|CSV gate cleanup and regression coverage in apps/api/src/lib/leadImport.ts and apps/api/tests/leadImport.test.ts|[Checks](../SESSION_HANDOVER.md)|Owner requested quality maintenance|No functional version change|
|CHG-000005|2026-12-19 / Claude|SPEC-0004 documentation (no application code)|Inventory only → current-state facts, 10 rules, 8 open questions, proposed addendum ADD-001 (leads with companies, slice 1)|This file. Sources listed in Scope|Proposed, owner approval pending|Unreleased, not committed|
|CHG-000007|2026-12-22 / Claude|SPEC-0004 documentation (no application code)|Duplicate warning (A16) and company picker now follow SPEC-0017 Rule 012 tiers; company create from the lead form needs the Leads create permission (Rule 015); archived companies refused; ADD-001 still not approved|This file, SPEC-0017|Owner answers in session|Unreleased, not committed|
|CHG-000015|2026-12-22 / Claude|SPEC-0004 backend (POST /api/leads, GET /api/leads/duplicates), frontend, tests|503 gate and free-text company identity → company required, identity copied from it, open-leads warning, /leads/new screen with company picker|apps/api/src/routes/leads.ts, security-tests/entityIsolation.test.ts, apps/web/src/{api/leads.ts,pages/new-lead-page.tsx,pages/companies-page.tsx,pages/company-detail-page.tsx,app/router.tsx,app/nav-config.ts}; security 202/202, web 106/106|Owner instruction 2026-12-22 (picker and create path only)|Unreleased, not committed|
|CHG-000016|2026-12-22 / Claude|SPEC-0004 backend (leads list/detail/PATCH, POST /api/leads/{id}/company), frontend /leads and /leads/:id, tests|Leads list and detail screens; company on list/detail; identity read-only on edit; admin-tier company move with audit|Contract: PATCH refuses changed identity fields; one new endpoint. Rollback: revert the change set; no schema change|Security 207/207, web 109/109, spec tool passes|
|CHG-000021|2026-12-22 / Claude|SPEC-0004 ADD-002 (schema, API, web, tests)|Lead requirement types and customer requirements form link from the four TE-QF forms; implemented after owner approval|This file; see Implementation record|Owner approved with recommendations; browser acceptance pending|Unreleased, committed 41f02f9|
|CHG-000024|2026-12-23 / Claude|SPEC-0004 frontend (lead requirements card, company leads table, dashboard open leads, shell breadcrumb)|Quick wins after the browser test: link expiry shown as a countdown ("Link expires in 28 days", highlighted in the last 3 days); "Opened by customer <date>" or "Not opened by the customer yet" (first open is the only open recorded); copy-ready email with the link, ticked forms and validity date beside Copy link; company page lead number links to the lead and requirement types show as badges ("Not set" when none ticked); dashboard open-lead rows link to the lead and a "View all" link goes to the Leads list; breadcrumb shows the lead number, company name or enquirer name. No API or schema change|lead-requirements-card.tsx, company-detail-page.tsx, dashboard-page.tsx, shell.tsx, requirement-forms.test.tsx, dashboard-page.test.tsx; web 124/124, typecheck and build clean, checked in Chrome|Owner: "yes go ahead with the quick wins" and company-page requests (2026-12-23)|Committed 41f02f9|
|CHG-000025|2026-12-23 / Claude|SPEC-0004-SCR-005 public form, lead requirements card (frontend only)|Customer form navigation: overall progress bar ("N of M questions answered", optional technical schedules not counted); percentage on each form tab; section list beside the form on wide screens (tick when complete, dashed circle when started, answered/total, click opens and scrolls to the section) and a "Go to section" select on phones; each section header shows "N of M answered" with a tick when complete; sections already fully answered start collapsed when the form opens (never collapsed while typing). Staff answers view shows the same section counts and a percentage per tab. No API or schema change|components/requirement-form/progress.ts (new) and progress.test.ts (new), form-renderer.tsx, pages/public-form-page.tsx, lead-requirements-card.tsx, requirement-forms.test.tsx; web 127/127, typecheck clean, checked in Chrome at 1440 and 390 px wide (test link re-created on lead TE-20261251)|Owner: "yes go ahead with the customer form navigation, also put a progress bar" (2026-12-23)|Committed 41f02f9|
|CHG-000026|2026-12-23 / Claude|SPEC-0004 lead detail (SCR-003/004), SPEC-0011 dashboard (API response addition), SCR-005 public form|Lead detail in two columns on wide screens: main column Status (now a coloured badge), Requirements, Documents (kept here because its table needs the width), Activity; side column Company, Contact, Owner (own card), Follow-up; one column below 1024 px. Dashboard: new "Customer requirement forms" card with Awaiting link (open leads with types ticked and no live link), Sent, In progress, Submitted and Expired counts, from a new requirementForms object in GET /api/dashboard computed over the same visible-lead filter as every other dashboard figure (entity isolation and Sales-own-leads unchanged; compatible addition). Customer form: overall progress shown as the bar only, without the question count text (owner request)|lead-detail-page.tsx, dashboard-page.tsx, public-form-page.tsx, packages/shared index.ts (DashboardRequirementForms), apps/api lib/dashboardStats.ts, test fixtures, dashboard-page.test.tsx, entityIsolation.test.ts (new entity-scoping test); security 232/232, web 127/127, typechecks and spec tool clean, checked in Chrome|Owner: "yes go ahead with the lead detail layout and dashboard tile", "just put the progress bar" (2026-12-23)|Committed 41f02f9|
|CHG-000027|2026-12-23 / Claude|SPEC-0004 documentation (no application code)|Added ADD-003 proposal: requirements by emailed fillable PDF as well as by link (generate, upload, preview, apply), new dependency pdf-lib, OQ-015..018|This file|Approved by owner 2026-12-23 (all four recommendations)|Committed b5c0c32|
|CHG-000028|2026-12-23 / Claude|SPEC-0004-ADD-003 implementation|Fillable PDF download, upload preview and apply on the Requirements card. New: apps/api/src/lib/requirementPdf.ts, routes/requirementPdf.ts, middleware/requirementPdfUpload.ts, web requirement-pdf.tsx; dependency pdf-lib ^1.17.1 (apps/api). No schema change. Field names are hierarchical (type.section.field) and pdf-lib saves in batches of 1000 objects: spares PDF 1.3 s, 1,373 fields, about 1.5 MB (was 6.5 s). Spec tool now maps requirementPdf.ts to the leads module.|apps/api, apps/web, packages/shared, scripts/module-specs.cjs, API_CONTRACT, MASTER_SPEC_REGISTER|Security 237/237, API PDF tests 17/17, web 128/128, shared 5/5, typechecks and build clean, spec tool 102 operations; browser-checked on test lead TE-20261251|Committed b5c0c32|
|CHG-000030|2026-12-23 / Claude|Leads (consumer of SPEC-0019-ADD-001)|New Lead.source from the leadSource list (new-lead form, lead detail card, Leads list filter; leads qualified from an enquiry get "website"). Mark-as-lost reasons come from the lostReason list (fixed five kept as fallback and as codes). Lead detail owner and source changes now resend the unchanged contact block, which the update route requires|See SPEC-0019 CHG-000030|SPEC-0019-ADD-001 approved 2026-12-23|Committed a7285fc|
|CHG-000031|2026-12-23 / Claude|SPEC-0004-ADD-003 PDF upload (API-029/030)|Owner's filled PDF was refused with one generic 400 message. The route no longer trusts the browser's file-type label (Windows takes it from the registry; some PDF apps set odd values); the file must end in .pdf and contain the PDF header within its first 1024 bytes (ISO 32000-1). Each refusal now has its own message (not .pdf, not a readable PDF, over 10 MB)|apps/api/src/routes/requirementPdf.ts, src/middleware/requirementPdfUpload.ts, security-tests/entityIsolation.test.ts (2 new assertions). Security 244/244|Bug fix within approved ADD-003|Committed a7285fc|
|CHG-000034|2026-12-23 / Claude|Leads (DELETE /api/leads/{id}, requirement PDF API-029/030, lead activity wording)|Review fixes. (1) Lead delete is Admin and Super Admin only (Sales could delete their own leads through the API; the app has no delete button), checked before and inside the transaction. (2) A lead from a website enquiry or with a requirements form link is refused with 409 and a reason (it used to fail at the database and stop the server). (3) A filled PDF identical to one already in Documents is flagged in the preview (alreadyUploaded); applying it again updates the answers but stores no second copy (fileStored false, activity says so). (4) Lead document and requirement PDF uploads and deletes are logged as "Document uploaded/deleted:" instead of "Quote document ...:"; quotation files keep their wording.|Security 247/247, web 139/139, API unit 53/53, typechecks, web build and spec check pass; checked in Chrome at 390 px as test Sales and Admin users|Owner review 2026-12-23: "yes fix all with your recommendations"|Committed dc5fa23|
|CHG-000035|2026-12-23 / Claude|Leads requirements (public form PUT and submit, staff answers PUT, lead activity, dashboard activity)|Whole-form replace → question-by-question merge from both screens; customer submission shown as "Customer (form link)" and not editable|publicForms.ts, leadWorkspaceRequirements.ts, toLead.ts, dashboardStats.ts, shared requirementForms.ts and index.ts, web public-form-page.tsx, lead-requirements-card.tsx, api/requirementForms.ts, requirement-forms.test.tsx, entityIsolation.test.ts; Security 251/251 (4 new), web 141/141 (2 new), API unit 53/53, typechecks, web build and spec check pass; browser-checked|ADD-004 approved by owner 2026-12-23 ("Approved"; "make it right based on your suggestion"; "yes go ahead with the three changes")|Unreleased|
|CHG-000039|2026-12-23 / Claude|Leads list (GET /api/leads new `form` param; /leads screen)|Filters lived in page state → all filters in the address (status, owner, requirement, source, follow-up, form, company, search, page) and Clear Filters; new Follow-Up filter (existing API param) and Requirement Form filter (new `form` param, same rule as the dashboard counts via one where-builder; invalid value → 400)|leads.ts, requirementFormFilter.ts, web api/leads.ts, leads-page.tsx, leads-pages.test.tsx, entityIsolation.test.ts; Security 263/263 (4 new), web 156/156, API unit 57/57, typechecks, web build and spec check pass; browser-checked at 1440, 1024 and 390 px as Super Admin and test Sales|ADD-005 approved by owner 2026-12-23 with SPEC-0011-ADD-001|Unreleased|
|CHG-000040|2026-12-23 / Claude|Lead status API-008, new API-031, lead detail screen, Lead schema|ADD-006 deal value asked at Won (required) and Lost (optional), corrected with Edit; RULE-009 amended (per-currency totals, never converted)|schema.prisma, initial_create.sql, leadStatus.ts, leadWorkspace.ts, lib/dealValue.ts, routes/leadDealValue.ts (new), toLead.ts, shared deals.ts (new), lead-detail-page.tsx, components/deal-value.tsx (new), leads-pages.test.tsx, shared deals.test.ts, entityIsolation.test.ts, module-specs.cjs (file order); Security 267/267 (4 new), web 162/162 (6 new or rewritten), API unit and shared 61/61 (4 new), typechecks, verify_initial_create_sql AGREE, web build and spec check (112 operations, no existing id shifted) pass; browser-checked at 1440, 1024 and 390 px as Super Admin and test Sales|ADD-006 approved by owner 2026-12-23 with SPEC-0017-ADD-005|Unreleased|
|CHG-000041|2026-12-23 / Claude|Lead create (POST /api/leads) and New Lead screen|Leads were always created with no requirement types → chosen on New Lead (required for manual leads, optional for enquiry qualification)|leads.ts, new-lead-page.tsx, new-lead-page.test.tsx, entityIsolation.test.ts; Security 270/270 (3 new; manual-create payloads in older tests now send a requirement), web 163/163 (1 new, 1 updated), API unit and shared 61/61, typechecks, web build, spec check and regeneration (no id change) pass; browser-checked at 1440 and 390 px. Dev DB: backup pre-leadreq-20261223, then test lead TE-20261208 (Machinery) created on test company 26|ADD-007 approved by owner 2026-12-23 (plan approved: required for manual, optional for enquiries)|Unreleased|
|CHG-000042|2026-12-23 / Claude|Lead create and lead company move (API), New Lead screen|Address, city and state required at lead create and move → only the country required; address and tax check moved to quotation time (pending with Quotations)|leads.ts, new-lead-page.tsx, new-lead-page.test.tsx, entityIsolation.test.ts; Security 270/270 (2 rewritten), web 163/163 (1 rewritten), typechecks, web build and spec check pass; browser-checked New Lead for test company 27 (no address) at 1440 px, no lead created|ADD-008 owner decision 2026-12-23|Unreleased|
|CHG-000043|2026-12-23 / Claude|Lead page (SCR-003), new answers page (SCR-006), customer form (SCR-005), requirement names, buttons app-wide|Redesigned lead page with header, status dialog and three-step Requirements card; answers on their own page (summary first, edit second); TE-QF codes hidden and names Process Development and Service / Maintenance; button text size fixed app-wide|lead-detail-page.tsx, lead-requirements-page.tsx (new), components/lead/*, requirement-form/* (form-layout, answer-summary, type-icons new), page-chips.tsx, public-form-page.tsx, new-lead-page.tsx, company-detail-page.tsx, card-title.tsx, lib/cn.ts, router.tsx, shared requirementForms.ts; tests updated and added; Security 270/270, web 169/169, API 61/61, typechecks, web build, spec check pass; lint 13 (all at HEAD); browser-checked leads 59, 60, 53, 57 at 1440/1024/390 px as Super Admin and Review Sales, no data changed|ADD-009 owner-approved plan 2026-12-23|Unreleased|
|CHG-000044|2026-12-23 / Claude|Company detail response (SPEC-0017 GET /api/companies/{id}), New Lead screen (SCR-002)|Lead refused for another office's country only after submit → warned as soon as the company is picked; Create Lead stays off|companies.ts, api/companies.ts (web), new-lead-page.tsx, new-lead-page.test.tsx, entityIsolation.test.ts; Security 271/271 (1 new), web 170/170 (1 new), typechecks, web build, spec check pass; lint 13 (at HEAD); browser-checked New Lead for test company 27 (India, UAE office), no lead created|ADD-010 owner approval 2026-12-23|Unreleased|
|CHG-000045|2026-12-23 / Claude|New Lead screen (SCR-002)|Plain cards and underlined links → header, step cards, company tile with icon notices, sectioned form and a reason when Create Lead is off|new-lead-page.tsx, card-title.tsx; web 170/170, typechecks, web build, spec check pass; lint 13 (at HEAD); browser-checked search, companies 26 and 27 and enquiry 15 at 1440 and 390 px, no lead created|ADD-011 owner request 2026-12-23|Unreleased|
|CHG-000046|2026-12-23 / Claude|Leads list (SCR-001)|Plain table and loose filters → shared list table in a card with toolbar filters, company chip, icon columns (requirements, overdue follow-up), deal value, updated time and new-activity dot; phone cards with a Filters dialog|leads-page.tsx, companies-page.tsx (CompanyMark exported), leads-pages.test.tsx (1 new); web 171/171, typechecks, web build, spec check pass; lint 13 (at HEAD); browser-checked at 1440, 1024 and 390 px as Super Admin and Review Sales, no data changed|ADD-012 owner request 2026-12-23|Unreleased|
|CHG-000047|2026-12-23 / Claude|Leads list (GET /api/leads new `sort` param; /leads screen)|Fixed order (latest updated) → server sort by lead, company, status (pipeline order), follow-up, owner and updated, ascending or descending; unknown sort 400; no sort unchanged|routes/leads.ts, web api/leads.ts, leads-page.tsx, leads-pages.test.tsx (1 new), entityIsolation.test.ts (3 new: every key within the entity, Sales own leads with sort and the follow-up filter, unknown sort refused); Security 274/274, web 172/172, API unit 61/61, typechecks, web build and spec check pass; lint 13 (at HEAD); browser-checked as Super Admin and Review Sales, no data changed|ADD-013 owner request 2026-12-23|Unreleased|
|CHG-000048|2026-12-23 / Claude|Leads list sort (GET /api/leads)|Company and owner sorted by byte value (capitals first) → sorted ignoring case, in memory like status; ties latest updated first|routes/leads.ts, entityIsolation.test.ts (1 new, a lowercase company name); Security 275/275, API typecheck pass; browser-checked as Super Admin and Review Sales, no data changed|ADD-013 owner request 2026-12-23|Unreleased|
|CHG-000055|2026-12-23 / Claude|Public customer form (/form/{token}, web)|Plain text header and status, browser confirm, bare error line → branded header, welcome card with expiry, progress numbers, save status with time, submit dialog, save on tab hide and leave warning, success and unavailable screens|public-form-page.tsx; requirement-forms.test.tsx (expiry, progress, save time, dialog Keep Editing sends nothing, unavailable heading); web 181/181, typecheck, web build and spec check pass; lint 13 (at HEAD); browser-checked at 1440 and 390 px with faked API responses (open, dialog, submitted, expired), no real link used and no data changed|ADD-014 owner request 2026-12-23 ("yes go ahead with the requirements pages")|Unreleased|
|CHG-000057|2026-12-23 / Claude|Lead page (SCR-003) Contact card: lead source and owner|Dropdowns that saved on change → "Source and Owner" shown as text with Edit; the form has Lead Source (and Owner for an Admin), a note when the owner changes, Save (only after a change, sending only the changed fields) and Cancel. Same PATCH /api/leads/{id} and permissions. Found in the role walk-through|components/lead/lead-cards.tsx; leads-pages.test.tsx (2 new: Admin edit/cancel/save with only changed fields, Sales has no owner choice); web 185/185; browser-checked as Review Admin (Edit, owner note, Cancel, no request sent)|Owner request 2026-12-23 ("yes fix all three")|Unreleased|
|CHG-000058|2026-12-23 / Claude|Leads list (SCR-001) at tablet widths|Owner column was half hidden at 1024 px → below 1280 px Requirements and Updated are hidden and the Company column is narrower, so Lead, Company, Status, Follow-up and Owner fit at 1024 and 768 px; desktop and phone unchanged|pages/leads-page.tsx; browser-checked at 1024 and 768 px (and 1440 / 390 px regression, 3 roles × 16 pages × 4 widths: no overflow, errors or failed calls), no data changed|Owner request 2026-12-23 ("yes go ahead with all four tablet fixes")|Unreleased|
|CHG-000060|2026-12-23 / Claude|Lead stage rules (packages/shared LEAD_TRANSITIONS), PATCH /api/leads/{id}/status (API-008), Update Status dialog|Update Status offered Won at Quotation Released (TE-20261206 was won with no quotation) and a Quotation Released option the server always refused → Won only through the Approved quotation outcome; Quotation Released only by releasing a quotation; Lost unchanged. Freeze of closed leads and reopen recorded as PENDING|packages/shared/src/index.ts, apps/api/src/routes/leadWorkspace.ts, apps/api/src/lib/submitQuotation.ts (its release check read the Update Status list; the existing "lead is in Quotation" check is now the whole rule), apps/web/src/components/lead/status-dialog.tsx, leads-pages.test.tsx (1 rewritten, 1 new), entityIsolation.test.ts (1 rewritten, 1 new, business-summary totals updated for the new fixtures)|ADD-015, owner decisions 2026-12-23|Unreleased|
|CHG-000061|2026-12-24 / Claude|SPEC-0004 documentation|Registered SPEC-0004-ADD-016 (freeze at the Quotation stage, lead Quotation section, Create Quotation). No code yet|[SPEC-0005 plan](../SPEC-0005-quotations/QUOTATION_MODULE_PLAN.md); [handover spec](../SPEC-0005-quotations/HANDOVER_SPEC.md)|SPEC-0005-ADD-002 approved by owner 2026-12-24|Branch quotation-module, unreleased|
|CHG-000071|2026-12-25 / Claude|Deal value in the base currency (SPEC-0005-ADD-004)|Deal currencies limited to 8 codes → any ISO 4217 code (CAD added to the short list); a deal Won through a foreign-currency quotation also stores Lead.dealValueBaseMinor at the quotation's frozen rate; pipeline value reads each revision's base-currency amount|packages/shared/src/deals.ts; apps/api/prisma/schema.prisma (Lead.dealValueBaseMinor); apps/api/src/lib/pipelineValue.ts, src/routes/quotes.ts; apps/web/src/components/deal-value.tsx|SPEC-0005-ADD-004, owner plan approved 2026-12-25|Uncommitted, awaiting owner approval|

|CHG-000063|2026-12-24 / Claude|Requirement freeze (SPEC-0004-ADD-016, backend)|Requirement editable at every stage → moving a lead to Quotation saves RequirementVersion n and closes an open customer form link in the same transaction; requirement types, form link create/reopen/revoke, staff answers, PDF preview/apply and the public form are refused (409) at Quotation and Quotation Released. Leaving Quotation is refused while a quotation draft exists; a released quotation's lead moves on only through the quotation outcome; lead delete refused once a lead has been to Quotation; Change Company refused while a quotation exists; an issued quotation file cannot be deleted or renamed. No screen change yet (Phase 4)|packages/shared/src/index.ts (REQUIREMENT_FROZEN_STATUSES), apps/api/src/lib/requirementFreeze.ts, routes/leadWorkspace.ts, leadWorkspaceRequirements.ts, requirementPdf.ts, publicForms.ts, leads.ts, lib/documents.ts; older requirement tests now run the fixture lead at Follow-up Scheduled. Security 291/291 (11 new), API unit 101/101, web 192/192 (2 new), typecheck, lint 0, web build, spec check (123 operations, 45 models)|SPEC-0005-ADD-002 Phase 2, owner approval 2026-12-24|Branch quotation-module, unreleased|
|CHG-000065|2026-12-24 / Claude|Lead page Quotation section (SPEC-0005-ADD-002 Phase 4)|No quotation on the lead page → a Quotation section after Requirements for users with the quotations module: Create Quotation when the lead is ready to quote, Continue Draft or Open when a quote exists, Preview PDF, count of discarded drafts|apps/web/src/components/quote/lead-quotation-card.tsx, apps/web/src/pages/lead-detail-page.tsx. Security 294/294 (2 new), API unit 124/124, shared 65/65 (12 new), web 192/192, typecheck, lint 0, web build, spec check (31 modules, 126 operations, 45 models)|SPEC-0005-ADD-002 Phase 4, owner approval 2026-12-24|Committed as 36652f4 on branch quotation-module, unreleased|
|CHG-000066|2026-12-24 / Claude|Lead page Quotation section after issue (SPEC-0005-ADD-002 Phase 5)|Draft only → also every issued revision's PDF, valid until and sent date, Customer approved / declined, Expired, and the next action (Open for Approval, Customer's Answer). Approving the quotation moves the lead to Quotation Released; the customer's answer moves it to Won, Lost or back to Quotation|apps/web/src/components/quote/lead-quotation-card.tsx; apps/api/src/routes/quotes.ts. Security 300/300 (6 new), API unit 124/124, shared 67/67 (2 new), web 192/192, typecheck, lint 0, web build, spec check (31 modules, 133 operations, 45 models)|SPEC-0005-ADD-002 Phase 5, owner approval 2026-12-24|Committed as bc70748 on branch quotation-module, unreleased|
|CHG-000067|2026-12-24 / Claude|Closed-lead freeze and Super Admin reopen (SPEC-0004-ADD-015)|Won and Lost leads fully editable → only a note and a file upload; deal value Admin and Super Admin only; POST /api/leads/{id}/reopen (SPEC-0004-API-032); Requirements read only at the Quotation stages and on closed leads; issued quotation files labelled and not deletable on the lead page|apps/api/src/lib/leadClosed.ts (new), src/lib/leadStatus.ts, src/routes/{leads,leadWorkspace,leadWorkspaceRequirements,requirementPdf,publicForms,leadDealValue}.ts, src/lib/toLead.ts; packages/shared/src/index.ts; apps/web/src/pages/{lead-detail,lead-requirements}-page.tsx, components/lead/lead-cards.tsx, components/deal-value.tsx, components/requirement-form/lead-requirements-card.tsx, api/leads.ts, pages/leads-pages.test.tsx (1 new). Checks: security 282/282, API unit 128/128, shared 69/69, web 193/193, typecheck clean, lint 0 warnings, web build OK, spec check PASS (31 modules, 134 operations)|SPEC-0004-ADD-015, owner approval 2026-12-23; built with SPEC-0005-ADD-002 Phase 6 (2026-12-24)|Committed as e1db8d9 on branch quotation-module; fast-forwarded into master 2026-12-24, unreleased|
## Versions and acceptance

|Date|Module|API|Schema|Revision|Changes|Decision / evidence|
|---|---|---|---|---|---|---|

## Decisions carried over from SPEC-0017 (2026-12-22)

- Company duplicate matching in the lead form and in API-002 uses the tiered rule SPEC-0017-RULE-012 (STRONG and POSSIBLE, warning only).
- Creating a company inline needs the Leads create permission (RULE-015). Moving a lead to another company stays an open question (SPEC-0004-OQ-002); admin-tier-only is the safe default until you answer.
- Archived companies cannot be chosen for new leads. Merging companies moves their leads (admin tier, SPEC-0017-RULE-014).

## Pending work

All items below are open. Nothing is approved. No code is written until you approve an addendum.

1. Answer SPEC-0004-OQ-001 to OQ-008, especially OQ-001 (the contract change to lead edit).
2. Approve SPEC-0004-ADD-001 together with SPEC-0017-ADD-001, or change their scope.
3. After approval: define the tests, build backend and frontend against the approved revision, run affected tests and your manual acceptance.
4. Review the 16 placeholder companies and the CSV import policy before any real data is loaded.
5. Later: Enquiry Inbox, multiple quotations per lead, released-PDF protection, Kanban and company-aware reports.

# SPEC-0014 · public-enquiries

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
|SPEC-0014-API-001|POST|/api/public/enquiries|apps/api/src/routes/publicEnquiries.ts|
|SPEC-0014-API-002|GET|/api/enquiries|apps/api/src/routes/publicEnquiriesInbox.ts|
|SPEC-0014-API-003|GET|/api/enquiries/count|apps/api/src/routes/publicEnquiriesInbox.ts|
|SPEC-0014-API-004|GET|/api/enquiries/{id}|apps/api/src/routes/publicEnquiriesInbox.ts|
|SPEC-0014-API-005|POST|/api/enquiries/{id}/reject|apps/api/src/routes/publicEnquiriesInbox.ts|
|SPEC-0014-API-006|POST|/api/enquiries/{id}/contacted|apps/api/src/routes/publicEnquiriesInbox.ts|
|SPEC-0014-API-007|POST|/api/enquiries/{id}/assign|apps/api/src/routes/publicEnquiriesInbox.ts|

## Field mappings and business rules

|Requirement ID|Screen / control|API property|Backend ID / rule|Table / column ID|Validation / audit|Test reference|
|---|---|---|---|---|---|---|

## Addenda

|Addendum ID|Targets|Before and proposed behaviour|Impact and rollback|Acceptance criteria|Decision and date|
|---|---|---|---|---|---|
|SPEC-0014-ADD-002|SPEC-0014-API-006 and API-007; Enquiry columns; /enquiries screens|Before: enquiries could only be new, qualified or rejected, with no contact step or owner. After: contacted status, assignee, overdue flag|Additive; rollback by hiding the new buttons|See implementation note|APPROVED and IMPLEMENTED 2026-12-22|
|SPEC-0014-ADD-001|NEW screens SPEC-0014-SCR-001 (/enquiries, inbox) and SPEC-0014-SCR-002 (/enquiries/:id, review and qualify); NEW API rows proposed below; reuses SPEC-0017 company search and SPEC-0004 lead creation|Before: a website submission is saved as an Enquiry (status new) and nobody can see it; nothing turns it into a lead. Proposed: an Enquiry Inbox where staff review each enquiry, pick or create its company, qualify it into a lead, or reject it with a reason|New screens and routes only; no change to the public intake endpoint or to the frozen rawPayload. Rollback: hide the screens; enquiries remain stored|See acceptance list below|APPROVED 2026-12-22 ("approve with your recommendations": OQ-001 Leads grant, OQ-002 spam/duplicate/not relevant/other, OQ-003 schema columns approved, OQ-004 badge, OQ-005 not in this slice, OQ-006 all stored enquiries show as New). IMPLEMENTED 2026-12-22.|

### SPEC-0014-ADD-001: Enquiry Inbox (APPROVED and IMPLEMENTED 2026-12-22)

**Why.** Every lead now needs a company, so website enquiries stop at the Enquiry table (see SPEC-0004 and the intake note in routes/publicEnquiries.ts). Without an inbox they are invisible.

**Flow.** Staff open /enquiries (default filter: New). Opening one shows the frozen as-submitted data (read-only) and company suggestions from the existing duplicate matcher (name + country, website domain, fuzzy). Staff then either:
1. **Qualify:** choose an existing company, or create one inline (same dialog as Companies), complete the lead form (contact prefilled from the enquiry, owner chosen by admin tier), and submit. One transaction creates the lead (reusing the SPEC-0004 create rules: company identity copied, address/country checks, numbering), sets the enquiry to qualified with qualifiedLeadId and companyId, and records audit.
2. **Reject:** close it with a reason (spam, duplicate, not relevant, other). It stays visible under a Closed filter and is never deleted.

**Proposed API (new router /api/enquiries, mapped to this module; appended so existing ids do not shift).**
- A01 GET /api/enquiries: list, filters status, text, paging; entity-scoped.
- A02 GET /api/enquiries/{id}: detail with raw payload and company suggestions.
- A03 POST /api/enquiries/{id}/qualify: body companyId (or the company is created first via SPEC-0017), lead fields, ownerId; atomic with authorizeMutation inside the transaction; refuses an enquiry already qualified or closed (409); the enquiry and company must be in the active entity.
- A04 POST /api/enquiries/{id}/reject: body reason code and optional note; atomic and audited.
- A05 GET /api/enquiries/count: number of New enquiries for a sidebar badge.

**Rules.** 001 rawPayload and the source fields are never edited. 002 An enquiry becomes at most one lead (existing unique qualifiedLeadId). 003 Entity isolation: an enquiry is visible and actionable only inside its own entity. 004 Qualify and reject are audited with actor and time. 005 No automatic company or lead creation: a person always decides. 006 Public intake endpoint and its owner notification email are unchanged.

**Open questions for the owner.**
- OQ-001 Who may see and handle the inbox: admin tier only, or any user with the Leads module grant (recommended: Leads grant, since qualifying creates a lead the user could create anyway; Sales qualifying makes them the lead owner)?
- OQ-002 Reject reasons: spam, duplicate, not relevant, other (with note). Confirm or change.
- OQ-003 Audit of who handled an enquiry and why it was closed: the Enquiry table has no columns for handler, handled time or close reason. Option A (recommended): add three additive columns (handledBy, handledAt, closeReason), which is a schema change needing your separate approval. Option B: no schema change, record only in the lead's history for qualified enquiries and keep no reason for rejected ones.
- OQ-004 Sidebar: show an "Enquiries" item with a New-count badge under Sales and CRM (recommended), or no badge.
- OQ-005 Should the inbox also let staff link an enquiry to an existing lead (a repeat enquiry about the same job) instead of creating a new lead? Default: not in this slice.
- OQ-006 Existing stored enquiries from before the inbox: show them all as New (default).

**Acceptance criteria.** (a) A New enquiry appears in the list for its entity only. (b) Qualify with an existing company creates one lead with that company's identity and marks the enquiry qualified with the lead linked. (c) Qualify with an inline-created company works and shows the duplicate warning. (d) Two simultaneous qualifies of the same enquiry create one lead. (e) Reject needs a reason, closes the enquiry, and it cannot then be qualified. (f) A user from another entity gets 404 on every endpoint. (g) Raw payload is unchanged afterwards. (h) Tests, spec tool and typecheck pass.

**IMPLEMENTATION NOTE (2026-12-22).**
- Deviation from the proposal, same intent: qualifying is not a separate route. POST /api/leads (existing lead create) now accepts an optional `enquiryId`; inside the same transaction as the lead insert it conditionally updates the enquiry (status still new, same entity) to qualified with qualifiedLeadId, companyId, handledBy, handledAt. Two simultaneous qualifies therefore create one lead (the loser gets 409 and rolls back, lead included); another entity's enquiry is 404. Reason: one atomic path, no duplicated lead-creation rules.
- New router /api/enquiries (apps/api/src/routes/publicEnquiriesInbox.ts, Leads module grant, explicit entityId): GET / (SPEC-0014-API-002), GET /count (-003), GET /{id} with company suggestions (-004), POST /{id}/reject (-005). Reject reasons spam, duplicate, not_relevant, other (note required for other), stored in closeReason as `code` or `code: note`.
- Schema (additive, approved): Enquiry.handledBy (FK User, restrict), handledAt, closeReason. Dev database table rebuilt to match initial_create.sql exactly after backup backups/local-dev/dev.local.sqlite.pre-enqhandled-20261222; initial_create.sql regenerated and verified.
- Screens: /enquiries (tabs New, Closed, All; search; paging) and /enquiries/:id (as-submitted data read-only, suggestions with Use this company, Qualify into a lead, Reject dialog). Qualify goes to /leads/new?enquiryId=N[&companyId=M], which prefills the contact from the enquiry, shows a banner, sends enquiryId and on success opens the new lead. Sidebar "Enquiries" item shows a "N new" badge (refreshes every 60 seconds).
- Not built: linking an enquiry to an existing lead (OQ-005), company-name prefill in the inline create-company dialog, email to staff on qualification.
- Evidence: security 212/212 (3 new: entity isolation and suggestions; qualify once, parallel qualify, closed cannot qualify; cross-entity and reject rules), web 114/114 (3 new), typecheck and build clean, spec tool passes (88 operations).

### SPEC-0014-ADD-002: Contact step, assignee and overdue (APPROVED and IMPLEMENTED 2026-12-22)
Owner decisions: single "Mark contacted" action (details go to the lead Activity, not a separate log), assignee yes, overdue after 2 days. Owner rule: an enquiry is not a lead and never appears in the Leads list until a company is assigned and it is qualified.
- Status now new, contacted, qualified, rejected. POST /api/enquiries/{id}/contacted (SPEC-0014-API-006, only from new, optional note up to 1000 characters, records contactedAt/contactedBy/contactNote); POST /api/enquiries/{id}/assign (-007, userId or null, assignee must be an eligible user of the entity, open enquiries only, 409 once handled). List filters: status open (new + contacted), new, contacted, closed, all; mine=1 (assigned to me). Reject and qualify (POST /api/leads with enquiryId) accept new or contacted.
- Qualifying writes lead Activity: "Created from website enquiry #N" and, if contacted, "Client contacted by <name> on <date>: <note>".
- Schema (additive, approved): Enquiry.assignedTo, contactedAt, contactedBy, contactNote. Dev DB table rebuilt after backup backups/local-dev/dev.local.sqlite.pre-enqcontact-20261222; initial_create.sql regenerated and verified.
- Screens: list tabs Open, New, Contacted, Closed, All, Assigned-to-me filter, age under the received time, Overdue badge (New older than 2 days), Assigned-to column; detail has Mark contacted dialog, Assigned-to (admin tier picks anyone eligible, others use Assign to me), contacted summary. Create-company dialog is prefilled from the enquiry (name, country, website, phone, email); duplicate warning unchanged.
- Evidence: security 213/213 (1 new covering scope, assignee eligibility, one-way contacted, activity carry-over, enquiry never in the Leads list before qualifying), web 115/115, typecheck and build clean.
- Not built: dashboard count of New enquiries, repeat-enquiry link to an existing lead, CSV import with matching, notification email to the assignee.

### SPEC-0014-ADD-003: Enquiries tab kept in the address (APPROVED by owner 2026-12-23 with SPEC-0011-ADD-001; IMPLEMENTED CHG-000039, not committed)

The Enquiries page reads and keeps its status tab in the address (?status=new|open|contacted|closed|all), so the dashboard Enquiries card opens the matching tab. No API change.

### SPEC-0014-ADD-004: Enquiries list and enquiry page redesign (APPROVED by owner 2026-12-23; IMPLEMENTED CHG-000050, not committed)

- Owner: redesign the Enquiries list and the enquiry page to match the Companies and Leads screens.
- List (SCR-001): the shared table in a card; the status tabs (same names and `?status=`) as a segmented control, search with clear and an Assigned to Me toggle in its toolbar, with a match count and Clear Filters. Search (`?q=`), Assigned to Me (`?mine=1`) and page (`?page=`) are now kept in the address too. Columns: Enquiry (name link, email), Company (initials mark), Country, Assigned to, Status (with Overdue), Received (relative, full time in the tooltip). Whole rows open the enquiry; phone cards; a note on the overdue rule. No column sorting (the API has no sort).
- Enquiry page (SCR-002): a header like the lead page (icon, name, status and Overdue, received time; Mark Contacted, Reject and Qualify into a Lead with icons; chips for company, email, phone, country and assignee). Main column: closed outcome note (qualified with Open the Lead, or rejected with the reason as a label, e.g. "Other: note"), Message (subject and message), Possible Existing Companies as tiles (initials, name, match badge, reference, country, reasons, Use This Company), As Submitted with field labels (empty fields left out; the country warning kept). Side column: Assignment (Admin select, or Assign to Me) and a Progress timeline (received, contacted with note, qualified or rejected). The website is a link only for http(s) addresses.
- Same API calls, dialogs, permissions and rules. No API, schema or dependency change.

## Change history

|Change ID|Date / author|Targets and layer|Before → after and reason|Files / evidence|Addendum / approval|Versions / commit|
|---|---|---|---|---|---|---|
|CHG-000001|2026-12-19 / Codex|SPEC-0014 documentation|Initial source inventory for traceability|Four files in this folder|Owner requested setup|Unreleased|
|CHG-000002|2026-12-22 / Claude|SPEC-0014 documentation|Enquiry Inbox proposal ADD-001 drafted (not built)|This registry|Awaiting owner approval|Unreleased|
|CHG-000003|2026-12-22 / Claude|SPEC-0014 backend, frontend, schema, tests|Enquiry Inbox built: /api/enquiries, enquiryId on lead create, Enquiry handler columns, /enquiries screens and sidebar badge|See implementation note|ADD-001 approved|Unreleased|
|CHG-000004|2026-12-22 / Claude|SPEC-0014 backend, frontend, schema, tests|Contact step, assignee, overdue, prefilled create-company from enquiry|See ADD-002 note|ADD-002 approved via plan|Unreleased|
|CHG-000034|2026-12-23 / Claude|Enquiry detail actions|Review fix: the Mark contacted / Qualify / Reject buttons wrap on phones (Reject was cut off).|Security 247/247, web 139/139, API unit 53/53, typechecks, web build and spec check pass; checked in Chrome at 390 px as test Sales and Admin users|Owner review 2026-12-23: "yes fix all with your recommendations"|Committed dc5fa23|
|CHG-000039|2026-12-23 / Claude|Enquiries list screen; dashboard enquiry counts|Status tab read from and written to `?status=` (default open) so dashboard tiles open the right tab; the 2-day overdue rule moved to shared (ENQUIRY_OVERDUE_DAYS) so the dashboard and Inbox agree|enquiries-page.tsx, api/enquiries.ts, shared index.ts, enquiries-pages.test.tsx; Security 263/263 (4 new), web 156/156, API unit 57/57, typechecks, web build and spec check pass; browser-checked at 1440, 1024 and 390 px as Super Admin and test Sales|ADD-003 approved by owner 2026-12-23 with SPEC-0011-ADD-001|Unreleased|
|CHG-000050|2026-12-23 / Claude|Enquiries list and enquiry page (SCR-001, SCR-002)|Plain table and plain detail → shared table card with tabs, search and Assigned to Me in the toolbar (all kept in the address), icon columns, phone cards; enquiry page with header, chips, message, company tiles, labelled fields, assignment and progress timeline|enquiries-page.tsx, enquiry-detail-page.tsx, api/enquiries.ts (status labels and tones), enquiries-pages.test.tsx (3 new); web 175/175, typecheck, web build and spec check pass; lint 13 (at HEAD); browser-checked at 1440, 1024 and 390 px as Super Admin and Review Sales, no data changed|ADD-004 owner request 2026-12-23|Unreleased|
|CHG-000058|2026-12-23 / Claude|Enquiries list (SCR-001) at tablet widths|Received column cut at 1024 px → below 1280 px Country is hidden and the name columns are narrower, so the rest fits at 1024 and 768 px; desktop and phone unchanged|pages/enquiries-page.tsx; browser-checked at 1024 and 768 px (and 1440 / 390 px regression, 3 roles × 16 pages × 4 widths: no overflow, errors or failed calls), no data changed|Owner request 2026-12-23 ("yes go ahead with all four tablet fixes")|Unreleased|

## Versions and acceptance

|Date|Module|API|Schema|Revision|Changes|Decision / evidence|
|---|---|---|---|---|---|---|

## Pending work

Confirm ownership, history and versions. Review fields, permissions, workflows, tests and dependencies before acceptance. Preserve prior decisions and record superseding revisions here.

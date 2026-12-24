# SPEC-0011 · dashboard

Module version: pending · API: 0.0.0-draft · Schema: pending · Registry revision: 002

Owner: Thejas Dharmaraj · Baseline acceptance pending

[API contract](API_CONTRACT.yaml) · [Data dictionary](DATABASE_SCHEMA.md) · [Relationships](ER_DIAGRAM.mmd) · [Policy](../VERSIONING_POLICY.md)

## Scope

Source inventory only. Confirm business workflow and scope against [module discovery](../../03-modules/MODULES.md).

## Screens

Sources: apps/web/src/app/router.tsx and nav-config.ts. Route presence does not establish working integration.

|Screen ID|Path|Frontend|API mapping|Permissions / entity|Tests / acceptance|
|---|---|---|---|---|---|
|SPEC-0011-SCR-001|/|Route present|SPEC-0011-API-001|Review|Pending|

## Backend and API register

|API ID|Method|Path|Handler source|
|---|---|---|---|
|SPEC-0011-API-001|GET|/api/dashboard|apps/api/src/routes/dashboard.ts|

## Field mappings and business rules

|Requirement ID|Screen / control|API property|Backend ID / rule|Table / column ID|Validation / audit|Test reference|
|---|---|---|---|---|---|---|

## Automated test references

IDs identify suites. Use the full test title to identify each assertion scenario. Registration alone does not imply execution or coverage.

|Test ID|Source|
|---|---|
|SPEC-0011-TC-001|apps/web/src/pages/dashboard-page.test.tsx|

## Addenda

|Addendum ID|Targets|Before and proposed behaviour|Impact and rollback|Acceptance criteria|Decision and date|
|---|---|---|---|---|---|

### SPEC-0011-ADD-001 - Dashboard corrections, Enquiries card, click-through and greeting (APPROVED by owner 2026-12-23; IMPLEMENTED CHG-000039, not committed)

**Request (owner, 2026-12-23).** "Check the Dashboard for any corrections or design changes and suggest the changes." Review findings: Pipeline Value always "Unavailable" (Quotations on hold); follow-up and activity rows not clickable; activity shows the contact name, not the lead; no lead numbers; Win Rate text overflows its tile; US-style dates; requirement tiles not in Title Case; tiles open nothing; enquiries missing. Owner choices: Enquiries card in place of Pipeline Value; tiles and rows open the matching list; a My Day greeting.

|Item|Rule|
|---|---|
|R1 greeting|"Good morning/afternoon/evening, <first name>"; subtitle entity name and today's date; summary of overdue, due today and new enquiries, or "Nothing due today."|
|R2 tiles|Open Leads, Overdue Follow-Ups, Due Today, Won and Lost This Month link to the Leads page with the matching filter (Leads module holders only). Win Rate with no closed deals shows "—" and the caption "No closed deals this month"|
|R3 enquiries|DashboardStats.enquiries = { new, overdue, contacted, handledThisMonth } for the active entity, null without the Leads module (same access as /api/enquiries). Overdue = new for more than OVERDUE_DAYS (2, now in shared). Handled this month = handledAt in the current month in the user's timezone. Each figure links to the Enquiries page tab|
|R4 pipeline|Pipeline Value card removed until Quotations are built; the API fields stay|
|R5 lists|Open Leads gains a Lead column (number, link); Owner hidden for Sales; overdue follow-up date in danger colour. Follow-Ups Due rows show lead number and company and link to the lead; View All opens overdue follow-ups. Recent Activity shows lead number and company and links to the lead (DashboardActivity.lead gains leadNumber and companyName)|
|R6 requirement forms|Title Case labels; each tile links to the Leads page with the matching form filter (SPEC-0004-ADD-005), which uses the same rule as the count|
|R7 dates|Day month year ("31 Jan 2026"), with time where shown|

**Rollback.** Restore the previous dashboard page; the extra API fields are harmless.

### SPEC-0011-ADD-002 - Dashboard visual refresh (APPROVED by owner 2026-12-23; IMPLEMENTED CHG-000054, not committed)

- Owner: refresh the Dashboard to match the redesigned Companies, Leads, Enquiries, Users and Masters screens.
- Header: New Lead button (Leads module only). The summary line becomes chips with icons and tone (overdue follow-ups, due today, new enquiries), each a link to the list it counts when the user has the Leads module; "Nothing due today." as a green chip otherwise.
- KPI cards: tinted icon on top, figure, then label, so long labels no longer squeeze the icon; a small arrow marks the cards that open a list. Six in a row from xl, three from sm, two on phones.
- Every card has an icon title (Enquiries, Lead Distribution, Open Leads, Customer Requirement Forms, Follow-Ups Due, Recent Activity); "Open Inbox", "View All" and "View Overdue" links with an arrow icon. Enquiry and requirement-form tiles have an icon per tile.
- Open Leads: table with a header band and row hover; on phones cards (lead number, company, status, contact, owner, follow-up) instead of a squeezed table.
- Follow-Ups Due when empty: one short green line instead of a large empty illustration. Recent Activity: each type icon in a round tint; same text and day-month-year time (R5).
- Same API call, figures, links, rules and permissions. No API, schema or dependency change.

## Change history

|Change ID|Date / author|Targets and layer|Before → after and reason|Files / evidence|Addendum / approval|Versions / commit|
|---|---|---|---|---|---|---|
|CHG-000001|2026-12-19 / Codex|SPEC-0011 documentation|Initial source inventory for traceability|Four files in this folder|Owner requested setup|Unreleased|
|CHG-000003|2026-12-19 / Codex|SPEC-0011 quality|Register existing test suites|[Checks](../SESSION_HANDOVER.md)|Owner requested quality maintenance|No functional version change|
|CHG-000039|2026-12-23 / Claude|Dashboard (GET /api/dashboard/stats and the dashboard screen)|Pipeline Value card (always "Unavailable") → Enquiries card (New, Overdue, Contacted, Handled This Month; null without the Leads module); greeting, entity, date and summary line; tiles and rows open filtered lists; lead number and company in Open Leads, Follow-Ups and Recent Activity; Win Rate "—" with a caption (fixes the tile overflow); Title Case form tiles; dates as "31 Jan 2026"; chart legend stacks below xl (overflow at 1024 fixed). Pipeline API fields kept, unused, until Quotations|dashboardStats.ts, requirementFormFilter.ts (new), shared index.ts, dashboard-page.tsx, lib/format-date.ts (new), fixtures; Security 263/263 (4 new), web 156/156, API unit 57/57, typechecks, web build and spec check pass; browser-checked at 1440, 1024 and 390 px as Super Admin and test Sales|ADD-001 approved by owner 2026-12-23 (plan approved: Enquiries card, tiles and rows, My Day greeting)|Unreleased|
|CHG-000054|2026-12-23 / Claude|Dashboard screen (web)|Plain summary text, crowded KPI headings, untitled-icon cards, squeezed phone table → summary chips that link, icon-first KPI cards, icon card titles, phone cards for open leads, compact empty follow-ups|dashboard-page.tsx and test (summary chips, links and New Lead checks); web 181/181, typecheck, web build and spec check pass; lint 13 (at HEAD); browser-checked at 1440, 1024 and 390 px as Super Admin and Review Sales, no overflow, chart draws, no data changed|ADD-002 owner request 2026-12-23 ("yes go ahead with the Dashboard refresh")|Unreleased|
|CHG-000065|2026-12-24 / Claude|Dashboard Quotations card (SPEC-0005-ADD-002 Phase 4)|No quotation counts → a Quotations card for users with the quotations module: Ready to Quote, Drafts, Awaiting (Your) Approval, Expiring This Week, open quoted value per currency before tax, from SPEC-0005-API-023|apps/web/src/pages/dashboard-page.tsx. Security 294/294 (2 new), API unit 124/124, shared 65/65 (12 new), web 192/192, typecheck, lint 0, web build, spec check (31 modules, 126 operations, 45 models)|SPEC-0005-ADD-002 Phase 4, owner approval 2026-12-24|Branch quotation-module, NOT committed|

## Versions and acceptance

|Date|Module|API|Schema|Revision|Changes|Decision / evidence|
|---|---|---|---|---|---|---|

## Pending work

Confirm ownership, history and versions. Review fields, permissions, workflows, tests and dependencies before acceptance. Preserve prior decisions and record superseding revisions here.

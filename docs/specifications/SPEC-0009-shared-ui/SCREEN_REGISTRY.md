# SPEC-0009 · shared-ui

Module version: pending · API: 0.0.0-draft · Schema: pending · Registry revision: 002

Owner: Thejas Dharmaraj · Baseline acceptance pending

[API contract](API_CONTRACT.yaml) · [Data dictionary](DATABASE_SCHEMA.md) · [Relationships](ER_DIAGRAM.mmd) · [Policy](../VERSIONING_POLICY.md)

## Scope

Source inventory only. Confirm business workflow and scope against [module discovery](../../03-modules/MODULES.md).

## Screens

Sources: apps/web/src/app/router.tsx and nav-config.ts. Route presence does not establish working integration.

|Screen ID|Path|Frontend|API mapping|Permissions / entity|Tests / acceptance|
|---|---|---|---|---|---|
|SPEC-0009-SCR-001|/dev/design-system|Development only|Review|Review|Pending|
|SPEC-0009-SCR-002|/dev/design-vision|Development only|Review|Review|Pending|

## Backend and API register

|API ID|Method|Path|Handler source|
|---|---|---|---|

No dedicated HTTP operation identified.

## Field mappings and business rules

|Requirement ID|Screen / control|API property|Backend ID / rule|Table / column ID|Validation / audit|Test reference|
|---|---|---|---|---|---|---|

## Automated test references

IDs identify suites. Use the full test title to identify each assertion scenario. Registration alone does not imply execution or coverage.

|Test ID|Source|
|---|---|
|SPEC-0009-TC-001|apps/web/src/App.test.tsx|
|SPEC-0009-TC-002|apps/web/src/api/http.test.ts|
|SPEC-0009-TC-003|apps/web/src/app/router.test.tsx|
|SPEC-0009-TC-004|apps/web/src/app/shell-notification.test.tsx|
|SPEC-0009-TC-005|apps/web/src/app/shell.test.tsx|
|SPEC-0009-TC-006|apps/web/src/components/illustrations/testron-extruder.test.tsx|
|SPEC-0009-TC-007|apps/web/src/components/ui/button.test.tsx|
|SPEC-0009-TC-008|apps/web/src/components/ui/chart.test.tsx|
|SPEC-0009-TC-009|apps/web/src/components/ui/empty-state.test.tsx|
|SPEC-0009-TC-010|apps/web/src/components/ui/status-badge.test.tsx|
|SPEC-0009-TC-011|apps/web/src/pages/coming-soon-page.test.tsx|

## Addenda

|Addendum ID|Targets|Before and proposed behaviour|Impact and rollback|Acceptance criteria|Decision and date|
|---|---|---|---|---|---|
|SPEC-0009-ADD-001|App shell and staff list screens (FE-0.4 phone and tablet layout)|Before: every staff page overflows sideways below about 1000 px (390 px phone: page 665-897 px wide; 768 px tablet: 891-1133 px) because the sidebar never collapses and wide tables push the page. After: see below|Layout only; no API, data, permission or business-rule change. Rollback: revert the shell, page and table layout changes|See below|Owner approved 2026-12-23 ("yes go ahead with the phone layout") on the scope offered: slide-out sidebar below 1024 px, cards instead of wide tables; IMPLEMENTED 2026-12-23, awaiting owner acceptance|

### SPEC-0009-ADD-001 - Phone and tablet layout for the staff app (APPROVED and IMPLEMENTED 2026-12-23, awaiting owner acceptance)

**Rules.**
- **R1: sidebar.** At 1024 px and wider nothing changes (fixed sidebar, collapse button, stored preference). Below 1024 px the sidebar is hidden and a menu button in the header opens it as a slide-out panel over the page. The panel shows the same items, filtered by the same permission rule as the desktop sidebar; it closes on choosing an item, Escape, the close button or a tap outside, traps focus while open and returns focus to the menu button.
- **R2: no sideways page scroll.** At 360 px and wider no staff page scrolls sideways. Wide content scrolls inside its own box, never the page.
- **R3: list cards.** Below 768 px the Leads, Companies, Enquiries and Users lists show one card per record (key fields, status badge, the same link or action as the row); at 768 px and wider the existing tables stay. Filters and search stack full width.
- **R4: other tables.** Tables inside detail pages, the dashboard and Masters (company leads, numbering, countries, open-leads preview) scroll inside their card on narrow screens.
- **R5: header.** On phones the header keeps the menu button, entity selector, theme toggle and user menu; the breadcrumb shortens to the current page.
- **R6: unchanged.** No feature is hidden on small screens; the customer requirement form (already phone-ready) and sign-in pages are unchanged. Design-system tokens, Lucide icons and existing components only; no new dependency (the panel uses the installed Radix Dialog).

**Tests.** Web: the menu button shows the same items as the sidebar and closes on navigation; list pages render cards and tables with the same records. Browser: screenshots at 390, 768 and 1440 px with a no-sideways-scroll check on every staff page.

**Out of scope.** Offline use, installable app, touch gestures, landscape-specific layouts, a full WCAG audit.

**As built.** The list view is chosen by a `matchMedia("(max-width: 767px)")` hook (apps/web/src/hooks/use-narrow-screen.ts) so each record appears once to screen readers; without matchMedia the table is used. Cards use a new shared `RecordCard` (apps/web/src/components/ui/record-card.tsx). On a phone, choosing a user scrolls the user panel into view. Browser measurement after the change: no sideways page scroll on 10 staff pages at 360, 390, 768 and 1440 px (before: every page overflowed at 390 and 768 px). Browser automation here cannot send real pointer events, so the menu was opened with a DOM click; the Radix panel behaviour (Escape, focus return, close on navigation) is covered by web tests.

## Change history

|Change ID|Date / author|Targets and layer|Before → after and reason|Files / evidence|Addendum / approval|Versions / commit|
|---|---|---|---|---|---|---|
|CHG-000001|2026-12-19 / Codex|SPEC-0009 documentation|Initial source inventory for traceability|Four files in this folder|Owner requested setup|Unreleased|
|CHG-000003|2026-12-19 / Codex|SPEC-0009 quality|Explicit prototype row selection branches and test mapping|[Checks](../SESSION_HANDOVER.md)|Owner requested quality maintenance|No functional version change|
|CHG-000032|2026-12-23 / Claude|SPEC-0009-ADD-001 (FE-0.4 phone and tablet layout); consumers SPEC-0002, SPEC-0004, SPEC-0014, SPEC-0017, SPEC-0019 screens|Before: every staff page scrolled sideways below about 1000 px; sidebar always visible. After: slide-out menu below 1024 px (same permission-filtered items), cards for Leads, Companies, Enquiries and Users below 768 px, other tables scroll in their own box, wrapping page headings and filters, short header title on phones. Desktop unchanged|apps/web/src/app/shell.tsx; components/ui/{record-card,page-heading}.tsx; hooks/use-narrow-screen.ts; pages/{leads,companies,enquiries,users,company-detail,lead-detail,masters}-page.tsx; tests app/shell.test.tsx (+2), pages/leads-pages.test.tsx (+1). Web 137/137, build and lint clean, no-sideways-scroll check at 360/390/768/1440 px|ADD-001 approved by owner 2026-12-23|Committed 575695a|
|CHG-000034|2026-12-23 / Claude|Header entity label (app/entity-selector.tsx)|Review fix: the single-entity label had no width limit, so on phones it pushed the user menu off screen for most users. It now truncates like the entity switcher (full name on hover).|Security 247/247, web 139/139, API unit 53/53, typechecks, web build and spec check pass; checked in Chrome at 390 px as test Sales and Admin users; no page wider than the screen|Owner review 2026-12-23: "yes fix all with your recommendations"|Committed dc5fa23|

## Versions and acceptance

|Date|Module|API|Schema|Revision|Changes|Decision / evidence|
|---|---|---|---|---|---|---|

## Pending work

Confirm ownership, history and versions. Review fields, permissions, workflows, tests and dependencies before acceptance. Preserve prior decisions and record superseding revisions here.

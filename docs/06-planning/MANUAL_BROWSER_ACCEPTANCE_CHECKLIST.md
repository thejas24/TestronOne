# Manual Browser Acceptance Checklist (Sprint 0.2F)

Prepared 2026-12-08. **Not yet performed.** This checklist is for the project owner to
work through in a browser against the local recovered frontend. Nothing in this
document should be read as a claim that manual acceptance has happened — every item
below stays unchecked until the project owner confirms it.

Uses **synthetic local data only** (`apps/api/prisma/dev.local.sqlite` — the actual resolved
runtime path; see SESSION_HANDOVER.md for the path-reconciliation note), never production.

## Before you start

1. From the workspace root, run:

   ```powershell
   npm run local:recovered-frontend
   ```

2. Open **http://127.0.0.1:5173** in a browser.
3. Use the existing synthetic administrator account (see [SESSION_HANDOVER.md](SESSION_HANDOVER.md) or `apps/api/scripts/seed-local-dev.ts` for the seeded credentials).

## Known limitation to expect

The recovered frontend's entity switcher hides itself whenever no entity is currently
selected (confirmed by bundle inspection in Sprint 0.2E.1). If you ever land on a
screen with no visible entity switcher and entity-scoped data looks empty or wrong:

- **Workaround:** log out and log back in. Login always re-selects a valid active
  entity, which restores the switcher.
- This is a known, already-documented frontend compatibility gap (tracked as a
  mandatory **FE-0.3A** requirement for the future rebuilt frontend), not a backend
  defect, and is not fixed as part of this verification sprint.

## Progress (final, updated 2026-12-10, per project-owner confirmation — Sprint 0.2F closure)

| Module | Result |
|---|---|
| 1. Login and dashboard | **PASSED (7/7)** |
| 2. Entity selection and switching | **PASSED (7/7)** |
| 3. Entity administration | **PASSED (9/9)** |
| 4. User administration and permissions | **PASSED (14/14)** |
| 5. Lead management and reassignment | **PASSED (15/15)** |
| 6. Products and masters | **PASSED (14/14)** |
| 7. Quotation lifecycle | **PASSED (22/22)** |
| 8. Reminders and follow-ups | **PASSED (16/16)** |
| 9. Reports and analytics | **DEFERRED BY PROJECT OWNER** — until P0-0.10 reporting restructuring. Existing automated reporting test coverage remains valid; this is a deferred *manual browser* check only, not a defect. |
| 10. Document management | **PASSED (13/13)** |
| 11. Entity availability and recovery | **PASSED (9/9)** |
| 12. Logout and final acceptance | **PASSED (13/13)** |

**Total: 139 owner-confirmed manual browser checks passed across 11 of 12 modules.** These are
project-owner-confirmed manual browser results, distinct from the independently executed automated
regression suite (87/87, see [SESSION_HANDOVER.md](SESSION_HANDOVER.md)) — the two are
complementary, not duplicates. Module 9 (Reports and analytics) manual acceptance is deferred;
every other module, including Document Management, is fully passed and NOT deferred.

**Note recorded during Module 4:** entity assignment for a user is available through the
dedicated Access page, not directly during user creation. This is recorded as a proposed
**FE-0.3C** usability improvement for the future rebuilt frontend, not an existing
functional defect — the capability exists today, just on a separate screen.

**Synthetic data available for Module 5:** 16 dummy leads already exist (8 in UAE, 8 in
India), created directly in the database for this testing round, each clearly marked in
its notes as synthetic ("Safe to delete"). Seeding leads directly into the database is
not evidence that creating a lead *through the browser* works — that is exactly what
Module 5 below tests. Do not treat the pre-seeded leads as a substitute for actually
creating one through the UI.

## Checklist

### 1. Login — PASSED (7/7)
- [x] Log in with a valid email/password.
- [x] Confirm an invalid password is rejected with an error, not a silent failure.

### 2. Entity selection and switching — PASSED (7/7)
- [x] Confirm the entity switcher shows your granted entities (UAE / India for the
      seeded super admin).
- [x] Switch entities and confirm the dashboard/lead list changes to the new entity's
      data.
- [x] If the switcher ever disappears, use the logout/login workaround above.

### 3. Entity administration — PASSED (9/9)
- [x] Open entity management, view UAE and India.
- [x] Rename an entity and confirm the change is reflected in the switcher.

### 4. User administration and permissions — PASSED (14/14)
- [x] Open user management, view the existing user(s).
- [x] Edit a user's name/role/module access and save; confirm it reflects immediately.
- [x] Deactivate and reactivate a user; confirm deactivated users cannot log in.
- [x] Confirm entity assignment is reachable via the Access page (see FE-0.3C note above).

### 5. Lead management and reassignment — PASSED (15/15)
- [x] Create a new lead **through the browser** (not using the 16 pre-seeded dummy
      leads); confirm it appears under the entity you were active in.
- [x] Edit a lead's details and save.
- [x] Reassign a lead to another user (admin only) and confirm the new owner sees it.
- [x] Browse the 16 pre-seeded dummy leads (8 UAE, 8 India) to confirm the list, filters,
      and detail view behave correctly with a larger, mixed-status dataset.

### 6. Products and masters — PASSED (14/14)
- [x] Open the products/masters screen (admin only, requires the quotation_sheets
      module).
- [x] Add a product in the active entity; confirm it does not appear after switching
      to the other entity.

### 7. Quotation lifecycle — PASSED (22/22)
- [x] Start a quotation from a lead in "Quotation" status.
- [x] Fill in the wizard steps and save a draft.
- [x] Preview the quotation (HTML/PDF preview).
- [x] Submit the quotation and confirm it moves to a released/sent state.
- [x] If a released quotation needs a revision, confirm starting a revision reopens
      it as a new draft.

### 8. Reminders and follow-ups — PASSED (16/16)
- [x] Open the reminders screen; confirm it lists only leads with a due/overdue
      follow-up in the active entity.

### 9. Reports and analytics — DEFERRED BY PROJECT OWNER
- [ ] Open reports (admin/super admin) and run an export for a date range. **Deferred
      until P0-0.10 reporting restructuring.** Not marked passed. Existing automated
      reporting test coverage remains valid in the meantime.

### 10. Document management — PASSED (13/13)
- [x] Upload a document to a lead and download it back.
- [x] Confirm document association, listing and retrieval behave correctly across
      the active entity.

### 11. Entity availability and recovery — PASSED (9/9)
- [x] Confirm behavior when an entity becomes unavailable/inactive and when access is
      restored.

### 12. Logout and final acceptance — PASSED (13/13)
- [x] Confirm logout ends the session and returns to the login screen.
- [x] Final owner sign-off across all exercised modules.

## After the checklist

Project owner has completed manual browser acceptance testing: 139 checks passed across
11 of 12 modules, with Module 9 (Reports and analytics) deferred until P0-0.10 reporting
restructuring. The entity-switcher workaround (see "Known limitation to expect" above)
remains a documented FE-0.3A requirement for the future rebuilt frontend; it was not
required to complete this checklist. Sprint 0.2F's manual acceptance step is complete.

# SPEC-0002 · users

Module version: pending · API: 0.0.0-draft · Schema: pending · Registry revision: 002

Owner: Thejas Dharmaraj · Baseline acceptance pending

[API contract](API_CONTRACT.yaml) · [Data dictionary](DATABASE_SCHEMA.md) · [Relationships](ER_DIAGRAM.mmd) · [Policy](../VERSIONING_POLICY.md)

## Scope

Source inventory only. Confirm business workflow and scope against [module discovery](../../03-modules/MODULES.md).

## Screens

Sources: apps/web/src/app/router.tsx and nav-config.ts. Route presence does not establish working integration.

|Screen ID|Path|Frontend|API mapping|Permissions / entity|Tests / acceptance|
|---|---|---|---|---|---|
|SPEC-0002-SCR-001|/profile|Route present|SPEC-0001-API-006|Review|Pending|
|SPEC-0002-SCR-002|/users|Route present|Review|Review|Pending|

## Backend and API register

|API ID|Method|Path|Handler source|
|---|---|---|---|
|SPEC-0002-API-001|GET|/api/users|apps/api/src/routes/users.ts|
|SPEC-0002-API-002|POST|/api/users|apps/api/src/routes/users.ts|
|SPEC-0002-API-003|GET|/api/users/{id}/open-leads|apps/api/src/routes/users.ts|
|SPEC-0002-API-004|GET|/api/users/{id}|apps/api/src/routes/users.ts|
|SPEC-0002-API-005|PATCH|/api/users/{id}/active|apps/api/src/routes/users.ts|
|SPEC-0002-API-006|PATCH|/api/users/{id}|apps/api/src/routes/users.ts|
|SPEC-0002-API-007|DELETE|/api/users/{id}|apps/api/src/routes/users.ts|

## Field mappings and business rules

|Requirement ID|Screen / control|API property|Backend ID / rule|Table / column ID|Validation / audit|Test reference|
|---|---|---|---|---|---|---|

## Automated test references

IDs identify suites. Use the full test title to identify each assertion scenario. Registration alone does not imply execution or coverage.

|Test ID|Source|
|---|---|
|SPEC-0002-TC-001|apps/web/src/pages/profile-page.test.tsx|
|SPEC-0002-TC-002|apps/api/security-tests/dbC06/dbC06AdministratorProvisioning.test.ts|

## Addenda

|Addendum ID|Targets|Before and proposed behaviour|Impact and rollback|Acceptance criteria|Decision and date|
|---|---|---|---|---|---|

## Access control design (PROPOSED 2026-12-22, owner direction, nothing built)

Current state (source read, nothing executed): roles admin, sales, billing, super_admin; one entity list per user (UserEntityAccess) and one module list per user (UserModuleGrant); the Permissions route and screen are Super Admin only and set entities and modules together; Super-Admin-only modules are quotation_sheets and masters; no permission-change audit table and no self-edit or escalation check were found.

|ID|Rule|Source|
|---|---|---|
|SPEC-0002-RULE-001|Super Admin may grant or remove entity access and any module for any user|Owner 2026-12-22|
|SPEC-0002-RULE-002|Admin may grant or remove MODULES only, never entities. Admin may grant only modules the Admin personally holds. Admin can never grant masters, quotation_sheets or users, and cannot create, edit or change the permissions of Admin or Super Admin accounts|Owner 2026-12-22, clarification 3|
|SPEC-0002-RULE-003|Permissions are evaluated inside one entity context. An Admin changes a user's modules only for entities the Admin is assigned to. Access from one entity is never combined with another to authorise an operation|Clarification 2|
|SPEC-0002-RULE-004|Nobody changes their own permissions, role or entity access, and nobody approves their own change. Separation of duties is checked in the backend inside the write transaction|Clarification 4|
|SPEC-0002-RULE-005|Administrative delegation is separate from business-data access: holding the users module lets an Admin manage module grants but gives no extra access to leads, quotations, financial or other records|Clarification 1|
|SPEC-0002-RULE-006|Every permission change is audited: acting user, affected user, entity, previous and new permissions, time, and a required reason for sensitive changes (role, entity access, masters, users). Needs a new table, see OQ-003|Clarification 6|
|SPEC-0002-RULE-007|No indirect escalation through role templates, user assignments, teams, entity assignments, delegation or overrides: every path to a grant goes through RULE-001 to RULE-004. Teams and overrides do not exist today and are not added now|Clarification 3|
|SPEC-0002-RULE-008|The last active Super Admin cannot be demoted, deactivated or stripped. Recovery uses only the documented administrator provisioning procedure, with no hidden bypass|Clarification 8|
|SPEC-0002-RULE-009|Field-level restrictions apply to every path that reads data (API, reports, exports, notifications, attachments, dashboards, search, filter, sort). No restricted fields exist in Company slice 1, so nothing is built now; the rule binds the later slices that add financial or sensitive fields|Clarification 5|
|SPEC-0002-RULE-010|Temporary or expiring grants are a future requirement and are NOT designed or built now|Clarification 7|
|SPEC-0002-RULE-011|This design authorises no unrelated schema change and no deferred Company capability. OQ-010, OQ-011 and OQ-012 of SPEC-0017 stay as decided|Clarification 10|

|ID|Question|Status|
|---|---|---|
|SPEC-0002-OQ-001|Admin grants only modules the Admin holds|ANSWERED 2026-12-22: yes (RULE-002)|
|SPEC-0002-OQ-002|Can an Admin remove a module from a user, or only add? Proposal: remove too, within the same limits|APPROVED with ADD-001 2026-12-22: Admin may add and remove modules, within the same limits|
|SPEC-0002-OQ-003|Approve ONE new audit table for permission changes (schema change, so its own approval step with schema, migration, fingerprint and regression impact written first)?|APPROVED IN PRINCIPLE 2026-12-22: at most ONE table, only if existing audit tables cannot serve. Assessment and exact definition in ADD-002 below; the definition itself still needs separate approval before any schema change|
|SPEC-0002-OQ-004|Which changes need a mandatory reason? Proposal: role, entity access, and the masters and users modules|APPROVED with ADD-001 2026-12-22: reason mandatory for entity access changes and for the users, masters and quotation_sheets modules|
|SPEC-0002-OQ-005|Who may read permission history: Super Admin only (proposal)|APPROVED 2026-12-22 with the ADD-002 definition (Super Admin only)|
|SPEC-0002-OQ-006|Use ON DELETE RESTRICT so users with history are deactivated, never hard-deleted|APPROVED 2026-12-22 with the ADD-002 definition (Restrict)|

### SPEC-0002-ADD-001 - Delegated permission management (APPROVED by owner 2026-12-22; backend IMPLEMENTED, no frontend screen exists)

**Request.** Let Super Admin manage entities and modules, and let Admin manage modules only, safely.

**Proposed API changes** (existing routes under /api/permissions, which today require super_admin): ADD-001-A01 allow admin tier on user listing and on module changes with the limits above; ADD-001-A02 reject entity changes from Admin with 403; ADD-001-A03 reject any change to self, to Admin or Super Admin accounts by Admin, and any grant outside the Admin's own modules or entities; ADD-001-A04 write the audit row in the same transaction (needs OQ-003). Frontend: Admin sees the module checkboxes only; entity controls are hidden or disabled for Admin.

**Tests to define first.** Admin cannot add an entity; Admin cannot grant a module the Admin lacks; Admin cannot grant masters, quotation_sheets or users; Admin cannot edit self, another Admin or a Super Admin; Admin cannot change a user in an entity the Admin is not assigned to; cross-entity permission combination is refused; indirect escalation through each path is refused; hidden field access is refused through list, search, sort, export and dashboard (applies when such fields exist); last Super Admin is protected; every change writes one audit row with before and after and a reason where required; failed change leaves permissions untouched.

**Acceptance criteria for you.** (1) Super Admin changes a user's entities and modules. (2) Admin sees no entity controls and can tick only modules the Admin holds. (3) Admin cannot change own permissions or another Admin. (4) Each change shows in the audit history with a reason where required. (5) The last Super Admin cannot be removed.

**IMPLEMENTED 2026-12-22 (backend).** lib/permissionDelegation.ts (all checks and the audit write run inside one transaction, re-reading the actor through the transaction) and routes/permissions.ts. Route guard is now admin or super_admin plus the users module. GET /api/permissions/users: Super Admin sees all; Admin sees only non-admin users sharing one of the Admin's entities and only the Admin's entities. PUT /api/permissions/users/{id} accepts entityIds, modules and optional reason: Super Admin changes entities and any module; Admin changes modules only, only modules the Admin holds, never users, masters or quotation_sheets, never an Admin or Super Admin target, never self (403), users outside the Admin's entities answer 404, entity changes by Admin answer 403; a reason is required (400) for entity changes and the three sensitive modules; a no-op writes nothing; each grant or revoke writes one PermissionAuditLog row in the same transaction. New GET /api/permissions/audit (Super Admin only, optional userId, limit). Known limits, stated honestly: module grants are per user, not per entity, so Admin delegation is limited by entity overlap rather than per-entity module scope; no frontend Permissions screen exists in the repo, so no UI was built and the acceptance steps (1) to (5) below are API-level until one is approved; last Super Admin protection for role changes already lives in the Users routes (lastAdmin.ts) and was not changed.
Evidence: security suite 189/189 (181 existing plus 8 new SPEC-0002 cases: allowed grant and revoke with audit, entity change refused, users/masters/quotation_sheets refused, module not held refused, self, Admin, Super Admin and no-overlap targets refused, Sales refused, Admin list scoping, reason required with audit and Super-Admin-only read, append-only and no partial audit); default unit suite 21/21; typecheck clean. Test infrastructure fix: vitest.security.fresh.config.ts failed before running any test ("failed to find the runner") because of isolate: false under vitest 4.1.11; removed that one line (single test file, so no behaviour change). One earlier run reported "no tests" and the identical rerun passed; cause not found.

**Rollback.** Restore the Super Admin only guard on the permission routes (requireRole("super_admin")) and remove the audit route.

### SPEC-0002-ADD-002 - Permission-change audit table (PROPOSED definition, schema change NOT approved, nothing built)

**Step 1: can an existing audit table be reused?** Source read of schema.prisma, nothing executed.

|Existing table|Fits?|Why|
|---|---|---|
|CompanyAuditLog, EditAuditLog|No|Bound to one Company or Lead by foreign key; cascade delete; wrong subject|
|EntityConfigurationAuditLog|No|Bound to one entity configuration row; cascade delete|
|AdministratorProvisioningAuditLog|Closest, still no|Has user, editedBy, editKind, JSON changes, but: ON DELETE CASCADE from User (deleting a user erases its history), no entity column, no reason, no scope or action, editedBy has no foreign key, and no protection against UPDATE or DELETE. Making it fit means altering an existing table and mixing provisioning with permission history|

Conclusion: reuse is not safe without the same schema work plus a worse design, so ONE new table is justified. No supporting tables.

**Step 2: proposed definition (PermissionAuditLog).**

|Column|Type|Rule|
|---|---|---|
|id|Int, autoincrement, primary key||
|occurredAt|DateTime, default now|Set by the database, never by the client|
|actorUserId|Int, required, FK User, ON DELETE RESTRICT|Who made the change|
|targetUserId|Int, optional, FK User, ON DELETE RESTRICT|Affected user; empty for role-level or global changes|
|entityId|Int, optional, FK Entity, ON DELETE RESTRICT|Entity context; empty for global changes|
|scope|Text, required, CHECK in (user, role, entity, module, operation, record, field, delegation)|Level of the change|
|action|Text, required, CHECK in (grant, revoke, change, delegate, undelegate)||
|subject|Text, required|What changed: module code, entity code, role, operation name, record reference, or table.field|
|previousValue|JSON, optional|Permission before|
|newValue|JSON, optional|Permission after|
|reason|Text, optional|Application requires it for sensitive changes (SPEC-0002 OQ-004)|

Using Restrict (not Cascade) means a user with history cannot be hard-deleted; they are deactivated instead, which the app already does.

**Constraints and indexes.** Indexes: (targetUserId, occurredAt), (entityId, occurredAt), (actorUserId, occurredAt), (scope, action). Append-only triggers copied from the accepted NumberingAllocation pattern: PermissionAuditLog_reject_update, PermissionAuditLog_reject_delete, PermissionAuditLog_reject_replace (BEFORE INSERT when the id already exists). The CHECK constraints and triggers go in the existing custom SQL files, since Prisma cannot express them. Boundary stated honestly, as in DB-C01: this stops ordinary application SQL; it cannot stop a privileged person editing the database file directly.

**Application behaviour.** The row is inserted in the same transaction as the permission change, so both commit or both roll back. There is no update or delete route. Read access: Super Admin only (OQ-005). Rows are never edited; a correction is a new row.

**Migration strategy.** There is no applied migration history to alter. The accepted procedure is: add the model to schema.prisma and the triggers and CHECKs to the custom SQL, regenerate initial_create.sql with the existing generate script, review the diff (only additions), run the existing verify script. The working dev database (dev.local.sqlite) gets the same objects through one additive, single-transaction script after a backup, like the 2026-12-19 upgrade. Preserved databases are not opened or changed.

**Startup fingerprint impact.** The expected fingerprint is computed from initial_create.sql at startup, so it moves automatically. Additions needed: the three triggers in REQUIRED_TRIGGERS and the new indexes in the required-index list in startupDatabaseGate.ts. Every database lacking the table fails the gate, so the dev database and all test fixture databases must be upgraded or regenerated together. To confirm before approval: whether any registry entry or test hard-codes a fingerprint value.

**Targeted acceptance tests** (only these, plus rerun of the existing startup gate and DB-C01 suites; earlier accepted evidence reused): table, indexes, CHECKs and three triggers exist after generation; verify script shows additions only; UPDATE, DELETE and INSERT OR REPLACE on a row are rejected; invalid scope or action rejected; permission change and audit row commit together, and a forced failure leaves neither; restrict blocks deleting a user who has history; non-Super-Admin cannot read the history; startup gate passes on the upgraded dev database and refuses one without the table; existing numbering, company and lead tests unchanged.

**Questions for approval.** SPEC-0002-OQ-005: confirm Super Admin only may read permission history. SPEC-0002-OQ-006: confirm Restrict on user deletion (users are deactivated, never hard-deleted).

**IMPLEMENTED 2026-12-22 (schema only; no route or app code writes it yet).** Model PermissionAuditLog added to schema.prisma; four triggers added to crm_p0_db_initial_constraints.sql (reject update, delete, replace, and an invalid scope or action check, used instead of CHECK constraints because Prisma cannot express them); initial_create.sql regenerated (additions only, verify script AGREE); the four triggers added to the startup gate list and to create_database.sh. The four indexes are Prisma-native, so the gate's custom-index list needed no change. dev.local.sqlite upgraded in one transaction after a backup (backups/local-dev/dev.local.sqlite.pre-permaudit-20261222, SHA-256 starts 0aaae6802273a94a); its schema now matches a fresh database exactly, integrity ok, 0 foreign key violations. Evidence: on a scratch database update, delete, replace, bad scope, bad action and deleting a referenced user were all refused, a valid insert succeeded; existing suites dbc01 (24/24) and dbc03 startup (24/24) pass. Not yet done: permission routes writing audit rows in the same transaction, the Super Admin read route, and the remaining ADD-002 tests (those belong to ADD-001, not yet approved). The app was not booted against the upgraded dev database in this step.

**Rollback.** Restore the backup above and revert the model, SQL and gate lists.

### SPEC-0002-ADD-003 - Users and Access screens (APPROVED by owner 2026-12-22 with the G1 and G2 decisions below; IMPLEMENTED 2026-12-22)

**Request (owner, 2026-12-22).** Build the Users page and its related module on the existing backend: user list, create, edit, deactivate, per-user access, permission history. Owner chose the recommendations for password handling, who may create users and layout.

**No schema change.** Every table needed exists (User, UserEntityAccess, UserModuleGrant, PermissionAuditLog). No new dependency.

**Screen SPEC-0002-SCR-002 (/users), one screen, list plus side panel.** Nav item Users (module users, admin tier) changes from placeholder to implemented.

|Ref|Behaviour|API used|
|---|---|---|
|ADD-003-U01|List: name, email, role, job title, Active/Inactive, entity codes, module count. Search by name or email, filter by role and by active state. Admin sees only what the backend returns for Admin (see G2)|GET /api/users, GET /api/permissions/users|
|ADD-003-U02|Create user dialog: name, email, role, job title is not collected (field exists but no create input today). Role choices: Super Admin sees Admin, Sales, Billing, Super Admin; Admin sees Sales and Billing only (see G1). No password field: the server generates a temporary password, returns it ONCE, the screen shows it with a Copy button and a warning that it cannot be shown again. New user must change it at first login (see G3)|POST /api/users|
|ADD-003-U03|Edit user: name, email, role (same role limits), active. Optional reset password: generates a new temporary password shown once, forces change at next login|PATCH /api/users/{id}|
|ADD-003-U04|Deactivate/Activate: if the user has open leads the dialog lists the count and requires choosing a colleague to reassign to; the last active Super Admin cannot be deactivated (backend refuses, message shown)|PATCH /api/users/{id}/active, GET /api/users/{id}/open-leads|
|ADD-003-U05|Access panel for a selected user. Super Admin: entity checkboxes and module checkboxes. Admin: module checkboxes only, limited to modules the Admin holds; entity controls hidden. A reason box appears and is required when the change touches entity access or the users, masters or quotation_sheets modules. Save sends one PUT; refused changes show the backend message|PUT /api/permissions/users/{id}|
|ADD-003-U06|Permission history tab, Super Admin only (hidden for Admin): time, who acted, who was affected, entity, action, subject, before and after, reason. Optional filter by user|GET /api/permissions/audit|
|ADD-003-U07|Self protection in the UI: your own row is read-only for role, active and access (backend already refuses self permission change)|none|

**Gaps found in the current backend (read-only inspection of routes/users.ts and routes/permissions.ts). These are real and need a backend change in this slice; each only TIGHTENS access, none widens it. Approve or reject each.**

|Gap|Today|Change proposed|
|---|---|---|
|G1|POST and PATCH /api/users let an Admin create or promote an account to the admin role and edit another Admin. SPEC-0002-RULE-002 says an Admin cannot create, edit or change the permissions of Admin or Super Admin accounts|**OWNER DECISION 2026-12-22:** only a Super Admin creates Admins; an Admin creates any other role (Sales, Billing) but never a Super Admin; a Super Admin may create another Super Admin. Admin also never edits, promotes or deactivates an Admin or Super Admin account (RULE-002). Checked again inside the write transaction|
|G2|GET /api/users returns every user except Super Admins to an Admin, across all entities, so an Admin sees staff of entities the Admin does not belong to. RULE-003 says permissions are evaluated within the Admin's own entities|**OWNER DECISION 2026-12-22:** the Admin list shows the users of the entities assigned to that Admin: both entities if both are assigned, only that entity's users if one. Built as: users sharing at least one entity with the Admin, plus the Admin's own row, never Super Admins; other Admins in a shared entity are listed read-only. GET by id, open-leads, edit and deactivate answer 404 outside that scope|
|G3 (approved as proposed)|Create takes a typed password and does not set mustChangePassword, so a new account is usable with the password the admin chose. Password reset on PATCH was not seen to force a change either (verify in tests)|Create and password reset generate a random temporary password server-side (never logged, never stored in clear, returned once in the response only), and set mustChangePassword true. The typed-password path is removed for create; the existing change-password screen already handles the forced change|

**Entity assignment of a new user.** Today create gives Admin and Sales the fallback entity and default modules for the role, Super Admin all entities. Unchanged. Super Admin then adjusts entities and modules in the Access panel (U05). An Admin-created user gets only the Admin's entity context, never another.

**Authorization (unchanged rules, restated).** Every screen call is backend-authorized; hiding a control is convenience only. Admin tier plus the users module is required for the screen. Nobody changes their own role, active state or permissions. Last active Super Admin protected. No password, hash or temporary password is ever written to logs, audit rows or URLs.

**Tests to define first.** Admin cannot create or edit admin or super_admin accounts (G1). Admin list excludes users outside own entities and excludes admins (G2). Create returns a temporary password once, stores only the hash, sets mustChangePassword (G3); the same for reset. Existing rules stay green: last Super Admin, self change refused, reason required, audit row written, Admin entity change refused. Web tests: list and filters, create dialog shows the password once, Admin sees no entity controls and no history tab, reason box appears when required.

**Acceptance criteria for you.** (1) Users page lists staff with search and filters. (2) Create a Sales user, see the temporary password once, log in as that user and be forced to change it. (3) Edit and deactivate, with the open-leads reassignment prompt. (4) Super Admin changes entities and modules with a reason; Admin sees only module boxes. (5) Permission history shows each change; Admin cannot see it. (6) Admin cannot create or edit an Admin.

**Out of scope.** Roles and teams editor, per-entity module grants, temporary grants, email delivery of passwords, 2FA (REQ-AUTH-01), job title editing unless you want it added.

**Questions for approval.** SPEC-0002-OQ-007: approve G1, G2 and G3 as backend tightening. SPEC-0002-OQ-008: server-generated temporary password shown once, no email (recommended and already chosen). SPEC-0002-OQ-009: keep job title read-only in this slice.

**Rollback.** Revert the screen and the three backend changes; no data migration to undo.

**IMPLEMENTED 2026-12-22.** Backend: lib/userScope.ts (denyUserAccess, roleAssignableBy), lib/temporaryPassword.ts, routes/users.ts (create without a typed password and with mustChangePassword, resetPassword on PATCH, scoped list/by-id/open-leads/edit/deactivate, role limits rechecked inside the write transaction, Cache-Control no-store on responses that carry a temporary password). Frontend: api/users.ts, pages/users-page.tsx (list with search and filters, create dialog, one-time password dialog with Copy, edit, reset password, deactivate with open-lead reassignment, Access card with reason box, Super Admin only Permission history tab), router and nav (Users now implemented). No schema change, no new dependency, no new route. Answers: OQ-007 approved with the G1 and G2 decisions above; OQ-008 approved (generated, shown once, no email); OQ-009 job title stays read-only (not shown or edited in this slice). Evidence: security suite 220/220 (213 plus 7 new ADD-003 cases), web 119/119 (115 plus 4), typecheck and production build clean, spec tool passes.

### SPEC-0002-ADD-004 · Delete users, Super Admins count as administrators, forced sign-out (APPROVED and IMPLEMENTED 2026-12-22)

**Request (owner, 2026-12-22).** Deactivating the only plain Admin was refused ("Cannot remove the last active admin") although two Super Admins were active. A deactivated user who is still signed in must be signed out automatically. Only a Super Admin may delete users, and only after deactivation; Admins can only deactivate. A Super Admin can be deactivated or deleted only by another Super Admin. When a user is deleted (not merely deactivated), the leads they still own move to the Super Admin doing the deletion; earlier entries keep the deleted user's name, and later changes show the new owner, who may reassign the lead to someone else later.

|Item|Before|After|
|---|---|---|
|R1 administrator count|"At least one active Admin" counted only the admin role (P0-003, Sprint 0.2C)|Active Admins and active Super Admins both count. The last active Super Admin stays protected separately. Checked atomically in the same SQL UPDATE as before (lib/lastAdmin.ts)|
|R2 forced sign-out|Deactivation already deleted the user's sessions on the server, but an open browser kept showing the app until the next failed call|Any 401 from any call clears the cached session and entity data, so the browser goes to sign-in. The session is re-checked every 60 seconds and when the tab regains focus (apps/web query-client.ts, session-context.tsx)|
|R3 delete|No delete operation|DELETE /api/users/{id}: Super Admin only (403 otherwise), target must be deactivated (400 otherwise), never self, rechecked inside the transaction. Super Admin accounts are therefore only ever deleted by another Super Admin; the existing rule that an Admin never manages a Super Admin is unchanged|
|R4 what delete does|—|The user row is kept and marked deletedAt (new nullable column User.deletedAt). It is hidden from the list and from get, edit, activate and open-leads (404), can never sign in or be reactivated, and its email is replaced by a placeholder so the address can be reused. Every lead the user still owns, open or closed, moves to the deleting Super Admin with an activity line on each lead naming both people. Existing activity, notes and history keep the deleted user's name. A Permission history row (scope user, action revoke, subject "account deleted", old email and role, number of leads moved) is written in the same transaction. Remaining sessions are removed|
|R5 Users screen|—|"Delete user" shown only to a Super Admin, only on a deactivated user, never on their own row. A confirmation dialog explains the lead move, kept history and released email|

**Not moved by delete:** company ownership and enquiry assignment still named the deleted user. Changed by SPEC-0002-ADD-005 (2026-12-23): they now move too.

**Schema and data.** One additive nullable column, User.deletedAt. initial_create.sql regenerated (verify script AGREE). Dev database backed up to backups/local-dev/dev.local.sqlite.pre-userdelete-20261222, User table rebuilt to the new definition, integrity and foreign-key checks clean.

**Tests.** Security suite rewritten where it encoded the old plain-Admin rule (concurrent and sequential removal of the last plain Admins now succeed while a Super Admin remains; the race protection is still covered at the Super Admin tier). New: delete refuses an active user, delete refused for an Admin actor, full delete case (hidden, email released, lead moved with activity, audit row, no reactivation, second delete 404). Web: Delete user visible only to a Super Admin on a deactivated user, confirmation sends DELETE.

**Rollback.** Remove the route and screen button, restore the admin-only count; the deletedAt column can stay (nullable, unused).

### SPEC-0002-ADD-005 · Deleting a user also moves their companies and enquiries (APPROVED and IMPLEMENTED 2026-12-23)

**Request (owner, 2026-12-23, review "Later" list).** "Everything should be moved to the Super Admin." Before this, deleting a user moved their leads only; companies they owned and enquiries assigned to them kept the deleted user's name.

|Item|Before|After|
|---|---|---|
|R1 companies|Company.ownerId kept the deleted user|Every company the user owns, archived ones included, moves to the deleting Super Admin in the same transaction as the lead move. Each company's version goes up by one and gets a company history row (edit, owner from and to, reason "<name>'s account was deleted.")|
|R2 enquiries|Enquiry.assignedTo kept the deleted user|Every enquiry assigned to the user, open or closed, is assigned to the deleting Super Admin. "Handled by" and "Contacted by" are unchanged because they record who did the work|
|R3 entity check|Refused if a lead was in an entity the Super Admin cannot own records in|The same check now covers the entities of the user's companies and enquiries. If any fails, nothing moves and nothing is deleted|
|R4 record and response|Permission history row with leadsMoved; response {deleted, leadsMoved}|The row also has companiesMoved and enquiriesMoved; the response adds companiesMoved and enquiriesMoved. The Users screen's confirmation and success message name all three|

No schema change, no new route, no new dependency. Files: apps/api/src/routes/users.ts, apps/web/src/api/users.ts, apps/web/src/pages/users-page.tsx and its test, security-tests/entityIsolation.test.ts (2 new cases: full move with history and audit counts; refusal with nothing moved when an entity is out of reach). Not browser-checked by deleting a review user, so the kept test data stays as it is; covered by the security cases.

**Rollback.** Remove the company and enquiry steps from DELETE /api/users/{id}; moved records keep their new owner.

### SPEC-0002-ADD-006 · Users screen redesign (APPROVED by owner 2026-12-23; IMPLEMENTED CHG-000051, not committed)

- Owner: redesign the Users page to match the Companies, Leads and Enquiries screens.
- List: the shared table in a card with search (with clear), role and status filters (fixed width; previously they stretched across the page), match count and Clear Filters. Columns: User (initials, name, email), Role (with an icon), Entities (code chips), Modules ("n of 8"), Status. Whole rows select the user and the chosen row is highlighted. Heading "Users · N"; New User in the page header; Users / Permission History as a segmented control (history for Super Admin only, as before). Phone cards as before, with the same details.
- Side panel, view first (owner review 2026-12-23: the panel showed too much): a header card (initials, name, email, role, status) with a More menu for Reset Password, Deactivate or Activate, Delete User (same rules and dialogs as before). Details shows Name, Email, Role as text; Edit turns it into the form with Save and Cancel. Access shows entity chips, granted modules as icon chips and "n of 8 modules"; Edit Access opens the checkbox tiles, reason and Save Access with Cancel. A module an Admin cannot grant explains why in its tooltip.
- Permission History in the same table, in plain words: When, User (a deleted user shows the email kept in the history), Change ("Granted Reports module", "Removed UAE entity", "Deleted account (Admin)" with a plus, minus or bin icon), By, Reason; filter by user and a change count. No raw before/after values.
- Shared DataTable gains an optional selectedId to highlight a row.
- Same API calls, rules (G1, G2), dialogs and permissions. No API, schema or dependency change.

## Change history

|Change ID|Date / author|Targets and layer|Before → after and reason|Files / evidence|Addendum / approval|Versions / commit|
|---|---|---|---|---|---|---|
|CHG-000001|2026-12-19 / Codex|SPEC-0002 documentation|Initial source inventory for traceability|Four files in this folder|Owner requested setup|Unreleased|
|CHG-000003|2026-12-19 / Codex|SPEC-0002 quality|Register existing test suites|[Checks](../SESSION_HANDOVER.md)|Owner requested quality maintenance|No functional version change|
|CHG-000009|2026-12-22 / Claude|SPEC-0002 documentation (no application code)|Empty → access control design: rules 001-011, open questions 001-004, proposed addendum ADD-001 (delegated permission management)|This file|Owner direction in session; ADD-001 not approved|Unreleased, not committed|
|CHG-000011|2026-12-22 / Claude|SPEC-0002 documentation (no application code, no schema change)|Added ADD-002: reuse assessment of the four existing audit tables, exact PermissionAuditLog definition, triggers, indexes, migration and fingerprint impact, targeted tests; OQ-005 and OQ-006|This file|Approved in principle by owner; definition awaits separate approval|Unreleased, not committed|
|CHG-000012|2026-12-22 / Claude|SPEC-0002 schema (PermissionAuditLog), SQL, startup gate|No table → PermissionAuditLog with append-only and value-check triggers; initial_create.sql regenerated; dev database upgraded|schema.prisma, crm_p0_db_initial_constraints.sql, initial_create.sql, startupDatabaseGate.ts, create_database.sh; dbc01 and dbc03 suites pass|ADD-002 approved by owner 2026-12-22|Unreleased, not committed|
|CHG-000013|2026-12-22 / Claude|SPEC-0002 backend (permissions routes), tests, test config|Super Admin only → delegated model (Admin modules-only with limits), audit rows written, audit read route, 8 tests, vitest fresh config fix|apps/api/src/lib/permissionDelegation.ts, routes/permissions.ts, security-tests/entityIsolation.test.ts, vitest.security.fresh.config.ts; security 189/189|ADD-001 approved by owner 2026-12-22|Unreleased, not committed|
|CHG-000019|2026-12-22 / Claude|SPEC-0002 documentation (no application code, no schema change)|Added ADD-003 proposal: Users and Access screens, three backend tightening gaps (G1-G3), tests and acceptance criteria|This file|Owner chose recommendations; exact revision awaiting approval|Unreleased|
|CHG-000020|2026-12-22 / Claude|SPEC-0002 backend (users routes, userScope, temporaryPassword), frontend (Users screen), tests|Users placeholder → Users and Access screen; Admin role limits and entity scoping tightened; generated one-time temporary passwords|users.ts, userScope.ts, temporaryPassword.ts, api/users.ts, users-page.tsx, router, nav-config, entityIsolation.test.ts, users-page.test.tsx|Owner approved ADD-003 with G1 and G2 decisions 2026-12-22|Committed 44ad4cb|
|CHG-000023|2026-12-22 / Claude|SPEC-0002 schema (User.deletedAt), backend (lastAdmin, requireAuth, users routes), frontend (Users screen, session handling), tests|Plain-Admin-only count → Admin and Super Admin count; no delete → Super Admin deletes deactivated users with leads moved to them; open browsers of deactivated users signed out automatically|schema.prisma, initial_create.sql, lastAdmin.ts, requireAuth.ts, routes/users.ts, web api/users.ts, users-page.tsx, query-client.ts, session-context.tsx, entityIsolation.test.ts, users-page.test.tsx|ADD-004 approved by owner 2026-12-22 ("yes to both, go with your recommendations")|Committed 41f02f9|
|CHG-000035|2026-12-23 / Claude|SPEC-0002 backend (DELETE /api/users/{id}), Users screen, tests|Leads only → leads, companies (archived included) and assigned enquiries move to the deleting Super Admin, with company history, entity check and audit counts|users.ts, api/users.ts, users-page.tsx, users-page.test.tsx, entityIsolation.test.ts; Security 251/251 (4 new), web 141/141 (2 new), API unit 53/53, typechecks, web build and spec check pass|ADD-005 approved by owner 2026-12-23 ("Everything should be moved to the Super Admin"; "yes go ahead with the three changes")|Unreleased|
|CHG-000051|2026-12-23 / Claude|Users screen (SCR-002); shared DataTable|Full-width filters and an always-editable panel → table card with toolbar filters, initials, role icons, entity chips, module counts, highlighted selection; view-first panel with a More menu, Edit per card, access summary; history in plain words with a user filter|users-page.tsx and test (2 new), data-table.tsx (selectedId); view-first panel, More menu, Edit Access and plain-words history after owner UX review; web 179/179, typecheck, web build and spec check pass; lint 13 (at HEAD); browser-checked at 1440, 1024 and 390 px as Super Admin and Review Admin, no data changed|ADD-006 owner request 2026-12-23|Unreleased|
|CHG-000052|2026-12-23 / Claude|Users screen (SCR-002), refactor only|Role and module icon maps moved to components/user-icons.ts so My Profile shows the same icons; no visible change|users-page.tsx, components/user-icons.ts; web 181/181|SPEC-0001-ADD-001 owner request 2026-12-23|Unreleased|
|CHG-000053|2026-12-23 / Claude|PATCH /api/users/{id} (backend)|An admin-set password was trimmed before saving → refused when it starts or ends with whitespace (field password), stored exactly as typed|routes/users.ts, lib/passwordRules.ts; security test (admin-set padded password refused, hash unchanged); Security 279/279|SPEC-0001-ADD-002 owner approval 2026-12-23|Unreleased|
|CHG-000058|2026-12-23 / Claude|Users page layout at tablet widths|At 1024 px the list was squeezed beside the empty panel (Role cut) → list and panel side by side only from 1280 px; below that the list takes the full width, the "Select a user" placeholder is hidden, and choosing a user scrolls to the panel under the list|pages/users-page.tsx; browser-checked at 1024 and 768 px (and 1440 / 390 px regression, 3 roles × 16 pages × 4 widths: no overflow, errors or failed calls), no data changed|Owner request 2026-12-23 ("yes go ahead with all four tablet fixes")|Unreleased|

## Versions and acceptance

|Date|Module|API|Schema|Revision|Changes|Decision / evidence|
|---|---|---|---|---|---|---|

## Pending work

Confirm ownership, history and versions. Review fields, permissions, workflows, tests and dependencies before acceptance. Preserve prior decisions and record superseding revisions here.

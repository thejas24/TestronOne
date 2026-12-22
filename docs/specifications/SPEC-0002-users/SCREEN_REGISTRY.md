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
|SPEC-0002-SCR-002|/users|Placeholder|Review|Review|Pending|

## Backend and API register

|API ID|Method|Path|Handler source|
|---|---|---|---|
|SPEC-0002-API-001|GET|/api/users|apps/api/src/routes/users.ts|
|SPEC-0002-API-002|POST|/api/users|apps/api/src/routes/users.ts|
|SPEC-0002-API-003|GET|/api/users/{id}/open-leads|apps/api/src/routes/users.ts|
|SPEC-0002-API-004|GET|/api/users/{id}|apps/api/src/routes/users.ts|
|SPEC-0002-API-005|PATCH|/api/users/{id}/active|apps/api/src/routes/users.ts|
|SPEC-0002-API-006|PATCH|/api/users/{id}|apps/api/src/routes/users.ts|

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

## Change history

|Change ID|Date / author|Targets and layer|Before → after and reason|Files / evidence|Addendum / approval|Versions / commit|
|---|---|---|---|---|---|---|
|CHG-000001|2026-12-19 / Codex|SPEC-0002 documentation|Initial source inventory for traceability|Four files in this folder|Owner requested setup|Unreleased|
|CHG-000003|2026-12-19 / Codex|SPEC-0002 quality|Register existing test suites|[Checks](../SESSION_HANDOVER.md)|Owner requested quality maintenance|No functional version change|
|CHG-000009|2026-12-22 / Claude|SPEC-0002 documentation (no application code)|Empty → access control design: rules 001-011, open questions 001-004, proposed addendum ADD-001 (delegated permission management)|This file|Owner direction in session; ADD-001 not approved|Unreleased, not committed|
|CHG-000011|2026-12-22 / Claude|SPEC-0002 documentation (no application code, no schema change)|Added ADD-002: reuse assessment of the four existing audit tables, exact PermissionAuditLog definition, triggers, indexes, migration and fingerprint impact, targeted tests; OQ-005 and OQ-006|This file|Approved in principle by owner; definition awaits separate approval|Unreleased, not committed|
|CHG-000012|2026-12-22 / Claude|SPEC-0002 schema (PermissionAuditLog), SQL, startup gate|No table → PermissionAuditLog with append-only and value-check triggers; initial_create.sql regenerated; dev database upgraded|schema.prisma, crm_p0_db_initial_constraints.sql, initial_create.sql, startupDatabaseGate.ts, create_database.sh; dbc01 and dbc03 suites pass|ADD-002 approved by owner 2026-12-22|Unreleased, not committed|
|CHG-000013|2026-12-22 / Claude|SPEC-0002 backend (permissions routes), tests, test config|Super Admin only → delegated model (Admin modules-only with limits), audit rows written, audit read route, 8 tests, vitest fresh config fix|apps/api/src/lib/permissionDelegation.ts, routes/permissions.ts, security-tests/entityIsolation.test.ts, vitest.security.fresh.config.ts; security 189/189|ADD-001 approved by owner 2026-12-22|Unreleased, not committed|

## Versions and acceptance

|Date|Module|API|Schema|Revision|Changes|Decision / evidence|
|---|---|---|---|---|---|---|

## Pending work

Confirm ownership, history and versions. Review fields, permissions, workflows, tests and dependencies before acceptance. Preserve prior decisions and record superseding revisions here.

-- CRM-P0-DB (DB-A01/DB-A03): custom constraints the installed Prisma schema syntax cannot
-- express natively — partial unique indexes, applied after `prisma db push`/the initial
-- creation script, against the exact same target database. Version-controlled here so the
-- initial schema's full constraint set is reproducible, not left as an undocumented manual step.
--
-- Apply with: sqlite3 <target.sqlite> < prisma/sql/crm_p0_db_initial_constraints.sql
-- Verify with: PRAGMA index_list(CompanyAddress); PRAGMA index_list(CompanyContact);
-- Both must be re-applied after any `prisma db push`/schema-sync against a given database file,
-- since that command only manages Prisma-native schema objects.

-- At most one default address per (companyId, purpose) — not a plain unique pair, since
-- "isDefault = false" rows for the same (companyId, purpose) are expected and must NOT collide.
CREATE UNIQUE INDEX IF NOT EXISTS "CompanyAddress_companyId_purpose_default_unique"
  ON "CompanyAddress" ("companyId", "purpose")
  WHERE "isDefault" = true;

-- At most one primary contact per companyId — same partial-constraint shape as above.
CREATE UNIQUE INDEX IF NOT EXISTS "CompanyContact_companyId_primary_unique"
  ON "CompanyContact" ("companyId")
  WHERE "isPrimary" = true;

-- DB-A corrections (independent review item 5): direct Company self-parent rejection.
-- A foreign key alone cannot catch this — by the time SQLite evaluates the FK, the
-- referencing row's own id already exists in the table (same-statement visibility), so even
-- plain self-parenting was not actually blocked at the schema level before this trigger.
-- Covers both INSERT and UPDATE. Longer ancestor cycles (A -> B -> A) are NOT covered — that
-- requires a transactional, multi-row check and is an explicit CRM-P1 acceptance requirement
-- for the Company mutation service, not something a single-row trigger can express.
CREATE TRIGGER IF NOT EXISTS "Company_reject_self_parent_insert"
BEFORE INSERT ON "Company"
WHEN NEW."parentCompanyId" IS NOT NULL AND NEW."parentCompanyId" = NEW."id"
BEGIN
  SELECT RAISE(ABORT, 'Company.parentCompanyId cannot reference its own id (self-parent)');
END;

CREATE TRIGGER IF NOT EXISTS "Company_reject_self_parent_update"
BEFORE UPDATE ON "Company"
WHEN NEW."parentCompanyId" IS NOT NULL AND NEW."parentCompanyId" = NEW."id"
BEGIN
  SELECT RAISE(ABORT, 'Company.parentCompanyId cannot reference its own id (self-parent)');
END;

-- DB-B02: at most one ACTIVE numbering configuration per (entityId, documentType). Prisma's
-- `@@unique` cannot express "unique only among active=true rows" — a deactivated prior version
-- must be allowed to coexist with its replacement, which a plain unique pair would forbid.
CREATE UNIQUE INDEX IF NOT EXISTS "NumberingConfiguration_entity_docType_active_unique"
  ON "NumberingConfiguration" ("entityId", "documentType")
  WHERE "active" = true;

-- DB-B03: at most one GLOBAL MasterList row per (category, code). Prisma's own
-- `@@unique([category, code, entityId])` allows multiple NULL-entityId rows for the same
-- (category, code) — SQL treats NULL as distinct from NULL in a unique index — so the global
-- case needs this explicit partial index; the entity-specific case is already covered by the
-- Prisma-native composite unique (entityId is non-null there, so NULL-distinctness never
-- applies).
CREATE UNIQUE INDEX IF NOT EXISTS "MasterList_global_category_code_unique"
  ON "MasterList" ("category", "code")
  WHERE "entityId" IS NULL;

-- SPEC-0002-ADD-002: PermissionAuditLog is append-only and value-checked at the database level.
-- Same pattern and same stated boundary as NumberingAllocation (DB-C01 §6): this stops ordinary
-- application UPDATE/DELETE/REPLACE and bad values; it cannot stop privileged direct editing of
-- the database file. Prisma cannot express CHECK constraints, so the value lists are triggers.
CREATE TRIGGER IF NOT EXISTS "PermissionAuditLog_reject_update"
BEFORE UPDATE ON "PermissionAuditLog"
BEGIN
  SELECT RAISE(ABORT, 'PermissionAuditLog is append-only: UPDATE is not permitted');
END;

CREATE TRIGGER IF NOT EXISTS "PermissionAuditLog_reject_delete"
BEFORE DELETE ON "PermissionAuditLog"
BEGIN
  SELECT RAISE(ABORT, 'PermissionAuditLog is append-only: DELETE is not permitted');
END;

CREATE TRIGGER IF NOT EXISTS "PermissionAuditLog_reject_replace"
BEFORE INSERT ON "PermissionAuditLog"
WHEN NEW."id" IS NOT NULL AND EXISTS (SELECT 1 FROM "PermissionAuditLog" WHERE "id" = NEW."id")
BEGIN
  SELECT RAISE(ABORT, 'PermissionAuditLog is append-only: REPLACE of an existing row is not permitted');
END;

CREATE TRIGGER IF NOT EXISTS "PermissionAuditLog_check_values"
BEFORE INSERT ON "PermissionAuditLog"
WHEN NEW."scope" NOT IN ('user','role','entity','module','operation','record','field','delegation')
  OR NEW."action" NOT IN ('grant','revoke','change','delegate','undelegate')
BEGIN
  SELECT RAISE(ABORT, 'PermissionAuditLog: invalid scope or action');
END;

-- DB-C01 §6: NumberingAllocation append-only protection, enforced at the database level.
--
-- Before this, the registry was protected only by the ABSENCE of any application
-- update/delete call against it (numberingEngine.ts never issues one) — that is a convention,
-- not a database invariant, and does not survive a future bug, a careless migration script, or
-- direct administrative access that is not itself privileged superuser access. These triggers
-- make an ordinary UPDATE or DELETE against an existing row fail at the SQLite level,
-- regardless of which application code path (or lack of one) attempts it.
--
-- Scope, explicitly: this protects against ordinary application-level UPDATE/DELETE statements.
-- It does NOT and cannot protect against unrestricted privileged database administration (a
-- superuser with filesystem access to the .sqlite file, or `PRAGMA writable_schema` tricks that
-- bypass triggers entirely) — see DB_C01_COMPLETION_REPORT.md for the explicit statement of
-- this boundary. A future controlled-recovery mechanism (if ever required) needs its own
-- explicit, audited, owner-approved procedure — not a runtime environment-variable bypass of
-- this trigger, which this implementation deliberately does not provide.
--
-- Valid INSERT is unaffected (no trigger fires on INSERT). A failed transaction containing an
-- insert into NumberingAllocation rolls back the insert along with everything else in that
-- transaction, exactly like any other table — these triggers only intercept UPDATE/DELETE
-- against a row that already committed.

-- DB-C01 Closure §2: the two triggers above alone do NOT stop `INSERT OR REPLACE` (or an
-- equivalent `REPLACE INTO`/`ON CONFLICT ... DO UPDATE` upsert) against an existing row, because
-- SQLite implements that as an internal DELETE-then-INSERT, and that internal DELETE only fires
-- BEFORE/AFTER DELETE triggers when `PRAGMA recursive_triggers = ON` for the connection — which is
-- OFF by default and is not a setting this project's own connections are guaranteed to set. A
-- BEFORE INSERT trigger has no such dependency: it fires on every ordinary INSERT and on the
-- INSERT half of any REPLACE/upsert, in both recursive_triggers states, before any row is
-- written. It therefore also catches a plain `INSERT OR REPLACE` targeting an existing primary
-- key or an existing (entityId, documentType, reference) identity.
--
-- A brand-new, ordinary insert is unaffected: `NEW."id"` is NULL for an autoincrement insert that
-- does not specify it, and SQL's `NULL = NULL` is never true, so the WHEN clause's `id` branch
-- never matches a fresh row. An explicit, non-colliding id, or a non-colliding
-- entityId/documentType/reference triple, likewise never matches.
CREATE TRIGGER IF NOT EXISTS "NumberingAllocation_reject_replace"
BEFORE INSERT ON "NumberingAllocation"
WHEN EXISTS (
  SELECT 1 FROM "NumberingAllocation"
  WHERE "id" = NEW."id"
     OR ("entityId" = NEW."entityId" AND "documentType" = NEW."documentType" AND "reference" = NEW."reference")
)
BEGIN
  SELECT RAISE(ABORT, 'NumberingAllocation rows cannot be replaced: this id or entityId/documentType/reference already exists');
END;

CREATE TRIGGER IF NOT EXISTS "NumberingAllocation_reject_update"
BEFORE UPDATE ON "NumberingAllocation"
BEGIN
  SELECT RAISE(ABORT, 'NumberingAllocation rows are append-only and cannot be updated');
END;

CREATE TRIGGER IF NOT EXISTS "NumberingAllocation_reject_delete"
BEFORE DELETE ON "NumberingAllocation"
BEGIN
  SELECT RAISE(ABORT, 'NumberingAllocation rows are append-only and cannot be deleted');
END;

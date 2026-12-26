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

-- SPEC-0005-ADD-002 (owner-approved 2026-12-24): quotation module. Same stated boundary as above:
-- these stop ordinary application writes, not privileged direct editing of the database file.

-- RequirementVersion: insert-only snapshot of what the lead held when its requirement froze.
CREATE TRIGGER IF NOT EXISTS "RequirementVersion_reject_update"
BEFORE UPDATE ON "RequirementVersion"
BEGIN
  SELECT RAISE(ABORT, 'RequirementVersion is insert-only: UPDATE is not permitted');
END;

CREATE TRIGGER IF NOT EXISTS "RequirementVersion_reject_delete"
BEFORE DELETE ON "RequirementVersion"
BEGIN
  SELECT RAISE(ABORT, 'RequirementVersion is insert-only: DELETE is not permitted');
END;

CREATE TRIGGER IF NOT EXISTS "RequirementVersion_reject_replace"
BEFORE INSERT ON "RequirementVersion"
WHEN NEW."id" IS NOT NULL AND EXISTS (SELECT 1 FROM "RequirementVersion" WHERE "id" = NEW."id")
BEGIN
  SELECT RAISE(ABORT, 'RequirementVersion is insert-only: REPLACE of an existing row is not permitted');
END;

CREATE TRIGGER IF NOT EXISTS "RequirementVersion_check_values"
BEFORE INSERT ON "RequirementVersion"
WHEN NEW."reason" NOT IN ('quotation_stage','requote')
BEGIN
  SELECT RAISE(ABORT, 'RequirementVersion: invalid reason');
END;

-- Quote: at most one quote per lead that is not cancelled; never deleted; the number, once
-- given, never changes; a cancelled quote is final.
CREATE UNIQUE INDEX IF NOT EXISTS "Quote_one_open_per_lead"
  ON "Quote" ("leadId")
  WHERE "status" <> 'cancelled';

CREATE TRIGGER IF NOT EXISTS "Quote_check_values_insert"
BEFORE INSERT ON "Quote"
WHEN NEW."status" <> 'open' OR NEW."number" IS NOT NULL OR NEW."outcome" IS NOT NULL
BEGIN
  SELECT RAISE(ABORT, 'Quote: a new quote starts open, with no number and no outcome');
END;

CREATE TRIGGER IF NOT EXISTS "Quote_check_values_update"
BEFORE UPDATE ON "Quote"
WHEN NEW."status" NOT IN ('open','won','lost','cancelled')
  OR (NEW."outcome" IS NOT NULL AND NEW."outcome" NOT IN ('approved','declined'))
BEGIN
  SELECT RAISE(ABORT, 'Quote: invalid status or outcome');
END;

CREATE TRIGGER IF NOT EXISTS "Quote_identity_immutable"
BEFORE UPDATE ON "Quote"
WHEN NEW."entityId" IS NOT OLD."entityId" OR NEW."leadId" IS NOT OLD."leadId"
  OR (OLD."number" IS NOT NULL AND NEW."number" IS NOT OLD."number")
BEGIN
  SELECT RAISE(ABORT, 'Quote: the entity, lead and given number never change');
END;

CREATE TRIGGER IF NOT EXISTS "Quote_cancelled_final"
BEFORE UPDATE ON "Quote"
WHEN OLD."status" = 'cancelled'
BEGIN
  SELECT RAISE(ABORT, 'Quote: a cancelled quote cannot be changed');
END;

CREATE TRIGGER IF NOT EXISTS "Quote_reject_delete"
BEFORE DELETE ON "Quote"
BEGIN
  SELECT RAISE(ABORT, 'Quote: DELETE is not permitted (cancel it instead)');
END;

-- QuoteRevision: one open (draft or awaiting approval) revision per quote; new revisions start as
-- drafts; status moves only along the approved flow; issued content never changes afterwards
-- (only issued -> superseded and the sent fields); discarded is final; never deleted.
CREATE UNIQUE INDEX IF NOT EXISTS "QuoteRevision_one_open_per_quote"
  ON "QuoteRevision" ("quoteId")
  WHERE "status" IN ('draft','awaiting_approval');

CREATE TRIGGER IF NOT EXISTS "QuoteRevision_insert_draft"
BEFORE INSERT ON "QuoteRevision"
WHEN NEW."status" <> 'draft'
  OR (NEW."requirementVersionId" IS NOT NULL
      AND (SELECT "leadId" FROM "RequirementVersion" WHERE "id" = NEW."requirementVersionId")
          IS NOT (SELECT "leadId" FROM "Quote" WHERE "id" = NEW."quoteId"))
BEGIN
  SELECT RAISE(ABORT, 'QuoteRevision: a new revision starts as a draft of the same lead''s requirement');
END;

CREATE TRIGGER IF NOT EXISTS "QuoteRevision_status_flow"
BEFORE UPDATE OF "status" ON "QuoteRevision"
WHEN NEW."status" IS NOT OLD."status" AND NOT (
     (OLD."status" = 'draft' AND NEW."status" IN ('awaiting_approval','discarded'))
  OR (OLD."status" = 'awaiting_approval' AND NEW."status" IN ('draft','issued'))
  OR (OLD."status" = 'issued' AND NEW."status" = 'superseded'))
BEGIN
  SELECT RAISE(ABORT, 'QuoteRevision: status change not permitted');
END;

CREATE TRIGGER IF NOT EXISTS "QuoteRevision_requirement_same_lead"
BEFORE UPDATE OF "requirementVersionId" ON "QuoteRevision"
WHEN NEW."requirementVersionId" IS NOT NULL
  AND (SELECT "leadId" FROM "RequirementVersion" WHERE "id" = NEW."requirementVersionId")
      IS NOT (SELECT "leadId" FROM "Quote" WHERE "id" = NEW."quoteId")
BEGIN
  SELECT RAISE(ABORT, 'QuoteRevision: the requirement version must belong to the quote''s lead');
END;

CREATE TRIGGER IF NOT EXISTS "QuoteRevision_issued_frozen"
BEFORE UPDATE ON "QuoteRevision"
WHEN OLD."status" IN ('issued','superseded') AND (
     NEW."entityId" IS NOT OLD."entityId" OR NEW."quoteId" IS NOT OLD."quoteId"
  OR NEW."revision" IS NOT OLD."revision" OR NEW."requirementVersionId" IS NOT OLD."requirementVersionId"
  OR NEW."state" IS NOT OLD."state" OR NEW."wizardStep" IS NOT OLD."wizardStep"
  OR NEW."snapshot" IS NOT OLD."snapshot" OR NEW."masterVersionIds" IS NOT OLD."masterVersionIds"
  OR NEW."currency" IS NOT OLD."currency" OR NEW."placeOfSupply" IS NOT OLD."placeOfSupply"
  OR NEW."subtotalMinor" IS NOT OLD."subtotalMinor" OR NEW."discountMinor" IS NOT OLD."discountMinor"
  OR NEW."chargesMinor" IS NOT OLD."chargesMinor" OR NEW."beforeTaxMinor" IS NOT OLD."beforeTaxMinor"
  OR NEW."taxMinor" IS NOT OLD."taxMinor" OR NEW."totalMinor" IS NOT OLD."totalMinor"
  OR NEW."taxLines" IS NOT OLD."taxLines" OR NEW."validUntil" IS NOT OLD."validUntil"
  OR NEW."requoteCategory" IS NOT OLD."requoteCategory" OR NEW."requoteReason" IS NOT OLD."requoteReason"
  OR NEW."requirementChanged" IS NOT OLD."requirementChanged" OR NEW."customer" IS NOT OLD."customer"
  OR NEW."changeList" IS NOT OLD."changeList" OR NEW."createdById" IS NOT OLD."createdById"
  OR NEW."createdAt" IS NOT OLD."createdAt" OR NEW."submittedById" IS NOT OLD."submittedById"
  OR NEW."submittedAt" IS NOT OLD."submittedAt" OR NEW."approvedById" IS NOT OLD."approvedById"
  OR NEW."approvedAt" IS NOT OLD."approvedAt" OR NEW."returnedById" IS NOT OLD."returnedById"
  OR NEW."returnedAt" IS NOT OLD."returnedAt" OR NEW."returnComment" IS NOT OLD."returnComment"
  OR NEW."discardedById" IS NOT OLD."discardedById" OR NEW."discardedAt" IS NOT OLD."discardedAt"
  OR NEW."discardReason" IS NOT OLD."discardReason" OR NEW."lockVersion" IS NOT OLD."lockVersion")
BEGIN
  SELECT RAISE(ABORT, 'QuoteRevision: an issued revision cannot be changed');
END;

CREATE TRIGGER IF NOT EXISTS "QuoteRevision_discarded_final"
BEFORE UPDATE ON "QuoteRevision"
WHEN OLD."status" = 'discarded'
BEGIN
  SELECT RAISE(ABORT, 'QuoteRevision: a discarded revision cannot be changed');
END;

CREATE TRIGGER IF NOT EXISTS "QuoteRevision_reject_delete"
BEFORE DELETE ON "QuoteRevision"
BEGIN
  SELECT RAISE(ABORT, 'QuoteRevision: DELETE is not permitted');
END;

-- QuoteLine and QuoteEvent: insert-only.
CREATE TRIGGER IF NOT EXISTS "QuoteLine_reject_update"
BEFORE UPDATE ON "QuoteLine"
BEGIN
  SELECT RAISE(ABORT, 'QuoteLine is insert-only: UPDATE is not permitted');
END;

CREATE TRIGGER IF NOT EXISTS "QuoteLine_reject_delete"
BEFORE DELETE ON "QuoteLine"
BEGIN
  SELECT RAISE(ABORT, 'QuoteLine is insert-only: DELETE is not permitted');
END;

CREATE TRIGGER IF NOT EXISTS "QuoteLine_reject_replace"
BEFORE INSERT ON "QuoteLine"
WHEN NEW."id" IS NOT NULL AND EXISTS (SELECT 1 FROM "QuoteLine" WHERE "id" = NEW."id")
BEGIN
  SELECT RAISE(ABORT, 'QuoteLine is insert-only: REPLACE of an existing row is not permitted');
END;

CREATE TRIGGER IF NOT EXISTS "QuoteEvent_reject_update"
BEFORE UPDATE ON "QuoteEvent"
BEGIN
  SELECT RAISE(ABORT, 'QuoteEvent is insert-only: UPDATE is not permitted');
END;

CREATE TRIGGER IF NOT EXISTS "QuoteEvent_reject_delete"
BEFORE DELETE ON "QuoteEvent"
BEGIN
  SELECT RAISE(ABORT, 'QuoteEvent is insert-only: DELETE is not permitted');
END;

CREATE TRIGGER IF NOT EXISTS "QuoteEvent_reject_replace"
BEFORE INSERT ON "QuoteEvent"
WHEN NEW."id" IS NOT NULL AND EXISTS (SELECT 1 FROM "QuoteEvent" WHERE "id" = NEW."id")
BEGIN
  SELECT RAISE(ABORT, 'QuoteEvent is insert-only: REPLACE of an existing row is not permitted');
END;

-- QuoteMasterVersion: insert-only and value-checked (an edit inserts the next version).
CREATE TRIGGER IF NOT EXISTS "QuoteMasterVersion_reject_update"
BEFORE UPDATE ON "QuoteMasterVersion"
BEGIN
  SELECT RAISE(ABORT, 'QuoteMasterVersion is insert-only: UPDATE is not permitted');
END;

CREATE TRIGGER IF NOT EXISTS "QuoteMasterVersion_reject_delete"
BEFORE DELETE ON "QuoteMasterVersion"
BEGIN
  SELECT RAISE(ABORT, 'QuoteMasterVersion is insert-only: DELETE is not permitted');
END;

CREATE TRIGGER IF NOT EXISTS "QuoteMasterVersion_reject_replace"
BEFORE INSERT ON "QuoteMasterVersion"
WHEN NEW."id" IS NOT NULL AND EXISTS (SELECT 1 FROM "QuoteMasterVersion" WHERE "id" = NEW."id")
BEGIN
  SELECT RAISE(ABORT, 'QuoteMasterVersion is insert-only: REPLACE of an existing row is not permitted');
END;

CREATE TRIGGER IF NOT EXISTS "QuoteMasterVersion_check_values"
BEFORE INSERT ON "QuoteMasterVersion"
WHEN NEW."status" NOT IN ('unconfirmed','confirmed')
  OR NEW."kind" NOT IN ('company','bank','signatories','machine_models','component_makes','clauses','tax','rules','charges','materials','incoterms')
BEGIN
  SELECT RAISE(ABORT, 'QuoteMasterVersion: invalid kind or status');
END;

-- LeadDocument: an issued quotation PDF (documentType 'quotation') is linked to its own lead's
-- quote and revision, carries its SHA-256, and is never deleted, renamed or re-pointed; no other
-- document can be turned into one or carry quote links.
CREATE TRIGGER IF NOT EXISTS "LeadDocument_quotation_insert_check"
BEFORE INSERT ON "LeadDocument"
WHEN (NEW."documentType" = 'quotation' AND (
        NEW."quoteId" IS NULL OR NEW."quoteRevisionId" IS NULL OR NEW."sha256" IS NULL
     OR (SELECT "leadId" FROM "Quote" WHERE "id" = NEW."quoteId") IS NOT NEW."leadId"
     OR (SELECT "quoteId" FROM "QuoteRevision" WHERE "id" = NEW."quoteRevisionId") IS NOT NEW."quoteId"))
  OR (NEW."documentType" IS NOT 'quotation' AND (NEW."quoteId" IS NOT NULL OR NEW."quoteRevisionId" IS NOT NULL))
BEGIN
  SELECT RAISE(ABORT, 'LeadDocument: a quotation file must belong to its own lead''s quote revision');
END;

CREATE TRIGGER IF NOT EXISTS "LeadDocument_quotation_reject_update"
BEFORE UPDATE ON "LeadDocument"
WHEN (OLD."documentType" = 'quotation' AND (
        NEW."leadId" IS NOT OLD."leadId" OR NEW."uploadedBy" IS NOT OLD."uploadedBy"
     OR NEW."originalName" IS NOT OLD."originalName" OR NEW."storedName" IS NOT OLD."storedName"
     OR NEW."path" IS NOT OLD."path" OR NEW."mimeType" IS NOT OLD."mimeType"
     OR NEW."size" IS NOT OLD."size" OR NEW."documentType" IS NOT OLD."documentType"
     OR NEW."quotationRevision" IS NOT OLD."quotationRevision" OR NEW."createdAt" IS NOT OLD."createdAt"
     OR NEW."quoteId" IS NOT OLD."quoteId" OR NEW."quoteRevisionId" IS NOT OLD."quoteRevisionId"
     OR NEW."sha256" IS NOT OLD."sha256"))
  OR (OLD."documentType" IS NOT 'quotation' AND (NEW."documentType" = 'quotation'
     OR NEW."quoteId" IS NOT NULL OR NEW."quoteRevisionId" IS NOT NULL))
BEGIN
  SELECT RAISE(ABORT, 'LeadDocument: a quotation file cannot be renamed or changed');
END;

CREATE TRIGGER IF NOT EXISTS "LeadDocument_quotation_reject_delete"
BEFORE DELETE ON "LeadDocument"
WHEN OLD."documentType" = 'quotation'
BEGIN
  SELECT RAISE(ABORT, 'LeadDocument: a quotation file cannot be deleted');
END;

-- SPEC-0012-ADD-002: product cost and price history is insert-only.
CREATE TRIGGER IF NOT EXISTS "ProductCostAudit_reject_update"
BEFORE UPDATE ON "ProductCostAudit"
BEGIN
  SELECT RAISE(ABORT, 'ProductCostAudit is insert-only: UPDATE is not permitted');
END;

CREATE TRIGGER IF NOT EXISTS "ProductCostAudit_reject_delete"
BEFORE DELETE ON "ProductCostAudit"
BEGIN
  SELECT RAISE(ABORT, 'ProductCostAudit is insert-only: DELETE is not permitted');
END;

CREATE TRIGGER IF NOT EXISTS "ProductCostAudit_reject_replace"
BEFORE INSERT ON "ProductCostAudit"
WHEN NEW."id" IS NOT NULL AND EXISTS (SELECT 1 FROM "ProductCostAudit" WHERE "id" = NEW."id")
BEGIN
  SELECT RAISE(ABORT, 'ProductCostAudit is insert-only: REPLACE of an existing row is not permitted');
END;

-- SPEC-0012-ADD-002: product fields are never deleted (made inactive), and a key never changes.
CREATE TRIGGER IF NOT EXISTS "ProductFieldDefinition_reject_delete"
BEFORE DELETE ON "ProductFieldDefinition"
BEGIN
  SELECT RAISE(ABORT, 'ProductFieldDefinition: a field is made inactive, never deleted');
END;

CREATE TRIGGER IF NOT EXISTS "ProductFieldDefinition_key_fixed"
BEFORE UPDATE ON "ProductFieldDefinition"
WHEN NEW."key" IS NOT OLD."key" OR NEW."entityId" IS NOT OLD."entityId" OR NEW."type" IS NOT OLD."type"
BEGIN
  SELECT RAISE(ABORT, 'ProductFieldDefinition: the key, entity and type of a field cannot change');
END;

-- SPEC-0005-ADD-003: a revision's costing is written when it is submitted, removed only while the
-- revision is a draft or waiting for approval (to be written again), and never changed.
CREATE TRIGGER IF NOT EXISTS "QuoteRevisionCosting_insert_check"
BEFORE INSERT ON "QuoteRevisionCosting"
WHEN (SELECT "status" FROM "QuoteRevision" WHERE "id" = NEW."quoteRevisionId") IS NOT 'awaiting_approval'
  OR (SELECT "entityId" FROM "QuoteRevision" WHERE "id" = NEW."quoteRevisionId") IS NOT NEW."entityId"
BEGIN
  SELECT RAISE(ABORT, 'QuoteRevisionCosting: costing is frozen only when a revision is submitted');
END;

CREATE TRIGGER IF NOT EXISTS "QuoteRevisionCosting_reject_update"
BEFORE UPDATE ON "QuoteRevisionCosting"
BEGIN
  SELECT RAISE(ABORT, 'QuoteRevisionCosting: frozen costing cannot be changed');
END;

CREATE TRIGGER IF NOT EXISTS "QuoteRevisionCosting_delete_check"
BEFORE DELETE ON "QuoteRevisionCosting"
WHEN (SELECT "status" FROM "QuoteRevision" WHERE "id" = OLD."quoteRevisionId") NOT IN ('draft', 'awaiting_approval')
BEGIN
  SELECT RAISE(ABORT, 'QuoteRevisionCosting: the costing of an issued revision cannot be removed');
END;

-- SPEC-0012-ADD-003: machine models are deactivated, never deleted; their history is insert-only;
-- a BOM line belongs to its model's entity and may only point at a product of that entity.
CREATE TRIGGER IF NOT EXISTS "MachineModel_reject_delete"
BEFORE DELETE ON "MachineModel"
BEGIN
  SELECT RAISE(ABORT, 'MachineModel: a model is made inactive, never deleted');
END;

CREATE TRIGGER IF NOT EXISTS "MachineModel_entity_fixed"
BEFORE UPDATE ON "MachineModel"
WHEN NEW."entityId" IS NOT OLD."entityId"
BEGIN
  SELECT RAISE(ABORT, 'MachineModel: the entity of a model cannot change');
END;

CREATE TRIGGER IF NOT EXISTS "MachineModelLine_entity_insert"
BEFORE INSERT ON "MachineModelLine"
WHEN (SELECT "entityId" FROM "MachineModel" WHERE "id" = NEW."modelId") IS NOT NEW."entityId"
  OR (NEW."productId" IS NOT NULL AND (SELECT "entityId" FROM "Product" WHERE "id" = NEW."productId") IS NOT NEW."entityId")
BEGIN
  SELECT RAISE(ABORT, 'MachineModelLine: the model and the product must belong to the same entity');
END;

CREATE TRIGGER IF NOT EXISTS "MachineModelLine_entity_update"
BEFORE UPDATE ON "MachineModelLine"
WHEN (SELECT "entityId" FROM "MachineModel" WHERE "id" = NEW."modelId") IS NOT NEW."entityId"
  OR (NEW."productId" IS NOT NULL AND (SELECT "entityId" FROM "Product" WHERE "id" = NEW."productId") IS NOT NEW."entityId")
BEGIN
  SELECT RAISE(ABORT, 'MachineModelLine: the model and the product must belong to the same entity');
END;

CREATE TRIGGER IF NOT EXISTS "MachineModelAudit_reject_update"
BEFORE UPDATE ON "MachineModelAudit"
BEGIN
  SELECT RAISE(ABORT, 'MachineModelAudit is insert-only: UPDATE is not permitted');
END;

CREATE TRIGGER IF NOT EXISTS "MachineModelAudit_reject_delete"
BEFORE DELETE ON "MachineModelAudit"
BEGIN
  SELECT RAISE(ABORT, 'MachineModelAudit is insert-only: DELETE is not permitted');
END;

CREATE TRIGGER IF NOT EXISTS "MachineModelAudit_reject_replace"
BEFORE INSERT ON "MachineModelAudit"
WHEN NEW."id" IS NOT NULL AND EXISTS (SELECT 1 FROM "MachineModelAudit" WHERE "id" = NEW."id")
BEGIN
  SELECT RAISE(ABORT, 'MachineModelAudit is insert-only: REPLACE of an existing row is not permitted');
END;

-- SPEC-0019-ADD-006: exchange rates are made inactive, never deleted; their entity and currency
-- never change; their history is insert-only.
CREATE TRIGGER IF NOT EXISTS "ExchangeRate_reject_delete"
BEFORE DELETE ON "ExchangeRate"
BEGIN
  SELECT RAISE(ABORT, 'ExchangeRate: a rate is made inactive, never deleted');
END;

CREATE TRIGGER IF NOT EXISTS "ExchangeRate_key_fixed"
BEFORE UPDATE ON "ExchangeRate"
WHEN NEW."entityId" IS NOT OLD."entityId" OR NEW."currency" IS NOT OLD."currency"
BEGIN
  SELECT RAISE(ABORT, 'ExchangeRate: the entity and currency of a rate cannot change');
END;

CREATE TRIGGER IF NOT EXISTS "ExchangeRateAudit_reject_update"
BEFORE UPDATE ON "ExchangeRateAudit"
BEGIN
  SELECT RAISE(ABORT, 'ExchangeRateAudit is insert-only: UPDATE is not permitted');
END;

CREATE TRIGGER IF NOT EXISTS "ExchangeRateAudit_reject_delete"
BEFORE DELETE ON "ExchangeRateAudit"
BEGIN
  SELECT RAISE(ABORT, 'ExchangeRateAudit is insert-only: DELETE is not permitted');
END;

CREATE TRIGGER IF NOT EXISTS "ExchangeRateAudit_reject_replace"
BEFORE INSERT ON "ExchangeRateAudit"
WHEN NEW."id" IS NOT NULL AND EXISTS (SELECT 1 FROM "ExchangeRateAudit" WHERE "id" = NEW."id")
BEGIN
  SELECT RAISE(ABORT, 'ExchangeRateAudit is insert-only: REPLACE of an existing row is not permitted');
END;

-- A history row belongs to the same entity, and records the same currency, as its rate.
CREATE TRIGGER IF NOT EXISTS "ExchangeRateAudit_matches_rate"
BEFORE INSERT ON "ExchangeRateAudit"
WHEN NOT EXISTS (SELECT 1 FROM "ExchangeRate" WHERE "id" = NEW."exchangeRateId" AND "entityId" = NEW."entityId" AND "currency" = NEW."currency")
BEGIN
  SELECT RAISE(ABORT, 'ExchangeRateAudit: the entity and currency must match the rate');
END;

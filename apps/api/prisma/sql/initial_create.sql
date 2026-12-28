-- DB-C01: authoritative initial creation SQL for a brand-new, empty Testron ONE database.
-- GENERATED FILE — do not hand-edit. Regenerate with prisma/sql/generate_initial_create_sql.sh
-- whenever schema.prisma or crm_p0_db_initial_constraints.sql changes, then review the diff
-- before committing. Source of truth order: schema.prisma (native tables/indexes/FKs) +
-- crm_p0_db_initial_constraints.sql (partial indexes + triggers Prisma cannot express) +
-- numbering_allocation_immutability.sql (append-only protection, DB-C01 §6).
--
-- Generated: 2026-12-28T03:17:34Z from Prisma 6.19.3.

-- CreateTable
CREATE TABLE "Session" (
    "sid" TEXT NOT NULL PRIMARY KEY,
    "data" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Entity" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "legalName" TEXT NOT NULL DEFAULT '',
    "address" TEXT NOT NULL DEFAULT '',
    "tradeLicense" TEXT NOT NULL DEFAULT '',
    "trn" TEXT NOT NULL DEFAULT '',
    "trnLabel" TEXT NOT NULL DEFAULT 'TRN',
    "website" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL DEFAULT '',
    "phone" TEXT NOT NULL DEFAULT '',
    "standardTermsText" TEXT NOT NULL DEFAULT '',
    "bankDetailsText" TEXT NOT NULL DEFAULT '',
    "isFallback" BOOLEAN NOT NULL DEFAULT false
);

-- CreateTable
CREATE TABLE "EntityConfiguration" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "entityId" INTEGER NOT NULL,
    "baseCurrency" TEXT,
    "timezone" TEXT,
    "financialYearStartMonth" INTEGER,
    "defaultPaymentTerms" TEXT NOT NULL DEFAULT '',
    "defaultDeliveryTerms" TEXT NOT NULL DEFAULT '',
    "defaultWarrantyTerms" TEXT NOT NULL DEFAULT '',
    "documentBrandingTemplateRef" TEXT NOT NULL DEFAULT '',
    "extendedSettingsVersion" INTEGER NOT NULL DEFAULT 1,
    "extendedSettingsJson" JSONB,
    "ownerConfiguredAt" DATETIME,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "EntityConfiguration_entityId_fkey" FOREIGN KEY ("entityId") REFERENCES "Entity" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "EntityConfigurationAuditLog" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "configId" INTEGER NOT NULL,
    "editedBy" INTEGER NOT NULL,
    "editKind" TEXT NOT NULL,
    "changes" JSONB NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EntityConfigurationAuditLog_configId_fkey" FOREIGN KEY ("configId") REFERENCES "EntityConfiguration" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "NumberingConfiguration" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "entityId" INTEGER NOT NULL,
    "documentType" TEXT NOT NULL,
    "prefix" TEXT NOT NULL,
    "suffix" TEXT NOT NULL DEFAULT '',
    "padding" INTEGER NOT NULL DEFAULT 6,
    "periodType" TEXT NOT NULL DEFAULT 'none',
    "resetPolicy" TEXT NOT NULL DEFAULT 'never',
    "version" INTEGER NOT NULL DEFAULT 1,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdBy" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "NumberingConfiguration_entityId_fkey" FOREIGN KEY ("entityId") REFERENCES "Entity" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "NumberingAllocation" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "entityId" INTEGER NOT NULL,
    "documentType" TEXT NOT NULL,
    "periodKey" TEXT NOT NULL DEFAULT '',
    "reference" TEXT NOT NULL,
    "sequenceValue" INTEGER NOT NULL,
    "configId" INTEGER NOT NULL,
    "allocatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "NumberingAllocation_entityId_fkey" FOREIGN KEY ("entityId") REFERENCES "Entity" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "NumberingAllocation_entityId_documentType_configId_fkey" FOREIGN KEY ("entityId", "documentType", "configId") REFERENCES "NumberingConfiguration" ("entityId", "documentType", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "NumberingSequenceState" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "entityId" INTEGER NOT NULL,
    "documentType" TEXT NOT NULL,
    "periodKey" TEXT NOT NULL DEFAULT '',
    "currentValue" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "NumberingSequenceState_entityId_fkey" FOREIGN KEY ("entityId") REFERENCES "Entity" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MasterList" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "category" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "entityId" INTEGER,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "metadata" JSONB,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "MasterList_entityId_fkey" FOREIGN KEY ("entityId") REFERENCES "Entity" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MasterListAuditLog" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "masterListId" INTEGER NOT NULL,
    "actorId" INTEGER NOT NULL,
    "action" TEXT NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MasterListAuditLog_masterListId_fkey" FOREIGN KEY ("masterListId") REFERENCES "MasterList" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "MasterListAuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RequirementCategory" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true
);

-- CreateTable
CREATE TABLE "RequirementSubcategory" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "categoryId" INTEGER NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "RequirementSubcategory_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "RequirementCategory" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "QuestionnaireMapping" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "formCode" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "categoryId" INTEGER NOT NULL,
    "subcategoryId" INTEGER,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "QuestionnaireMapping_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "RequirementCategory" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "QuestionnaireMapping_categoryId_subcategoryId_fkey" FOREIGN KEY ("categoryId", "subcategoryId") REFERENCES "RequirementSubcategory" ("categoryId", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "EntityCountry" (
    "entityId" INTEGER NOT NULL,
    "country" TEXT NOT NULL,

    PRIMARY KEY ("entityId", "country"),
    CONSTRAINT "EntityCountry_entityId_fkey" FOREIGN KEY ("entityId") REFERENCES "Entity" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "UserEntityAccess" (
    "userId" INTEGER NOT NULL,
    "entityId" INTEGER NOT NULL,

    PRIMARY KEY ("userId", "entityId"),
    CONSTRAINT "UserEntityAccess_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "UserEntityAccess_entityId_fkey" FOREIGN KEY ("entityId") REFERENCES "Entity" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "UserModuleGrant" (
    "userId" INTEGER NOT NULL,
    "module" TEXT NOT NULL,
    CONSTRAINT "UserModuleGrant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "User" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "jobTitle" TEXT NOT NULL DEFAULT '',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "mustChangePassword" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "deletedAt" DATETIME
);

-- CreateTable
CREATE TABLE "PermissionAuditLog" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "occurredAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actorUserId" INTEGER NOT NULL,
    "targetUserId" INTEGER,
    "entityId" INTEGER,
    "scope" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "previousValue" JSONB,
    "newValue" JSONB,
    "reason" TEXT,
    CONSTRAINT "PermissionAuditLog_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PermissionAuditLog_targetUserId_fkey" FOREIGN KEY ("targetUserId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PermissionAuditLog_entityId_fkey" FOREIGN KEY ("entityId") REFERENCES "Entity" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AdministratorProvisioningAuditLog" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "editedBy" INTEGER NOT NULL,
    "editKind" TEXT NOT NULL,
    "changes" JSONB NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AdministratorProvisioningAuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Company" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "entityId" INTEGER NOT NULL,
    "reference" TEXT NOT NULL,
    "legalName" TEXT NOT NULL,
    "tradingName" TEXT NOT NULL DEFAULT '',
    "normalizedName" TEXT NOT NULL,
    "industry" TEXT NOT NULL DEFAULT '',
    "country" TEXT NOT NULL DEFAULT '',
    "website" TEXT NOT NULL DEFAULT '',
    "phone" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL DEFAULT '',
    "classification" TEXT NOT NULL DEFAULT 'prospect',
    "ownerId" INTEGER NOT NULL,
    "parentCompanyId" INTEGER,
    "archivedAt" DATETIME,
    "archivedBy" INTEGER,
    "archiveReason" TEXT,
    "createdBy" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedBy" INTEGER,
    "updatedAt" DATETIME NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    CONSTRAINT "Company_entityId_fkey" FOREIGN KEY ("entityId") REFERENCES "Entity" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Company_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Company_entityId_parentCompanyId_fkey" FOREIGN KEY ("entityId", "parentCompanyId") REFERENCES "Company" ("entityId", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CompanyAddress" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "companyId" INTEGER NOT NULL,
    "purpose" TEXT NOT NULL,
    "line1" TEXT NOT NULL DEFAULT '',
    "line2" TEXT NOT NULL DEFAULT '',
    "city" TEXT NOT NULL DEFAULT '',
    "state" TEXT NOT NULL DEFAULT '',
    "country" TEXT NOT NULL DEFAULT '',
    "postalCode" TEXT NOT NULL DEFAULT '',
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CompanyAddress_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CompanyFacility" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "companyId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "line1" TEXT NOT NULL DEFAULT '',
    "line2" TEXT NOT NULL DEFAULT '',
    "city" TEXT NOT NULL DEFAULT '',
    "state" TEXT NOT NULL DEFAULT '',
    "country" TEXT NOT NULL DEFAULT '',
    "postalCode" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CompanyFacility_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CompanyContact" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "companyId" INTEGER NOT NULL,
    "facilityId" INTEGER,
    "name" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT '',
    "department" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL DEFAULT '',
    "phone" TEXT NOT NULL DEFAULT '',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CompanyContact_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CompanyContact_companyId_facilityId_fkey" FOREIGN KEY ("companyId", "facilityId") REFERENCES "CompanyFacility" ("companyId", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CompanyTaxRegistration" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "companyId" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "country" TEXT NOT NULL DEFAULT '',
    "jurisdiction" TEXT NOT NULL DEFAULT '',
    "issuedAt" DATETIME,
    "expiresAt" DATETIME,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "verifiedAt" DATETIME,
    "verifiedBy" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CompanyTaxRegistration_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CompanyComplianceDocument" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "companyId" INTEGER NOT NULL,
    "registrationId" INTEGER,
    "originalName" TEXT NOT NULL,
    "storedName" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "uploadedBy" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CompanyComplianceDocument_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CompanyComplianceDocument_companyId_registrationId_fkey" FOREIGN KEY ("companyId", "registrationId") REFERENCES "CompanyTaxRegistration" ("companyId", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CompanyAuditLog" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "companyId" INTEGER NOT NULL,
    "editedBy" INTEGER NOT NULL,
    "editKind" TEXT NOT NULL,
    "changes" JSONB NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CompanyAuditLog_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Enquiry" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "entityId" INTEGER NOT NULL,
    "companyId" INTEGER,
    "sourceName" TEXT NOT NULL DEFAULT '',
    "sourceCompanyName" TEXT NOT NULL DEFAULT '',
    "sourceEmail" TEXT NOT NULL DEFAULT '',
    "sourcePhone" TEXT NOT NULL DEFAULT '',
    "sourceCountry" TEXT NOT NULL DEFAULT '',
    "rawPayload" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'new',
    "qualifiedLeadId" INTEGER,
    "submittedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "handledBy" INTEGER,
    "handledAt" DATETIME,
    "closeReason" TEXT,
    "assignedTo" INTEGER,
    "contactedAt" DATETIME,
    "contactedBy" INTEGER,
    "contactNote" TEXT,
    CONSTRAINT "Enquiry_entityId_fkey" FOREIGN KEY ("entityId") REFERENCES "Entity" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Enquiry_entityId_companyId_fkey" FOREIGN KEY ("entityId", "companyId") REFERENCES "Company" ("entityId", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Enquiry_entityId_qualifiedLeadId_fkey" FOREIGN KEY ("entityId", "qualifiedLeadId") REFERENCES "Lead" ("entityId", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Enquiry_handledBy_fkey" FOREIGN KEY ("handledBy") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Enquiry_assignedTo_fkey" FOREIGN KEY ("assignedTo") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Enquiry_contactedBy_fkey" FOREIGN KEY ("contactedBy") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Lead" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "entityId" INTEGER NOT NULL,
    "companyId" INTEGER NOT NULL,
    "leadNumber" TEXT NOT NULL,
    "customerName" TEXT NOT NULL,
    "companyName" TEXT NOT NULL,
    "companyAddress" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "contactPerson" TEXT NOT NULL,
    "contactPersonDesignation" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "website" TEXT NOT NULL,
    "industryType" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'new',
    "ownerId" INTEGER NOT NULL,
    "notes" TEXT,
    "nextFollowUpAt" DATETIME,
    "followUpTimezone" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "openedAt" DATETIME,
    "lostReason" TEXT,
    "lostReasonNotes" TEXT,
    "wonAt" DATETIME,
    "lostAt" DATETIME,
    "requirementTypes" TEXT NOT NULL DEFAULT '[]',
    "source" TEXT NOT NULL DEFAULT '',
    "dealValueMinor" BIGINT,
    "dealCurrency" TEXT,
    "dealValueBaseMinor" BIGINT,
    CONSTRAINT "Lead_entityId_fkey" FOREIGN KEY ("entityId") REFERENCES "Entity" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Lead_entityId_companyId_fkey" FOREIGN KEY ("entityId", "companyId") REFERENCES "Company" ("entityId", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Lead_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "LeadRequirementRequest" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "entityId" INTEGER NOT NULL,
    "leadId" INTEGER NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'sent',
    "answers" JSONB NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "createdBy" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "firstOpenedAt" DATETIME,
    "submittedAt" DATETIME,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "LeadRequirementRequest_entityId_fkey" FOREIGN KEY ("entityId") REFERENCES "Entity" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "LeadRequirementRequest_entityId_leadId_fkey" FOREIGN KEY ("entityId", "leadId") REFERENCES "Lead" ("entityId", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "LeadRequirementRequest_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "NumberSequence" (
    "key" TEXT NOT NULL PRIMARY KEY,
    "value" INTEGER NOT NULL DEFAULT 0
);

-- CreateTable
CREATE TABLE "LeadOpen" (
    "leadId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "openedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY ("leadId", "userId"),
    CONSTRAINT "LeadOpen_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "LeadOpen_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Activity" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "leadId" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "createdBy" INTEGER NOT NULL,
    "editedAt" DATETIME,
    "editedBy" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Activity_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Activity_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Activity_editedBy_fkey" FOREIGN KEY ("editedBy") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "LeadDocument" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "leadId" INTEGER NOT NULL,
    "uploadedBy" INTEGER NOT NULL,
    "originalName" TEXT NOT NULL,
    "storedName" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "documentType" TEXT NOT NULL DEFAULT 'quote',
    "quotationRevision" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "description" TEXT NOT NULL DEFAULT '',
    "quoteId" INTEGER,
    "quoteRevisionId" INTEGER,
    "sha256" TEXT,
    CONSTRAINT "LeadDocument_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "LeadDocument_uploadedBy_fkey" FOREIGN KEY ("uploadedBy") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "LeadDocument_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "Quote" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "LeadDocument_quoteRevisionId_fkey" FOREIGN KEY ("quoteRevisionId") REFERENCES "QuoteRevision" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Product" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "entityId" INTEGER NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "material" TEXT NOT NULL DEFAULT '',
    "hsnCode" TEXT NOT NULL DEFAULT '',
    "unit" TEXT NOT NULL DEFAULT 'pcs',
    "prices" JSONB NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'in_house',
    "makeCode" TEXT NOT NULL DEFAULT '',
    "model" TEXT NOT NULL DEFAULT '',
    "category" TEXT NOT NULL DEFAULT '',
    "assembly" TEXT NOT NULL DEFAULT '',
    "costs" JSONB NOT NULL,
    "customValues" JSONB NOT NULL,
    "confirmed" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "Product_entityId_fkey" FOREIGN KEY ("entityId") REFERENCES "Entity" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ProductFieldDefinition" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "entityId" INTEGER NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "options" JSONB NOT NULL,
    "required" BOOLEAN NOT NULL DEFAULT false,
    "showInWizard" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ProductFieldDefinition_entityId_fkey" FOREIGN KEY ("entityId") REFERENCES "Entity" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ProductCostAudit" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "entityId" INTEGER NOT NULL,
    "productId" INTEGER NOT NULL,
    "changedById" INTEGER NOT NULL,
    "costsBefore" JSONB NOT NULL,
    "costsAfter" JSONB NOT NULL,
    "pricesBefore" JSONB NOT NULL,
    "pricesAfter" JSONB NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProductCostAudit_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ProductCostAudit_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MachineModel" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "entityId" INTEGER NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "industryCodes" JSONB NOT NULL,
    "summary" TEXT NOT NULL DEFAULT '',
    "spec" TEXT NOT NULL DEFAULT '',
    "confirmed" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updatedById" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "MachineModel_entityId_fkey" FOREIGN KEY ("entityId") REFERENCES "Entity" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "MachineModel_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MachineModelLine" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "entityId" INTEGER NOT NULL,
    "modelId" INTEGER NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "grp" TEXT NOT NULL DEFAULT '',
    "productId" INTEGER,
    "item" TEXT NOT NULL,
    "spec" TEXT NOT NULL DEFAULT '',
    "qty" TEXT NOT NULL DEFAULT '1',
    "unit" TEXT NOT NULL DEFAULT 'no.',
    "optional" BOOLEAN NOT NULL DEFAULT false,
    "note" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "MachineModelLine_modelId_fkey" FOREIGN KEY ("modelId") REFERENCES "MachineModel" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "MachineModelLine_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MachineModelAudit" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "entityId" INTEGER NOT NULL,
    "modelId" INTEGER NOT NULL,
    "version" INTEGER NOT NULL,
    "action" TEXT NOT NULL,
    "changedById" INTEGER NOT NULL,
    "before" JSONB NOT NULL,
    "after" JSONB NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MachineModelAudit_modelId_fkey" FOREIGN KEY ("modelId") REFERENCES "MachineModel" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "MachineModelAudit_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "EditAuditLog" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "leadId" INTEGER NOT NULL,
    "activityId" INTEGER,
    "editedBy" INTEGER NOT NULL,
    "editKind" TEXT NOT NULL,
    "changes" JSONB NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EditAuditLog_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "EditAuditLog_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "Activity" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "EditAuditLog_editedBy_fkey" FOREIGN KEY ("editedBy") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Quotation" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "leadId" INTEGER NOT NULL,
    "quotationNumber" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "incoterms" TEXT NOT NULL,
    "validityDays" INTEGER NOT NULL,
    "paymentTerms" TEXT NOT NULL,
    "deliveryTerms" TEXT NOT NULL,
    "warrantyTerms" TEXT NOT NULL,
    "packingTerms" TEXT NOT NULL,
    "inspectionTerms" TEXT NOT NULL,
    "originCountry" TEXT NOT NULL,
    "documentContent" JSONB NOT NULL,
    "commercialSummaryText" TEXT NOT NULL DEFAULT '',
    "commercialOfferNote" TEXT NOT NULL DEFAULT '',
    "issuerLegalName" TEXT NOT NULL DEFAULT '',
    "issuerAddress" TEXT NOT NULL DEFAULT '',
    "tradeLicense" TEXT NOT NULL DEFAULT '',
    "trn" TEXT NOT NULL DEFAULT '',
    "trnLabel" TEXT NOT NULL DEFAULT 'TRN',
    "website" TEXT NOT NULL DEFAULT '',
    "billingEmail" TEXT NOT NULL DEFAULT '',
    "phone" TEXT NOT NULL DEFAULT '',
    "tagline" TEXT NOT NULL DEFAULT '',
    "manufacturingFacilityLabel" TEXT NOT NULL DEFAULT '',
    "subtotal" REAL NOT NULL DEFAULT 0,
    "taxAmount" REAL,
    "taxPercent" REAL,
    "grandTotal" REAL NOT NULL DEFAULT 0,
    "subtotalMinor" BIGINT,
    "taxAmountMinor" BIGINT,
    "grandTotalMinor" BIGINT,
    "preparedById" INTEGER NOT NULL,
    "releasedAt" DATETIME,
    "sentAt" DATETIME,
    "outcomeAt" DATETIME,
    "outcomeReason" TEXT,
    "wizardStep" INTEGER NOT NULL DEFAULT 0,
    "issuingEntityCode" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Quotation_preparedById_fkey" FOREIGN KEY ("preparedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Quotation_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "QuotationLineItem" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "quotationId" INTEGER NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "material" TEXT NOT NULL,
    "hsnCode" TEXT NOT NULL,
    "qty" REAL NOT NULL,
    "unit" TEXT NOT NULL,
    "unitPrice" REAL NOT NULL,
    "lineTotal" REAL NOT NULL,
    "unitPriceMinor" BIGINT,
    "lineTotalMinor" BIGINT,
    CONSTRAINT "QuotationLineItem_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "QuotationRevisionSnapshot" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "quotationId" INTEGER NOT NULL,
    "revision" INTEGER NOT NULL,
    "quotationNumber" TEXT NOT NULL,
    "issuingEntityCode" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "taxPercent" REAL,
    "taxAmount" REAL,
    "subtotal" REAL NOT NULL,
    "grandTotal" REAL NOT NULL,
    "subtotalMinor" BIGINT,
    "taxAmountMinor" BIGINT,
    "grandTotalMinor" BIGINT,
    "paymentTerms" TEXT NOT NULL,
    "deliveryTerms" TEXT NOT NULL,
    "warrantyTerms" TEXT NOT NULL,
    "validityDays" INTEGER NOT NULL,
    "lineItems" JSONB NOT NULL,
    "releasedAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "QuotationRevisionSnapshot_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "QuotationWizardLayout" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "headings" JSONB NOT NULL,
    "wizardStepEpoch" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "ReminderDigestSend" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "sentOn" TEXT NOT NULL,
    "ownerId" INTEGER NOT NULL,
    "entityId" INTEGER NOT NULL,
    "leadCount" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ReminderDigestSend_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ReminderDigestSend_entityId_fkey" FOREIGN KEY ("entityId") REFERENCES "Entity" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RequirementVersion" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "entityId" INTEGER NOT NULL,
    "leadId" INTEGER NOT NULL,
    "version" INTEGER NOT NULL,
    "requirementTypes" TEXT NOT NULL,
    "answers" JSONB NOT NULL,
    "formRevisions" JSONB NOT NULL,
    "reason" TEXT NOT NULL,
    "createdById" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RequirementVersion_entityId_leadId_fkey" FOREIGN KEY ("entityId", "leadId") REFERENCES "Lead" ("entityId", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "RequirementVersion_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Quote" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "entityId" INTEGER NOT NULL,
    "leadId" INTEGER NOT NULL,
    "companyId" INTEGER NOT NULL,
    "number" TEXT,
    "status" TEXT NOT NULL DEFAULT 'open',
    "enquiryRef" TEXT NOT NULL DEFAULT '',
    "outcome" TEXT,
    "outcomeAt" DATETIME,
    "outcomeById" INTEGER,
    "outcomeReason" TEXT,
    "outcomeNotes" TEXT,
    "cancelledAt" DATETIME,
    "cancelledById" INTEGER,
    "cancelReason" TEXT,
    "createdById" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Quote_entityId_leadId_fkey" FOREIGN KEY ("entityId", "leadId") REFERENCES "Lead" ("entityId", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Quote_entityId_companyId_fkey" FOREIGN KEY ("entityId", "companyId") REFERENCES "Company" ("entityId", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Quote_outcomeById_fkey" FOREIGN KEY ("outcomeById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Quote_cancelledById_fkey" FOREIGN KEY ("cancelledById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Quote_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "QuoteRevision" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "entityId" INTEGER NOT NULL,
    "quoteId" INTEGER NOT NULL,
    "revision" INTEGER NOT NULL,
    "requirementVersionId" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "state" JSONB NOT NULL,
    "wizardStep" INTEGER NOT NULL DEFAULT 0,
    "snapshot" JSONB,
    "masterVersionIds" JSONB,
    "currency" TEXT NOT NULL,
    "placeOfSupply" TEXT,
    "subtotalMinor" BIGINT,
    "discountMinor" BIGINT,
    "chargesMinor" BIGINT,
    "beforeTaxMinor" BIGINT,
    "taxMinor" BIGINT,
    "totalMinor" BIGINT,
    "taxLines" JSONB,
    "validUntil" DATETIME,
    "requoteCategory" TEXT,
    "requoteReason" TEXT,
    "requirementChanged" BOOLEAN NOT NULL DEFAULT false,
    "customer" JSONB,
    "changeList" JSONB,
    "sentAt" DATETIME,
    "sentChannel" TEXT,
    "createdById" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "submittedById" INTEGER,
    "submittedAt" DATETIME,
    "approvedById" INTEGER,
    "approvedAt" DATETIME,
    "returnedById" INTEGER,
    "returnedAt" DATETIME,
    "returnComment" TEXT,
    "discardedById" INTEGER,
    "discardedAt" DATETIME,
    "discardReason" TEXT,
    "lockVersion" INTEGER NOT NULL DEFAULT 1,
    "baseCurrency" TEXT,
    "exchangeRate" TEXT,
    "exchangeRateSource" TEXT,
    "beforeTaxBaseMinor" BIGINT,
    "totalBaseMinor" BIGINT,
    "updatedById" INTEGER,
    CONSTRAINT "QuoteRevision_entityId_quoteId_fkey" FOREIGN KEY ("entityId", "quoteId") REFERENCES "Quote" ("entityId", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "QuoteRevision_entityId_requirementVersionId_fkey" FOREIGN KEY ("entityId", "requirementVersionId") REFERENCES "RequirementVersion" ("entityId", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "QuoteRevision_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "QuoteRevision_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "QuoteRevision_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "QuoteRevision_returnedById_fkey" FOREIGN KEY ("returnedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "QuoteRevision_discardedById_fkey" FOREIGN KEY ("discardedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "QuoteRevision_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "QuoteLine" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "entityId" INTEGER NOT NULL,
    "quoteRevisionId" INTEGER NOT NULL,
    "part" TEXT NOT NULL,
    "lineKey" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "itemCode" TEXT NOT NULL DEFAULT '',
    "quantity" TEXT NOT NULL,
    "unit" TEXT NOT NULL DEFAULT '',
    "hsnSac" TEXT NOT NULL DEFAULT '',
    "rateMinor" BIGINT,
    "amountMinor" BIGINT,
    CONSTRAINT "QuoteLine_entityId_quoteRevisionId_fkey" FOREIGN KEY ("entityId", "quoteRevisionId") REFERENCES "QuoteRevision" ("entityId", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "QuoteEvent" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "entityId" INTEGER NOT NULL,
    "quoteId" INTEGER NOT NULL,
    "quoteRevisionId" INTEGER,
    "type" TEXT NOT NULL,
    "actorId" INTEGER NOT NULL,
    "comment" TEXT,
    "data" JSONB,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "QuoteEvent_entityId_quoteId_fkey" FOREIGN KEY ("entityId", "quoteId") REFERENCES "Quote" ("entityId", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "QuoteEvent_quoteRevisionId_fkey" FOREIGN KEY ("quoteRevisionId") REFERENCES "QuoteRevision" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "QuoteEvent_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "QuoteRevisionCosting" (
    "quoteRevisionId" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "entityId" INTEGER NOT NULL,
    "currency" TEXT NOT NULL,
    "costing" JSONB NOT NULL,
    "priceMinor" BIGINT NOT NULL,
    "costMinor" BIGINT NOT NULL,
    "marginMinor" BIGINT NOT NULL,
    "unknownLines" INTEGER NOT NULL,
    "frozenById" INTEGER NOT NULL,
    "frozenAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "exchangeRate" TEXT,
    CONSTRAINT "QuoteRevisionCosting_entityId_quoteRevisionId_fkey" FOREIGN KEY ("entityId", "quoteRevisionId") REFERENCES "QuoteRevision" ("entityId", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "QuoteMasterVersion" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "entityId" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "content" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'unconfirmed',
    "note" TEXT NOT NULL DEFAULT '',
    "changedById" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "QuoteMasterVersion_entityId_fkey" FOREIGN KEY ("entityId") REFERENCES "Entity" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "QuoteMasterVersion_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ExchangeRate" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "entityId" INTEGER NOT NULL,
    "currency" TEXT NOT NULL,
    "rate" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "updatedById" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ExchangeRate_entityId_fkey" FOREIGN KEY ("entityId") REFERENCES "Entity" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ExchangeRate_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ExchangeRateAudit" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "entityId" INTEGER NOT NULL,
    "exchangeRateId" INTEGER NOT NULL,
    "currency" TEXT NOT NULL,
    "rateBefore" TEXT,
    "rateAfter" TEXT,
    "changedById" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ExchangeRateAudit_exchangeRateId_fkey" FOREIGN KEY ("exchangeRateId") REFERENCES "ExchangeRate" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ExchangeRateAudit_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "Entity_code_key" ON "Entity"("code");

-- CreateIndex
CREATE UNIQUE INDEX "EntityConfiguration_entityId_key" ON "EntityConfiguration"("entityId");

-- CreateIndex
CREATE INDEX "EntityConfigurationAuditLog_configId_idx" ON "EntityConfigurationAuditLog"("configId");

-- CreateIndex
CREATE INDEX "NumberingConfiguration_entityId_documentType_active_idx" ON "NumberingConfiguration"("entityId", "documentType", "active");

-- CreateIndex
CREATE UNIQUE INDEX "NumberingConfiguration_entityId_documentType_version_key" ON "NumberingConfiguration"("entityId", "documentType", "version");

-- CreateIndex
CREATE UNIQUE INDEX "NumberingConfiguration_entityId_documentType_id_key" ON "NumberingConfiguration"("entityId", "documentType", "id");

-- CreateIndex
CREATE INDEX "NumberingAllocation_entityId_documentType_periodKey_idx" ON "NumberingAllocation"("entityId", "documentType", "periodKey");

-- CreateIndex
CREATE UNIQUE INDEX "NumberingAllocation_entityId_documentType_reference_key" ON "NumberingAllocation"("entityId", "documentType", "reference");

-- CreateIndex
CREATE UNIQUE INDEX "NumberingSequenceState_entityId_documentType_periodKey_key" ON "NumberingSequenceState"("entityId", "documentType", "periodKey");

-- CreateIndex
CREATE INDEX "MasterList_category_idx" ON "MasterList"("category");

-- CreateIndex
CREATE INDEX "MasterList_entityId_idx" ON "MasterList"("entityId");

-- CreateIndex
CREATE UNIQUE INDEX "MasterList_category_code_entityId_key" ON "MasterList"("category", "code", "entityId");

-- CreateIndex
CREATE INDEX "MasterListAuditLog_masterListId_idx" ON "MasterListAuditLog"("masterListId");

-- CreateIndex
CREATE INDEX "MasterListAuditLog_actorId_idx" ON "MasterListAuditLog"("actorId");

-- CreateIndex
CREATE UNIQUE INDEX "RequirementCategory_code_key" ON "RequirementCategory"("code");

-- CreateIndex
CREATE UNIQUE INDEX "RequirementSubcategory_categoryId_code_key" ON "RequirementSubcategory"("categoryId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "RequirementSubcategory_categoryId_id_key" ON "RequirementSubcategory"("categoryId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "QuestionnaireMapping_formCode_key" ON "QuestionnaireMapping"("formCode");

-- CreateIndex
CREATE INDEX "QuestionnaireMapping_categoryId_idx" ON "QuestionnaireMapping"("categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "EntityCountry_country_key" ON "EntityCountry"("country");

-- CreateIndex
CREATE INDEX "UserEntityAccess_entityId_idx" ON "UserEntityAccess"("entityId");

-- CreateIndex
CREATE UNIQUE INDEX "UserModuleGrant_userId_module_key" ON "UserModuleGrant"("userId", "module");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "PermissionAuditLog_targetUserId_occurredAt_idx" ON "PermissionAuditLog"("targetUserId", "occurredAt");

-- CreateIndex
CREATE INDEX "PermissionAuditLog_entityId_occurredAt_idx" ON "PermissionAuditLog"("entityId", "occurredAt");

-- CreateIndex
CREATE INDEX "PermissionAuditLog_actorUserId_occurredAt_idx" ON "PermissionAuditLog"("actorUserId", "occurredAt");

-- CreateIndex
CREATE INDEX "PermissionAuditLog_scope_action_idx" ON "PermissionAuditLog"("scope", "action");

-- CreateIndex
CREATE INDEX "AdministratorProvisioningAuditLog_userId_idx" ON "AdministratorProvisioningAuditLog"("userId");

-- CreateIndex
CREATE INDEX "Company_entityId_idx" ON "Company"("entityId");

-- CreateIndex
CREATE INDEX "Company_entityId_normalizedName_idx" ON "Company"("entityId", "normalizedName");

-- CreateIndex
CREATE INDEX "Company_ownerId_idx" ON "Company"("ownerId");

-- CreateIndex
CREATE UNIQUE INDEX "Company_entityId_id_key" ON "Company"("entityId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Company_entityId_reference_key" ON "Company"("entityId", "reference");

-- CreateIndex
CREATE INDEX "CompanyAddress_companyId_idx" ON "CompanyAddress"("companyId");

-- CreateIndex
CREATE INDEX "CompanyAddress_companyId_purpose_idx" ON "CompanyAddress"("companyId", "purpose");

-- CreateIndex
CREATE INDEX "CompanyFacility_companyId_idx" ON "CompanyFacility"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "CompanyFacility_companyId_id_key" ON "CompanyFacility"("companyId", "id");

-- CreateIndex
CREATE INDEX "CompanyContact_companyId_idx" ON "CompanyContact"("companyId");

-- CreateIndex
CREATE INDEX "CompanyContact_companyId_facilityId_idx" ON "CompanyContact"("companyId", "facilityId");

-- CreateIndex
CREATE INDEX "CompanyTaxRegistration_companyId_idx" ON "CompanyTaxRegistration"("companyId");

-- CreateIndex
CREATE INDEX "CompanyTaxRegistration_companyId_type_idx" ON "CompanyTaxRegistration"("companyId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "CompanyTaxRegistration_companyId_id_key" ON "CompanyTaxRegistration"("companyId", "id");

-- CreateIndex
CREATE INDEX "CompanyComplianceDocument_companyId_idx" ON "CompanyComplianceDocument"("companyId");

-- CreateIndex
CREATE INDEX "CompanyComplianceDocument_registrationId_idx" ON "CompanyComplianceDocument"("registrationId");

-- CreateIndex
CREATE INDEX "CompanyAuditLog_companyId_idx" ON "CompanyAuditLog"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "Enquiry_qualifiedLeadId_key" ON "Enquiry"("qualifiedLeadId");

-- CreateIndex
CREATE INDEX "Enquiry_entityId_idx" ON "Enquiry"("entityId");

-- CreateIndex
CREATE INDEX "Enquiry_status_idx" ON "Enquiry"("status");

-- CreateIndex
CREATE UNIQUE INDEX "Enquiry_entityId_qualifiedLeadId_key" ON "Enquiry"("entityId", "qualifiedLeadId");

-- CreateIndex
CREATE UNIQUE INDEX "Lead_leadNumber_key" ON "Lead"("leadNumber");

-- CreateIndex
CREATE INDEX "Lead_status_idx" ON "Lead"("status");

-- CreateIndex
CREATE INDEX "Lead_ownerId_idx" ON "Lead"("ownerId");

-- CreateIndex
CREATE INDEX "Lead_entityId_idx" ON "Lead"("entityId");

-- CreateIndex
CREATE INDEX "Lead_wonAt_idx" ON "Lead"("wonAt");

-- CreateIndex
CREATE INDEX "Lead_lostAt_idx" ON "Lead"("lostAt");

-- CreateIndex
CREATE INDEX "Lead_entityId_nextFollowUpAt_idx" ON "Lead"("entityId", "nextFollowUpAt");

-- CreateIndex
CREATE INDEX "Lead_companyName_idx" ON "Lead"("companyName");

-- CreateIndex
CREATE INDEX "Lead_customerName_idx" ON "Lead"("customerName");

-- CreateIndex
CREATE UNIQUE INDEX "Lead_entityId_id_key" ON "Lead"("entityId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "LeadRequirementRequest_tokenHash_key" ON "LeadRequirementRequest"("tokenHash");

-- CreateIndex
CREATE INDEX "LeadRequirementRequest_leadId_idx" ON "LeadRequirementRequest"("leadId");

-- CreateIndex
CREATE INDEX "LeadRequirementRequest_entityId_leadId_idx" ON "LeadRequirementRequest"("entityId", "leadId");

-- CreateIndex
CREATE INDEX "LeadOpen_userId_idx" ON "LeadOpen"("userId");

-- CreateIndex
CREATE INDEX "Activity_leadId_idx" ON "Activity"("leadId");

-- CreateIndex
CREATE INDEX "Activity_createdAt_idx" ON "Activity"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "LeadDocument_quoteRevisionId_key" ON "LeadDocument"("quoteRevisionId");

-- CreateIndex
CREATE INDEX "LeadDocument_leadId_idx" ON "LeadDocument"("leadId");

-- CreateIndex
CREATE INDEX "LeadDocument_quoteId_idx" ON "LeadDocument"("quoteId");

-- CreateIndex
CREATE INDEX "Product_entityId_idx" ON "Product"("entityId");

-- CreateIndex
CREATE UNIQUE INDEX "Product_entityId_code_key" ON "Product"("entityId", "code");

-- CreateIndex
CREATE INDEX "ProductFieldDefinition_entityId_idx" ON "ProductFieldDefinition"("entityId");

-- CreateIndex
CREATE UNIQUE INDEX "ProductFieldDefinition_entityId_key_key" ON "ProductFieldDefinition"("entityId", "key");

-- CreateIndex
CREATE INDEX "ProductCostAudit_productId_idx" ON "ProductCostAudit"("productId");

-- CreateIndex
CREATE INDEX "ProductCostAudit_entityId_idx" ON "ProductCostAudit"("entityId");

-- CreateIndex
CREATE INDEX "MachineModel_entityId_idx" ON "MachineModel"("entityId");

-- CreateIndex
CREATE UNIQUE INDEX "MachineModel_entityId_code_key" ON "MachineModel"("entityId", "code");

-- CreateIndex
CREATE INDEX "MachineModelLine_modelId_idx" ON "MachineModelLine"("modelId");

-- CreateIndex
CREATE INDEX "MachineModelLine_entityId_idx" ON "MachineModelLine"("entityId");

-- CreateIndex
CREATE INDEX "MachineModelAudit_modelId_idx" ON "MachineModelAudit"("modelId");

-- CreateIndex
CREATE INDEX "MachineModelAudit_entityId_idx" ON "MachineModelAudit"("entityId");

-- CreateIndex
CREATE INDEX "EditAuditLog_leadId_idx" ON "EditAuditLog"("leadId");

-- CreateIndex
CREATE UNIQUE INDEX "Quotation_quotationNumber_key" ON "Quotation"("quotationNumber");

-- CreateIndex
CREATE INDEX "Quotation_status_idx" ON "Quotation"("status");

-- CreateIndex
CREATE INDEX "Quotation_leadId_idx" ON "Quotation"("leadId");

-- CreateIndex
CREATE INDEX "QuotationLineItem_quotationId_idx" ON "QuotationLineItem"("quotationId");

-- CreateIndex
CREATE UNIQUE INDEX "QuotationRevisionSnapshot_quotationId_revision_key" ON "QuotationRevisionSnapshot"("quotationId", "revision");

-- CreateIndex
CREATE INDEX "ReminderDigestSend_sentOn_idx" ON "ReminderDigestSend"("sentOn");

-- CreateIndex
CREATE UNIQUE INDEX "ReminderDigestSend_sentOn_ownerId_entityId_key" ON "ReminderDigestSend"("sentOn", "ownerId", "entityId");

-- CreateIndex
CREATE INDEX "RequirementVersion_entityId_leadId_idx" ON "RequirementVersion"("entityId", "leadId");

-- CreateIndex
CREATE UNIQUE INDEX "RequirementVersion_leadId_version_key" ON "RequirementVersion"("leadId", "version");

-- CreateIndex
CREATE UNIQUE INDEX "RequirementVersion_entityId_id_key" ON "RequirementVersion"("entityId", "id");

-- CreateIndex
CREATE INDEX "Quote_entityId_status_idx" ON "Quote"("entityId", "status");

-- CreateIndex
CREATE INDEX "Quote_leadId_idx" ON "Quote"("leadId");

-- CreateIndex
CREATE INDEX "Quote_companyId_idx" ON "Quote"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "Quote_entityId_id_key" ON "Quote"("entityId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Quote_entityId_number_key" ON "Quote"("entityId", "number");

-- CreateIndex
CREATE INDEX "QuoteRevision_entityId_status_idx" ON "QuoteRevision"("entityId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "QuoteRevision_quoteId_revision_key" ON "QuoteRevision"("quoteId", "revision");

-- CreateIndex
CREATE UNIQUE INDEX "QuoteRevision_entityId_id_key" ON "QuoteRevision"("entityId", "id");

-- CreateIndex
CREATE INDEX "QuoteLine_entityId_itemCode_idx" ON "QuoteLine"("entityId", "itemCode");

-- CreateIndex
CREATE UNIQUE INDEX "QuoteLine_quoteRevisionId_part_lineKey_key" ON "QuoteLine"("quoteRevisionId", "part", "lineKey");

-- CreateIndex
CREATE INDEX "QuoteEvent_quoteId_createdAt_idx" ON "QuoteEvent"("quoteId", "createdAt");

-- CreateIndex
CREATE INDEX "QuoteEvent_entityId_type_idx" ON "QuoteEvent"("entityId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "QuoteRevisionCosting_entityId_quoteRevisionId_key" ON "QuoteRevisionCosting"("entityId", "quoteRevisionId");

-- CreateIndex
CREATE INDEX "QuoteMasterVersion_entityId_kind_idx" ON "QuoteMasterVersion"("entityId", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "QuoteMasterVersion_entityId_kind_version_key" ON "QuoteMasterVersion"("entityId", "kind", "version");

-- CreateIndex
CREATE INDEX "ExchangeRate_entityId_idx" ON "ExchangeRate"("entityId");

-- CreateIndex
CREATE UNIQUE INDEX "ExchangeRate_entityId_currency_key" ON "ExchangeRate"("entityId", "currency");

-- CreateIndex
CREATE INDEX "ExchangeRateAudit_exchangeRateId_idx" ON "ExchangeRateAudit"("exchangeRateId");

-- CreateIndex
CREATE INDEX "ExchangeRateAudit_entityId_idx" ON "ExchangeRateAudit"("entityId");

-- ===== Custom constraints (crm_p0_db_initial_constraints.sql) =====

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

-- ===== NumberingAllocation append-only protection (DB-C01 §6) =====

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

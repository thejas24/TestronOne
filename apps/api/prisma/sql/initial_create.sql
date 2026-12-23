-- DB-C01: authoritative initial creation SQL for a brand-new, empty Testron ONE database.
-- GENERATED FILE — do not hand-edit. Regenerate with prisma/sql/generate_initial_create_sql.sh
-- whenever schema.prisma or crm_p0_db_initial_constraints.sql changes, then review the diff
-- before committing. Source of truth order: schema.prisma (native tables/indexes/FKs) +
-- crm_p0_db_initial_constraints.sql (partial indexes + triggers Prisma cannot express) +
-- numbering_allocation_immutability.sql (append-only protection, DB-C01 §6).
--
-- Generated: 2026-12-23T05:40:22Z from Prisma 6.19.3.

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
    CONSTRAINT "LeadDocument_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "LeadDocument_uploadedBy_fkey" FOREIGN KEY ("uploadedBy") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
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
    CONSTRAINT "Product_entityId_fkey" FOREIGN KEY ("entityId") REFERENCES "Entity" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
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
CREATE INDEX "LeadDocument_leadId_idx" ON "LeadDocument"("leadId");

-- CreateIndex
CREATE INDEX "Product_entityId_idx" ON "Product"("entityId");

-- CreateIndex
CREATE UNIQUE INDEX "Product_entityId_code_key" ON "Product"("entityId", "code");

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

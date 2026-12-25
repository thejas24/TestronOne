# SPEC-0003 · Prisma data dictionary

Schema version: pending · SQLite · [Source](../../../apps/api/prisma/schema.prisma)

Types and attributes are Prisma declarations. ? means nullable. Verify physical constraints and migrations separately. Data classification, entity controls and audit review pending.

## SPEC-0003-TBL-001 · Entity

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0003-TBL-001-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0003-TBL-001-COL-002|code|String|@unique|
|SPEC-0003-TBL-001-COL-003|name|String||
|SPEC-0003-TBL-001-COL-004|active|Boolean|@default(true)|
|SPEC-0003-TBL-001-COL-005|legalName|String|@default("")|
|SPEC-0003-TBL-001-COL-006|address|String|@default("")|
|SPEC-0003-TBL-001-COL-007|tradeLicense|String|@default("")|
|SPEC-0003-TBL-001-COL-008|trn|String|@default("")|
|SPEC-0003-TBL-001-COL-009|trnLabel|String|@default("TRN")|
|SPEC-0003-TBL-001-COL-010|website|String|@default("")|
|SPEC-0003-TBL-001-COL-011|email|String|@default("")|
|SPEC-0003-TBL-001-COL-012|phone|String|@default("")|
|SPEC-0003-TBL-001-COL-013|standardTermsText|String|@default("")|
|SPEC-0003-TBL-001-COL-014|bankDetailsText|String|@default("")|
|SPEC-0003-TBL-001-COL-015|isFallback|Boolean|@default(false)|

### Relations and model constraints

- countries → EntityCountry[] (SPEC-0003-TBL-004) 

- leads → Lead[] (SPEC-0004-TBL-001) 

- companies → Company[] (SPEC-0017-TBL-001) 

- enquiries → Enquiry[] (SPEC-0014-TBL-001) 

- userAccess → UserEntityAccess[] (SPEC-0010-TBL-001) 

- products → Product[] (SPEC-0012-TBL-001) 

- reminderDigestSends → ReminderDigestSend[] (SPEC-0016-TBL-001) 

- configuration → EntityConfiguration? (SPEC-0003-TBL-002) 

- numberingConfigurations → NumberingConfiguration[] (SPEC-0018-TBL-001) 

- numberingSequenceStates → NumberingSequenceState[] (SPEC-0018-TBL-003) 

- numberingAllocations → NumberingAllocation[] (SPEC-0018-TBL-002) 

- masterListEntries → MasterList[] (SPEC-0019-TBL-001) 
- quoteMasterVersions → QuoteMasterVersion[] (SPEC-0019-TBL-006) 

- productFieldDefinitions → ProductFieldDefinition[] (SPEC-0012-TBL-002) 

- machineModels → MachineModel[] (SPEC-0012-TBL-004) 
- exchangeRates → ExchangeRate[] (SPEC-0019-TBL-007) 

## SPEC-0003-TBL-002 · EntityConfiguration

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0003-TBL-002-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0003-TBL-002-COL-002|entityId|Int|@unique|
|SPEC-0003-TBL-002-COL-003|baseCurrency|String?||
|SPEC-0003-TBL-002-COL-004|timezone|String?||
|SPEC-0003-TBL-002-COL-005|financialYearStartMonth|Int?||
|SPEC-0003-TBL-002-COL-006|defaultPaymentTerms|String|@default("")|
|SPEC-0003-TBL-002-COL-007|defaultDeliveryTerms|String|@default("")|
|SPEC-0003-TBL-002-COL-008|defaultWarrantyTerms|String|@default("")|
|SPEC-0003-TBL-002-COL-009|documentBrandingTemplateRef|String|@default("")|
|SPEC-0003-TBL-002-COL-010|extendedSettingsVersion|Int|@default(1)|
|SPEC-0003-TBL-002-COL-011|extendedSettingsJson|Json?||
|SPEC-0003-TBL-002-COL-012|ownerConfiguredAt|DateTime?||
|SPEC-0003-TBL-002-COL-013|version|Int|@default(1)|
|SPEC-0003-TBL-002-COL-014|createdAt|DateTime|@default(now())|
|SPEC-0003-TBL-002-COL-015|updatedAt|DateTime|@updatedAt|

### Relations and model constraints

- SPEC-0003-REL-001 entity → Entity (SPEC-0003-TBL-001) @relation(fields: [entityId], references: [id])

- auditLogs → EntityConfigurationAuditLog[] (SPEC-0003-TBL-003) 

## SPEC-0003-TBL-003 · EntityConfigurationAuditLog

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0003-TBL-003-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0003-TBL-003-COL-002|configId|Int||
|SPEC-0003-TBL-003-COL-003|editedBy|Int||
|SPEC-0003-TBL-003-COL-004|editKind|String||
|SPEC-0003-TBL-003-COL-005|changes|Json||
|SPEC-0003-TBL-003-COL-006|createdAt|DateTime|@default(now())|

### Relations and model constraints

- SPEC-0003-REL-002 config → EntityConfiguration (SPEC-0003-TBL-002) @relation(fields: [configId], references: [id], onDelete: Cascade)

- Constraint: @@index([configId])

## SPEC-0003-TBL-004 · EntityCountry

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0003-TBL-004-COL-001|entityId|Int||
|SPEC-0003-TBL-004-COL-002|country|String||

### Relations and model constraints

- SPEC-0003-REL-003 entity → Entity (SPEC-0003-TBL-001) @relation(fields: [entityId], references: [id], onDelete: Cascade)

- Constraint: @@id([entityId, country])

- Constraint: @@unique([country])

## Revision note 2026-12-22 - PermissionAuditLog (SPEC-0002-ADD-002)

Generated rows added for the new table and its relations; nothing above was changed.

- permissionAuditLogs → PermissionAuditLog[] (SPEC-0002-TBL-003) 

- leadRequirementRequests → LeadRequirementRequest[] (SPEC-0004-TBL-005) 

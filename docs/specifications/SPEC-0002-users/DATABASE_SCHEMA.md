# SPEC-0002 · Prisma data dictionary

Schema version: pending · SQLite · [Source](../../../apps/api/prisma/schema.prisma)

Types and attributes are Prisma declarations. ? means nullable. Verify physical constraints and migrations separately. Data classification, entity controls and audit review pending.

## SPEC-0002-TBL-001 · User

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0002-TBL-001-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0002-TBL-001-COL-002|name|String||
|SPEC-0002-TBL-001-COL-003|email|String|@unique|
|SPEC-0002-TBL-001-COL-004|password|String||
|SPEC-0002-TBL-001-COL-005|role|String||
|SPEC-0002-TBL-001-COL-006|jobTitle|String|@default("")|
|SPEC-0002-TBL-001-COL-007|active|Boolean|@default(true)|
|SPEC-0002-TBL-001-COL-008|mustChangePassword|Boolean|@default(false)|
|SPEC-0002-TBL-001-COL-009|createdAt|DateTime|@default(now())|
|SPEC-0002-TBL-001-COL-010|updatedAt|DateTime|@updatedAt|

### Relations and model constraints

- leads → Lead[] (SPEC-0004-TBL-001) 

- leadOpens → LeadOpen[] (SPEC-0004-TBL-002) 

- createdActivities → Activity[] (SPEC-0004-TBL-003) @relation("ActivityCreator")

- editedActivities → Activity[] (SPEC-0004-TBL-003) @relation("ActivityEditor")

- uploadedDocuments → LeadDocument[] (SPEC-0004-TBL-004) 

- editAuditLogs → EditAuditLog[] (SPEC-0020-TBL-001) 

- entityAccess → UserEntityAccess[] (SPEC-0010-TBL-001) 

- moduleGrants → UserModuleGrant[] (SPEC-0010-TBL-002) 

- preparedQuotations → Quotation[] (SPEC-0005-TBL-001) @relation("QuotationPreparer")

- ownedCompanies → Company[] (SPEC-0017-TBL-001) @relation("CompanyOwner")

- reminderDigestSends → ReminderDigestSend[] (SPEC-0016-TBL-001) 

- provisioningAuditLogs → AdministratorProvisioningAuditLog[] (SPEC-0002-TBL-002) 

- productCostAudits → ProductCostAudit[] (SPEC-0012-TBL-003) @relation("ProductCostAuditAuthor")

- machineModelsUpdated → MachineModel[] (SPEC-0012-TBL-004) @relation("MachineModelUpdatedBy")

- machineModelAudits → MachineModelAudit[] (SPEC-0012-TBL-006) @relation("MachineModelAuditAuthor")
- exchangeRatesUpdated → ExchangeRate[] (SPEC-0019-TBL-007) @relation("ExchangeRateUpdatedBy")
- exchangeRateAudits → ExchangeRateAudit[] (SPEC-0019-TBL-008) @relation("ExchangeRateAuditAuthor")

## SPEC-0002-TBL-002 · AdministratorProvisioningAuditLog

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0002-TBL-002-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0002-TBL-002-COL-002|userId|Int||
|SPEC-0002-TBL-002-COL-003|editedBy|Int||
|SPEC-0002-TBL-002-COL-004|editKind|String||
|SPEC-0002-TBL-002-COL-005|changes|Json||
|SPEC-0002-TBL-002-COL-006|createdAt|DateTime|@default(now())|

### Relations and model constraints

- SPEC-0002-REL-001 user → User (SPEC-0002-TBL-001) @relation(fields: [userId], references: [id], onDelete: Cascade)

- Constraint: @@index([userId])

## Revision note 2026-12-22 - PermissionAuditLog (SPEC-0002-ADD-002)

Generated rows added for the new table and its relations; nothing above was changed.

- permissionAuditActed → PermissionAuditLog[] (SPEC-0002-TBL-003) @relation("PermissionAuditActor")
- permissionAuditTargeted → PermissionAuditLog[] (SPEC-0002-TBL-003) @relation("PermissionAuditTarget")
- assignedEnquiries → Enquiry[] (SPEC-0014-TBL-001) @relation("EnquiryAssignedTo")
- contactedEnquiries → Enquiry[] (SPEC-0014-TBL-001) @relation("EnquiryContactedBy")
- handledEnquiries → Enquiry[] (SPEC-0014-TBL-001) @relation("EnquiryHandledBy")
## SPEC-0002-TBL-003 · PermissionAuditLog
|SPEC-0002-TBL-003-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0002-TBL-003-COL-002|occurredAt|DateTime|@default(now())|
|SPEC-0002-TBL-003-COL-003|actorUserId|Int||
|SPEC-0002-TBL-003-COL-004|targetUserId|Int?||
|SPEC-0002-TBL-003-COL-005|entityId|Int?||
|SPEC-0002-TBL-003-COL-006|scope|String||
|SPEC-0002-TBL-003-COL-007|action|String||
|SPEC-0002-TBL-003-COL-008|subject|String||
|SPEC-0002-TBL-003-COL-009|previousValue|Json?||
|SPEC-0002-TBL-003-COL-010|newValue|Json?||
|SPEC-0002-TBL-003-COL-011|reason|String?||
- SPEC-0002-REL-002 actor → User (SPEC-0002-TBL-001) @relation("PermissionAuditActor", fields: [actorUserId], references: [id], onDelete: Restrict)
- SPEC-0002-REL-003 target → User? (SPEC-0002-TBL-001) @relation("PermissionAuditTarget", fields: [targetUserId], references: [id], onDelete: Restrict)
- SPEC-0002-REL-004 entity → Entity? (SPEC-0003-TBL-001) @relation(fields: [entityId], references: [id], onDelete: Restrict)
- Constraint: @@index([targetUserId, occurredAt])
- Constraint: @@index([entityId, occurredAt])
- Constraint: @@index([actorUserId, occurredAt])
- Constraint: @@index([scope, action])

- requirementRequests → LeadRequirementRequest[] (SPEC-0004-TBL-005) @relation("RequirementRequestCreator")
- requirementVersions → RequirementVersion[] (SPEC-0004-TBL-006) @relation("RequirementVersionCreator")
- createdQuotes → Quote[] (SPEC-0005-TBL-004) @relation("QuoteCreator")
- quoteOutcomes → Quote[] (SPEC-0005-TBL-004) @relation("QuoteOutcomeBy")
- cancelledQuotes → Quote[] (SPEC-0005-TBL-004) @relation("QuoteCancelledBy")
- createdQuoteRevisions → QuoteRevision[] (SPEC-0005-TBL-005) @relation("QuoteRevisionCreator")
- submittedQuoteRevisions → QuoteRevision[] (SPEC-0005-TBL-005) @relation("QuoteRevisionSubmitter")
- approvedQuoteRevisions → QuoteRevision[] (SPEC-0005-TBL-005) @relation("QuoteRevisionApprover")
- returnedQuoteRevisions → QuoteRevision[] (SPEC-0005-TBL-005) @relation("QuoteRevisionReturner")
- updatedQuoteRevisions → QuoteRevision[] (SPEC-0005-TBL-005) @relation("QuoteRevisionUpdater")
- discardedQuoteRevisions → QuoteRevision[] (SPEC-0005-TBL-005) @relation("QuoteRevisionDiscarder")
- quoteEvents → QuoteEvent[] (SPEC-0005-TBL-007) @relation("QuoteEventActor")
- quoteMasterVersions → QuoteMasterVersion[] (SPEC-0019-TBL-006) @relation("QuoteMasterVersionAuthor")

|SPEC-0002-TBL-001-COL-011|deletedAt|DateTime?||

- masterListAuditLogs → MasterListAuditLog[] (SPEC-0019-TBL-002) 

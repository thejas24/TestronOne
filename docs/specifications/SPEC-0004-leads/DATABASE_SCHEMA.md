# SPEC-0004 · Prisma data dictionary

Schema version: pending · SQLite · [Source](../../../apps/api/prisma/schema.prisma)

Types and attributes are Prisma declarations. ? means nullable. Verify physical constraints and migrations separately. Data classification, entity controls and audit review pending.

## SPEC-0004-TBL-001 · Lead

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0004-TBL-006-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0004-TBL-006-COL-002|entityId|Int||
|SPEC-0004-TBL-006-COL-003|leadId|Int||
|SPEC-0004-TBL-006-COL-004|version|Int||
|SPEC-0004-TBL-006-COL-005|requirementTypes|String||
|SPEC-0004-TBL-001-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0004-TBL-001-COL-002|entityId|Int||
|SPEC-0004-TBL-001-COL-003|companyId|Int||
|SPEC-0004-TBL-001-COL-004|leadNumber|String|@unique|
|SPEC-0004-TBL-001-COL-005|customerName|String||
|SPEC-0004-TBL-001-COL-006|companyName|String||
|SPEC-0004-TBL-001-COL-007|companyAddress|String||
|SPEC-0004-TBL-001-COL-008|city|String||
|SPEC-0004-TBL-001-COL-009|state|String||
|SPEC-0004-TBL-001-COL-010|country|String||
|SPEC-0004-TBL-001-COL-011|contactPerson|String||
|SPEC-0004-TBL-001-COL-012|contactPersonDesignation|String||
|SPEC-0004-TBL-001-COL-013|email|String||
|SPEC-0004-TBL-001-COL-014|phone|String||
|SPEC-0004-TBL-001-COL-015|website|String||
|SPEC-0004-TBL-001-COL-016|industryType|String||
|SPEC-0004-TBL-001-COL-017|reference|String||
|SPEC-0004-TBL-001-COL-018|status|String|@default("new")|
|SPEC-0004-TBL-001-COL-019|ownerId|Int||
|SPEC-0004-TBL-001-COL-020|notes|String?||
|SPEC-0004-TBL-001-COL-021|nextFollowUpAt|DateTime?||
|SPEC-0004-TBL-001-COL-022|followUpTimezone|String?||
|SPEC-0004-TBL-001-COL-023|createdAt|DateTime|@default(now())|
|SPEC-0004-TBL-001-COL-024|updatedAt|DateTime|@updatedAt|
|SPEC-0004-TBL-001-COL-025|openedAt|DateTime?||
|SPEC-0004-TBL-001-COL-026|lostReason|String?||
|SPEC-0004-TBL-001-COL-027|lostReasonNotes|String?||
|SPEC-0004-TBL-001-COL-028|wonAt|DateTime?||
|SPEC-0004-TBL-001-COL-029|lostAt|DateTime?||

### Relations and model constraints
- SPEC-0004-REL-016 lead → Lead (SPEC-0004-TBL-001) @relation(fields: [entityId, leadId], references: [entityId, id], onDelete: Restrict)
- SPEC-0004-REL-013 entity → Entity (SPEC-0003-TBL-001) @relation(fields: [entityId], references: [id])
- SPEC-0004-REL-014 lead → Lead (SPEC-0004-TBL-001) @relation(fields: [entityId, leadId], references: [entityId, id], onDelete: Restrict)
- SPEC-0004-REL-015 creator → User (SPEC-0002-TBL-001) @relation("RequirementRequestCreator", fields: [createdBy], references: [id])

- SPEC-0004-REL-001 entity → Entity (SPEC-0003-TBL-001) @relation(fields: [entityId], references: [id])

- SPEC-0004-REL-002 company → Company (SPEC-0017-TBL-001) @relation(fields: [entityId, companyId], references: [entityId, id])

- SPEC-0004-REL-003 owner → User (SPEC-0002-TBL-001) @relation(fields: [ownerId], references: [id])

- opens → LeadOpen[] (SPEC-0004-TBL-002) 

- activities → Activity[] (SPEC-0004-TBL-003) 

- documents → LeadDocument[] (SPEC-0004-TBL-004) 

- editAuditLogs → EditAuditLog[] (SPEC-0020-TBL-001) 

- quotations → Quotation[] (SPEC-0005-TBL-001) 

- qualifiesFromEnquiry → Enquiry? (SPEC-0014-TBL-001) 

- Constraint: @@unique([entityId, id])

- Constraint: @@index([status])

- Constraint: @@index([ownerId])

- Constraint: @@index([entityId])

- Constraint: @@index([wonAt])

- Constraint: @@index([lostAt])

- Constraint: @@index([entityId, nextFollowUpAt])

- Constraint: @@index([companyName])

- Constraint: @@index([customerName])

## SPEC-0004-TBL-002 · LeadOpen

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0004-TBL-002-COL-001|leadId|Int||
|SPEC-0004-TBL-002-COL-002|userId|Int||
|SPEC-0004-TBL-002-COL-003|openedAt|DateTime|@default(now())|

### Relations and model constraints

- SPEC-0004-REL-004 lead → Lead (SPEC-0004-TBL-001) @relation(fields: [leadId], references: [id], onDelete: Cascade)

- SPEC-0004-REL-005 user → User (SPEC-0002-TBL-001) @relation(fields: [userId], references: [id], onDelete: Cascade)

- Constraint: @@id([leadId, userId])

- Constraint: @@index([userId])

## SPEC-0004-TBL-003 · Activity

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0004-TBL-003-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0004-TBL-003-COL-002|leadId|Int||
|SPEC-0004-TBL-003-COL-003|type|String||
|SPEC-0004-TBL-003-COL-004|summary|String||
|SPEC-0004-TBL-003-COL-005|createdBy|Int||
|SPEC-0004-TBL-003-COL-006|editedAt|DateTime?||
|SPEC-0004-TBL-003-COL-007|editedBy|Int?||
|SPEC-0004-TBL-003-COL-008|createdAt|DateTime|@default(now())|

### Relations and model constraints

- SPEC-0004-REL-006 lead → Lead (SPEC-0004-TBL-001) @relation(fields: [leadId], references: [id], onDelete: Cascade)

- SPEC-0004-REL-007 creator → User (SPEC-0002-TBL-001) @relation("ActivityCreator", fields: [createdBy], references: [id])

- SPEC-0004-REL-008 editor → User? (SPEC-0002-TBL-001) @relation("ActivityEditor", fields: [editedBy], references: [id])

- editAuditLogs → EditAuditLog[] (SPEC-0020-TBL-001) 

- Constraint: @@index([leadId])
- Constraint: @@index([quoteId])

- Constraint: @@index([createdAt])

## SPEC-0004-TBL-004 · LeadDocument

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0004-TBL-004-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0004-TBL-004-COL-002|leadId|Int||
|SPEC-0004-TBL-004-COL-003|uploadedBy|Int||
|SPEC-0004-TBL-004-COL-004|originalName|String||
|SPEC-0004-TBL-004-COL-005|storedName|String||
|SPEC-0004-TBL-004-COL-006|path|String||
|SPEC-0004-TBL-004-COL-007|mimeType|String||
|SPEC-0004-TBL-004-COL-008|size|Int||
|SPEC-0004-TBL-004-COL-009|documentType|String|@default("quote")|
|SPEC-0004-TBL-004-COL-010|quotationRevision|Int?||
|SPEC-0004-TBL-004-COL-011|createdAt|DateTime|@default(now())|
|SPEC-0004-TBL-004-COL-012|description|String|@default("")|
|SPEC-0004-TBL-004-COL-013|quoteId|Int?||
|SPEC-0004-TBL-004-COL-014|quoteRevisionId|Int?|@unique|
|SPEC-0004-TBL-004-COL-015|sha256|String?||

### Relations and model constraints

- SPEC-0004-REL-009 lead → Lead (SPEC-0004-TBL-001) @relation(fields: [leadId], references: [id], onDelete: Cascade)

- SPEC-0004-REL-010 uploader → User (SPEC-0002-TBL-001) @relation(fields: [uploadedBy], references: [id])
- SPEC-0004-REL-011 quote → Quote? (SPEC-0005-TBL-004) @relation(fields: [quoteId], references: [id], onDelete: Restrict)
- SPEC-0004-REL-012 quoteRevision → QuoteRevision? (SPEC-0005-TBL-005) @relation(fields: [quoteRevisionId], references: [id], onDelete: Restrict)

- Constraint: @@index([leadId])

|SPEC-0004-TBL-001-COL-030|requirementTypes|String|@default("[]")|
- requirementRequests → LeadRequirementRequest[] (SPEC-0004-TBL-005) 
- requirementVersions → RequirementVersion[] (SPEC-0004-TBL-006) 
- quotes → Quote[] (SPEC-0005-TBL-004) 
## SPEC-0004-TBL-005 · LeadRequirementRequest
|SPEC-0004-TBL-005-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0004-TBL-005-COL-002|entityId|Int||
|SPEC-0004-TBL-005-COL-003|leadId|Int||
|SPEC-0004-TBL-005-COL-004|tokenHash|String|@unique|
|SPEC-0004-TBL-005-COL-005|status|String|@default("sent")|
|SPEC-0004-TBL-005-COL-006|answers|Json||
|SPEC-0004-TBL-005-COL-007|expiresAt|DateTime||
|SPEC-0004-TBL-005-COL-008|createdBy|Int||
|SPEC-0004-TBL-005-COL-009|createdAt|DateTime|@default(now())|
|SPEC-0004-TBL-005-COL-010|firstOpenedAt|DateTime?||
|SPEC-0004-TBL-005-COL-011|submittedAt|DateTime?||
|SPEC-0004-TBL-005-COL-012|updatedAt|DateTime|@updatedAt|
- SPEC-0004-REL-011 entity → Entity (SPEC-0003-TBL-001) @relation(fields: [entityId], references: [id])
- SPEC-0004-REL-012 lead → Lead (SPEC-0004-TBL-001) @relation(fields: [entityId, leadId], references: [entityId, id], onDelete: Restrict)
- SPEC-0004-REL-013 creator → User (SPEC-0002-TBL-001) @relation("RequirementRequestCreator", fields: [createdBy], references: [id])
- Constraint: @@index([entityId, leadId])
## SPEC-0004-TBL-006 · RequirementVersion

|SPEC-0004-TBL-001-COL-031|source|String|@default("")|

|SPEC-0004-TBL-001-COL-032|dealValueMinor|BigInt?||
|SPEC-0004-TBL-001-COL-033|dealCurrency|String?||
|SPEC-0004-TBL-001-COL-034|dealValueBaseMinor|BigInt?||

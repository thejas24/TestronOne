# SPEC-0017 · Prisma data dictionary

Schema version: pending · SQLite · [Source](../../../apps/api/prisma/schema.prisma)

Types and attributes are Prisma declarations. ? means nullable. Verify physical constraints and migrations separately. Data classification, entity controls and audit review pending.

## SPEC-0017-TBL-001 · Company

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0017-TBL-001-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0017-TBL-001-COL-002|entityId|Int||
|SPEC-0017-TBL-001-COL-003|reference|String||
|SPEC-0017-TBL-001-COL-004|legalName|String||
|SPEC-0017-TBL-001-COL-005|tradingName|String|@default("")|
|SPEC-0017-TBL-001-COL-006|normalizedName|String||
|SPEC-0017-TBL-001-COL-007|industry|String|@default("")|
|SPEC-0017-TBL-001-COL-008|country|String|@default("")|
|SPEC-0017-TBL-001-COL-009|website|String|@default("")|
|SPEC-0017-TBL-001-COL-010|phone|String|@default("")|
|SPEC-0017-TBL-001-COL-011|email|String|@default("")|
|SPEC-0017-TBL-001-COL-012|classification|String|@default("prospect")|
|SPEC-0017-TBL-001-COL-013|ownerId|Int||
|SPEC-0017-TBL-001-COL-014|parentCompanyId|Int?||
|SPEC-0017-TBL-001-COL-015|archivedAt|DateTime?||
|SPEC-0017-TBL-001-COL-016|archivedBy|Int?||
|SPEC-0017-TBL-001-COL-017|archiveReason|String?||
|SPEC-0017-TBL-001-COL-018|createdBy|Int||
|SPEC-0017-TBL-001-COL-019|createdAt|DateTime|@default(now())|
|SPEC-0017-TBL-001-COL-020|updatedBy|Int?||
|SPEC-0017-TBL-001-COL-021|updatedAt|DateTime|@updatedAt|
|SPEC-0017-TBL-001-COL-022|version|Int|@default(1)|

### Relations and model constraints

- SPEC-0017-REL-001 entity → Entity (SPEC-0003-TBL-001) @relation(fields: [entityId], references: [id])

- SPEC-0017-REL-002 owner → User (SPEC-0002-TBL-001) @relation("CompanyOwner", fields: [ownerId], references: [id])

- SPEC-0017-REL-003 parentCompany → Company? (SPEC-0017-TBL-001) @relation("CompanyParent", fields: [entityId, parentCompanyId], references: [entityId, id])

- childCompanies → Company[] (SPEC-0017-TBL-001) @relation("CompanyParent")

- addresses → CompanyAddress[] (SPEC-0017-TBL-002) 

- facilities → CompanyFacility[] (SPEC-0017-TBL-003) 

- contacts → CompanyContact[] (SPEC-0017-TBL-004) 

- taxRegistrations → CompanyTaxRegistration[] (SPEC-0017-TBL-005) 

- complianceDocuments → CompanyComplianceDocument[] (SPEC-0017-TBL-006) 

- auditLogs → CompanyAuditLog[] (SPEC-0017-TBL-007) 

- leads → Lead[] (SPEC-0004-TBL-001) 

- enquiries → Enquiry[] (SPEC-0014-TBL-001) 
- quotes → Quote[] (SPEC-0005-TBL-004) 

- Constraint: @@unique([entityId, id])

- Constraint: @@unique([entityId, reference])

- Constraint: @@index([entityId])

- Constraint: @@index([entityId, normalizedName])

- Constraint: @@index([ownerId])

## SPEC-0017-TBL-002 · CompanyAddress

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0017-TBL-002-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0017-TBL-002-COL-002|companyId|Int||
|SPEC-0017-TBL-002-COL-003|purpose|String||
|SPEC-0017-TBL-002-COL-004|line1|String|@default("")|
|SPEC-0017-TBL-002-COL-005|line2|String|@default("")|
|SPEC-0017-TBL-002-COL-006|city|String|@default("")|
|SPEC-0017-TBL-002-COL-007|state|String|@default("")|
|SPEC-0017-TBL-002-COL-008|country|String|@default("")|
|SPEC-0017-TBL-002-COL-009|postalCode|String|@default("")|
|SPEC-0017-TBL-002-COL-010|isDefault|Boolean|@default(false)|
|SPEC-0017-TBL-002-COL-011|createdAt|DateTime|@default(now())|
|SPEC-0017-TBL-002-COL-012|updatedAt|DateTime|@updatedAt|

### Relations and model constraints

- SPEC-0017-REL-004 company → Company (SPEC-0017-TBL-001) @relation(fields: [companyId], references: [id], onDelete: Cascade)

- Constraint: @@index([companyId])

- Constraint: @@index([companyId, purpose])

## SPEC-0017-TBL-003 · CompanyFacility

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0017-TBL-003-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0017-TBL-003-COL-002|companyId|Int||
|SPEC-0017-TBL-003-COL-003|name|String||
|SPEC-0017-TBL-003-COL-004|line1|String|@default("")|
|SPEC-0017-TBL-003-COL-005|line2|String|@default("")|
|SPEC-0017-TBL-003-COL-006|city|String|@default("")|
|SPEC-0017-TBL-003-COL-007|state|String|@default("")|
|SPEC-0017-TBL-003-COL-008|country|String|@default("")|
|SPEC-0017-TBL-003-COL-009|postalCode|String|@default("")|
|SPEC-0017-TBL-003-COL-010|createdAt|DateTime|@default(now())|
|SPEC-0017-TBL-003-COL-011|updatedAt|DateTime|@updatedAt|

### Relations and model constraints

- SPEC-0017-REL-005 company → Company (SPEC-0017-TBL-001) @relation(fields: [companyId], references: [id], onDelete: Cascade)

- contacts → CompanyContact[] (SPEC-0017-TBL-004) 

- Constraint: @@unique([companyId, id])

- Constraint: @@index([companyId])

## SPEC-0017-TBL-004 · CompanyContact

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0017-TBL-004-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0017-TBL-004-COL-002|companyId|Int||
|SPEC-0017-TBL-004-COL-003|facilityId|Int?||
|SPEC-0017-TBL-004-COL-004|name|String||
|SPEC-0017-TBL-004-COL-005|role|String|@default("")|
|SPEC-0017-TBL-004-COL-006|department|String|@default("")|
|SPEC-0017-TBL-004-COL-007|email|String|@default("")|
|SPEC-0017-TBL-004-COL-008|phone|String|@default("")|
|SPEC-0017-TBL-004-COL-009|active|Boolean|@default(true)|
|SPEC-0017-TBL-004-COL-010|isPrimary|Boolean|@default(false)|
|SPEC-0017-TBL-004-COL-011|createdAt|DateTime|@default(now())|
|SPEC-0017-TBL-004-COL-012|updatedAt|DateTime|@updatedAt|

### Relations and model constraints

- SPEC-0017-REL-006 company → Company (SPEC-0017-TBL-001) @relation(fields: [companyId], references: [id], onDelete: Cascade)

- SPEC-0017-REL-007 facility → CompanyFacility? (SPEC-0017-TBL-003) @relation(fields: [companyId, facilityId], references: [companyId, id])

- Constraint: @@index([companyId])

- Constraint: @@index([companyId, facilityId])

## SPEC-0017-TBL-005 · CompanyTaxRegistration

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0017-TBL-005-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0017-TBL-005-COL-002|companyId|Int||
|SPEC-0017-TBL-005-COL-003|type|String||
|SPEC-0017-TBL-005-COL-004|number|String||
|SPEC-0017-TBL-005-COL-005|country|String|@default("")|
|SPEC-0017-TBL-005-COL-006|jurisdiction|String|@default("")|
|SPEC-0017-TBL-005-COL-007|issuedAt|DateTime?||
|SPEC-0017-TBL-005-COL-008|expiresAt|DateTime?||
|SPEC-0017-TBL-005-COL-009|verified|Boolean|@default(false)|
|SPEC-0017-TBL-005-COL-010|verifiedAt|DateTime?||
|SPEC-0017-TBL-005-COL-011|verifiedBy|Int?||
|SPEC-0017-TBL-005-COL-012|createdAt|DateTime|@default(now())|
|SPEC-0017-TBL-005-COL-013|updatedAt|DateTime|@updatedAt|

### Relations and model constraints

- SPEC-0017-REL-008 company → Company (SPEC-0017-TBL-001) @relation(fields: [companyId], references: [id], onDelete: Cascade)

- complianceDocuments → CompanyComplianceDocument[] (SPEC-0017-TBL-006) 

- Constraint: @@unique([companyId, id])

- Constraint: @@index([companyId])

- Constraint: @@index([companyId, type])

## SPEC-0017-TBL-006 · CompanyComplianceDocument

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0017-TBL-006-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0017-TBL-006-COL-002|companyId|Int||
|SPEC-0017-TBL-006-COL-003|registrationId|Int?||
|SPEC-0017-TBL-006-COL-004|originalName|String||
|SPEC-0017-TBL-006-COL-005|storedName|String||
|SPEC-0017-TBL-006-COL-006|path|String||
|SPEC-0017-TBL-006-COL-007|mimeType|String||
|SPEC-0017-TBL-006-COL-008|size|Int||
|SPEC-0017-TBL-006-COL-009|uploadedBy|Int||
|SPEC-0017-TBL-006-COL-010|createdAt|DateTime|@default(now())|

### Relations and model constraints

- SPEC-0017-REL-009 company → Company (SPEC-0017-TBL-001) @relation(fields: [companyId], references: [id], onDelete: Cascade)

- SPEC-0017-REL-010 registration → CompanyTaxRegistration? (SPEC-0017-TBL-005) @relation(fields: [companyId, registrationId], references: [companyId, id])

- Constraint: @@index([companyId])

- Constraint: @@index([registrationId])

## SPEC-0017-TBL-007 · CompanyAuditLog

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0017-TBL-007-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0017-TBL-007-COL-002|companyId|Int||
|SPEC-0017-TBL-007-COL-003|editedBy|Int||
|SPEC-0017-TBL-007-COL-004|editKind|String||
|SPEC-0017-TBL-007-COL-005|changes|Json||
|SPEC-0017-TBL-007-COL-006|createdAt|DateTime|@default(now())|

### Relations and model constraints

- SPEC-0017-REL-011 company → Company (SPEC-0017-TBL-001) @relation(fields: [companyId], references: [id], onDelete: Cascade)

- Constraint: @@index([companyId])

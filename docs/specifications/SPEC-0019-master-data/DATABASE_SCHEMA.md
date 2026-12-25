# SPEC-0019 · Prisma data dictionary

Schema version: pending · SQLite · [Source](../../../apps/api/prisma/schema.prisma)

Types and attributes are Prisma declarations. ? means nullable. Verify physical constraints and migrations separately. Data classification, entity controls and audit review pending.

## SPEC-0019-TBL-001 · MasterList

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0019-TBL-008-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0019-TBL-008-COL-002|entityId|Int||
|SPEC-0019-TBL-008-COL-003|exchangeRateId|Int||
|SPEC-0019-TBL-008-COL-004|currency|String||
|SPEC-0019-TBL-008-COL-005|rateBefore|String?||
|SPEC-0019-TBL-008-COL-006|rateAfter|String?||
|SPEC-0019-TBL-008-COL-007|changedById|Int||
|SPEC-0019-TBL-008-COL-008|createdAt|DateTime|@default(now())|
|SPEC-0019-TBL-007-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0019-TBL-007-COL-002|entityId|Int||
|SPEC-0019-TBL-007-COL-003|currency|String||
|SPEC-0019-TBL-007-COL-004|rate|String||
|SPEC-0019-TBL-007-COL-005|active|Boolean|@default(true)|
|SPEC-0019-TBL-007-COL-006|updatedById|Int||
|SPEC-0019-TBL-007-COL-007|createdAt|DateTime|@default(now())|
|SPEC-0019-TBL-007-COL-008|updatedAt|DateTime|@updatedAt|
|SPEC-0019-TBL-006-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0019-TBL-006-COL-002|entityId|Int||
|SPEC-0019-TBL-006-COL-003|kind|String||
|SPEC-0019-TBL-006-COL-004|version|Int||
|SPEC-0019-TBL-006-COL-005|content|Json||
|SPEC-0019-TBL-006-COL-006|status|String|@default("unconfirmed")|
|SPEC-0019-TBL-006-COL-007|note|String|@default("")|
|SPEC-0019-TBL-006-COL-008|changedById|Int||
|SPEC-0019-TBL-006-COL-009|createdAt|DateTime|@default(now())|
|SPEC-0019-TBL-001-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0019-TBL-001-COL-002|category|String||
|SPEC-0019-TBL-001-COL-003|code|String||
|SPEC-0019-TBL-001-COL-004|label|String||
|SPEC-0019-TBL-001-COL-005|entityId|Int?||
|SPEC-0019-TBL-001-COL-006|sortOrder|Int|@default(0)|
|SPEC-0019-TBL-001-COL-007|active|Boolean|@default(true)|
|SPEC-0019-TBL-001-COL-008|metadata|Json?||
|SPEC-0019-TBL-001-COL-009|createdAt|DateTime|@default(now())|
|SPEC-0019-TBL-001-COL-010|updatedAt|DateTime|@updatedAt|

### Relations and model constraints
- SPEC-0019-REL-011 exchangeRate → ExchangeRate (SPEC-0019-TBL-007) @relation(fields: [exchangeRateId], references: [id], onDelete: Restrict)
- SPEC-0019-REL-012 changedBy → User (SPEC-0002-TBL-001) @relation("ExchangeRateAuditAuthor", fields: [changedById], references: [id], onDelete: Restrict)
- Constraint: @@index([exchangeRateId])
- SPEC-0019-REL-009 entity → Entity (SPEC-0003-TBL-001) @relation(fields: [entityId], references: [id], onDelete: Restrict)
- SPEC-0019-REL-010 updatedBy → User (SPEC-0002-TBL-001) @relation("ExchangeRateUpdatedBy", fields: [updatedById], references: [id], onDelete: Restrict)
- audits → ExchangeRateAudit[] (SPEC-0019-TBL-008) 
- Constraint: @@unique([entityId, currency])
- SPEC-0019-REL-007 entity → Entity (SPEC-0003-TBL-001) @relation(fields: [entityId], references: [id], onDelete: Restrict)
- SPEC-0019-REL-008 changedBy → User (SPEC-0002-TBL-001) @relation("QuoteMasterVersionAuthor", fields: [changedById], references: [id], onDelete: Restrict)
- Constraint: @@unique([entityId, kind, version])
- Constraint: @@index([entityId, kind])

## SPEC-0019-TBL-007 · ExchangeRate

- SPEC-0019-REL-001 entity → Entity? (SPEC-0003-TBL-001) @relation(fields: [entityId], references: [id])

- Constraint: @@unique([category, code, entityId])

- Constraint: @@index([category])

- Constraint: @@index([entityId])

## SPEC-0019-TBL-008 · ExchangeRateAudit

## SPEC-0019-TBL-002 · RequirementCategory

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0019-TBL-002-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0019-TBL-002-COL-002|code|String|@unique|
|SPEC-0019-TBL-002-COL-003|label|String||
|SPEC-0019-TBL-002-COL-004|sortOrder|Int|@default(0)|
|SPEC-0019-TBL-002-COL-005|active|Boolean|@default(true)|

### Relations and model constraints

- subcategories → RequirementSubcategory[] (SPEC-0019-TBL-003) 

- questionnaireMappings → QuestionnaireMapping[] (SPEC-0019-TBL-004) 

## SPEC-0019-TBL-003 · RequirementSubcategory

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0019-TBL-003-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0019-TBL-003-COL-002|categoryId|Int||
|SPEC-0019-TBL-003-COL-003|code|String||
|SPEC-0019-TBL-003-COL-004|label|String||
|SPEC-0019-TBL-003-COL-005|sortOrder|Int|@default(0)|
|SPEC-0019-TBL-003-COL-006|active|Boolean|@default(true)|

### Relations and model constraints

- SPEC-0019-REL-002 category → RequirementCategory (SPEC-0019-TBL-002) @relation(fields: [categoryId], references: [id])

- questionnaireMappings → QuestionnaireMapping[] (SPEC-0019-TBL-004) 

- Constraint: @@unique([categoryId, code])

- Constraint: @@unique([categoryId, id])

## SPEC-0019-TBL-004 · QuestionnaireMapping

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0019-TBL-004-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0019-TBL-004-COL-002|formCode|String|@unique|
|SPEC-0019-TBL-004-COL-003|title|String||
|SPEC-0019-TBL-004-COL-004|categoryId|Int||
|SPEC-0019-TBL-004-COL-005|subcategoryId|Int?||
|SPEC-0019-TBL-004-COL-006|sortOrder|Int|@default(0)|
|SPEC-0019-TBL-004-COL-007|active|Boolean|@default(true)|
|SPEC-0019-TBL-004-COL-008|createdAt|DateTime|@default(now())|

### Relations and model constraints

- SPEC-0019-REL-003 category → RequirementCategory (SPEC-0019-TBL-002) @relation(fields: [categoryId], references: [id])

- SPEC-0019-REL-004 subcategory → RequirementSubcategory? (SPEC-0019-TBL-003) @relation(fields: [categoryId, subcategoryId], references: [categoryId, id])

- Constraint: @@index([categoryId])
## SPEC-0019-TBL-006 · QuoteMasterVersion

- auditLogs → MasterListAuditLog[] (SPEC-0019-TBL-002) 
## SPEC-0019-TBL-002 · MasterListAuditLog
|SPEC-0019-TBL-002-COL-002|masterListId|Int||
|SPEC-0019-TBL-002-COL-003|actorId|Int||
|SPEC-0019-TBL-002-COL-004|action|String||
|SPEC-0019-TBL-002-COL-005|before|Json?||
|SPEC-0019-TBL-002-COL-006|after|Json?||
|SPEC-0019-TBL-002-COL-007|createdAt|DateTime|@default(now())|
- SPEC-0019-REL-002 masterList → MasterList (SPEC-0019-TBL-001) @relation(fields: [masterListId], references: [id], onDelete: Restrict)
- SPEC-0019-REL-003 actor → User (SPEC-0002-TBL-001) @relation(fields: [actorId], references: [id], onDelete: Restrict)
- Constraint: @@index([masterListId])
- Constraint: @@index([actorId])
## SPEC-0019-TBL-003 · RequirementCategory
|SPEC-0019-TBL-003-COL-002|code|String|@unique|
|SPEC-0019-TBL-003-COL-003|label|String||
|SPEC-0019-TBL-003-COL-004|sortOrder|Int|@default(0)|
|SPEC-0019-TBL-003-COL-005|active|Boolean|@default(true)|
- subcategories → RequirementSubcategory[] (SPEC-0019-TBL-004) 
- questionnaireMappings → QuestionnaireMapping[] (SPEC-0019-TBL-005) 
## SPEC-0019-TBL-004 · RequirementSubcategory
|SPEC-0019-TBL-004-COL-002|categoryId|Int||
|SPEC-0019-TBL-004-COL-003|code|String||
|SPEC-0019-TBL-004-COL-004|label|String||
|SPEC-0019-TBL-004-COL-005|sortOrder|Int|@default(0)|
|SPEC-0019-TBL-004-COL-006|active|Boolean|@default(true)|
- SPEC-0019-REL-004 category → RequirementCategory (SPEC-0019-TBL-003) @relation(fields: [categoryId], references: [id])
- questionnaireMappings → QuestionnaireMapping[] (SPEC-0019-TBL-005) 
## SPEC-0019-TBL-005 · QuestionnaireMapping
|SPEC-0019-TBL-005-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0019-TBL-005-COL-002|formCode|String|@unique|
|SPEC-0019-TBL-005-COL-003|title|String||
|SPEC-0019-TBL-005-COL-004|categoryId|Int||
|SPEC-0019-TBL-005-COL-005|subcategoryId|Int?||
|SPEC-0019-TBL-005-COL-006|sortOrder|Int|@default(0)|
|SPEC-0019-TBL-005-COL-007|active|Boolean|@default(true)|
|SPEC-0019-TBL-005-COL-008|createdAt|DateTime|@default(now())|
- SPEC-0019-REL-005 category → RequirementCategory (SPEC-0019-TBL-003) @relation(fields: [categoryId], references: [id])
- SPEC-0019-REL-006 subcategory → RequirementSubcategory? (SPEC-0019-TBL-004) @relation(fields: [categoryId, subcategoryId], references: [categoryId, id])

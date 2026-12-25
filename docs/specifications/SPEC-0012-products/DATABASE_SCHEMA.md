# SPEC-0012 · Prisma data dictionary

Schema version: pending · SQLite · [Source](../../../apps/api/prisma/schema.prisma)

Types and attributes are Prisma declarations. ? means nullable. Verify physical constraints and migrations separately. Data classification, entity controls and audit review pending.

## SPEC-0012-TBL-001 · Product

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0012-TBL-001-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0012-TBL-001-COL-002|entityId|Int||
|SPEC-0012-TBL-001-COL-003|code|String||
|SPEC-0012-TBL-001-COL-004|description|String||
|SPEC-0012-TBL-001-COL-005|material|String|@default("")|
|SPEC-0012-TBL-001-COL-006|hsnCode|String|@default("")|
|SPEC-0012-TBL-001-COL-007|unit|String|@default("pcs")|

### Relations and model constraints

- SPEC-0012-REL-001 entity → Entity (SPEC-0003-TBL-001) @relation(fields: [entityId], references: [id])

## SPEC-0012-TBL-002 · ProductFieldDefinition

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0012-TBL-002-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0012-TBL-002-COL-002|entityId|Int||
|SPEC-0012-TBL-002-COL-003|key|String||
|SPEC-0012-TBL-002-COL-004|label|String||
|SPEC-0012-TBL-002-COL-005|type|String||
|SPEC-0012-TBL-002-COL-006|options|Json||
|SPEC-0012-TBL-002-COL-007|required|Boolean|@default(false)|
|SPEC-0012-TBL-002-COL-008|showInWizard|Boolean|@default(false)|
|SPEC-0012-TBL-002-COL-009|position|Int|@default(0)|
|SPEC-0012-TBL-002-COL-010|active|Boolean|@default(true)|
|SPEC-0012-TBL-002-COL-011|createdAt|DateTime|@default(now())|
|SPEC-0012-TBL-002-COL-012|updatedAt|DateTime|@updatedAt|

### Relations and model constraints

- SPEC-0012-REL-002 entity → Entity (SPEC-0003-TBL-001) @relation(fields: [entityId], references: [id], onDelete: Restrict)

- Constraint: @@unique([entityId, key])

- Constraint: @@index([entityId])

## SPEC-0012-TBL-003 · ProductCostAudit

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0012-TBL-003-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0012-TBL-003-COL-002|entityId|Int||
|SPEC-0012-TBL-003-COL-003|productId|Int||
|SPEC-0012-TBL-003-COL-004|changedById|Int||
|SPEC-0012-TBL-003-COL-005|costsBefore|Json||
|SPEC-0012-TBL-003-COL-006|costsAfter|Json||
|SPEC-0012-TBL-003-COL-007|pricesBefore|Json||
|SPEC-0012-TBL-003-COL-008|pricesAfter|Json||
|SPEC-0012-TBL-003-COL-009|createdAt|DateTime|@default(now())|

### Relations and model constraints

- SPEC-0012-REL-003 product → Product (SPEC-0012-TBL-001) @relation(fields: [productId], references: [id], onDelete: Restrict)

- SPEC-0012-REL-004 changedBy → User (SPEC-0002-TBL-001) @relation("ProductCostAuditAuthor", fields: [changedById], references: [id], onDelete: Restrict)

- Constraint: @@index([productId])

- Constraint: @@index([entityId])

## SPEC-0012-TBL-004 · MachineModel

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0012-TBL-004-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0012-TBL-004-COL-002|entityId|Int||
|SPEC-0012-TBL-004-COL-003|code|String||
|SPEC-0012-TBL-004-COL-004|name|String||
|SPEC-0012-TBL-004-COL-005|description|String|@default("")|
|SPEC-0012-TBL-004-COL-006|industryCodes|Json||
|SPEC-0012-TBL-004-COL-007|summary|String|@default("")|
|SPEC-0012-TBL-004-COL-008|spec|String|@default("")|
|SPEC-0012-TBL-004-COL-009|confirmed|Boolean|@default(false)|
|SPEC-0012-TBL-004-COL-010|active|Boolean|@default(true)|
|SPEC-0012-TBL-004-COL-011|version|Int|@default(1)|
|SPEC-0012-TBL-004-COL-012|updatedById|Int||
|SPEC-0012-TBL-004-COL-013|createdAt|DateTime|@default(now())|
|SPEC-0012-TBL-004-COL-014|updatedAt|DateTime|@updatedAt|

### Relations and model constraints

- SPEC-0012-REL-005 entity → Entity (SPEC-0003-TBL-001) @relation(fields: [entityId], references: [id], onDelete: Restrict)

- SPEC-0012-REL-006 updatedBy → User (SPEC-0002-TBL-001) @relation("MachineModelUpdatedBy", fields: [updatedById], references: [id], onDelete: Restrict)

- lines → MachineModelLine[] (SPEC-0012-TBL-005) 

- audits → MachineModelAudit[] (SPEC-0012-TBL-006) 

- Constraint: @@unique([entityId, code])

- Constraint: @@index([entityId])

## SPEC-0012-TBL-005 · MachineModelLine

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0012-TBL-005-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0012-TBL-005-COL-002|entityId|Int||
|SPEC-0012-TBL-005-COL-003|modelId|Int||
|SPEC-0012-TBL-005-COL-004|position|Int|@default(0)|
|SPEC-0012-TBL-005-COL-005|grp|String|@default("")|
|SPEC-0012-TBL-005-COL-006|productId|Int?||
|SPEC-0012-TBL-005-COL-007|item|String||
|SPEC-0012-TBL-005-COL-008|spec|String|@default("")|
|SPEC-0012-TBL-005-COL-009|qty|String|@default("1")|
|SPEC-0012-TBL-005-COL-010|unit|String|@default("no.")|
|SPEC-0012-TBL-005-COL-011|optional|Boolean|@default(false)|
|SPEC-0012-TBL-005-COL-012|note|String|@default("")|

### Relations and model constraints

- SPEC-0012-REL-007 model → MachineModel (SPEC-0012-TBL-004) @relation(fields: [modelId], references: [id], onDelete: Restrict)

- SPEC-0012-REL-008 product → Product? (SPEC-0012-TBL-001) @relation(fields: [productId], references: [id], onDelete: Restrict)

- Constraint: @@index([modelId])

- Constraint: @@index([entityId])

## SPEC-0012-TBL-006 · MachineModelAudit

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0012-TBL-006-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0012-TBL-006-COL-002|entityId|Int||
|SPEC-0012-TBL-006-COL-003|modelId|Int||
|SPEC-0012-TBL-006-COL-004|version|Int||
|SPEC-0012-TBL-006-COL-005|action|String||
|SPEC-0012-TBL-006-COL-006|changedById|Int||
|SPEC-0012-TBL-006-COL-007|before|Json||
|SPEC-0012-TBL-006-COL-008|after|Json||
|SPEC-0012-TBL-006-COL-009|createdAt|DateTime|@default(now())|

### Relations and model constraints

- SPEC-0012-REL-009 model → MachineModel (SPEC-0012-TBL-004) @relation(fields: [modelId], references: [id], onDelete: Restrict)

- SPEC-0012-REL-010 changedBy → User (SPEC-0002-TBL-001) @relation("MachineModelAuditAuthor", fields: [changedById], references: [id], onDelete: Restrict)

- Constraint: @@index([modelId])

- Constraint: @@index([entityId])

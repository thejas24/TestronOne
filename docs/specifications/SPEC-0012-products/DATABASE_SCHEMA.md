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

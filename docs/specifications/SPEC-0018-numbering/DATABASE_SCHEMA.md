# SPEC-0018 · Prisma data dictionary

Schema version: pending · SQLite · [Source](../../../apps/api/prisma/schema.prisma)

Types and attributes are Prisma declarations. ? means nullable. Verify physical constraints and migrations separately. Data classification, entity controls and audit review pending.

## SPEC-0018-TBL-001 · NumberingConfiguration

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0018-TBL-001-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0018-TBL-001-COL-002|entityId|Int||
|SPEC-0018-TBL-001-COL-003|documentType|String||
|SPEC-0018-TBL-001-COL-004|prefix|String||
|SPEC-0018-TBL-001-COL-005|suffix|String|@default("")|
|SPEC-0018-TBL-001-COL-006|padding|Int|@default(6)|
|SPEC-0018-TBL-001-COL-007|periodType|String|@default("none")|
|SPEC-0018-TBL-001-COL-008|resetPolicy|String|@default("never")|
|SPEC-0018-TBL-001-COL-009|version|Int|@default(1)|
|SPEC-0018-TBL-001-COL-010|active|Boolean|@default(true)|
|SPEC-0018-TBL-001-COL-011|createdBy|Int||
|SPEC-0018-TBL-001-COL-012|createdAt|DateTime|@default(now())|
|SPEC-0018-TBL-001-COL-013|updatedAt|DateTime|@updatedAt|

### Relations and model constraints

- SPEC-0018-REL-001 entity → Entity (SPEC-0003-TBL-001) @relation(fields: [entityId], references: [id])

- allocations → NumberingAllocation[] (SPEC-0018-TBL-002) 

- Constraint: @@index([entityId, documentType, active])

- Constraint: @@unique([entityId, documentType, version])

- Constraint: @@unique([entityId, documentType, id])

## SPEC-0018-TBL-002 · NumberingAllocation

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0018-TBL-002-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0018-TBL-002-COL-002|entityId|Int||
|SPEC-0018-TBL-002-COL-003|documentType|String||
|SPEC-0018-TBL-002-COL-004|periodKey|String|@default("")|
|SPEC-0018-TBL-002-COL-005|reference|String||
|SPEC-0018-TBL-002-COL-006|sequenceValue|Int||
|SPEC-0018-TBL-002-COL-007|configId|Int||
|SPEC-0018-TBL-002-COL-008|allocatedAt|DateTime|@default(now())|

### Relations and model constraints

- SPEC-0018-REL-002 entity → Entity (SPEC-0003-TBL-001) @relation(fields: [entityId], references: [id])

- SPEC-0018-REL-003 config → NumberingConfiguration (SPEC-0018-TBL-001) @relation(fields: [entityId, documentType, configId], references: [entityId, documentType, id])

- Constraint: @@unique([entityId, documentType, reference])

- Constraint: @@index([entityId, documentType, periodKey])

## SPEC-0018-TBL-003 · NumberingSequenceState

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0018-TBL-003-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0018-TBL-003-COL-002|entityId|Int||
|SPEC-0018-TBL-003-COL-003|documentType|String||
|SPEC-0018-TBL-003-COL-004|periodKey|String|@default("")|
|SPEC-0018-TBL-003-COL-005|currentValue|Int|@default(0)|
|SPEC-0018-TBL-003-COL-006|updatedAt|DateTime|@updatedAt|

### Relations and model constraints

- SPEC-0018-REL-004 entity → Entity (SPEC-0003-TBL-001) @relation(fields: [entityId], references: [id])

- Constraint: @@unique([entityId, documentType, periodKey])

## SPEC-0018-TBL-004 · NumberSequence

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0018-TBL-004-COL-001|key|String|@id|
|SPEC-0018-TBL-004-COL-002|value|Int|@default(0)|

### Relations and model constraints

None declared.

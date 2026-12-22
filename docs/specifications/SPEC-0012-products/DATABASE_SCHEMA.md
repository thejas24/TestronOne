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

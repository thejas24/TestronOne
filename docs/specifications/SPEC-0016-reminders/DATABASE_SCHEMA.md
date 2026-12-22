# SPEC-0016 · Prisma data dictionary

Schema version: pending · SQLite · [Source](../../../apps/api/prisma/schema.prisma)

Types and attributes are Prisma declarations. ? means nullable. Verify physical constraints and migrations separately. Data classification, entity controls and audit review pending.

## SPEC-0016-TBL-001 · ReminderDigestSend

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0016-TBL-001-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0016-TBL-001-COL-002|sentOn|String||
|SPEC-0016-TBL-001-COL-003|ownerId|Int||
|SPEC-0016-TBL-001-COL-004|entityId|Int||
|SPEC-0016-TBL-001-COL-005|leadCount|Int||
|SPEC-0016-TBL-001-COL-006|createdAt|DateTime|@default(now())|

### Relations and model constraints

- SPEC-0016-REL-001 owner → User (SPEC-0002-TBL-001) @relation(fields: [ownerId], references: [id])

- SPEC-0016-REL-002 entity → Entity (SPEC-0003-TBL-001) @relation(fields: [entityId], references: [id])

- Constraint: @@unique([sentOn, ownerId, entityId])

- Constraint: @@index([sentOn])

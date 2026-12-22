# SPEC-0010 · Prisma data dictionary

Schema version: pending · SQLite · [Source](../../../apps/api/prisma/schema.prisma)

Types and attributes are Prisma declarations. ? means nullable. Verify physical constraints and migrations separately. Data classification, entity controls and audit review pending.

## SPEC-0010-TBL-001 · UserEntityAccess

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0010-TBL-001-COL-001|userId|Int||
|SPEC-0010-TBL-001-COL-002|entityId|Int||

### Relations and model constraints

- SPEC-0010-REL-001 user → User (SPEC-0002-TBL-001) @relation(fields: [userId], references: [id], onDelete: Cascade)

- SPEC-0010-REL-002 entity → Entity (SPEC-0003-TBL-001) @relation(fields: [entityId], references: [id], onDelete: Cascade)

- Constraint: @@id([userId, entityId])

- Constraint: @@index([entityId])

## SPEC-0010-TBL-002 · UserModuleGrant

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0010-TBL-002-COL-001|userId|Int||
|SPEC-0010-TBL-002-COL-002|module|String||

### Relations and model constraints

- SPEC-0010-REL-003 user → User (SPEC-0002-TBL-001) @relation(fields: [userId], references: [id], onDelete: Cascade)

- Constraint: @@unique([userId, module])

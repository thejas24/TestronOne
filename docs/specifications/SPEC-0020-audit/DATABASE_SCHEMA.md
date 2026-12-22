# SPEC-0020 · Prisma data dictionary

Schema version: pending · SQLite · [Source](../../../apps/api/prisma/schema.prisma)

Types and attributes are Prisma declarations. ? means nullable. Verify physical constraints and migrations separately. Data classification, entity controls and audit review pending.

## SPEC-0020-TBL-001 · EditAuditLog

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0020-TBL-001-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0020-TBL-001-COL-002|leadId|Int||
|SPEC-0020-TBL-001-COL-003|activityId|Int?||
|SPEC-0020-TBL-001-COL-004|editedBy|Int||
|SPEC-0020-TBL-001-COL-005|editKind|String||
|SPEC-0020-TBL-001-COL-006|changes|Json||
|SPEC-0020-TBL-001-COL-007|createdAt|DateTime|@default(now())|

### Relations and model constraints

- SPEC-0020-REL-001 lead → Lead (SPEC-0004-TBL-001) @relation(fields: [leadId], references: [id], onDelete: Cascade)

- SPEC-0020-REL-002 activity → Activity? (SPEC-0004-TBL-003) @relation(fields: [activityId], references: [id], onDelete: SetNull)

- SPEC-0020-REL-003 editor → User (SPEC-0002-TBL-001) @relation(fields: [editedBy], references: [id])

- Constraint: @@index([leadId])

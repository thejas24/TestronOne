# SPEC-0014 · Prisma data dictionary

Schema version: pending · SQLite · [Source](../../../apps/api/prisma/schema.prisma)

Types and attributes are Prisma declarations. ? means nullable. Verify physical constraints and migrations separately. Data classification, entity controls and audit review pending.

## SPEC-0014-TBL-001 · Enquiry

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0014-TBL-001-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0014-TBL-001-COL-002|entityId|Int||
|SPEC-0014-TBL-001-COL-003|companyId|Int?||
|SPEC-0014-TBL-001-COL-004|sourceName|String|@default("")|
|SPEC-0014-TBL-001-COL-005|sourceCompanyName|String|@default("")|
|SPEC-0014-TBL-001-COL-006|sourceEmail|String|@default("")|
|SPEC-0014-TBL-001-COL-007|sourcePhone|String|@default("")|
|SPEC-0014-TBL-001-COL-008|sourceCountry|String|@default("")|
|SPEC-0014-TBL-001-COL-009|rawPayload|Json||
|SPEC-0014-TBL-001-COL-010|status|String|@default("new")|
|SPEC-0014-TBL-001-COL-011|qualifiedLeadId|Int?|@unique|
|SPEC-0014-TBL-001-COL-012|submittedAt|DateTime|@default(now())|
|SPEC-0014-TBL-001-COL-013|createdAt|DateTime|@default(now())|
|SPEC-0014-TBL-001-COL-014|handledBy|Int?||
|SPEC-0014-TBL-001-COL-015|handledAt|DateTime?||
|SPEC-0014-TBL-001-COL-016|closeReason|String?||
|SPEC-0014-TBL-001-COL-017|assignedTo|Int?||
|SPEC-0014-TBL-001-COL-018|contactedAt|DateTime?||
|SPEC-0014-TBL-001-COL-019|contactedBy|Int?||
|SPEC-0014-TBL-001-COL-020|contactNote|String?||

### Relations and model constraints

- SPEC-0014-REL-001 entity → Entity (SPEC-0003-TBL-001) @relation(fields: [entityId], references: [id])

- SPEC-0014-REL-002 company → Company? (SPEC-0017-TBL-001) @relation(fields: [entityId, companyId], references: [entityId, id])

- SPEC-0014-REL-003 qualifiedLead → Lead? (SPEC-0004-TBL-001) @relation(fields: [entityId, qualifiedLeadId], references: [entityId, id])
- SPEC-0014-REL-004 handler → User? (SPEC-0002-TBL-001) @relation("EnquiryHandledBy", fields: [handledBy], references: [id], onDelete: Restrict)
- SPEC-0014-REL-005 assignee → User? (SPEC-0002-TBL-001) @relation("EnquiryAssignedTo", fields: [assignedTo], references: [id], onDelete: Restrict)
- SPEC-0014-REL-006 contacter → User? (SPEC-0002-TBL-001) @relation("EnquiryContactedBy", fields: [contactedBy], references: [id], onDelete: Restrict)

- Constraint: @@unique([entityId, qualifiedLeadId])

- Constraint: @@index([entityId])

- Constraint: @@index([status])

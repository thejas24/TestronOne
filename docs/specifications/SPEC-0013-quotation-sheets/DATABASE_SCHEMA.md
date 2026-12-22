# SPEC-0013 · Prisma data dictionary

Schema version: pending · SQLite · [Source](../../../apps/api/prisma/schema.prisma)

Types and attributes are Prisma declarations. ? means nullable. Verify physical constraints and migrations separately. Data classification, entity controls and audit review pending.

## SPEC-0013-TBL-001 · QuotationWizardLayout

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0013-TBL-001-COL-001|id|Int|@id @default(1)|
|SPEC-0013-TBL-001-COL-002|headings|Json||
|SPEC-0013-TBL-001-COL-003|wizardStepEpoch|Int|@default(0)|
|SPEC-0013-TBL-001-COL-004|updatedAt|DateTime|@updatedAt|

### Relations and model constraints

None declared.

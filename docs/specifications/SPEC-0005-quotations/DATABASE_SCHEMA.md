# SPEC-0005 · Prisma data dictionary

Schema version: pending · SQLite · [Source](../../../apps/api/prisma/schema.prisma)

Types and attributes are Prisma declarations. ? means nullable. Verify physical constraints and migrations separately. Data classification, entity controls and audit review pending.

## SPEC-0005-TBL-001 · Quotation

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0005-TBL-001-COL-001|id|Int|@id @default(autoincrement())|

### Relations and model constraints

None declared.

## SPEC-0005-TBL-002 · QuotationLineItem

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0005-TBL-002-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0005-TBL-002-COL-002|quotationId|Int||
|SPEC-0005-TBL-002-COL-003|sortOrder|Int||
|SPEC-0005-TBL-002-COL-004|description|String||
|SPEC-0005-TBL-002-COL-005|material|String||
|SPEC-0005-TBL-002-COL-006|hsnCode|String||
|SPEC-0005-TBL-002-COL-007|qty|Float||
|SPEC-0005-TBL-002-COL-008|unit|String||
|SPEC-0005-TBL-002-COL-009|unitPrice|Float||
|SPEC-0005-TBL-002-COL-010|lineTotal|Float||
|SPEC-0005-TBL-002-COL-011|unitPriceMinor|BigInt?||
|SPEC-0005-TBL-002-COL-012|lineTotalMinor|BigInt?||

### Relations and model constraints

- SPEC-0005-REL-001 quotation → Quotation (SPEC-0005-TBL-001) @relation(fields: [quotationId], references: [id], onDelete: Cascade)

- Constraint: @@index([quotationId])

## SPEC-0005-TBL-003 · QuotationRevisionSnapshot

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0005-TBL-003-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0005-TBL-003-COL-002|quotationId|Int||
|SPEC-0005-TBL-003-COL-003|revision|Int||
|SPEC-0005-TBL-003-COL-004|quotationNumber|String||
|SPEC-0005-TBL-003-COL-005|issuingEntityCode|String||
|SPEC-0005-TBL-003-COL-006|currency|String||
|SPEC-0005-TBL-003-COL-007|taxPercent|Float?||
|SPEC-0005-TBL-003-COL-008|taxAmount|Float?||
|SPEC-0005-TBL-003-COL-009|subtotal|Float||
|SPEC-0005-TBL-003-COL-010|grandTotal|Float||
|SPEC-0005-TBL-003-COL-011|subtotalMinor|BigInt?||
|SPEC-0005-TBL-003-COL-012|taxAmountMinor|BigInt?||
|SPEC-0005-TBL-003-COL-013|grandTotalMinor|BigInt?||
|SPEC-0005-TBL-003-COL-014|paymentTerms|String||
|SPEC-0005-TBL-003-COL-015|deliveryTerms|String||
|SPEC-0005-TBL-003-COL-016|warrantyTerms|String||
|SPEC-0005-TBL-003-COL-017|validityDays|Int||
|SPEC-0005-TBL-003-COL-018|lineItems|Json||
|SPEC-0005-TBL-003-COL-019|releasedAt|DateTime||
|SPEC-0005-TBL-003-COL-020|createdAt|DateTime|@default(now())|

### Relations and model constraints

- SPEC-0005-REL-002 quotation → Quotation (SPEC-0005-TBL-001) @relation(fields: [quotationId], references: [id], onDelete: Cascade)

- Constraint: @@unique([quotationId, revision])

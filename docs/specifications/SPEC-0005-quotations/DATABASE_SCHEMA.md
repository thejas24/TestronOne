# SPEC-0005 · Prisma data dictionary

Schema version: pending · SQLite · [Source](../../../apps/api/prisma/schema.prisma)

Types and attributes are Prisma declarations. ? means nullable. Verify physical constraints and migrations separately. Data classification, entity controls and audit review pending.

## SPEC-0005-TBL-001 · Quotation

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0005-TBL-007-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0005-TBL-007-COL-002|entityId|Int||
|SPEC-0005-TBL-007-COL-003|quoteId|Int||
|SPEC-0005-TBL-007-COL-004|quoteRevisionId|Int?||
|SPEC-0005-TBL-007-COL-005|type|String||
|SPEC-0005-TBL-007-COL-006|actorId|Int||
|SPEC-0005-TBL-007-COL-007|comment|String?||
|SPEC-0005-TBL-007-COL-008|data|Json?||
|SPEC-0005-TBL-007-COL-009|createdAt|DateTime|@default(now())|
|SPEC-0005-TBL-006-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0005-TBL-006-COL-002|entityId|Int||
|SPEC-0005-TBL-006-COL-003|quoteRevisionId|Int||
|SPEC-0005-TBL-006-COL-004|part|String||
|SPEC-0005-TBL-006-COL-005|lineKey|String||
|SPEC-0005-TBL-006-COL-006|position|Int||
|SPEC-0005-TBL-006-COL-007|description|String||
|SPEC-0005-TBL-006-COL-008|itemCode|String|@default("")|
|SPEC-0005-TBL-006-COL-009|quantity|String||
|SPEC-0005-TBL-006-COL-010|unit|String|@default("")|
|SPEC-0005-TBL-006-COL-011|hsnSac|String|@default("")|
|SPEC-0005-TBL-006-COL-012|rateMinor|BigInt?||
|SPEC-0005-TBL-006-COL-013|amountMinor|BigInt?||
|SPEC-0005-TBL-005-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0005-TBL-005-COL-002|entityId|Int||
|SPEC-0005-TBL-005-COL-003|quoteId|Int||
|SPEC-0005-TBL-005-COL-004|revision|Int||
|SPEC-0005-TBL-005-COL-005|requirementVersionId|Int?||
|SPEC-0005-TBL-005-COL-006|status|String|@default("draft")|
|SPEC-0005-TBL-005-COL-007|state|Json||
|SPEC-0005-TBL-005-COL-008|wizardStep|Int|@default(0)|
|SPEC-0005-TBL-005-COL-009|snapshot|Json?||
|SPEC-0005-TBL-005-COL-010|masterVersionIds|Json?||
|SPEC-0005-TBL-005-COL-011|currency|String||
|SPEC-0005-TBL-005-COL-012|placeOfSupply|String?||
|SPEC-0005-TBL-005-COL-013|subtotalMinor|BigInt?||
|SPEC-0005-TBL-005-COL-014|discountMinor|BigInt?||
|SPEC-0005-TBL-005-COL-015|chargesMinor|BigInt?||
|SPEC-0005-TBL-005-COL-016|beforeTaxMinor|BigInt?||
|SPEC-0005-TBL-005-COL-017|taxMinor|BigInt?||
|SPEC-0005-TBL-005-COL-018|totalMinor|BigInt?||
|SPEC-0005-TBL-005-COL-019|taxLines|Json?||
|SPEC-0005-TBL-005-COL-020|validUntil|DateTime?||
|SPEC-0005-TBL-005-COL-021|requoteCategory|String?||
|SPEC-0005-TBL-005-COL-022|requoteReason|String?||
|SPEC-0005-TBL-005-COL-023|requirementChanged|Boolean|@default(false)|
|SPEC-0005-TBL-005-COL-024|customer|Json?||
|SPEC-0005-TBL-005-COL-025|changeList|Json?||
|SPEC-0005-TBL-005-COL-026|sentAt|DateTime?||
|SPEC-0005-TBL-005-COL-027|sentChannel|String?||
|SPEC-0005-TBL-005-COL-028|createdById|Int||
|SPEC-0005-TBL-005-COL-029|createdAt|DateTime|@default(now())|
|SPEC-0005-TBL-005-COL-030|updatedAt|DateTime|@updatedAt|
|SPEC-0005-TBL-005-COL-031|submittedById|Int?||
|SPEC-0005-TBL-005-COL-032|submittedAt|DateTime?||
|SPEC-0005-TBL-005-COL-033|approvedById|Int?||
|SPEC-0005-TBL-005-COL-034|approvedAt|DateTime?||
|SPEC-0005-TBL-005-COL-035|returnedById|Int?||
|SPEC-0005-TBL-005-COL-036|returnedAt|DateTime?||
|SPEC-0005-TBL-005-COL-037|returnComment|String?||
|SPEC-0005-TBL-005-COL-038|discardedById|Int?||
|SPEC-0005-TBL-005-COL-039|discardedAt|DateTime?||
|SPEC-0005-TBL-005-COL-040|discardReason|String?||
|SPEC-0005-TBL-005-COL-041|lockVersion|Int|@default(1)|
|SPEC-0005-TBL-005-COL-042|baseCurrency|String?||
|SPEC-0005-TBL-005-COL-043|exchangeRate|String?||
|SPEC-0005-TBL-005-COL-044|exchangeRateSource|String?||
|SPEC-0005-TBL-005-COL-045|beforeTaxBaseMinor|BigInt?||
|SPEC-0005-TBL-005-COL-046|totalBaseMinor|BigInt?||
|SPEC-0005-TBL-005-COL-047|updatedById|Int?||
|SPEC-0005-TBL-004-COL-001|id|Int|@id @default(autoincrement())|
|SPEC-0005-TBL-004-COL-002|entityId|Int||
|SPEC-0005-TBL-004-COL-003|leadId|Int||
|SPEC-0005-TBL-004-COL-004|companyId|Int||
|SPEC-0005-TBL-004-COL-005|number|String?||
|SPEC-0005-TBL-004-COL-006|status|String|@default("open")|
|SPEC-0005-TBL-004-COL-007|enquiryRef|String|@default("")|
|SPEC-0005-TBL-004-COL-008|outcome|String?||
|SPEC-0005-TBL-004-COL-009|outcomeAt|DateTime?||
|SPEC-0005-TBL-004-COL-010|outcomeById|Int?||
|SPEC-0005-TBL-004-COL-011|outcomeReason|String?||
|SPEC-0005-TBL-004-COL-012|outcomeNotes|String?||
|SPEC-0005-TBL-004-COL-013|cancelledAt|DateTime?||
|SPEC-0005-TBL-004-COL-014|cancelledById|Int?||
|SPEC-0005-TBL-004-COL-015|cancelReason|String?||
|SPEC-0005-TBL-004-COL-016|createdById|Int||
|SPEC-0005-TBL-004-COL-017|createdAt|DateTime|@default(now())|
|SPEC-0005-TBL-004-COL-018|updatedAt|DateTime|@updatedAt|
|SPEC-0005-TBL-001-COL-001|id|Int|@id @default(autoincrement())|

### Relations and model constraints
- SPEC-0005-REL-017 quote → Quote (SPEC-0005-TBL-004) @relation(fields: [entityId, quoteId], references: [entityId, id], onDelete: Restrict)
- SPEC-0005-REL-018 quoteRevision → QuoteRevision? (SPEC-0005-TBL-005) @relation(fields: [quoteRevisionId], references: [id], onDelete: Restrict)
- SPEC-0005-REL-019 actor → User (SPEC-0002-TBL-001) @relation("QuoteEventActor", fields: [actorId], references: [id], onDelete: Restrict)
- Constraint: @@index([quoteId, createdAt])
- Constraint: @@index([entityId, type])
- SPEC-0005-REL-016 quoteRevision → QuoteRevision (SPEC-0005-TBL-005) @relation(fields: [entityId, quoteRevisionId], references: [entityId, id], onDelete: Restrict)
- Constraint: @@unique([quoteRevisionId, part, lineKey])
- Constraint: @@index([entityId, itemCode])
## SPEC-0005-TBL-007 · QuoteEvent
- SPEC-0005-REL-008 quote → Quote (SPEC-0005-TBL-004) @relation(fields: [entityId, quoteId], references: [entityId, id], onDelete: Restrict)
- SPEC-0005-REL-009 requirementVersion → RequirementVersion? (SPEC-0004-TBL-006) @relation(fields: [entityId, requirementVersionId], references: [entityId, id], onDelete: Restrict)
- SPEC-0005-REL-010 createdBy → User (SPEC-0002-TBL-001) @relation("QuoteRevisionCreator", fields: [createdById], references: [id], onDelete: Restrict)
- SPEC-0005-REL-011 submittedBy → User? (SPEC-0002-TBL-001) @relation("QuoteRevisionSubmitter", fields: [submittedById], references: [id], onDelete: Restrict)
- SPEC-0005-REL-012 approvedBy → User? (SPEC-0002-TBL-001) @relation("QuoteRevisionApprover", fields: [approvedById], references: [id], onDelete: Restrict)
- SPEC-0005-REL-013 returnedBy → User? (SPEC-0002-TBL-001) @relation("QuoteRevisionReturner", fields: [returnedById], references: [id], onDelete: Restrict)
- SPEC-0005-REL-014 discardedBy → User? (SPEC-0002-TBL-001) @relation("QuoteRevisionDiscarder", fields: [discardedById], references: [id], onDelete: Restrict)
- SPEC-0005-REL-015 updatedBy → User? (SPEC-0002-TBL-001) @relation("QuoteRevisionUpdater", fields: [updatedById], references: [id], onDelete: Restrict)
- lines → QuoteLine[] (SPEC-0005-TBL-006) 
- SPEC-0005-REL-003 lead → Lead (SPEC-0004-TBL-001) @relation(fields: [entityId, leadId], references: [entityId, id], onDelete: Restrict)
- SPEC-0005-REL-004 company → Company (SPEC-0017-TBL-001) @relation(fields: [entityId, companyId], references: [entityId, id], onDelete: Restrict)
- SPEC-0005-REL-005 outcomeBy → User? (SPEC-0002-TBL-001) @relation("QuoteOutcomeBy", fields: [outcomeById], references: [id], onDelete: Restrict)
- SPEC-0005-REL-006 cancelledBy → User? (SPEC-0002-TBL-001) @relation("QuoteCancelledBy", fields: [cancelledById], references: [id], onDelete: Restrict)
- SPEC-0005-REL-007 createdBy → User (SPEC-0002-TBL-001) @relation("QuoteCreator", fields: [createdById], references: [id], onDelete: Restrict)
- revisions → QuoteRevision[] (SPEC-0005-TBL-005) 
- events → QuoteEvent[] (SPEC-0005-TBL-007) 
- document → LeadDocument? (SPEC-0004-TBL-004) 
- Constraint: @@unique([quoteId, revision])
- documents → LeadDocument[] (SPEC-0004-TBL-004) 
- Constraint: @@unique([entityId, id])
- Constraint: @@unique([entityId, number])
- Constraint: @@index([entityId, status])
## SPEC-0005-TBL-006 · QuoteLine
- Constraint: @@index([leadId])
- Constraint: @@index([companyId])
## SPEC-0005-TBL-005 · QuoteRevision

None declared.

- costing → QuoteRevisionCosting? (SPEC-0005-TBL-008) 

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
## SPEC-0005-TBL-004 · Quote

## SPEC-0005-TBL-008 · QuoteRevisionCosting

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0005-TBL-008-COL-001|quoteRevisionId|Int|@id|
|SPEC-0005-TBL-008-COL-002|entityId|Int||
|SPEC-0005-TBL-008-COL-003|currency|String||
|SPEC-0005-TBL-008-COL-004|costing|Json||
|SPEC-0005-TBL-008-COL-005|priceMinor|BigInt||
|SPEC-0005-TBL-008-COL-006|costMinor|BigInt||
|SPEC-0005-TBL-008-COL-007|marginMinor|BigInt||
|SPEC-0005-TBL-008-COL-008|unknownLines|Int||
|SPEC-0005-TBL-008-COL-009|frozenById|Int||
|SPEC-0005-TBL-008-COL-010|frozenAt|DateTime|@default(now())|
|SPEC-0005-TBL-008-COL-011|exchangeRate|String?||

### Relations and model constraints

- SPEC-0005-REL-020 quoteRevision → QuoteRevision (SPEC-0005-TBL-005) @relation(fields: [entityId, quoteRevisionId], references: [entityId, id], onDelete: Restrict)

- Constraint: @@unique([entityId, quoteRevisionId])

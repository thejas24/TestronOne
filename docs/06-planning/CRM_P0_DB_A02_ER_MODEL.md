# CRM-P0-DB — DB-A02 Model Inventory and ER Diagrams (lightweight, 2026-12-12)

Produced in response to independent review item 9. Reflects the actual
`apps/api/prisma/schema.prisma` relationships as of this document's writing, not a conceptual
design. Phase references corrected per the review: **CRM-P1 = Company Master, CRM-P2 = Enquiry
Inbox, CRM-P3 = Orders and Requirements, CRM-P6 = Multiple Quotations and Revisions.**

## Model inventory

| Model | Disposition | Key consumers |
|---|---|---|
| `Entity`, `EntityCountry` | Retained | `entityRouting.ts`, `entity.ts` cache |
| `User`, `UserEntityAccess`, `UserModuleGrant` | Retained | auth/session, `userPermissions.ts` |
| `Lead` | Extended — `companyId` now required | `routes/leads.ts`, `leadAccess.ts`, `toLead.ts` |
| `LeadOpen`, `Activity`, `LeadDocument`, `EditAuditLog` | Retained | lead workspace, audit trail |
| `Quotation`, `QuotationLineItem` | Retained; `Quotation` gained `revisionSnapshots` opposite relation | `submitQuotation.ts`, `createQuotationRevision.ts`, `quotationChanges.ts` |
| `QuotationRevisionSnapshot` | Extended then corrected — `quotationId` added, `leadId` **removed** (independent review item 4; derived via `quotation.leadId` only) | same as above |
| `NumberSequence` | Retained | lead/quotation numbering |
| `Company` | New (CRM-P1 schema groundwork only — no write service yet) | none yet (schema-only) |
| `CompanyAddress`, `CompanyFacility`, `CompanyContact`, `CompanyTaxRegistration`, `CompanyComplianceDocument`, `CompanyAuditLog` | New (CRM-P1 schema groundwork) | none yet |
| `Enquiry` | New (CRM-P2 minimal persistence only — intake, no Inbox UI yet) | `routes/publicEnquiries.ts` |
| `ReminderNote`/reminders-related models | Retained, unaffected | unchanged |

## Logical ER diagram (actual schema relationships)

```mermaid
erDiagram
  ENTITY ||--o{ LEAD : "owns (entityId)"
  ENTITY ||--o{ COMPANY : "owns (entityId)"
  ENTITY ||--o{ ENQUIRY : "owns (entityId)"
  COMPANY ||--o{ LEAD : "same-entity FK (entityId+companyId)"
  COMPANY ||--o{ COMPANY : "parentCompany, same-entity FK (entityId+parentCompanyId), self-parent rejected by trigger"
  COMPANY ||--o{ COMPANY_ADDRESS : "cascade"
  COMPANY ||--o{ COMPANY_FACILITY : "cascade"
  COMPANY ||--o{ COMPANY_CONTACT : "cascade"
  COMPANY_FACILITY ||--o{ COMPANY_CONTACT : "same-company FK (companyId+facilityId)"
  COMPANY ||--o{ COMPANY_TAX_REGISTRATION : "cascade"
  COMPANY ||--o{ COMPANY_COMPLIANCE_DOCUMENT : "cascade"
  COMPANY_TAX_REGISTRATION ||--o{ COMPANY_COMPLIANCE_DOCUMENT : "same-company FK (companyId+registrationId), optional"
  COMPANY ||--o{ COMPANY_AUDIT_LOG : "cascade"
  LEAD ||--o{ QUOTATION : "cascade (one-to-many: CRM-P6 allows >1)"
  LEAD ||--o| ENQUIRY : "qualifiedLead, same-entity FK (entityId+qualifiedLeadId), optional"
  QUOTATION ||--o{ QUOTATION_LINE_ITEM : "cascade"
  QUOTATION ||--o{ QUOTATION_REVISION_SNAPSHOT : "cascade; identity is (quotationId, revision), NOT leadId"
  COMPANY ||--o| ENQUIRY : "company, same-entity FK (entityId+companyId), optional"
```

## Physical ER diagram (keys, cardinality, nullability)

```mermaid
erDiagram
  Company {
    int id PK
    int entityId FK
    int parentCompanyId FK "nullable; composite (entityId,parentCompanyId)->(entityId,id); self-parent rejected by DB trigger (direct only, not longer cycles)"
    datetime archivedAt "nullable"
  }
  CompanyAddress {
    int id PK
    int companyId FK "required, cascade"
    string purpose
    bool isDefault "partial unique (companyId,purpose) WHERE isDefault=true"
  }
  CompanyFacility {
    int id PK
    int companyId FK "required, cascade"
  }
  CompanyContact {
    int id PK
    int companyId FK "required, cascade"
    int facilityId FK "nullable; composite (companyId,facilityId)->(companyId,id)"
    bool isPrimary "partial unique (companyId) WHERE isPrimary=true"
  }
  CompanyTaxRegistration {
    int id PK
    int companyId FK "required, cascade"
  }
  CompanyComplianceDocument {
    int id PK
    int companyId FK "required, cascade"
    int registrationId FK "nullable; composite (companyId,registrationId)->(companyId,id) -- independent review item 3 correction"
  }
  Lead {
    int id PK
    int entityId FK "required"
    int companyId FK "required (NOT NULL); composite (entityId,companyId)->(entityId,id) -- item 1"
  }
  Enquiry {
    int id PK
    int entityId FK "required"
    int companyId FK "nullable; composite (entityId,companyId)->(entityId,id)"
    int qualifiedLeadId FK "nullable, globally unique; composite (entityId,qualifiedLeadId)->(entityId,id) -- item 2 correction"
  }
  Quotation {
    int id PK
    int leadId FK "required, cascade; NOT unique (CRM-P6: a Lead may have more than one Quotation)"
    string quotationNumber "globally unique"
  }
  QuotationRevisionSnapshot {
    int id PK
    int quotationId FK "required, cascade; unique together with revision"
    int revision
  }
```

## Custom SQL constraints (not expressible in Prisma schema syntax)

File: `apps/api/prisma/sql/crm_p0_db_initial_constraints.sql`, applied after `prisma db push`
(or via the single reproducible init script, `prisma/sql/create_database.sh`):

- `CompanyAddress_companyId_purpose_default_unique` — partial unique index, one default address
  per `(companyId, purpose)`.
- `CompanyContact_companyId_primary_unique` — partial unique index, one primary contact per
  `companyId`.
- `Company_reject_self_parent_insert` / `Company_reject_self_parent_update` — triggers
  rejecting `parentCompanyId = id` on either path (independent review item 5). **Longer
  ancestor cycles (A → B → A) are NOT covered** — explicit CRM-P1 acceptance requirement for
  the Company mutation service's own transactional check.

## Referential actions

- `onDelete: Cascade` — every direct Company-domain child (`CompanyAddress`, `CompanyFacility`,
  `CompanyContact`, `CompanyTaxRegistration`, `CompanyComplianceDocument`, `CompanyAuditLog`),
  `QuotationLineItem`, `QuotationRevisionSnapshot` (via `quotationId`), `LeadOpen`, `Activity`,
  `LeadDocument`, `Quotation` (via `leadId`).
- No cascade — `Lead.companyId` (deleting a `Company` with an active `Lead` is blocked at the
  Prisma-client layer rather than silently orphaning or cascading the Lead); `Enquiry.companyId`
  and `Enquiry.qualifiedLeadId` (both optional, no cascade).

## Application-level invariants deferred to later phases (not enforced by this schema)

- Company parent-chain cycle prevention beyond direct self-parenting — **CRM-P1**, the Company
  mutation service's own transactional check.
- `LeadDocument`'s exact quotation/revision association (it has no `quotationId` column; it is
  matched by `leadId` + `quotationRevision` only, which cannot disambiguate two independent
  quotations on one lead) — **CRM-P6**, tracked as REQ-CRM-12.1 (open).
- Independent-connection numbering-engine concurrency (NumberSequence under real concurrent
  connections, not single-connection test serialization) — **DB-B** acceptance requirement.
- Company qualification/write workflow itself (Company Master UI, mutation routes) —
  **CRM-P1**.
- Enquiry Inbox qualification workflow (turning an Enquiry into a qualified Lead) — **CRM-P2**.

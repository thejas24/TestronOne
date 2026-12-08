# Future Application Modules — Business Development Planning

**Status:** documentation only, 2026-12-08, per explicit project-owner scope:
"documenting these future application modules and their dependencies, not
implementing them." Detailed implementation specifications are to be
approved separately, module by module. Nothing in this document authorizes
any implementation work.

This list is the project owner's own module breakdown, organized here with
purpose, dependencies and a proposed sequence per module. It does not
introduce new modules beyond what was specified.

## P0 — CRM foundation

Builds on the existing lead/quotation/entity/user functionality already in
the application; this tier is the closest to current scope.

| Module | Purpose | Depends on | Notes |
|---|---|---|---|
| Entity Configuration Master | Database-driven entity resolution (replacing the current hardcoded `uae`/`india` literals) | None (foundational) | Already tracked as planned Sprint 0.3 in [BACKLOG.md](../06-planning/BACKLOG.md#planned--sprint-03-entity-configuration-master-not-started); this entry cross-references, does not duplicate, that existing plan. |
| Entity-specific currency, taxation and commercial configuration | Per-entity financial/commercial parameters (currency, tax rules, commercial terms defaults) | Entity Configuration Master | Feeds quotation commercial terms (P1). |
| Configurable ID and document numbering | Generalizing the current global-per-year lead/quotation numbering (`NumberSequence`, confirmed in Sprint 0.2E.1) to configurable schemes | Entity Configuration Master | Current numbering behavior must be preserved until this is explicitly approved and implemented (CLAUDE.md: "preserve existing application behaviour"). |
| Customer Company Master | A company-level record distinct from individual leads/contacts | None (foundational for the rest of P0) | Largest single schema change in this tier — introduces a new top-level entity type alongside the existing `Lead`/`User`/`Entity` models. |
| Company groups | Grouping of related companies (parent/subsidiary or holding relationships) | Customer Company Master | |
| Multiple company branches across countries | A company record spanning branches in different countries/entities | Customer Company Master, Entity Configuration Master | Interacts directly with the existing entity-isolation model — must be designed against `ENTITY_SECURITY_MODEL.md`, not around it. |
| Multiple contacts | Multiple contact people per company | Customer Company Master | |
| Customer compliance records | Compliance/regulatory documentation per company | Customer Company Master | |
| Duplicate company identification and validation | Prevents duplicate company records on creation | Customer Company Master | Analogous in spirit to the existing lead-duplicate-detection endpoint (`GET /leads/duplicates`, confirmed in this pass) — likely reuses or extends that pattern rather than inventing a new one. |
| Incoming enquiry inbox | Inbox view over enquiries submitted via the existing public enquiry endpoint | `publicEnquiries.ts` (already implemented) | The backend ingestion endpoint already exists (`POST /api/public/enquiries`, confirmed in this pass); this module is the missing inbox/triage UI and workflow over it. |
| Assignment of enquiries to existing or newly created companies | Converts an inbox enquiry into a company (new or existing) and/or lead | Incoming enquiry inbox, Customer Company Master, Duplicate company identification | |
| Company-centric lead management | Leads organized under/linked to companies rather than standalone | Customer Company Master | Explicitly still "planned, not approved scope" per CLAUDE.md's current-phase restrictions — listed here per the project owner's explicit instruction to document it, not to approve it. |
| Customer relationship history | Timeline of interactions across leads/quotations/enquiries per company | Customer Company Master, Company-centric lead management | |
| Dashboard and reporting restructuring | Reworking the existing dashboard/reports to reflect company-centric data | Customer Company Master, Company-centric lead management | Depends on most of the rest of P0 existing first; naturally last in this tier. |

**Proposed sequence within P0:** Entity Configuration Master → Customer
Company Master → (Company groups, Multiple branches, Multiple contacts,
Compliance records, Duplicate validation in parallel, all depending only on
Customer Company Master) → Incoming enquiry inbox + Assignment → Currency/tax/commercial
configuration + Configurable numbering (can run in parallel with the company-record
work once Entity Configuration Master exists) → Company-centric lead management
→ Customer relationship history → Dashboard/reporting restructuring (last,
depends on the rest).

## P1 — Quotation management

Extends the existing quotation engine (`quotations.ts`, `quotationSheets.ts`,
confirmed in this pass); the project owner's instruction explicitly says to
preserve it wherever possible.

| Module | Purpose | Depends on | Notes |
|---|---|---|---|
| New machinery quotations | Quotation type for new machinery sales | Existing quotation engine | Already the engine's primary current use case, per the existing lead/quotation workflow. |
| Custom machinery quotations | Quotation type for custom/bespoke machinery | Existing quotation engine, dynamic technical specification tables | |
| Spare parts quotations | Quotation type for spare parts | Existing quotation engine, Product master (P2) for parts catalog data | May need to precede full Product master if a minimal parts list is sufficient short-term — a sequencing decision for its own sprint, not made here. |
| Service and maintenance quotations | Quotation type for service/maintenance contracts | Existing quotation engine | |
| Dynamic technical specification tables | Configurable spec tables per machinery type, rather than a fixed schema | Existing quotation engine | Likely the largest structural change in this tier — affects `QuotationWizardPage`/`QuotationSheetsPage` data model directly. |
| Entity-specific quotation content | Per-entity quotation templates/content/branding | Entity Configuration Master (P0) | |
| Commercial terms | Configurable commercial terms on quotations | Entity-specific currency/taxation/commercial configuration (P0) | |
| Costing and margins | Cost/margin calculation and visibility on quotations | Product master and costing (P2) for full accuracy; a simplified version could precede P2 | |
| Quotation revisions | Already partially implemented (`POST /:leadId/revision`, confirmed in this pass) — this entry covers any remaining revision-history/integrity gaps | Existing quotation engine | CLAUDE.md: "Preserve quotation history and revision integrity" — any change here must not weaken existing revision guarantees. |
| PDF generation | Already partially implemented (`POST /:leadId/preview-pdf`, confirmed in this pass) — this entry covers production-grade PDF output for the new quotation types above | Existing quotation engine, new quotation types | |

**Proposed sequence within P1:** New machinery quotations (baseline, already
closest to current behavior) → Dynamic technical specification tables
(structural prerequisite for Custom machinery quotations) → Custom machinery
quotations → Service and maintenance quotations → Spare parts quotations
(can run in parallel with Service/maintenance once the engine changes land)
→ Entity-specific quotation content + Commercial terms (depend on P0's entity
configuration work) → Costing and margins (depends on P2's product/costing
data for full accuracy, but a simplified version may be sequenced earlier) →
Quotation revisions / PDF generation hardening (ongoing, alongside the above
rather than strictly after).

## P2 — ERP expansion

The largest tier; purpose and dependency notes only, per the project owner's
explicit instruction. No sequencing detail beyond what the dependency
structure itself implies, since detailed implementation specs are
out of scope here.

| Module | Purpose | Depends on |
|---|---|---|
| Sales orders | Order creation from an accepted quotation | P1 quotation management (an order is the next step after a quotation is accepted) |
| Product master and BOM | Canonical product/part records and bills of material | P0 Entity Configuration Master (entity-specific product availability, if applicable) |
| Costing | Full product/manufacturing costing (distinct from quotation-level costing in P1, which this may feed) | Product master and BOM |
| Vendor management | Vendor/supplier records | None beyond general P0 foundation |
| Procurement | Purchase requisitions/orders to vendors | Vendor management, Product master and BOM |
| Inventory | Stock tracking | Product master and BOM, Procurement (receipts) |
| Manufacturing | Production/work orders | Product master and BOM, Inventory |
| Quality management | QA/QC records tied to manufacturing and/or procurement | Manufacturing, Procurement |
| Dispatch and logistics | Shipping/delivery of sales orders | Sales orders, Inventory |
| Finance and accounting | Ledger, invoicing, payments | Sales orders, Procurement (for payables), Costing |
| Installation and commissioning | Post-dispatch on-site setup tracking | Dispatch and logistics |
| Service and AMC | Post-sale service contracts and annual maintenance contracts | Installation and commissioning, P1 Service and maintenance quotations |
| Management reporting | Cross-module executive reporting | Most of the above — naturally last |

**Observation (not a sequencing decision):** P2's dependency graph strongly
suggests Sales Orders → Product Master/BOM → Procurement/Inventory →
Manufacturing → Quality → Dispatch → Finance as the rough backbone, with
Vendor Management, Installation/Commissioning, Service/AMC and Management
Reporting attaching to that backbone once their respective prerequisites
exist. This is offered as a dependency observation only; the project owner
has not asked for a P2 sequence to be finalized here, and none is proposed
as approved.

## Cross-tier note

None of P0, P1 or P2 is approved for implementation. This document's purpose,
per the project owner's instruction, is to record what each module is and
what it depends on, for future scoping — not to begin, schedule, or estimate
any of it. Detailed implementation specifications remain a separate,
future approval for each module.

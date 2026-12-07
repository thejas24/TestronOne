# Requirements Register

Status: PLANNED. None of the items below exist in the current schema or code (see [DATABASE_SCHEMA.md](../02-architecture/DATABASE_SCHEMA.md), [MODULES.md](../03-modules/MODULES.md)). Recorded as future direction per the discovery brief; this list is not final scope and will grow.

## Company-centric CRM transition

- Shift from lead-centric to company-centric CRM.
- Unique, permanent Company IDs.
- Corporate group hierarchy.
- Company Master.
- Branch Master supporting multiple countries.
- Contact Master.
- Incoming unassigned-enquiry inbox (distinct from today's direct-to-lead public enquiry flow — see [PUBLIC_ENQUIRIES.md](../03-modules/PUBLIC_ENQUIRIES.md)).
- Mandatory company and branch assignment before lead progression.
- Company matching and duplicate prevention.
- Customer Company 360-degree workspace.
- All assigned enquiries displayed under their respective Company IDs.
- Company-wise enquiry and job history.
- Company-centric sales pipeline.
- Dashboard and reporting redesign.
- Company-, branch-, country- and entity-wise reporting.
- Controlled migration of existing leads.
- Preservation of existing Lead IDs and historical transactions.
- Separation of customer company identity from Testron's own selling legal entities (today's `Entity` model represents only the latter — see [ARCHITECTURE.md](../02-architecture/ARCHITECTURE.md#multi-entity-architecture)).

## Entity-level planning requirements (Sprint 0.1A, 2026-12-08)

Recorded for planning only, per project owner instruction — **not approved for implementation**. Surfaced during the entity-architecture investigation ([ENTITY_MANAGEMENT.md](../03-modules/ENTITY_MANAGEMENT.md)) and the follow-up correction (Sprint 0.1A).

| ID | Requirement | Current behaviour | Relates to |
|---|---|---|---|
| REQ-ENT-01 | Entity-specific default currency and supported transaction currencies | `currency` is a free-text field set per-quotation; no entity-level default or allow-list | [ENTITY_MANAGEMENT.md](../03-modules/ENTITY_MANAGEMENT.md) capability table — "Entity-specific currency: MISSING" |
| REQ-ENT-02 | Entity-specific numbering configuration | Global `TE-YYYYMM##` scheme ([leadNumber.ts](../../apps/api/src/lib/leadNumber.ts)); `NumberSequence` model exists but is unused by current numbering logic | Same table — "Entity-specific numbering: MISSING" |
| REQ-ENT-03 | Entity-specific tax defaults | Tax is a per-quotation user-entered `taxPercent`; no stored entity-level default rate/regime | Same table — "Entity-specific tax configuration: PARTIAL" |
| REQ-ENT-04 | Entity-specific timezone | No `timezone` field on `Entity`; dashboard/report timezone handling is request-scoped, not entity-scoped (not fully audited in this pass) | New — raised in Sprint 0.1A verification scope |
| REQ-ENT-05 | Entity-specific financial year | No concept of a financial-year start/end on `Entity`; not found in reporting code inspected so far | New |
| REQ-ENT-06 | Multiple browser tab entity isolation | `activeEntityId` lives in the server-side session, shared across all tabs on one session cookie — switching entity in one tab affects all tabs | [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md) P0-R01 |
| REQ-ENT-07 | Last administrator and last Super Admin protection | `wouldRemoveLastAdmin`/`wouldRemoveLastSuperAdmin` check independently; a combined removal across both roles is not guarded as a pair | [TECHNICAL_DEBT.md](TECHNICAL_DEBT.md) "Combined admin+super_admin removal gap"; [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md) P0-R03 |
| REQ-ENT-08 | Entity access revocation (removing a grant, not just adding one) | `UserEntityAccess` rows are created/upserted; no route inspected in this pass removes a specific grant from an active user | New |
| REQ-ENT-09 | Entity-specific configuration audit history | `EditAuditLog` exists but its writers for entity-field changes were not confirmed in this pass | [TECHNICAL_DEBT.md](TECHNICAL_DEBT.md) "`EditAuditLog` writers not yet located" |

None of REQ-ENT-01..09 are scheduled or approved for implementation. Existing quotation numbering, tax calculation, and quotation behaviour are unchanged until separately approved.

## Impact note

The current schema's `Entity` model is Testron's own legal-entity concept (for quotation issuance/branding), not a customer company. Introducing a customer "Company" concept is additive — it does not replace `Entity`. A full change-impact assessment against `Lead`, `Quotation`, and the entity-routing logic ([entityRouting.ts](../../apps/api/src/lib/entityRouting.ts)) is needed before implementation and is out of scope for this discovery phase.

Additional requirements will be introduced progressively; do not treat this as final.

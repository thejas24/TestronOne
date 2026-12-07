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

## Impact note

The current schema's `Entity` model is Testron's own legal-entity concept (for quotation issuance/branding), not a customer company. Introducing a customer "Company" concept is additive — it does not replace `Entity`. A full change-impact assessment against `Lead`, `Quotation`, and the entity-routing logic ([entityRouting.ts](../../apps/api/src/lib/entityRouting.ts)) is needed before implementation and is out of scope for this discovery phase.

Additional requirements will be introduced progressively; do not treat this as final.

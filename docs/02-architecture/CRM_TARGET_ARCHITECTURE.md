# CRM Target Architecture — CRM-01 Stage C (Revised per Independent Review)

Status: PROPOSED, discovery/documentation only. **No actual schema or
application change is authorized by this document.** Revised following
the independent review's correction round (2026-12-12): expands the
Company Master model, resolves the clean-business-data interpretation,
resolves the enquiry-routing direction, completes the mandatory-document
and multiple-quotation impact analysis, resolves the immutable-PDF
source question, and adds a Confirmed Order (SalesOrder) assessment, a
logical ER diagram, and an API impact assessment. Supersedes the
discovery-only CRM_TARGET_ARCHITECTURE.md produced before this review
only where explicitly marked **REVISED** below; everything else is
carried forward unchanged.

## 1. Clean business-data interpretation — REVISED

**Correction applied:** the original version treated "no historical
migration" as requiring nullable, back-compatible associations so
existing `Lead` rows would not break. The owner has clarified: no
historical business records will be imported into the new application at
all. The old database is retained separately, for historical reference
only — it is not a source the new schema must remain compatible with via
nullable fields or legacy constraints.

**Implication:** the new schema is free to require a valid
`companyId`/`branchId` on every **new** qualified opportunity (Order),
not merely offer it as optional. The existing `Lead` model, as it stands
today, continues to serve the old (already-closed/historical) business
data in place, unmodified, in the retained old database — it is not
being extended in place for new data.

**Lead model retain/extend/replace assessment (requested by the
correction, not previously done):**

| Option | Assessment |
|---|---|
| **Retain unchanged, extend separately** | The existing `Lead` table, status pipeline, numbering, and quotation linkage are already accepted, tested (60+ security cases), and working. Rather than altering the live table's constraints to force-fit a `companyId` as `NOT NULL` from day one (which would break every row written before the Company Master exists, including synthetic/dev-test fixtures), the technically suitable approach is: **keep `Lead` as the physical table name and primary key scheme** (preserving `leadNumber`, existing routes, existing tests), add a **new, required-for-new-rows** `companyId` foreign key, and enforce "valid company association" as an **application-level invariant on the creation path** (the CRM-P3 Orders-creation endpoint refuses to create a new Order without a valid, active Company), not as a blanket `NOT NULL` database constraint that would also apply to rows that may still exist from pre-cutover synthetic/dev data. |
| **Replace with a new `Order` table** | Rejected for this stage: it would require a parallel-table migration of an already-accepted, heavily-tested model for no technical benefit — the existing table's column set and relations are fit for purpose once `companyId` is added. A pure rename (table and TypeScript identifiers `Lead`→`Order`) is a larger, separate refactor than this architecture needs to specify now; the UI-only rename (§6 below, unchanged from the prior version) already delivers the owner's "Orders" naming requirement without the risk of a full-codebase rename. |
| **Decision recorded (REVISED, second correction round)** | **Retain and extend** `Lead`/`leadNumber` as the physical model. The target **clean** database — a genuinely new, no-historical-data environment, per §1's premise — enforces "valid company association" for a **qualified opportunity** at **both** the database level (`companyId` `NOT NULL` on the `Lead` row once it is qualified past the Enquiry Inbox stage) **and** the application level (the qualification endpoint refuses to create/promote an opportunity without one). This is stronger than the prior version's "application-level invariant only" stance, which the correction rejected as an unnecessary accommodation for fixtures that will not exist in the clean target database. **Unqualified enquiries** (`EnquiryInboxItem` rows, §4) are explicitly allowed to exist with no company association — the `NOT NULL` constraint applies to `Lead.companyId` once an opportunity is qualified, not to the inbox stage that precedes it. |

**Clarification (second correction round):** this `NOT NULL` constraint
applies to the **target clean database** described in
[DATABASE_INITIALIZATION_STRATEGY.md](../05-operations/DATABASE_INITIALIZATION_STRATEGY.md),
not retroactively to `dev.local.sqlite`'s existing synthetic rows or to
the retained legacy database — neither of those is altered by this
architecture. No additive-only redesign is required by the owner; this
recommendation is structural but deliberately minimal, chosen because it
reuses the already-accepted `Lead` foundation rather than proposing a
parallel model.

## 2. Entity security prerequisite — REVISED (now a scheduling gate, not a design detail)

P0-R01 (and the related P0-R04) must be resolved by design — see the new
standalone document
[ENTITY_SECURITY_FOUNDATION.md](../04-standards/ENTITY_SECURITY_FOUNDATION.md)
— **before** any Company Master write operation. This architecture does
not restate that design here; it only records the dependency:
**CRM-P1 (Company Master) may not begin write-path implementation until
CRM-P0-SEC is implemented and accepted.** Read-only/schema groundwork for
CRM-P1 is not blocked by this, since the existing fresh-query read
pattern is already safe (see ENTITY_SECURITY_FOUNDATION.md §1).

## 3. Company Master — REVISED, full logical model

**Correction applied:** the prior version stated only "Company master
(permanent ID, per-entity scoped, archive/restore only)" without
designing the model. This section replaces that placeholder.

### 3.1 Core fields

- Permanent internal identity: a system-generated, immutable surrogate
  ID (not user-editable), independent of any external reference number.
- Configurable company reference: a separate, entity-specific, human-
  readable numbering sequence (e.g. `TE-IN-CMP-000001` /
  `TE-UAE-CMP-000001`, configurable defaults, not hardcoded formats —
  full design in MASTER_DEVELOPMENT_ROADMAP.md's CRM-P1 "Company
  numbering" section, added per the second correction round). An
  assigned reference stays stable after a later numbering-configuration
  change.
- Legal name and trading name (two separate fields — a company's
  registered legal name is not always its trading/brand name).
- `entityId` (the owning Testron entity — per-entity scoped per the
  owner's "separate company masters for each Testron entity" policy,
  unchanged from the prior version).
- Optional `parentCompanyId` (self-referencing, for corporate-group
  hierarchy — unchanged from the prior version, confirmed still correct).
- Company-level telephone and email (distinct from any individual
  Contact's own telephone/email — §3.4).
- `active`/`archivedAt` (archive/restore only — see §3.6).

### 3.2 Addresses and facilities

A `CompanyAddress` child table (one-to-many), each row typed by purpose:
`registered`, `billing`, `shipping`, `installation` (an enum/constrained
string, not free text, so the "address defaults" requirement in §3.2 can
be enforced per type). Fields: address lines, city, state/province,
country, postal code, plus an `isDefaultForType` boolean so exactly one
address per type can be marked default (enforced by a partial
unique constraint: `UNIQUE(companyId, addressType) WHERE isDefaultForType
= true`, conceptually — exact DB-level mechanism depends on the chosen
engine and is not finalized here).

A `CompanyFacility` child table, separate from `CompanyAddress`, for a
physical site that is more than just an address (e.g. an installation
site that itself has multiple historical machinery records in the future
Service/AMC tier) — kept distinct because "address" and "facility" serve
different purposes (billing vs. physical plant) even though a facility
also has a location.

### 3.3 Tax and legal registrations — REVISED (correction explicitly required this)

**Correction applied:** the prior version had no explicit tax-field
design and risked being read as "a single tax-ID field." The owner
explicitly prohibited that. Replaced with a `CompanyTaxRegistration`
child table (one-to-many): `registrationType` (e.g. VAT/TRN, GST, PAN, or
other jurisdiction-specific type — a configurable/extensible value, not
a fixed enum, since jurisdictions vary across the entities this
application already serves per `Entity`'s own per-entity
`trn`/`tradeLicense` precedent), `registrationNumber`,
`jurisdiction` (country/state), `issuedDate`/`expiryDate` (nullable —
not every registration type expires), and a reference to supporting
document(s) via the same document-association mechanism as §5
(`CompanyComplianceDocument`, not a separate ad hoc file field). A
Company may hold multiple active registrations simultaneously (e.g. a
company with both a UAE TRN and an India GST number, if it transacts
with both Testron entities under separate per-entity Company records
per §3.1's per-entity scoping — note this means the *same real-world
company* may have two separate `Company` rows, one per Testron entity,
each with its own registrations; this is the direct consequence of the
"separate company masters per entity" policy, recorded explicitly here
since it was implicit before).

### 3.4 Contacts and functional roles

A `Contact` child table (one-to-many under Company, optionally also
linked to a specific `CompanyFacility`): name, telephone, email,
designation, and a `functionalRole` (e.g. "Commercial," "Technical,"
"Accounts," "Decision Maker" — configurable list, not hardcoded, so new
roles can be added without a schema change). A Company may have multiple
Contacts; exactly one may optionally be flagged `isPrimary`.

### 3.5 Compliance records

`CompanyComplianceDocument` — a document-association table scoped to
Company (distinct from the Lead-scoped `LeadDocument` and from the
Order-level requirement-document gate in §5), for company-level
compliance artifacts (e.g. the tax-registration supporting documents in
§3.3, trade licenses, ISO certificates if ever required). Same
upload/storage/versioning mechanics as §5's document architecture,
reused rather than duplicated.

### 3.6 Archive, restore, ownership, duplicate detection, search

- **Archive/restore only; no permanent deletion** — `active`/`archivedAt`
  fields, same pattern as `Entity.active`, extended with an explicit
  `archivedAt` timestamp and `archivedBy` (actor reference) since an
  archived Company (unlike a deactivated Entity) is expected to carry an
  audit trail of *why* and *when* it was archived — `Entity.active`
  itself has no such trail today, so this is a genuinely new pattern,
  not a reuse, as already noted in the prior version.
- **Archiving a Company with active opportunities (new, second
  correction round):** archiving does not cascade-archive or block on
  the Company's own Orders — an archived Company's existing Orders
  remain exactly as they were (same pattern as `Entity.active` not
  affecting existing `Lead` rows, per ENTITY_SECURITY_MODEL.md's
  existing precedent). A new Order **cannot** be created against an
  archived Company (mirroring the existing "cannot deactivate an entity
  that still owns leads" protection on `Entity`, but inverted — here the
  Company itself can still be archived with active Orders; what's
  blocked is the reverse: creating a *new* Order against an *already-
  archived* Company). Restoring an archived Company fully re-enables new
  Order creation against it.
- **Company change history** — a `CompanyAuditLog` table (same shape as
  the existing `EditAuditLog` pattern already proven for `Lead` edits —
  reused structure, new table, since `EditAuditLog`'s `leadId` foreign
  key is lead-specific and cannot be reused directly for Company edits).
- **Concurrent edit conflict protection** — an optimistic-concurrency
  `version`/`updatedAt` column, checked on every update (the same
  `WHERE updatedAt = :expected` conditional-update pattern already
  established as this codebase's atomic-write precedent for P0-003's
  `applyAdminTierChange` — reused technique, new application).
- **Account ownership** — a `ownerId` (User reference) on `Company`,
  analogous to `Lead.ownerId`, so a Company (not just its individual
  Orders) can have an assigned owner for account-management purposes.
- **Duplicate detection (REVISED, second correction round):** matches
  primarily on legal/trading name, address, and other available
  identifying fields (reusing the existing `Lead` duplicate-detection
  precedent in `lib/leadDuplicates.ts` as a pattern reference, not its
  code directly). **A tax-registration number, when present, improves
  match confidence but is never a mandatory prerequisite for duplicate
  detection to run** — the correction explicitly rejects requiring a tax
  number for this, since many companies may be entered (especially at
  the Enquiry Inbox stage, §4) before any tax registration is captured.
- **Company website and industry (new, second correction round):**
  `website` (URL) and `industry` (a configurable classification list,
  not free text) are recorded as additional Company core fields —
  requested explicitly in the correction's §10 coverage list, not
  previously included in §3.1.
- **Customer relationship classification (new):** a configurable
  classification field (e.g. prospect/active customer/dormant/strategic
  account — exact values configurable, not fixed here), independent of
  `active`/archive status, to support account-management segmentation.
- **Tax-registration verification metadata (new, extends §3.3):** each
  `CompanyTaxRegistration` row gains a `verificationStatus`
  (unverified/verified/rejected) and `verifiedAt`/`verifiedBy` —
  recording whether staff have checked a registration number's validity,
  without making verification a gate on anything (no mandatory technical
  approval, per unchanged owner policy).
- **Search and filters** — by name, tax-registration number, entity,
  owner, archive status; no new technical concept beyond standard
  indexed-column filtering, not elaborated further here.

## 4. Enquiry routing architecture — REVISED (direction resolved, not open)

**Correction applied:** the prior version left the fate of the direct
public-to-lead route as an "open decision." The owner has now stated the
approved direction explicitly: **all new incoming enquiries enter the
independent Enquiry Inbox; no direct public-to-opportunity bypass is
retained.**

### 4.1 Public submission contract

The existing public route (confirmed this review: mounted at
`POST /api/public/...` — see `apps/api/src/app.ts` line 64,
`app.use("/api/public", publicEnquiriesRouter)` — **correcting an
earlier documentation reference to `/api/public-enquiries`, which was
inaccurate**; the actual path prefix is `/api/public`) keeps its request
contract (whatever fields the public form already submits) where
practical. What changes is the **internal destination**: instead of
`publicEnquiriesRouter`'s handler creating a `Lead` directly (as it does
today, per [PUBLIC_ENQUIRIES.md](../03-modules/PUBLIC_ENQUIRIES.md)), it
creates an `EnquiryInboxItem` row instead.

### 4.2 Enquiry Inbox processing flow

1. **Incomplete enquiry capture** — an `EnquiryInboxItem` may be created
   with only the fields the public form actually collects; it is
   explicitly allowed to be incomplete (no requirement that every
   Order-level field be present at inbox stage).
2. **Existing company selection** — inbox-processing staff search/select
   an existing `Company` (reusing §3.6's search) to associate.
3. **New company registration** — if no match exists, staff may create a
   new `Company` inline (same validation as the standalone Company
   Master create path — not a separate, looser code path).
4. **Contact/facility association** — once a Company is selected, the
   enquiry's contact details may be linked to an existing `Contact` or
   create a new one under that Company.
5. **Multiple requirement classifications** — an inbox item may spawn
   one Order carrying multiple structured requirement records (§5),
   rather than requiring one inbox item per requirement category.
6. **Transactional qualification** — "qualifying" an inbox item (turning
   it into an Order) is a single transaction: it must either fully
   create the Order (with its Company/Branch/Contact links) and mark the
   inbox item as converted, or fail and leave the inbox item untouched —
   reusing the same transaction-integrity standard already established
   for P0-003/0.2C.1 (`ENTITY_SECURITY_MODEL.md`'s transaction-integrity
   section), not a new pattern.
7. **Duplicate/retry protection** — the public submission endpoint needs
   an idempotency key (e.g. a client-generated submission token) so a
   network-retry from the public form does not create two
   `EnquiryInboxItem` rows for one real submission — this is a new
   requirement not present in today's direct-to-lead flow, recorded here
   as a gap this redesign must close, not one it inherits.
8. **Linking additional correspondence to existing opportunities** — a
   later enquiry from the same company/contact, after an Order already
   exists, must be linkable to that existing Order rather than always
   spawning a new one — inbox processing needs a "link to existing
   Order" action alongside "create new Order."
9. **Original submission preservation** — the inbox item's original
   submitted content (as received, before any staff edits during
   processing) must be retained unchanged even after qualification, for
   traceability — analogous in spirit to `QuotationRevisionSnapshot`'s
   freeze-on-release pattern, applied here to the inbox item at
   qualification time instead of at quotation release.
10. **Manual enquiry intake (new, second correction round):** staff may
    create an `EnquiryInboxItem` directly (e.g. for a phone/email/trade-
    show enquiry that did not come through the public web form), using
    the same model and the same qualification flow as a public
    submission — not a separate code path.
11. **Enquiry ownership and statuses (new):** an `EnquiryInboxItem`
    carries an `ownerId` (assignable, same pattern as `Lead.ownerId`) and
    a `status` (e.g. new/in-review/qualified/rejected/duplicate —
    configurable list, not a fixed enum), so inbox processing can be
    distributed across staff and tracked, independent of whether/when it
    is qualified into an Order.

### 4.3 Non-blocking policy details (recorded separately, not resolved here)

Whether a qualified-but-then-rejected inbox item can be "re-opened," and
the exact SLA/notification behavior for unqualified inbox items, are
left as non-blocking policy details for a later discovery pass, per the
correction's explicit allowance to record these separately rather than
block this round on them.

## 5. Mandatory-document and structured-requirement architecture — REVISED, complete

**Correction applied:** the prior version only described "structured
requirement categories" and "a mandatory-document gate" in general
terms, without the specific categories/questionnaire mappings the owner
has since confirmed, and without specifying where the gate is enforced.

### 5.1 Requirement categories — RESOLVED, second correction round

**Resolved:** three primary categories — New Machinery, Spares, Service.
**Custom Machinery and Process Development/R&D are confirmed
sub-categories under New Machinery**, not additional top-level
categories — the ambiguity the first correction round flagged is now
settled by explicit owner clarification, not by assumption. Each Order
may carry multiple structured requirement records, potentially spanning
more than one category/sub-category (e.g. an Order with both a Standard
New Machinery requirement and a Spares requirement).

### 5.2 Questionnaire mappings — RESOLVED, second correction round

| Category | Sub-category | Form code |
|---|---|---|
| New Machinery | Standard machinery | TE-QF-001 |
| New Machinery | Custom machinery | TE-QF-003 |
| New Machinery | Process development and R&D | TE-QF-005 |
| Spares | Applicable spare-part requirements | TE-QF-002 |
| Service | Maintenance, commissioning, refurbishment, and other applicable service requirements | TE-QF-004 |

Categories, sub-categories, and questionnaire mappings remain
**configurable** (an admin-managed mapping, per §5.4, not a hardcoded
enum) — the table above records the confirmed default configuration,
not an immutable schema-level constraint.

### 5.3 Document model

`RequirementDocument` (per structured requirement, not per Order
generally): `requirementId`, `documentMappingId` (which configured
document type this upload satisfies — see §5.4), `storedFile` reference
(reusing `LeadDocument`'s existing storage mechanics — same
upload/validation/storage code path, extended with a
`requirementDocumentMappingId` tag instead of a free-text
`documentType`), `version` (integer, incrementing), `supersedesId`
(self-reference to the prior version this upload replaces), uploader,
upload timestamp.

### 5.4 Configurable document mappings

A `DocumentMapping` configuration table (admin-managed, analogous to the
existing global `QuotationWizardLayout` singleton-row pattern, but
per-questionnaire-code rather than a single global row): for each
TE-QF-* code, which document types are mandatory vs. optional before
that requirement may be considered complete.

### 5.5 Version history and replacement behavior

A new upload against the same `documentMappingId` for the same
requirement creates a new `RequirementDocument` row with `supersedesId`
pointing at the previous one, rather than overwriting the file in place
— preserving full version history, consistent with "version history,
replacement behaviour" in the correction's requirement list.

### 5.6 Mandatory gate enforcement — REVISED (server-side, not deferred)

**Correction applied explicitly:** the gate — "all applicable
requirement documents must have a successful, valid, current (non-
superseded-without-replacement) upload before the Order may enter
Quotation" — must be enforced **in the backend**, at every relevant
transition: Order→Quotation-start, and again at quotation
submission/release (not only at the UI's "start wizard" button, since a
backend-only check at only one transition would allow bypass via a
different entry point). This is explicitly **not** deferred to a later
frontend phase; the backend check must exist before any frontend
quotation-start UI is built, even though no backend code is written in
this discovery stage.

### 5.7 No mandatory technical approval; immutability under subsequent change

Per unchanged owner policy: a successful, valid upload is sufficient —
no separate technical-approval workflow gates the upload itself (§5.6's
gate is about *presence* of valid uploads, not a review/approval state
machine on top of them). Per the correction's new explicit requirement:
once a Quotation has been issued (released), it must remain unchanged
even if the underlying requirement/document set is edited afterward —
this reuses the existing `QuotationRevisionSnapshot` freeze mechanism
(already proven for commercial fields) and extends its scope to include
a frozen reference to which `RequirementDocument` versions were current
at release time, not just commercial figures.

## 6. "Leads" renamed to "Orders" (UI only) — unchanged

No change from the prior version: presentation-layer rename only; no
schema/API rename. See §1 above for why the underlying table is not
renamed.

## 7. Multiple independent quotations — REVISED, full impact analysis (second correction round: merged scheduling, no longer a two-step build)

**Correction applied (first round):** REQ-CRM-11 is treated here as an
**already owner-approved business requirement** (not re-litigated), with
a **proposed technical design** and an explicit note that
**implementation remains pending separate authorization** — the three
are kept distinct.

**Correction applied (second round):** the roadmap previously scheduled
a single-quotation CRM-P6 followed by a separate multi-quotation CRM-P7.
The correction rightly rejects this as avoidable rework against a
requirement already approved. **MASTER_DEVELOPMENT_ROADMAP.md's CRM-P6 is
now a single merged phase** that builds Quotations directly against the
one-to-many target relationship (designed during CRM-P0-DB, built during
CRM-P6) — this section's design below is unchanged technically, only its
scheduling language is corrected: this is **not** "an unresolved
business decision blocking a later phase," it is an **approved
requirement whose implementation is scheduled as part of CRM-P6, subject
to that phase's own separate implementation authorization**, exactly
like every other CRM-P phase.

### 7.1 Current constraint (re-confirmed this review)

`Quotation.leadId` is `@unique` in `schema.prisma` (confirmed in
[DATABASE_SCHEMA.md](DATABASE_SCHEMA.md) §Quotations: "one-to-one with
`Lead`"). Every current assumption downstream of this was inspected
this round:

| Area | Current assumption found | Impact of one-to-many |
|---|---|---|
| Quotation routes (`routes/quotations.ts`) | Operations addressed by `leadId` alone resolve to exactly one row | Must address by `quotationId` (or `leadId` + an explicit selector) once more than one can exist per lead |
| Workspace routes (`routes/leadWorkspace.ts`) | Workspace views assume "the lead's quotation" is singular | Must list/select among multiple quotations per Order |
| Revision endpoints (`createQuotationRevision.ts`) | Revision reuses the same `Quotation` row (bumping `revision`) under the 1:1 constraint | Still valid *within* one quotation's own revision history; the new axis is *which* quotation among several, independent of revisioning within each |
| Quote numbering (`TE-QTN-<lead-core>-<revision>`) | Numbering format encodes only lead + revision, not "which quotation" | Needs a third segment (e.g. a quotation sequence/suffix per lead) to stay unique once a lead can have more than one quotation |
| PDF generation | `generateQuotationPdf(lead, quotation, preparer)` takes a specific quotation row already — **no structural change needed here**, since it already operates per-quotation, not per-lead | None beyond the numbering change feeding into the PDF's header |
| Dashboard calculations (`dashboardStats.ts`, pipeline value) | Confirmed (MODULES.md) to compute open-pipeline value per lead's single quotation | **Resolved this (second) correction round — see §7.4 below**: neither "sum all" nor "primary-only" is used as a universal rule; pipeline value distinguishes independent scopes, mutually-exclusive alternatives, revisions, and withdrawn/superseded offers |
| Reporting (`leadReports.ts`) | Same single-quotation assumption | Same resolved policy as dashboard, §7.4 |
| Accepted commercial scope (Won confirmation) | Today, "the" quotation's figures are the accepted scope by construction (only one exists) | Directly interacts with §8 below — which quotation/revision is "accepted" must be made explicit once more than one can exist |
| Existing tests (`entityIsolation.test.ts`) | No test currently exercises more than one quotation per lead (since it is impossible today) | New test cases needed; existing cases are not invalidated, since they only ever create one quotation per lead in their fixtures |

### 7.2 Proposed technical design (not implementation-authorized)

Change `Quotation.leadId` from `@unique` to a plain indexed foreign key
(one-to-many `Lead` → `Quotation`), add `Quotation.isPrimary` (or
equivalent) to resolve the dashboard/reporting/Won-confirmation
ambiguity from §7.1's table — exactly one quotation per Order may be
flagged primary at a time, defaulting to the first created. Revisions
continue to work exactly as today **within** each `Quotation` row's own
`revision` counter — this is the one part of the current design that
needs no change at all.

### 7.3 Explicitly not authorized

No schema or application change for REQ-CRM-11 is made by this document.

### 7.4 Pipeline and reporting policy — RESOLVED, second correction round

**Correction applied:** neither "sum all quotations" nor "count only the
primary quotation" is adopted as the universal rule — both were
correctly rejected as capable of materially misstating pipeline value
(summing double-counts mutually-exclusive alternative offers; primary-
only silently drops genuinely independent, non-overlapping scopes). The
resolved policy distinguishes:

- **Independent, non-overlapping commercial scopes** (e.g. two
  quotations on one Order for genuinely separate equipment/line items
  that could both be won) — **each eligible independent scope may
  contribute to the pipeline**, since they are not alternatives to each
  other.
- **Mutually exclusive alternative offers** (e.g. two quotations
  representing different configurations of the *same* deal, only one of
  which the customer will actually accept) — **must not be
  double-counted**; only the one scope that reflects the real
  opportunity size contributes.
- **Revisions** — only the **applicable current revision** of a given
  offer contributes; a superseded revision's figures do not separately
  add to the total.
- **Withdrawn and superseded offers** — excluded entirely from pipeline
  value.
- **Accepted commercial scopes** (post-Won, §9) — handled by the
  `SalesOrder` boundary, not by this pipeline calculation, which is
  pre-confirmation by definition.

**Where a quotation's relationship to others on the same Order (whether
it is an independent scope or a mutually-exclusive alternative) is
ambiguous or not explicitly classified, the pipeline calculation
withholds the unreliable aggregate rather than guessing** — consistent
with FE-DS.3's existing precedent of withholding (not approximating)
currency totals it cannot compute reliably.

**Currency:** monetary totals are reported **separately by currency**
until a separately approved conversion policy exists — this directly
preserves P0-R05 (multi-currency reporting) as unresolved, not silently
worked around by this pipeline design.

**The `isPrimary` flag (§7.2) is for navigation/default-display purposes
only** — which quotation a UI shows by default when opening an Order —
and **must not be used to automatically determine financial pipeline
value or commercial acceptance**. This directly corrects the prior
version's implication that `isPrimary` could serve as the reporting
policy's basis.

**Not resolved by this policy:** the mechanism by which a quotation is
explicitly classified as "independent scope" vs. "mutually exclusive
alternative" vs. "revision" is a data-model/UI design question for
CRM-P6's own implementation planning, not specified at the field level
here.

## 8. Immutable quotation architecture — REVISED, source question resolved

**Correction applied:** the prior version left "whether released PDFs
are retained as static files" as an unresolved verification gap. This
review inspected the actual source to resolve it.

### 8.1 Finding (source-confirmed, not assumed)

`submitQuotation.ts` (lines ~172–185): after generating the release PDF
via `generateQuotationPdf()` (which returns an in-memory `Buffer` only —
confirmed in `generateQuotationPdf.ts`, no file write inside it), the
buffer **is** persisted, via `storeQuoteDocument()`, as a `LeadDocument`
row tagged with `quotationRevision: saved.revision`. **Resolved: yes,
released quotation PDFs are retained as static files today**, as
`LeadDocument` rows, not merely regenerated on demand.

### 8.2 Gap found during verification — REVISED, scheduling and scope expanded (second correction round)

The generic document-delete route, `DELETE
/api/lead-workspace/:id/documents/:documentId`
(`routes/leadWorkspace.ts` line 351), has **no special-case check** for a
document whose `quotationRevision` tag marks it as a released quotation
PDF — any actor otherwise authorized to delete a lead's documents can
delete a released quotation's PDF through this generic endpoint today.
This is a genuine, newly-found gap in the *existing* application (not
introduced by this architecture). **Not fixed in this document** (no
application change authorized this round).

**Correction applied (second round):** this fix is **moved ahead of any
new quotation-release functionality**, scheduled as part of
MASTER_DEVELOPMENT_ROADMAP.md's merged CRM-P6 phase — not deferred to
the Sales Order phase (CRM-P8) as the prior roadmap implied. The
protection's required scope is also expanded, per the correction, beyond
delete-only:

- **Delete paths** — the gap described above.
- **Overwrite paths** — confirmed by source reading that none exists
  today (`storeQuoteDocument` always creates a new row; nothing in the
  current codebase overwrites a `LeadDocument`'s file in place) — this
  is recorded as already-safe, not an additional gap, but the future
  implementation must preserve this property, not merely patch the one
  known delete path.
- **Replacement paths** — any future "re-issue"/"replace released PDF"
  action must version, not overwrite (same pattern as §5.5's
  `RequirementDocument` versioning) — not yet designed in source, since
  no such action exists in the current application.
- **Original artifact downloads** — the existing download route
  (`sendLeadDocument`, confirmed present in `leadWorkspace.ts`) is
  unaffected by the delete-protection fix and continues to serve the
  original file; no change needed there beyond ensuring it keeps working
  once delete-protection is added.
- **Referenced technical document versions** — per §5's
  `RequirementDocument` versioning, a released quotation's frozen
  snapshot must reference the specific document *versions* current at
  release (§5.7, §8.3 point 2), not merely "the current documents,"
  so a later document replacement does not retroactively change what a
  historical release "would have referenced."
- **Historical retention** — no retention/expiry policy currently
  removes old `LeadDocument` rows; this document does not propose adding
  one, only confirms none exists to conflict with immutability.

### 8.2.1 Storage integrity and generation-success requirement (new, second correction round)

**Correction applied:** a quotation must **not** be reported as
successfully issued/released if its required PDF artifact was not
successfully generated and persisted. Source-confirmed this round:
`submitQuotation.ts`'s existing flow already generates the PDF
(`generateQuotationPdf`) and calls `storeQuoteDocument` **before**
`finalizeSubmitRelease` is called, with the existing `try`/`catch`
rollback (confirmed: on a later failure, `deleteQuotationRevisionSnapshot`
and `deleteLeadDocument` both run) — meaning a PDF-generation or
-storage failure that throws would already prevent `finalizeSubmitRelease`
from running, and the release is not finalized. **This existing
behavior already satisfies the correction's requirement in substance**;
what the future CRM-P6 implementation must preserve, not weaken, is this
ordering (generate-and-persist-before-finalize, rollback-on-failure) —
recorded here as a constraint on the future one-to-many quotation
implementation, not a new gap.

### 8.2.2 PDF-to-quotation-and-revision association (new, second correction round)

**Correction applied:** an issued PDF must be associated with the
**specific quotation and revision**, not only `leadId` and a revision
number — this matters once a lead can have more than one independent
quotation (§7). The current `LeadDocument.quotationRevision` field
(a plain integer) is insufficient once REQ-CRM-11 is implemented, since
two different quotations on the same lead could otherwise collide on the
same revision number. **Design requirement for CRM-P6:** `LeadDocument`
(or its successor) must carry an explicit `quotationId` alongside
`quotationRevision`, not `leadId`+`quotationRevision` alone. Not
implemented in this document.

### 8.3 Design: current company / historical revision / original PDF, three distinct layers

1. **Current company master** — always the live `Company`/`CompanyBranch`
   rows; a new quotation (not yet released) reads these live, per §1's
   general policy of using current data for anything not yet frozen.
2. **Immutable historical quotation revision** — `QuotationRevisionSnapshot`
   (existing model, already proven), extended per §5.7 to also freeze
   which `RequirementDocument` versions and which `Company`
   snapshot fields (name, address, tax-registration numbers used in that
   revision's issued PDF) were current at release — so a later Company
   edit cannot retroactively change what a historical revision's record
   "would have said."
3. **Original issued PDF artifact** — the existing `LeadDocument` row
   found in §8.1, with the new requirement that it becomes **delete-
   protected** once tagged with a `quotationRevision` value (closing the
   §8.2 gap) — a design requirement for a future implementation phase,
   not applied now.

### 8.4 Explicit drafts-refresh behavior (unchanged from prior version, restated for completeness)

New quotations use current Company information by default; an
in-progress (not yet released) draft detects a subsequent Company change
and offers an explicit refresh action rather than silently inheriting the
change or silently staying stale — this was already specified in the
prior version's §2.9 and is unchanged.

## 9. Won and confirmed-order semantics — REVISED, SalesOrder foundation assessed

**Correction applied:** the prior version treated "Won status is
sufficient confirmation" as meaning no Confirmed Sales Order model should
exist at all. The owner has clarified that policy only concerns what is
*required* for commercial confirmation (no PO/written-acceptance
mandatory) — it does **not** prohibit a separate `SalesOrder` model for
downstream fulfilment/manufacturing/invoicing/payments.

### 9.1 Recommendation — REVISED, second correction round (explicit acceptance, not auto-primary)

**Correction applied:** the prior version allowed `SalesOrder` to be
created from whichever quotation is flagged `isPrimary`. Per §7.4's
resolved policy, `isPrimary` is a navigation/display flag only and
**must not automatically determine commercial acceptance** — the
correction explicitly requires rejecting "automatically confirm whichever
quotation is marked primary."

**Revised design:** marking an Order Won requires the user to
**explicitly identify which quotation revision(s) represent the accepted
commercial scope** — a distinct, deliberate action (e.g. an "Accept
Quotation" action on a specific quotation/revision), not an implicit
side effect of the `isPrimary` flag or of the Won-status transition
alone. `SalesOrder` is created from that explicitly-accepted
revision(s). Where **several independent, non-overlapping quotations**
on one Order are all accepted together (§7.4's "independent scopes" case
— e.g. the customer accepts two separate equipment quotations in one
deal), the design must accommodate the `SalesOrder` referencing more
than one accepted `QuotationRevisionSnapshot`, not only one — see §9.5
below.

**Exactly one `SalesOrder` per Order, as an initial implementation
constraint:** a database-level unique constraint on `SalesOrder.leadId`
prevents a duplicate confirmed order from a retried/duplicate "mark Won"
action. This is recorded explicitly as an **initial implementation
constraint**, not an unexaminable permanent limit — see §9.5.

### 9.2 What a SalesOrder snapshots

The accepted quotation's commercial figures (via
`QuotationRevisionSnapshot`, already immutable per §8), the specific
`quotationId`/`revision` it was created from, the acceptance timestamp,
and (optionally, since it is explicitly not mandatory) a PO/written-
acceptance reference if one was provided. It does **not** independently
store a second copy of line items — it references the frozen snapshot,
avoiding duplicated mutable commercial data.

### 9.3 Preventing fabricated confirmed values

`SalesOrder`'s commercial figures are **derived, read-only, from the
referenced snapshot** — there is no independent "enter the confirmed
value" field a user could fill in inconsistently with the actual
accepted quotation. This directly satisfies "do not fabricate confirmed
business values."

### 9.4 Distinguishing confirmed orders from invoiced revenue and payments

`SalesOrder` is explicitly **not** an invoice and does not itself
represent revenue recognized or cash received — those remain future
Finance-tier concepts (`REQ-ERP-06`), modeled as their own
objects referencing `SalesOrder`, not folded into it. This is recorded
as an explicit boundary so a future Finance-tier design does not
conflate "confirmed" with "paid."

### 9.5 Future partial acceptance, split orders, and phased fulfilment (new, second correction round)

**Correction applied:** the "single confirmed Sales Order per opportunity"
constraint in §9.1 is explicitly assessed for its implications on the
**permanent target architecture**, not left as an unexamined limitation:

- If an Order's accepted scope spans more than one independent
  quotation (§9.1's multi-quotation-acceptance case), the single-
  `SalesOrder`-per-Order constraint still holds **structurally** — one
  `SalesOrder` row may reference multiple accepted
  `QuotationRevisionSnapshot`s (a one-to-many `SalesOrder` →
  accepted-snapshot join, not a one-to-one reference as the original
  §9.2 wording implied) — so "one `SalesOrder` per Order" does not by
  itself prevent accepting several independent scopes together.
- **Genuine partial acceptance** (accepting only part of one quotation's
  line items, or accepting now and deferring the rest to a later,
  separate confirmation) and **split orders** (one accepted scope
  fulfilled in two or more separate downstream fulfilment/invoicing
  runs) are **not designed in this document** — they would require
  either multiple `SalesOrder` rows per Order (breaking the current
  one-per-Order constraint) or a `SalesOrder`-to-fulfilment-batch
  sub-structure. This is recorded as an **explicit open extension
  point** for the future Finance/Fulfilment-tier design (REQ-ERP-03/06),
  not resolved or foreclosed by the CRM-tier `SalesOrder` design here.
- **Recommendation:** design the CRM-tier `SalesOrder` model's
  foreign keys and constraints so that relaxing "exactly one per Order"
  to "one or more per Order, each referencing a non-overlapping accepted
  scope" is an additive schema change later (an index/constraint change,
  not a redesign) — i.e. avoid embedding "there is only ever one" as an
  assumption baked into other tables' foreign keys (e.g. a future
  Invoice referencing `Lead.salesOrderId` directly, rather than
  `SalesOrder.id`, would bake in the one-per-Order assumption and should
  be avoided). Not implemented; a design constraint for CRM-P8.

## 10. Target data architecture — logical ER diagram

```
Entity (existing) ──┐
                     │ 1
                     ▼ *
                  Company ──┐ 1          ┌─ CompanyAddress (*)
                   │ 1      │            ├─ CompanyFacility (*)
                   │        ├──────────> ├─ CompanyTaxRegistration (*) ──> CompanyComplianceDocument (*)
                   │ *      │            ├─ Contact (*)
                   ▼        │            └─ CompanyAuditLog (*)
            EnquiryInboxItem│
                   │        │
                   │ converts to         Lead/Order (existing, extended)
                   └───────────────────> │ companyId (new FK, required for new rows)
                                          │ branchId  (new FK, optional)
                                          │ 1
                                          ├─ Activity (existing)
                                          ├─ FollowUp (existing)
                                          ├─ LeadDocument (existing)
                                          ├─ EditAuditLog (existing)
                                          ├─ StructuredRequirement (*, new)
                                          │     └─ RequirementDocument (*, new)
                                          │           └─ supersedesId (self-ref, versioning)
                                          │
                                          │ 1 : * (REVISED from 1:1)
                                          ▼
                                       Quotation (existing, leadId uniqueness removed)
                                          │ isPrimary flag
                                          ├─ QuotationLineItem (existing)
                                          ├─ QuotationRevisionSnapshot (existing, extended:
                                          │     + frozen Company fields, + frozen document versions)
                                          │
                                          │ on Won, from the accepted quotation
                                          ▼
                                       SalesOrder (*, new, leadId UNIQUE — exactly one per Order)
                                          └─ references QuotationRevisionSnapshot (read-only)
```

This diagram is logical/conceptual, not a physical schema — exact
column-level DDL is not produced in discovery.

## 11. API impact assessment — high-level only, not a finalized contract (disclaimer added, second correction round)

**Correction applied:** the table and new-endpoint list below remain a
**high-level impact assessment** for later phases, as the correction
explicitly permits — they are **not** finalized request/response
contracts, and must not be read or cited as such. Before implementing
any CRM-P phase, that phase requires its **own** detailed design
covering: schema design, the actual API contract (request/response
shapes, status codes), validation rules, authorization requirements,
error handling, transaction boundaries, and acceptance tests — none of
which this document attempts to provide. Any route reference below that
later proves inaccurate or placeholder (as the public-enquiry route path
was found to be in the first correction round, §4.1) must be corrected
*before* implementing the affected functionality, not carried forward
silently.

| Existing endpoint | Change needed |
|---|---|
| `POST /api/public/...` (public enquiry submission) | Internal handler redirected to create `EnquiryInboxItem` instead of `Lead` directly; request contract preserved where practical (§4.1); add idempotency-key support (§4.2 point 7) |
| `POST /api/leads` | Gains required `companyId` (new Orders only, §1); existing rows unaffected |
| `GET/POST /api/quotations/*` | Must address a specific `quotationId` once `leadId` is no longer unique per quotation; existing single-quotation callers need a "default to primary" migration path at the API layer, not just the DB layer |
| `POST /api/quotations/:id/submit` (release) | Gains the mandatory-document gate check (§5.6) and the extended snapshot freeze (§5.7, §8.3) |
| `DELETE /api/lead-workspace/:id/documents/:documentId` | Needs a guard rejecting deletion of a `quotationRevision`-tagged document (closes §8.2's gap) |
| `PATCH /api/users/:id`-style "mark Won" transition (currently part of the lead-status state machine, not a separate route) | Gains `SalesOrder` creation (§9.1) with its own duplicate-prevention unique constraint |

New endpoints needed (routes, methods, purpose only — no request/response
schema is finalized in discovery): `Company` CRUD + archive/restore +
search; `CompanyAddress`/`CompanyFacility`/`Contact`/
`CompanyTaxRegistration` CRUD under a Company; `EnquiryInboxItem` list +
qualify action; `StructuredRequirement` + `RequirementDocument` CRUD
under an Order; `SalesOrder` read (created only as a side effect of the
Won transition, not via a direct create endpoint, per §9.1/§9.3's
anti-fabrication design).

No endpoint is retired outright; `/api/public`'s public contract is
preserved (§4.1).

## 12. Explicitly out of scope for this architecture document — unchanged

Inventory, Procurement, Engineering/Manufacturing, Quality, Dispatch,
Installation, the Finance tier beyond the `SalesOrder` boundary drawn in
§9.4, After-sales Service, and Enterprise Reporting beyond company-
centric dashboard/reporting are not designed here — unchanged from the
prior version. See
[FUTURE_MODULES.md](../03-modules/FUTURE_MODULES.md) and
[MASTER_DEVELOPMENT_ROADMAP.md](../06-planning/MASTER_DEVELOPMENT_ROADMAP.md).

## 13a. Remaining requirement coverage (new, second correction round)

Per the correction's §10, completing coverage for items not previously
designed in detail. Full acceptance criteria are in
REQUIREMENTS_TRACEABILITY_MATRIX.md's new REQ-CRM-16.x rows; this section
records the design intent only.

- **Search and filtering (Orders):** the Orders list (today's `Lead`
  list, renamed in UI per §6) gains a Company-aware filter (by Company,
  branch, owner, status, category) alongside its existing filters — an
  extension of existing list-query capability, not a new subsystem.
- **Orders DataTable:** the existing, installed-but-unused TanStack
  Table dependency (IMPLEMENTATION_STATUS_REGISTER.md Section C) is the
  natural candidate for the Orders list view once FE-0.3B/CRM-P3 builds
  it — recorded as a design intent, not a commitment, since no frontend
  work is authorized here.
- **Kanban:** a status-column board view of Orders (grouped by
  `Lead.status`, unchanged data model) — a presentation-layer feature on
  existing data, no new backend model required.
- **Activities, Reminders:** already backend-accepted (REQ-FOUND-*
  equivalents), frontend-pending per CRM-P5 — no new design needed beyond
  what IMPLEMENTATION_STATUS_REGISTER.md Section B already states.
- **Draft quotation refresh:** already designed, §2.9/§8.4 (unchanged).
- **Company 360:** = REQ-CRM-14, unchanged from the prior version.
- **Masters:** existing `Product` master (IMPLEMENTATION_STATUS_REGISTER.md
  Section B) gains Company-awareness only where a quotation references a
  Company (via the Order) — the product catalog itself remains
  entity-scoped, not company-scoped; no new design needed.
- **Users and Access:** already backend-accepted, frontend-pending per
  IMPLEMENTATION_STATUS_REGISTER.md Section B — no new CRM-specific
  design needed; CRM-P0-DB's secure-provisioning step (REQ-ENT-08
  disposition) is the only CRM-01 touchpoint.

## 13. Open decisions — status after the second correction round

1. **Resolved (first round):** public-enquiry-route fate (§4).
2. **Resolved (second round, reframed):** REQ-CRM-11's implementation
   still requires CRM-P6's own separate implementation authorization
   (§7.3/§7.4) — this is a deliberate, ordinary phase gate like any other
   CRM-P phase, not a special unresolved business question.
3. **Resolved (first round):** released-PDF retention question (§8.1).
   Its associated gap (§8.2) now has a concrete remediation design and
   is scheduled into CRM-P6 (not open, scheduled).
4. **Still open:** the exact format of the new permanent Company
   reference beyond the suggested defaults in MASTER_DEVELOPMENT_ROADMAP.md's
   "Company numbering" section (those are explicitly configurable
   defaults, not a final mandatory format).
5. **Resolved (second round):** category/sub-category structure (§5.1) —
   three top-level categories confirmed; Custom Machinery and Process
   Development/R&D confirmed as New Machinery sub-categories.
6. **Resolved (second round):** pipeline/reporting policy (§7.4) —
   neither sum-all nor primary-only; independent scopes, exclusive
   alternatives, revisions, and withdrawn offers are distinguished, with
   ambiguous cases withheld rather than guessed.
7. **New, second round, explicitly deferred (not this document's to
   resolve):** the exact mechanism for classifying a quotation as
   "independent scope" vs. "mutually exclusive alternative" vs.
   "revision" at the data-model level (§7.4) — a CRM-P6 implementation-
   planning question.
8. **New, second round, explicitly deferred:** whether/how
   `SalesOrder` accommodates genuine partial acceptance and split orders
   beyond the "one or more non-overlapping accepted scopes" structural
   accommodation in §9.5 — a future Finance/Fulfilment-tier design
   question, not foreclosed here.

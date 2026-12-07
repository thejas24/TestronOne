# Database Schema

Status: VERIFIED. Source: [apps/api/prisma/schema.prisma](../../apps/api/prisma/schema.prisma) (SQLite datasource, Prisma client 6).

18 models. Grouped by area, with relationships and notable fields.

## Identity & access

- **User** — `email` (unique), `password` (bcrypt hash), `role`, `jobTitle`, `active`, `mustChangePassword`. Has many `Lead` (as owner), `LeadOpen`, `Activity` (creator/editor, two relations), `LeadDocument` (uploader), `EditAuditLog`, `UserEntityAccess`, `UserModuleGrant`, `Quotation` (as preparer), `ReminderDigestSend`.
- **UserEntityAccess** — join table, `@@id([userId, entityId])`: which `Entity` rows a user may operate in.
- **UserModuleGrant** — `@@unique([userId, module])`: per-user feature/module access (`module` is a free-text string, typed as `AppModule` in `@testron/shared`).
- **Session** — `sid` (PK), `data` (session payload, presumably JSON string), `expiresAt`, indexed on `expiresAt`. Backs the custom `PrismaSessionStore`.

## Entities (Testron's own legal entities)

- **Entity** — `code` (unique), `name`, `active`, `isFallback`, plus branding/legal fields (`legalName`, `address`, `tradeLicense`, `trn`/`trnLabel`, `website`, `email`, `phone`) and quotation defaults (`standardTermsText`, `bankDetailsText`). Has many `EntityCountry`, `Lead`, `UserEntityAccess`, `Product`, `ReminderDigestSend`.
- **EntityCountry** — `@@id([entityId, country])`, `@@unique([country])`: each country maps to **at most one** entity. Used for automatic entity assignment on lead creation.

## Leads

- **Lead** — core CRM record: `entityId`, `leadNumber` (unique, format `TE-YYYYMM##`, see [BUSINESS_RULES.md](../04-standards/BUSINESS_RULES.md)), customer/company contact fields, `status` (free-text, validated by `isLeadStatus` from `@testron/shared`), `ownerId`, `nextFollowUpAt`/`followUpTimezone`, `openedAt`, `lostReason`/`lostReasonNotes`, `wonAt`/`lostAt`. Indexed on `status`, `ownerId`, `entityId`, `wonAt`, `lostAt`, `(entityId, nextFollowUpAt)`, `companyName`, `customerName`.
- **NumberSequence** — single counter per year (key `LD-<year>`), source of the lead-number suffix.
- **LeadOpen** — `@@id([leadId, userId])`: tracks which users have opened/viewed a lead.
- **Activity** — timeline entries on a lead (`type`, `summary`), with separate `creator`/`editor` relations to `User`.
- **LeadDocument** — uploaded files per lead (`documentType` default `"quote"`, optional `quotationRevision` tag), stores `originalName`/`storedName`/`path`/`mimeType`/`size`.
- **EditAuditLog** — `leadId`, optional `activityId` (SetNull on delete), `editedBy`, `editKind`, `changes` (JSON diff). Entity-scoped reads via the lead relation (see [AUDIT_LOG.md](../03-modules/AUDIT_LOG.md)).

## Quotations

- **Quotation** — one-to-one with `Lead` (`leadId` unique), `quotationNumber` (unique, format `TE-QTN-<lead-core>-<revision>`), `revision`, `status`, commercial terms (`incoterms`, `validityDays`, `paymentTerms`, `deliveryTerms`, `warrantyTerms`, `packingTerms`, `inspectionTerms`, `originCountry`), issuer/branding snapshot fields (duplicated from `Entity` at issue time: `issuerLegalName`, `issuerAddress`, `tradeLicense`, `trn`, `website`, `billingEmail`, `phone`, `tagline`, `manufacturingFacilityLabel`), `documentContent` (JSON, validated by `documentSectionSchema`), money fields stored **twice** — legacy `Float` (`subtotal`, `taxAmount`, `taxPercent`, `grandTotal`) and `BigInt` minor-unit mirrors (`subtotalMinor`, `taxAmountMinor`, `grandTotalMinor`) via `resolveMoney`/`toMinorBigInt` in `@testron/shared` — plus lifecycle timestamps (`releasedAt`, `sentAt`, `outcomeAt`, `outcomeReason`), `wizardStep`, `issuingEntityCode`.
- **QuotationLineItem** — `sortOrder`, `description`, `material`, `hsnCode`, `qty`, `unit`, `unitPrice`/`lineTotal` (same Float+Minor dual-storage pattern).
- **QuotationRevisionSnapshot** — commercial-only freeze of a *released* revision (`@@unique([leadId, revision])`); comment in schema: "Phase 43... Not full documentContent." Written by `freezeQuotationRevisionSnapshot` before a quotation can be revised ([createQuotationRevision.ts](../../apps/api/src/lib/createQuotationRevision.ts)).
- **QuotationWizardLayout** — single global row (`id` fixed at 1) holding a heading-visibility map (`headings` JSON: hidden/readonly/editable) and `wizardStepEpoch`.

## Products & reminders

- **Product** — entity-scoped master data (`@@unique([entityId, code])`), multi-currency `prices` (JSON map, e.g. `{ "AED": 1250, "USD": 340 }`).
- **ReminderDigestSend** — one row per `(sentOn, ownerId, entityId)`, dedupes daily follow-up digest emails; `leadCount` recorded for audit.

## Entity-relationship notes

- `Lead.entityId → Entity`, `Lead.ownerId → User`. A lead's entity is fixed at creation (auto-assigned via `EntityCountry`, or the fallback entity).
- `Quotation` is **1:1** with `Lead` — a lead has at most one active quotation record; revisions reuse the same `Quotation` row (bumping `revision`/`quotationNumber`/`status`) rather than creating new rows, with prior commercial state preserved separately in `QuotationRevisionSnapshot`.
- Money is stored in both a legacy `Float` and a `BigInt` minor-unit column. **CONFIRMED** — `resolveMoney(floatValue, minorValue)` in `packages/shared/src/money.ts` returns `fromMinor(minorValue)` whenever the minor value is non-null, falling back to the legacy `Float` only for rows written before the minor-unit columns existed. The `Float` columns are therefore legacy/migration-era data, not actively maintained in parallel — every write path (`saveQuotationDraftData`, etc.) does populate both, but only the minor value is read back.

## Withheld

- Separate SQL schema and the production SQLite database itself are explicitly withheld per [SECURITY_BOUNDARIES.md](../04-standards/SECURITY_BOUNDARIES.md); this document is derived solely from `schema.prisma`.

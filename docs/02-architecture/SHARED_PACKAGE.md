# @testron/shared Reference

Status: VERIFIED. Source: [packages/shared/src/index.ts](../../packages/shared/src/index.ts) (barrel file; re-exports `money.ts`, `tax.ts`, `navIa.ts`, `quotationHeadingOverrides.ts`, `quotationSheetCatalog.ts`, `quotationWizardSteps.ts`, `quotationExpiry.ts`). This is the single source of truth for every enum/type guard used across backend routes; it is also imported by the (missing) frontend.

## Core enums

| Enum | Values |
|---|---|
| `Role` | `admin, sales, billing, super_admin` |
| `LeadStatus` | `new, contacted, follow_up_scheduled, quotation, quotation_released, won, lost` |
| `LostReason` | `competitor, budget, no_response, timing, other` |
| `QuotationRevisionReason` | `Negotiation, Re-Quote` |
| `AppModule` | `dashboard, leads, reminders, reports, quotations, users, quotation_sheets` (`quotation_sheets` is super-admin-only, see `SUPER_ADMIN_ONLY_MODULES`) |
| `QuotationStatus` | `draft, released, accepted, rejected, expired` |
| `QuotationOutcomeAction` | `accepted, rejected, requote, follow_up` (sales-facing decision; distinct from `QuotationStatus`) |
| `EditKind` | `activity, follow_up` |
| `ReminderFilter` | `all, overdue, due_today, upcoming` |
| `LeadFollowUpFilter` | `overdue, due_today, upcoming` |
| `ReportTab` | `pipeline, follow_up_health, sales_performance, activity_volume, lead_sources` |
| `ActivityType` | user: `note, call, email, meeting`; system: `status_change, follow_up_change` |
| `ENTITY_CODES` (seed hint only) | `uae, india` — new entities add their own slug matching `ENTITY_CODE_PATTERN` |

## Lead status machine

`LEAD_TRANSITIONS` is the canonical state machine — see [BUSINESS_RULES.md](../04-standards/BUSINESS_RULES.md#lead-status-pipeline-full-state-machine--verified) for the full diagram. `PIPELINE_STAGE_WEIGHTS` assigns a forecast weight per status (0.05 → 1.0) used in pipeline-value/weighted-forecast calculations.

## Money (`money.ts`)

`MONEY_SCALE = 100` (2 decimal places). `resolveMoney(float, minor)` prefers the minor `BigInt` value when present — this is the authoritative money representation; the legacy `Float` columns are a fallback only. See [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md).

## Tax (`tax.ts`, not fully read this pass)

Exports `UAE_VAT_PERCENT`, `INDIA_GST_PERCENT`, `indiaCgstSgstSplit`, `isIndiaIssuingEntity`, `inferTaxPercent`, `defaultTaxPercent`, `taxAmountFromPercent` — implies entity-specific default tax rates and an India-specific CGST/SGST split not yet documented in [BUSINESS_RULES.md](../04-standards/BUSINESS_RULES.md).

## Navigation / IA (`navIa.ts`) — VERIFIED

Pure frontend-visibility helpers (consumed by the missing `apps/web`, but useful here as a map of admin surfaces): a "Masters" hub (`/masters`, `/quotation-sheets`, `/products`, `/entities`) visible to `super_admin` or anyone with the `quotation_sheets` module grant; a Users-admin area with two tabs (`accounts`, `access`), where the `access` tab is `super_admin`-only; `entities` management is `super_admin`-only even though `quotation_sheets`/`products` are visible to any `quotation_sheets`-granted user. This confirms the `quotation_sheets` module is the gate for the whole "Masters" product/quotation-sheet management surface, consistent with [MODULES.md](../03-modules/MODULES.md)'s Products section.

## Quotation wizard orchestration data (`quotationWizardSteps.ts`, `quotationSheetCatalog.ts`, `quotationHeadingOverrides.ts`) — PARTIALLY VERIFIED

Confirmed via call sites in [lib/quotationWizard.ts](../../apps/api/src/lib/quotationWizard.ts) (see [BUSINESS_RULES.md](../04-standards/BUSINESS_RULES.md#quotation-wizard-orchestration--verified)): `buildWizardVisibleSteps(layout, includeEntityStep)` computes a dynamic step list from the global heading-visibility layout (`QuotationWizardLayout.headings`, itself edited via `/api/quotation-sheets`) plus whether the user can issue from more than one entity. `reviewWizardStepIndex`/`resumeWizardStepIndex` locate the review step and the step to resume at. The internal data model of sheets/headings/sources/modes themselves (`QUOTATION_SHEET_IDS`, `QUOTATION_HEADING_SOURCES`, `QUOTATION_HEADING_MODES`) has not been opened directly — only its effects, confirmed from call sites.

## Quotation expiry (`quotationExpiry.ts`) — VERIFIED

`expiresAt = (sentAt ?? releasedAt) + validityDays` (whole UTC days); buckets `active` / `expiring_soon` (≤7 days, `QUOTATION_EXPIRY_WARNING_DAYS`) / `expired`. Only `released`-status quotations are considered. See [BUSINESS_RULES.md](../04-standards/BUSINESS_RULES.md#quotation-expiry--verified).

## Tax (`tax.ts`) — VERIFIED

Default rate by entity code: `india` → 18% GST (split evenly into CGST+SGST for display, intra-state only — no IGST handling), everything else → 5% VAT. See [BUSINESS_RULES.md](../04-standards/BUSINESS_RULES.md#tax-rules-by-issuing-entity--verified).

## Not yet read in full

Internal data definitions of `quotationSheetCatalog.ts` and `quotationHeadingOverrides.ts` (the sheet/heading catalog itself, not just its consumers) — their *effects* are documented above and in BUSINESS_RULES.md, but the catalog's own content (which headings exist, which sheets they belong to) has not been enumerated. Flagged in [BACKLOG.md](../06-planning/BACKLOG.md).

# Business Rules

Status: VERIFIED from inspected source; evidence cited per rule. Rules not yet confirmed against route-level code are marked INFERRED or UNKNOWN.

## Lead numbering

Format `TE-YYYYMM##` — prefix, 4-digit year, 2-digit creation month, then a running per-year sequence (widens past 2 digits, e.g. `TE-202611105`). Sequence is stored per calendar year in `NumberSequence` (key `LD-<year>`) and resets when the year rolls over. **VERIFIED** — [lib/leadNumber.ts](../../apps/api/src/lib/leadNumber.ts).

## Quotation numbering

Format `TE-QTN-<lead-number-core>-<revision>` (revision zero-padded to 2 digits), derived directly from the parent lead's number — e.g. lead `TE-20260801` → quotation `TE-QTN-20260801-01`. **VERIFIED** — same file.

## Lead lifecycle / status transitions

- Status changes go through `transitionStatus()` ([lib/leadStatus.ts](../../apps/api/src/lib/leadStatus.ts)), which validates both current and target status against `isLeadStatus` (shared package) and is a no-op if unchanged.
- Entering `won` clears `lostAt` and sets `wonAt`; entering `lost` clears `wonAt`, sets `lostAt`, and requires/accepts a `lostReason` (+ optional notes), validated by `isLostReason`. Leaving `won`/`lost` clears the corresponding timestamp, and leaving `lost` clears the reason/notes.
- Entering `quotation` status auto-creates a draft quotation via `ensureDraftQuotation` (in `lib/quotationDraft.ts` — **not yet inspected**).
- Every transition is recorded as an `Activity` of type `status_change`, with a human-readable summary including any reason/lost-reason text.
- Allowed transitions themselves are governed by `allowedTransitions()` in `@testron/shared` (not yet inspected) — enforced in [submitQuotation.ts](../../apps/api/src/lib/submitQuotation.ts) when moving `quotation → quotation_released`.

## Quotation submission / release

From [lib/submitQuotation.ts](../../apps/api/src/lib/submitQuotation.ts):

1. Only permitted while the lead is in `quotation` status and the quotation is `draft`; requires at least one line item.
2. Entity access is checked via `canAccessLead(actor, lead, activeEntityId)`.
3. Draft data is saved, then `documentContent.bankDetailsText`/`standardTermsText` are backfilled from the issuing `Entity`'s own defaults (or hard-coded defaults) if left blank by the preparer — i.e. terms snapshot at release time, not a live reference.
4. A PDF is generated (Puppeteer, [generateQuotationPdf.ts](../../apps/api/src/lib/generateQuotationPdf.ts)) and stored as a `LeadDocument` (`documentType "quote"`, tagged with the revision).
5. A `QuotationRevisionSnapshot` is frozen **before** the quotation and lead are flipped to `released` / `quotation_released` inside one DB transaction (`finalizeSubmitRelease`); if the transaction fails, the snapshot and the generated PDF document are rolled back/deleted — i.e. submission is designed to be all-or-nothing even though the PDF/snapshot writes happen outside the transaction.
6. A release email is sent to the lead's email address if `QUOTATION_RELEASE_EMAIL_ENABLED` and SMTP are configured; outcome is reported as `sent | failed | disabled | skipped_no_recipient`, but does not block release.

## Quotation revision (re-opening a released quote)

From [lib/createQuotationRevision.ts](../../apps/api/src/lib/createQuotationRevision.ts):

- Only allowed when the lead is `quotation` or `quotation_released` (not `won`/`lost`), and the existing quotation's status is `released`, `accepted`, `rejected`, or `expired`.
- Reason must be `isQuotationRevisionReason` — **UNKNOWN** exact enum values (Negotiation / Re-Quote per the user-facing error text), defined in `@testron/shared`.
- A `QuotationRevisionSnapshot` for the current revision is frozen first (idempotent — checked via `quotationRevisionSnapshotExists`) **before** the lead is moved back to `quotation` status and the quotation row is bumped (`revision += 1`, new `quotationNumber`, `status → draft`, lifecycle timestamps cleared, `wizardStep → 0`).
- The same `Quotation` row is reused across revisions; history lives in `QuotationRevisionSnapshot`, not separate `Quotation` rows.

## Currency & tax calculation

From [lib/quotation.ts](../../apps/api/src/lib/quotation.ts):

- Line total = `roundMoney(qty * unitPrice)`.
- Subtotal = `roundMoney(sum(lineTotals))`.
- Tax: preferred input is `taxPercent` (rate on subtotal, via `taxAmountFromPercent`); a direct `taxAmount` is accepted as a legacy fallback when `taxPercent` is not supplied.
- Grand total = `roundMoney(subtotal + taxAmount)`.
- All money values are stored in both legacy `Float` and derived `BigInt` minor-unit columns (`toMinorBigInt`) — see [DATABASE_SCHEMA.md](../02-architecture/DATABASE_SCHEMA.md) for the technical-debt note on this dual representation.

## Quotation wizard steps

Five fixed steps (`WIZARD_STEP_SCHEMAS`, 0–4), each with its own Zod schema: 0 = issuing entity selection; 1 = line items + tax + currency; 2 = incoterms/validity/origin/commercial summary/issuer branding fields; 3 = payment/delivery/warranty/packing/inspection terms; 4 = document content (profile/competencies/why-Testron text) + commercial offer note. **VERIFIED** — [lib/quotation.ts](../../apps/api/src/lib/quotation.ts); orchestration logic itself is in `lib/quotationWizard.ts` (**not yet inspected**).

## Public enquiry intake

From [lib/publicEnquiry.ts](../../apps/api/src/lib/publicEnquiry.ts):

- Requires either `name` or `company` (at least one), a valid email; phone/website/locale are validated but optional.
- Website is normalized (`normalizeLeadWebsite`) before validation as a URL.
- `message`, `subject`, and `locale` are concatenated into the resulting lead's `notes` field (not stored as separate columns) — see [notesFromPublicEnquiry].

## Entity assignment on intake

`resolveEntityIdFromCountry()` ([lib/entityRouting.ts](../../apps/api/src/lib/entityRouting.ts)) matches the enquiry's country (case-insensitive) against `EntityCountry`, restricted to `active` entities, else falls back to the entity flagged `isFallback`. **VERIFIED** for the matching logic; the fallback-entity lookup itself (`getFallbackEntityId`) not yet inspected.

## Audit logging

`EditAuditLog` reads are always entity-scoped (`lead.entityId = activeEntityId`), paginated 20/page, optionally filtered by date range (timezone-aware day boundaries), editor, and edit kind. **VERIFIED** — [lib/editAudit.ts](../../apps/api/src/lib/editAudit.ts). What triggers a write to this table (which mutations are audited) is **UNKNOWN** — not yet traced from the route layer.

## Reminders / follow-up digest

From [jobs/sendFollowUpReminders.ts](../../apps/api/src/jobs/sendFollowUpReminders.ts):

- Candidates: leads with a non-null `nextFollowUpAt` and non-terminal status (`won`/`lost` excluded), filtered to those due/overdue as of "now" in the app's configured timezone.
- Grouped per `(owner, entity)` into one digest email each; a `ReminderDigestSend` row (`@@unique([sentOn, ownerId, entityId])`) prevents sending more than one digest to the same owner/entity on the same calendar day.
- Gated by `REMINDERS_EMAIL_ENABLED=true` and SMTP configuration; supports a `dryRun` mode that logs candidates without sending or recording.

## Lead status pipeline (full state machine) — VERIFIED

Source: `LEAD_TRANSITIONS` in `@testron/shared` ([packages/shared/src/index.ts](../../packages/shared/src/index.ts)):

```
new                 -> contacted, lost
contacted           -> follow_up_scheduled, lost
follow_up_scheduled -> quotation, contacted, lost
quotation           -> quotation_released, follow_up_scheduled, lost
quotation_released  -> won, quotation, lost
won                 -> (terminal)
lost                -> (terminal)
```

`quotation_released` can only be reached through the quotation-submit flow ([submitQuotation.ts](../../apps/api/src/lib/submitQuotation.ts)), not through the generic status-change endpoint (`PATCH /:id/status` explicitly rejects a direct transition to `quotation_released`, see [leadWorkspace.ts](../../apps/api/src/routes/leadWorkspace.ts)). A transition to `lost` always requires a `lostReason` (one of `competitor, budget, no_response, timing, other`). A **backward** transition (e.g. `quotation_released → quotation`) requires a `reason` string — determined by `isBackwardTransition()`, which compares positions in a fixed pipeline order `[new, contacted, follow_up_scheduled, quotation, quotation_released, won]`.

## Lead workspace: activities, follow-ups, documents — VERIFIED

Source: [routes/leadWorkspace.ts](../../apps/api/src/routes/leadWorkspace.ts).

- **Activities**: four user-creatable types (`note, call, email, meeting`); two system-only types (`status_change, follow_up_change`) are recorded by other code paths but not creatable directly via this endpoint's schema.
- **Activity edits**: only the activity's `type`/`summary` can be edited, and only when `isActivityEditable(type, summary)` allows it (editability rule itself not yet read — likely blocks editing system-generated activities). Every edit writes an `EditAuditLog` row (`editKind: "activity"`) **before** updating the `Activity` row — this is the first confirmed `EditAuditLog` writer.
- **Follow-up scheduling**: a dedicated `PATCH /:id/follow-up` endpoint, plus follow-up side effects baked into `POST /:id/activities` — logging an activity with no explicit follow-up date, while the lead's current follow-up is already due/overdue, auto-clears it (`rescheduleFollowUp`, not yet read in full, but the call site confirms this behavior).
- **Documents**: uploaded via a dedicated endpoint (not the status-change endpoint — that explicitly rejects a file upload alongside a status change, directing users to "Upload quotation documents from the quotation wizard, not when changing status"). Download/view both re-check lead access per request; the file is streamed from disk with `X-Content-Type-Options: nosniff` set.

## EditAuditLog writers — PARTIALLY VERIFIED

Confirmed: editing an `Activity`'s type/summary ([leadWorkspace.ts](../../apps/api/src/routes/leadWorkspace.ts), `editKind: "activity"`). The second `EditKind`, `follow_up`, is defined in `@testron/shared` but no write site has been found yet in the routes read so far — likely inside `rescheduleFollowUp()` (`lib/followUp.ts`, not yet read). Quotation edits are **not** audited through this table — quotation history instead lives in `QuotationRevisionSnapshot`.

## Users, roles & default module grants — VERIFIED

Source: [lib/userPermissions.ts](../../apps/api/src/lib/userPermissions.ts), [lib/lastAdmin.ts](../../apps/api/src/lib/lastAdmin.ts), `@testron/shared`.

- Four roles: `admin, sales, billing, super_admin`.
- Default module grants on user creation/role change: `admin` → every module except `quotation_sheets` (the one super-admin-only module); `sales` → `dashboard, leads, reminders, quotations`; `billing` → none; `super_admin` → implicit access to everything (no explicit grants needed; checked via `role === "super_admin"` everywhere, not via grant rows).
- The app refuses to leave the system with zero active `admin`s or zero active `super_admin`s — checked independently (an org could have both roles reduced to one each simultaneously without either check alone catching it combined removal, which is itself a gap — see [TECHNICAL_DEBT.md](../06-planning/TECHNICAL_DEBT.md)).
- `/api/permissions` (direct grant editing, super_admin-only) and `/api/users` role-change (auto-sync via `syncModuleGrantsForRole`) are two different code paths that can both rewrite the same `UserModuleGrant`/`UserEntityAccess` rows.

## Dashboard composition — VERIFIED

Source: [lib/dashboardStats.ts](../../apps/api/src/lib/dashboardStats.ts). One call returns: open-lead count, overdue/due-today follow-up counts, 5 most-recently-updated open leads, lead counts by status (all 7 statuses, zero-filled), up to 5 "all" due-follow-up leads, 5 most recent activities, and manager KPIs (won/lost this month vs. previous month with delta, win-rate % for the current month = won / (won+lost), open pipeline value, and weighted forecast from `pipelineValueReport`). All entity-scoped and role-scoped (`visibleLeadWhere`).

## Reports composition — VERIFIED

Source: [lib/leadReports.ts](../../apps/api/src/lib/leadReports.ts), referencing `pipelineValueReport` (`lib/pipelineValue.ts`, not yet read in full).

- **Pipeline**: status breakdown (filtered date range applies to `createdAt`), plus separately-queried "closed in range" counts keyed on `wonAt`/`lostAt` falling in the range (distinct from the cohort counts, which are based on `createdAt`).
- **Follow-up health** / **sales performance**: per-owner rows; a `sales` role viewing their own reports only ever sees themselves as the one "owner."
- **Sales performance conversion rate** = won (cohort, by `createdAt`) / leads created, rounded to 1 decimal — note this mixes a cohort numerator with an all-time created denominator only within the filtered window, so the rate is range-relative, not lifetime.
- **Activity volume**: grouped by type and by calendar month (`yearMonthKey`, timezone-aware).
- **Lead sources**: grouped by the free-text `reference` field (blank shown as "(blank)").
- Admin/super_admin always see the full owner list in the response regardless of an `ownerId` filter (used for the report's owner dropdown); a `sales` user only ever sees their own row.

## Quotation outcome recording — VERIFIED

Source: [lib/quotationOutcome.ts](../../apps/api/src/lib/quotationOutcome.ts). Only applies to a `released` quotation. Four actions:

- **`requote`**: delegates straight to `createQuotationRevision` (defaults to reason `"Re-Quote"` if not given) — does not itself change lead status beyond what revision already does.
- **`follow_up`**: schedules `nextFollowUpAt`/`followUpTimezone` on the lead and logs a `follow_up_change` activity; does **not** write an `EditAuditLog` row (unlike the lead-workspace follow-up endpoint, which does via `rescheduleFollowUp` — two different code paths for scheduling a follow-up, one audited, one not). Explicitly rejects a literal `status: "expired"` in the request body with a guiding error message — "expired" is a computed display bucket, never a storable outcome.
- **`accepted`**/**`rejected`**: only allowed while the lead is still `quotation_released` (not e.g. after a requote has moved it elsewhere). `rejected` requires a `LostReason`. Sets `Quotation.status` to the same value, stamps `outcomeAt`, logs an activity, then drives the **lead** status to `won` (accepted) or `lost` (rejected) via `transitionStatus` — i.e. the quotation and lead status changes happen as two separate steps, the quotation update inside a transaction and the lead transition just after it (not atomic with each other).

## Quotation expiry — VERIFIED

Source: [packages/shared/src/quotationExpiry.ts](../../packages/shared/src/quotationExpiry.ts), [lib/expiringQuotations.ts](../../apps/api/src/lib/expiringQuotations.ts).

- Expiry is computed, not stored: `expiresAt = (sentAt ?? releasedAt) + validityDays` (whole days, UTC).
- Only a `released`-status quotation is ever considered for expiry (`isExpiringQuotationStatus`).
- Buckets: `active`, `expiring_soon` (≤7 days remaining, `QUOTATION_EXPIRY_WARNING_DAYS`), `expired` (negative days remaining).
- Surfaced only in `/api/reminders` (`listExpiringQuotations`, entity+role scoped via `visibleLeadWhere`), not as a scheduled job — there is no automatic "quotation about to expire" email; expiry is a dashboard/reminders-page signal only, discovered when a user visits the page.

## Tax rules by issuing entity — VERIFIED

Source: [packages/shared/src/tax.ts](../../packages/shared/src/tax.ts).

- Default tax rate is entity-code-driven: `india` → 18% (GST), everything else → 5% (UAE VAT) — i.e. the default assumes only two entity codes exist today even though the entity model supports arbitrary codes; a third entity code falls back to the UAE 5% default.
- For an `india`-issued quotation, the GST amount is split evenly into CGST + SGST (each half the GST percent) for display — this is **intra-state** GST presentation only; there is no handling for inter-state IGST, so all India quotations are presented as if the customer is in the same state as the issuing entity. Flagged as a potential business-rule gap, not confirmed as intentional.
- `taxPercent` is preferred; when only a legacy `taxAmount` is present, `inferTaxPercent` backs out an equivalent percent for display purposes only (storage still prefers `taxPercent`, see [lib/quotation.ts](../../apps/api/src/lib/quotation.ts)).

## Quotation wizard orchestration — VERIFIED

Source: [lib/quotationWizard.ts](../../apps/api/src/lib/quotationWizard.ts).

- **Visible steps are dynamic**, not fixed at 5: `buildWizardVisibleSteps(layout, includeEntityStep)` computes the step list from the global `QuotationWizardLayout` heading-visibility map, plus whether the acting user can issue from more than one entity (`includeEntityStep`). A user who can only issue from one entity never sees the entity-selection step at all.
- Starting a quotation (`startQuotation`) checks `userMayIssueFromEntity` — issuing-entity permission is governed by the same `UserEntityAccess` grants used for general entity access (`loadIssuableEntities`), not a separate permission.
- Starting a quotation auto-transitions the lead to `quotation` status if it isn't already (reusing `transitionStatus`, so this generates a `status_change` activity too) — this is a **second** path (besides `recordActivity`'s direct `transitionStatus` call in `lib/leadStatus.ts`) that can move a lead into `quotation`.
- Changing the issuing entity mid-wizard (step "entity") can trigger a **reseed** of entity-dependent quotation fields (`issuingEntityNeedsReseed`/`quotationEntityReseedData`, in `lib/quotationDraft.ts`, not yet read) — i.e. switching entities isn't just a label change, it can overwrite other draft fields derived from the entity's defaults.
- `wizardStep` only ever increases (`Math.max(quotation.wizardStep, stepIndex + 1)`) — it tracks "furthest step reached," not "current step," so returning to an earlier step and saving it does not move `wizardStep` backward.
- Saving a step is blocked once the lead has left `quotation` status or the quotation itself has left `draft` status — editing is only possible in that exact window.

## Pipeline value & weighted forecast — VERIFIED

Source: [lib/pipelineValue.ts](../../apps/api/src/lib/pipelineValue.ts). Open pipeline value = sum of `grandTotal` across all open (non-`won`/`lost`) leads' first quotation. Weighted forecast = same sum but each lead's value is multiplied by its status's weight from `PIPELINE_STAGE_WEIGHTS` (`new` 0.05 → `quotation_released` 0.6 → `won` 1.0, `lost` 0). A lead with no quotation yet contributes 0, not an estimate. "By month" aggregates **released** quotations' grand totals (not open pipeline) by the month they were released, for trend reporting.

## Copying line items between quotations — VERIFIED

Source: [lib/copyQuotationLineItems.ts](../../apps/api/src/lib/copyQuotationLineItems.ts). Source candidates are the 25 most recently updated quotations (any status) with at least one line item, visible to the actor and entity-scoped; results are filtered again through `canAccessLead` (ownership) after the DB query. The target quotation must be `draft`; items are either appended (default) or replace the target's existing items (`replace: true`); the target's `subtotal`/`grandTotal` are recomputed from the merged line items but the **existing tax amount is kept as-is** — i.e. copying line items does not recompute tax, only totals.

## Quotation revision diff ("Changes") — VERIFIED

Source: [lib/quotationChanges.ts](../../apps/api/src/lib/quotationChanges.ts). Compares two `QuotationRevisionSnapshot` rows (the requested revision vs. the immediately preceding snapshot, not an arbitrary pair) — a revision gets a diff only if a *previous* snapshot exists, so revision 1 (first release) never has a "Changes" view. Line items are matched by a composite key (`sortOrder + description + hsnCode + unit`), not by a stable line-item ID, so reordering or renaming a line is seen as a remove+add rather than a modification. Grand-total delta is only computed when both snapshots share the same currency. Access to this endpoint requires either `super_admin` or the `quotations` module grant — checked here independently of the router's own `requireModule` gate (this is the route defined before `quotationsRouter.use(...)`, see [API_REFERENCE.md](../02-architecture/API_REFERENCE.md)).

## Planned (not implemented)

See [REQUIREMENTS_REGISTER.md](../01-project/REQUIREMENTS_REGISTER.md) for company-centric CRM rules — none of those rules exist in the current schema or code.

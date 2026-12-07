# API Reference

Status: VERIFIED — all route files now read. Source: each router file under `apps/api/src/routes/`.

All routes are prefixed `/api`. Every router except `/api/public` and `/api/health` sits behind session + CSRF; most routers additionally apply `requireAuth`, `requireFreshPassword`, `requireRole`, `requireEntity`, `requireModule` as router-level middleware (`.use(...)`), so unless noted an endpoint inherits its router's full guard chain.

| Mount | Router file | Router-level guard chain |
|---|---|---|
| `GET /api/health` | `lib/health.ts` | none |
| `/api/public` | `routes/publicEnquiries.ts` | `ENQUIRY_SECRET` (not session) |
| `/api/auth` | `routes/auth.ts` | mixed per-route (see below) |
| `/api/users` | `routes/users.ts` | `requireAuth, requireFreshPassword, requireRole(admin, super_admin), requireModule("users")` |
| `/api/permissions` | `routes/permissions.ts` | `requireAuth, requireFreshPassword, requireRole(super_admin)` |
| `/api/entities` | `routes/entities.ts` | `requireAuth, requireFreshPassword` (admin-only sub-routes add `requireRole(super_admin)`) |
| `/api/leads` | `routes/leads.ts` + `routes/leadWorkspace.ts` | `requireAuth, requireFreshPassword, requireRole(admin, sales, super_admin), requireEntity, requireModule("leads")` |
| `/api/quotations` | `routes/quotations.ts` | `requireAuth, requireFreshPassword, requireRole(admin, sales, super_admin), requireEntity, requireModule("quotations")` (one route, `/:leadId/changes`, is defined *before* this `.use()` and carries its own copy of the same chain minus the module check) |
| `/api/quotation-sheets` | `routes/quotationSheets.ts` | `requireAuth, requireFreshPassword, requireRole(admin, sales, super_admin)` (+ per-route `requireModule("quotation_sheets")` or `requireQuotationLayoutRead`) |
| `/api/products` | `routes/products.ts` | `requireAuth, requireFreshPassword, requireRole(admin, sales, super_admin), requireEntity` (+ per-route `requireModule`) |
| `/api/reminders` | `routes/reminders.ts` | `requireAuth, requireFreshPassword, requireRole(admin, sales, super_admin), requireEntity, requireModule("reminders")` |
| `/api/dashboard` | `routes/dashboard.ts` | `requireAuth, requireFreshPassword, requireRole(admin, sales, super_admin), requireEntity, requireModule("dashboard")` |
| `/api/reports` | `routes/reports.ts` | `requireAuth, requireFreshPassword, requireRole(admin, sales, super_admin), requireEntity, requireModule("reports")` (+ `requireRole(admin, super_admin)` on the edit-audit sub-routes) |

**Resolved**: `routes/leadWorkspace.ts` is not separately mounted in `app.ts` — it exports `registerLeadWorkspace(leadsRouter)`, called from inside `routes/leads.ts` (after the `POST /` lead-creation route, before `GET /:id`), adding workspace sub-routes onto the same `/api/leads` router and inheriting its guard chain. Not dead code.

## `/api/auth`

| Method & path | Auth | Behaviour |
|---|---|---|
| `POST /login` | rate-limited | bcrypt check; regenerates session; sets `userId`; rotates CSRF; seeds `activeEntityId` |
| `POST /logout` | session | regenerates session (not destroy) |
| `GET /me` | session | current user or 401 |
| `PATCH /entity` | `requireAuth` | switch `activeEntityId`, validated against grants |
| `POST /forgot-password` | rate-limited | temp password + email, only if SMTP configured |
| `PATCH /profile` | `requireAuth` | name/jobTitle + optional password change |

## `/api/users` (admin/super_admin, module `users`)

| Method & path | Notes |
|---|---|
| `GET /` | admin sees all but `super_admin` users; super_admin sees all |
| `POST /` | create user; admin cannot create `super_admin`; auto-grants fallback-entity access + default module set for `admin`/`sales`; `super_admin` gets all-entity access |
| `GET /:id/open-leads` | count of open leads owned by user (for reassignment UX) |
| `GET /:id` | admin blocked from viewing a `super_admin` target |
| `PATCH /:id/active` | toggle active; blocks self-deactivation, blocks removing the last active admin/super_admin, requires `reassignLeadsTo` if deactivating an owner with open leads; invalidates sessions on deactivation |
| `PATCH /:id` | full update (name/email/role/active/password); blocks self role-change, last-admin/super-admin removal, admin assigning `super_admin`; re-syncs module grants when role changes; reassigns open leads if deactivating via this route too; invalidates sessions on password change or deactivation |

## `/api/permissions` (super_admin only)

| Method & path | Notes |
|---|---|
| `GET /users` | all users with their entity/module grants + full entity list |
| `PUT /users/:id` | sets `entityIds` + `modules`; `super_admin` targets are forced to all modules regardless of body |

## `/api/entities`

| Method & path | Auth | Notes |
|---|---|---|
| `GET /` | any authenticated user | active entities only, `{id, code, name}` |
| `GET /admin` | `requireRole(super_admin)` | full entity rows incl. countries |
| `POST /` | `requireRole(super_admin)` | creates entity; enforces one country→one entity exclusivity; first entity ever created becomes fallback automatically, or explicit `isFallback: true` reassigns it (clearing the previous fallback) |
| `PATCH /:id` | `requireRole(super_admin)` | blocks deactivating an entity that still has leads; blocks deactivating or un-fallbacking the current fallback entity without naming a replacement first |

## `/api/leads` (admin/sales/super_admin, entity+module `leads`)

| Method & path | Notes |
|---|---|
| `GET /owners` | admin roles only; sales gets `[]` |
| `GET /duplicates` | checks email/phone/company against `findLeadDuplicates`, entity-scoped |
| `GET /import/template` | CSV template download |
| `POST /import` | CSV upload (Multer, memory storage, ≤2MB, 1 file); admin can assign an owner, else defaults to self |
| `GET /` | paginated, entity-scoped (`visibleLeadWhere`), filters: search, status, ownerId (admin only), followUp bucket (computed in-app via `classifyFollowUp`, not a DB query) |
| `POST /` | creates lead; non-admin owner forced to self; entity is **derived from country** via `resolveEntityIdFromCountry` and must match the user's active entity or the request is rejected (`countryEntityMismatchMessage`) — i.e. a user cannot create a lead for a country routed to a different entity than the one they're currently working in; reserves a lead number; logs a `note` activity |
| *(lead-workspace sub-routes registered here via `registerLeadWorkspace`, not yet individually enumerated — see Known gaps)* | |
| `GET /:id` | loads lead, upserts a `LeadOpen` row (view tracking), returns full workspace shape |
| `PATCH /:id` | same country/entity consistency check as create; logs an owner-change activity if owner changes |
| `DELETE /:id` | deletes lead files then the lead row (hard delete, no soft-delete flag found on `Lead`) |

## `/api/quotations` (admin/sales/super_admin, entity+module `quotations`)

| Method & path | Notes |
|---|---|
| `GET /:leadId/changes` | defined before the router's `.use()` guard — duplicates the same auth/role/entity chain inline but **omits** the `requireModule("quotations")` check |
| `GET /` | paginated list, scoped to leads in `quotation`/`quotation_released` status, entity-visible to the user; search matches quotation number or lead fields; optional `quotationStatus` filter |
| `GET /line-item-sources` | lists other leads' quotations as copy-from candidates |
| `POST /:leadId/start` | starts the wizard for a lead (`startQuotation`) |
| `PATCH /:leadId/outcome` | records accepted/rejected/expired outcome (`recordQuotationOutcome`) |
| `POST /:leadId/copy-line-items` | copies line items from another lead's quotation, optionally replacing existing |
| `POST /:leadId/revision` | reopens a released quote — see [BUSINESS_RULES.md](../04-standards/BUSINESS_RULES.md) |
| `PATCH /:leadId/draft` | autosave, rate-limited (30/min/user) |
| `PATCH /:leadId/step/:step` | saves one wizard step (0–4) |
| `GET /:leadId` | full quotation detail + wizard fields |
| `POST /:leadId/preview-pdf` | renders a non-persisted preview PDF, rate-limited (10/min/user) |
| `POST /:leadId/preview-html` | renders preview HTML, rate-limited (120/min/user, prod only) |
| `POST /:leadId/submit` | release flow — see [BUSINESS_RULES.md](../04-standards/BUSINESS_RULES.md), rate-limited with the PDF limiter |

Entity isolation on this router is enforced both by `requireEntity` and explicitly in `assertQuotationLeadAccess` (404 if the quotation's lead belongs to a different entity than the active one, 403 if `canAccessLead` fails for ownership reasons).

## `/api/quotation-sheets` (admin/sales/super_admin)

| Method & path | Guard | Notes |
|---|---|---|
| `GET /preview` | `requireModule("quotation_sheets")` | renders a static reference quotation preview by entity code (default `uae`) |
| `GET /layout` | `requireQuotationLayoutRead` (distinct, lighter-weight read check) | returns the global heading-visibility map |
| `GET /` | `requireModule("quotation_sheets")` | full sheet catalog payload built from the layout |
| `PUT /layout` | `requireModule("quotation_sheets")` | updates the global `QuotationWizardLayout` heading modes |

## `/api/products` (admin/sales/super_admin, entity-scoped)

| Method & path | Guard | Notes |
|---|---|---|
| `GET /` | `requireModule("quotations")` | active products only, max 50 rows, search by code/description/material — used by the quotation wizard's product picker |
| `GET /manage` | `requireModule("quotation_sheets")` | all products (incl. inactive) for admin management UI |
| `POST /` | `requireModule("quotation_sheets")` + `isAdminRole` check | unique `(entityId, code)` enforced in app code (not just the DB constraint) |
| `PATCH /:id` | same | |
| `DELETE /:id` | same | **soft delete** — sets `active: false`, does not remove the row |

Note: both `/api/products` and the quotation module gate overlap deliberately — ordinary sales users can *read* products (module `quotations`) but only admins can manage them (module `quotation_sheets` + role check).

## `/api/reminders` (admin/sales/super_admin, entity+module `reminders`)

| Method & path | Notes |
|---|---|
| `GET /` | paginated, filterable (`all/overdue/due_today/upcoming`), timezone-aware bucket classification done in-app (loads all candidate leads, classifies, then pages the matching IDs — no DB-level bucket filter); also returns `expiringQuotations`/`expiredQuotes` counts and items via `listExpiringQuotations` |

## `/api/dashboard` (admin/sales/super_admin, entity+module `dashboard`)

| Method & path | Notes |
|---|---|
| `GET /` | single endpoint, delegates entirely to `dashboardStats(user, activeEntityId, timezone)` — internal composition not yet read |

## `/api/reports` (admin/sales/super_admin, entity+module `reports`)

| Method & path | Guard | Notes |
|---|---|
| `GET /edit-audit/export` | + `requireRole(admin, super_admin)` | CSV export of the audit log, row-per-change |
| `GET /edit-audit` | + `requireRole(admin, super_admin)` | paginated JSON audit log (wraps `listEditAudit`) |
| `GET /export/:tab` | | CSV export for one of 5 report tabs: `pipeline`, `follow_up_health`, `sales_performance`, `activity_volume`, and a default (lead sources) tab |
| `GET /` | | JSON `reportSummary` for all tabs at once, filtered by date range (YYYY-MM-DD), owner, timezone |

Report tabs confirm dashboard/report domains: sales pipeline (status breakdown + weighted forecast value), follow-up health per owner, sales performance (leads/activities/win-rate per rep), activity volume (by type and period), and lead source breakdown.

## Remaining gaps

Internal composition of `dashboardStats`, `reportSummary`, `startQuotation`/`quotationWizard.ts`, `quotationChanges.ts`, `quotationOutcome.ts`, `copyQuotationLineItems.ts`, `expiringQuotations.ts`, and the lead-workspace sub-routes registered by `registerLeadWorkspace` have not been individually read — endpoint list above reflects the route layer, not every internal helper's logic.

# Frontend Reconstruction Architecture Plan

**Status:** Sprint FE-0.1 — planning complete, 2026-12-08. Documentation only; no
frontend code written, no `apps/web` created, no dependency installed.

This document holds the FE-0.1 deliverables that were still outstanding after
the first FE-0.1 pass: the page/functionality inventory, page-to-API mapping,
and the proposed technology/architecture for a reconstructed `apps/web`. The
bundle-compatibility findings (API call shape, auth model, storage usage) are
in [FRONTEND_RECOVERY.md](FRONTEND_RECOVERY.md) and are not repeated here.

The recovered-frontend-serving work (port 5173, `/api` reverse proxy to the
backend on port 3001) was already completed in Phase 1B — see
[../05-operations/LOCAL_SETUP.md](../05-operations/LOCAL_SETUP.md) and commit
`71c6bcb` ("Phase 1B: serve recovered frontend locally against isolated
backend"). This plan does not repeat or re-propose that work.

## 1. Existing application page and functionality inventory

Derived from the recovered bundle's per-page chunk names (`reference/frontend/assets/`,
confirmed in FE-0.1's bundle inspection) and the backend route surface
(`apps/api/src/routes/`, confirmed in this pass by direct code reading).

| Page / chunk | Functionality (inferred from chunk name + mapped API below) |
|---|---|
| Dashboard (`DashboardMotionLayer`, `DashboardStatusChart`, `StatusDonutChart`) | Lead/quotation status overview, charts |
| `LeadBoard` | Kanban-style lead status board |
| `LeadListView` | Tabular lead list, filtering |
| `LeadImportPage` | Bulk lead import from file |
| Lead detail / workspace (no standalone chunk name found; likely part of the app shell or `LeadBoard`/`LeadListView`) | Lead status change, follow-up, activities, documents (maps to `leadWorkspace.ts`) |
| `QuotationWizardPage` | Multi-step quotation creation/editing |
| `QuotationSheetsPage`, `QuotationSheetPreview` | Quotation sheet layout, preview, PDF/HTML preview |
| `ProductsPage` | Product master list/edit |
| `EntitiesPage` | Entity list/admin, entity switching |
| `UserAccessPanel`, `UserPermissionsPage` | User management, role/module/entity permission grants |
| `ReportsPage`, `ReportTabBody` | Reporting, tabbed report views, exports |
| `EditAuditPage` | Edit-audit log viewer |
| `MastersPage` / `MastersHubCrumb` | Masters hub (likely a landing/index page linking to Products/Entities/etc.) |
| `DocumentViewer` | Document/attachment viewer |
| Login (no standalone chunk name found; likely in the app shell `index-COZYZv-h.js`) | Email/password login, forgot-password |

This inventory is derived from compiled-bundle chunk names and backend
routes only — it has not been verified by running the pages at runtime in
this pass (that verification was done earlier in Phase 1B for login, API
connectivity and entity selection only; it was not repeated for every page
listed here). Flagged as an assumption, not a verified fact, per CLAUDE.md's
"distinguish verified facts from assumptions" rule.

## 2. Page-to-API dependency mapping

Backend route files and their endpoints (`apps/api/src/routes/`, read directly,
2026-12-08):

| Page (inferred) | Backend route file | Endpoints |
|---|---|---|
| Login / session | `auth.ts` | `POST /login`, `POST /logout`, `GET /me`, `PATCH /entity`, `POST /forgot-password`, `PATCH /profile` |
| Dashboard | `dashboard.ts` | `GET /` |
| EntitiesPage | `entities.ts` | `GET /`, `GET /admin`, `POST /`, `PATCH /:id` |
| LeadBoard / LeadListView / lead detail | `leads.ts` | `GET /owners`, `GET /duplicates`, `GET /import/template`, `POST /import`, `GET /`, `POST /`, `GET /:id`, `PATCH /:id`, `DELETE /:id` |
| Lead detail — status/follow-up/activities/documents | `leadWorkspace.ts` (mounted under `leads.ts`) | `PATCH /:id/status`, `PATCH /:id/follow-up`, `POST /:id/activities`, `PATCH /:id/activities/:activityId`, `POST /:id/documents`, `GET /:id/documents/:documentId`, `GET /:id/documents/:documentId/download`, `DELETE /:id/documents/:documentId` |
| QuotationWizardPage | `quotations.ts` | `GET /`, `GET /line-item-sources`, `POST /:leadId/start`, `PATCH /:leadId/outcome`, `POST /:leadId/copy-line-items`, `POST /:leadId/revision`, `PATCH /:leadId/draft`, `PATCH /:leadId/step/:step`, `GET /:leadId`, `POST /:leadId/preview-pdf`, `POST /:leadId/preview-html`, `POST /:leadId/submit` |
| QuotationSheetsPage / QuotationSheetPreview | `quotationSheets.ts` | `GET /preview`, `GET /layout`, `GET /`, `PUT /...` |
| ProductsPage | `products.ts` | `GET /`, `GET /manage`, `POST /`, `PATCH /:id`, `DELETE /:id` |
| UserAccessPanel / UserPermissionsPage | `users.ts`, `permissions.ts` | `GET /`, `POST /`, `GET /:id`, `GET /:id/open-leads`, `PATCH /:id`, `PATCH /:id/active`; `GET /users`, `PUT /users/:id` |
| ReportsPage / ReportTabBody / EditAuditPage | `reports.ts` | `GET /`, `GET /export/:tab`, `GET /edit-audit`, `GET /edit-audit/export` |
| Public enquiry inbox (future — see module doc) | `publicEnquiries.ts` | `POST /enquiries` (unauthenticated, secret-header gated) |
| Reminders (likely dashboard-adjacent, no dedicated chunk found) | `reminders.ts` | `GET /` |

Every route above sits behind the same middleware chain confirmed in Sprint
0.2E.1 (`requireAuth` → `requireFreshPassword`/role/module checks →
`requireEntity` where applicable) — a reconstructed frontend must handle the
same `401`/`403`/`404` responses the compiled frontend already handles today
(string search in FE-0.1 found no bespoke per-page error handling beyond the
generic `q()` fetch wrapper).

## 3. Recommended frontend technology stack and compatible versions

Matching what the compiled bundle already uses (confirmed in FE-0.1 by vendor
chunk names) minimizes behavioral drift during reconstruction and keeps the
two frontends (recovered, reconstructed) comparable side by side:

- **React 18** + **React Router 6** (vendor chunks `react-*`, `react-router-*` were present in the bundle; exact versions were not recoverable from a minified bundle with no source map or lockfile — pin current stable minor versions at implementation time, not here).
- **TypeScript**, strict mode — consistent with `apps/api`/`packages/shared`.
- **Vite** as the build tool (the bundle's `index.html` loads a single ES module entry with content-hashed chunk names, consistent with a Vite/Rollup build — not confirmed by any config file, since the original `apps/web` source was never recovered).
- **Recharts** for charts (`recharts-*` chunk) — dashboard status chart, report charts.
- **Framer Motion** (`framer-motion-*` chunk) — dashboard motion layer, transitions.
- **dnd-kit** (`dnd-kit-*` chunk) — `LeadBoard` drag-and-drop status moves (`useLeadStatusMove` chunk name supports this).
- **ExcelJS** (`exceljs-*` chunk) — report/lead-list export to Excel, client-side.
- No state-management library chunk (Redux, Zustand, etc.) was identified among the vendor chunks — state management is likely local/component-level or a lightweight pattern baked into the app shell; see section 7.
- No CSS-framework vendor chunk was identified; the single stylesheet (`index-5OZ6QYBw.css`) suggests either a utility framework compiled away (e.g. Tailwind, which produces no separate runtime chunk) or hand-written CSS. Confirm by inspecting that stylesheet's class-naming convention before committing to a styling approach in FE-0.2+ (not done in this pass — out of scope for an architecture plan, belongs to the first implementation sprint).

This stack choice is a recommendation for approval, not an implementation
decision made here.

## 4. Proposed `apps/web` folder structure

```
apps/web/
  src/
    app/              # app shell, router, providers
    pages/            # one folder per page/module (Dashboard, Leads, Quotations, ...)
    components/       # shared/reusable UI components
    features/         # feature-scoped logic (e.g. lead-board drag state, quotation wizard steps)
    api/              # API client modules (one per backend route file, mirroring apps/api/src/routes/)
    hooks/
    lib/              # formatting, validation helpers, constants
    types/            # shared with packages/shared where applicable
    styles/
  public/
  index.html
  vite.config.ts
  tsconfig.json
  package.json
```

Mirrors the monorepo's existing `apps/api` + `packages/shared` convention
(workspace package, own `package.json`, shared types imported from
`@testron/shared` where the backend already exports them).

## 5. Reusable component architecture

- **Layout primitives**: app shell (nav, entity switcher, user menu), page header, content panel — used by every page.
- **Data display**: data table (sort/filter/paginate — see section 10), status badge, stat tile, empty state, loading state.
- **Forms**: form field wrappers bound to the chosen validation library (section 9), consistent error display.
- **Feedback**: toast/notification, confirm dialog (for destructive actions — matches the existing backend's irreversible-action patterns, e.g. user deactivation).
- **Domain-specific, reused across pages**: entity badge/selector (used by `EntitiesPage`, lead forms, quotation forms — all of which are entity-scoped per `ENTITY_SECURITY_MODEL.md`), lead status pill, document/attachment list item.

Each component should be built once a second page needs it, not
speculatively ahead of the module-by-module roadmap in section 13 — avoiding
the premature-abstraction pattern this project's working rules warn against.

## 6. API client architecture

One client module per backend route file (mirrors section 2's mapping),
each a thin typed wrapper over a single shared `fetch` helper:

- A single shared request function (matching the compiled bundle's existing
  `q(url, options)` pattern confirmed in FE-0.1: relative path, `credentials: "include"`,
  JSON body, `X-CSRF-Token` header on mutations) — reused by every client module rather than
  duplicated per page.
- No client-side base URL or environment-specific API host — consistent with
  the existing backend being same-origin (via the proxy today, same-origin in
  production) and with CLAUDE.md's "preserve existing application behaviour."
- Centralized `401` handling (redirect to login) and `403`/`404` passthrough
  to the calling page (so entity-scoping rejections, e.g. from `requireEntity`
  or `loadAccessibleLead`, surface as page-level errors, not silent failures).
- Entity context: the API client does **not** send an explicit `entityId`
  parameter on mutations, matching the current backend contract and the
  compiled frontend's existing behavior (confirmed in FE-0.1) — this keeps the
  reconstructed frontend compatible with the current session-based entity
  model (Approach A/D in the Sprint 0.2E.1 architecture comparison,
  [P0_RISK_REGISTER.md](../06-planning/P0_RISK_REGISTER.md)), and defers any
  explicit-per-request-entity-context change (Approach B/C) until that is
  separately approved.

## 7. Application state management

No dedicated state-management library was identified in the bundle (section
3). Recommended approach, consistent with that finding and with avoiding
unnecessary dependencies:

- **Server state** (leads, quotations, products, users, reports): a
  lightweight data-fetching/caching layer (e.g. a small `useQuery`-style hook
  built on the API client, or a minimal library such as TanStack Query if the
  team prefers a maintained one) — cache keyed by entity + resource, so an
  entity switch invalidates the relevant caches. This is the frontend
  analogue of the backend's "fresh query every request" pattern
  (`ENTITY_SECURITY_MODEL.md`) and should not reintroduce stale-entity
  display bugs.
- **UI/local state**: component-local `useState`/`useReducer`; no global
  client-state store is justified by the page inventory in section 1 — most
  state is page-scoped (wizard step, board drag state, filter state).
- **Session/entity state**: a single app-level context sourced from `GET /me`
  (matches the existing backend contract), refreshed after `PATCH /auth/entity`
  — mirrors the compiled frontend's confirmed behavior.

## 8. Form handling and validation

- A single form library (e.g. React Hook Form) paired with a schema
  validator (e.g. Zod) shared, where practical, with `packages/shared`'s
  existing validation logic — avoids duplicating business-rule validation
  (e.g. the country-to-entity cross-check in `leads.ts`, confirmed in Sprint
  0.2E.1) between frontend and backend; the backend remains the source of
  truth and authoritative validator regardless.
- Field-level error display driven by the backend's existing structured
  error responses (`{ field, message }` shape, confirmed by the country-check
  `400` response read in Sprint 0.2E.1) rather than inventing a new error
  contract.

## 9. Routing and navigation

- React Router 6 (matches section 3), route table mirroring section 1's page
  inventory, nested routes for entity-scoped sections.
- Route guards at the layout level checking session/role/module access from
  the `GET /me` payload — client-side guards are a UX convenience only; the
  backend's existing middleware chain (`requireAuth`/`requireRole`/`requireModule`/`requireEntity`)
  remains the actual authorization boundary, unchanged.
- No explicit entity segment in the URL (e.g. no `/entity/:entityId/leads`)
  unless and until Approach B/C (explicit per-request entity context) is
  separately approved — matches section 6's API client decision.

## 10. Data tables, pagination and filters

- A single reusable data-table component (section 5) used by `LeadListView`,
  `ProductsPage`, `UserAccessPanel`, `ReportsPage`/`ReportTabBody`.
- Pagination and filtering: confirm against each backend endpoint's actual
  query-parameter support (e.g. `leads.ts`'s `GET /`) before implementing —
  not verified in this pass, since it requires reading each handler's query
  parsing in detail, which is implementation-sprint work, not architecture
  planning.
- Export: client-side Excel export via ExcelJS (section 3) for report/lead-list
  exports, consistent with the bundle's existing dependency.

## 11. Document handling

- `DocumentViewer` chunk + `leadWorkspace.ts`'s document endpoints
  (`POST/GET/DELETE /:id/documents/:documentId`) indicate file upload,
  preview and download are already a backend-supported feature.
- Recommend a shared upload component (multipart form, progress indicator)
  and a shared viewer component (PDF/image preview, download fallback) reused
  across lead documents and quotation PDF/HTML previews (`preview-pdf`,
  `preview-html` in `quotations.ts`).

## 12. Responsive layouts and enterprise UI design system

- No dedicated design-system or component-library vendor chunk was found in
  the bundle (section 3) — the existing UI is most likely hand-built
  components over the single stylesheet. A reconstructed frontend should
  define a small internal design system (spacing, typography, color tokens,
  the component set in section 5) rather than adopt a heavyweight third-party
  UI kit, to stay consistent with what is actually being replaced.
- Responsive breakpoints: not verifiable from the compiled bundle alone
  (CSS behavior requires rendering, not string search) — defer to the first
  implementation sprint to inspect the recovered frontend's rendered layout
  at common breakpoints before fixing values.

## 13. Module-by-module reconstruction roadmap

Proposed order, grouping by shared API surface and risk, smallest/lowest-risk
first:

1. **Shell + auth** — app shell, login, session/entity context, nav. No
   business data yet. Validates the API client and session model end-to-end.
2. **Dashboard** — read-only, lowest risk, exercises the charts stack (Recharts, Framer Motion).
3. **Leads** — `LeadListView`, `LeadBoard`, lead detail/workspace (status,
   follow-up, activities, documents). Highest page count; exercises the data
   table, drag-and-drop, document-handling components.
4. **Quotations** — `QuotationWizardPage`, `QuotationSheetsPage`/`Preview`.
   Depends on Leads being in place (quotations are lead-scoped).
5. **Products, Entities, Users/Permissions** — admin-facing masters; lower
   traffic, can run in parallel with step 4 once the shared component set
   (section 5) exists.
6. **Reports, Edit Audit** — depends on all prior modules existing to have
   meaningful data to report on.

Each step is independently shippable behind the parallel-port setup (see
[FRONTEND_PARALLEL_DEV.md](FRONTEND_PARALLEL_DEV.md)), compared page-by-page
against the recovered frontend on port 5173 before being considered done.

## 14. Acceptance criteria for each implementation sprint

Applies to every module in section 13:

- The reconstructed page is reachable via the same route path and nav entry
  as the recovered frontend.
- Every API call the page makes matches section 2's mapping exactly — no new
  endpoint, no removed field, unless separately approved.
- Side-by-side manual comparison against the recovered frontend (port 5173)
  for the same test account/entity/data: same data shown, same role/entity
  access restrictions enforced (401/403/404 behavior unchanged).
- No change to backend route files, middleware, or authorization logic as
  part of a frontend sprint — any backend gap found is reported and deferred
  to its own sprint, not fixed inline.
- Existing regression test suite still passes (reconstruction is additive;
  it must not require any backend test change).
- No `apps/web` work is committed until its own sprint's explicit review and
  approval, consistent with every other sprint in this project.

## Not addressed in this document

- Styling/breakpoint specifics (section 12) — require runtime inspection, not architecture planning.
- Exact dependency versions (section 3) — pinned at implementation time.
- Implementation of any of the above — this document is a plan for approval, not a build.

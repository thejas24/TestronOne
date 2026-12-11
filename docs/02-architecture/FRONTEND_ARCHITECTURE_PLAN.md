# Frontend Reconstruction Architecture Plan

**Status:** Sprint FE-0.1 — planning complete, 2026-12-08, approved 2026-12-10 (commit
`ea5b1a8`). **FE-0.2 (2026-12-10, committed `b511df7`) implemented this plan's foundation layer** —
`apps/web` scaffold, API client, session/entity context, design tokens. **FE-0.3A (2026-12-10,
not yet committed) implemented** section 13 step 1 (shell + auth) and step 2 (dashboard) — see
[SESSION_HANDOVER.md](../06-planning/SESSION_HANDOVER.md#fe-02-closure-and-fe-03a--application-shell-authentication-dashboard-2026-12-10)
for exact scope and results. Steps 3–6 (Leads, Quotations, Products/Entities/Users, Reports)
remain unimplemented, as planned — shown as disabled "Soon" nav entries, not functional pages.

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

## FE-0.1 Final Architecture Review (2026-12-10) — stack versions and sprint breakdown

Builds on sections 1–14 above (not repeated). Baseline: commit `663586b` (Sprint 0.2F closure).
Monorepo constraint confirmed by reading `package.json`/`apps/api/package.json` directly: root
`engines.node >= 22` (installed: v24.18.0), workspace already on `typescript ^5.8.2`,
`zod ^3.24.2`, `vitest ^4.1.11` — recommending matching majors below keeps `apps/web`
consistent with `apps/api`/`packages/shared`, not a separate stack.

### Recommended versions (none installed — pin at FE-0.2 implementation time)

| Dependency | Version line | Essential now / deferred | Why |
|---|---|---|---|
| React | 19.x | Essential | Current stable; bundle inspection (section 3) only confirmed React 18-family chunk names from a minified bundle with no version string — 19 is the correct forward pick for new code, not a compatibility requirement with the recovered bundle, which stays untouched on its own 5173 server. |
| TypeScript | 5.8.x (match `apps/api`) | Essential | Keeps one TS version across the monorepo; avoids the two-tsconfig drift CLAUDE.md's "extend existing modules" spirit warns against. |
| Vite | 6.x or 7.x | Essential | Build tool; matches the bundle's inferred build signature (section 3). Pin the latest stable 6.x unless a specific 7.x feature is needed — no current requirement forces 7.x. |
| Tailwind CSS | 4.x | Essential | Section 12 found no design-system vendor chunk in the recovered bundle, i.e. nothing to match — free choice. Tailwind 4's zero-runtime-chunk output is consistent with that bundle's single plain stylesheet, and avoids hand-rolling a token system from scratch. |
| shadcn/ui | N/A (copied source, not a package version) | Essential, but scoped | Not an npm dependency — components are copied into `apps/web/src/components/ui`. Use it only for the small reusable primitives in section 5 (button, dialog, form field, table shell); do not adopt its full component catalog speculatively. |
| React Router | 7.x (framework-agnostic "data mode", not the full Remix framework mode) | Essential | Matches section 9; current stable major. |
| TanStack Query | 5.x | Essential | This *is* the "lightweight data-fetching/caching layer" section 7 recommended rather than hand-rolling one — maintained, well-known, satisfies the entity-scoped-cache-key requirement directly. |
| React Hook Form | 7.x | Essential | Matches section 8's form-library recommendation. |
| Zod | 3.x (match `apps/api`'s `^3.24.2`, not Zod 4) | Essential | Section 8 recommends sharing validation logic with `packages/shared` where practical — staying on the same major the backend already uses avoids a schema-shape mismatch between the two; do not upgrade the frontend to Zod 4 independently of the backend. |
| TanStack Table | 8.x | Essential | Headless table logic for the single reusable data-table component (section 10); pairs with TanStack Query without a separate state-management library. |
| Recharts | 2.x | Essential | Matches the bundle's existing `recharts-*` chunk (section 3) — same library, not a replacement, for the dashboard/report charts. |
| Lucide React | latest (unpinned major, icon sets rarely break) | Essential | Lightweight icon set; no vendor chunk conflict since the bundle had no identifiable icon library chunk name. |
| Vitest | 4.x (match `apps/api`'s `^4.1.11`) | Essential | One test runner across the monorepo; `apps/api` already proved this major works in this environment. |
| React Testing Library | 16.x | Essential | Already present as a **devDependency of `apps/api`** (`^16.3.3` — unusual for a backend package, likely added for some rendering/PDF-template test; confirmed by reading `apps/api/package.json` directly). `apps/web` should declare its own copy at the same major rather than relying on the hoisted one, but this confirms no version-conflict risk. |
| Framer Motion | match bundle's existing usage, 11.x/12.x | **Deferred** | Only needed where the recovered bundle used it (dashboard motion layer) — not essential for FE-0.2 (foundation) or most of FE-0.3B/C (data-heavy screens); add when the dashboard module is actually built (FE-0.3A), per section 5's "build once a second page needs it." |
| dnd-kit | latest 6.x | **Deferred** | Only needed for `LeadBoard`'s drag-and-drop; add in FE-0.3B, not before. |
| ExcelJS | latest 4.x | **Deferred** | Only needed for report/lead-list export; add in FE-0.3E. Avoids an unused heavy dependency sitting in `apps/web` from FE-0.2 onward. |

No paid library or external service is required by anything above. All are MIT/permissive-licensed, matching the existing stack's dependency posture (no license review flagged in prior sprints for `apps/api`'s own dependencies).

### Sprint-wise deliverables (FE-0.2 → FE-0.4)

| Sprint | Deliverables | Depends on | Acceptance criteria |
|---|---|---|---|
| **FE-0.2 — Editable frontend foundation** | `apps/web` scaffold (Vite + React + TS + Tailwind, section 4's folder layout, `package.json`/`tsconfig.json`/`vite.config.ts` with the `/api` proxy to port 3001); the single API client request helper (section 6); the session/entity context provider sourced from `GET /me` (section 7); shadcn/ui primitives installed/copied (button, input, dialog, toast, table shell) with no page content yet; Vitest + RTL wired with one smoke test. | Sprint 0.2F closure (done) | `npm run dev -w @testron/web` serves an empty shell on 5174 without touching port 5173; a logged-in session from 5173 is visible on 5174 (confirms the cookie-sharing finding above, does not fix it); `npm run build`/`typecheck` clean; no page routes yet beyond a placeholder. |
| **FE-0.3A — Shell, auth, dashboard, entity selector** | Login page; app shell (nav, user menu); entity selector **always visible, including when no entity is currently selected** (closes the FE-0.3A gap tracked in `BACKLOG.md`); dashboard (read-only, Recharts + Framer Motion added here per the deferred-dependency table above). | FE-0.2 | Login/logout round-trip matches the recovered frontend's behavior; entity selector never silently disappears (the specific defect being closed); dashboard figures match the recovered frontend for the same account/entity; side-by-side comparison per `FRONTEND_ARCHITECTURE_PLAN.md`'s existing acceptance criteria (section 14). |
| **FE-0.3B — Leads and reminders** | `LeadListView`, `LeadBoard` (dnd-kit added here), lead detail/workspace (status, follow-up, activities, documents — using the shared upload/viewer components from section 11), reminders screen. | FE-0.3A | Same side-by-side parity check; lead creation/edit/reassignment/document upload all match recovered-frontend behavior and the already-passing backend security-test matrix (no new endpoint, no removed field, per section 14). |
| **FE-0.3C — Masters and administration** | Products/masters, Entities admin, Users/Permissions admin. Includes the approved **entity-assignment-during-user-creation** usability addition (FE-0.3C requirement already tracked in `BACKLOG.md`) — a UI convenience only, the dedicated Access page is retained unchanged per that same tracked requirement. | FE-0.2 (can run parallel with FE-0.3B once shared components exist) | Entity-scoped product isolation, user role/module/entity-grant editing, and admin-removal-protection UX (reflecting the already-resolved P0-002/P0-003 backend behavior) all verified against the recovered frontend. |
| **FE-0.3D — Existing quotations** | `QuotationWizardPage` (multi-step), `QuotationSheetsPage`/preview. Reuses Leads module for lead-scoping. | FE-0.3B | Draft save, preview, submit, and revision-start flows match the recovered frontend and the existing backend contract exactly — no quotation-engine change (explicitly out of scope, matches CLAUDE.md's hold on quotation-module enhancements). |
| **FE-0.3E — Reports and documents** | ReportsPage/ReportTabBody/EditAuditPage (ExcelJS export added here); centralized document viewing beyond per-lead attachments, within the current backend's existing document endpoints only (no Document Management module redevelopment — that remains a separate, unapproved future-module item per `FUTURE_MODULES.md`). | FE-0.3B, FE-0.3D | Report exports match recovered-frontend output for the same date range/account; edit-audit log viewer reflects existing `EditAuditLog` data only (no new audit-trail capability — that gap is a separate, already-tracked pre-production requirement, not fixed here). |
| **FE-0.4 — Integration and acceptance** | Full side-by-side parity pass across every module above; role-specific acceptance testing — **including a verified synthetic Sales-role user**, closing the discrepancy recorded in Sprint 0.2F (`P0_RISK_REGISTER.md`/`SESSION_HANDOVER.md`: no Sales-role account currently exists in `dev.local.sqlite`); explicit test of the shared-session-across-tabs/ports behavior documented above and in P0-R01; project-owner manual acceptance sign-off. | All of FE-0.3A–E | Mirrors the structure of the already-completed Sprint 0.2F manual acceptance checklist, extended to the new frontend; no regression in the existing 87/87 automated backend security suite; project owner explicit sign-off before any cutover discussion (cutover itself — retiring port 5173 — is not in scope for FE-0.4 and needs its own future approval). |

FE-0.2 and FE-0.3A do not duplicate work: FE-0.2 builds the scaffold, proxy, API client and
context/provider plumbing with **no page content**; FE-0.3A is the first sprint to build an
actual page (login/dashboard) on top of that plumbing.

**FE-0.3A status (2026-12-10): COMPLETE AND OWNER-ACCEPTED** — 8/8 manual sections, 179/179
requirements, corrections 01–06 all accepted (see `SESSION_HANDOVER.md` and
`FE_0_3A_MANUAL_ACCEPTANCE_CHECKLIST.md`). Checked into a local Git checkpoint. FE-0.3B has not
started.

### Estimated complexity (relative, not time-boxed — no estimation methodology was requested beyond relative sizing)

| Sprint | Complexity | Why |
|---|---|---|
| FE-0.2 | Low | Scaffolding and plumbing only, well-defined by sections 4/6/7 above; no business logic. |
| FE-0.3A | Medium | First real page, must get the entity-selector-always-visible requirement and session/entity context right — mistakes here propagate to every later sprint. |
| FE-0.3B | High | Largest page count (section 1), drag-and-drop, document handling, highest API surface (`leads.ts` + `leadWorkspace.ts`). |
| FE-0.3C | Medium | Several admin screens, but each is a straightforward CRUD-over-table pattern once the shared data-table/form components exist. |
| FE-0.3D | High | Multi-step wizard state, PDF/HTML preview integration, revision semantics — the most stateful single feature in the inventory. |
| FE-0.3E | Medium | Mostly read-only (reports) plus one export integration (ExcelJS); edit-audit viewer is a simple table. |
| FE-0.4 | Medium | Not new feature work, but breadth of manual verification across every module, plus closing the Sales-user gap and the cross-port session test, make it more than a formality. |

### Known frontend requirements addressed above

All six items from this review's own instructions are now explicitly placed: entity selector
always visible (FE-0.3A), revoked/inactive entity access handling (already a backend behavior
per Sprint 0.2E.2/0.2E.3 — FE-0.3A must render the existing 403s without a misleading fallback,
not invent new backend logic), no misleading entity context (same), entity assignment during
user creation while retaining the Access page (FE-0.3C, already tracked), role-specific
acceptance testing with a verified synthetic Sales user (FE-0.4 — gap, not yet created; creating
it is a Task-4-style seed action requiring its own approval, not done in this review), explicit
cross-tab/cross-port session review (documented above, FE-0.4 verification step).

## FE-DS.1 Design System Architecture Proposal (2026-12-10) — research only, not implemented

**Owner decision recorded:** official shadcn/ui is selected as the application-wide visual
design and component architecture, using the "Dashboard 01" block
(https://ui.shadcn.com/blocks/dashboard) as the primary visual reference. The development
sequence is revised to insert **FE-DS.1–FE-DS.4** before FE-0.3B. This section is FE-DS.1's
research deliverable: verified findings and a proposed architecture, **no code written**.

### 1. Current state (verified by direct inspection)

- No `components.json` exists anywhere in `apps/web` — the shadcn CLI has never been run here.
  All current UI primitives (`button.tsx`, `card.tsx`, `dialog.tsx`, `dropdown-menu.tsx`, etc.)
  are hand-rolled, built on native HTML/ARIA semantics (e.g. `<dialog>`) rather than Radix, per
  `DECISION_LOG.md`'s existing "avoid unnecessary component libraries" decisions.
- Versions in place: React `^19.2.0`, Vite `^7.1.12`, TypeScript `^5.8.2`/`5.9.3` resolved,
  Tailwind CSS `^4.1.14` (CSS-first, `@theme` in `styles/index.css`, no `tailwind.config.js`),
  `lucide-react@^0.545.0` (already installed and used throughout), `class-variance-authority`
  already installed and used by `button.tsx` (shadcn's own pattern).
- `@/*` path alias already configured identically in both `vite.config.ts` and `tsconfig.json`
  — matches shadcn's default alias convention exactly; no change needed there.
- Theme: a hand-written `@theme` block defines `testron-blue-*`/`neutral-*`/`status-*` tokens,
  with `.dark` class overriding the `neutral-*` values (not shadcn's CSS-variable convention of
  `--background`/`--foreground`/etc., but directly adaptable to it — see below).
- Typography: `--font-sans: "Inter", system-ui, ...` is declared, but **no font file or CDN
  link is loaded anywhere** (`index.html` has no `<link>`/`@font-face`) — "Inter" currently
  silently falls back to the system font stack. This is a real gap, not a styling nuance.
- No animation library and no CSS keyframes exist in the current frontend at all.
- Current production bundle (editable frontend, port 5174): **491 KB JS (151 KB gzip), 19 KB
  CSS**, from `npm run build -w @testron/web` (today's build).

### 2. Recovered frontend (port 5173) — inspected, not modified

- Its bundle (`reference/frontend/assets/`) includes dedicated chunks for `recharts`,
  `framer-motion`, `DashboardMotionLayer`, `DashboardStatusChart`, `StatusDonutChart`,
  `chartColors`, and `dnd-kit` — confirming the owner's "better charts/animations" impression
  is accurate and attributable to **Recharts + Framer Motion**, not a design-system product.
- Its CSS (`index-5OZ6QYBw.css`) defines custom `@keyframes`: `auth-logo-reveal`,
  `auth-shake`, `auth-shimmer`, `lead-card-shine`, `page-enter`, plus the standard
  `pulse`/`spin` — hand-written motion, not a UI-kit feature.
- It loads **no custom web font either** — its CSS resolves to the same Tailwind default
  system-font stack (`ui-sans-serif, system-ui, ...`). Its perceived "better typography" is
  therefore a matter of spacing/weight/hierarchy choices, not a different typeface. This
  matters for FE-DS.2: a real typographic upgrade needs a font decision of its own (below),
  not just copying the recovered frontend's font stack.

### 3. Dependency research findings (web search, verified against official/primary sources where available; dated this session)

| Concern | Finding |
|---|---|
| Vite + Tailwind v4 install | Official flow (ui.shadcn.com/docs/installation/vite): add the `@/*` alias (already done here), run `shadcn@latest init`; Tailwind v4 needs no `tailwind.config.js` (already the case here). |
| Component primitives | shadcn/ui switched its **default** primitive to **Base UI** for new projects as of ~July 2026; **Radix UI remains fully supported** for existing/new projects alike, and both work with React 19. Recommendation below. |
| React 19 compatibility | Both Radix UI and Base UI's current releases support React 19. A minority of older *third-party* Radix-adjacent helper packages do not yet list React 19 as a peer dependency — check per-component at FE-DS.2 install time, not assumed now. |
| Recharts | v3's own README recommends installing `recharts` together with a matching `react-is` version (must track the installed `react`/`react-dom` major) — a known historical gap now resolved in v3. Already a known quantity: the recovered frontend already uses Recharts successfully. |
| Sonner (toast) | shadcn's own compatibility table lists Sonner as React-19-compatible; at least one independent 2026 source disputes this for the plain `sonner` package. **Flagged as a pre-install verification item for FE-DS.2** — resolve against Sonner's own current release notes before adding it, not assumed from this research alone. |
| CSS-first animation | shadcn deprecated `tailwindcss-animate` in favor of **`tw-animate-css`** for Tailwind v4 (`@import "tw-animate-css"` instead of a `@plugin` directive) — the correct choice for this already-v4 project. |
| Motion for React (framer-motion's successor package name) | Not researched in depth this phase — only justified if FE-DS.3's chart/dashboard work needs motion beyond what CSS transitions and `tw-animate-css` cover; default position is **not** to add it. |

### 4. Recommended primitive architecture (proposal, for owner approval)

**Recommend Radix UI, not Base UI**, for this project specifically, despite Base UI being
shadcn's new default:
- Radix is the long-established, battle-tested option; Base UI reached its first stable
  `1.0.0` only in December 2025 — materially newer, for an internal line-of-business app
  where stability outweighs being on the newest default.
- The existing hand-rolled `Dialog`/`DropdownMenu` components already encode the exact
  interaction semantics (focus trap, Escape-to-close, outside-click) that Radix's primitives
  provide out of the box — migrating to Radix is a closer, lower-risk match to the existing
  behavior this session's corrections 01–06 just hardened, than re-deriving the same behavior
  again under Base UI's different API (`asChild` → `render` prop, different package layout).
- This is a recommendation, not a decision — it is listed under "decisions requiring approval"
  below.

**Proposed versions (exact pins to be confirmed again immediately before FE-DS.2 install, not
installed now):** `tailwindcss` (keep `^4.1.14`), `tw-animate-css` (latest 1.x), `lucide-react`
(keep, already current), `recharts@^3` + matching `react-is@^19`, `sonner` (pending the React
19 check above), `@radix-ui/react-*` per component adopted (each pinned individually, shadcn's
own CLI convention), `class-variance-authority` (keep). No `framer-motion`/Motion-for-React
unless FE-DS.3 shows a specific need.

**Typography:** recommend **Inter Variable, self-hosted** (a `.woff2` file under
`apps/web/public/fonts/` plus a local `@font-face`), over a Google Fonts CDN link (avoids an
external network dependency for an internal enterprise tool) and over Geist (Geist is
shadcn's own showcase font but has no particular connection to this project's brand; Inter is
already the token's stated intent in `styles/index.css`, just never actually loaded).

### 5. Component migration inventory (adopt progressively, not "install everything")

Immediate scope (map to FE-DS.2), existing hand-rolled equivalent in parens: Sidebar (new,
`shell.tsx`'s nav today), Button (`button.tsx`), Card (`card.tsx`), Badge (`status-badge.tsx`),
Breadcrumb (`breadcrumb.tsx`), Avatar (`avatar.tsx`), Dropdown Menu (`dropdown-menu.tsx`),
Dialog (`dialog.tsx`), Alert Dialog (new — the logout confirmation is currently a plain
`Dialog`; shadcn's Alert Dialog is the closer semantic fit), Input (`input.tsx`), Label
(`label.tsx`), Tooltip (new), Separator (new), Skeleton (`skeleton.tsx`), Chart (new, backs
FE-DS.3), Toast (new, replaces nothing — no toast exists today).

Future-module components (defer past FE-DS.4, adopt only when the owning module sprint needs
them): Data Table, Sheet, Tabs, Select, Combobox, Calendar, Popover, Command, advanced form
patterns, Kanban (FE-0.3B's `LeadBoard`), document previews (FE-0.3B/E).

Each adoption restyles/replaces one component at a time behind the existing import path
(`@/components/ui/*`), so call sites in `shell.tsx` and elsewhere change minimally.

### 6. Dashboard functional parity audit (backend data vs. presentation)

Everything the owner listed is **already present in `DashboardStats`**
(`packages/shared/src/index.ts`) and **already consumed** by the current
`dashboard-page.tsx`: open leads, overdue/due-today follow-ups, won/lost-this-month with
current/previous/delta (month-on-month), `winRatePercent`, `openPipelineValue`,
`weightedForecast`, `leadsByStatus` (chart-ready), an open-leads preview list, due
follow-ups, and recent activities. **No backend gap exists** — every requested metric is a
presentation gap only (plain text/list today, not a chart or styled KPI card). Drill-down
navigation links do not exist yet in either frontend's reconstruction and would be new scope
for FE-DS.3/FE-0.3B, not a parity gap in the strict sense (the recovered frontend's own
drill-downs were not inspected in source, only its bundle manifest). **Multi-currency
aggregation risk is retained unchanged** — `openPipelineValue`/`weightedForecast` still sum
`grandTotal` across quotations with different currencies, pending an approved conversion
policy (`DECISION_LOG.md`'s existing entry).

### 7. Decisions requiring owner approval before FE-DS.2

1. **Radix UI (recommended) vs. Base UI** as the primitive layer — see rationale above.
2. **Self-hosted Inter Variable** (recommended) vs. Geist vs. a Google Fonts CDN link.
3. **Sonner** — proceed only after re-confirming current React 19 support against its own
   release notes at install time; a fallback (no toast library, or a different one) if it does
   not.
4. Whether **Motion for React** is ever introduced (default: no, CSS-first animation only).

### 8. Risks, budgets, and rollback

- **Performance budget:** keep the production JS bundle's gzip size from growing materially
  beyond its current ~151 KB baseline per adopted component; recharts is the one component
  with meaningful weight and is scoped to FE-DS.3 only (dashboard route), not the shell.
- **Accessibility:** every migrated component must keep (not regress) the keyboard
  focus/Escape/ARIA-label behavior corrections 01–06 just established for `Dialog`/
  `DropdownMenu`; `prefers-reduced-motion` must be respected for any new transition.
- **Testing strategy:** no existing test is weakened; each migrated component keeps its
  current test file's assertions (role/label-based queries, not class-name snapshots) so a
  restyle under the hood doesn't require rewriting its tests, only re-running them.
- **Rollback reference:** this phase and FE-DS.2–4 do not touch any committed functionality
  from the `d6e29b6` FE-0.3A checkpoint; `git revert`/`git reset` to that commit is always a
  valid rollback point if a later design-system sprint needs to be undone wholesale.

### 9. Sources consulted (web search, 2026-12-10)

- [ui.shadcn.com/docs/installation/vite](https://ui.shadcn.com/docs/installation/vite)
- [ui.shadcn.com/docs/tailwind-v4](https://ui.shadcn.com/docs/tailwind-v4)
- [ui.shadcn.com/docs/changelog/2026-07-base-ui-default](https://ui.shadcn.com/docs/changelog/2026-07-base-ui-default)
- [ui.shadcn.com/docs/react-19](https://ui.shadcn.com/docs/react-19)
- [github.com/shadcn-ui/ui/discussions/9562](https://github.com/shadcn-ui/ui/discussions/9562) (Radix → Base UI migration guide)
- [unpkg.com/recharts@3.11.3/README.md](https://unpkg.com/recharts@3.11.3/README.md)
- [blog.logrocket.com/react-toast-libraries-compared-2026](https://blog.logrocket.com/react-toast-libraries-compared-2026/) (Sonner React 19 caveat)
- [npmjs.com/package/tw-animate-css](https://npmjs.com/package/tw-animate-css)

## FE-DS.2A — shadcn/ui Foundation Implementation (2026-12-10)

FE-DS.2 split into **FE-DS.2A** (configuration, dependencies, design tokens — complete),
**FE-DS.2B** (shared component migration — complete, committed as `54aab36`), **FE-DS.2C**
(shell/auth/profile presentation — complete and committed as `7286bea`, independently reviewed and
approved for visual direction; see `SESSION_HANDOVER.md`'s "FE-DS.2C" sections for the full
implementation record). **FE-DS.3** (interactive dashboard: KPI cards, a lead-distribution
doughnut chart via Recharts 3.11.3 + a trimmed shadcn/ui Radix chart wrapper, a real open-leads
preview table, preserved follow-ups/activity cards) went through a second independent-review
round on 2026-12-11 (85/100, conditionally approved) with ten corrections, still not committed —
see `SESSION_HANDOVER.md`'s "FE-DS.3 closure corrections" section. Of note architecturally: the
dev-only `/dev/visual-harness` route is now REMOVED from `router.tsx` entirely (the reviewer's
final safety decision on the global `fetch`/`Storage.prototype` patching approach), replaced by a
separate, non-bundled `fixture-preview.html` entry that installs no global patch of any kind
(seeds the query cache directly instead). A genuine, unresolved API limitation (the pipeline/
weighted-forecast total carries no confirmed currency) is now WITHHELD from the dashboard
entirely rather than shown as an "approximate" figure, since fixing the underlying aggregation
needs a backend change outside this sprint's authorized scope — carried into the planned CRM
restructuring sprint. FE-DS.4 (accessibility/performance/regression checkpoint) remains not
started.

**Preflight correction:** FE-DS.1's version summary was drawn from `package.json` ranges; this
sprint re-verified actual resolved versions via `npm ls`. Resolved (not ranges): React/React DOM
`19.2.8`, TypeScript `5.9.3` (workspace-deduped; `apps/web`'s own range is `^5.8.2`), Vite
`7.3.8`, Tailwind CSS `4.3.5` with `@tailwindcss/vite@4.3.5` **already installed** (FE-DS.1 did
not note this), `lucide-react@0.545.0`, `class-variance-authority@0.7.1`. `clsx@2.1.1` and
`tailwind-merge@3.7.3` were **already installed and already wired into an existing `cn()`
utility** (`lib/cn.ts`) — no new utility installed, shadcn's own convention reused as-is.

**Configuration:** `apps/web/components.json` created (style `new-york`, `tsx: true`, Tailwind
`config: ""` since v4 is CSS-first, `css: "src/styles/index.css"`, `cssVariables: true`,
`aliases.utils: "@/lib/cn"` reusing the existing utility rather than scaffolding a duplicate).
No CLI scaffold or `add` command was run — written by hand per the brief's instruction to
inspect configuration before applying it. shadcn's `components.json` schema has no literal
Radix-vs-Base-UI field; that choice is enforced by which packages a future `FE-DS.2B` component
import uses, recorded here as policy: **Radix UI**, not Base UI.

**Dependencies installed (exact, verified against registry metadata before install):**
`tw-animate-css@1.4.0` (dev), `@fontsource-variable/inter@5.3.1`, `sonner@2.0.8` (registry
peer deps confirm `react`/`react-dom` `^18.0.0 || ^19.0.0` — compatible without overrides).
`react`/`typescript`/`vite`/`tailwindcss` resolutions confirmed unchanged after install.
Recharts, `react-is`, Motion for React, dnd-kit and all future-module dependencies were **not**
installed, per the brief.

**Typography:** self-hosted Inter Variable via `@fontsource-variable/inter`, but importing a
hand-written `styles/fonts.css` with only the **latin + latin-ext** `@font-face` subsets (exact
`unicode-range`s copied from the package's own CSS), not its full `wght.css` (which also ships
cyrillic/greek/vietnamese subsets this app never needs). `font-display: swap`; OFL-1.1 licensed
(see `node_modules/@fontsource-variable/inter/LICENSE`). `--font-sans` now leads with `"Inter
Variable"` ahead of the existing system-font fallback chain (unchanged fallback). Quotation PDF
typography is generated entirely server-side and was not touched.

**Design tokens:** shadcn's full semantic set added to `styles/index.css` —
background/foreground, card/popover, primary/secondary, muted/accent, destructive,
border/input/ring, sidebar-*, chart-1..5 — as a second layer of raw `:root`/`.dark` custom
properties aliased into `@theme` (so `bg-background`, `text-foreground`, etc. become real
Tailwind utilities). Surface tokens (background/card/popover/sidebar/secondary/muted/border)
alias the **existing** `neutral-*` scale, so they keep inverting correctly exactly as before —
no new color decisions there. Brand tokens (primary/destructive/ring/chart-1) alias
`testron-blue-*`/`status-*` directly and **do not** invert — by design, the same reasoning
correction 06 established for the dialog's literal overlay color, generalized here: never let a
literal/semantic color ride on a token that silently flips meaning between themes.
`*-foreground` pairs on a brand-colored surface are hardcoded white (not `neutral-0`, which is
white in light mode but near-black in dark — aliasing it there would silently break contrast on
an always-blue button). `accent`/`sidebar-accent` get an explicit **dark-mode override**
(`testron-blue-900`/`-100` instead of the fixed light-mode `-50`/`-700`), since a pale highlight
color that never inverts would be a glaring light patch on a dark page. Radius/shadow: existing
`--radius-sm/md/lg` were **not** changed (used by already-accepted components); Tailwind's
default `shadow-sm/md/lg` utilities are used as-is — no new shadow token was invented, since
Tailwind v4's shadow utilities are not parameterized by a single theme color variable, and
adding an unused one would be a fabricated token.

**Motion foundation:** `--motion-duration-fast/normal/moderate/chart` (120/180/250/500ms) and
`--motion-ease-standard` added as plain CSS custom properties (not guessed Tailwind theme keys)
— used via arbitrary-value utilities, e.g. `duration-[var(--motion-duration-fast)]`, confirmed
working in the component demonstration. A global `prefers-reduced-motion: reduce` rule collapses
all transitions/animations to near-zero, rather than requiring every future animated component
to add its own query. `tw-animate-css` is imported and available; no component uses it yet
(nothing animated was migrated this sprint).

**Component demonstration:** `apps/web/src/pages/dev-design-system-page.tsx`, reachable only at
`/dev/design-system` and only in local dev (`npm run dev:web`, then open that path — not linked
from any nav). Demonstrates typography scale, tabular figures, light/dark toggle, button
variants, the new semantic Card/border tokens next to the existing (unmigrated) `Card`
component for comparison, badges, an input with its focus ring, shadows/radii, loading
skeletons, the motion tokens (hover transition), and a Sonner toast. Excluded from the
production route table by an `import.meta.env.DEV` guard, and its page (plus Sonner, which only
it imports) is a **dynamic** `import()`, not a static one — a static import would have pulled
both into the main chunk regardless of the guard (confirmed: an earlier static-import attempt
measured +20 KB raw / +4.3 KB gzip on the main bundle; switching to `React.lazy` + dynamic
import brought that back to +1.3 KB raw / +0.6 KB gzip). The chunk still exists as a file in
`dist/assets/` (code-splitting always emits one), but nothing in the production route table
ever requests it, so it is never fetched in production use.

**Dashboard audit discrepancy (clarification task for FE-DS.3, no implementation here):** the
owner's recovered-frontend screenshot shows won/lost-this-month cards, an open-leads preview
table, a leads-by-status doughnut chart, and action links ("View pipeline", "View all leads",
"View reports"). Every one of those **data fields** already exists in `DashboardStats` and is
already rendered in some form by the current `dashboard-page.tsx` (plain text/lists, not cards
or a chart) — confirmed by this sprint's own earlier dashboard-parity audit (FE-DS.1). The
**chart and the action links are not currently implemented** in the reconstructed frontend in
any form, not merely unstyled — this is a real presentation gap, not just a cosmetic one, and
FE-DS.3 must treat "rendered as a doughnut chart with working drill-down links" as still to be
built, not just restyled. Visible-in-a-screenshot is not evidence of a verified working link;
this sprint did not click through the recovered frontend's own links to confirm they function
there either (out of scope: FE-DS.2A has no dashboard-implementation permission).

**Preserved, unchanged in this sprint:** authentication/session handling, entity selector and
permissions, direct-URL `ModuleRoute` protection, the `testron-one:sidebar-collapsed` key,
theme persistence, logout dialog centering/dropdown-dismissal/focus-restoration, My Profile,
dashboard data, Coming Soon navigation, logo dimensions (171px/57.6px) and artwork — none of
these files were touched this sprint (verified via `git status`). No backend or
`@testron/shared` source was changed.

**Verification:** frontend tests 67/67 (unchanged), typecheck clean, backend regression 87/87
(unchanged), both SQLite databases `integrity_check: ok` with no foreign-key violations,
`npm ls` shows no UNMET/invalid/missing resolutions. Bundle: main JS 492.65 KB / **151.81 KB
gzip** (target ≤200 KB gzip — met, +0.59 KB over the FE-0.3A/FE-DS.1 baseline of 151.22 KB,
from the router's lazy-loading plumbing only); CSS **27.30 KB** uncompressed (target ≤45 KB —
met); font payload **48.26 KB** for the latin subset actually used by this app's all-ASCII
English content (target ≤100 KB — met); the latin-ext subset (85.07 KB) exists on disk but is
fetched by a browser only if an accented character is ever rendered, which does not currently
happen anywhere in this app — flagged as a conditional risk, not a target breach, since nothing
guarantees that stays true forever (e.g. a future customer/entity name with a diacritic). No
external font request (both files self-hosted); no additional API traffic introduced.

## FE-DS.2A Supplemental — Manrope Typography and Motion Enhancement (2026-12-10)

Owner's final typography/motion decision, refining FE-DS.2A (no new sprint number): **Manrope
Variable** replaces Inter Variable as the application's primary font; a named typography scale,
macOS-HIG-inspired surface/elevation tokens, and a per-interaction motion-token system were
added; Motion for React was re-evaluated (still not installed). FE-0.3A checkpoint
(`d6e29b6ce1c6e516a028346b9870578a2eee4973`) and all previously-documented outstanding risks are
unchanged and preserved.

**Font replacement:** `@fontsource-variable/manrope@5.3.2`, OFL-1.1 licensed (see
`node_modules/@fontsource-variable/manrope/LICENSE`), weight axis 200–800 (continuous, step 1 —
every named weight in the new typography scale below, including non-standard values like 650
and 575, renders exactly). `@fontsource-variable/inter` was uninstalled after confirming (via
`grep`) its only remaining consumers were the font CSS file and the dev demo page itself —
no other file referenced it. `styles/fonts.css` rewritten the same way as before: a hand-written
`@font-face` pair for only the **latin + latin-ext** subsets (not the package's full `wght.css`,
which also ships unused cyrillic/greek/vietnamese rules), `font-display: swap`.

**Glyph coverage — verified directly from the subsets' own `unicode-range` values, not
assumed:** `U+0000-00FF` (latin) covers `±` `°` `µ` (MICRO SIGN, U+00B5) `Ø`/`ø` `²` `³` and all
ASCII (confirming 0/O, 1/I/l, 5/S, 8/B distinguishability is a letterform property, separately
confirmed by visual inspection of the rendered demo page — see below); `U+20AD-20C4`
(latin-ext) covers `₹` (INDIAN RUPEE SIGN, U+20B9). **Gap found:** the Greek letter mu (`μ`,
U+03BC — distinct from the micro sign `µ`, U+00B5) is **not** covered by either loaded subset.
Per the brief's own instruction ("propose a minimal compatible fallback rather than changing
the primary font"), the recommendation is to use `µ` (MICRO SIGN) for "micro" unit prefixes in
content — it renders visually identically and is standard Unicode practice — rather than
loading the unused "greek" subset for one glyph. Verified in-browser: `getComputedStyle` on the
demo page's heading confirms `font-family` resolves to `"Manrope Variable", -apple-system,
BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif` at the expected weight/size; a full
visual pass (screenshots, light and dark) confirmed clean rendering of all required samples
(₹, ±, °, Ø, µ, ³, m³, 0/O/1/I/l/5/S/8/B) with no tofu/fallback glyphs.

**Typography tokens** (`styles/index.css`, real Tailwind v4 `--text-*`/`--font-weight-*` theme
keys, each generating a `text-{name}`/`font-{name}` utility): page heading 28px/700, section
heading 19px/650, KPI value 30px/700, card heading 15px/600, navigation 14px/575, body
14px/450, table 13.5px/475, label 13.5px/550, supporting text 12px/400, button 13.5px/600 — the
brief's starting values, implemented as reusable tokens rather than one-off utility stacks.

**macOS-inspired surface tokens:** `--shadow-subtle` / `--shadow-elevated` / `--shadow-floating`
(real `--shadow-*` theme keys → `shadow-subtle` etc. utilities) — restrained, low-opacity,
hairline-border-led elevation, no heavy glass/blur by default. A translucent floating-control
treatment (`bg-popover/80` + `backdrop-blur-md`) is demonstrated but **not** applied to any
existing component (no component migration this sprint); the existing Dialog's opaque literal
`bg-black/50` scrim from correction 06 is deliberately left untouched, since that fix exists
specifically to avoid a transparency/inversion bug a translucent treatment would reintroduce.

**Motion tokens**, renamed to match the brief's interaction-named set exactly (previously
speed-tier-named `fast`/`normal`/`moderate`): `--motion-duration-press` 120ms, `-hover` 150ms,
`-dropdown` 180ms, `-navigation` 250ms, `-dialog` 260ms, `-sidebar` 300ms, `-drawer` 320ms,
`-entrance` 220ms, `-kpi` 500ms, `-chart` 600ms. Two easing tokens: `--motion-ease-out`
(existing `cubic-bezier(0.2, 0, 0, 1)`, for small/frequent interactions) and the new
`--motion-ease-spring` (`cubic-bezier(0.22, 1, 0.36, 1)`, Apple-HIG-inspired overshoot-and-settle,
for larger/rarer transitions — dialogs, drawers, sidebar). Global `prefers-reduced-motion`
reset (unchanged) still collapses all of this to near-zero.

**Motion for React (Motion, formerly Framer Motion) — evaluated, not installed:**
- **React 19:** officially supported; most compatibility issues were resolved by Motion
  12.27.5 (December 2025). One known edge case remains — a drag-reorder bug under React 19
  StrictMode — not relevant to this app's current (non-drag) component set.
- **Bundle impact:** the full `motion` component is ~34–43 KB minified+gzip; `LazyMotion` +
  the `m` component reduces an app's initial cost to ~4.6–5 KB by code-splitting the animation
  engine into a separate dynamically-loaded chunk, paid only once a `m.*` component actually
  renders.
- **Recommendation:** do not install yet. Every effect this sprint's demo shows (press scale,
  card-hover lift, dropdown/dialog/sidebar transitions, spring easing) is achieved with CSS
  transitions and the token set above, at zero bundle cost — confirmed by this sprint's
  unchanged main-bundle gzip size. Motion for React would earn its ~5 KB (via `LazyMotion`)
  only for interactions CSS cannot do well: **interruptible, physics-based drag** (e.g. a
  future Kanban-style `LeadBoard` drag-and-drop in FE-0.3B) and **shared layout transitions**
  (an element smoothly reflowing position/size across a DOM change, e.g. a list row expanding
  into a detail drawer) — both named in the brief's own evaluation list. Recommend revisiting
  this decision specifically if/when FE-0.3B's `LeadBoard` needs drag reordering, using
  `LazyMotion` + `m` (never the full bare `motion` import) and `useReducedMotion()` to keep
  `prefers-reduced-motion` support consistent with the CSS-level reset already in place.
  Requires separate owner approval before any install, per the brief.
  Sources: [Motion React upgrade guide](https://motion.dev/docs/react-upgrade-guide),
  [Motion LazyMotion docs](https://motion.dev/docs/react-lazy-motion).

**Preview:** `/dev/design-system` (dev-only, same exclusion mechanism as before) now
demonstrates: the full typography hierarchy, financial/engineering glyph samples, press/hover/
toast feedback, subtle→elevated→floating surfaces, a translucent floating-control concept,
inputs/focus/skeletons, a standard-vs-spring easing side-by-side, sidebar-collapse and
dialog-entrance motion concepts, and a reduced-motion simulation toggle.

**Verification:** frontend 67/67, backend 87/87 (both unchanged), both SQLite databases
`integrity_check: ok`, business-record counts unchanged (User 2, Lead 16, Product 16, Quotation
4, QuotationRevisionSnapshot 2, LeadDocument 2, Entity 2, UserEntityAccess 4), `npm ls` clean.
Bundle: main JS **492.65 KB / 151.81 KB gzip** (unchanged from the prior FE-DS.2A measurement —
Manrope/typography/motion changes are pure CSS plus a demo-only dynamic chunk, no main-bundle
JS growth); CSS **35.12 KB** uncompressed (up from 27.30 KB with the new token volume, still
under the 45 KB target); font payload for this app's all-ASCII content is now **24.53 KB**
(down from Inter's 48.26 KB — Manrope's variable-font masters are smaller), well under the
100 KB target; the latin-ext file (15.16 KB, smaller than Inter's 85.07 KB equivalent) still
loads only if an accented/extended character is rendered. No external font request; no
additional API traffic. Manual browser verification: login page and the demo page both
screenshotted in light and dark, confirming no visual regression from the font swap.

## FE-DS.2A Supplemental — Vector-First Design Standard (2026-12-10)

Owner decision: Testron ONE uses vector graphics (SVG) — icons and illustrations — wherever
appropriate, no new icon dependency. No business module, dashboard redesign, or component
migration in this refinement.

**Icon architecture:** Lucide React (already installed) remains the sole icon library.
Documented size/stroke convention in `styles/index.css` — 16px/stroke-2 (the size already in
use throughout `shell.tsx`/`login-page.tsx`, unchanged, now documented rather than implicit),
20px/stroke-1.75 (section/card headings), 24px/stroke-1.5 (standalone empty-state/feature
icons, matching the new illustrations' own stroke weight). Color always `currentColor` via
semantic tokens (`text-muted-foreground`, `text-destructive`, chart tokens for status), never a
hardcoded hex. Icon-only controls get `aria-label` + `title`; an icon beside its own visible
label keeps `aria-hidden="true"`, the existing convention. No emoji is used in place of an icon.

**Custom vector illustrations:** `apps/web/src/components/illustrations/` — three representative
components, each a self-contained, locally-hosted, line-art SVG (`currentColor`, 1.5 stroke,
120×120 viewBox, no fill-heavy/gradient treatment):
- `empty-state-illustration.tsx` — `no-results`, `no-follow-ups`, `success` variants built; the
  owner's remaining list (no documents, no quotations, access-restricted) follows the identical
  convention when a module actually needs one — not built speculatively ahead of scope.
- `engineering-illustration.tsx` — `extruder`, `gearbox` concept variants built (explicitly
  conceptual UI glyphs, not technical drawings — no dimensions/tolerances/accurate geometry);
  the rest of the owner's engineering list (screw element/shaft, modular barrel, spare parts,
  inventory/packaging, quality inspection, dispatch/service) follows the same convention when a
  future module needs it.
- `animated-checkmark.tsx` — a `pathLength={100}` SVG circle+check, CSS stroke-draw animated via
  a new `.illustration-draw` keyframe in `index.css`, governed by the same global
  `prefers-reduced-motion` rule already in place (no separate reduced-motion logic needed).

**Technical compliance:** all SVG inline in JSX (no `dangerouslySetInnerHTML`, no untrusted
markup); `role="img"` + `<title>` for accessible names; `currentColor`/semantic tokens only, so
light/dark both work automatically (verified in-browser, screenshotted); no external SVG/font/
image URL; no PNG/JPEG introduced; existing Testron logo artwork untouched.

**Preview:** `/dev/design-system`'s new "Vector design" section demonstrates navigation/action
icons, status icons with semantic color, the three empty-state illustrations, both engineering
concepts, and the animated checkmark with a "Replay" control — screenshotted in both themes,
confirmed working.

**Verification:** frontend 67/67 (unchanged), typecheck clean, production build clean. Bundle:
main JS unchanged at **151.83 KB gzip** (new icons/illustrations are imported only by the
dynamically-chunked dev demo page, same isolation mechanism as before); CSS **36.19 KB**
(up from 35.12 KB with the new icon/illustration tokens, still under the 45 KB target).

## FE-DS.2A Independent Audit Corrections and Design Vision Validation (2026-12-10)

Second independent-review pass, correcting five issues and adding four working prototypes.

**Corrections:**
- Dark-mode contrast: new theme-aware `success/warning/danger/info/neutral` `-foreground`/
  `-surface`/`-border` tokens + `--link-foreground` (`styles/index.css`). Verified live in-browser
  (`getComputedStyle` + WCAG relative-luminance), both themes — every pair ≥4.5:1. Full table in
  the delivered audit package's `CONTRAST_VERIFICATION.md`.
- Motion terminology: `--motion-ease-spring` (mislabeled — never exceeds y=1, so it is smooth
  deceleration, not an overshoot) renamed to `--motion-ease-decelerate`; a genuine
  `--motion-ease-overshoot` (`cubic-bezier(0.34, 1.56, 0.64, 1)`) added, used sparingly (the
  success-checkmark pop only).
- Production build isolation: `router.tsx` restructured so the `lazy(() => import(...))` call
  itself, not just the route object, sits inside `if (import.meta.env.DEV)`, for both dev pages.
  Re-verified after adding a second dev page and four prototypes: a clean build emits exactly 5
  files, zero dev-page references in any shipped `.js`/`.css`/`.html`.
- Typography/glyph verification: live `document.fonts` + digit-width + glyph-rendering checks
  (not inferred from `unicode-range` alone). The earlier "substitute µ for Greek μ" recommendation
  is withdrawn for stored/entered data per the reviewer's correction; Greek μ was confirmed to
  render with a nonzero glyph box (graceful system-font fallback), not a blank tofu box.
- Accessibility: heading structure, accessible names, live contrast, the global reduced-motion
  CSS rule, and dialog/dropdown state transitions checked within this session's tooling limits
  (no axe-core/Lighthouse/screen-reader pass — stated honestly, not fabricated).

**Four Design Vision prototypes**, dev-only at `/dev/design-vision`
(`components/prototypes/*.tsx`), synthetic data only:
- **A. Premium dashboard** — collapsible sidebar, KPI cards, pipeline/forecast card, a local-SVG
  donut chart (no Recharts), open-leads preview table — modeled on the owner's reference SVG.
- **B. Premium login** — navy/cyan brand panel with a conceptual machinery illustration,
  restrained auth form — modeled on the owner's reference SVG. Does not touch the real login page.
- **C. Enterprise data workspace** — 16 synthetic rows, search, comfortable/compact density,
  sortable header, row selection, a real sliding detail-preview drawer, tabular-numeral alignment.
- **D. Refined interaction system** — animated active-nav indicator, a real dropdown open/close
  transition, loading-skeleton → toast → success-pop sequence, all via plain CSS transitions
  (interruptible, non-blocking).

**Engineering illustrations refined:** `extruder`/`gearbox` rebuilt with construction-specific
detail (hopper, helical screw-flight hint, drive block; gear housing with bolts and real teeth)
instead of the prior two-circles/rectangle-grid concept.

**Dashboard parity table** (against the real `dashboard-page.tsx` and the shared
`DashboardStats`/`DashboardManagerKpis` contract): confirms the Leads list genuinely routes to
`ComingSoonPage` (not implemented), `managerKpis.wonThisMonth`/`lostThisMonth` are
backend-available but not displayed, and the full `openLeads` array is received but not rendered
as a table today — the reference mockup's leads table and donut chart are planned/conceptual, not
an existing-but-unstyled feature.

**Verification:** frontend 67/67, typecheck clean, production build clean (dev-page isolation
re-confirmed). Bundle: main JS unchanged at **151.23 KB gzip**; CSS **48.11 KB raw / 9.00 KB
gzip** — raw size is slightly over the 45 KB target (gzip, the real transfer cost, is small);
fonts unchanged. Backend regression not re-run this session (pre-existing test-path mismatch in
`apps/api`'s vitest config, unrelated to this task; no backend file touched).

Full evidence (screenshots both themes, contrast/typography/accessibility verification detail,
source excerpts) delivered as `Testron-ONE-Design-Vision-Validation.zip`, outside this repository.

## FE-DS.4 — Final Design System and Integration Acceptance (2026-12-11)

Verification-only sprint over the FE-DS.3 checkpoint (`afe1201`); no architecture change. Produced
`docs/04-standards/FRONTEND_DESIGN_SYSTEM_STANDARD.md` as the concrete implementation reference
this plan's design-system sections (above) were working toward — it supersedes nothing here, but
is the document future module work should consult first. Full verification detail, performance
measurements, and retained limitations are recorded in `SESSION_HANDOVER.md`'s FE-DS.4 sections
rather than duplicated here. Final regression: 98/98 frontend, 87/87 backend. **Received final
independent acceptance** (2026-12-11) for continued local development, at the application's
existing 87/100 design score — the original 90/100 target was not independently demonstrated and
is not claimed — and is **committed locally** (see `DECISION_LOG.md` for the hash). Stopped before
FE-0.3B, per the acceptance brief.

## Not addressed in this document

- Styling/breakpoint specifics (section 12) — require runtime inspection, not architecture planning.
- Exact dependency versions (section 3) — pinned at implementation time.
- Implementation of any of the above — this document is a plan for approval, not a build.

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

## Not addressed in this document

- Styling/breakpoint specifics (section 12) — require runtime inspection, not architecture planning.
- Exact dependency versions (section 3) — pinned at implementation time.
- Implementation of any of the above — this document is a plan for approval, not a build.

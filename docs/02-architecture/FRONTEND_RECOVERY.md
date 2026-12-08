# Frontend Recovery Feasibility

Status: VERIFIED — the compiled bundle IS present in this workspace (`reference/frontend/`), correcting the earlier "not present" status below, which was written before the bundle was added and was left uncorrected through Sprint 0.2E.1 (flagged there, corrected here as part of Sprint FE-0.1). Original editable `apps/web` React source remains unavailable.

## Situation

- Original editable `apps/web` React source was not located during recovery ([RECOVERY_STATUS.md](../00-discovery/RECOVERY_STATUS.md)) and still is not present anywhere in this workspace.
- A compiled production frontend is present at `reference/frontend/` — `index.html`, `testron-logo.svg`, and 35 files under `assets/` (hashed Vite/Rollup output): the app-shell entry chunk (`index-COZYZv-h.js`, ~161 KB), a second, much larger chunk (`index-CRTiLXmr.js`, ~491 KB — see below), vendor chunks (`react-*.js`, `react-router-*.js`, `recharts-*.js`, `framer-motion-*.js`, `dnd-kit-*.js`, `exceljs-*.js`), and per-page chunks (`EntitiesPage`, `LeadBoard`, `LeadImportPage`, `LeadListView`, `ProductsPage`, `QuotationSheetsPage`, `QuotationWizardPage`, `QuotationSheetPreview`, `ReportsPage`, `ReportTabBody`, `UserAccessPanel`, `UserPermissionsPage`, `EditAuditPage`, `MastersPage`/`MastersHubCrumb`, `DashboardMotionLayer`, `DashboardStatusChart`, `StatusDonutChart`, `DocumentViewer`), plus one stylesheet (`index-5OZ6QYBw.css`).
- **No source maps are present** — only the minified output.
- Stack confirmed: React + React Router + Recharts (dashboard charts) + Framer Motion (animation) + dnd-kit (drag-and-drop — the lead board/Kanban) + ExcelJS (export). Page-level code-splitting matches the backend's route groups, consistent with [MODULES.md](../03-modules/MODULES.md).

## What inspecting the bundle established (Sprint 0.2E.1 and Sprint FE-0.1, string/property-name search only, no modification)

- `index-CRTiLXmr.js` is **not** application code — it is almost entirely a bundled third-party XML-parser library (matched strings like `dtdEntity`, `externalEntityDecl`, `skippedEntity` are from that library, not this app's `Entity` concept). The actual app shell, routing, and API calls live in `index-COZYZv-h.js`.
- **API calls use relative paths with no base URL** (`fetch(t, {credentials:"include", ...})`, called as `q("/api/auth/entity", ...)`) — the bundle has no baked-in absolute API origin, `VITE_API_URL`, or `window.__APP_CONFIG__`-style runtime config found. This means the bundle expects to be served from the **same origin** as the API (or behind a reverse proxy that routes `/api/*` to it) and relies on the browser sending the session cookie (`credentials: "include"`) — directly compatible with `apps/api`'s existing session-cookie/CORS model ([ARCHITECTURE.md](ARCHITECTURE.md)) once same-origin serving or a proxy is in place.
- Entity switching: `PATCH /api/auth/entity` with `{entityId}` in the body — matches the backend's route and schema exactly.
- No `localStorage`/`sessionStorage` usage anywhere in the app-shell chunk — all user/session state is held in React state, populated from `/api/auth/me`.
- Business-mutation requests (e.g. `POST /api/leads`) serialize the form object directly with no explicit `entityId` field — matches the backend's implicit (session + country-derived) entity-context design.
- No handling found for the specific entity-related error strings the backend returns (`"This entity is no longer active..."`, `"No entity access configured"`) — errors are surfaced generically, not auto-retried or auto-switched.
- Full detail on the above: [P0_RISK_REGISTER.md](../06-planning/P0_RISK_REGISTER.md#sprint-02e1--entity-context-and-authorization-investigation-2026-12-08) (Sprint 0.2E.1's frontend-compatibility assessment).

## Feasibility of running the compiled bundle against the local backend

**Feasible without rebuilding, and already verified working**: `scripts/local-frontend-server.mjs` (added in Phase 1B, commit `71c6bcb`, "Phase 1B: serve recovered frontend locally against isolated backend") serves `reference/frontend/`'s static files and reverse-proxies `/api/*` to the local backend, both bound to `127.0.0.1` only. [SESSION_HANDOVER.md](../06-planning/SESSION_HANDOVER.md) and [LOCAL_SETUP.md](../05-operations/LOCAL_SETUP.md) record working login, API connectivity and entity selection through this setup. The string-level findings above (relative paths, cookie-based session, no explicit entity param) explain *why* that setup works, rather than being an untested prediction — this section previously described the same conclusion as not-yet-executed, which was stale; corrected 2026-12-08 during Sprint FE-0.1.

## Limitation of inspecting a minified, source-map-less bundle

Only literal strings and object property names survive esbuild/Rollup's default minification; local variable names, most control-flow structure, and original component boundaries do not. This is sufficient to answer specific, targeted compatibility questions (an API call's path, whether a particular storage API is used, whether a specific error string is handled) but is **not** sufficient to fully reconstruct the original component tree, exact prop contracts, or business logic nuance — that would require the original source, which remains unavailable.

## Recommendation

See [FRONTEND_ARCHITECTURE_PLAN.md](FRONTEND_ARCHITECTURE_PLAN.md) for the completed Sprint FE-0.1 page inventory, API mapping and architecture plan, and [BACKLOG.md](../06-planning/BACKLOG.md) for sprint status. Reconstruction itself (writing new `apps/web` source informed by this bundle) remains a separate, larger, not-yet-approved body of work.

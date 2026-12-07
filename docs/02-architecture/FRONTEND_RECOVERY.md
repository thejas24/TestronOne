# Frontend Recovery Feasibility

Status: VERIFIED (workspace contents), UNKNOWN (bundle contents — files not present here).

## Situation

- Original editable `apps/web` React source was not located during recovery ([RECOVERY_STATUS.md](../00-discovery/RECOVERY_STATUS.md)).
- A compiled production frontend was recovered separately, and [SOURCE_INVENTORY.md](../00-discovery/SOURCE_INVENTORY.md) lists 33 bundle files (hashed Vite/Rollup output: `index-CRTiLXmr.js` 491 KB, `react-Byd50erT.js`, `react-router-BRksT5h-.js`, `recharts-Bv-QFBgu.js`, `framer-motion-*.js`, `dnd-kit-*.js`, `exceljs-*.js` 918 KB, plus per-page chunks such as `QuotationWizardPage-*.js`, `LeadBoard-*.js`, `EntitiesPage-*.js`, `ReportsPage-*.js`).
- **These bundle files are not present inside this approved workspace** — confirmed by a full `*.js` search returning zero results. The inventory entry itself notes the compiled frontend is "reference material only" and was "not currently available within this approved workspace" per the discovery task brief. This is a hard blocker: the bundle's actual API base URL, build-time config, and compatibility with the recovered backend **cannot be verified from here**.

## What the file names tell us (without reading contents)

- Stack: React + React Router + Recharts (dashboard charts) + Framer Motion (animation) + dnd-kit (drag-and-drop, likely the lead board/Kanban) + ExcelJS (export, likely lead import/export or report export).
- Page-level code-splitting matches backend route groups: `EntitiesPage`, `LeadBoard`, `LeadImportPage`, `LeadListView`, `ProductsPage`, `QuotationSheetsPage`, `QuotationWizardPage`, `ReportsPage`, `UserAccessPanel`/`UserPermissionsPage`, `EditAuditPage`, `MastersPage` (products/entities masters hub) — consistent with the module list in [MODULES.md](../03-modules/MODULES.md).

## Feasibility of running the compiled bundle against an isolated local backend

Cannot be assessed in this session: the bundle is not in the approved workspace, so its baked-in API base URL, cookie/CORS expectations, and asset references are unknown. To assess this without reconstructing the frontend, a future session would need (in order):

1. Confirm whether the compiled bundle can be added to this workspace under the same security screening as the backend source (sensitive-string scan, checksum verification) — an explicit approval/workspace-update step, not an AI action.
2. Once present, inspect only the entry bundle (`index-CRTiLXmr.js`) and `index-5OZ6QYBw.css` for a hard-coded API base URL or a runtime-injected config object (common Vite pattern: `window.__APP_CONFIG__` or `import.meta.env.VITE_API_URL` baked in at build time).
3. Compare that expected origin/CORS/cookie domain against `apps/api`'s `WEB_ORIGIN`/CORS/session-cookie configuration ([ARCHITECTURE.md](ARCHITECTURE.md)) to determine whether the bundle can be served statically and pointed at a locally-run API without rebuilding.
4. Do **not** execute or serve the bundle during discovery — this is analysis-only per [SECURITY_BOUNDARIES.md](../04-standards/SECURITY_BOUNDARIES.md) and the discovery task's restrictions.

## Recommendation

Treat frontend reconstruction and the compiled-bundle feasibility check as two separate, still-open decisions for the project owner — no reconstruction work should start without an explicit go-ahead, and the compiled-bundle check needs the bundle itself approved into the workspace first.

# Entity Management (Multi-Entity Architecture)

Status: VERIFIED from source + read-only local DB inspection, 2026-12-08 (Sprint 0.1 investigation).

## What "Entity" means today

The `Entity` model represents one of Testron's own legal/issuing entities (today: UAE and India) — it is **not** a customer/company concept. See [ARCHITECTURE.md](../02-architecture/ARCHITECTURE.md#multi-entity-architecture) and the [Requirements Register](../06-planning/REQUIREMENTS_REGISTER.md) impact note.

## Root cause: "No entity access configured" on local Super Admin login

**VERIFIED.** The synthetic local `super_admin` account (created by `apps/api/scripts/seed-local-dev.ts`) has zero rows in `UserEntityAccess`. [middleware/requireEntity.ts](../../apps/api/src/middleware/requireEntity.ts) requires at least one `UserEntityAccess` row for *any* role, including `super_admin` — there is no role-based bypass here, unlike other authorization checks in this codebase.

This is **not an application defect**. The application's own `super_admin`-creation paths always grant full entity access immediately:
- `POST /api/users` ([routes/users.ts:120](../../apps/api/src/routes/users.ts)) calls `grantAllEntityAccess(user.id)` when `role === "super_admin"`.
- The one-shot promotion migrator ([lib/migratePromoteSuperAdmins.ts](../../apps/api/src/lib/migratePromoteSuperAdmins.ts)) calls the same function when promoting an `admin` to `super_admin`.
- `grantAllEntityAccess()` ([lib/userPermissions.ts:59](../../apps/api/src/lib/userPermissions.ts)) grants every currently-active `Entity` to the user.

Our local seed script inserted the `User` row directly via `prisma.user.upsert(...)`, bypassing this grant step entirely. The boot migrator `migrateEntities()` ([lib/migrateEntities.ts](../../apps/api/src/lib/migrateEntities.ts)) does run on every local boot (`RUN_BOOT_MIGRATORS` defaults to `true` outside production) but **by original design only auto-grants UAE access to `admin`/`sales` roles** — it intentionally excludes `super_admin`, because a real super_admin is expected to already have full grants from its creation path.

**Conclusion:** local seed configuration is incomplete (confirmed); this is not a frontend bug, not a disabled migrator, and not a bypassed permission check. It is a gap specific to the ad-hoc local seed script used for Phase 1B, not present in the application's own user-management flow.

## A. Database and configuration — answers

1. UAE (`id=1`) and India (`id=2`) entity records exist. **VERIFIED.**
2. Both are `active = true`. **VERIFIED.**
3. The synthetic Super Admin has 0 rows in `UserEntityAccess`. **VERIFIED** (confirmed by direct read-only query against `apps/api/prisma/dev.local.sqlite`).
4. Yes — `requireEntity.ts` requires an explicit `UserEntityAccess` row for every role, including `super_admin`; there is no bypass. In practice this doesn't matter in the app's normal flow because the app's own creation/promotion code always grants those rows for a super_admin up front.
5. Yes — local seed configuration is incomplete; it never called the equivalent of `grantAllEntityAccess()`.
6. No — boot migrators were not disabled (`RUN_BOOT_MIGRATORS` is unset in `apps/api/.env`, defaulting to `true` outside production, and did run on each boot). They simply don't grant super_admin entity access by design.
7. Root cause is local seed-script incompleteness, not configuration drift, not a permissions bug, not a frontend bug, and not a backend logic defect — see conclusion above.

## B. Existing entity architecture capabilities

| Capability | Status | Evidence |
|---|---|---|
| Creating entities | VERIFIED | `POST /api/entities` ([routes/entities.ts](../../apps/api/src/routes/entities.ts)) |
| Editing entities | VERIFIED | `PATCH /api/entities/:id` (same file) |
| Activating/deactivating entities | VERIFIED | `active` field in update schema; guarded — blocked while the entity still has leads, and the fallback entity cannot be deactivated |
| Assigning entity access to users | VERIFIED | `UserEntityAccess` create/upsert in `routes/users.ts`, `lib/userPermissions.ts` (`updateUserPermissions`), `grantAllEntityAccess` |
| Switching active entities | VERIFIED | `POST /api/auth/entity` ([routes/auth.ts:185-218](../../apps/api/src/routes/auth.ts)) — validates the requested entity is in the user's own grant list, then sets `req.session.activeEntityId` |
| Default entity selection | VERIFIED | `requireEntity.ts` and `sessionUser.ts` both default to the first granted entity (ordered by `entityId asc`) if no valid active entity is in session |
| Entity-specific branding | VERIFIED | `legalName`, `address`, `tradeLicense`, `trn`/`trnLabel`, `website`, `email`, `phone` fields consumed by the quotation PDF pipeline ([ARCHITECTURE.md](../02-architecture/ARCHITECTURE.md), `quotationPdfDefaults.ts`) |
| Entity-specific currency | MISSING | `Entity` model has no `currency` column; `currency` is a free-text field on `Quotation`/`QuotationLineItem` only, set per-quotation, not derived from the active entity |
| Entity-specific numbering | MISSING | `buildLeadNumber`/`buildQuotationNumber` ([lib/leadNumber.ts](../../apps/api/src/lib/leadNumber.ts)) use one global `TE-YYYYMM##` scheme with no entity segment or per-entity counter; `NumberSequence` exists in the schema but is empty/unused by current numbering logic in the inspected call sites |
| Entity-specific tax configuration | PARTIAL | Tax is computed per-quotation from a user-entered `taxPercent`; India-specific CGST/SGST splitting logic exists ([TECHNICAL_DEBT.md](../06-planning/TECHNICAL_DEBT.md) — "India GST presented as intra-state only"), but there is no stored entity-level default tax rate/regime field |
| Entity-specific quotation settings | PARTIAL | `standardTermsText` and `bankDetailsText` are entity-level and flow into the PDF; numbering/currency/tax defaults are not (see above) |
| Entity-specific reporting | VERIFIED | `activeEntityId(res)` scopes `reports.ts`/`dashboard.ts` queries to the session's active entity |
| Super Admin access across entities | VERIFIED (by grant, not bypass) | Super Admin gets real `UserEntityAccess` rows to every active entity via `grantAllEntityAccess()` at creation/promotion time — access is explicit, not an implicit role-based bypass in the entity-scoping middleware |

## C. Security review

**Confirmed defects:**
- None found in the entity-scoping logic itself during this investigation. The "No entity access configured" condition is a correct, intentional guard — it just wasn't satisfied for our ad-hoc local seed.

**Potential risks (not confirmed exploitable, flagged for awareness):**
- `POST /api/auth/entity` does validate the requested `entityId` against the caller's own grants ([routes/auth.ts:200-204](../../apps/api/src/routes/auth.ts)) before accepting it — a manipulated/arbitrary entity ID in that request is rejected with 403. No cross-entity switch bypass found.
- Entity-scoped routes (`leads.ts`, `quotations.ts`, `reports.ts`, `dashboard.ts`) consistently read `res.locals.entityId` (set only by `requireEntity`) rather than trusting a client-supplied entity ID directly for scoping reads — reduces risk of a manipulated entity identifier in a request body/query bypassing entity isolation. Not exhaustively verified across every single route handler in this pass.
- Deactivating an entity is blocked while it still has leads and the fallback entity can never be deactivated — reduces risk of leaving leads/quotations orphaned from an entity context, but this was not tested against concurrent requests.
- Multiple browser tabs: `activeEntityId` lives in the server-side session, shared across tabs for the same cookie — switching entity in one tab changes it for all tabs sharing that session. Not a security defect, but a UX behavior worth confirming is expected (not assessed further here — out of scope for a security-only pass).
- Session-based entity switching and cross-entity record access were only checked at the route/middleware level in this pass, not via live exploitation testing (no requests were sent that attempt to bypass these checks) — "VERIFIED" above means verified in source, not black-box penetration-tested.

## D. Future architecture compatibility (assessment only — no design/implementation)

| Future need | Compatibility |
|---|---|
| Global Company ID | Additive — no existing model collides; would be new tables/relations, not a change to `Entity` |
| Entity-specific Customer Account ID | Additive — would sit alongside `UserEntityAccess`-style join logic, scoped to a new Company model rather than `User` |
| One company associated with multiple Testron entities | Compatible in principle — `Entity` is already a first-class, many-relatable model; a Company-to-Entity many-to-many is structurally straightforward |
| Entity-specific numbering configuration | Needs new work — current numbering is global; the unused `NumberSequence` model may be intended for this but is not currently wired to lead/quotation number generation in the inspected code |
| Entity-specific compliance/commercial info | Mostly present already — `trn`, `trnLabel`, `tradeLicense`, `address`, bank/terms text are already entity-level; would extend, not replace |
| Separate Enquiry Inbox | No existing model — `PublicEnquiry` flow goes directly to `Lead` today ([PUBLIC_ENQUIRIES.md](../03-modules/PUBLIC_ENQUIRIES.md)); a true inbox is new |
| Company-centric lead management | Requires the full Company-centric CRM transition already tracked in [REQUIREMENTS_REGISTER.md](../06-planning/REQUIREMENTS_REGISTER.md) — `Lead.entityId` would need to coexist with a new `Lead.companyId` |
| Authorised consolidated reporting | Compatible — reporting is already entity-scoped via `activeEntityId`; a consolidated/cross-entity report for authorised roles would be an additive query path, not a rework |

No design or implementation of the above was performed in this investigation, per instruction.

## Sprint 0.1A — Correction applied and verified (2026-12-08)

**Correction:** `apps/api/scripts/seed-local-dev.ts` now calls `grantAllEntityAccess(user.id)` (imported directly from `lib/userPermissions.ts`, the same function the application's own `POST /api/users` and `migratePromoteSuperAdmins.ts` use) after creating/finding the synthetic super_admin. No new dependency; no change to `requireEntity.ts`, CSRF, or any authentication/authorization code — no super_admin bypass was introduced.

**Safety steps taken before the change:** confirmed `DATABASE_URL` pointed at the isolated `apps/api/prisma/dev.local.sqlite`; stopped both local services; took a native SQLite `.backup` to `backups/local-dev/` (git-excluded), verified with `PRAGMA integrity_check` (`ok`) and a recorded SHA256 checksum, before touching any record.

**Idempotency verified:** ran the corrected seed script twice. Both runs produced exactly 2 `UserEntityAccess` rows (UAE + India) and exactly 1 `User` row — no duplicate grants, and the stored password hash was confirmed unchanged between runs (the `upsert`'s `update: {}` never touches an existing user's fields).

**Verification performed (all through the running local proxy, `127.0.0.1:5173` → `127.0.0.1:3001`):**
- Both services confirmed bound to `127.0.0.1` only (`netstat`).
- Backend health: `200 OK` both directly and via proxy.
- Authentication: login via `POST /api/auth/login` returned `200` with the full user object, including both entities and `canSwitchEntity: true`.
- Default entity selection: `activeEntityId: 1` (UAE) on first login, matching "lowest granted entity ID" in `sessionUser.ts`.
- Entity switching: `PATCH /api/auth/entity` (not `POST` — corrected during testing) successfully switched `activeEntityId` from 1→2 (India) and back to 1 (UAE), each confirmed in the response body.
- Dashboard: `GET /api/dashboard` returned `200` under both the UAE and India active-entity contexts (both empty — no leads/quotations exist in this fresh seeded DB, which is expected, not an error).
- Data integrity: diffed every row and every column of `User`, `Entity`, `EntityCountry`, and `UserModuleGrant` against the pre-correction backup — all four identical. Checked row counts across all 18 tables in the schema: every table matches except `UserEntityAccess` (0 → 2, the intended correction) and `Session` (8 → 10, expected churn from the login/logout requests made during this verification, not a business-data change). `PRAGMA integrity_check` returned `ok` on both the backup and the live database.
- External integrations: `REMINDERS_EMAIL_ENABLED`, `QUOTATION_RELEASE_EMAIL_ENABLED`, `ENQUIRY_NOTIFY_EMAIL_ENABLED` confirmed still `false`; `SMTP_HOST` confirmed still unset.
- Project owner confirmed manual browser login succeeded, using the project owner's own current local credentials (not recorded in this repository — the password was changed by the project owner after the original seed run and is intentionally not hardcoded anywhere in source, docs, or seed scripts).
- Test session cleanup: the one API-level test session created during curl-based verification was logged out via `POST /api/auth/logout` (confirmed `200`) before its temporary cookie-jar file was deleted; this was a separate session from the project owner's own browser login, which was not touched.

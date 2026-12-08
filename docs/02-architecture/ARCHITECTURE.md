# Architecture

Status: VERIFIED unless marked otherwise. Source: `apps/api`, `packages/shared`, `apps/api/prisma/schema.prisma`.

## Monorepo structure

npm workspaces (root [package.json](../../package.json)):

- `apps/api` — Express/TypeScript backend (present, recovered).
- `apps/web` — React frontend (**MISSING** — source not recovered; see [FRONTEND_RECOVERY.md](FRONTEND_RECOVERY.md)).
- `packages/shared` — TypeScript shared between api and web (money/tax helpers, quotation wizard step/sheet definitions, status/role type guards referenced throughout the API as `@testron/shared`).

Root scripts (`npm run dev/build/test/typecheck`) reference all three workspaces, so they currently fail without `apps/web`. **VERIFIED** — [package.json](../../package.json).

## Technology stack

- Runtime: Node.js (engines `>=22`; production pinned to 22.23.2, local dev observed on 24.18.0 — see [LOCAL_SETUP.md](../05-operations/LOCAL_SETUP.md)).
- Backend: Express 4, TypeScript (ESM, `type: module`), Zod validation, `express-session` (custom Prisma-backed store), Helmet, CORS, `express-rate-limit`, Multer (uploads), `csv-parse` (lead import), bcryptjs (password hashing), Nodemailer (SMTP email), `node-cron` (reminder scheduling), `puppeteer-core`/`puppeteer` (PDF generation).
- ORM/DB: Prisma 6 over SQLite.
- Testing: Vitest, Supertest, `@testing-library/react` (present in api devDependencies — suggests some frontend-adjacent unit tests ran from this workspace), jsdom/linkedom.
- Source: [apps/api/package.json](../../apps/api/package.json).

## Request pipeline

Defined in [apps/api/src/app.ts](../../apps/api/src/app.ts):

1. `requestIdMiddleware`, `helmet()`, `cors({ origin: webOrigin, credentials: true })`, `express.json({ limit: "1mb" })`.
2. `express-session` (cookie name `testron.sid`, `PrismaSessionStore`, 7-day maxAge, `httpOnly`, `sameSite: lax`, `secure` tied to `webOrigin` being `https://`).
3. `GET /api/health` (unauthenticated).
4. `/api/public` (public enquiries) — **mounted before CSRF**, deliberately: an external contact form can't hold a CRM session/CSRF token; it authenticates via `ENQUIRY_SECRET` instead (see [PUBLIC_ENQUIRIES.md](../03-modules/PUBLIC_ENQUIRIES.md)).
5. `csrfCookie` then `requireCsrf` — from this point on, state-changing requests need a matching `X-CSRF-Token` header against a session-bound secret.
6. Remaining routers: `auth, users, permissions, entities, leads, quotations, quotation-sheets, products, reminders, dashboard, reports`.
7. `errorHandler`.

## Authentication & session

- Login ([routes/auth.ts](../../apps/api/src/routes/auth.ts)): email/password against `User.password` (bcrypt), rate-limited per-IP and per-email (5 attempts / 15 min, skipped when `NODE_ENV=test`). On success, session is regenerated, `userId` set, CSRF secret rotated, and `activeEntityId` initialized from the user's first `UserEntityAccess` grant (ordered by `entityId`).
- `requireAuth` ([middleware/requireAuth.ts](../../apps/api/src/middleware/requireAuth.ts)): loads the session's user, 401s and destroys the session if inactive/missing.
- `requireEntity` ([middleware/requireEntity.ts](../../apps/api/src/middleware/requireEntity.ts)): resolves `res.locals.entityId` from `req.session.activeEntityId`, falling back to the user's first granted entity if the session's value is stale/invalid; 403s if the user has no entity grants at all.
- `requireModule(module)` ([middleware/requireModule.ts](../../apps/api/src/middleware/requireModule.ts)): checks `UserModuleGrant`; `super_admin` role bypasses the check.
- `requireRole(...roles)` ([middleware/requireRole.ts](../../apps/api/src/middleware/requireRole.ts)): simple allow-list on `User.role`.
- `requireFreshPassword`, `requireQuotationLayoutRead` exist as additional middleware — **UNKNOWN** detail, not yet inspected.
- Password reset (`/auth/forgot-password`) issues a temp password, invalidates existing sessions, emails it; rolls back the password change if the email send fails.
- CSRF ([middleware/csrf.ts](../../apps/api/src/middleware/csrf.ts)): double-submit pattern — a per-session secret is mirrored into a readable `testron.csrf` cookie; non-safe methods must echo it in `X-CSRF-Token`, compared with `timingSafeEqual`.
- **Authentication method: email and password only**, for all users/roles, current and future modules — finalized by the project owner 2026-12-08, superseding an earlier same-day proposal for optional TOTP two-factor authentication. No 2FA/MFA, hardware keys, WebAuthn/passkeys, OTP, or biometric authentication is planned or implemented. See [REQUIREMENTS_REGISTER.md](../06-planning/REQUIREMENTS_REGISTER.md#authentication-requirements--superseded-project-owner-2026-12-08--email-and-password-only).

## Multi-entity architecture

- `Entity` model holds Testron's own selling legal entities (code, legal name, branding/terms text, bank details, `isFallback` flag).
- `EntityCountry` maps a country to exactly one entity (`@@unique([country])`) — used by `resolveEntityIdFromCountry` ([lib/entityRouting.ts](../../apps/api/src/lib/entityRouting.ts)) to auto-assign a new lead's entity from its country, falling back to the entity flagged `isFallback` when no country match exists (`getFallbackEntityId`, in `lib/entity.ts` — **not yet inspected in detail**).
- `UserEntityAccess` grants a user access to one or more entities; the session tracks one `activeEntityId` at a time, switchable via `PATCH /api/auth/entity` (validated against the user's grants).
- Most list/report endpoints scope by `res.locals.entityId` (e.g., `EditAuditLog` queries filter `lead.entityId = activeEntityId` in [lib/editAudit.ts](../../apps/api/src/lib/editAudit.ts)). Full per-route isolation audit is **PENDING** (see `apps/api/tests/integration/entityIsolation.test.ts` for the test contract, not yet read).
- Planned (not implemented): company-centric model replacing this entity-scoped, lead-centric isolation — see [REQUIREMENTS_REGISTER.md](../01-project/REQUIREMENTS_REGISTER.md).

## Permissions model

Two independent layers, both enforced server-side:
- **Role** (`User.role`, e.g. `super_admin`) — coarse, checked by `requireRole`.
- **Module grant** (`UserModuleGrant`, one row per `userId`+`module`) — feature-level access, checked by `requireModule`; `super_admin` bypasses it.

Entity access (`UserEntityAccess`) is a third, separate dimension controlling which entity's data a user can see at all.

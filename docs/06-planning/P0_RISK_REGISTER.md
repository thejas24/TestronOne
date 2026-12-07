# P0 Risk Register

Started 2026-12-08 (Sprint 0.1 — Entity Architecture Investigation). Confirmed items are backed by source inspection or a read-only query against the local isolated database; potential items are flagged for awareness, not proven exploitable.

## Confirmed issues

| ID | Issue | Scope | Evidence |
|---|---|---|---|
| P0-001 | Local synthetic `super_admin` account has no `UserEntityAccess` rows, causing "No entity access configured" (403) on entity-scoped routes. | Local dev setup only — not a production/application defect. | `apps/api/scripts/seed-local-dev.ts` creates the user via raw `prisma.user.upsert`, bypassing `grantAllEntityAccess()` that `routes/users.ts`/`migratePromoteSuperAdmins.ts` normally call. See [ENTITY_MANAGEMENT.md](../03-modules/ENTITY_MANAGEMENT.md). |

## Potential risks (not confirmed exploitable)

| ID | Risk | Notes |
|---|---|---|
| P0-R01 | Session-based `activeEntityId` is shared across all browser tabs on the same session cookie. | Not tested as an exploit; flagged as a UX/behavior question for the project owner, not a security defect. |
| P0-R02 | Cross-entity record access and entity-scoping were verified by source reading only, not by live black-box testing (no requests were sent attempting to bypass `requireEntity`/`activeEntityId` scoping). | Recommend a follow-up pass with actual authenticated requests across two entities if/when two real entity-scoped users exist locally. |
| P0-R03 | Combined admin+super_admin last-user removal gap (pre-existing, already tracked in [TECHNICAL_DEBT.md](TECHNICAL_DEBT.md)). | Not re-verified in this pass; carried over for visibility since it touches the same permissions surface. |

## P0-001 — RESOLVED LOCALLY (Sprint 0.1A, 2026-12-08)

Corrected: `seed-local-dev.ts` now calls the application's own `grantAllEntityAccess()`. Verified idempotent (two runs, no duplicate grants, password hash unchanged); full-column diff against a pre-correction backup confirmed `User`, `Entity`, `EntityCountry`, and `UserModuleGrant` unchanged, and row counts across all 18 tables matched except the intended `UserEntityAccess` change (0→2) and incidental `Session` churn (8→10) from the verification requests themselves. Login, entity switching, and dashboard confirmed working for both entities, including a manual browser check by the project owner. Full detail in [ENTITY_MANAGEMENT.md](../03-modules/ENTITY_MANAGEMENT.md#sprint-01a--correction-applied-and-verified-2026-12-08). Local-only; no application source authorization logic was changed; no super_admin bypass introduced.

## New planning requirements raised during this investigation

REQ-ENT-01 through REQ-ENT-09, recorded in [REQUIREMENTS_REGISTER.md](REQUIREMENTS_REGISTER.md#entity-level-planning-requirements-sprint-01a-2026-12-08) — not approved for implementation.

## Not a risk (verified safe)

- `POST /api/auth/entity` validates the requested entity ID against the caller's own `UserEntityAccess` grants before switching — rejects with 403 otherwise. No arbitrary/manipulated entity ID bypass found.
- Entity deactivation is blocked while the entity still has leads, and the fallback entity cannot be deactivated at all — reduces risk of orphaning records from their entity context.

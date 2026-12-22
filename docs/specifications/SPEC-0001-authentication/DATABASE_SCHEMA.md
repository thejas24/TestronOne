# SPEC-0001 · Prisma data dictionary

Schema version: pending · SQLite · [Source](../../../apps/api/prisma/schema.prisma)

Types and attributes are Prisma declarations. ? means nullable. Verify physical constraints and migrations separately. Data classification, entity controls and audit review pending.

## SPEC-0001-TBL-001 · Session

|Column ID|Name|Type|Attributes|
|---|---|---|---|
|SPEC-0001-TBL-001-COL-001|sid|String|@id|
|SPEC-0001-TBL-001-COL-002|data|String||
|SPEC-0001-TBL-001-COL-003|expiresAt|DateTime||

### Relations and model constraints

- Constraint: @@index([expiresAt])

## Revision 003 notes (2026-12-19, source reading only)

- Owned table: `Session` only. It is written through `apps/api/src/lib/sessionStore.ts` (Prisma-backed store). Expired rows are purged on a timer and on read. `data` is serialized session JSON containing `userId`, `activeEntityId` and `csrfSecret`, so treat it as sensitive.
- Read, not owned: `User` (SPEC-0002), `UserEntityAccess` and `Entity` (SPEC-0003). Authentication updates `User.password` and `User.mustChangePassword` only through forgot-password and `PATCH /api/auth/profile`.
- Open: data classification, retention of `Session` rows, and whether `Session` needs a `userId` column (today `invalidateUserSessions` parses every row's JSON to find a user's sessions). See SCREEN_REGISTRY.md OQ-011.

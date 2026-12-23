# SPEC-0001 · authentication

Module version: 0.1.0 (baseline) · API: 0.1.0 · Schema: 0.1.0 · Registry revision: 003

Owner: Thejas Dharmaraj · Baseline approved 2026-12-19 (see Versions and acceptance) · Open questions OQ-001 to OQ-012 remain open

[API contract](API_CONTRACT.yaml) · [Data dictionary](DATABASE_SCHEMA.md) · [Relationships](ER_DIAGRAM.mmd) · [Policy](../VERSIONING_POLICY.md)

## Scope

Email and password sign-in only (binding requirement REQ-AUTH-01: no 2FA/MFA of any kind for any role). Covers sign-in, sign-out, current-session lookup, active-entity switching, forgot-password (temporary password by email), and self-service profile and password change. The module owns the `Session` table only.

Boundaries (one owning module per shared object):
- `User` (including `password` and `mustChangePassword`) is owned by [SPEC-0002 users](../SPEC-0002-users/SCREEN_REGISTRY.md). SPEC-0001 reads it and updates it only through forgot-password and `PATCH /api/auth/profile`.
- `UserEntityAccess` and `Entity` are owned by [SPEC-0003 entities](../SPEC-0003-entities/SCREEN_REGISTRY.md).
- The `/profile` screen is SPEC-0002-SCR-001 and the entity selector is covered by SPEC-0003. Both consume SPEC-0001-API-006 and SPEC-0001-API-004.

Verification basis for revision 003: source reading only (`apps/api/src/routes/auth.ts`, `middleware/requireAuth.ts`, `middleware/csrf.ts`, `lib/sessionStore.ts`, `lib/invalidateUserSessions.ts`, `lib/tempPassword.ts`, `app.ts`, web pages and `protected-route.tsx`). No test was executed, no database opened, nothing started.

## Screens

Sources: apps/web/src/app/router.tsx and nav-config.ts. Route presence does not establish working integration.

|Screen ID|Path|Frontend|API mapping|Permissions / entity|Tests / acceptance|
|---|---|---|---|---|---|
|SPEC-0001-SCR-001|/login|Route present|SPEC-0001-API-001|Public. Redirect and session handling in session-context|Web suite SPEC-0001-TC-004. Owner UX accepted in FE-0.3A (historical). Not re-run|
|SPEC-0001-SCR-002|/forgot-password|Route present|SPEC-0001-API-005|Public|No test file (gap, OQ-012). Cannot complete locally (OQ-004)|
|SPEC-0001-SCR-003|/change-password|Route present|SPEC-0001-API-006|Authenticated. Forced here while mustChangePassword is true|Web suite SPEC-0001-TC-003 and SPEC-0001-TC-001. Not re-run|

## Backend and API register

|API ID|Method|Path|Handler source|
|---|---|---|---|
|SPEC-0001-API-001|POST|/api/auth/login|apps/api/src/routes/auth.ts|
|SPEC-0001-API-002|POST|/api/auth/logout|apps/api/src/routes/auth.ts|
|SPEC-0001-API-003|GET|/api/auth/me|apps/api/src/routes/auth.ts|
|SPEC-0001-API-004|PATCH|/api/auth/entity|apps/api/src/routes/auth.ts|
|SPEC-0001-API-005|POST|/api/auth/forgot-password|apps/api/src/routes/auth.ts|
|SPEC-0001-API-006|PATCH|/api/auth/profile|apps/api/src/routes/auth.ts|

## Implementation status (revision 003, source-verified, tests not re-run)

Status is recorded independently per layer. "Implemented" means the behaviour was found in source and matches the rules below. It is not a test result.

|Item|Frontend|Backend|Integration|Owner acceptance|Notes|
|---|---|---|---|---|---|
|Sign-in (SCR-001, API-001)|Implemented|Implemented|Covered by web tests and security suite case 2 (wrong password)|Baseline approved 2026-12-19|Rate limits not exercised by tests (OQ-012)|
|Sign-out (API-002)|Implemented (session-context)|Implemented|Web test only|Baseline approved|No backend test found|
|Current session (API-003)|Implemented|Implemented|Security suite case 3 (unauthenticated)|Baseline approved||
|Entity switch (API-004)|Implemented (entity selector, SPEC-0003)|Implemented|Security suite sections 8 and later|Baseline approved|P0-R01 stays open (OQ-008)|
|Forgot password (SCR-002, API-005)|Implemented|Implemented|None|Baseline approved|Blocked locally by design (OQ-004). Design risk OQ-002|
|Profile and password change (SCR-003, API-006)|Implemented|Implemented|Web test only|Baseline approved|No backend test found|
|Forced password change|Implemented (protected-route)|Implemented|Web test SPEC-0001-TC-001|Baseline approved||

## Business rules and open questions

|Rule ID|Rule (observed in source)|Source|
|---|---|---|
|SPEC-0001-RULE-001|Email plus password only. No 2FA/MFA for any role (REQ-AUTH-01, binding)|routes/auth.ts; docs REQUIREMENTS register|
|SPEC-0001-RULE-002|Login input is a trimmed email and a non-empty password. The email is lower-cased. An unknown email, an inactive user and a wrong password all return the same 401 "Invalid email or password"|routes/auth.ts login|
|SPEC-0001-RULE-003|Login rate limit: 5 failed attempts per 15 minutes per IP and, separately, per email. Successful logins are not counted. Limiters are skipped when NODE_ENV is "test"|routes/auth.ts|
|SPEC-0001-RULE-004|Session is regenerated on login, logout and password change. Cookie is httpOnly, sameSite lax, secure when WEB_ORIGIN is https, 7-day maxAge, named per environment (testron.sid.<environment>). Sessions are stored in the Session table and expired rows are purged|app.ts; lib/sessionStore.ts|
|SPEC-0001-RULE-005|CSRF: every non-GET/HEAD/OPTIONS request needs the X-CSRF-Token header matching the session secret (cookie testron.csrf). The secret is rotated on login and logout. The cookie name is not environment-namespaced|middleware/csrf.ts; app.ts|
|SPEC-0001-RULE-006|Every authenticated request re-reads the user. A missing or inactive user destroys the session and returns 401|middleware/requireAuth.ts; GET /me|
|SPEC-0001-RULE-007|Initial active entity at login is the lowest-id granted entity that is active. If none, no active entity is set|routes/auth.ts initializeSessionEntity|
|SPEC-0001-RULE-008|Entity switch needs a grant and an active entity. No role bypasses this, including super_admin. No grant gives 403 "Forbidden". Inactive entity gives 403 with field error on entityId|routes/auth.ts PATCH /entity|
|SPEC-0001-RULE-009|Forgot-password always answers with the same neutral message for valid emails, whether or not the email is registered. It returns 503 when email is not configured|routes/auth.ts|
|SPEC-0001-RULE-010|For an active user, forgot-password generates a 12-character temporary password (unambiguous alphabet, crypto random), stores its bcrypt hash (cost 12), sets mustChangePassword, deletes all that user's sessions, then emails it. If the email fails, the previous hash and flag are restored and 503 is returned|routes/auth.ts; lib/tempPassword.ts; lib/invalidateUserSessions.ts|
|SPEC-0001-RULE-011|While mustChangePassword is true the web app redirects every route to /change-password, and the backend profile route rejects a save without a new password|protected-route.tsx; routes/auth.ts|
|SPEC-0001-RULE-012|Profile: name required (1 to 255), jobTitle optional (up to 255). Email cannot be changed here. Password change needs the current password, a new password of at least 8 characters (field limit 255), with no whitespace at the start or end (stored exactly as typed, ADD-002; the same applies to an admin-set password on PATCH /api/users/{id}), and a matching confirmation. On change: bcrypt cost 12, mustChangePassword cleared, all the user's sessions deleted, a fresh session issued|routes/auth.ts|

Open questions (kept open, not decided by this revision):

|ID|Question|Why it matters|
|---|---|---|
|OQ-001|What is the password policy beyond 8 characters (complexity, common-password check, reuse history, maximum length)? Today the only rule is a minimum of 8 characters on the new password|Current rule is minimum length only|
|OQ-002|Forgot-password overwrites the target user's password immediately, before they confirm. Anyone who knows an active user's email can lock that user out and drop their sessions until they read the email. Only a per-IP limit (5 per 15 minutes) applies, with no per-email limit. Should this become a token-link reset that changes nothing until confirmed?|Design risk found while reading the source. Not a fix in this revision|
|OQ-003|Existence disclosure: a mail-send failure returns 503 only for a real active user, and sign-in skips the bcrypt step for unknown emails, so timing differs. Is this acceptable?|User enumeration by response or timing|
|OQ-004|Real email delivery is structurally disabled in local and test environments (DB-C04: no registry environment sets externalDelivery). Forgot-password therefore returns 503 locally. How should the temporary-password flow be accepted without real delivery (test double, or a future approved environment)?|End-to-end behaviour cannot be demonstrated locally|
|OQ-005|No audit trail exists for sign-in, failed sign-in, logout, password change or forgot-password. Is one required, and where (see SPEC-0020 audit)?|BACKLOG already notes no administrative audit trail|
|OQ-006|Rate limiters use the express-rate-limit default store (appears in-memory, not configured otherwise: verify). Counters reset on restart and are not shared across instances. There is no account lockout beyond rate limiting|Matters for any multi-instance or production deployment|
|OQ-007|Session lifetime is a fixed 7-day cookie. Is an idle timeout or a shorter absolute lifetime required?|Policy decision|
|OQ-008|P0-R01: the active entity is held in the shared session, so PATCH /entity affects every tab. Business routes now accept an explicit entity context (CRM-P0-SEC) but GET /me and the switcher still read session state. Confirm the intended long-term behaviour|Open risk, unchanged|
|OQ-009|MODULES.md mentions a "forgot/reset/change" flow. The source has no token-based reset endpoint: only forgot-password (temporary password) and the profile-based change. Confirm no separate reset endpoint is wanted (depends on OQ-002)|Resolves the earlier "missing endpoint" question: not missing, just never built|
|OQ-010|Changing the sign-in email and administrator-initiated password reset belong to SPEC-0002. Confirm self-service email change is not required|Scope boundary|
|OQ-011|invalidateUserSessions loads every session row to find one user's sessions. Acceptable at current scale; review before larger deployments|Efficiency note|
|OQ-012|Test gaps: no backend test found for logout, forgot-password, profile or password change, rate limiting (limiters skipped under NODE_ENV test), or session deletion on password change. No frontend test for the forgot-password page. Which of these are mandatory before acceptance of the next module version?|Search of apps/api/security-tests and apps/api/src found no references. Nothing was executed|

## Field mappings and business rules

|Requirement ID|Screen / control|API property|Backend ID / rule|Table / column ID|Validation / audit|Test reference|
|---|---|---|---|---|---|---|
|SPEC-0001.001.001|SCR-001 email, password|API-001 email, password|RULE-001, RULE-002, RULE-003|SPEC-0002 User.email, User.password, User.active|Email format, non-empty password. No audit (OQ-005)|TC-004; security suite "wrong password returns a generic 401"|
|SPEC-0001.001.002|Session after sign-in|API-001 and API-003 user|RULE-004, RULE-005, RULE-006, RULE-007|SPEC-0001-TBL-001 Session.sid, data, expiresAt|Session regenerated, CSRF rotated|TC-002; security suite sections 1, 2 and default-entity cases|
|SPEC-0001.001.003|Sign-out control (shell)|API-002|RULE-004, RULE-005|SPEC-0001-TBL-001|Old session dropped from store|TC-002 (web only)|
|SPEC-0001.001.004|Entity selector (SPEC-0003)|API-004 entityId|RULE-008|SPEC-0003 UserEntityAccess, Entity.active|Integer greater than 0|Security suite entity-switch cases; SPEC-0003-TC-001|
|SPEC-0001.001.005|SCR-002 email|API-005 email|RULE-009, RULE-010|SPEC-0002 User.password, User.mustChangePassword|Email format. Limiter 5 per 15 minutes per IP|None (OQ-012)|
|SPEC-0001.001.006|SCR-003 current, new, confirm password|API-006 currentPassword, newPassword, newPasswordConfirm|RULE-011, RULE-012|SPEC-0002 User.password, User.mustChangePassword|Minimum 8, no edge whitespace (ADD-002), match, current verified|TC-003, TC-001|
|SPEC-0001.001.007|/profile name, job title (SPEC-0002-SCR-001)|API-006 name, jobTitle|RULE-012|SPEC-0002 User.name, User.jobTitle|Name 1 to 255, job title up to 255|SPEC-0002-TC-001|
|SPEC-0001-SCR-004|*|Route present|Review|Review|Pending|

## Automated test references

IDs identify suites. Use the full test title to identify each assertion scenario. Registration alone does not imply execution or coverage.

|Test ID|Source|
|---|---|
|SPEC-0001-TC-001|apps/web/src/app/protected-route.test.tsx|
|SPEC-0001-TC-002|apps/web/src/context/session-context.test.tsx|
|SPEC-0001-TC-003|apps/web/src/pages/change-password-page.test.tsx|
|SPEC-0001-TC-004|apps/web/src/pages/login-page.test.tsx|

Related coverage registered elsewhere (not re-registered here): the entity-isolation security suite `apps/api/security-tests/entityIsolation.test.ts` contains the authentication baseline, CSRF and entity-switch cases cited above. It was not run in this revision.

## Addenda

|Addendum ID|Targets|Before and proposed behaviour|Impact and rollback|Acceptance criteria|Decision and date|
|---|---|---|---|---|---|
|None|No functional change proposed|Revision 003 documents existing behaviour only. Any change to behaviour arising from OQ-001 to OQ-012 needs its own addendum (SPEC-0001-ADD-001 onward) and fresh owner approval before coding|Not applicable|Not applicable|2026-12-19|
|SPEC-0001-ADD-001|SCR-003 /change-password and the My Profile page (/profile); web only|Before: My Profile was an always-open form with plain badges; Change Password was three fields and a button, and a server field error showed as a general alert. After: My Profile is view first (header card with email, role and working entity; Personal Information as text with Edit, Save Changes enabled only after a change, Cancel and Escape; Workspace Access with entity codes, the current entity marked and module icon chips with "n of 8"; a Password card that says saving signs out other devices). Change Password shows who is signed in, a Back link (voluntary) or a Sign Out way out (forced), live requirements, an advisory strength guide (never blocks), a Caps Lock warning, a match hint, server errors on their own field with focus, and a success state. New page-side rule: no space at the start or end of a new password, because the API trims the new password before saving but sign-in does not trim (such a password could not be used, and one of only spaces was reported as changed while nothing changed)|UI only: same PATCH /api/auth/profile, rules RULE-011 and RULE-012, no API, schema or dependency change. Roll back by reverting the two pages|Web tests: profile-page 7, change-password-page 9; browser-checked at 1440, 1024 and 390 px as Super Admin and Review Sales, no data changed|Owner request 2026-12-23 ("redesign My Profile and Change Password also make sure the UI and UX both are taken care of")|
|SPEC-0001-ADD-002|API-006 PATCH /api/auth/profile and SPEC-0002 PATCH /api/users/{id} (admin-set password); backend|Before: both routes trimmed a new password before hashing, but sign-in compares it untrimmed, so " secret123" was saved as "secret123" and could not be used, and a password of only spaces became "no change" while the profile route answered 200. After: the password is stored exactly as typed and one that starts or ends with whitespace is refused with 400, field newPassword (profile) or password (users), "Remove the space at the start or end". Inner spaces stay allowed. Generated temporary passwords and the provisioning script are unaffected (no trimming there)|Tightens input only; no schema, data or dependency change; existing passwords unaffected. Roll back by restoring the trim in the two routes|Security tests: edge and all-space values refused with the old password still working; a password with inner spaces signs in as typed; an admin-set padded password refused and the stored hash unchanged. Security 279/279|Owner approval 2026-12-23 ("yes go ahead with the country fix and password rule")|

## Change history

|Change ID|Date / author|Targets and layer|Before → after and reason|Files / evidence|Addendum / approval|Versions / commit|
|---|---|---|---|---|---|---|
|CHG-000001|2026-12-19 / Codex|SPEC-0001 documentation|Initial source inventory for traceability|Four files in this folder|Owner requested setup|Unreleased|
|CHG-000003|2026-12-19 / Codex|SPEC-0001 quality|Register existing test suites|[Checks](../SESSION_HANDOVER.md)|Owner requested quality maintenance|No functional version change|
|CHG-000004|2026-12-19 / Claude|SPEC-0001 documentation (no application code)|Inventory only → source-verified baseline: scope and boundaries, 12 rules, per-layer status, field mappings, 12 open questions, contract review notes and added error responses|This file and API_CONTRACT.yaml. Source read: apps/api/src/routes/auth.ts and the files listed in Scope|Owner instruction 2026-12-19: authentication approved, record completed items, keep the rest as open questions|Module, API and schema 0.1.0. Not committed|
|CHG-000022|2026-12-22 / Claude|SPEC-0001 frontend shell (SCR-004 `*`), SPEC-0004 lead lists, SPEC-0004-SCR-005 public form|Browser-test fixes: React Router developer error page → "Page not found" with Back to dashboard (catch-all route `*`); breadcrumb "Page" → section link plus Lead/Company/Enquiry/New lead; public /form/:token no longer calls /api/auth/me, so it sets no session or CSRF cookie; Leads list and company leads table show status badges instead of plain text or raw codes|router.tsx, shell.tsx, pages/not-found-page.tsx, session-context.tsx, leads-page.tsx, company-detail-page.tsx; web 123/123, typecheck and build clean, verified in Chrome|Owner: "Go ahead with your recommended small fixes first" (2026-12-22)|Committed 41f02f9|
|CHG-000052|2026-12-23 / Claude|SPEC-0001-SCR-003 and My Profile (web); shared role and module icons|Always-open profile form and plain password form → view-first My Profile and a guided Change Password page; new passwords with a space at the start or end refused on the page|profile-page.tsx and test (rewritten, 7), change-password-page.tsx and test (9, 3 new), components/user-icons.ts (icons moved from users-page.tsx); web 181/181, typecheck, web build and spec check pass; lint 13 (at HEAD); browser-checked at 1440, 1024 and 390 px as Super Admin and Review Sales (wrong current password tried for Review Sales; nothing saved)|ADD-001 owner request 2026-12-23|Unreleased|
|CHG-000053|2026-12-23 / Claude|SPEC-0001 API-006 and SPEC-0002 PATCH /api/users/{id} (backend)|Trim then save → refuse a password with edge whitespace, store exactly as typed|apps/api/src/lib/passwordRules.ts (new), routes/auth.ts, routes/users.ts, security-tests/entityIsolation.test.ts (3 new); Security 279/279, API unit 61/61, API typecheck, web 181/181, web build, spec check pass; lint 13 (at HEAD)|ADD-002 owner approval 2026-12-23|Unreleased|
|CHG-000057|2026-12-23 / Claude|Frontend shell: ModuleRoute (pages outside the user's role or modules) and the catch-all `*` page|Silent redirect to the Dashboard → a "You do not have access to this page" page with Back to Dashboard (the page's code is still never loaded, and its API still refuses); "Page not found" and the new page title are level-1 headings (EmptyState gains headingLevel). Found in the role walk-through|router.tsx, pages/not-found-page.tsx and new test, components/ui/empty-state.tsx, app/router.test.tsx; web 185/185, typecheck, build, lint 0, spec check pass; browser-checked as Review Sales on /users, /masters and an unknown address at 1440 and 390 px|Owner request 2026-12-23 ("yes fix all three")|Unreleased|

## Versions and acceptance

|Date|Module|API|Schema|Revision|Changes|Decision / evidence|
|---|---|---|---|---|---|---|
|2026-12-19|0.1.0|0.1.0|0.1.0|003|First approved baseline. Documentation only, no functional change|Approved by Thejas Dharmaraj by in-session instruction on 2026-12-19 ("authentication is approved ... update what is completed ... keep it as open question and proceed"). This approves the documented baseline as the specification of record. It does not accept the open questions, does not certify security and is not production approval. Evidence: CHG-000004|

## Pending work

All items below are open and need an owner decision or an approved addendum before any code change.

1. Decide OQ-002 first (forgot-password design). It affects OQ-003, OQ-004 and OQ-009.
2. Decide the password policy (OQ-001) and session lifetime (OQ-007).
3. Decide whether an audit trail is required (OQ-005) and how it ties to SPEC-0020.
4. Close the test gaps listed in OQ-012 as an approved addendum, then run the affected suites at an authorized gate.
5. Re-check OQ-006 against the actual rate-limit store before any multi-instance deployment.
6. Keep P0-R01 (OQ-008) visible until live two-entity, multi-tab verification exists.

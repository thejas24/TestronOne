# Public Enquiries

Status: VERIFIED (input validation), INFERRED (route handler itself not fully read).

## Purpose
Unauthenticated intake channel for Testron's public website contact form, landing leads directly into the CRM without requiring the submitter to hold a session.

## Boundary
Mounted at `/api/public` in [app.ts](../../apps/api/src/app.ts) **before** the CSRF middleware — a deliberate exception, documented inline in the source: "the website contact form authenticates with `ENQUIRY_SECRET` and cannot hold a CRM token." Authentication for this channel is a shared secret (`ENQUIRY_SECRET` env var), not a session/CSRF pair.

## Input validation
[lib/publicEnquiry.ts](../../apps/api/src/lib/publicEnquiry.ts): `publicEnquirySchema` (Zod) requires a valid email and at least one of `name`/`company`; phone, website, country/state/city, address, message, subject, and locale are optional but validated (phone pattern, URL normalization via `normalizeLeadWebsite`, locale pattern). `message`/`subject`/`locale` are folded into the created lead's free-text `notes` field rather than kept as separate columns.

## Route handler — VERIFIED

Source: [routes/publicEnquiries.ts](../../apps/api/src/routes/publicEnquiries.ts).

- Rate-limited (10 requests / 15 min, skipped in `NODE_ENV=test`), independent of the session-based rate limits elsewhere.
- Secret check uses `timingSafeEqual` (same pattern as CSRF) against `X-Enquiry-Secret`; if `ENQUIRY_SECRET` is unset, the endpoint returns 503 rather than silently accepting anything.
- Entity is resolved by `resolveEntityIdFromCountry` exactly as for normal lead creation — **no separate duplicate check is run here** (unlike `POST /api/leads`, which has a dedicated `/leads/duplicates` endpoint the UI calls separately; the public form has no equivalent safeguard, so the same company/email can create multiple leads with no warning).
- Owner is picked via `findEnquiryOwner(entityId)` (in `lib/leadAccess.ts`, not yet read in full) rather than defaulting to any fixed user — if no staff is configured for the resolved entity, the request is rejected with 503 rather than silently falling back.
- `reference` is hard-coded to `"Website contact form"` for every public-form lead (feeds the lead-sources report).
- An activity (`note`, `WEBSITE_ENQUIRY_SUMMARY_PREFIX`) is logged attributed to the assigned owner as actor, not to any public identity — there is no `publicUser.ts` reference actually used by this handler for the created lead itself.
- An internal notify email is best-effort: failures are caught and logged (`console.warn`), never surfaced to the caller or retried — the lead is created successfully either way.

## Duplicate-check gap — see [TECHNICAL_DEBT.md](../06-planning/TECHNICAL_DEBT.md)

## `enquiryNotifyEmail.ts` — VERIFIED

Simple internal notification to the assigned owner with customer/company/email and a direct link into the CRM lead page. Gated by `ENQUIRY_NOTIFY_EMAIL_ENABLED=true` plus `smtpConfigured()`, same pattern as other email flows.

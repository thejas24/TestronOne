# Parallel Frontend Development — Proposed Configuration (Evaluation)

**Status:** Sprint FE-0.1 — evaluation only, 2026-12-08. Not implemented; no
`apps/web` exists yet, no port-5174 process has been started.

## Proposed configuration

| Component | Port / location | State |
|---|---|---|
| Recovered frontend (`reference/frontend`) | 5173 (via `scripts/local-frontend-server.mjs`, `npm run local:recovered-frontend`) | Existing, operational since Phase 1B (commit `71c6bcb`) |
| New editable frontend (future `apps/web`) | 5174 (proposed) | Not created |
| Backend | 3001 | Existing |
| Database | Isolated local SQLite, synthetic data | Existing |

## Evaluation

**Feasible, and low-risk, to run both simultaneously**, because:

- `scripts/local-frontend-server.mjs` is a separate, read-only static
  server + proxy; it does not need to be modified to add a second frontend
  on a different port. A second dev server (e.g. Vite's own dev server for
  `apps/web`, defaulting to 5173 but configurable) would run as its own
  process, proxying `/api` to the same backend on 3001, same as the
  existing script does.
- Both frontends talking to the **same backend process and the same SQLite
  database** is the explicit requirement here (comparing behavior, not
  running two isolated environments) — this is what makes the comparison
  meaningful, but it is also where the real risks below come from.

## Shared-session and test-data interactions — risks to account for

1. **Shared session cookie.** Both frontends are served from `127.0.0.1`
   origins and talk to the same backend, but `express-session`'s cookie is
   scoped by the *browser's* cookie jar for the cookie's domain, not by which
   frontend origin issued the request. If both dev servers are plain HTTP on
   different ports of the same hostname (`127.0.0.1:5173` and
   `127.0.0.1:5174`), the session cookie **may or may not** be shared
   between them depending on how the cookie's `path`/`domain`/`SameSite`
   attributes are set in `apps/api`'s session configuration (not re-verified
   in this pass — same cookie config confirmed relevant to the P0-R01
   investigation in Sprint 0.2E.1, but was examined there for the shared-tab
   scenario, not the shared-origin-across-ports scenario specifically).
   **Before relying on "logged in on 5173 ⇒ logged in on 5174," confirm the
   cookie's actual scope** — if it is shared, switching entities or logging
   out in one frontend will silently affect the other, exactly as it already
   does between browser tabs (documented in `ENTITY_SECURITY_MODEL.md`/G-07
   and the P0-R01 findings). If this is undesirable for side-by-side
   comparison, use two separate browser profiles (or one normal + one private
   window) rather than changing any session/cookie configuration — a backend
   configuration change is out of scope for a frontend sprint (see
   acceptance criteria in [FRONTEND_ARCHITECTURE_PLAN.md](FRONTEND_ARCHITECTURE_PLAN.md#14-acceptance-criteria-for-each-implementation-sprint)).
2. **Shared synthetic test data.** A write made through the reconstructed
   frontend (5174) — e.g. creating a lead, changing a user's active status —
   is immediately visible to the recovered frontend (5173), since both read
   the same database. This is useful for comparison but means a bug in the
   new frontend can corrupt or mutate data the recovered frontend is also
   displaying, making a regression harder to attribute to one side. Recommend
   re-seeding the synthetic dataset between comparison sessions, or scoping
   manual test actions to dedicated test records, rather than introducing a
   second database (which would defeat the purpose of comparing against the
   same data).
3. **Concurrent writes from both frontends** exercise exactly the
   authorization-staleness pattern already tracked as **P0-R04**
   (`ENTITY_SECURITY_MODEL.md`/G-04, confirmed uniform across routes in Sprint
   0.2E.1) — not a new risk, but a scenario where it becomes more likely to
   occur by accident during manual comparison testing, since two live clients
   will routinely be open at once. No new defense is proposed here; this is
   a reminder that an inconsistency observed during side-by-side testing may
   be this already-known, already-documented limitation rather than a new
   frontend bug.

## Session-cookie sharing — confirmed by source review (FE-0.1 final review, 2026-12-10)

Read `apps/api/src/app.ts`'s session configuration directly rather than leaving this as an
assumption: `cookie: { httpOnly: true, sameSite: "lax", secure: ..., maxAge: ... }` sets
**no `domain` and no `path`** attribute. Per cookie-scoping rules (RFC 6265), a cookie with no
`domain` is host-only (defaults to the request host, `127.0.0.1`) and is **never scoped by
port** — ports 5173 and 5174 on the same host share the same cookie jar entry for
`testron.sid` regardless of which dev server's proxy forwarded the `Set-Cookie`. **Confirmed:
logging in on one port logs the browser in on the other too**, identically to the existing
documented cross-tab sharing (P0-R01, `ENTITY_SECURITY_MODEL.md`/G-07) — this is the same
mechanism, not a new one. Do not assume otherwise when running both frontends side by side.

CORS is configured with a single fixed `origin` (`cors({ origin: webOrigin, credentials: true
})`, `WEB_ORIGIN=http://127.0.0.1:5173` in `apps/api/.env`) — a browser request made *directly*
from `apps/web` on 5174 to the backend on 3001 would be rejected by CORS. This is not a
practical problem as long as `apps/web`'s own dev server (Vite) proxies `/api/*` to the backend
server-side, the same pattern `scripts/local-frontend-server.mjs` already uses for port 5173 —
the browser then only ever talks to its own origin (5174), and CORS never comes into play. If
`apps/web`'s dev server is ever pointed at the backend without that proxy, `WEB_ORIGIN` would
need a second allowed origin or a CORS config change — a backend change, out of scope for a
frontend sprint, and not needed if the proxy pattern is followed.

## Recommendation

Proceed with the proposed 5173/5174 configuration once `apps/web` exists
(Sprint FE-0.2 or later): no backend or session configuration change is needed, provided
`apps/web`'s dev server proxies `/api/*` server-side (same pattern as the existing recovered-frontend
server). For independent testing without cross-port session interference, use two separate
browser profiles (or one normal + one private window) — confirmed necessary above, not merely
a precaution.

The recovered frontend (port 5173) stays unchanged and operational
throughout — nothing in this configuration proposes modifying
`scripts/local-frontend-server.mjs` or `reference/frontend`.

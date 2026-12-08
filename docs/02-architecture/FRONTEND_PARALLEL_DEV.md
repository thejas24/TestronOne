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

## Recommendation

Proceed with the proposed 5173/5174 configuration once `apps/web` exists
(Sprint FE-0.2 or later, not yet approved): no backend or session
configuration change is needed to support it. Before the first side-by-side
session, confirm the session-cookie sharing behavior empirically (open both
ports in one browser, log in on one, check `GET /me` on the other) rather
than assuming either way — this is a 5-minute verification step for whichever
sprint first exercises both frontends together, not a reason to delay
approving this configuration now.

The recovered frontend (port 5173) stays unchanged and operational
throughout — nothing in this configuration proposes modifying
`scripts/local-frontend-server.mjs` or `reference/frontend`.

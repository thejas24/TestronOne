# Entity Isolation Test Matrix

Status: PLANNED — no test users, test records, or database changes have been created. Execution requires project owner approval (Sprint 0.2A), per Sprint 0.2 restrictions.

## Synthetic test personas (not yet created)

| Persona | Role | Entity grants | Module grants | Active | Notes |
|---|---|---|---|---|---|
| T-SUPER | super_admin | UAE + India (via `grantAllEntityAccess`) | all (implicit) | yes | Reuse the existing local synthetic admin, or a dedicated second super_admin |
| T-ADMIN-UAE | admin | UAE only | default admin set | yes | |
| T-ADMIN-IN | admin | India only | default admin set | yes | |
| T-SALES-UAE | sales | UAE only | default sales set | yes | |
| T-SALES-IN | sales | India only | default sales set | yes | |
| T-NOACCESS | admin or sales | none (0 grants) | role default | yes | Reproduces the original Sprint 0.1 condition deliberately |
| T-REVOKED | sales | granted then revoked mid-session | role default | yes | Requires two steps: grant, establish session, revoke, re-request |
| T-INACTIVE | sales | UAE | role default | **no** (`active: false`) | |
| T-ANON | — | — | — | — | No session/cookie at all |

## Positive and negative test cases by module

| # | Module/endpoint | Persona | Expected result | Verifies |
|---|---|---|---|---|
| 1 | `POST /api/auth/login` | T-INACTIVE | 401 Unauthorized | Inactive users cannot authenticate |
| 2 | `POST /api/auth/login` | T-ANON (no body / wrong password) | 401, generic message | No user-existence disclosure via login error |
| 3 | `GET /api/auth/me` | T-ANON | 401 | Baseline auth gate |
| 4 | `PATCH /api/auth/entity` → UAE id | T-SALES-IN | 403 Forbidden | Cannot switch to an entity not granted |
| 5 | `PATCH /api/auth/entity` → India id | T-SUPER | 200, `activeEntityId` = India | Super admin can switch between all granted entities |
| 6 | `GET /api/dashboard` | T-NOACCESS | 403 "No entity access configured" | Reproduces/confirms the original Sprint 0.1 finding still holds for a genuinely-ungranted user (expected, correct behavior) |
| 7 | `GET /api/leads` (active entity = UAE) | T-SALES-UAE | 200, only UAE leads owned by T-SALES-UAE | Sales scoping: entity + ownership |
| 8 | `GET /api/leads` (active entity = UAE) | T-ADMIN-UAE | 200, all UAE leads (any owner) | Admin scoping: entity-wide, not ownership-limited |
| 9 | `GET /api/leads/:id` for a UAE lead, while active entity = India | T-ADMIN-IN | 404 (not 403) | Cross-entity existence is not disclosed |
| 10 | `GET /api/leads/:id` for a UAE lead owned by someone else, active entity = UAE | T-SALES-UAE | 403 Forbidden | Entity matches but ownership doesn't — correct 403 vs 404 distinction |
| 11 | `POST /api/leads` with a country routed to India, active entity = UAE | T-ADMIN-UAE | 400/422 field error (country/entity mismatch) | Country-to-entity consistency enforced |
| 12 | `GET /api/quotations/:leadId/changes` for a lead in the other entity | T-ADMIN-UAE (lead in India) | 404 | Confirms the router-exception route's own inline entity check |
| 13 | `GET /api/quotations/:leadId/changes` as a user with no `quotations` module grant | T-SALES role with `quotations` grant removed | 403 | Confirms its internal module check (since this route skips the router-level `requireModule`) |
| 14 | `GET /api/leads/:id/documents/:documentId/download` for a document on a lead in another entity | T-ADMIN-IN (doc on a UAE lead) | 404 | Document access inherits lead-level entity isolation |
| 15 | `PATCH /api/auth/entity` → a just-deactivated entity the user still holds a grant to | T-ADMIN-UAE (UAE deactivated after grant) | **Currently 200 (confirms P0-002)** — expected secure result after fix: 403 | Live reproduction of P0-002 |
| 16 | `GET /api/dashboard` while active entity is the just-deactivated one | T-ADMIN-UAE | **Currently 200 with normal data (confirms P0-002)** — expected after fix: request rejected or entity auto-switched away | Live reproduction of P0-002 |
| 17 | Revoke T-REVOKED's only entity grant, then immediately repeat a previously-valid `GET /api/leads` with the same session cookie | T-REVOKED | 403 "No entity access configured" on the very next request | Confirms fresh-query revocation (no session-cache staleness) — see [ENTITY_SECURITY_MODEL.md](../04-standards/ENTITY_SECURITY_MODEL.md) |
| 18 | Deactivate T-ADMIN-UAE mid-session (another admin runs `PATCH /api/users/:id/active`), then repeat a request with T-ADMIN-UAE's old session cookie | T-ADMIN-UAE | 401, session destroyed | Confirms `requireAuth`'s fresh re-fetch + session destroy on deactivation |
| 19 | Attempt to deactivate the last remaining `admin` while also, in a second request, deactivating the last remaining `super_admin` | Two admin-tier actors | **Expected to currently succeed on both — confirms P0-003** | Combined removal gap reproduction (requires careful setup; do not run against the only working admin account without a spare) |
| 20 | `GET /api/quotation-sheets/preview?entity=india` | T-ADMIN-UAE (no India grant) | **Currently 200 with India's reference content (confirms P0-004)** — expected after fix: 403 or filtered | Live reproduction of P0-004 |
| 21 | `GET /api/reports/edit-audit` | T-SALES-UAE | 403 (role-gated to admin/super_admin) | Role gate on audit log independent of entity/module |
| 22 | `GET /api/reports?...` (pipeline tab) | T-SALES-UAE vs T-ADMIN-UAE | Sales sees only own-owner rows; admin sees full breakdown | Report-level role scoping, per [BUSINESS_RULES.md](../04-standards/BUSINESS_RULES.md) |
| 23 | Two browser tabs, same session cookie: tab A switches to India, tab B (already on a UAE dashboard view) reloads | T-SUPER | Tab B now also shows India — not a bug, but confirms the cross-tab `activeEntityId` sharing behavior (REQ-ENT-06) | Documents actual UX behavior for the planning requirement |
| 24 | CSV lead import (`POST /api/leads/import`) with a file containing rows for countries routed to the other entity | T-ADMIN-UAE | Import should route/reject per-row consistent with single-add behavior (entity derived from `activeEntityId(res)`, not file contents, per source) — confirm no row silently creates a lead in the wrong entity context | Bulk-operation entity isolation |
| 25 | `GET /api/products` and `GET /api/products/manage` | T-SALES-UAE (should get 403 on `/manage`) vs T-ADMIN-UAE | Read-only vs manage-level module gate, entity-scoped either way | Module + entity isolation for products |

## Explicitly out of scope for this matrix (per instruction)

- No test users, entities, or records are to be created until the project owner approves Sprint 0.2A.
- No live execution of the above has occurred; "currently confirms P0-00x" entries reflect source-code analysis, not live test runs, and are marked **Confirmed (by source)** / **Not Yet Tested (live)** accordingly in [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md) — this matrix is the plan to close that live-testing gap once approved.

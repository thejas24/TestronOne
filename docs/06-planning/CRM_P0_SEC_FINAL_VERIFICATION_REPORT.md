# CRM-P0-SEC — Final Verification Report

Status: Final targeted verification complete. HEAD remains `9235cf4`. Nothing committed.
Stopped for independent ChatGPT review and explicit commit authorization, per the owner's
final-verification instructions.

This report answers the eight numbered items in the "CRM-P0-SEC — Final Verification and
Evidence Package" instructions, in order. SEC-A through SEC-D's own implementation (reported
complete in prior sessions) is preserved unchanged except where an item below required a
targeted correction.

## 1. Document-upload authorization gap — CLOSED (code change)

**Finding before this pass:** `storeQuoteDocument` ran the authorization re-check in its own
short transaction, then performed the file write and the `LeadDocument` create as a *separate*
step outside that transaction. The completion report was correct that this was not atomic
authorization of the final persistence — a gap existed between the authorization check
committing and the write actually happening.

**Fix:** [`apps/api/src/lib/documents.ts`](../../apps/api/src/lib/documents.ts) now orders the
steps so that:
1. `storeQuoteUpload` validates (name, extension, size, declared MIME, and the file's own magic
   bytes — all pre-existing checks, unchanged) and writes the file first, under a
   cryptographically random filename, unreferenced by any DB row.
2. `authorize` (the caller's fresh authorization check) and the `LeadDocument.create` + its
   activity record now run **inside the same `prisma.$transaction`** — authorization and the
   metadata that grants the document's existence commit atomically together.
3. If that transaction throws for any reason (rejected authorization, or any other failure),
   the `catch` block deletes the just-written file. A rejected upload leaves no orphaned
   artifact on disk.

[`apps/api/src/routes/leadWorkspace.ts`](../../apps/api/src/routes/leadWorkspace.ts)'s
`POST /:id/documents` route and
[`apps/api/src/lib/submitQuotation.ts`](../../apps/api/src/lib/submitQuotation.ts)'s internal PDF
generation step were both updated to the new `storeQuoteDocument(options, authorize)` signature.
`submitQuotation.ts`'s call passes a no-op `authorize` with a comment explaining why: that
document is an internal step of the same request's own already-authorized flow, and the actual
release is re-authorized by `finalizeSubmitRelease`, which rolls the document back via
`deleteLeadDocument` if that re-check fails.

**Remaining, explicitly acknowledged limitation:** the file write itself (step 1) is not inside
the transaction — it cannot be, since a slow filesystem write must not hold a SQLite write lock.
The file written in step 1 is inert (unguessable name, no DB reference, no route exposes
directory listing) until the transaction in step 2 commits, so this residual gap carries no
authorization bypass; it is a narrow window where, if the process crashed between the
transaction committing and the function returning, nothing would be lost (the file is exactly
what the committed row says). This is not a new gap introduced by this fix — it is the
unavoidable boundary between an atomic DB operation and a non-transactional filesystem write,
and is recorded here rather than claimed away.

**Test:** the existing SEC-C regression test in
[`apps/api/security-tests/entityIsolation.test.ts`](../../apps/api/security-tests/entityIsolation.test.ts)
(`POST /:id/documents: ...`) was strengthened to also assert the upload directory contains no
new file after a rejected upload (not just that no DB row was created) — proving the cleanup
path actually ran. 128/128 backend security tests pass (up from 125 before this pass, items 1,
2 and 4 each added tests below).

## 2. Module-permission revocation evidence — STRENGTHENED (code + test)

**Finding before this pass:** `authorizeMutation`'s doc comment claimed it covered "module/action
permission," but the function never actually checked it — only `requireModule` middleware did,
at request start. The existing SEC-D test (`module-permission revocation committed before the
request is sent...`) was already correctly labeled as request-entry coverage, but there was no
write-boundary mechanism for it to exercise.

**Fix:** `authorizeMutation`
([`apps/api/src/lib/mutationAuthorization.ts`](../../apps/api/src/lib/mutationAuthorization.ts))
now accepts an optional `requiredModule` parameter and, when given, re-reads the module grant
through the same transaction client (`tx.userModuleGrant.findUnique`), mirroring
`requireModule`'s own check but run again at the write boundary. `super_admin` bypasses this,
matching `requireModule`'s bypass. Every existing call site of `authorizeMutation` across
`leads.ts`, `leadWorkspace.ts`, `products.ts`, `leadImport.ts`, `copyQuotationLineItems.ts`,
`createQuotationRevision.ts`, `quotationOutcome.ts` and `quotationWizard.ts` was updated to pass
the module its route is actually gated by (`"leads"`, `"quotation_sheets"`, or `"quotations"`).

**Test:** a new service-level deterministic test calls `authorizeMutation` directly — never
through HTTP — first to simulate a successful initial authorization, then revokes the module
grant, then calls `authorizeMutation` again inside the transaction that would perform the write
and asserts it throws, with no activity row created. Because it calls the helper directly, this
test fails if `requiredModule`'s check is removed from `mutationAuthorization.ts`, independent of
whatever `requireModule` middleware does — directly satisfying "ensure at least one relevant
regression test would fail if the fresh write-boundary authorization were removed."

## 3. Quotation sheet global authorization — DISPOSITION RECORDED (no schema change)

**Finding:** `QuotationWizardLayout` ([`apps/api/prisma/schema.prisma`](../../apps/api/prisma/schema.prisma),
model `QuotationWizardLayout`) is `id Int @id @default(1)` — a true singleton row by schema
design, not an oversight. It has no `entityId` column because it is not an entity-scoped
resource: it holds one shared set of quotation-sheet heading modes used identically by both
Testron entities (UAE and India). Every quotation, regardless of entity, renders against this
one row.

**Who can modify it:** `PUT /api/quotation-sheets/layout`
([`apps/api/src/routes/quotationSheets.ts`](../../apps/api/src/routes/quotationSheets.ts)) sits
behind the router's own `requireAuth` + `requireFreshPassword` + `requireRole("admin", "sales",
"super_admin")`, plus `requireModule("quotation_sheets")` on the route itself. Both `requireRole`
(via the fresh user read in `requireAuth`) and `requireModule` are confirmed fresh-per-request
checks (never cached; see item 5 below) — so "stale role" or "stale module grant" cannot slip
past this route even though it has no transaction-scoped re-check of its own.

**Disposition:** existing global mutation authorization (role + module, both fresh-per-request)
is sufficient for this route's actual data shape. "Entity membership" is not a meaningful
authorization dimension here because the resource itself has no entity dimension — there is no
target record to re-load inside a transaction, no concurrent entity-reassignment race is
possible, and no owner/entity check this phase could add without inventing an entity dimension
the schema and business requirement do not have. No entity-specific quotation layout schema was
introduced, per the owner's explicit instruction; any future requirement for one belongs to a
dedicated quotation/configuration phase, not this verification pass.

## 4. Outstanding route-level tests — COMPLETE

- **Activity modification** (`PATCH /:id/activities/:activityId`): new test added — a grant
  revoked before the request confirms the activity row is left completely unmodified (summary
  unchanged), on top of the existing 403 coverage pattern.
- **Product deletion** (`DELETE /api/products/:id`): new test added — a grant revoked before the
  request confirms the product row stays `active: true`, using a fixture product created inline
  (no pre-existing product fixture existed in `seedSecurityTestData.ts`).
- **Remaining quotation routes** (`startQuotation`, `autosaveQuotationDraft`,
  `saveQuotationWizardStep`, `createQuotationRevision`, both `quotationOutcome` branches):
  confirmed by direct source inspection (not duplicated as new tests, since the mechanism is
  identical and already covered) that every one of these calls `authorizeMutation(tx, {
  actorId, explicitEntityId, requiredModule: "quotations" })` followed by
  `authorizeQuotationTarget` inside its own `prisma.$transaction`, in the same pattern now
  verified by the shared-helper's own tests and by `quotationDraft.ts`'s existing route-level
  revocation test. No route-specific authorization, transaction, or filesystem behaviour
  differs between these six operations, so no additional dedicated test was added beyond
  confirming (by reading each function) that none introduces a divergent path.

128/128 backend security tests pass after items 1, 2 and 4's additions (125 before this pass).

## 5. Final authorization chain inspection — COMPLETE, no false claims found

Read in full for this item:
`mutationAuthorization.ts`, `requireEntity.ts`, `staleActorAuthorization.ts`, `requireAuth.ts`,
`requireModule.ts`, the Lead/Product/Quotation target helpers (all in `mutationAuthorization.ts`),
`users.ts`/`entities.ts` admin routes, and every quotation lifecycle service listed in item 4.

Findings:
- `requireAuth` and `requireModule` correctly use the **global** `prisma` client — they are
  request-entry middleware, run before any transaction exists, and this is the correct,
  intentional pattern (confirmed: both re-query the DB on every single request, never a cached
  read).
- `authorizeMutation`, `authorizeLeadTarget`, `authorizeProductTarget`, `authorizeQuotationTarget`,
  `authorizeOwnerCandidate` (all in `mutationAuthorization.ts`), `resolveEntityContext` (as called
  from `authorizeMutation`, which always passes `tx` explicitly), and `assertActorStillAuthorized`
  all take their DB client as an explicit parameter and use only that parameter — no accidental
  fallback to the global client inside any of these. `resolveEntityContext`'s own default
  parameter (`client: EntityAccessClient = prisma`) is only reached when a caller omits the third
  argument; every mutation-authorization call site supplies `tx` explicitly, so this default is
  exercised only by `resolveEntityContext`'s own standalone (non-transactional) callers, not by
  anything claiming transactional protection.
- No helper's doc comment was found making a claim about "participating in the transaction" that
  the code does not actually do, **except** the one instance corrected in item 2 above
  (`authorizeMutation`'s "module/action permission" claim, now made true by the fix).

## 6. Final evidence archive

`Testron-ONE-CRM-P0-SEC-Final-Acceptance-Review.zip` was built and is attached alongside this
report. It contains the backend/frontend/test source listed in the owner's instructions, the
executed verification evidence below, and this report plus the other acceptance documents.
Credentials, session tokens, `.env` contents, the live `dev.local.sqlite` database file, and
customer/production data are excluded; only non-secret source, test, and log files are included.

### Executed verification evidence (this pass, run from HEAD `9235cf4` + these targeted edits)

| Check | Result |
|---|---|
| Backend `tsc --noEmit` | exit 0, no errors |
| Backend security test suite (`vitest run --config vitest.security.config.ts`) | **128/128 passed** |
| Backend production build (`tsc -p tsconfig.json`) | exit 0, clean |
| Frontend `tsc --noEmit` | exit 0, no errors |
| Frontend test suite (`vitest run`) | **100/100 passed** |
| Frontend production build (`vite build`) | exit 0, clean, bundle sizes logged |
| `git diff --check` | exit 0 — only CRLF-normalization warnings, no real whitespace errors |
| `sqlite3 PRAGMA integrity_check` on `dev.local.sqlite` | `ok` |
| `sqlite3 PRAGMA foreign_key_check` on `dev.local.sqlite` | no rows — no FK violations |
| Record counts (after, this pass) | User 2, Lead 16, Quotation 4, LeadDocument 2, Activity 10 |
| `dev.local.sqlite` SHA-256 (after, this pass) | `eeaf0807f0bca1cb9a02e52da76a888c40a4254da8c8858f28c946802c17e92b` |

**Honest limitation on the database checksum:** this pass did not capture a "before" checksum of
`dev.local.sqlite` at the exact start of this verification session — the file is not git-tracked,
and no prior checksum was recorded in this repository before now. The security test suite runs
against its own isolated, temporary SQLite database (`vitest.security.config.ts`'s
`DATABASE_URL`), confirmed by reading that config, so none of the 128 security tests touch
`dev.local.sqlite`; the only activity against it this session was running the dev server once
(which runs its own idempotent boot migrators). The "after" integrity/FK/count/checksum values
above are recorded as a baseline for any future comparison, not as proof nothing changed during
this pass specifically — that stronger claim is not made.

Total regression: 128 (backend) + 100 (frontend) = **228** (was reported as 225 before this
pass's 3 new tests).

## 7. Risk classification

- **P0-R01** (shared-session cross-tab entity context) and **P0-R04**: **not** self-declared
  resolved by this pass. This verification pass did not touch session/entity-context handling at
  all (SEC-A through D and this pass's items 1–5 are all server-side mutation-authorization and
  document-lifecycle work) — these risks are carried forward unchanged in
  [`P0_RISK_REGISTER.md`](P0_RISK_REGISTER.md), not marked as any kind of resolution, candidate
  or otherwise, since nothing in this phase bears on their acceptance conditions.
- Preserved unchanged, as instructed: P0-R05 (multi-currency reporting), REQ-CRM-12.1 (immutable
  issued quotation artifacts), FE-0.3C (role-specific acceptance), FE-0.4 (responsive/
  accessibility verification), and every other existing deferred requirement.
- **Remaining in-scope security limitation to flag explicitly:** the document-upload file write
  (item 1) still happens outside the authorization transaction, by necessity (see item 1's
  "remaining limitation" above) — not an authorization bypass, but worth naming rather than
  letting the fix read as "fully closed."

## 8. Final stop condition — observed

No new dependencies were added. No Prisma schema change was made. No database reset was
performed. No production or GCP access occurred. No new business module was created. No git
remote operation and no git push occurred. **No git commit was made** — HEAD remains `9235cf4`,
confirmed again immediately before writing this report. No CRM-P0-DB implementation work was
done. This report and its evidence are provided for independent ChatGPT review and the owner's
explicit commit authorization; nothing here should be treated as self-accepted.

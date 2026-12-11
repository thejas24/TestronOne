# CRM-01 Independent Review — Response Matrix

Status: Response to the independent review's 15-section correction brief
(2026-12-12). Each row: finding → correction applied → supporting source
reference → remaining limitation → status. This document does not
self-declare final independent acceptance — that determination remains
the reviewer's.

| # | Finding | Correction applied | Source reference | Remaining limitation | Status |
|---|---|---|---|---|---|
| 1 | Clean-data interpretation wrongly implied additive-only/nullable schema design | Resolved: new Orders require a valid Company; existing `Lead` retained+extended rather than replaced, with the retain/extend/replace assessment now explicit | CRM_TARGET_ARCHITECTURE.md §1 | Actual schema/application change still requires separate approval — this is a documented recommendation only | Addressed |
| 2 | Existing passing tests were implicitly treated as resolving P0-R01 | Resolved: new ENTITY_SECURITY_FOUNDATION.md explicitly explains why the existing pattern does NOT resolve P0-R01, proposes a request-bound design, and schedules it (CRM-P0-SEC) ahead of Company Master writes | ENTITY_SECURITY_FOUNDATION.md; MASTER_DEVELOPMENT_ROADMAP.md CRM-P0-SEC | Design only — no application change | Addressed |
| 3 | Company Master model was a placeholder, tax registrations risked being a single hardcoded field | Resolved: full model added (addresses, facilities, multiple tax registrations, contacts, compliance docs, archive/restore, audit log, concurrency protection, ownership, duplicate detection, search) | CRM_TARGET_ARCHITECTURE.md §3; REQUIREMENTS_TRACEABILITY_MATRIX.md REQ-CRM-01.1..13 | No schema implemented | Addressed |
| 4 | Enquiry routing direction was left as an open decision | Resolved: direction confirmed (all new enquiries → inbox, no bypass); full processing flow designed (9 points) | CRM_TARGET_ARCHITECTURE.md §4 | Non-blocking policy details (re-open behavior, SLA) explicitly deferred, not resolved | Addressed |
| 5 | Mandatory-document architecture lacked questionnaire mappings and a clear server-side enforcement point | Resolved: TE-QF-001..005 mapping table added; gate explicitly scoped to backend, enforced at both Order→Quotation-start and submit/release | CRM_TARGET_ARCHITECTURE.md §5 | **New ambiguity found, not resolved:** whether TE-QF-003/005 are sub-categories of the 3 confirmed categories or 2 additional top-level categories — flagged for the owner | Partially addressed (flagged open question recorded, not invented) |
| 6 | REQ-CRM-11 risked being re-litigated as a question rather than treated as approved | Resolved: explicitly recorded as APPROVED (business requirement) / PROPOSED (technical design) / BLOCKED (implementation, pending separate authorization) — three distinct states, not conflated | CRM_TARGET_ARCHITECTURE.md §7; REQUIREMENTS_TRACEABILITY_MATRIX.md REQ-CRM-11 | Full impact table produced (routes, workspace, revisions, numbering, PDF, dashboard, reporting, Won scope, tests) | Addressed |
| 7 | Immutable-PDF source question was left unresolved | Resolved: source-inspected `submitQuotation.ts`/`generateQuotationPdf.ts` — confirmed released PDFs ARE persisted as `LeadDocument` rows | CRM_TARGET_ARCHITECTURE.md §8.1 | **New gap found instead:** the generic document-delete route has no guard against deleting a released quotation's PDF — recorded as REQ-CRM-12.1, not fixed | Addressed (verification resolved; new gap recorded, not fixed) |
| 8 | Won/SalesOrder semantics needed a justified architectural recommendation | Resolved: `SalesOrder` model recommended, derived/read-only from the accepted snapshot, duplicate-prevented, explicitly distinguished from invoiced revenue/payments | CRM_TARGET_ARCHITECTURE.md §9 | Depends on REQ-CRM-11.4's still-open multi-quotation pipeline policy decision | Addressed |
| 9 | No ER diagram or API impact assessment existed | Resolved: logical ER diagram added; current→target API impact table added, including which endpoints change and which are new | CRM_TARGET_ARCHITECTURE.md §10–11 | Diagram is logical/conceptual, not physical DDL; no request/response schemas finalized | Addressed |
| 10 | No database initialization strategy document existed | Resolved: new DATABASE_INITIALIZATION_STRATEGY.md covers legacy preservation, separate databases, versioned migrations, initial config, user provisioning, number sequences, synthetic data, storage, backup/restore, cutover/rollback, and accidental-modification prevention | DATABASE_INITIALIZATION_STRATEGY.md | No initialization performed; conceptual only for the future-production case | Addressed |
| 11 | Traceability matrix lacked granular, testable child requirements | Resolved: REQ-CRM-01.x through REQ-CRM-15.x added with proposed acceptance criteria; REQ-SEC-01..03 added; future ERP modules kept at module granularity with an explicit mandatory-discovery-gate note, per the brief's own allowance | REQUIREMENTS_TRACEABILITY_MATRIX.md | FUTURE_MODULES.md's P1/P2 items still not decomposed below module granularity, by design | Addressed |
| 12 | Roadmap dependency sequence did not include the security prerequisite, numbering/config, or clean-DB-foundation steps explicitly, and administrative/master prerequisites were implicit | Resolved: 11-phase sequence (CRM-P0-SEC..P10) with explicit prerequisite ordering (document gate before workspace/quotations, security before Company writes) | MASTER_DEVELOPMENT_ROADMAP.md | Future ERP tier sequencing unchanged from the pre-existing FUTURE_MODULES.md backbone, as instructed | Addressed |
| 13 | DOCUMENTATION_INDEX.md and IMPLEMENTATION_STATUS_REGISTER.md contained stale claims (matrix/register/roadmap "don't exist"; a public-route path error; an unexamined test-count claim) | Resolved: DOCUMENTATION_INDEX.md's stale "does not exist" rows corrected to point at the now-existing documents; public route corrected to `/api/public`; backend test count verified at 87 (exact match); frontend test count verified at 93 (close but not exact match to "98," recorded as an open minor discrepancy, not forced to reconcile) | DOCUMENTATION_INDEX.md; IMPLEMENTATION_STATUS_REGISTER.md Sections B, D | 93-vs-98 frontend count discrepancy not resolved (would require executing the suite, out of scope this round) | Addressed, with one honestly-recorded residual discrepancy |
| 14 | Phase acceptance gate used only a loose PASS/PARTIAL/N-A vocabulary and risked treating a passing security suite as proof all risk is resolved | Resolved: six-value vocabulary adopted (Passed/Failed/Partial/Not applicable/Historical evidence carried forward/Not verified); mandatory per-phase unresolved-risk assessment added; FE-DS.4 re-expressed in the new vocabulary with its risk assessment made explicit | PHASE_ACCEPTANCE_MATRIX.md | Future phases' tables are templates only, not pre-filled (doing so would itself violate the rule being corrected) | Addressed |
| 15 | Governance documents needed consolidated updates, not a restated spec, plus a session-start protocol and active-phase checklist | Resolved: CLAUDE.md gained a mandatory session-start protocol (8 steps) and an active-phase requirement checklist (5 steps); all 13 named documents updated or confirmed already current; this response matrix produced; a revised consolidated archive produced | CLAUDE.md; this document; all files listed in DOCUMENTATION_INDEX.md | — | Addressed |

## Explicitly not done, and why

- No application source, Prisma schema, or database file was changed.
- No test suite was executed; no database was queried, per the
  correction's explicit restriction.
- No git commit was made; HEAD remains `2524e9c`.
- The 93-vs-98 frontend test-count discrepancy (#13) and the TE-QF-003/
  005 category-count ambiguity (#5) are recorded as open findings, not
  resolved by assumption — resolving either would require either
  executing a test suite (restricted this round) or a new owner
  decision (not this review's authority to make).
- REQ-CRM-11's schema change and the entity-security fix
  (ENTITY_SECURITY_FOUNDATION.md) remain **design only** — their own
  implementation still requires separate authorization, per the
  correction brief's own restrictions section.

## This document does not self-declare final independent acceptance

Per the correction brief's explicit instruction. This is a response to
findings, not a claim that the response is itself accepted.

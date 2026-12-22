# Phase Acceptance Matrix — CRM-01 Stage E (Revised per Independent Review)

Status: TEMPLATE revised per correction. Retains the 26-point gate.
Replaces the binary PASS/PARTIAL/N-A vocabulary with the six-value
vocabulary the correction requires, adds a mandatory per-phase
unresolved-risk assessment (so a passing security-test suite is never
read as "all critical risks resolved"), and adds the explicit rule that
a phase with missing mandatory requirements cannot be marked ACCEPTED
without a recorded owner-approved scope adjustment.

## Result vocabulary (revised)

| Value | Meaning |
|---|---|
| **Passed** | Verified true for this phase's own work, with evidence produced in this phase |
| **Failed** | Checked and found not satisfied |
| **Partial** | Some but not all of the check's requirement is satisfied; the unmet part is named explicitly |
| **Not applicable** | The check does not apply to this phase's scope (stated with a reason, not left blank) |
| **Historical evidence carried forward** | Satisfied by evidence from an earlier phase, not re-verified in this one; the earlier phase is cited |
| **Not verified** | No evidence either way was produced; this is distinct from Failed — it means the check was not run, not that it failed |

A phase may not be marked ACCEPTED while any required check is Failed,
or while any check relevant to its own new scope is Not Verified, unless
an explicit owner-approved scope adjustment is recorded for that specific
check (not a blanket waiver).

## The 26-point gate (unchanged structure, revised result column)

| # | Check |
|---|---|
| 1 | Approved requirements implemented |
| 2 | Database constraints/relationships verified |
| 3 | Required API endpoints implemented and validated |
| 4 | Frontend functionality integrated |
| 5 | Entity isolation verified |
| 6 | Authorization verified |
| 7 | Business rules enforced server-side |
| 8 | Validation and error handling verified |
| 9 | Loading and empty states verified |
| 10 | Light and dark themes verified |
| 11 | Accessibility requirements addressed |
| 12 | Relevant automated tests passing |
| 13 | Integration scenarios verified |
| 14 | Database integrity verified |
| 15 | Performance impact assessed |
| 16 | Existing accepted functionality preserved |
| 17 | No unapproved dependencies |
| 18 | No unapproved scope changes |
| 19 | No unresolved **critical** security defects (see mandatory risk assessment below — this check is about *critical* defects specifically, not an assertion that *all* risk is resolved) |
| 20 | Documentation updated |
| 21 | Requirements Traceability Matrix updated |
| 22 | Implementation Status Register updated |
| 23 | Backlog updated |
| 24 | Risk Register updated |
| 25 | Independent review completed |
| 26 | Approved local Git checkpoint created |

## Mandatory per-phase unresolved-risk assessment (new, per correction §14)

Before any phase may be marked ACCEPTED, list every risk from
P0_RISK_REGISTER.md and REQUIREMENTS_TRACEABILITY_MATRIX.md's
carried-forward-risks section that is **applicable to this phase's own
scope**, with an explicit statement of whether this phase resolves it,
partially mitigates it, or leaves it fully open. A passing test suite
covering this phase's own new code is evidence for check #12 only — it
is never, by itself, evidence that items in this list are resolved.

## Retroactive application — FE-DS.4 (re-expressed in the revised vocabulary)

| # | Result (revised) | Evidence / reason |
|---|---|---|
| 1 | Passed | Verification-only phase; no new requirement to implement |
| 2 | Not applicable | No schema change in this phase |
| 3 | Not applicable | No new endpoint in this phase |
| 4 | Passed | Design-system verification covered existing UI |
| 5 | Historical evidence carried forward | Relied on Sprints 0.1–0.2F.1's entity-isolation evidence, not re-tested |
| 6 | Historical evidence carried forward | Same |
| 7 | Not applicable | No new business rule |
| 8 | Not applicable | No new validation path |
| 9 | Passed | Part of the visual-consistency pass |
| 10 | Passed | Dark-mode contrast re-confirmed |
| 11 | Partial | Existing-toolchain accessibility pass done; full WCAG audit explicitly **not verified**, not claimed passed |
| 12 | Historical evidence carried forward | 98/98 frontend, 87/87 backend (security suite), both as historically reported at FE-DS.4. A static grep this round found 93 literal `it()` call sites in the frontend suite — **not treated as a correction to the 98 figure**, since a literal-string grep is not equivalent to the executed test-runner's case count; reconciliation is deferred to the next implementation preflight (per the second correction round), not resolved here. The 87-figure for the security suite is exactly matched by static grep (87 `it()` calls in `entityIsolation.test.ts`) and remains distinct from — not to be confused with — BACKLOG.md's now-corrected, non-existent "70+ general backend test files" reference |
| 13 | Not verified | No live two-entity authenticated verification performed |
| 14 | Historical evidence carried forward | No new schema this phase |
| 15 | Passed | Production performance named as a verification area |
| 16 | Passed | Regression counts unchanged |
| 17 | Passed | No dependency change |
| 18 | Passed | Scope matched the brief |
| 19 | Passed | No new critical defect found; **does not claim P0-R01/P0-R04/P0-R05 are resolved** — mandatory risk assessment below |
| 20 | Passed | Standard doc created, other docs updated |
| 21 | Not applicable (at the time) | Traceability matrix did not exist until CRM-01 |
| 22 | Not applicable (at the time) | Status register did not exist until CRM-01 |
| 23 | Passed | Backlog updated |
| 24 | Passed | Every prior risk explicitly retained |
| 25 | Passed | Two independent review rounds |
| 26 | Passed | `2524e9c` |

**Mandatory unresolved-risk assessment for FE-DS.4 (added this round):**
P0-R01 (not applicable to this phase's own scope — FE-DS.4 touched no
entity-write path), P0-R04 (same), P0-R05 (**applicable** — FE-DS.3's
dashboard work, carried into FE-DS.4's verification, explicitly withheld
currency totals rather than resolving the underlying multi-currency
reporting question — correctly left open, not resolved by FE-DS.4).

**Overall:** unchanged conclusion from the prior version — FE-DS.4 passes
the gate with #11 and #13 honestly short of "Passed," now expressed with
the correct vocabulary (Partial / Not verified) instead of a loose
"PARTIAL" label, and with the risk list made explicit rather than
implicit.

## Required for every CRM-P0-SEC..P10 phase

Each future phase must produce its own filled copy of this table,
including the mandatory risk assessment, before being marked ACCEPTED.
No future table is pre-filled here — doing so would itself violate check
#19/§14's "do not mark an untested requirement as passed" rule. Every
REQ-CRM-*/REQ-SEC-* requirement listed in
REQUIREMENTS_TRACEABILITY_MATRIX.md is assigned to exactly one
CRM-P0-SEC..P10 phase above (cross-checked this round — no row in the
traceability matrix's CRM/SEC sections is without a phase assignment).

## CRM-P0-SEC — checkpoint note (2026-12-12, local-development checkpoint; not a 26-point ACCEPTED determination)

After three independent-review rounds, CRM-P0-SEC was approved by the owner for **one local
development checkpoint** (a single Git commit on top of `9235cf4`) — not production deployment
approval, not unrestricted security certification, and not a self-declared or independently
filled 26-point ACCEPTED determination under this document's own template. This distinction is
deliberate and is recorded here precisely so a later phase does not mistake "approved for a
local checkpoint, with explicitly preserved residual limitations" for "ACCEPTED, all risks
resolved."

What this checkpoint note does NOT claim: that P0-R01, P0-R04, or any other item in
P0_RISK_REGISTER.md is closed; that every CRM write path in the codebase now has the
transaction-scoped authorization pattern (REQ-SEC-03 in REQUIREMENTS_TRACEABILITY_MATRIX.md
remains PARTIALLY ADDRESSED, not ACCEPTED); that genuine concurrent-HTTP evidence exists
anywhere in this codebase (it does not — see the same limitation recorded consistently since
the first CRM-P0-SEC round); or that a 26-point gate table was filled in for this phase. See
IMPLEMENTATION_STATUS_REGISTER.md's "CRM-P0-SEC — ACCEPTED for continued local development"
entry, P0_RISK_REGISTER.md's round-3 entry, and ENTITY_SECURITY_FOUNDATION.md's route coverage
matrix and mandatory-standard section for the actual accepted scope, evidence, and preserved
limitations.

Should a future phase need to treat CRM-P0-SEC as a formally ACCEPTED prerequisite phase under
this document's own gate (per "Required for every CRM-P0-SEC..P10 phase" above), that phase's
own prerequisite check must flag that no such 26-point table exists for CRM-P0-SEC yet — a
local-development checkpoint is not, by itself, evidence that satisfies this document's
ACCEPTED bar.

## CRM-P0-DB — checkpoint note (2026-12-12, IN_PROGRESS; no 26-point ACCEPTED determination for the complete phase)

Mirrors the CRM-P0-SEC note above, for the same reason: DB-A and DB-B's core architecture has
been accepted for continued local development, DB-C00 (Targeted Foundation Closure) is accepted
for continued local development, DB-C01 (authoritative initial SQL, schema-drift verification,
NumberingAllocation immutability, numbering range correction) is IMPLEMENTED and REVIEW_PENDING,
DB-C02 (environment registry, fail-closed path/filesystem-identity guard, atomic race-free
initialization, obsolete write-path retirement) is IMPLEMENTED and REVIEW_PENDING, and DB-C03
(fail-closed application startup gate, schema-identity verification at boot, legacy boot-
migrator retirement, automatic entity-seeding removal, environment-scoped session-cookie
isolation, loopback-only HOST enforcement) is COMPLETE and REVIEW_PENDING against its full
authorization text, following a targeted closure round that corrected three items a read-only
verification found outstanding. DB-C04 (unified disposable testing lifecycle) is
**REVIEW_PENDING — all five suites now integrated** under the final STATIC/RUN_SCOPED
two-policy-type architecture (superseding the earlier 4-of-5/DB-C03-exemption shape): the common
run-owned environment manager is built, hardened, and verified in its own 44-test suite; security,
DB-B, DB-C00, DB-C01, and DB-C03 (via the new run-scoped `H-RUNSCOPED` environment and
`dbc03startup` suite purpose) all run through it, each with their old fixed-name recreate script
retired. A 2026-12-13 final-evidence closure then found and fixed a genuine external-delivery
authorization defect (`EXTERNAL_DELIVERY_AUTHORIZED` was itself just another caller-controlled
env var; real delivery is now gated by the same positively-validated environment identity used
for database authorization — see IMPLEMENTATION_STATUS_REGISTER.md's matching entry), and
performed a fresh 465-test (365 backend + 100 frontend) combined regression, a checksum
reconciliation against the most recent recorded manifest (six assets MATCH; four have no prior
checksum on record and are now the forward baseline), and a direct-code inspection of the
abandoned-run-registry mechanism confirming process-identity reuse cannot reactivate
authorization. A subsequent **independent source review directly executed the submitted
authorization functions** and, by reproduction rather than inspection, found that the prior
round's "process-identity reuse cannot reactivate authorization" claim did not hold: the guard
never checked owner liveness at all, and separately had no filesystem-alias protection on its
run-owned path. Both were corrected (a new OS-queried process-start-time liveness check
defeating PID reuse; a corrected, shared hard-link/symlink alias guard applied to both STATIC
and RUN_SCOPED paths), along with three further hardenings (atomic no-clobber database
publication; registry-cross-checked cleanup; retirement of a stale writable registry entry for
environment C; transport-level SMTP enforcement). A fresh 481-test (381 backend + 100 frontend)
combined regression followed, with genuine `tsc --noEmit` command/cwd/exit-code evidence (the
prior round's had in fact been malformed help text) and a before/after checksum reconciliation
showing every preserved/protected database byte-identical. None of this is a self-declared
or independently filled 26-point ACCEPTED determination for the complete CRM-P0-DB phase under
this document's own template. **No final Git checkpoint for CRM-P0-DB has been authorized.**

What this status does NOT claim: that DB-C04 is fully complete, or that DB-C05 through DB-C08 or
DB-D are started, let alone accepted (all PLANNED — see MASTER_DEVELOPMENT_ROADMAP.md's
CRM-P0-DB status table); that the
preservation-boundary incident recorded as P0-R06 in P0_RISK_REGISTER.md is fully resolved (the
cause is fixed and the known stray rows removed, but byte-identical restoration of
`crm.security.v3.test.sqlite` cannot be proven, since no pre-incident checksum exists, and
DB-C02's own guard is explicitly noted there as a separate defense for a separate failure mode,
not a fix for that incident); that P0-R01, P0-R04, or P0-R05 are affected in either direction by
this phase; or that a 26-point gate table was filled in for CRM-P0-DB as a whole. See
IMPLEMENTATION_STATUS_REGISTER.md's "CRM-P0-DB — IN_PROGRESS" entry and SESSION_HANDOVER.md's
DB-C00/DB-C01/DB-C02/DB-C03 entries for the actual accepted scope, evidence, and preserved
limitations.

A future CRM-P phase's own prerequisite check (per "Required for every CRM-P0-SEC..P10 phase"
above) must flag that no 26-point table exists for CRM-P0-DB yet — local-development acceptance
of DB-A/DB-B, and DB-C00's own implementation, are not, by themselves, evidence that satisfies
this document's ACCEPTED bar for the complete phase.

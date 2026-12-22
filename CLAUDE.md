# Testron ONE - AI Project Instructions

> **Multi-agent note (2026-12-19):** This repo is shared by Claude, Codex and Copilot. [AGENTS.md](AGENTS.md) is the shared rulebook and takes precedence over this file where they differ. In particular: the live checkpoint is `docs/specifications/SESSION_HANDOVER.md` (not `docs/06-planning/SESSION_HANDOVER.md`), and `docs/00-discovery` through `docs/06-planning` are frozen read-only references. Read AGENTS.md first.


## Project purpose

Testron ONE is an internal multi-entity CRM and
future ERP application for Testron Engineering.

The application supports industrial machinery,
extrusion systems, spare parts and service workflows.

## Current phase

PHASE 1 (APPLICATION DISCOVERY) APPROVED AS SUBSTANTIALLY
COMPLETE ON 2026-12-07.

PHASE 1B (LOCAL DEVELOPMENT SETUP) IS IN PROGRESS.
The objective of Phase 1B is to run the existing application
locally using an isolated SQLite database with synthetic data,
and the recovered compiled frontend if feasible. This is
environment setup and verification only, not new application
development.

Sprint 0.2E/0.2F entity-context and authorization foundation
verification (reactivated 2026-12-08) IS COMPLETE. FE-0.2
(editable frontend foundation) and FE-0.3A (application shell,
authentication, dashboard, entity selector, My Profile, and
corrections 01-06) are COMPLETE AND OWNER-ACCEPTED as of
2026-12-10 (179/179 manual requirements, 8/8 sections; see
docs/06-planning/FE_0_3A_MANUAL_ACCEPTANCE_CHECKLIST.md) and
checked into a local Git commit. This is acceptance for continued
local development, not production deployment readiness.

FE-DS.1 (shadcn/ui design-system research, 2026-12-10) is COMPLETE.
The owner selected official shadcn/ui, Radix UI primitives (not
Base UI), and split FE-DS.2 into FE-DS.2A/2B/2C. FE-DS.2A (shadcn/ui
configuration, dependencies, design tokens, dev-only component demo)
is COMPLETE, implemented, NOT COMMITTED, and awaiting the owner's
review and visual acceptance. A FE-DS.2A supplemental refinement
(2026-12-10) is also COMPLETE, implemented, NOT COMMITTED: the
owner's FINAL typography/motion decision replaced Inter Variable
with self-hosted Manrope Variable, added a named typography/surface/
motion token system (macOS-HIG-inspired), and re-evaluated (but did
NOT install) Motion for React — see SESSION_HANDOVER.md. A second
FE-DS.2A supplemental (2026-12-10, also COMPLETE, NOT COMMITTED)
established a vector-first design standard: Lucide React (already
installed, no new icon dependency) is the sole application icon
library, with a documented 16/20/24px size-and-stroke convention;
reusable locally-hosted SVG illustrations (empty states, engineering
concepts) and a CSS-driven animated-success pattern were added under
apps/web/src/components/illustrations/. These typography/motion/
surface/icon/illustration standards are MANDATORY for all future
frontend modules.
A follow-up "FE-DS.2A Independent Audit Corrections and Design
Vision Validation" (2026-12-10) is COMPLETE, implemented, NOT
COMMITTED: corrected dark-mode contrast, motion terminology,
production build isolation, typography/glyph claims, and ran an
accessibility pass; added a second dev-only preview route,
`/dev/design-vision`, with four working prototypes (premium
dashboard, premium login, enterprise data workspace, refined
interaction system) built from owner-supplied reference SVGs,
synthetic data only; refined the extruder/gearbox illustrations;
built a dashboard field-by-field parity table. Full evidence
package delivered to the owner as
`Testron-ONE-Design-Vision-Validation.zip`. Stopped for reviewer
approval.

FE-DS.2B (shared component migration) is COMPLETE and COMMITTED
(`54aab36`).

FE-DS.2C (premium authentication, application shell, grouped
navigation, My Profile redesign) is COMPLETE and COMMITTED
(`7286bea`, on top of `7d8812f`), independently reviewed and
approved for visual direction.

FE-DS.3-preflight's dev-visual-harness lifecycle fix is superseded:
the harness itself has since been REMOVED from the application
router entirely (see FE-DS.3 below), per the second independent
review's final safety decision, so the lifecycle-safety fix this
section used to describe no longer applies to any code that ships.

FE-DS.3 (interactive dashboard: KPI cards, a lead-distribution
doughnut chart via Recharts 3.11.3 + a shadcn/ui Radix chart
wrapper, a real open-leads preview table, preserved follow-ups/
activity cards) went through three independent-review rounds
(85/100, then 87/100) and is now APPROVED FOR CLOSURE and
COMMITTED LOCALLY as of 2026-12-11 — see
docs/06-planning/DECISION_LOG.md for the commit hash. Round 2 made
ten corrections (currency totals WITHHELD rather than shown as
"approximate"; a second real chart CSS-scoping bug fixed; KPI
deltas separating numeric direction from favorability; richer
activity/follow-up fields; the dev-only visual harness REMOVED from
the real router, replaced by a separate, non-bundled fixture-
preview entry with no global patching). Round 3 made five final
corrections (legend labels no longer truncate; the chart tooltip
shows the actual percentage; both pipeline-value labels stay
visible with an "Unavailable" indicator each, not one combined
block; the `react-is` override narrowed from package-wide to
`recharts`-scoped only, after the broad version was found to bump
an unrelated `pretty-format` dev dependency; a stale comment
corrected). Final regression: 98/98 frontend, 87/87 backend, clean
build/typecheck, both the removed harness and the new fixture-
preview entry confirmed absent from the production bundle. The
pipeline/forecast currency limitation itself (see
docs/06-planning/BACKLOG.md's FE-DS.3 entry) is still carried into
the planned CRM restructuring sprint, since fixing it needs a
backend change outside this sprint's scope.

FE-DS.4 (final design-system and integration verification,
2026-12-11) received FINAL INDEPENDENT ACCEPTANCE and is
COMMITTED LOCALLY as of 2026-12-11 — see
docs/06-planning/DECISION_LOG.md for the commit hash. A
verification-only pass (no redesign, no application code change
needed) covering visual consistency, accessibility (existing
toolchain only, no new dependency), integration, dashboard-contract
acceptance, entity isolation, and production performance, plus a
new mandatory reference,
docs/04-standards/FRONTEND_DESIGN_SYSTEM_STANDARD.md (itself
corrected through two independent review rounds: a 91/100
documentation review, then final acceptance). Final regression:
98/98 frontend, 87/87 backend. **Current application design
assessment: 87/100 — accepted for continued local development,
explicitly not a production deployment readiness determination.
The original 90/100 target for this sprint was not independently
demonstrated and is not claimed.** Every previously documented risk
is retained unchanged: P0-R01 (shared-session cross-tab entity
context), P0-R05 (multi-currency reporting), no full WCAG audit, no
live two-entity authenticated verification, no full-resolution
visual evidence, FE-0.4 (mobile/tablet) and FE-0.3C (role-specific
testing) still pending. A narrow-viewport KPI-card overflow was
newly observed (not fixed) this sprint and is recorded for FE-0.4's
review. FE-0.3B (Leads and Reminders) has NOT started.

Do not begin FE-0.3B, or any other new frontend sprint, without
the project owner's explicit approval.

All existing security restrictions below remain in force
without exception.

Do not begin application development (new features, module
changes, or production-targeted work) until the project owner
explicitly approves it.

Still deferred or on hold:
- Detailed automated test-suite review (deferred until required).
- Additional business requirements (still being gathered).
- Quotation module enhancements (remain on hold, except as designed,
  not implemented, under CRM-01 below).
- GitHub and cloud development (remain deferred).
- FE-0.3B and beyond (Leads, Reminders, Masters, Quotations,
  Reports, Users) — not started, pending owner approval. CRM-01's
  CRM-P3 phase (see below) is FE-0.3B's eventual expanded scope, not
  a separate sprint.
- Mobile/tablet responsive acceptance (FE-0.4).
- Role-specific manual authorization testing, including a
  synthetic Sales-role user (FE-0.3C).

No production changes are authorised.

## CRM-01 — Master Requirements Consolidation and CRM Architecture
## Discovery (authorized 2026-12-12)

The project owner explicitly authorized a new discovery-and-
documentation phase, CRM-01, superseding the standing restriction
against opening a new discovery phase. **This authorization does not
authorize implementation.** Company-centric CRM changes remain planned,
not approved scope, until a specific CRM-P phase below is separately
approved for implementation. Scope: both combined briefs ("Customer-
Centric CRM Business Requirements and Architecture Discovery" and
"Master Project Governance, Requirements Traceability and Phase-Wise
Implementation"), executed in seven stages (A–G), discovery/
documentation only.

Authoritative CRM-01 documents (read these, not a restatement here):
- docs/06-planning/DOCUMENTATION_INDEX.md — master-document-to-existing-
  file mapping (Stage A).
- docs/06-planning/IMPLEMENTATION_STATUS_REGISTER.md — current
  implementation assessment, including the confirmed finding that every
  backend-confirmed business module (Leads, Quotations, Products, Users,
  Permissions, Reminders, Reports) has zero frontend today (Stage B).
- docs/02-architecture/CRM_TARGET_ARCHITECTURE.md — Company/Branch/
  Contact/Enquiry-Inbox design on top of the unchanged Entity/Lead/
  Quotation foundation, with four open decisions not yet resolved
  (Stage C).
- docs/06-planning/REQUIREMENTS_TRACEABILITY_MATRIX.md — unified
  requirement-ID scheme (REQ-FOUND-*, REQ-ENT-* unchanged, REQ-CRM-*,
  REQ-ERP-*) (Stage D).
- docs/06-planning/MASTER_DEVELOPMENT_ROADMAP.md — six dependency-
  ordered CRM phases (CRM-P1..P6); CRM-P5 (independent quotations per
  lead) is explicitly BLOCKED pending an owner decision on a breaking
  schema change, not routinely scheduled (Stage E).
- docs/06-planning/PHASE_ACCEPTANCE_MATRIX.md — the 26-point phase-
  acceptance gate, retroactively validated against FE-DS.4, required
  before any future CRM-P phase may be marked ACCEPTED (Stage E).

CRM-01 restrictions (unchanged from the owner's authorization): discovery
and documentation only; no application source, Prisma schema, or
database change; no new dependency; no production or GCP access; no git
commit before independent review; no implementation sprint beyond this
discovery phase. Checkpoint `2524e9c` and all earlier checkpoints are
preserved.

**CRM-01 is now at: Stages A–G complete, one independent-review
correction round applied (2026-12-12).** See
docs/06-planning/REVIEW_RESPONSE_MATRIX.md for the finding-by-finding
response.

**CRM-P0-SEC (Entity Security Foundation) is ACCEPTED for a local
development checkpoint (2026-12-12)** — NOT production deployment
approval, NOT unrestricted security certification, and NOT a 26-point
ACCEPTED determination under PHASE_ACCEPTANCE_MATRIX.md's own template
(see that document's CRM-P0-SEC checkpoint note). Committed to a
single local Git checkpoint on top of `9235cf4`, after three
independent-review rounds (initial implementation, then two further
correction rounds). Final regression: 136/136 backend security,
100/100 frontend. P0-R01 and P0-R04 in
docs/06-planning/P0_RISK_REGISTER.md are explicitly NOT marked
resolved — see that document's round-3 entry for what is mitigated vs.
still open. docs/04-standards/ENTITY_SECURITY_FOUNDATION.md's
"Mandatory security standard for future CRM and ERP modules" section
is now a required reference for every CRM-P1..P10 phase's own
implementation and acceptance review, not only CRM-P0-SEC's own scope.

CRM-P0-DB (Entity Configuration and Clean Database Foundation) has a
read-only phase-start plan prepared (2026-12-12) — see
docs/06-planning/SESSION_HANDOVER.md's matching entry and
docs/06-planning/MASTER_DEVELOPMENT_ROADMAP.md's CRM-P0-DB section.
**CRM-P0-DB implementation (schema changes, migrations, database
initialization/reset/reseed, Company Master implementation) is NOT
authorized** — only its own further explicit owner authorization, as a
separate step from this phase-start plan, would authorize it.

Stopped for explicit owner authorization before any CRM-P phase
(CRM-P0-DB implementation through CRM-P10, see
docs/06-planning/MASTER_DEVELOPMENT_ROADMAP.md) may begin.

## Mandatory session-start protocol

Any new session resuming this project must, before taking any action:

1. Read this file (CLAUDE.md) in full.
2. Read docs/06-planning/DOCUMENTATION_INDEX.md (the documentation map).
3. Read docs/06-planning/SESSION_HANDOVER.md's most recent entries (the
   current state, not the whole 1800+-line history).
4. Read docs/06-planning/MASTER_DEVELOPMENT_ROADMAP.md to identify which
   phase (if any) is the next authorized task.
5. Read docs/06-planning/P0_RISK_REGISTER.md for the current risk list.
6. Confirm the git working tree and HEAD checkpoint match what
   SESSION_HANDOVER.md's most recent entry states, before assuming any
   prior session's work is actually present.
7. Confirm no previous phase is being silently bypassed: a phase not
   marked ACCEPTED in docs/06-planning/PHASE_ACCEPTANCE_MATRIX.md and
   docs/06-planning/IMPLEMENTATION_STATUS_REGISTER.md may not be treated
   as a dependency satisfied for a later phase.
8. Do not rely on chat memory alone; do not assume every historical plan
   remains current — always check the latest recorded owner decision in
   docs/06-planning/DECISION_LOG.md.

## Active-phase requirement checklist (how to start any future CRM-P phase)

Before beginning implementation of any CRM-P0-SEC..P10 phase from
docs/06-planning/MASTER_DEVELOPMENT_ROADMAP.md:

1. Confirm the project owner has explicitly authorized that specific
   phase for implementation (CRM-01's authorization covers discovery
   only, not implementation of any CRM-P phase).
2. Confirm every requirement row assigned to that phase in
   docs/06-planning/REQUIREMENTS_TRACEABILITY_MATRIX.md is still at a
   status consistent with starting work (not BLOCKED pending a decision
   this phase itself does not resolve).
3. Confirm the phase's own prerequisite phases are ACCEPTED, per
   docs/06-planning/PHASE_ACCEPTANCE_MATRIX.md — not merely "discussed"
   or "designed."
4. Produce that phase's own filled 26-point acceptance-gate table
   (docs/06-planning/PHASE_ACCEPTANCE_MATRIX.md's template) before
   marking it ACCEPTED, including the mandatory unresolved-risk
   assessment.
5. Update docs/06-planning/REQUIREMENTS_TRACEABILITY_MATRIX.md,
   docs/06-planning/IMPLEMENTATION_STATUS_REGISTER.md,
   docs/06-planning/BACKLOG.md, docs/06-planning/P0_RISK_REGISTER.md,
   docs/06-planning/DECISION_LOG.md, and
   docs/06-planning/SESSION_HANDOVER.md as part of closing that phase,
   not as an afterthought.

## Read first

- docs/00-discovery/RECOVERY_STATUS.md
- docs/00-discovery/DISCOVERY_TASK.md
- docs/04-standards/SECURITY_BOUNDARIES.md
- docs/04-standards/FRONTEND_DESIGN_SYSTEM_STANDARD.md (mandatory
  implementation reference for any frontend module work)
- docs/06-planning/SESSION_HANDOVER.md
- docs/06-planning/DOCUMENTATION_INDEX.md (if resuming CRM-01 work)

Read other documentation only when relevant.

## Working rules

- Preserve existing application behaviour.
- Extend existing modules rather than replacing them.
- Do not invent missing business requirements.
- Distinguish verified facts from assumptions.
- Cite source file paths and function names.
- Ask for approval before architectural changes.
- Maintain multi-entity data isolation.
- Preserve quotation history and revision integrity.
- Do not access production systems or databases.
- Do not access directories outside this workspace.
- Do not install dependencies or execute application code
  during discovery.

## Context efficiency

- Read the relevant documentation before scanning code.
- Avoid repeated full repository scans.
- Do not analyse third-party compiled libraries.
- Inspect only files relevant to the current task.
- Keep responses and documentation concise.
- Update existing documents instead of duplicating them.
- Record decisions and unresolved questions.
- Update SESSION_HANDOVER.md at the end of each session.

## Documentation locations

- docs/00-discovery: Recovery and discovery
- docs/01-project: Business and product requirements
- docs/02-architecture: Technical architecture
- docs/03-modules: Functional module documentation
- docs/04-standards: Engineering and security standards
- docs/05-operations: Deployment and operations
- docs/06-planning: Roadmap and session continuity

## Approval

Only documentation changes are permitted during
the initial discovery phase.

No application development without explicit approval.

# Testron ONE - AI Project Instructions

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

FE-0.3B (Leads and Reminders) is the next planned sprint and has
NOT started. Do not begin it, or any other new frontend sprint,
without the project owner's explicit approval.

All existing security restrictions below remain in force
without exception.

Do not begin application development (new features, module
changes, or production-targeted work) until the project owner
explicitly approves it.

Still deferred or on hold:
- Detailed automated test-suite review (deferred until required).
- Company-centric CRM changes (remain planned, not approved scope).
- Additional business requirements (still being gathered).
- Quotation module enhancements (remain on hold).
- GitHub and cloud development (remain deferred).
- FE-0.3B and beyond (Leads, Reminders, Masters, Quotations,
  Reports, Users) — not started, pending owner approval.
- Mobile/tablet responsive acceptance (FE-0.4).
- Role-specific manual authorization testing, including a
  synthetic Sales-role user (FE-0.3C).

No production changes are authorised.

## Read first

- docs/00-discovery/RECOVERY_STATUS.md
- docs/00-discovery/DISCOVERY_TASK.md
- docs/04-standards/SECURITY_BOUNDARIES.md
- docs/06-planning/SESSION_HANDOVER.md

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

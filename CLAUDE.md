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

REACTIVATED (2026-12-08): Sprint 0.2E (Entity Context and
Authorization Consistency) and Sprint 0.2F (Complete Foundation
Regression and Application Acceptance Testing — scope defined
2026-12-08, not yet executed) are resumed. The project owner has
decided to complete this entity-context/authorization foundation
verification work BEFORE any frontend implementation (FE-0.2+)
proceeds. FE-0.2+ is ON HOLD until this foundation verification is
complete. FE-0.1's completed architecture documentation is
retained unchanged.

All existing security restrictions below remain in force
without exception during Phase 1B.

Do not begin application development (new features, module
changes, or production-targeted work) until the project owner
explicitly approves it.

Still deferred or on hold:
- Detailed automated test-suite review (deferred until required).
- Company-centric CRM changes (remain planned, not approved scope).
- Additional business requirements (still being gathered).
- Quotation module enhancements (remain on hold).
- GitHub and cloud development (remain deferred).
- Frontend implementation (FE-0.2 and beyond) — on hold until
  Sprint 0.2E/0.2F foundation verification is complete.

No production changes are authorised.
Application functionality has not yet been verified at runtime.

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

# Project Overview

## What Testron ONE is

An internal multi-entity CRM for Testron Engineering, an industrial machinery/extrusion-systems manufacturer, intended to progressively evolve into a broader ERP. **VERIFIED** — [CLAUDE.md](../../CLAUDE.md).

Current confirmed capability (see [MODULES.md](../03-modules/MODULES.md)): lead capture and lifecycle management, a multi-step quotation wizard producing a PDF and tracking revisions, entity-scoped master data (products), a public-website enquiry intake, follow-up reminder emails, and lead-edit audit logging — all scoped across Testron's own multiple selling legal entities (`Entity` model), automatically routed by customer country.

## Current phase

Discovery and documentation only, on a recovered copy of the backend source and database schema. No application code has been run, built, or modified. See [RECOVERY_STATUS.md](../00-discovery/RECOVERY_STATUS.md) and [SESSION_HANDOVER.md](../06-planning/SESSION_HANDOVER.md) for the recovery history and session state.

## Known gap

The editable React frontend source (`apps/web`) was not recovered; only backend/shared TypeScript and a compiled frontend reference (itself not present in this workspace) exist. See [FRONTEND_RECOVERY.md](../02-architecture/FRONTEND_RECOVERY.md).

## Where things are documented

- [02-architecture](../02-architecture/): stack, monorepo layout, request pipeline, auth/entity/permission model, database schema, API reference, shared-package reference, frontend-recovery feasibility.
- [03-modules](../03-modules/): per-module functional notes.
- [04-standards](../04-standards/): business rules, security boundaries.
- [05-operations](../05-operations/): environment inventory, local setup prerequisites.
- [06-planning](../06-planning/): requirements register, deferred requirements, technical debt, decision log, backlog, session handover.

## Planned direction (not yet implemented)

A shift from lead-centric to company-centric CRM — see [REQUIREMENTS_REGISTER.md](../06-planning/REQUIREMENTS_REGISTER.md). This is a roadmap, not current functionality.

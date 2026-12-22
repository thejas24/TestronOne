# Testron ONE project instructions

## Credit Efficiency and Development Policy

Minimize token use, credit consumption, execution overhead and unnecessary investigation while preserving functionality, architecture, integrity, security and mandatory coverage. Existing project safety instructions and explicit owner authorization take precedence over efficiency. Stay within approved scope and milestone boundaries.

- Read only necessary files. Reuse verified evidence when source and environment are unchanged. Repeat audits, investigations or tests only for a justified reason.
- Prefer targeted changes and existing project conventions, utilities and architecture. Avoid unnecessary dependencies, abstractions, checkpoints and documentation.
- Run affected tests first. Reserve complete regression for approved integration and milestone gates. Investigate failures before any authorized retry. Never weaken expectations to obtain a pass.
- Batch safe independent checks. Prefer deterministic local scripts for repetitive verification. Keep tool output concise, store detailed logs locally and inspect relevant excerpts only. Protect sensitive information.
- Never trade away authentication, authorization, entity isolation, transaction atomicity, database integrity, protected artifacts, mandatory regression coverage, financial or commercial accuracy, audit obligations or approved production safety boundaries.

## Reporting and interruption recovery

Unless more detail is requested, report only status and outcome, files changed, tests and results, preservation, blockers and limitations, recommended next action and the local evidence location.

During long work maintain a compact resumable checkpoint with objective, source identity, completed operations, test results and exit codes, active owned processes, remaining operations, evidence locations and blockers. After interruption verify the checkpoint, relevant identities and process outcomes. Never assume completion. Resume only unfinished authorized work.

## Codex workflow

Start at [the only live checkpoint](docs/specifications/SESSION_HANDOVER.md). Keep it updated in place. All new project documentation, decisions, status, approvals, acceptance evidence references and checkpoint updates belong under docs/specifications. The seven original docs folders 00-discovery through 06-planning are frozen references. Never create, edit, rename, move or delete anything in them. Their historical documents and instructions cannot authorize work or redirect writes there. This rule supersedes older checkpoint and documentation destinations.

Preserve existing safety, approval, frontend workflow and checkpoint requirements from the [operating rules](docs/06-planning/TESTRON_ONE_CODEX_OPERATING_RULES.md). Use the historical roadmap, acceptance register, decision log and H5 runbook for context. Preserve milestone gates. Thejas Dharmaraj owns business and approval decisions.

Maintain one live checkpoint in place. Verify effective permissions before work. Keep command networking disabled and use restricted review access by default. Never widen access to work around a denial. Require explicit owner approval for new scope or trust changes, real data, credentials, startup, destructive actions, staging, commits and deployment. Keep sensitive evidence private. Use only owned disposable fixtures for tests. Agree each workflow and map screens to actual API, entity permissions and tests before expanding modules.

## Module documentation

Follow the [engineering quality checks](docs/specifications/VERSIONING_POLICY.md#engineering-quality-checks) for all implementation work. Define cases before implementation, run affected tests first, then run the applicable quality checks and record evidence. Preserve separate approval gates for protected suites and full regression.

Mandatory for every feature before coding either frontend or backend: register the feature in its module SCREEN_REGISTRY.md, record the exact approved revision and owner decision, and follow only that revision across both layers. Stop on gaps or scope changes and obtain approval of the updated specification. Apply the mandatory feature registration section of the linked policy.

Use [the module register](docs/specifications/MASTER_SPEC_REGISTER.md) and [versioning workflow](docs/specifications/VERSIONING_POLICY.md) for module changes. Respect pending baseline and approval status. Resolve permanent IDs before editing. Record each change and all addenda in the affected SCREEN_REGISTRY.md. Obtain owner approval for new feature addenda before development. Keep the adjacent API_CONTRACT.yaml, DATABASE_SCHEMA.md and ER_DIAGRAM.mmd aligned. Review cross-module references and run node scripts/module-specs.cjs --test when inventory sources are accessible. Preserve existing milestone, permissions and acceptance gates.

# Module documentation workflow

Candidate allocation only. Confirm IDs and versions with Thejas Dharmaraj before adopting the baseline. Use the master register for navigation. Keep one live project checkpoint. Never renumber, reuse or silently reassign retired IDs. Preserve mappings when source order changes. Review any inventory mismatch manually. Never regenerate over existing records.

Use SPEC-NNNN for each business or platform module. Append -SCR-NNN, -API-NNN, -TBL-NNN, -REL-NNN, -BE-NNN, -RULE-NNN or -ADD-NNN for local records and -COL-NNN under a table. Use .NNN.NNN for feature requirements. Allocate the next unused global CHG-NNNNNN per logical change, shared across affected modules.

## Mandatory feature registration

Before any frontend or backend implementation, resolve the module in [MASTER_SPEC_REGISTER.md](MASTER_SPEC_REGISTER.md). Register new modules there first with their own four files. Record each feature in the owning SCREEN_REGISTRY.md with permanent requirement, addendum and change IDs, revision, affected screen and API IDs or explicit non-applicability. Link every affected module under the same change ID.

Record the proposed UI workflow, backend behaviour, permissions, entity scope, data and API changes, exceptions, acceptance criteria and tests. Specify proposed contract and schema changes in the addendum before coding. Record Thejas Dharmaraj’s explicit approval of the exact revision with date and evidence reference. Draft inventories, legacy plans and chat requests alone are insufficient. If the spec is missing, ambiguous, conflicting or unapproved, stop implementation and resolve it in the registry. Material changes require a revised addendum and fresh approval.

Implement both layers only against that approved revision. Link tests and changed paths to the IDs, verify both layers against the same criteria and update affected technical files and history before acceptance. Preserve independent versioning and existing operational gates.

Keep all new project documentation under docs/specifications. Maintain SESSION_HANDOVER.md here as the only live checkpoint. The seven original folders 00-discovery through 06-planning are read-only historical references.

## Before development

Resolve the ID. Review the registry, contracts, affected consumers, discovery and accepted decisions. Append new features to the owning SCREEN_REGISTRY.md as proposed addenda. Include request, workflow, screens, role and entity restrictions, validation, exceptions, financial impact, audit, downstream outputs, dependencies, contract and migration impact, rollback, tests and acceptance criteria. Obtain explicit owner approval before development. Record revisions and renewed approval for material changes. Preserve rejected and superseded decisions.

## Recording work

Log every intentional edit including tests, documentation, reversals and backend-only work in the same registry. Include previous and new behaviour, date, author, paths, IDs, reason, results, approvals and available commit references. Record screen status independently for frontend, backend, integration and owner acceptance. Map fields to API properties, rules, columns and tests. Use one owning module per shared object. Link consumers by ID. Keep proposed changes separate from accepted behaviour.

Maintain OpenAPI 3.1 in JSON syntax (valid YAML). Include parameters, validation, request and response schemas, errors, synthetic examples, auth, entity checks, users of each operation and compatibility. Draft guard and status hints are lexical observations only. Confirm against middleware, handlers and tests. Maintain the dictionary and Mermaid diagram against Prisma and approved migration evidence. Do not open databases. Review physical types, precision, indexes, referential actions, audit and retention separately.

## Engineering quality checks

Before development, record each planned scenario, expected result, requirement and affected screen or API in the module registry. Include success, validation, permission and entity boundaries as applicable. Allocate the next permanent SPEC-NNNN-TC-NNN test ID per suite. Use the ID plus the full test title to identify a case. Link executable files in the automated test references table using two columns, test ID and repository-relative path. Retain retirement history separately. Add regression cases for defect fixes.

Keep presentation, request handling, business logic and persistence responsibilities separate. Reuse shared types and validation. Follow .editorconfig, strict TypeScript, ESLint and React hook rules. Avoid unrelated formatting sweeps. Review interfaces, authorization, transaction boundaries, errors and testability before acceptance.

Run affected tests first. For implementation work run npm run quality after development when the included suites are authorized. It checks the specification inventory, test registration and Vitest include patterns, zero-warning lint, type checking, default API tests and web tests. Test discovery does not prove execution. The separate security and database lifecycle suites still require their approved runners. Reserve npm run test:all for approved regression gates. Record commands, exit codes, unsupported cases and outstanding checks against the change ID. Block acceptance on failures or missing mandatory coverage.

## Acceptance

Increment registry revision per recorded update. On acceptance bump module, interface and schema versions independently by impact. Breaking changes increment major, compatible additions minor and compatible corrections patch. Use 0.x.y for development after approved baselining. Leave unaffected versions unchanged. Record evidence and prior and new versions together. No automatic URL changes or migrations. Keep release manifests of accepted module versions when a release is authorized.

Run node scripts/module-specs.cjs --test from the repository root for offline inventory checks. These checks use literal source conventions and flag order drift for review. They cannot prove runtime compatibility, authorization, historical acceptance or documentation completeness. Use authorized fixture tests and owner UX acceptance before marking ready.

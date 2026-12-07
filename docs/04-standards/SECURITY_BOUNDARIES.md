# Security Boundaries

## Current workspace status

PRELIMINARY SCREENING COMPLETE.
APPROVED FOR AI ACCESS BY PROJECT OWNER ON 2026-12-07.

Approval covers discovery-phase, documentation-only AI access
to this workspace, subject to all restrictions below.

## Verified screening results

- 135 selected application files matched SHA256.
- No missing or different selected source files.
- No unexpected workspace files.
- Sensitive filename matches: 0.
- Source files screened: 132.
- Embedded credential pattern findings: 4.
- Three findings classified as local development URLs.
- One finding classified as a relative SQLite path.
- No credentials identified among these four findings.
- SQL schema findings: five text defaults.
- Separate SQL schema remains outside the workspace.

Automated screening is not a comprehensive security
audit and does not guarantee absence of sensitive data.

## Prohibited access

- Production servers and databases.
- Original backup archives.
- Recovery directories outside this workspace.
- Production environment files.
- Private keys and credentials.
- Customer records and documents.
- Confidential commercial quotations.

## Known withheld risks

- Hardcoded password in database seed script.
- Password preview fixture.
- Unreviewed test credentials and fixtures.
- Customer quotation reference HTML.
- Unreviewed compiled frontend.
- Unreviewed SQL text default values.

## Prohibited execution during discovery

- Dependency installation.
- Application startup.
- Build and test execution.
- Database migrations and seeds.
- Email and reminder execution.
- Production access.
- Deployment commands.

## Data handling

Use synthetic data and reviewed schema definitions.

Never disclose actual credential values.

Never copy production customer records into
AI or development workspaces.

## AI access controls

A separate folder and gitignore are not a security
sandbox.

Before starting Claude Code:

1. Review remaining confidential source content.
2. Confirm approved files and directories.
3. Configure and verify tool permissions.
4. Restrict access to recovery and production data.
5. Do not bypass permission controls.
6. Obtain explicit project owner approval.

## Approval

Only approved Markdown documentation changes
are permitted during initial discovery.

Application development requires separate approval.

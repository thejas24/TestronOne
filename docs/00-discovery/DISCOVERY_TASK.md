# Initial Application Discovery Assignment

## Role

Act as a senior software architect, business analyst,
database architect and technical documentation specialist.

## Objective

Understand the recovered Testron ONE application and
create a reusable technical and functional knowledge base.

## Phase 1 - Architecture discovery

Document:

- Application overview
- Technology stack
- Monorepo structure
- Codebase map
- Dependency architecture
- Backend architecture
- Frontend recovery limitations
- Database models and relationships
- API endpoints
- Authentication and authorisation
- Multi-entity architecture

## Phase 2 - Functional discovery

Document the existing modules:

- Authentication
- Dashboard
- Leads
- Lead workspace
- Entities
- Products
- Quotations
- Quotation wizard
- Quotation sheets
- PDF generation
- Users
- Permissions
- Reports
- Reminders
- Audit logs
- Email notifications
- Public enquiries

## Phase 3 - Business rules

Identify existing:

- Lead lifecycle rules
- Entity routing and isolation
- User permissions
- Quotation numbering
- Quotation revision management
- Currency and tax calculations
- PDF generation rules
- Approval and release workflows
- Email and reminder behaviour
- Data validation rules

## Phase 4 - Engineering and operations

Document:

- Existing coding conventions
- Security controls
- Test architecture
- Environment variable requirements
- Deployment architecture
- Backup and recovery approach
- Known limitations
- Technical debt
- Local setup prerequisites

## Phase 5 - Planning

Create:

- Current application state
- Missing component inventory
- Risk register
- Open questions
- Recommended recovery roadmap
- Development backlog
- Architecture decision log
- Session handover

## Evidence requirements

Classify findings as:

- VERIFIED: Supported by inspected source.
- INFERRED: Suggested by available evidence.
- PLANNED: Future requirement, not implemented.
- UNKNOWN: Insufficient evidence.

Include source file paths for significant findings.

## Restrictions

Do not modify application source code.
Do not install packages.
Do not execute tests or application scripts.
Do not run database migrations or seeds.
Do not start the application.
Do not send emails.
Do not access production infrastructure.
Do not inspect files outside the approved workspace.
Do not reconstruct the frontend during discovery.

Create Markdown documentation only.

Work incrementally and avoid unnecessary duplication.

## Completion criteria

Provide:

- Documentation index
- Architecture summary
- Functional module summary
- Missing components
- Security findings
- Assumptions and open questions
- Recommended next steps

Stop and wait for project owner approval.

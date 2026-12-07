# Application Recovery Status

## Recovery completed

- Production recovery archive downloaded from GCP.
- Recovery archive SHA256 checksum verified.
- SQLite database integrity check returned OK.
- Production database backup checksum verified.
- Backend TypeScript source recovered.
- Shared TypeScript source recovered.
- Compiled frontend recovered.
- Historical frontend archives preserved.
- Automated test files recovered.
- Quotation branding assets recovered.
- 18 database tables identified.
- 18 corresponding Prisma models identified.

## Workspace verification

- Selected application files: 135.
- Identical source files: 135.
- Missing selected source files: 0.
- Different source files: 0.
- Unexpected workspace files: 0.
- Total workspace files at verification: 143.
- Starter Markdown documents: 7.

## Missing components

Original editable React frontend source under apps/web
was not located in the searched GCP directories
or inspected backup archives.

Compiled frontend files remain preserved separately.

Check original development computers, Git repositories
and other backups before attempting reconstruction.

## Withheld components

- Production SQLite database.
- Production environment files.
- Private keys and credentials.
- Original and historical backup archives.
- Database seed script.
- Customer quotation reference HTML.
- Unreviewed automated tests.
- Backend operational scripts.
- Deployment scripts.
- Compiled backend.
- Compiled frontend reference files.
- Separate SQL schema.

The Prisma schema is available for initial discovery.

## Known limitations

- Full application build has not been verified.
- Automated tests have not been executed.
- Local application has not been started.
- Root scripts reference missing apps/web.
- Local Node.js version differs from production.
- Preliminary security screening is complete.
- Comprehensive security clearance is pending.

## Recovery principle

Preserve recovered originals independently.
Develop only on approved working copies.

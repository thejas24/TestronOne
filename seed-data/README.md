# Test data snapshot

`dev.local.sqlite` is a copy of the local development database, kept in git at the owner's request (2026-12-26) so the test data travels with the code: users, companies, leads, enquiries (including 12 sample enquiries per company from `apps/api/scripts/seed-sample-enquiries.ts`), quotations and the confirmed quotation masters.

- **Synthetic data only.** No real customers. Sample emails use the `.invalid` domain.
- **It holds the user accounts** (login emails and password hashes). Keep this repository private.
- **To use it:** stop the API, copy this file to `apps/api/prisma/dev.local.sqlite` (delete any `dev.local.sqlite-wal` and `-shm` next to it), then start the API.
- **To refresh it:** stop the API (or let it be idle) and copy the database with `VACUUM INTO 'seed-data/dev.local.sqlite'`, so the write-ahead log is included. Commit the new file.
- **Hosting:** SQLite in a file needs a server with a persistent disk. On Vercel's serverless functions the file is read-only/temporary, so changes would be lost; see the session handover before moving it there.

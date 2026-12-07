# Environment Inventory

## Production environment

- Hosting: Google Cloud Platform
- Operating system: Debian 12
- Node.js: 22.23.2
- npm: 10.9.8
- Python: 3.11.2
- Reverse proxy: nginx
- Process management: systemd
- Database: SQLite
- Application architecture: npm monorepo

## Local environment

- Operating system: Windows
- Node.js: 24.18.0
- npm: 11.16.0
- Git: 2.55.0
- SQLite CLI: 3.50.6
- VS Code: 1.134.0
- Winget: 1.29.380
- Python: Not installed
- Claude Code: Not installed or not in PATH

## Technology stack

- TypeScript
- React frontend
- Express backend
- Prisma ORM
- SQLite
- Zod
- Express Session
- bcryptjs
- Puppeteer
- Nodemailer
- Node Cron
- Multer
- Vitest
- Supertest

Exact dependency versions must be verified
against package-lock.json.

## Environment variable names

- CHROMIUM_PATH
- DATABASE_URL
- ENQUIRY_NOTIFY_EMAIL_ENABLED
- ENQUIRY_SECRET
- MAIL_FROM
- NODE_ENV
- PORT
- QUOTATION_PDF_TIMEOUT_MS
- QUOTATION_PDF_WARM_ON_BOOT
- QUOTATION_RELEASE_EMAIL_ENABLED
- REMINDERS_EMAIL_ENABLED
- RUN_BOOT_MIGRATORS
- SESSION_SECRET
- SMTP_HOST
- SMTP_PASS
- SMTP_PORT
- SMTP_USER
- SUPER_ADMIN_PROMOTE_EMAILS
- TZ
- UPLOAD_ROOT
- WEB_ORIGIN

Production values must never be included.

## Development prerequisites

- Align Node.js with production before development.
- Establish an isolated development database.
- Use dummy credentials.
- Verify email and reminder disabling controls.
- Review boot migration behaviour.
- Resolve missing frontend source.
- Verify local-only network configuration.

Do not execute setup or start commands during discovery.

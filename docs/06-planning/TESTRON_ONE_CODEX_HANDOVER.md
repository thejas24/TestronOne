# TESTRON ONE — Master context and technical handover
**Snapshot:** 19 December 2026 (IST) | **Owner:** Thejas Dharmaraj
**Transfer status:** Prepared for owner/Codex adoption; not yet locally accepted.
**Latest actual task:** DB-C07C-A5, design blocker; no A5 implementation yet.
**Accepted baseline:** DB-C07B CLOSED at H5; 618/618 integrated regression.

## 1. How to use this record
This file transfers durable knowledge from the ChatGPT–Codex coordination history. It supplements, not replaces, the repository's architecture, specifications, requirements, source, runbooks, decisions and actual evidence. Earlier STOPPED reports retained in the reference archive are historical; H5 supersedes them for DB-C07B. Current work is not a repeat of that cutover. The owner remains the only person who can approve use of real credentials, real database operations, meaningful security changes, destructive operations and deployment.

Evidence labels:
- **Accepted:** milestone/owner acceptance reported in conversation, backed by local records listed in the evidence index.
- **Reported:** Codex or owner result supplied in conversation, not independently repeated here.
- **Proposed:** suggested design, product behavior, or future sequencing requiring reconciliation/approval.
- **Unknown:** not verified from current source/environment; do not guess.

The actual Windows repo was not mounted in this ChatGPT session. The attached historical reports and source inventory were directly inspected for handover preparation, but current source content, ACL state, configuration, database bytes and running services were not independently inspected here. Codex should reconcile only significant differences at adoption. Full repository history is held in the original workspace; the package deliberately does not copy it.

## 2. Business context and product vision

### Company and entities
Testron Engineering FZC LLC is a UAE business based in Ajman Free Zone. Testron has a separate manufacturing operation/entity in Bengaluru, India, referred to as Bangalore Testron Engineering. UAE may receive international customer orders and coordinate manufacturing in India. Business operates in India, UAE, KSA and serves international markets (UK/Canada also referenced). Website: www.testronengineering.com. General enquiry: enquiry@testronengineering.com.

The product is not generic retail. It sells engineered solutions:
- Co-rotating twin-screw extruders, extrusion and compounding lines, typically Ø14–97 mm with capabilities up to Ø150 mm and L/D 60 depending on application.
- Screw elements, barrels/liners, spline shafts, dies, melt pumps, filtration, and other machinery spares.
- Custom machinery, process development and R&D, maintenance/refurbishment/service and AMC.
- Requirements are technical and project-specific; avoid hard-coding one engineering configuration, price, warranty or commercial term.

Examples that motivate flexible technical forms: conventional extrusion/compounding, recycled bottle flakes, food extrusion, biodegradable compounds, spare-part fitments and service work. Ask application, material/feed form, bulk density, moisture, capacity, dimensions, configuration, material of construction, scope of supply, drawings/photos and commercial requirements as appropriate. Use the actual approved questionnaire files and engineering team's confirmation, not these examples as mandatory defaults.

### Purpose
TESTRON ONE should be the internal operational system from first sales enquiry to fulfilled order and collection, replacing disconnected spreadsheets, email tracking and manual document creation. It must preserve traceability between company/contact, enquiry, lead/qualification, technical requirement, opportunity/quotation, quotation revisions, order, invoices/payments, operational execution and audit history.

Target lifecycle (product intent; validate current implementation against actual requirements):
1. Enquiry intake (manual, website, controlled bulk import) with entity routing and duplicate handling.
2. Company/customer master, contacts/addresses/facilities, tax and compliance data, requirements/drawing/document uploads.
3. Lead/qualification, requirement type, questionnaire mapping, technical review, ownership, status, follow-up/reminders, history, Kanban/list and reporting.
4. Opportunity/quotation readiness, budgeting and technical/commercial details; approved handoff to quotation. A standalone Opportunity table is not in the current pristine manifest; determine the actual model before proposing one.
5. Entity-specific quotations, itemized technical and commercial data, PDF, editable templates, revisions and revision reason, approval/release and outcome.
6. Won/accepted quotation to customer/order, payment schedule, invoice/receipt and collections.
7. Inventory, product master, BOM, costing and procurement/manufacturing or outsourcing execution; track material, wastage, costs and margin; service and business/management reporting.

Roles in original business vision: Admin, Sales, Operations, Finance, Viewer. Actual current schema/roles/grants are authoritative. Bootstrap role is `super_admin`, not an invented alternative. Enforce role/module permissions AND selling-entity scope server-side, not only in frontend. Public website intake must not leak or accept unauthorized entity context. Dual India/UAE grants for initial administrator are an intentional bootstrap case, not default user access.

### Commercial and document behavior
Entity controls branding, legal details, payment/delivery/warranty/terms, taxation, numbering and base currency. Customer orders may have other transaction currencies. INR/AED are base currencies for India/UAE, not a ban on commercial quotation in USD; USD is specifically excluded from initialized *base entity currency* values. Do not mix entity-specific statutory/commercial text or infer legal/tax rates from historical deals. Owner supplies company setup values and approves commercial templates before use; pristine config deliberately leaves them blank. Historical customer-specific payment splits, warranties and delivery windows are examples, never blanket defaults. India business preference: no credit business/100% before commissioning unless explicitly stated; confirm exact applicable terms with owner. UAE terms can differ.

Quotation design requested by owner: use original Testron quote `TE-QTN-20261113-02 (1).pdf` and `350 KG OUT PUT_125104.pdf` as design references, allow dynamic pages 1–7 (two additional blank repeating table pages analogous to pages 1–5 of reference), support New Machinery/Custom Machinery, Spares, Service; entity-specific terms and other content editable at entity level, revisions with reason, multi-currency, PDF generation. Those files are not bundled here; retrieve owner-controlled source references when quotation work is approved. Do not treat previous customer-specific quote as fixed pricing. Preserve immutable released revision snapshots and auditable changes in line with existing rules.

Invoice/payment: schedule from approved payment terms; track partial payments, receipts and balances, reconcile currency and exact monetary rounding; existing shared money/tax utilities should be used. Future inventory/BOM/costing: product master, material components and process costs, internal vs outsource, expected vs actual, wastage, margins and reporting; example 30% markup is not a global default. Separate markup from gross margin. These are target requirements, not claims of completed code.

## 3. Development philosophy and priority
Owner explicitly asked to stop building architecture in isolation and develop frontend workflows **one at a time** before expanding to Quotation and Business modules. After the current checklist is finished, start CRM-FLOW-01 (lead creation through quotation readiness). First prove the actual backend capabilities against business actions; then agree the corresponding UI and build missing pieces, not a broad architecture rewrite. The frontend should be an operational CRM, with usable entity context, keyboard-friendly work, practical lists/forms/detail pages, actionable validation, errors, empty/loading states and responsive layouts. Use existing design system, shell, navigation and prototypes as visual consistency references.

Order: complete current DB-C07C safety/initial admin and approved startup/checkpoint work first; then CRM-FLOW-01; after its owner acceptance, proceed to quotation module; then broader Business workflow. Reconcile exact later milestone codes/order from MASTER_DEVELOPMENT_ROADMAP rather than inventing gates. The golden rule (see operating rules) applies permanently. Do not let a security improvement become endless micro-approval or repeated tests when existing evidence is still applicable.

## 4. Workspace and architecture map
Primary workspace: `E:\Testron-ONE-Workspace`. Last owner-reported Git branch `master`, HEAD `cd347750e2208dffef63be7d69dc22561fa215ac`. After cleanup, 44 modified tracked + 152 untracked (196 pending paths, 0 staged); final H5 earlier count was 195, later local .codex config accounts for reported +1. Source inventory 446 paths (tracked and nonignored untracked); this is an inventory, not a transfer allowlist. The source-only alternative `E:\Testron-ONE-Development` was reported empty and transfer was stopped (no authorized manifest or copy). Continue original workspace under accepted least privilege unless owner chooses otherwise.

Stack, existing source inventory:
| Area | Location / technology |
|---|---|
| Monorepo | Root npm package and lockfile; apps/api, apps/web, packages/shared |
| Frontend | React/TypeScript/Vite, Tailwind and shadcn-style UI/design system; existing app shell/navigation/entity selection; operational pages and prototypes |
| API | Node/TypeScript/Express with Prisma SQLite; API route registration and middleware; auth, sessions, grants, entity guards, upload controls |
| Schema | apps/api/prisma/schema.prisma and authoritative generated/assembled SQL under apps/api/prisma/sql |
| Shared | packages/shared/src/money.ts, tax.ts, navIa.ts, quotationExpiry.ts, quotationSheetCatalog.ts, quotationWizardSteps.ts, quotationHeadingOverrides.ts |
| Tests | apps/api/security-tests, backend regression scripts, Vitest and frontend tests under apps/web |
| Local environment | Windows, VS Code Codex, PowerShell and Git Bash; MXC restricted permission profiles |
| Deployment | Earlier GCP Debian 12 e2-micro VM, nginx, SQLite, CRM subdomain/DNS and backups; current production status not established by this handover |

Reported H3-era versions: Node 24.18.0, npm 11.16.0, TypeScript 5.9.3, Prisma 6.19.3, Vitest 4.1.11, SQLite 3.50.6, Vite 7.3.8, Git Bash 5.3.15, tsx 4.23.12. Treat as historical environment values, not a reason to upgrade or re-install; only verify current versions when material.

### Code map (inventory evidence, not feature acceptance)
- `apps/api/src/routes/`: auth, dashboard, entities, leads, leadWorkspace, permissions, products, publicEnquiries, quotations, quotationSheets, reminders, reports, users.
- `apps/api/src/lib/`: entity, entityRouting, entityConfiguration, userPermissions, leadAccess, mutationAuthorization, staleActorAuthorization, sessionStore, sessionUser, lastAdmin, invalidateUserSessions; publicEnquiry/publicUser; leadImport/leadDuplicates/leadStatus/leadNumber/leadOwnerReassign/leadWebsite, toLead, followUp, uploads, documents, editAudit, dashboardStats, leadReports, pipelineValue; quotation/draft/wizard/layout/sheet save/change/revision/release helpers, generateQuotationPdf and quotationPdf subfolder; money/tax shared utilities.
- Security/environment: environmentRegistryAccess.ts, databasePathGuard.ts, devScriptDatabaseGuard.ts, startupHostGuard.ts, startupDatabaseGate.ts, staticEnvironmentAuthorization.ts, validatedEnvironment.ts, testRunEnvironment.ts, sqliteSidecar.ts; prisma.ts, configurationInitializer.ts, masterData.ts, numberingEngine.ts, administratorProvisioning.ts and schemaFingerprint.ts.
- `apps/api/prisma/environmentRegistry.cjs` central registry; `apps/api/prisma/sql/initial_create.sql`, generate/assemble/verify_initial_create_sql.sh, create_database.sh, crm_p0_db_initial_constraints.sql, numbering_allocation_immutability.sql, schemaFingerprint.ts. Preserve custom integrity constraints not represented fully by Prisma. Never regenerate destructively over accepted live DB.
- `apps/api/scripts/`: create-static-schema.cjs, initialize-static-configuration.cjs, verify-static-configuration.cjs, provision-administrator.cjs, run-backend-regression.cjs, run-dbc07b-test.cjs, fixture/owned run helpers (lib/dbc07bFixture.cjs, runOwnedEnvironment.cjs, runSuiteWithOwnedEnvironment.cjs, exclusiveRecreateLock.cjs). Legacy recreate commands guarded/retired; do not revive. Inspect package script definitions before execution.
- Frontend inventory includes pages login, forgot-password, change-password, profile, dashboard, coming-soon, dev-design-system and dev-design-vision with tests for various pages. Also shell and navigation components, prototypes for workspaces/interaction/dashboard/login. Verify real live route and data wiring; do not assume screens for all backend modules already exist.
- The old repo includes legacy migrations and legacy quotation implementations. Their existence is not approval to run against DEV-CRM-LOCAL.

### Architecture decisions to protect
- Explicit selling entity chosen and authorized; no fallback to another entity. API scope/record lookups, writes, exports, upload/download and audit trail must preserve entity isolation. Enforce current actor grants, stale/revoked authorization checks, authentication and session invalidation.
- Use validated environment registry and canonical path/identity binding. Separate ordinary read/write/initialize/cleanup permissions from specific authorized operations, including startup, schema creation, configuration initialization, read-only and administrator provisioning.
- Validate actual database writer connection identity, foreign keys, schema and target, not just a preliminary probe. Reject aliases, symlinks, junction substitutions and escaping ancestors. Protect the upload root. Fixtures have ownership, exclusive locks and cleanup constraints; never delete unknown/preexisting objects.
- Use atomic transactions for privileged and financial operations; real rollback must be tested after writes. Never turn a missing configuration precondition rejection into claimed rollback evidence.
- Use immutable numbering allocation, exact decimal/minor-unit money logic and revision/audit behavior as defined in existing code; retain custom SQL constraints. Confirm source/schema agreement with independent schema fingerprint tooling.
- No real DB path used for test runs. Production deployment, transport/auth, data retention, backup/restore and security posture need separate acceptance; local Windows residual-risk decisions do not authorize production use.

## 5. Accepted DB-C07B milestones and real environment

### Timeline and why it matters
| Checkpoint | Status / meaning |
|---|---|
| DB-A, DB-B, DB-C00–C06 | Earlier security/database foundations implemented and covered by accepted integrated baseline. Detailed phase-level requirements and acceptance in local completion reports/status register. Do not invent per-feature completeness. |
| Initial DB-C07B | Cutover created permanent DB/upload root, locked down config, retired legacy write. Stopped at Step 15 because Bash verify-only was incorrectly tied to schema-create authorization. A–D original corrections included real writer re-verification, ownership-after-lock, genuine read-only all-table checks, failure runbook. |
| H1 | Read-only independent audit; separated Bash issue, fixture safety and exact config verification. |
| H2-A | Corrected central readonly-authorized paths/CLI Bash verify-only mechanism independently of schema creation. |
| H2-B1 | Fixture ownership, exclusive lock, worker lifecycle and cleanup tightened; 27/27 focused, including authorization/ownership coverage. |
| H2-B2 | Exact configuration manifest and comprehensive zero-business-table verification; 49/49 focused. |
| H2-C | Authoritative continuation runbook, governance reconciliation and Git classification. |
| H3, H3-A/B | Integrated failure diagnostics; proven timing/coverage issues, corrected true rollback test and alias/cleanup protection. Earlier failure reports no longer block DB-C07B. |
| H3-R/R1/R2/R3/R4 | Interrupted recovery preserved 614/617; C2 timeout 45s to 60s after data; test-only forced process tree termination added; Windows Developer Mode enabled by owner, both symlink tests passed. Cumulative 618/618, but integrated acceptance still required. |
| H3-FINAL, D1–D4 | Six then one setup timeout failures; diagnose fixture prep vs functionality, separate setup budgets, avoid blanket timeout increases. D4 full integrated final PASS, 618/618 (518 backend +100 frontend), exit 0, duration 420.30s, no auto retries. |
| H4-PRE / H4-EXEC / R1 | Read-only real verification window. Initially stopped due frontend PID on 5174; gracefully stopped identified service; ports 5174/3001 inactive. Config and independent schema commands exit 0, exact manifest/fingerprint/integrity/foreign keys/custom constraints. Temp authorization closed, exact registry bytes restored. |
| H5 | Formal **DB-C07B CLOSED ACCEPTED**; runbook, roadmap, status, session handover, decisions and AGENTS.md updated. No admin, startup or Git commit at H5. |

Final accepted evidence: `E:\Testron-H3FINAL-D4-VVrewF\`, `E:\Testron-H4-R1-stOwqp\`; local planning documents updated at H5. Historical reports in package are auxiliary, not substitutes for final accepted checkpoint.

Integrated test accounting (reported): security 180; DB-B 58; DB-C00 18; C01 24; C02 19; C03 24; C04 65; C05 68; C06 16; C07B 19 Vitest +27 standalone (17 ownership+10 verification authorization) = backend 518; frontend 100 = 618. Count by distinct scenario, not number of invocations or repeated focused runs. Mandatory protections passed: symlink substitutions and ancestor rejection, Windows junction, concurrent isolated runs, child failure isolation, forced tree termination with zero outstanding child, genuine transactional rollback, exact initialization verification. Project/test TypeScript, builds and independent SQL verified; relevant unchanged evidence reused at final gate.

Test reliability decisions: C2 deadline 60,000 ms with overlap and child outcomes checked; forced termination existing 10-second grace verified (10.228 seconds). DB-C04 dual fixture setup 24s separate from original 15s functional and bounded cleanup; C05/C06 fixture prep 12s, functional 5s, cleanup 3s. D3 extended to all 12 remaining affected C05 cases; D4 three C06.3 cases; assertions preserved. Do not inflate timeouts automatically. H3-R symlink unsupported was resolved by Developer Mode. Rollback induced genuine post-write transactional failure (P2002) and checked no residual user/access/audit.

### Real state at H4/H5 and subsequent reported preservation
- `DEV-CRM-LOCAL` canonical DB `E:\Testron-ONE-Workspace\apps\api\prisma\crm.dev.local.sqlite`; 516,096 bytes; pristine SHA-256 `ECC13AC579E0DE0DE62D6CF75343038C49331575900614DA74C93F3C93ACFF96`. Owner independently printed same hash after cleanup. No permanent DB sidecars, dedicated `apps/api/uploads-crm-dev` empty and unchanged.
- Schema fingerprint `43969ddac92746e3bf7cee4c0780a87c399bb8632a266d715095a91b0a24da33` exact authoritative reference.
- All permanent ordinary permissions and specific operation flags closed, including schemaCreate, configuration initialization, administratorProvisioning, startup, readOnly and backup (consult actual registry for names); diskSchemaCreateAuthorized false. No ordinary write or read fallback. Registry authorization is separate from OS ACL and MXC restrictions.
- `A-LEGACY-ACTIVE` `dev.local.sqlite` preserved, legacy sidecars preserved; writable access retired, ordinary read reported true, initialize/cleanup false. Do not restore writable legacy or allow fallback.
- H4 both verification commands executed from apps/api under bounded readOnly operation then closed: PowerShell `npm.cmd run static:verify-config -- --environment DEV-CRM-LOCAL`; Git Bash `bash prisma/sql/create_database.sh --verify-only "$(pwd -W)/prisma/crm.dev.local.sqlite"`. Both exit 0. Do not rerun against real target without separate read-only authorization; pristine verifier intentionally rejects legitimate post-provision/owner configuration.
- Protected identities accepted 86/86: 17 original protected artifacts (including DBs/sidecars/backup evidence/local launch settings), 10 H2 implementation identities, 59 historical evidence files; no claim that all historical worktree bytes are still identical after owner cleanup.
- Permanent initial administrator accounts = 0. No real credentials created, no application launch against permanent target. Last verified related listeners stopped (5174 and 3001); later live state not independently known.

### Authoritative pristine initialization manifest
36 application tables; 7 configuration tables; exactly 24 records; 29 empty tables. SQLite internal bookkeeping excluded.
| Table | Count | Data |
|---|---:|---|
| Entity | 2 | india / uae |
| EntityConfiguration | 2 | one per entity |
| EntityConfigurationAuditLog | 2 | system initialization |
| RequirementCategory | 3 | New Machinery, Spares, Service |
| RequirementSubcategory | 2 | Custom Machinery; Process Development and R&D, both under New Machinery |
| QuestionnaireMapping | 5 | TE-QF-001–005 |
| NumberingConfiguration | 8 | four per entity |

| Field | India | UAE |
|---|---|---|
| code | india | uae |
| displayName | Testron India | Testron UAE |
| active | yes | yes |
| baseCurrency | INR | AED |
| timezone | Asia/Kolkata | Asia/Dubai |
| namespace | TE-IN | TE-UAE |
| fallback | no | no |

Both owner-supplied fields initially empty: legalName, address, tradeLicense, trn, website, email, phone, standardTermsText, bankDetailsText; trnLabel = TRN. EntityConfiguration financialYearStartMonth=null; defaultPaymentTerms/defaultDeliveryTerms/defaultWarrantyTerms/documentBrandingTemplateRef empty; extendedSettingsVersion=1, extendedSettingsJson=null, ownerConfiguredAt=null, version=1. System audit editedBy=0, editKind=system-initialization, JSON exactly logical baseCurrency and timezone values; semantic key ordering acceptable, duplicate keys, invalid/missing/extra values rejected. Generated positive IDs and valid times need not be fixed.

Taxonomy and questionnaire mappings (all active; order shown):
| Category code | Sort | Subcategory |
|---|---:|---|
| new_machinery | 1 | custom_machinery (1), process_development_rd (2) |
| spares | 2 | none |
| service | 3 | none |

| Code | Exact title | Category / subcategory |
|---|---|---|
| TE-QF-001 | New Machinery and Extrusion Line Requirements | new_machinery |
| TE-QF-002 | Twin Screw Extruder Spare Parts Requirements | spares |
| TE-QF-003 | Custom Machinery Requirements | new_machinery / custom_machinery |
| TE-QF-004 | Service, Maintenance and Refurbishment Requirements | service |
| TE-QF-005 | Process Development and R&D Requirements | new_machinery / process_development_rd |

Numbering: each of company/CMP, enquiry/ENQ, opportunity/OPP, sales_order/SO has prefix TE-IN- or TE-UAE- followed by type and hyphen e.g. TE-IN-CMP-. Suffix empty, padding 6, period none, reset never, version 1, active yes, createdBy 0. No allocations/sequence state. Quotation/invoice number rules are separate future owner-approved design; do not repurpose initialized rules.

Exactly 29 empty tables: Session, User, UserEntityAccess, UserModuleGrant, AdministratorProvisioningAuditLog, NumberingAllocation, NumberingSequenceState, NumberSequence, EntityCountry, MasterList, Company, CompanyAddress, CompanyFacility, CompanyContact, CompanyTaxRegistration, CompanyComplianceDocument, CompanyAuditLog, Enquiry, Lead, LeadOpen, Activity, LeadDocument, EditAuditLog, Product, Quotation, QuotationLineItem, QuotationRevisionSnapshot, QuotationWizardLayout, ReminderDigestSend. See H2-B2 reference for verifier details and all authoritative field definitions. This is a point-in-time pristine expected record; never require business tables to stay empty after authorized operational usage.

## 6. DB-C07C — initial administrator: current work, not accepted

### Why the gate exists
Initial plan for private interactive owner provisioning was stopped at preflight: the STATIC framework only checked registry flags/target. It could not independently enforce a process-bound expiring one-time authorization. A recovery watcher alone isn't owner authentication. The task is to provide safe local bootstrap without enabling broad persistent administratorProvisioning authorization.

### A1–A4 accepted architecture and limits
- A1 recommended single-use process-bound lease integrated in existing STATIC framework, not a parallel uncontrolled authorization bypass.
- A2 established no trusted issuer within the five files; disposable run ownership does not independently authenticate real owner.
- A3 owner accepted Windows-authenticated owner authorization plus STATIC. The threat model: protect against accidental execution, unauthorized local accounts, wrong operation/env/target, wrong process, process reuse, expired grant, replay, concurrency and interruption. **Malicious processes under the same trusted Windows account** are an explicitly accepted residual risk for local development only; not an exception for other local users or production. Privileged OS compromise not established as protected. Separate protected principal required if same-account malware must later be resisted.
- A4 approved disposable tests demonstrated Windows authenticated identity, process identity & lifetime, incorrect identity rejection, monotonic expiry, single-use/replay/concurrent rejection and abnormal resource release; registry unchanged. Existing hidden password handling and STATIC are available, combined authorization/provisioning flow still untested.
- Distinguish OS guarantees (identity/process/access control) from application controls (approved lease issue/consume, bounded expiry, env/operation/path binding, validation checkpoints). Current SID alone is not proof of independent owner approval. PID alone is not safe against process reuse. Trusted SID mapping/enrollment must come from owner-approved independent context, not self-declared CLI input.

### A4 filesystem/sandbox decisions
Workspace originally inherited broad Authenticated Users Modify and Users read/execute from E:\. Owner approved project-only correction in A4.2: restrict workspace inheritance, preserve owner/SYSTEM/Administrators full control and explicitly approved development identities, no drive-level changes. Parent deletion protection examined. Backup ACL/ownership at `C:\Users\User Pc\Testron-ACL-a9419c60b1514af5b51245d266991218\`; recovery tested in disposable fixture; 39,876 current objects checked, three junctions verified; 86 protected identities and DB hash preserved. Codex elevated sandbox introduced automatic CodexSandboxUsers inherited read including DB, so manual removal alone insufficient. Do not restore elevated broad read permissions. A4 temp directory later removed under explicit approval.

A4.4 disposable MXC validation: reported Windows 26H2 26300.10251, Codex CLI 0.177.4, two launches, authorized dev reads pass, sensitive reads/writes blocked, unauthorized dev writes blocked, ACL unchanged. A4.5 trusted only original project in user config, installed project-scoped restricted profile, corrected diagnostic false negative (cmd TYPE vs direct read) in A4.5-R2: two bundled VS Code app-server validations, seven authorized file reads, sensitive probes blocked, networking disabled, ACLs unchanged. A4 accepted within tested scope; original report did not independently exercise every live editor interaction. Later A5 session owner/Codex confirmed five-file write profile active. Never broaden to all drives or allow actual DB access to run development tests.

### A5 permission setup and current actual blocker
Project config `.codex/config.toml` uses named profiles `testron-review` (default read-only) and `testron-a5` (restricted implementation). Both use MXC, disabled command networking. User config `$HOME\.codex\config.toml` has trusted project entry for E:\Testron-ONE-Workspace. Prior errors included inactive or undefined default profile, writing permission keys under network table, and running session remaining :read-only despite file config. Use supported profile selection in a fresh session; confirm effective permissions, not just TOML text. Existing final config is authoritative; this is not a replacement config file.

Original owner-approved five **write** paths (all relative to workspace):
1. apps/api/src/lib/staticEnvironmentAuthorization.ts
2. apps/api/src/lib/administratorProvisioning.ts
3. apps/api/scripts/provision-administrator.cjs
4. apps/api/security-tests/dbC06/dbC06AdministratorProvisioning.test.ts
5. apps/api/security-tests/dbC07b/dbC07bStaticAuthorization.test.ts

Reads: AGENTS.md and apps/api/prisma/environmentRegistry.cjs; direct dependency resolution 17 unique dependency paths (including already authorized source/registry entries), then narrow transitive runtime reads. Known dependency files: apps/api/src/lib/{environmentRegistryAccess,databasePathGuard,testRunEnvironment,startupDatabaseGate,schemaFingerprint,configurationInitializer,prisma}.ts; apps/api/scripts/lib/runOwnedEnvironment.cjs; apps/api/security-tests/setup/testApp.ts; direct package entries @prisma/client/default.js, bcryptjs/umd/index.js, zod/index.cjs, vitest/index.cjs, supertest/index.js. Runtime requires transitive package resolution, verified in disposable smoke after profile corrections (node_modules read-only was proposed/used; actual current profile and safe target of internal junctions must govern). Existing dbc07bFixture.cjs read for fixture ownership. Scratch `E:\Testron-A5-Scratch` is the approved isolated writable fixture directory. No real DB/credential/uploads/backups read or write. Do not curate endless file-by-file permission retries where a verified read-only dependency closure can safely be authorized.

A5-PRE disposable five-file writes/unauthorized sibling writes denied, readonly deps, scratch execution, sensitive exclusions, networking and recovery validated. PRE-R1 resolved 17/17 direct dependencies. Local runtime blockers (Prisma entry, bcrypt/zod entry, supertest methods) resolved; most recent report says runtime load PASS, disposable Prisma/SQLite PASS, Vitest smoke 1/1 PASS, DB-C07B fixture ownership and cleanup PASS. No actual A5 implementation or focused acceptance tests.

Latest report stopped for two reasons:
1. **Security:** no trusted Windows owner SID mapping or independent per-execution approval mechanism in authorized source. CLI self-authorization is unacceptable.
2. **Runtime:** three production-equivalent inputs initially denied: `apps/api/src/lib/masterData.ts`, `apps/api/src/lib/numberingEngine.ts`, `apps/api/prisma/sql/initial_create.sql`. Owner reports updated config to grant reads. Effective new reads not yet verified in a fresh session. Check only as part of approved next task; do not repeat prior smoke/dependency audits absent specific changes.

Latest evidence: `E:\Testron-A5-Scratch\runtime-jxdy5V\checkpoint.json`. A5 source changes 0/5, authorization controls not implemented, mandatory focused tests 0, A6 not ready. No real DB operations or registry authorization changes.

### Next action: A5-D1 design and acceptance (before implementation)
Finalize the simplest independently authenticated Windows owner-approval contract using accepted local threat model. This is a real unresolved design decision, not a request for another broad audit. Compare feasible alternatives in the existing STATIC system; reuse tested Windows process handle/lifetime, owned-run and independent clock/locking concepts. Decide where trusted owner identity is established and how explicit owner approval originates outside provisioning process; use an owner-controlled protected trust anchor, not dynamically trust current executing user. No permanent signing infrastructure, new service or dependency unless separately justified/approved. An owner-issued capability or protected operator mechanism can be considered only if issuance, storage, expiry and consumption are verifiably independent of the provisioning CLI within the accepted trust model.

Must establish:
- Exact approved environment DEV-CRM-LOCAL, operation administratorProvisioning, canonical DB identity, unique grant, intended process identity/creation time/lifetime; trusted owner identity independently enrolled.
- Short bounded monotonic lifetime enforced independently of CLI self-declaration, atomic single use, concurrent/replay refusal and fail closed if identity/target/expiry cannot be established.
- Authorization recheck before collecting credentials, before transactional writes and before commit; fail closed on interruption, cancellation, exception or expiry. Roll back on failure, ensure resource ownership and safe cleanup, no automatic retry of uncertain real outcome.
- Keep persistent registry flags closed; no new generic override. Preserve all STATIC guards, writer-connection verification, transaction atomicity and private interactive secret handling.
- Explain OS-enforced vs application-level guarantees, residual risk and production distinction.
- Identify exact file/storage scope. If separate protected issuer/enrollment file/helper or external mechanism is needed beyond five files, stop and request *one* explicit owner decision on minimal additional scope. Do not manufacture trust by asserting current account is owner. Record approved contract in existing decision log.

After owner approves design, implement only authorized scope and run affected tests against exclusively owned fixtures first (no real provisioning). Mandatory coverage: independently authorized positive path, wrong process/creation identity, incorrect SID/environment/operation/database, absent/expired grant, replay, parallel consumption, abnormal interruption and cleanup, revalidation before prompt/write/commit, rollback after writes, credential confidentiality, persistent registry remains closed, preserve existing STATIC and negative tests. Test clocks/expiry robustly; no secret printouts. Ensure genuine production-equivalent code path used in disposable tests, not only mocks. Keep regression inventory 618 existing + newly declared scenarios. A6 integrated regression once at approved gate (reuse unchanged evidence appropriately, report any excluded or failed tests honestly). Only after accepted implementation and integrated evidence may real provisioning be considered.

### Real DB-C07C execution — NOT authorized by this document
Requires new owner approval, accepted independent authorization mechanism, bounded operation/recovery plan, current database preservation/isolation and service stop confirmed, closed permissions before and after, no conflicting handles, exact target. Owner privately enters display name (1–255), valid unique email (<=255) and password twice hidden locally (existing minimum eight, stronger password recommended); explicit confirmation of privileges. Proposed CLI, only when approved:
```powershell
cd E:\Testron-ONE-Workspace\apps\api
npm.cmd run provision:admin -- --environment DEV-CRM-LOCAL
```
Never request credentials in chat or run the real command in a recorded agent terminal. Expected result: 1 active super_admin, 2 entity-access rows India/UAE, 0 module grants, 1 bootstrap audit record, original 24 config rows unchanged, no unrelated business rows. Independent post-provision read-only verification needs separate explicit permission; use appropriate post-provision verifier, not pristine zero-user check. Record new DB checksum only after accepted operation, verify authorization closure. On uncertain failure stop, preserve, investigate without automatic retry/recreate. Startup and application smoke are separately gated; no production changes authorized.

## 7. Git, evidence and credit preservation
- H5 left 44 modified/151 untracked/0 staged, later 44/152. All pending work is meaningful until classified; no blanket reset, clean, staging or commit. Source-only transfer was not performed. Check actual current Git identity and pending summary minimally at adoption under permitted read access. Do not infer changed-path count equals changed content.
- H2-C checkpoint classified historical 191 paths into implementation, DB/registry, tests, docs, historical evidence, generated SQL, local launches and potential sensitive repro. Preserve `.claude/launch.json` locally; `apps/api/repro_env.json` exclude pending separate sensitive review; local `.codex` user/project settings may be local-only, review contents without exposing credentials; databases, sidecars, uploads, backups, ACL exports, sensitive reproduction data not committed. Historical archives require separate review. Preserve generated SQL with its source and verified constraints.
- Proposed Git consolidation after foundation/security acceptance (actual order owner/roadmap governs): organize coherent documentation, database/security source plus tools/schema, application changes/dependencies, tests, selectively approved sanitized evidence. Review exact staged diff and dependencies; do not make a commit for every minute of work. Obtain explicit approval for staging/commit. Never push/deploy without authorization.
- Owner cleanup approved 20 historical dependency/cache dirs (7 npm-cache, 13 node_modules) only. Verified all absent and no missing junction destinations; no evidence root deletion. This avoids large duplicate dependency trees. Historic tree aggregates may no longer match due to this authorized cleanup; preserved essential logs and checkpoint identities, no claim all byte identities of entire directories reverified. Reuse evidence and read exact logs when necessary.
- Evidence should remain private locally, minimal logs with exit/status counts, hashes and owned artifacts. Store compact resumable checkpoint, not massive copies. Delete only verified owned disposable artifacts after acceptance and authorization; do not remove historical evidence to save credits.

## 8. What is finished vs pending
| Area | Status | Next action |
|---|---|---|
| Core DB/entity security foundation DB-A/B/C00–C06 | Accepted test baseline, detailed per-phase docs local | Reuse; only changed/affected verification for new work |
| DB-C07B creation & verification | CLOSED ACCEPTED H5, 618/618 | Do not reopen; preserve pristine DB until real approved change |
| Windows trust/ACL/MXC A1–A4 | Accepted within validated local scope | Maintain restricted profile and residual-risk boundary |
| DB-C07C-A5 disposable setup | Runtime and smoke pass reported; three read inputs newly configured | Confirm exact new inputs only as needed |
| DB-C07C A5 independent owner mechanism | NOT IMPLEMENTED; design blocker | A5-D1 independent trust and approval contract; owner acceptance; narrow code/tests |
| A6 integration | Pending | Accepted A5 + affected tests, integrated regression with new cases |
| Initial real admin and post-verification | Pending, no credentials, no account | Separate bounded explicit owner approval after A6 |
| Local authorized startup/login and UI smoke | Pending | Separately gated after provisioning; verify actual behavior and access |
| Git consolidation | Pending | Owner-reviewed scoped commits, sensitive exclusions |
| CRM-FLOW-01 | Deferred owner priority | Start after agreed current checklist; map actual UX/backend, build end-to-end slice |
| Quotation, Business, inventory/costing, manufacturing and finance | Existing pieces/target requirements, not accepted as end-to-end | Sequential owner-approved workflows after CRM-FLOW-01 |
| Production | Current operational state not verified | No deployment or migration assumed; separate production security/release gate |

## 9. CRM-FLOW-01 — next product milestone after foundation
This is proposed planning detail to guide the owner-approved next phase, not an instruction to start today.

1. **Create lead:** User enters from selected entity. Manual, website and bulk routes as supported. Determine actual required fields and roles, defaulting rules, source attribution, duplicate resolution, linking existing vs new company/contact, entity routing and audit changes. No accidental creation in another entity; surface validation.
2. **Requirement capture:** Category/subcategory/questionnaire auto-mapping per approved taxonomy. Capture received form, technical details, attachments and engineering owner. Support the real intake paths and status labels. Show lost/unqualified alternatives clearly.
3. **Lead workbench:** Owner, statuses, next action, follow-up date, activity log, internal notes and permitted attachments; filters, search, list/Kanban, details. Change history and entity access restrictions. Avoid duplicate data entry or absolute reliance on a single view.
4. **Qualification and quotation readiness:** Company/contact and engineering requirements enough to prepare quote, status/technical review signoff if approved; screen displays missing required information and next actions. Verify actual lead-to-quotation API relationships and transition rules. Decide whether opportunity is separate only after checking existing data model and owner's needs.
5. **Acceptance:** Trace each user action to actual endpoint, entity authorization, transactions, schema and tests. Use synthetic demos across India/UAE and relevant roles, duplicate/invalid/unauthorized attempts, file validation, status transitions, follow-up, audit and persistence. Owner reviews actual screens and usability. Full end-to-end success through readiness, not necessarily quotation release. Keep evidence concise and record any gaps with owner-approved priorities.
6. **Then quotation:** Bring in entity-specific document templates and two original PDFs, validate actual wizard/PDF logic against design; revisions, price/money and approval/release; only then business and downstream modules.

Before UI changes, create a compact screen → user action → role/entity → API/model → expected validation/state/output → test matrix. Classify each as already working / partial / missing / not applicable based on evidence. Agree screen layouts and acceptance criteria with Thejas. Work a vertical slice at a time; do not speculatively add new backend entities or screens beyond the workflow.

## 10. Repository knowledge map and living documentation
Use exact local paths (verified names in the 446-path historical inventory). See existing DOCUMENTATION_INDEX for complete map.
- Business: docs/01-project/PROJECT_OVERVIEW.md; docs/04-standards/BUSINESS_RULES.md; docs/03-modules/MODULES.md, FUTURE_MODULES.md, ENTITY_MANAGEMENT.md, PUBLIC_ENQUIRIES.md.
- Architecture: docs/02-architecture/ARCHITECTURE.md, CRM_TARGET_ARCHITECTURE.md, API_REFERENCE.md, DATABASE_SCHEMA.md, SHARED_PACKAGE.md, FRONTEND_ARCHITECTURE_PLAN.md, FRONTEND_PARALLEL_DEV.md, FRONTEND_RECOVERY.md.
- Security and UI: docs/04-standards/ENTITY_SECURITY_FOUNDATION.md, ENTITY_SECURITY_MODEL.md, SECURITY_BOUNDARIES.md, FRONTEND_DESIGN_SYSTEM_STANDARD.md.
- Operations: docs/05-operations/DATABASE_INITIALIZATION_STRATEGY.md, ENVIRONMENT_INVENTORY.md, LOCAL_SETUP.md.
- Planning: docs/06-planning/MASTER_DEVELOPMENT_ROADMAP.md, IMPLEMENTATION_STATUS_REGISTER.md, SESSION_HANDOVER.md, DECISION_LOG.md, DOCUMENTATION_INDEX.md, REQUIREMENTS_REGISTER.md, REQUIREMENTS_TRACEABILITY_MATRIX.md, PHASE_ACCEPTANCE_MATRIX.md, ENTITY_ISOLATION_TEST_MATRIX.md, P0_RISK_REGISTER.md, DEFERRED_REQUIREMENTS.md, TECHNICAL_DEBT.md, BACKLOG.md, MANUAL_BROWSER_ACCEPTANCE_CHECKLIST.md, FE_0_3A_MANUAL_ACCEPTANCE_CHECKLIST.md, FE_DS_2B_CARRY_FORWARD_FINDINGS.md.
- DB-C07B acceptance: DB_C07B_H2C_RUNBOOK.md, DB_C07B_H2C_CHECKPOINT_INVENTORY.md; earlier CRM_P0_DB_A/B/C00 and CRM_P0_SEC completion/review reports, DB_C02_STORAGE_INVENTORY.md. These contain fine-grained details not recreated in this summary.
- AGENTS.md created H5 with golden rule. Merge proposed operating instructions only after approving documentation changes. Retain root instructions and applicable descendants.

At each approved gate update only changed status, decisions, references and live checkpoint in these existing files. Do not generate another full master handover each session. If this snapshot becomes stale, mark historical sections and use later accepted local records. Future Codex sessions should begin from AGENTS.md and SESSION_HANDOVER.md and relevant requirement/architecture source. No dependency on ChatGPT memory or conversational approvals alone.

## 11. Important unresolved decisions and missing material
- A5-D1 trusted owner enrollment and independent per-operation authorization contract; exact implementation scope/issuer and expiry model to be approved. Latest three reads configured by owner, effective access to be verified as relevant.
- Post-provision verification process, actual private admin identity and owner configuration values to be supplied during approved execution, never in handover.
- Final local startup authority, manual UX acceptance, Git consolidation and release path pending phase gates.
- Detailed production environment, credentials/keys, production security requirements, exact future commercial rules, current frontend functionality, original quote/PDF files and questionnaire assets need local authoritative sources or owner approval at relevant phase. No guessing.
- Current repo and real environment may have changed since reported snapshot. Minimal reconcile needed; don't repeat all historical audits. This handover cannot guarantee every historical chat statement or file is captured. It supplies the relevant available narrative plus original reports, source inventory, pointers and a validation process to close gaps directly in Codex.

**End of master handover.**

# DB-C07B | Approved replacement continuation and acceptance record

**DB-C07B | CLOSED — ACCEPTED | 15 December 2026**

The owner accepted H3 and H4. The replacement procedure was approved and completed once. It supersedes the earlier 14-step draft and resolves the missing original procedure for this cutover. The original 17-step text was never recovered. This record supersedes earlier stopped-state notices, including the H2-C initialization strategy notice. No authority remains to replay the procedure, resume legacy writes, provision accounts or start services.

## H5 acceptance evidence

This consolidation uses accepted evidence. No commands were rerun during closure. Paths below are local evidence locations.

- **H3** in `E:\Testron-H3FINAL-D4-VVrewF\`, files `checkpoint.json`, `source.json`, `02-testtypes.json`, `03-focused.json`, `05-integrated.json` and `05-integrated.log`. The complete integrated run exited 0 in 420.303 seconds. Backend 518/518 (491 Vitest plus 27 standalone), frontend 100/100, total **618/618**. This replaces the 615-case planning estimate. Final additions covered transactional rollback, junction protection and forced termination. D3/D4 types and focused DB-C06 passed. Production type-check, build and SQL agreement were reused from `E:\Testron-H3FINAL-LHXIbd\` for unchanged inputs. The earlier failed integrated result is historical.
- H-07 ownership and H-08 exact configuration coverage satisfied. Both directory symlink cases, junction protection, C2 overlap and cleanup, forced termination and genuine post-write rollback passed. The forced termination case left zero outstanding children. No residual fixture files were reported.
- **H4** in `E:\Testron-H4-R1-stOwqp\`, files `baseline.json`, `results.json`, `closed.json` and `registry.closed`. The owner authorized frontend shutdown. The dedicated runner exited and ports 5174 and 3001 were clear. Step 15 configuration verification exited **0** and Git Bash verification exited **0**. The exact manifest below passed. Of **36 application tables**, seven held **24 configuration records** and all **29 remaining tables were empty**, including User and AdministratorProvisioningAuditLog. Integrity was OK, foreign keys had no violations and required constraints were present. Independent schema SHA-256 was `43969ddac92746e3bf7cee4c0780a87c399bb8632a266d715095a91b0a24da33`.
- **Closure and preservation (remaining gates 16-17).** Only DEV-CRM-LOCAL operations.readOnly was temporarily available, scoped by the verification process environment and a 90-second expiry. An independent watcher was armed before opening to restore the saved bytes on parent loss or deadline. The normal finally path immediately restored the original registry and checked byte equality. The fallback was armed, never deliberately triggered. Closed registry SHA-256 was `3ed393b9c35be0f0e9b95250f8134c505ee35fa069797b1023cda63b10289e8e`. All permanent permissions, operations and disk creation authority were false. Legacy write remained retired. All **86/86** identities matched (17 protected files, 10 H2 implementation files and 59 checkpoint evidence files). Permanent database 516,096 bytes, SHA-256 `ECC13AC579E0DE0DE62D6CF75343038C49331575900614DA74C93F3C93ACFF96`, no sidecars. Upload directory unchanged and empty. Reference scratch was cleared. The frontend remains stopped.

## DB-C07C | Proposed one-time administrator provisioning, pending owner approval

1. Require separate owner authorization naming DEV-CRM-LOCAL, intended administrator, operator, private interactive terminal, time window, revocation and interruption responder, evidence handling and approved recovery arrangements. Agree how to verify persisted state and record a new baseline after the intended write. Any backup operation or additional read-only inspection requires its own explicit authority.
2. Before the window, confirm the accepted source and H4 identities, registry paths without aliases, pristine database hash, no sidecars, empty dedicated uploads, no services or competing handles, legacy retirement and closed grants. Confirm local Node, npm and tsx availability. Stop on drift. Never reinitialize to satisfy a prerequisite.
3. Arm, verify and document a bounded closure safeguard equivalent to H4 for the proposed write. Enable only `DEV-CRM-LOCAL.operations.administratorProvisioning` for the authorized process. Keep all blanket permissions, other operations and disk creation disabled. No startup or automatic initialization.
4. In a private Windows terminal with both stdin and stdout attached, from `E:\Testron-ONE-Workspace\apps\api`, the proposed owner-operated command is `npm.cmd run provision:admin -- --environment DEV-CRM-LOCAL`. No suite argument, pipes, redirection, transcript or credentials in arguments, environment, chat or evidence. The CLI checks authorization and required configuration before prompting. Owner enters a nonblank name and unique valid email (each at most 255 characters), then a private password twice through hidden input (current minimum eight characters). Review the target, identity, super_admin role and india/uae access before typing `yes`. Any existing super_admin or duplicate email blocks bootstrap.
5. Immediately close the grant on success, refusal, error, cancellation or interruption. Confirm exact registry restoration and all flags closed. If outcome or closure is uncertain, stop, preserve evidence and escalate. Never retry, repair, reset, restore writes or infer rollback from a missing success message.
6. Require exit 0 and independently verify under the approved inspection procedure one active super_admin, precisely two UserEntityAccess rows for india and uae, zero UserModuleGrant rows and one linked AdministratorProvisioningAuditLog system-bootstrap event. Verify unchanged configuration, schema, remaining empty tables, uploads and other protected artifacts. Record the expected database hash change separately, retain H4 evidence and submit sanitized results for acceptance. The pristine 29-empty-table check ceases to apply after provisioning. Application startup and login validation require separate approval.

## Historical H2-C context | superseded by H5

**14 December 2026 | STOPPED at Step 15 - REVIEW_PENDING.** The permanent database exists. Verification is unfinished. Keep all permanent grants closed and legacy writes retired. Neither H3 nor a real verification window has been approved.

[Preservation hashes, source identities and checkpoint inventory](DB_C07B_H2C_CHECKPOINT_INVENTORY.md)

## Authority and history

The H2-C coordinator instruction authorizes documentation only. H2-A, H2-B1 and H2-B2 have provisional focused acceptance. H-07 and H-08 remain open for integrated review. The previous agent's A-D completion claim is evidence only.

**Recovery limit (H-02).** Searches of available workspace text, planning and handover records, checkpoint material and available Git Markdown history did not recover the complete owner-approved 17-step sequence. External conversations and opaque archives are outside that finding. No original wording or prior approval is claimed for the proposal below. Obtain the original for reconciliation or explicit owner approval of a replacement before resumption.

| Record | How to use it |
|---|---|
| apps/api/dbc07b-checkpoint-evidence/CHECKPOINT_REPORT.md | Earlier preparation. Disregard automatic legacy-write recovery. |
| delta-2/CHECKPOINT_REPORT.md and EXECUTABLE_CUTOVER_COMMANDS.md under that directory | Pre-creation evidence and a different 14-step procedure. Superseded for operations. No broad initialize/read/write grants, creation grant for verification, legacy fallback, provisioning or startup. Its failure checklist does not cover the current readOnly window. |
| delta-2/CUTOVER_STOP_REPORT.md, SESSION_HANDOVER.md round 2 and DECISION_LOG.md | Execution accounts. Earlier reports of absence, suite totals and completed corrections refer to their respective snapshots. Neither past success nor the credential-command note authorizes action. |
| Roadmap, status register, DATABASE_INITIALIZATION_STRATEGY.md and older architecture/startup guidance | Treat "not started", active legacy development, default startup and absent permanent paths as historical where contradicted below. DB-C05/06 implementation does not imply real provisioning. Registry comments about future creation do not override observed files or executable controls. CRM-P0-DB acceptance remains open. No new business-write authority. |

### Reported sequence only

- 1-3. Previous operator reported no legacy service or connection and took the round-two baseline. Port silence and a copy probe cannot prove absence of open handles.
- 4-6. Retired A-LEGACY-ACTIVE write, checked rejection of ordinary fallback and reported absent, non-aliased permanent paths before creation.
- 7-9. Opened schemaCreate and diskSchemaCreateAuthorized, created and checked the schema, then closed both. Reported schema fingerprint appears below.
- 10. Created the empty dedicated upload directory.
- 11-13. Opened configInit, initialized configuration with writer identity and foreign-key checks, then closed configInit.
- 14. Opened readOnly. This historical window ended on failure.
- 15. The then-current configuration check reported India and UAE defaults, 3 categories, 5 forms, 8 numbering definitions and 29 empty tables. It did not establish today's full manifest. Bash refused the protected target because its exception depended on the closed creation grant. The operator reported closing readOnly. No accepted rerun of both commands. The handover describes 16-17 as pending preservation and permission checks only.

### Observed without database connections

At master cd347750e2208dffef63be7d69dc22561fa215ac with the pending implementation listed in the inventory, apps/api/prisma/crm.dev.local.sqlite is 516096 bytes, SHA-256 ECC13AC579E0DE0DE62D6CF75343038C49331575900614DA74C93F3C93ACFF96. No permanent WAL, SHM or rollback journal. apps/api/uploads-crm-dev exists and is empty. Current rows, schema health and open handles were not independently observed.

- A-LEGACY-ACTIVE (apps/api/prisma/dev.local.sqlite) has read true and initialize, write, cleanup false. No ordinary writable fallback. Keep its WAL and SHM.
- DEV-CRM-LOCAL is STATIC. initialize, read, write, cleanup and diskSchemaCreateAuthorized are false. operations.schemaCreate, configInit, administratorProvisioning, startup, readOnly and backup are all false. These are registry controls, not a filesystem access test.
- H2-A separates existing-target authorization via environmentRegistry.cjs authorize-verification and create_database.sh --verify-only. Require explicit readOnly on the registered STATIC target. No disk creation exception. H2-B1 adds exclusive ownership, identity checks, worker receipt and refusal on uncertain cleanup. H2-B2 checks exact related records and zero data in a common read-only snapshot with independent schema comparison. Focused results cannot establish integrated or permanent-target success.

## Pristine manifest | H2-B2

Source of comparison: apps/api/src/lib/configurationInitializer.ts (approved defaults, numbering types and verifyStaticConfigurationAndZeroBusinessData), masterData.ts (seedApprovedRequirementTaxonomy), numberingEngine.ts and prisma/sql/initial_create.sql under apps/api. This is the expected state immediately after initialization. Legitimate administrator or business data will fail it. Never use this check for routine health monitoring or remove data to make it pass.

Exactly 36 application tables. Seven contain exactly 24 rows (2 + 2 + 2 + 3 + 2 + 5 + 8). Require unique matches, correct parent IDs and no extra, duplicate, inactive or unrelated records. Empty strings and SQL NULL are distinct.

| Entity.code | name | baseCurrency | timezone | namespace |
|---|---|---|---|---|
| india | Testron India | INR | Asia/Kolkata | TE-IN |
| uae | Testron UAE | AED | Asia/Dubai | TE-UAE |

- Entity (2). active=1, isFallback=0, trnLabel=TRN. legalName, address, tradeLicense, trn, website, email, phone, standardTermsText and bankDetailsText are empty strings.
- EntityConfiguration (2). One per Entity.id via entityId with the table's currency and timezone. financialYearStartMonth, extendedSettingsJson and ownerConfiguredAt are NULL. defaultPaymentTerms, defaultDeliveryTerms, defaultWarrantyTerms and documentBrandingTemplateRef are empty strings. extendedSettingsVersion=1 and version=1.
- EntityConfigurationAuditLog (2). One per EntityConfiguration.id via configId. editedBy=0 (system), editKind=system-initialization. changes is exactly {"baseCurrency":"INR","timezone":"Asia/Kolkata"} or {"baseCurrency":"AED","timezone":"Asia/Dubai"} for the corresponding parent. JSON order is immaterial. No duplicate or extra keys, owner edits or provisioning events.
- RequirementCategory (3), active=1. In sortOrder 1, 2, 3 respectively: new_machinery (New Machinery), spares (Spares), service (Service).
- RequirementSubcategory (2), active=1. Both categoryId values reference new_machinery. In sortOrder 1, 2 respectively: custom_machinery (Custom Machinery), process_development_rd (Process Development and R&D).
- QuestionnaireMapping (5), active=1. Resolve categoryId and subcategoryId by the following codes.

| sortOrder | formCode | title | category | subcategory |
|---|---|---|---|---|
| 1 | TE-QF-001 | New Machinery and Extrusion Line Requirements | new_machinery | NULL |
| 2 | TE-QF-002 | Twin Screw Extruder Spare Parts Requirements | spares | NULL |
| 3 | TE-QF-003 | Custom Machinery Requirements | new_machinery | custom_machinery |
| 4 | TE-QF-004 | Service, Maintenance and Refurbishment Requirements | service | NULL |
| 5 | TE-QF-005 | Process Development and R&D Requirements | new_machinery | process_development_rd |

NumberingConfiguration (8). Exactly one per Entity.id via entityId and documentType below. suffix is empty, padding=6, periodType=none, resetPolicy=never, version=1, active=1, createdBy=0. No numbers allocated.

| documentType | india prefix | uae prefix |
|---|---|---|
| company | TE-IN-CMP- | TE-UAE-CMP- |
| enquiry | TE-IN-ENQ- | TE-UAE-ENQ- |
| opportunity | TE-IN-OPP- | TE-UAE-OPP- |
| sales_order | TE-IN-SO- | TE-UAE-SO- |

Generated metadata varies. Require positive safe-integer IDs and valid createdAt/updatedAt where present (safe epoch milliseconds or parseable date-time text with date and time through seconds). Compare relationships by actual keys. Do not pin IDs or clock values. The read-only verifier duplicates the writer's taxonomy definitions. Track drift as technical debt and review both against the approved manifest in any later change.

**Zero rows in every other table (29).** Session, NumberingAllocation, NumberingSequenceState, MasterList, EntityCountry, UserEntityAccess, UserModuleGrant, User, AdministratorProvisioningAuditLog, Company, CompanyAddress, CompanyFacility, CompanyContact, CompanyTaxRegistration, CompanyComplianceDocument, CompanyAuditLog, Enquiry, Lead, NumberSequence, LeadOpen, Activity, LeadDocument, Product, EditAuditLog, Quotation, QuotationLineItem, QuotationRevisionSnapshot, QuotationWizardLayout, ReminderDigestSend.

## Historical H3 plan | superseded by accepted results above

This is a static inventory of the working tree, with no H3 execution. Use root package.json, apps/api/package.json, scripts/run-backend-regression.cjs under apps/api, suite configs and test declarations. Earlier totals such as 438 cover older selections. Do not add historical focused runs to integrated totals.

| Group in execution order | Vitest | Standalone | Evidence required |
|---|---:|---:|---|
| Security | 180 | 0 | Fresh isolated entity and authorization tests (171 plus 9 parameter rows) |
| DB-B | 58 | 0 | Data model and constraints |
| DB-C00 | 18 | 0 | Database foundation |
| DB-C01 | 24 | 0 | Creation, reference schema and refusal paths |
| DB-C02 | 19 | 0 | Default API test, path guard |
| DB-C03 | 24 | 0 | Startup gate and process cases including six generated negatives |
| DB-C04 | 63 | 0 | Ownership, concurrency, failure propagation, integration and startup policy. Preserve both identity test 1 and normal legacy write rejection 1a |
| DB-C05 | 68 | 0 | 19 initializer plus 49 pristine verifier (2 positive, 1 empty schema and 46 negative rows) |
| DB-C06 | 15 | 0 | Disposable administrator provisioning only |
| DB-C07B | 19 | 27 | fixtureOwnership.cjs 17, verifyOnly.cjs 10, then runner-managed STATIC authorization 19 |
| Web | 100 | 0 | 18 files covering app, shell, routing, session, HTTP, account, entity selector, pages and UI (95 plus 5 status badge rows) |

Backend 488 Vitest + 27 standalone = 515. Combined 588 Vitest + 27 standalone = **615 expected**, no inventory variance. Count expanded cases once. Exclude nested process runs, assertions, retries, builds and SQL checks. Capture individual standalone outcomes separately. A skipped or unreported case cannot count as passing.

1. Obtain H3-only authority for disposable test resources, synthetic accounts, test subprocesses/listeners, temporary schema references, build outputs and owned cleanup. No live API, external delivery, real database connections, environment grants or real credentials. Record operator, time, branch, HEAD, full pending diff identity, versions and resolved executables. Confirm Node SQLite support, dependencies, Git Bash, sqlite3, local tsx and Windows path handling in the npm child environment. Bash was not resolved on the inspected PowerShell PATH. Verify tooling before running. Do not edit packages to work around failures.
2. Recheck the linked ledger, permissions, launch configuration, evidence tree, upload metadata, sidecars and all ten source identities. Inventory existing test runs and build outputs. Resolve concurrent sessions, including any existing frontend, before tests. Require no overlapping runner, stale lock, aliased target, unknown fixture or inherited real database/upload settings. Under apps/api require test-runs/dbc07b-fixture.lock, test-runs/dbc07b-static-fixture (including uploads and last-db.json), prisma/dbc07b-test-fixture.sqlite and its sidecars absent initially. Block on residue. Never clear it to force a pass.
3. From the workspace root, capture separate logs and exit codes in order. Run `npm run typecheck` (shared build and API/web no-emit checks), `npm run build` (shared, API, web), `npm run test:sql:verify -w @testron/api` (independent temporary assembly and comparison excluding generation timestamp), then `npm run test:all`. Require SQL agreement plus independent disposable reference fingerprint and drift rejection evidence from the database suites. Do not regenerate the checked-in SQL. Check preservation between stages and at exit.
4. The backend runner records failures and can continue through later groups before returning failure. DB-C07B uses an && chain. Web runs only after backend success. Report unrun groups explicitly. Stop subsequent stages on failure and interrupt on any safety breach. Record redacted stdout/stderr, signals, test file and scenario, expected versus actual counts, first failure, cleanup and all discrepancies. No silent retry or unapproved repair.
5. Require exclusive lock ownership, worker identity handoff and release of Windows handles before cleanup. Confirm owned fixtures, receipts, locks, test uploads, sidecars and temporary references are removed by their owners. Compare run directories to preflight. Preserve unknown residue and report it. No deletion by path assumption. Reconcile expected build outputs separately. Repeat preservation even on failure.
6. Acceptance requires all 615 passing, no unexplained skips, warnings, leaks or diffs, green build/type/SQL evidence, unchanged protected state and explicit review of H2-A, H-07 ownership and H-08 exactness. Submit evidence for acceptance and stop. H3 success grants no real operation.

## Approved replacement procedure | completed at H4, no standing authorization

**Entry.** Require accepted H3 on this source or revalidated equivalent, closure of H-07/H-08, reconciliation or replacement of the missing procedure, and separate written owner approval naming target, operator, bounded window, precise readOnly transition and revocation method, independent scratch creation/cleanup, interruption responder and evidence destination. No implicit permission from this document. Resolve H-09 sidecar provenance limits, H-10 pending work and H-11 stale guidance with the owner before relying on them.

**Preflight under that future approval.** Freeze source and compare all inventory values. Confirm no active services, writers or open handles using affirmative process and file evidence, no aliases or reparse substitutions, exact registered existing database and upload paths, no permanent sidecars, empty uploads, closed grants and unchanged legacy retirement. Check tool resolution, isolated temporary storage and a reliable closure path before opening a window. Stop if any condition is uncertain. Never replay Steps 1-14.

**One window.** The approved operator may then enable only DEV-CRM-LOCAL operations.readOnly, confirm the sole authorized delta and keep every other control at baseline. No general read grant or creation authority. From E:\Testron-ONE-Workspace\apps\api run both checks in order, recording exact target, times, sanitized output and exit codes. Proceed to the second only after the first fully passes.

PowerShell in apps/api:

```powershell
npm run static:verify-config -- --environment DEV-CRM-LOCAL
```

Require exit 0 and VERIFIED with both entity configurations, counts 3/5/8, zeroBusinessDataConfirmed true and all 29 empty tables under the reviewed exact verifier. Preserve the full manifest acceptance evidence. A historical partial pass is insufficient.

Git Bash in the same directory with pwd -W resolving to that exact API directory:

```bash
bash prisma/sql/create_database.sh --verify-only "$(pwd -W)/prisma/crm.dev.local.sqlite"
```

Require exit 0, ACCEPTED (verify-only) on the exact target, integrity_check ok, foreign_key_check no violations, required custom constraints present and matching independently built schema identity. Compare with the reported creation fingerprint 43969ddac92746e3bf7cee4c0780a87c399bb8632a266d715095a91b0a24da33. This is a schema digest, distinct from the database byte hash. The reference uses disposable storage only.

**Closure on every outcome.** Immediately revoke readOnly on completion, error, timeout, cancellation or interruption using the preapproved closure procedure. If closure cannot be proven, alert the owner immediately, block all further use and record an unresolved incident. Never assume a safe state. No automatic recovery, grant escalation, retry, reinitialization, deletion, recreation, rollback to legacy writes or repair.

**Approved final preservation and closure gates.** Record all 17 hashes, sidecar absence, empty unchanged uploads, scratch disposition, evidence and source identities including exact registry restoration. Confirm every permission and operation matches the observed closed state, legacy writes remain retired and no new service remains. Any failure or missing evidence keeps Step 15 stopped for review. Submit both successful outputs, closure and preservation proof for explicit DB-C07B acceptance. No automatic milestone transition. DB-C07C provisioning and any application startup need separate decisions.

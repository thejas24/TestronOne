# DB-C07B H2-C | Checkpoint inventory

14 December 2026 | [Stopped state and proposed procedure](DB_C07B_H2C_RUNBOOK.md)

## Preservation ledger

SHA-256 of file bytes relative to E:\Testron-ONE-Workspace. The first 13 compare to delta-2/preservation_baseline_round2_before.txt. The DB-C03 WAL and SHM are forward baselines from H2-A only. They cannot establish earlier history. The last two protect the permanent file and local launch settings. Preserve even ignored paths. Absence of a path is a failure.

```text
apps/api/prisma/dev.local.sqlite EEAF0807F0BCA1CB9A02E52DA76A888C40A4254DA8C8858F28C946802C17E92B
apps/api/prisma/dev.local.sqlite-wal B96E92BBD1EB0279720A6C9A2EB632F61D19B21A19AC8FF084D1488F6F2E7BEC
apps/api/prisma/dev.local.sqlite-shm 0118272EBB5BCB7B64804AA441B64082BB63FFDE68F8B4E01FC5FEE4F952B085
apps/api/prisma/security.test.sqlite 25BD5769050C6923CD5D24F94E7F1EB4D7BB0591A3EB64A82F0EC492C871A50E
apps/api/prisma/crm.security.db-b.test.sqlite 118033C5A2BB469426E2CBD545D342325A0C2EF6DFE6E20A56803DFB033C2EAC
apps/api/prisma/crm.security.db-c00.test.sqlite 9F56F3B80CC9DA94BCF4C0C4979F8C3CEE1D8A58BFE5E67AE86F6BB5FDC101F3
apps/api/prisma/crm.security.db-c01.test.sqlite A84E7910991043C21122533197E13682D29520C5FA7B8B2FE66403536D273DE6
apps/api/prisma/crm.security.test.sqlite A766396A958247A9C8206692DA5187A7A5BC64B3F945D0DE92BEE0B7AA645742
apps/api/prisma/crm.security.v2.test.sqlite 372B80EF6EB3AB9AF975579B02F1BE74A8D480EBC06B277EA2057157881FDD72
apps/api/prisma/crm.security.v3.test.sqlite F55860C5FF6B100108507A3649144ABBC2E1EE111A03805124FC858FEE62ACD9
apps/api/prisma/crm.dbc03.startup-gate.test.sqlite 87E0FBC59A95941DBF60E0CA0959AE5729CB95991638ECF93F08DE00C5591472
backups/local-dev/dev.local.sqlite.bak-20261208 73999439743DA1A6CE46D1587E45657C6183B26E60B7892DB0CA4CE139FAD19F
backups/local-dev/dev.local.sqlite.bak-20261208.sha256 15CF4D5894CC844D0555498E2630DE8C14A9F4AB9BAA488CE7A332074014315C
apps/api/prisma/crm.dbc03.startup-gate.test.sqlite-wal E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855
apps/api/prisma/crm.dbc03.startup-gate.test.sqlite-shm C35020473AED1B4642CD726CAD727B63FFF2824AD68CEDD7FFB73C7CBD890479
apps/api/prisma/crm.dev.local.sqlite ECC13AC579E0DE0DE62D6CF75343038C49331575900614DA74C93F3C93ACFF96
.claude/launch.json 6D26CE12159C33265F456801539BF76F5BFC7B7D7C29738EFEB71E76A025B053
```

Also require no permanent sidecars and an empty apps/api/uploads-crm-dev directory including hidden entries, last write UTC 2026-12-14 08:33:40. Compare the complete evidence tree separately. Do not use file hashes to infer database contents or exclusive access.

## Focused implementation identities

Closed state, SHA-256. A future separately approved verification window must account for any temporary registry delta and restore this exact identity on closure.

```text
H2-A apps/api/prisma/environmentRegistry.cjs 3ED393B9C35BE0F0E9B95250F8134C505EE35FA069797B1023CDA63B10289E8E
H2-A apps/api/prisma/sql/create_database.sh FE66570202066C2593640905CF0B521D35229C376E108E4EDDCFC993B2A49DD9
H2-A apps/api/security-tests/dbC07b/verifyOnly.cjs BE989BE2B3CE5F7ABF39B1251D75AF30A706C713EC36277ACEEBED64AB1182E7
H2-B1 apps/api/scripts/lib/dbc07bFixture.cjs 2396E5B13DDA0F1F84F0A690887B392FCEF119DB152F0A10B60C2706D1C07590
H2-B1 apps/api/security-tests/dbC07b/fixtureOwnership.cjs 52A44969E0A8035BCFAEAEE2E00B61FDBE2FA1664F1A2D6229C66D66A4EDD3C5
H2-B1 apps/api/scripts/run-dbc07b-test.cjs BB210E7344663280F4C9D03B9A7D92DAD1D80D1DA4C9BD1A25A3BDB923BB313A
H2-B1 apps/api/package.json 73EB67E6E0ABA6F9EF3374FE715AC7C2239D8A6C2543B8991C2DD6B432EAAA8D
H2-B1 apps/api/security-tests/dbC07b/dbC07bStaticAuthorization.test.ts B8558B727227265B74BAC8130B7796DCE8231C62D2648403CE5DE6A2412727AD
H2-B2 apps/api/src/lib/configurationInitializer.ts B88F83359BCCCE6A9C391F3642443C8DF8A4025E30C971D58E4740E23B4C62DC
H2-B2 apps/api/security-tests/dbC05/dbC07bConfigurationVerification.test.ts 1A7E63FD2D89FC57F46589CF27F6B047D49466A3041E9E473CEC05BC39F0ABCC
```

## Pre-H2-C pending paths

master at cd347750e2208dffef63be7d69dc22561fa215ac. Expanded porcelain status, 43 tracked modifications (M), 148 untracked (??), zero staged. One primary category per path. This inventory excludes new H2-C files. Existing planning files also contain earlier uncommitted work.

### Local launch configuration (1)

```text
 M .claude/launch.json
```

### Test infrastructure, package and repository controls (46)

```text
 M .gitignore
 M apps/api/package.json
 M apps/api/security-tests/fixtures/seedSecurityTestData.ts
 M apps/api/security-tests/setup/dbGuard.ts
 M apps/api/security-tests/setup/testApp.ts
 M apps/api/vitest.config.ts
 M apps/api/vitest.security.config.ts
 M apps/web/src/test/fixtures.ts
 M package.json
?? apps/api/scripts/lib/dbc07bFixture.cjs
?? apps/api/scripts/lib/exclusiveRecreateLock.cjs
?? apps/api/scripts/lib/retiredRecreateCommand.cjs
?? apps/api/scripts/lib/runOwnedEnvironment.cjs
?? apps/api/scripts/lib/runSuiteWithOwnedEnvironment.cjs
?? apps/api/scripts/list-abandoned-dbc02-staging-dirs.cjs
?? apps/api/scripts/list-abandoned-dbc04-runs.cjs
?? apps/api/scripts/recreate-db-b-test-database.cjs
?? apps/api/scripts/recreate-db-c00-test-database.cjs
?? apps/api/scripts/recreate-db-c01-test-database.cjs
?? apps/api/scripts/recreate-db-c03-test-database.cjs
?? apps/api/scripts/run-backend-regression.cjs
?? apps/api/scripts/run-dbc01-test.cjs
?? apps/api/scripts/run-dbc07b-test.cjs
?? apps/api/scripts/run-fresh-security-test.cjs
?? apps/api/scripts/run-suite.cjs
?? apps/api/security-tests/setup/dbGuardDbB.ts
?? apps/api/security-tests/setup/dbGuardDbC00.ts
?? apps/api/security-tests/setup/dbGuardDbC01.ts
?? apps/api/security-tests/setup/dbGuardDbC03.ts
?? apps/api/security-tests/setup/dbGuardDbC06.ts
?? apps/api/security-tests/setup/dbGuardSecurityFresh.ts
?? apps/api/security-tests/setup/globalSetupDbB.ts
?? apps/api/security-tests/setup/globalSetupDbC00.ts
?? apps/api/security-tests/setup/globalSetupDbC01.ts
?? apps/api/security-tests/setup/globalSetupDbC03.ts
?? apps/api/security-tests/setup/globalSetupDbC06.ts
?? apps/api/security-tests/setup/globalSetupSecurityFresh.ts
?? apps/api/vitest.dbb.config.ts
?? apps/api/vitest.dbc00.config.ts
?? apps/api/vitest.dbc01.config.ts
?? apps/api/vitest.dbc03.config.ts
?? apps/api/vitest.dbc04.config.ts
?? apps/api/vitest.dbc05.config.ts
?? apps/api/vitest.dbc06.config.ts
?? apps/api/vitest.dbc07b.config.ts
?? apps/api/vitest.security.fresh.config.ts
```

### Database definitions, tooling and registry (9)

```text
 M apps/api/prisma/schema.prisma
?? apps/api/prisma/environmentRegistry.cjs
?? apps/api/prisma/sql/assemble_initial_create_sql.sh
?? apps/api/prisma/sql/create_database.sh
?? apps/api/prisma/sql/crm_p0_db_initial_constraints.sql
?? apps/api/prisma/sql/generate_initial_create_sql.sh
?? apps/api/prisma/sql/numbering_allocation_immutability.sql
?? apps/api/prisma/sql/schemaFingerprint.ts
?? apps/api/prisma/sql/verify_initial_create_sql.sh
```

### Application source and operational scripts (43)

```text
 M apps/api/scripts/seed-dummy-leads.ts
 M apps/api/scripts/seed-dummy-products.ts
 M apps/api/scripts/seed-local-dev.ts
 M apps/api/scripts/update-dummy-products.ts
 M apps/api/src/app.ts
 M apps/api/src/index.ts
 M apps/api/src/lib/bootMigrators.ts
 M apps/api/src/lib/createQuotationRevision.ts
 M apps/api/src/lib/email/enquiryNotifyEmail.ts
 M apps/api/src/lib/entity.ts
 M apps/api/src/lib/leadImport.ts
 M apps/api/src/lib/mailer.ts
 M apps/api/src/lib/migrateQuotationRevisionSnapshots.ts
 M apps/api/src/lib/mutationAuthorization.ts
 M apps/api/src/lib/prisma.ts
 M apps/api/src/lib/quotationChanges.ts
 M apps/api/src/lib/quotationDraft.ts
 M apps/api/src/lib/quotationPdf/previewFixtures.ts
 M apps/api/src/lib/quotationRevisionSnapshot.ts
 M apps/api/src/lib/quotationWizard.ts
 M apps/api/src/lib/toLead.ts
 M apps/api/src/routes/leads.ts
 M apps/api/src/routes/publicEnquiries.ts
 M packages/shared/src/index.ts
?? apps/api/scripts/create-static-schema.cjs
?? apps/api/scripts/guarded-db-push.cjs
?? apps/api/scripts/initialize-static-configuration.cjs
?? apps/api/scripts/provision-administrator.cjs
?? apps/api/scripts/verify-static-configuration.cjs
?? apps/api/src/lib/administratorProvisioning.ts
?? apps/api/src/lib/configurationInitializer.ts
?? apps/api/src/lib/databasePathGuard.ts
?? apps/api/src/lib/devScriptDatabaseGuard.ts
?? apps/api/src/lib/entityConfiguration.ts
?? apps/api/src/lib/environmentRegistryAccess.ts
?? apps/api/src/lib/masterData.ts
?? apps/api/src/lib/numberingEngine.ts
?? apps/api/src/lib/schemaFingerprint.ts
?? apps/api/src/lib/startupDatabaseGate.ts
?? apps/api/src/lib/startupHostGuard.ts
?? apps/api/src/lib/staticEnvironmentAuthorization.ts
?? apps/api/src/lib/testRunEnvironment.ts
?? apps/api/src/lib/validatedEnvironment.ts
```

### Regression tests and suite helpers (21)

```text
 M apps/api/security-tests/entityIsolation.test.ts
?? apps/api/security-tests/dbB/dbB.test.ts
?? apps/api/security-tests/dbC00/dbC00.test.ts
?? apps/api/security-tests/dbC01/dbC01.test.ts
?? apps/api/security-tests/dbC02/dbC02PathGuard.test.ts
?? apps/api/security-tests/dbC03/dbC03ProcessStartup.test.ts
?? apps/api/security-tests/dbC03/dbC03StartupGate.test.ts
?? apps/api/security-tests/dbC04/concurrentInitHelper.cjs
?? apps/api/security-tests/dbC04/dbC04IndependentReviewCorrections.test.ts
?? apps/api/security-tests/dbC04/dbC04Lifecycle.test.ts
?? apps/api/security-tests/dbC04/dbC04ProhibitedIntegrationRefusal.test.ts
?? apps/api/security-tests/dbC04/dbC04RealSuiteConcurrency.test.ts
?? apps/api/security-tests/dbC04/dbC04RegressionFailurePropagation.test.ts
?? apps/api/security-tests/dbC04/dbC04RunScopedStartupPolicy.test.ts
?? apps/api/security-tests/dbC04/regressionPropagationHarness.cjs
?? apps/api/security-tests/dbC05/dbC05ConfigurationInitializer.test.ts
?? apps/api/security-tests/dbC05/dbC07bConfigurationVerification.test.ts
?? apps/api/security-tests/dbC06/dbC06AdministratorProvisioning.test.ts
?? apps/api/security-tests/dbC07b/dbC07bStaticAuthorization.test.ts
?? apps/api/security-tests/dbC07b/fixtureOwnership.cjs
?? apps/api/security-tests/dbC07b/verifyOnly.cjs
```

### Project documentation (16)

```text
 M docs/06-planning/DECISION_LOG.md
 M docs/06-planning/IMPLEMENTATION_STATUS_REGISTER.md
 M docs/06-planning/MASTER_DEVELOPMENT_ROADMAP.md
 M docs/06-planning/P0_RISK_REGISTER.md
 M docs/06-planning/PHASE_ACCEPTANCE_MATRIX.md
 M docs/06-planning/REQUIREMENTS_TRACEABILITY_MATRIX.md
 M docs/06-planning/SESSION_HANDOVER.md
?? docs/06-planning/CRM_P0_DB_A02_ER_MODEL.md
?? docs/06-planning/CRM_P0_DB_A_COMPLETION_REPORT.md
?? docs/06-planning/CRM_P0_DB_A_FINAL_VERIFICATION_RESPONSE.md
?? docs/06-planning/CRM_P0_DB_A_REVIEW_RESPONSE_MATRIX.md
?? docs/06-planning/CRM_P0_DB_B_COMPLETION_REPORT.md
?? docs/06-planning/CRM_P0_DB_B_CORRECTIONS_REVIEW_RESPONSE_MATRIX.md
?? docs/06-planning/CRM_P0_DB_C00_COMPLETION_REPORT.md
?? docs/06-planning/CRM_P0_DB_PHASE_START_PLAN.md
?? docs/06-planning/DB_C02_STORAGE_INVENTORY.md
```

### Historical checkpoint evidence and archives (53)

```text
?? apps/api/dbc07b-checkpoint-evidence.rar
?? apps/api/dbc07b-checkpoint-evidence/CHECKPOINT_REPORT.md
?? apps/api/dbc07b-checkpoint-evidence/configs/vitest.dbc03.config.ts
?? apps/api/dbc07b-checkpoint-evidence/configs/vitest.dbc04.config.ts
?? apps/api/dbc07b-checkpoint-evidence/configs/vitest.dbc05.config.ts
?? apps/api/dbc07b-checkpoint-evidence/configs/vitest.dbc06.config.ts
?? apps/api/dbc07b-checkpoint-evidence/configs/vitest.dbc07b.config.ts
?? apps/api/dbc07b-checkpoint-evidence/delta-2.rar
?? apps/api/dbc07b-checkpoint-evidence/delta-2/CHECKPOINT_REPORT.md
?? apps/api/dbc07b-checkpoint-evidence/delta-2/CUTOVER_STOP_REPORT.md
?? apps/api/dbc07b-checkpoint-evidence/delta-2/EXECUTABLE_CUTOVER_COMMANDS.md
?? apps/api/dbc07b-checkpoint-evidence/delta-2/OWNER_CREDENTIAL_COMMAND.md
?? apps/api/dbc07b-checkpoint-evidence/delta-2/git_status.txt
?? apps/api/dbc07b-checkpoint-evidence/delta-2/package.json
?? apps/api/dbc07b-checkpoint-evidence/delta-2/preservation_baseline_round2_after_stop.txt
?? apps/api/dbc07b-checkpoint-evidence/delta-2/preservation_baseline_round2_before.txt
?? apps/api/dbc07b-checkpoint-evidence/delta-2/preserved_database_checksums_after.txt
?? apps/api/dbc07b-checkpoint-evidence/delta-2/preserved_database_checksums_before.txt
?? apps/api/dbc07b-checkpoint-evidence/delta-2/prisma/create_database.sh
?? apps/api/dbc07b-checkpoint-evidence/delta-2/prisma/environmentRegistry.cjs
?? apps/api/dbc07b-checkpoint-evidence/delta-2/prisma/schemaFingerprint_cli.ts
?? apps/api/dbc07b-checkpoint-evidence/delta-2/scoped_diff_summary.txt
?? apps/api/dbc07b-checkpoint-evidence/delta-2/scripts/create-static-schema.cjs
?? apps/api/dbc07b-checkpoint-evidence/delta-2/scripts/initialize-static-configuration.cjs
?? apps/api/dbc07b-checkpoint-evidence/delta-2/scripts/provision-administrator.cjs
?? apps/api/dbc07b-checkpoint-evidence/delta-2/scripts/run-dbc07b-test.cjs
?? apps/api/dbc07b-checkpoint-evidence/delta-2/scripts/verify-static-configuration.cjs
?? apps/api/dbc07b-checkpoint-evidence/delta-2/src_lib/administratorProvisioning.ts
?? apps/api/dbc07b-checkpoint-evidence/delta-2/src_lib/configurationInitializer.ts
?? apps/api/dbc07b-checkpoint-evidence/delta-2/src_lib/schemaFingerprint.ts
?? apps/api/dbc07b-checkpoint-evidence/delta-2/src_lib/startupDatabaseGate.ts
?? apps/api/dbc07b-checkpoint-evidence/delta-2/src_lib/staticEnvironmentAuthorization.ts
?? apps/api/dbc07b-checkpoint-evidence/delta-2/tests/dbC04RunScopedStartupPolicy.test.ts
?? apps/api/dbc07b-checkpoint-evidence/delta-2/tests/dbC07bStaticAuthorization.test.ts
?? apps/api/dbc07b-checkpoint-evidence/git_status.txt
?? apps/api/dbc07b-checkpoint-evidence/preserved_database_checksum_manifest.txt
?? apps/api/dbc07b-checkpoint-evidence/prisma/AdministratorProvisioningAuditLog_initial_create_sql.txt
?? apps/api/dbc07b-checkpoint-evidence/prisma/AdministratorProvisioningAuditLog_schema_block.txt
?? apps/api/dbc07b-checkpoint-evidence/prisma/environmentRegistry.cjs
?? apps/api/dbc07b-checkpoint-evidence/scoped_diff_summary.txt
?? apps/api/dbc07b-checkpoint-evidence/scripts/provision-administrator.cjs
?? apps/api/dbc07b-checkpoint-evidence/scripts/run-dbc07b-test.cjs
?? apps/api/dbc07b-checkpoint-evidence/scripts_lib/runOwnedEnvironment.cjs
?? apps/api/dbc07b-checkpoint-evidence/src_lib/administratorProvisioning.ts
?? apps/api/dbc07b-checkpoint-evidence/src_lib/configurationInitializer.ts
?? apps/api/dbc07b-checkpoint-evidence/src_lib/databasePathGuard.ts
?? apps/api/dbc07b-checkpoint-evidence/src_lib/environmentRegistryAccess.ts
?? apps/api/dbc07b-checkpoint-evidence/src_lib/startupDatabaseGate.ts
?? apps/api/dbc07b-checkpoint-evidence/src_lib/staticEnvironmentAuthorization.ts
?? apps/api/dbc07b-checkpoint-evidence/src_lib/testRunEnvironment.ts
?? apps/api/dbc07b-checkpoint-evidence/tests/dbC05ConfigurationInitializer.test.ts
?? apps/api/dbc07b-checkpoint-evidence/tests/dbC06AdministratorProvisioning.test.ts
?? apps/api/dbc07b-checkpoint-evidence/tests/dbC07bStaticAuthorization.test.ts
```

### Generated SQL for review (1)

```text
?? apps/api/prisma/sql/initial_create.sql
```

### Potentially sensitive local reproduction data (1)

```text
?? apps/api/repro_env.json
```

### Database files and backups (0 pending)

None listed in the 191. The ledger includes protected files outside this change list. Archive contents are unverified. Do not infer that archives, reports, fixture data or local settings are safe to distribute.

## Proposed checkpoint policy | separate approval required

1. Freeze this list and record a fresh expanded status and diff after review. Review documentation hunks separately, including prior changes in the same files. Preserve all evidence in place. Keep launch settings, repro_env.json, raw evidence, archives, databases, sidecars, backups, uploads, temporary runs and build output out of proposed commits. Treat reproduction data as potentially sensitive without displaying it. Review package scripts, ignore rules, logs, credentials guidance and any proposed evidence extract privately for sensitive information.
2. Prepare explicit path and hunk allowlists for governance, coherent database and application changes with matching guards, and test infrastructure with its regression coverage. Keep coupled code and tests together where splitting would break a checkpoint. Review generated initial_create.sql alongside its inputs only after independent reproduction. Separate unrelated application work for owner disposition.
3. After accepted evidence and owner review, seek separate staging and commit authority per batch. Compare the proposed staged diff to the allowlist, verify exclusions and preserve remaining work. No blanket staging, cleanup, relocation or history changes.

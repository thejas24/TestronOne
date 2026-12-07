# Testron ONE - Source Inventory

Inventory date: 2026-12-07

Status: Recovered application inventory.
This inventory records filenames, not verified functionality.

## Backend Source

- apps\api\src\app.ts
- apps\api\src\index.ts
- apps\api\src\jobs\cli.ts
- apps\api\src\jobs\sendFollowUpReminders.ts
- apps\api\src\jobs\startReminderCron.ts
- apps\api\src\lib\bootMigrators.ts
- apps\api\src\lib\copyQuotationLineItems.ts
- apps\api\src\lib\countryEntityMismatch.ts
- apps\api\src\lib\createQuotationRevision.ts
- apps\api\src\lib\csvSanitize.ts
- apps\api\src\lib\dashboardStats.ts
- apps\api\src\lib\documents.ts
- apps\api\src\lib\editAudit.ts
- apps\api\src\lib\email\brandedEmail.ts
- apps\api\src\lib\email\enquiryNotifyEmail.ts
- apps\api\src\lib\email\forgotPasswordEmail.ts
- apps\api\src\lib\email\quotationReleaseEmail.ts
- apps\api\src\lib\entity.ts
- apps\api\src\lib\entityRouting.ts
- apps\api\src\lib\expiringQuotations.ts
- apps\api\src\lib\followUp.ts
- apps\api\src\lib\generateQuotationPdf.ts
- apps\api\src\lib\health.ts
- apps\api\src\lib\http.ts
- apps\api\src\lib\invalidateUserSessions.ts
- apps\api\src\lib\lastAdmin.ts
- apps\api\src\lib\leadAccess.ts
- apps\api\src\lib\leadDuplicates.ts
- apps\api\src\lib\leadImport.ts
- apps\api\src\lib\leadNumber.ts
- apps\api\src\lib\leadOwnerReassign.ts
- apps\api\src\lib\leadReports.ts
- apps\api\src\lib\leadStatus.ts
- apps\api\src\lib\leadWebsite.ts
- apps\api\src\lib\listPagination.ts
- apps\api\src\lib\logger.ts
- apps\api\src\lib\mailer.ts
- apps\api\src\lib\migrateEntities.ts
- apps\api\src\lib\migrateLeadEntities.ts
- apps\api\src\lib\migrateLeadNumbers.ts
- apps\api\src\lib\migrateLeadOpens.ts
- apps\api\src\lib\migrateLeadOutcomeTimestamps.ts
- apps\api\src\lib\migrateLeadStatuses.ts
- apps\api\src\lib\migrateModuleGrants.ts
- apps\api\src\lib\migrateMoneyMinor.ts
- apps\api\src\lib\migratePromoteSuperAdmins.ts
- apps\api\src\lib\migrateQuotationDrafts.ts
- apps\api\src\lib\migrateQuotationRevisionSnapshots.ts
- apps\api\src\lib\migrateQuotationWizardLayout.ts
- apps\api\src\lib\migrateQuotationWizardSteps.ts
- apps\api\src\lib\migrateRemoveCompanySettingsModule.ts
- apps\api\src\lib\numberSequence.ts
- apps\api\src\lib\pipelineValue.ts
- apps\api\src\lib\previewQuotationHtml.ts
- apps\api\src\lib\previewQuotationPdf.ts
- apps\api\src\lib\previewQuotationSheetHtml.ts
- apps\api\src\lib\prisma.ts
- apps\api\src\lib\products.ts
- apps\api\src\lib\publicEnquiry.ts
- apps\api\src\lib\publicUser.ts
- apps\api\src\lib\quotation.ts
- apps\api\src\lib\quotationChanges.ts
- apps\api\src\lib\quotationDefaults.ts
- apps\api\src\lib\quotationDraft.ts
- apps\api\src\lib\quotationOutcome.ts
- apps\api\src\lib\quotationPdf\buildQuotationHtml.ts
- apps\api\src\lib\quotationPdf\context.ts
- apps\api\src\lib\quotationPdf\format.ts
- apps\api\src\lib\quotationPdf\htmlRenderer.ts
- apps\api\src\lib\quotationPdf\measureTermsLayout.ts
- apps\api\src\lib\quotationPdf\previewFixtures.ts
- apps\api\src\lib\quotationPdf\types.ts
- apps\api\src\lib\quotationPdfDefaults.ts
- apps\api\src\lib\quotationRevisionSnapshot.ts
- apps\api\src\lib\quotationSheetCatalog.ts
- apps\api\src\lib\quotationWizard.ts
- apps\api\src\lib\quotationWizardLayout.ts
- apps\api\src\lib\quotationWizardSheetSave.ts
- apps\api\src\lib\reminderBuckets.ts
- apps\api\src\lib\sessionStore.ts
- apps\api\src\lib\sessionUser.ts
- apps\api\src\lib\sqliteSidecar.ts
- apps\api\src\lib\submitQuotation.ts
- apps\api\src\lib\tempPassword.ts
- apps\api\src\lib\toLead.ts
- apps\api\src\lib\uploads.ts
- apps\api\src\lib\userPermissions.ts
- apps\api\src\lib\wizardTemplateDefaults.ts
- apps\api\src\lib\worldCountries.ts
- apps\api\src\lib\zonedDate.ts
- apps\api\src\middleware\csrf.ts
- apps\api\src\middleware\errorHandler.ts
- apps\api\src\middleware\quoteUpload.ts
- apps\api\src\middleware\requireAuth.ts
- apps\api\src\middleware\requireEntity.ts
- apps\api\src\middleware\requireFreshPassword.ts
- apps\api\src\middleware\requireModule.ts
- apps\api\src\middleware\requireQuotationLayoutRead.ts
- apps\api\src\middleware\requireRole.ts
- apps\api\src\routes\auth.ts
- apps\api\src\routes\dashboard.ts
- apps\api\src\routes\entities.ts
- apps\api\src\routes\leads.ts
- apps\api\src\routes\leadWorkspace.ts
- apps\api\src\routes\permissions.ts
- apps\api\src\routes\products.ts
- apps\api\src\routes\publicEnquiries.ts
- apps\api\src\routes\quotations.ts
- apps\api\src\routes\quotationSheets.ts
- apps\api\src\routes\reminders.ts
- apps\api\src\routes\reports.ts
- apps\api\src\routes\users.ts
- apps\api\src\types\express.d.ts
- apps\api\src\types\session.d.ts

## Backend Tests

- apps\api\tests\badgeVariants.test.ts
- apps\api\tests\bootMigrators.test.ts
- apps\api\tests\buildQuotationHtml.test.ts
- apps\api\tests\confirmDialog.test.tsx
- apps\api\tests\csvSanitize.test.ts
- apps\api\tests\dashboardChartTheme.test.ts
- apps\api\tests\dashboardMotion.test.ts
- apps\api\tests\dashboardStats.test.ts
- apps\api\tests\enquiryNotifyEmail.test.ts
- apps\api\tests\entity.test.ts
- apps\api\tests\entityBootCache.test.ts
- apps\api\tests\entityRouting.test.ts
- apps\api\tests\findEnquiryOwner.test.ts
- apps\api\tests\forgotPasswordEmail.test.ts
- apps\api\tests\formPrimitives.test.tsx
- apps\api\tests\generateQuotationPdf.test.ts
- apps\api\tests\integration\auth.test.ts
- apps\api\tests\integration\csrf.test.ts
- apps\api\tests\integration\dashboard.test.ts
- apps\api\tests\integration\entityIsolation.test.ts
- apps\api\tests\integration\helpers.ts
- apps\api\tests\integration\leads.test.ts
- apps\api\tests\integration\leadWorkspace.test.ts
- apps\api\tests\integration\permissions.test.ts
- apps\api\tests\integration\publicEnquiries.test.ts
- apps\api\tests\integration\quotations.access.test.ts
- apps\api\tests\integration\reminders.test.ts
- apps\api\tests\integration\reports.test.ts
- apps\api\tests\integration\sessionInvalidation.test.ts
- apps\api\tests\integration\users.test.ts
- apps\api\tests\invalidateUserSessions.test.ts
- apps\api\tests\lastAdmin.test.ts
- apps\api\tests\leadAccess.test.ts
- apps\api\tests\leadBoardSensors.test.ts
- apps\api\tests\leadImport.test.ts
- apps\api\tests\leadNumber.test.ts
- apps\api\tests\leadReports.test.ts
- apps\api\tests\migrateEntities.test.ts
- apps\api\tests\migrateLeadEntities.test.ts
- apps\api\tests\migrateLeadStatuses.test.ts
- apps\api\tests\migrateModuleGrants.test.ts
- apps\api\tests\migratePromoteSuperAdmins.test.ts
- apps\api\tests\migrateQuotationWizardLayout.test.ts
- apps\api\tests\migrateRemoveCompanySettingsModule.test.ts
- apps\api\tests\precisionGridCanvas.test.ts
- apps\api\tests\previewQuotationSheetHtml.test.ts
- apps\api\tests\publicEnquiry.test.ts
- apps\api\tests\quotation.test.ts
- apps\api\tests\quotationDefaults.test.ts
- apps\api\tests\quotationDraft.test.ts
- apps\api\tests\quotationFormSaveInput.test.ts
- apps\api\tests\quotationPdfContext.test.ts
- apps\api\tests\quotationPdfFormat.test.ts
- apps\api\tests\quotationRelease.test.ts
- apps\api\tests\quotationReleaseEmail.test.ts
- apps\api\tests\quotationSheetCatalog.test.ts
- apps\api\tests\quotationSheetPreviewDom.test.ts
- apps\api\tests\quotationSheets.routes.test.ts
- apps\api\tests\quotationWizard.test.ts
- apps\api\tests\quotationWizardLayout.test.ts
- apps\api\tests\reminderBuckets.test.ts
- apps\api\tests\requireEntity.test.ts
- apps\api\tests\requireModule.test.ts
- apps\api\tests\requireQuotationLayoutRead.test.ts
- apps\api\tests\sendFollowUpReminders.test.ts
- apps\api\tests\sessionUser.test.ts
- apps\api\tests\sqliteSidecar.test.ts
- apps\api\tests\submitQuotation.test.ts
- apps\api\tests\uploads.test.ts
- apps\api\tests\userPermissions.test.ts
- apps\api\tests\windowConfirm.test.ts

## Backend Scripts

- apps\api\scripts\generate-email-logo.mjs
- apps\api\scripts\preview-forgot-password-email.ts
- apps\api\scripts\preview-quotation-pdf.ts

## Shared Source

- packages\shared\src\index.ts
- packages\shared\src\money.ts
- packages\shared\src\navIa.ts
- packages\shared\src\quotationExpiry.ts
- packages\shared\src\quotationHeadingOverrides.ts
- packages\shared\src\quotationSheetCatalog.ts
- packages\shared\src\quotationWizardSteps.ts
- packages\shared\src\tax.ts

## Shared Tests

- packages\shared\tests\quotationHeadingOverrides.test.ts
- packages\shared\tests\quotationWizardSteps.test.ts

## Quotation Assets

- apps\api\assets\images\reference\cover-banner.png
- apps\api\assets\images\reference\page-header-strip.png
- apps\api\assets\images\reference\section-badge.png
- apps\api\assets\images\testron-logo.svg
- apps\api\assets\reference\TE-QTN-202608-140701.html
- apps\api\assets\templates\quotation.css

## Deployment Scripts

- deploy\backup-crm.sh
- deploy\install-backup-cron.sh

## Recovered Frontend Assets

Original editable frontend source is unavailable.

- building-2-Bn8KFq1_.js - 0.6 KB
- chartColors-DwLMuyUg.js - 0.38 KB
- DashboardMotionLayer-D4blbpbb.js - 0.94 KB
- DashboardStatusChart-CdlH8ObU.js - 0.48 KB
- dnd-kit-Bbsutrdl.js - 42.46 KB
- DocumentViewer-DhjvHAWN.js - 3.42 KB
- EditAuditPage-cIn-PfxG.js - 6.09 KB
- EntitiesPage-C8q1p39V.js - 6.77 KB
- exceljs-D7IIDmvg.js - 918.17 KB
- framer-motion-b0r-dD2L.js - 121.95 KB
- index-5OZ6QYBw.css - 38.96 KB
- index-COZYZv-h.js - 157.33 KB
- index-CRTiLXmr.js - 491 KB
- LeadBoard-Kb2Pr3uf.js - 3.98 KB
- LeadImportPage-DsbNse7D.js - 4.41 KB
- LeadListView-3CGRZwz2.js - 2.21 KB
- MastersHubCrumb-D5KApZ0d.js - 0.21 KB
- MastersPage-DM7w6IrD.js - 2.1 KB
- package-BY4CauML.js - 0.53 KB
- products-JgHL1HoO.js - 1.1 KB
- ProductsPage-C3-vb_9e.js - 5.39 KB
- QuotationSheetPreview-DQP45ew_.js - 5.06 KB
- QuotationSheetsPage-BucWcTVv.js - 4.61 KB
- QuotationWizardPage-5ZpNdTYI.js - 57.05 KB
- react-Byd50erT.js - 190.31 KB
- react-router-BRksT5h-.js - 92.29 KB
- recharts-Bv-QFBgu.js - 408.54 KB
- reports-CAEHLWji.js - 1.37 KB
- ReportsPage-BP9vWx3k.js - 4.32 KB
- ReportTabBody-gw8WuH11.js - 12.4 KB
- StatusDonutChart-DPlEmhJT.js - 1.68 KB
- sync-Q1uQz3ek.js - 51.06 KB
- useLeadStatusMove-E03a3dNV.js - 2.38 KB
- UserAccessPanel-Ngada_Ir.js - 6.35 KB
- UserPermissionsPage-0alxTUA_.js - 0.31 KB

## Important

- Inventory entries do not imply files are approved for AI access.
- Production database and credentials are excluded.
- Tests have not been executed.
- Compiled frontend assets are reference material only.

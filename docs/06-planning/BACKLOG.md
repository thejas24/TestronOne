# Development Backlog (discovery-stage placeholders — not approved for work)

All items require explicit project-owner approval before any implementation. None are scheduled.

## Discovery follow-ups (documentation only)
- ~~Read remaining route files~~ — done.
- ~~Resolve the `routes/leadWorkspace.ts` mounting question~~ — resolved.
- ~~Read `leadWorkspace.ts` body, `userPermissions.ts`, `lastAdmin.ts`, `dashboardStats.ts`, `leadReports.ts`~~ — done, see [BUSINESS_RULES.md](../04-standards/BUSINESS_RULES.md), [MODULES.md](../03-modules/MODULES.md).
- ~~Inspect `@testron/shared` top-level exports~~ — done, see [SHARED_PACKAGE.md](../02-architecture/SHARED_PACKAGE.md).
- ~~Trace an `EditAuditLog` writer~~ — found (`editKind: "activity"` in `leadWorkspace.ts`); `editKind: "follow_up"` writer still unlocated.
- ~~Read remaining `@testron/shared` internals~~ — done except the raw catalog data in `quotationSheetCatalog.ts`/`quotationHeadingOverrides.ts` (effects confirmed via call sites; full content not enumerated).
- ~~Read `quotationWizard.ts`, `pipelineValue.ts`, `followUp.ts`, `quotationOutcome.ts`, `quotationChanges.ts`, `copyQuotationLineItems.ts`, `expiringQuotations.ts`~~ — done, see [BUSINESS_RULES.md](../04-standards/BUSINESS_RULES.md).
- ~~Read `quotationDraft.ts`, `quotationWizardLayout.ts`, `quotationWizardSheetSave.ts`, `entity.ts`, `documents.ts`, `leadDuplicates.ts`, `publicEnquiries.ts` route, `enquiryNotifyEmail.ts`~~ — done, see [BUSINESS_RULES.md](../04-standards/BUSINESS_RULES.md), [MODULES.md](../03-modules/MODULES.md), [PUBLIC_ENQUIRIES.md](../03-modules/PUBLIC_ENQUIRIES.md).
- ~~Read PDF template assembly (`buildQuotationHtml.ts`, `context.ts`, `generateQuotationPdf.ts`)~~ — done, see [MODULES.md](../03-modules/MODULES.md#pdf-generation--verified). `measureTermsLayout.ts`/`htmlRenderer.ts`/`format.ts` internals and `quotationPdfDefaults.ts` still not individually read (low value — effects already confirmed via call sites).
- Remaining (low priority — mostly presentation/formatting detail, not business rules): `lib/products.ts`, `lib/leadImport.ts`/`leadOwnerReassign.ts`, the raw `quotationSheetCatalog.ts`/`quotationHeadingOverrides.ts`/`QUOTATION_HEADING_BINDINGS` content, `quotationWizardSteps.ts` internals, `quotationDefaults.ts`/`wizardTemplateDefaults.ts`, `worldCountries.ts`.
- Automated test suite review (read-only) — not started. This is the main remaining gap of real value: it would surface edge-case business rules not visible from route/lib code alone.
- Trace all writers of `EditAuditLog` to document exactly what is audited.
- Review the 70+ backend test files (read-only) to extract additional verified business rules without executing them.
- If approved: bring the compiled frontend bundle into the workspace and complete the local-run feasibility check ([FRONTEND_RECOVERY.md](../02-architecture/FRONTEND_RECOVERY.md)).

## Future development (post-discovery, future ERP/company-centric phase)
See [REQUIREMENTS_REGISTER.md](REQUIREMENTS_REGISTER.md) and [DEFERRED_REQUIREMENTS.md](DEFERRED_REQUIREMENTS.md) — not actioned here.

# Quotation module: acceptance review (SPEC-0005-ADD-002 Phase 6)

Review date: 2026-12-24 · Branch `quotation-module` · Change CHG-000067

Each point of the handover's acceptance list ([HANDOVER_SPEC.md](HANDOVER_SPEC.md) §12) is listed below with the test that proves it. "Security" means `apps/api/security-tests/entityIsolation.test.ts`, section "SPEC-0005-ADD-002 quotations". Those tests call the API directly, logged in as each role: Super Admin, a second Super Admin, the Admins of each entity and the Sales users of each entity. "Shared" means `packages/shared/tests/`. "API unit" means `apps/api/tests/`.

| # | Acceptance point | Result | Evidence |
|---|---|---|---|
| 1 | All eight samples give the expected snapshot, from the lead and from the PDF | Pass | Shared `quotationEngine.test.ts`, "engine matches the POC reference results": 8 samples × (from the PDF field values, from the lead's stored answers). The app itself has no PDF upload in the wizard (owner, 2026-12-24); requirement PDFs arrive through the lead's existing upload |
| 2 | After the stage change, every attempt to edit the requirement is refused, including by direct API call | Pass | Security "every requirement write path is refused while the lead is at the Quotation stage", which includes the public form. Also, from Phase 6, "a closed lead takes only notes and files…" for Won and Lost leads |
| 3 | Two users moving the same lead together create one quotation and one R0 | Pass, adapted | Moving a lead to Quotation creates no quote (owner, 2026-12-24); the quote starts in the wizard. Security "two users starting the same lead at once get one quote, Rev 0 as a draft with no number" |
| 4 | Many quotations created at the same moment get different numbers | Pass | Security "quotation numbers are given only at approval, unique under load, per entity and month" |
| 5 | The server's total is used even if the browser sends another | Pass | Security "approval numbers the quote… with server totals" (totals worked out from the rates), and from Phase 6 "totals sent by the browser are ignored…" |
| 6 | An unapproved revision cannot be issued. A locked revision cannot be edited | Pass | Security "submit reruns the review checks; content is locked while waiting…" and "approval matrix…". Issuing happens only through approval |
| 7 | Issuing saves one PDF in Documents, linked to the revision, with a checksum | Pass | Security "approval numbers the quote, stores one PDF with its SHA-256 on the lead…"; the database refuses a second file for the same revision |
| 8 | After R1 and R2 are issued, the R0 record and PDF are unchanged | Pass | Security "Rev 0 -> Rev 1 -> Rev 2: same number, earlier records and PDFs unchanged, three files…" (checksums compared) |
| 9 | The change list for the requote example matches `requote-R0-to-R1-changes.json` | Pass | Shared `quotationEngine.test.ts`, "re-quote R0 -> R1 gives the saved snapshots and change list" |
| 10 | Changing a master does not change any issued revision, or a new revision that keeps the old versions | Pass | Security "quotation masters: … issued revisions do not change" and "a Re-Quote draft keeps the issued revision's master versions until it is updated to the current ones" |
| 11 | Reordering customer BOM rows does not create false changes | Pass, fixed in Phase 6 | This failed before Phase 6: lines from the customer's BOM were matched by row number. The change list now matches them by name and specification (`revisionDiff.ts`, `stableKeys`). Shared `quotationDocContext.test.ts`, "11: reordering the customer's BOM rows lists no changes…" |
| 12 | Internal reasons, costs and comments never appear in the PDF or in its data | Pass | Shared "12: the internal reason of every line stays out of the printed pages and the document data". The quotation holds no cost fields. Return comments and outcome notes are never part of the page input |
| 13 | Generated PDFs match the reference PDFs in layout | Partly | Phase 3: page-by-page image comparison against `reference/pdf`, plus an India sample (Karnataka GST split) and a UAE sample, done by eye; it is not an automated pixel test. API unit `quotePdf.test.ts` checks the pages, contents page numbers, DRAFT marks and tax lines |
| 14 | Two users editing one draft do not silently overwrite each other | Pass | Security "autosave refuses a stale lock version and a malformed state…"; the wizard stops saving and asks to reload |
| 15 | Text such as `<script>` in any field prints as plain text | Pass | API unit `quotePdf.test.ts`, "escapes every text: markup in a customer name prints as text and fetches nothing"; network access is blocked while printing |

## Role check (handover §10, mapped to our roles)

| Action | Sales | Admin | Super Admin | Evidence |
|---|---|---|---|---|
| Create, edit, submit, Re-Quote | Own leads | Entity's leads | All | Security "quotes stay inside their entity and Sales see and start only their own leads" |
| Approve or return | Refused | Not own submission | Not own submission | Security "approval matrix…" |
| Mark as sent, record the answer | Own leads | Entity's leads | All | Security "outcomes: …" (another Sales user's lead is refused) |
| Edit masters and bank details | Refused | Read own entities only | Yes | Security "quotation masters: …" |
| Correct a closed lead's deal value | Refused | Yes | Yes | Security "the deal value can be corrected only on a won or lost lead, by an Admin or Super Admin…" |
| Reopen a closed lead | Refused | Refused | Yes | Security "a closed lead takes only notes and files…" |

## Open items

- **Real master values:** bank details, signatories, letterhead, the India company profile and the machine-model specs where quotes disagree. Approval stays blocked until a Super Admin confirms them.
- **Owner questions:** the export and UAE tax wording, the Carlito font file, what TE-QF-003 covers, and old prices on the Revision History page.
- **Signature and stamp images:** not printed yet.
- **Products management:** not yet moved under Masters. It is still guarded by the Quotation sheets permission.
- **Pipeline value and forecast:** these now read the new quotations (the issued total before tax). Totals in different currencies are still added together (P0-R05, unchanged), and the dashboard still withholds them.

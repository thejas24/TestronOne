<!-- SPEC-0005-ADD-002 module design, approved by the owner 2026-12-24 (plan mode). Real customer names from the owner's sample quotations are left out on purpose. -->

# Quotation module (SPEC-0005-ADD-002)

## Context

**Why.** Today the owner types quotations by hand in Word and saves them as PDFs, with revisions kept by file name. The 9 quotes uploaded on 2026-12-24 show several costly copy errors:

| Quote | Error |
|---|---|
| 45/40 food-processing quote | Priced 43,00,000 but the Total says 35,00,000 |
| 40/48 | Headed "TSE35/48 SPEC" |
| 65/44 | Headed "TSE14/40 SPEC" |
| 97/60 | Headed "TSE120/60 SPEC" |
| 55/44 | Summary row says 55/48, and the Make column is shifted one row |
| 40/48 | Spec sheet says D2/M2, but the elements page says Hastelloy |

There is also no quotation number at all.

**What the module does.**
- A lead moves to **Quotation**, and the wizard prepares the quotation.
- An Admin or Super Admin approves it, and the PDF is generated and kept on the lead.
- The customer's reply is recorded by hand as **Approved** (lead Won), **Re-Quote** (new revision) or **Declined** (lead Lost).
- Every revision and its PDF are kept, with a list of what changed.

**Sources:**
- **Handover POC** (`C:\Users\User Pc\Downloads\quotation-handover\quotation-handover`):
  - **Gives:** the wizard idea, the rules that suggest model, BOM and materials from the requirement forms, the revision change list and the **page design**.
  - **Status:** its prices, limits and bank details are samples.
- **The owner's 9 quotes** give the **content**. Word originals are to follow.
  - **Machine quotes** contain:
    - **Letter:** Ref (where the enquiry came from), validity, subject, the plant at "1 set" with an a), b), c) list, and the one-row TSE summary.
    - **Model spec sheet:** about 37 rows.
    - **Photo + Make tables:** extruder, panels, gearbox, feeder, elements, barrel.
    - **Terms:** commercial terms; erection & commissioning (engineer day rate, trial days); warranty; signatory.
  - **Spares quotes** price line by line and give the total in words.

### Owner decisions (2026-12-24)

| Topic | Decision |
|---|---|
| Quotations per lead | **One combined quotation** per lead, with one part per requirement (Machinery, Spares, Service, R&D) |
| Before quoting | **Nothing is required.** The wizard collects whatever the requirement form doesn't have |
| Requirement source | **Taken from the lead.** The wizard has no browse or upload step |
| Starting a quotation | Moving the lead to Quotation makes it **ready to quote**. The wizard's first step picks it from a ready list (also reachable from a "Create Quotation" button on the lead). The draft is created when the wizard starts |
| Leaving the wizard | The draft is **kept** (autosaved). Reopening offers Continue or **Start Over**. **Discard Draft** is a separate button. Drafts are never cleared automatically. The quotation number is given at approval |
| Approval | Anyone prepares. An Admin or Super Admin **other than the submitter** approves (Sales → any Admin or Super Admin; Admin → another Admin or a Super Admin; Super Admin → an Admin or another Super Admin) |
| What approval does | Generates the PDF and stores it in a new **Quotation** section on the lead |
| Customer outcome | Entered by hand: Approved / Re-Quote / Declined. The lead's result follows it; a partial "yes" is a Re-Quote that drops a part |
| PDF look | The **POC's design**, filled with the house content |
| Price layout | **Per quote:** machines default to one set price with an a), b), c) list, and can switch to a grouped schedule or line by line; spares default to line by line |
| Tax | **Calculated**, with a grand total including tax |
| Issuing companies | **Both:** Testron Engineering (India) and Testron Engineering FZC LLC (UAE), each with its own letterhead, terms, signatory, bank details and number series |
| Item rates | The **existing Products list** becomes the item catalogue, with default rates per currency, managed under Masters |
| Approver alerts | **In the app:** an "Awaiting your approval" list and a dashboard count |
| Old quotation backend | **Replace it.** It has no screens and no data in the dev DB |

### What the research found
- **The forms line up.** Our requirement forms (`packages/shared/src/requirementForms.ts`) match the TE-QF PDF forms field for field, in the same order (TE-QF-001: 263, 002: 777, 004: 246, 005: 269 fields). A generated mapping, locked by a test, lets the POC rules read our answers. The POC's own check passes ("Matched 11 files").
- **Reuse; no new npm dependency:**
  - PDF printing: `puppeteer-core` and `apps/api/src/lib/quotationPdf/htmlRenderer.ts` (with a render queue).
  - Numbering: `lib/numberingEngine.ts`.
  - Masters: the masters page.
  - Item catalogue: the `Product` table and `routes/products.ts`.
  - Customer details: `Company`, `CompanyAddress` (with state), `CompanyTaxRegistration` (GSTIN) and `CompanyContact`.
  - Tax: `packages/shared/src/tax.ts`, which already has the CGST/SGST split.
  - Authorisation: `lib/mutationAuthorization.ts`.
  - Activity log: `recordActivity`.
  - File storage: `lib/documents.ts`.
  - Requirement upload: `lib/requirementPdf.ts`.
- **Fix in the port.** The POC's `derive()` writes into shared rule tables, and its money uses floats. Both are fixed in the port.
- **Roles.** We have `sales`, `admin` and `super_admin`, and no Engineering role, so Super Admin edits the rule masters.

## Approach

### 1. Masters per entity (Super Admin; versioned; changes audited; seeded as **Unconfirmed** until the owner confirms each)
- **Company and letterhead:**
  - name, legal ID (GSTIN or TRN), address and state, contacts, logo, footer;
  - company profile pages (from the POC; UAE text exists, India text is needed).
- **Bank details:** a quotation cannot be approved while they are placeholders.
- **Signatories:** name, title, signature and stamp image.
  - The signature appears **only on issued PDFs, never on draft previews**.
- **Machine models:** model (for example TSE 40/48), the TSE summary values and the spec-sheet rows.
  - Seeded from the 9 quotes. Where two quotes disagree, the owner chooses.
- **Component makes:** tables per assembly.
- **Photo library:** stored as files; images checked by content; 5 MB cap.
- **Clause templates with fill-ins:**
  - commercial terms: delivery days, payment split, validity;
  - erection & commissioning: engineer day rate, trial days;
  - warranty, with a machinery version and a spares version.
  - Wording is the owner's; only obvious spelling is fixed, and the owner reviews it once.
- **Item catalogue:** the existing Products table (code, description, material, HSN/SAC, unit, rate per currency).
  - Its management moves from the retired quotation-sheets module to Masters.
- **Rule tables:** the POC suggestion rules, shown as Unconfirmed.

### 2. Engine: pure code in `packages/shared/src/quotation/` (no DB, HTTP or React)
- **The ported POC suggestion engine:**
  - forms → inputs, rules, scope, BOM, sections and revision-diff;
  - typed, no globals;
  - masters, rules and today's date passed in;
  - integer minor units for money.
- **The answer-ID → PDF-name mapping.** It lets the POC rules read the lead's stored answers.
  - The POC's PDF reading (`readPdf`) is **not ported**: the wizard has no file browse or upload (owner, 2026-12-24).
  - Requirements reach the lead in the existing ways only: the staff form, the customer link, and the existing requirement-PDF upload on the lead page.
- **`buildQuoteDocument()`:** one data source fills every page.
  - The model in the subject, the summary and the spec sheet is always the selected one.
  - Totals are always computed.
  - The amount is also given in words (lakh/crore for INR).
- **`combineParts()`:** one price table across the parts.
- **`computeTax()`** extends `tax.ts`:

  | Company | Customer | Tax |
  |---|---|---|
  | India | In Karnataka | CGST 9% + SGST 9% |
  | India | Another Indian state | IGST 18% |
  | India | Outside India | "Export – zero-rated" (wording to confirm) |
  | UAE | In the UAE | VAT 5% |
  | UAE | Outside the UAE | Zero-rated (to confirm) |

  - Rates come from the entity master.
  - The customer's state and country come from the company record and can be changed on the quote.
  - Order: discount excludes freight; tax comes after both.
- **`diffQuote()`:** the change list.
- **`reviewChecks()`** blocks approval on:
  - no part or no model;
  - a missing rate;
  - Unconfirmed masters used, or placeholder bank details;
  - no signatory;
  - customer address or state missing (needed for tax).

### 3. Data (new `Quote*` tables; old `Quotation*` tables left untouched and read-only)

| Model | Holds |
|---|---|
| `RequirementVersion` | Insert-only (SQLite trigger). What the lead held when frozen: ticked types, answers and form revisions. **This may be empty**, because nothing is required |
| `Quote` | Entity, lead, company, number, parts, enquiry ref, outcome, sent at and channel, current revision. Partial unique index: one non-cancelled quote per lead |
| `QuoteRevision` | Rev number, requirement version, status (Draft / Awaiting approval / Issued / Superseded / Cancelled), wizard state, issued document snapshot, master version IDs, currency, place of supply, totals and tax lines in minor units, validity, re-quote category and reason, customer summary, change list, document, submitted / approved / returned by and at, comments, lock version. One open draft per quote |
| `QuoteLine` | One row per priced line: part, permanent line key, item, qty, unit, HSN/SAC, rate, amount |
| `QuoteEvent` | Insert-only history |
| `QuoteMasterVersion` | Entity, kind, version, content, status, changed by and at |

- **`LeadDocument`** gains `quoteId`, `quoteRevisionId` and `sha256`.
  - The new type "quotation" is refused on delete or rename (REQ-CRM-12.1).
- **Numbering:** the existing engine, document type "quotation", one series per entity.
- **File name:** `<number>_Rev<n>_<Customer>.pdf`.

### 4. Flow
**Move to Quotation (`PATCH /leads/:id/status`, one transaction).** The lead becomes **ready to quote**; no quote is created yet:
1. Save `RequirementVersion` 1 with whatever the lead has.
2. Revoke any open customer form link.
3. Set the lead stage and write the activity.

**Start the quotation (owner's approach, 2026-12-24):**
- **Two ways in:**
  - The **Quotations page** has a "New Quotation" button. The wizard's first step lists the leads that are ready.
  - The **lead page** has a "Create Quotation" button, which opens the wizard with that lead already chosen.
- **The ready list shows only leads that are:**
  - at the Quotation stage;
  - visible to this user (lead access and entity);
  - without a quotation yet.
- **Starting it** (`POST /api/quotes`, one transaction):
  1. checks the same conditions again on the server;
  2. creates the quote and Rev 0 as a draft, pre-filled by the engine from the frozen answers. It is shown as "Draft for <lead number>".
  - Two users starting the same lead at once still get one quote (partial unique index plus a re-check).
  - **The quotation number is allocated at approval (first issue), not at the start.** Discarded drafts never use up a number or leave gaps in the series. Re-Quote revisions keep the same number.
- **A lead on Re-Quote** goes back to the Quotation stage but stays out of the ready list. It continues in its existing quote as the next revision.
**Leaving the wizard (owner, 2026-12-24):**
- **Exit keeps the draft.** It is autosaved after every change. Back from the first step, Close, or navigating away all leave it as it is.
- **Reopening** resumes at the last step. It offers **Continue** or **Start Over**, which rebuilds the draft from the lead's frozen requirements, after a confirmation.
- **Browser Back inside the wizard** moves to the previous step, not out of the wizard.
- **Discard Draft:**
  - A button, with a confirmation and an optional reason.
  - It removes the draft and records an event.
  - **A Rev 0 draft:** the lead goes back to Ready to Quote.
  - **A Re-Quote draft:** the last issued revision remains the valid offer, and the lead returns to Quotation Released.
- **Unfinished drafts are never cleared automatically.** They are listed under Drafts with who started them and when they were last edited, until someone continues or discards them.

**Freeze:**
- After the move, every requirement write path (types, staff answers, PDF apply, the public form) is refused.
- The wizard's own inputs live on the quote revision, not on the requirement.
- Cancelling a never-issued quote (with a reason) unfreezes the requirement.

**Wizard (POC steps, house content):**
1. **Lead, requirement & parts:**
   - Pick the lead from the ready list, or it is already chosen when opened from the lead page.
   - The requirements are taken from the lead automatically. **There is no browse or upload in the wizard.**
   - It shows the frozen answers, or "No form, entered in the wizard".
   - Choose or confirm the parts.
2. **Customer & letter:**
   - from the Company record (name, address, state, GSTIN, contact) and refreshed while in draft;
   - Ref (enquiry source), subject, validity (1 month default).
3. **Inputs & model:**
   - the key inputs per part (asked here when the form lacks them);
   - the suggested model, picked from the masters.
   - Each input that differs from the requirement shows both values.
4. **Scope:** who supplies what, including "Customer scope" items (for example "Gear Pump Your Scope").
5. **BOM & makes:** each line records its source and an internal reason that never prints.
6. **Drawing:** machinery only.
7. **Sections:** spec sheet and clauses.
8. **Pages & photos.**
9. **Price:**
   - set price / grouped / line by line;
   - catalogue rates;
   - packing, transport and insurance as an amount or "Extra at actual";
   - discount (shown only if above 0);
   - tax preview.
10. **Terms.**
11. **Review:** the live A4 preview sits beside the form on a computer and is its own tab on a phone; review checks run here.

While editing: autosave with a lock version. On a conflict nothing is overwritten, and the user sees what changed. Draft previews carry a **DRAFT** mark, have no signature, and are never stored.

**Approval:**
- **Submit:** the content is locked.
- **Approver:** must be an Admin or Super Admin, must have access to the lead's entity and the quotations module, and must not be the submitter. They either **return** it (comment required) or **approve** it.
- **Approve:**
  1. The server reruns the review checks and computes the totals itself.
  2. It renders the PDF.
  3. One transaction stores the file once with SHA-256, sets the revision Issued and the previous one Superseded, moves the lead to Quotation Released, and writes events.
  - A PDF failure leaves the revision Awaiting approval; a retry never makes a second file.

**After issue:**
- **"Mark as sent"** (optional): date and channel (email, WhatsApp, by hand).
- **A follow-up date is suggested** on the lead.
- **"Expired" badge** once validity passes.

**Outcome:**
- **Approved** → the deal value, pre-filled with the **total before tax** in the quote currency → lead **Won**.
- **Declined** → a reason from the Lost Reasons master → lead **Lost**.
- **Re-Quote** → a reason category, plus whether the requirement changed (if so, the next `RequirementVersion`) → Rev n+1 as a copy, with the subject marked "(Revised Quotation)" → lead back to **Quotation**.
- The change list is saved at issue; from Rev 1 the PDF adds a Revision history page (customer-visible changes only).

**Screens (shared UI components and Lucide icons):**
- **Lead page:** a new Quotation section with the number, status chip, total, revisions, PDFs and the next action.
- **`/quotations`:** Ready to quote / Drafts / Awaiting my approval / Issued / Expiring soon. Visibility follows lead access.
- **Revisions screen:** view, download and compare any two revisions.
- **Masters:** new tabs for the masters above.
- **Dashboard:**
  - awaiting approval;
  - open quoted value per currency, before tax;
  - expiring this week.

**Retiring the old backend:**
- Remove the old `/api/quotations/:leadId/*` routes and the quotation-sheet settings.
- Point `pipelineValue`, `dashboardStats`, `expiringQuotations` and `leadReports` at the new tables.

### 5. PDF
- **Port the POC page code** (`document.js`, `drawings.js`, `quote.css`). The same code renders the preview and runs in Puppeteer.
- **While printing:** all network access is blocked, and fonts, logo and photos come from our server.
- **Escaping:** all text is escaped.
- **Font:** Carlito (OFL) replaces Calibri. It is a vendored font file, which needs the owner's OK.
- **Revision history page:** added from Rev 1.

### 6. Permissions

| Action | Sales | Admin | Super Admin |
|---|---|---|---|
| Prepare, edit draft, submit, Re-Quote, mark sent, record outcome | Own visible leads | Leads in their entities | All |
| Approve / return | No | Yes, not own submission | Yes, not own submission |
| Cancel a never-issued quote | Own | Yes | Yes |
| Edit quotation masters, items, bank, signatories | No | No | Yes |

All of these are checked on the server, inside the transaction, with entity isolation, following `docs/04-standards/ENTITY_SECURITY_FOUNDATION.md`.

### 7. Privacy
- The owner's 9 real quotes and Word files hold real customer names, addresses, GSTINs and phone numbers.
- They stay **out of git**, in a git-ignored local folder.
- Only Testron's own content (specs, makes, clauses, photos, letterhead) goes into the masters.
- Test fixtures use the handover's made-up samples only.

## Phases (each ends with tests, a report and the owner's approval before the next)

### 0. Save the pending work first, then set up (owner, 2026-12-24)
1. **Commit CHG-000060 on `master`.**
   - Stage only its 9 files:
     - `packages/shared/src/index.ts`
     - `apps/api/src/routes/leadWorkspace.ts`
     - `apps/api/src/lib/submitQuotation.ts`
     - `apps/web/src/components/lead/status-dialog.tsx`
     - `apps/web/src/pages/leads-pages.test.tsx`
     - `apps/api/security-tests/entityIsolation.test.ts`
     - `docs/specifications/SESSION_HANDOVER.md`
     - `docs/specifications/SPEC-0004-leads/SCREEN_REGISTRY.md`
     - `docs/specifications/SPEC-0005-quotations/SCREEN_REGISTRY.md`
   - Never stage `.codex/`, `apps/api/dbc07b-checkpoint-evidence*`, `apps/api/repro_env.json` or `apps/web/tsconfig.tsbuildinfo`.
   - Mark the handover entry as committed.
   - The message ends with the Co-Authored-By line.
2. **Refresh the repo backup:** `git bundle create backups/repo/testron-one-20261224-<hash>.bundle --all`, checked with `git bundle verify`.
3. **Back up the dev DB** to `backups/local-dev/dev.local.sqlite.pre-quotation-20261224`.
4. **Create the local branch `quotation-module` from that commit.** All quotation work happens there.
   - **Roll back:** switch back to `master`, which stays exactly at the CHG-000060 commit.
   - **Cancel:** delete the branch.
   - Nothing is pushed.
5. **Register the specs.** SPEC-0005-ADD-002, with linked addenda in SPEC-0004 (freeze, lead section), SPEC-0019 (masters), SPEC-0012 (items) and SPEC-0018 (numbering).
6. **Copy the handover spec and its made-up fixtures into the repo.**

### 1. Engine
Tests:
- the 8 POC snapshots, fed from our lead answer format through the mapping;
- the mapping test: field count, order and labels for all 4 forms, and every sample answer maps;
- the pricing cases, plus the 45/40 quote numbers totalled correctly;
- the tax cases: Karnataka, another state, export, UAE;
- the amount in words;
- the model heading always matching the spec;
- two different rule sets run together without affecting each other.

The report lists every place the port differs from the POC.

### 2. Database, masters, freeze and numbering
- Schema and triggers; regenerate `initial_create.sql`; back up and upgrade the dev DB.
- Master screens, seeded as Unconfirmed.
- Security tests:
  - moving a lead to Quotation freezes the requirement but creates no quote;
  - two users starting a quote for the same lead at once get one quote;
  - the ready list never shows another entity's leads or a lead that already has a quote;
  - every frozen path refused, including the public form;
  - numbers unique under load, given only at approval;
  - a discarded draft uses no number and returns the lead to the ready list;
  - discarding a Re-Quote draft leaves the issued revision valid;
  - another entity's user refused;
  - an issued revision unchanged after a master edit.

### 3. PDF
- Side-by-side page images against `reference/pdf`, plus one India sample (Karnataka GST split) and one UAE sample.

### 4. Wizard, lead Quotation section, `/quotations`, dashboard counts
Browser walk-throughs:
- exit mid-way, reopen and continue; Start Over; Discard Draft;
- a lead with no form;
- machinery from a form;
- spares from the catalogue;
- service;
- R&D;
- a two-part lead.

### 5. Approval, outcomes, Re-Quote and revisions
- An approval matrix test across every role pair: self-approval refused, Sales refused, another entity refused.
- The full Rev 0 → Rev 1 → Rev 2 story: older records and PDF checksums unchanged; 3 files in the Quotation section; change lists correct.

### 6. Wrap-up
- The closed-lead freeze with Super Admin reopen (SPEC-0004-ADD-015).
- Old backend retired and readers moved.
- A review against the handover's acceptance list (pass or fail, with the test and file), calling the API directly as each role.
- Short user and admin guides.
- Traceability documents updated.

**Throughout:**
- No invented prices, limits or legal wording.
- Expected results are never edited to make a test pass.
- No commit or push without approval.

## Open questions (defaults used until answered)
1. **Export and UAE tax wording:** India export "zero-rated under LUT"? UAE VAT 5% at home and 0% for export?
2. **Number format per entity:** for example `TE-IN-QTN-202612-0001` and `TE-AE-QTN-202612-0001`.
3. **Real values:**
   - the Word files (letterhead, logo, photos);
   - signature and stamp images;
   - the UAE and India bank details;
   - the India company profile text;
   - which model specs are right where the quotes disagree.
4. **Carlito font file:** OK to add (OFL licence)?
5. **TE-QF-003:** what it covers.
6. **Old prices on the Revision history page:** off by default.

## Verification
- **Every phase:**
  - `npx vitest run` (API and web), `npm run test:security`, `tsc --noEmit`, `vite build`, `npm run lint` (0) and `node scripts/module-specs.cjs --test`.
  - `verify_initial_create_sql.sh` after schema changes.
- **Engine:** the POC references match exactly.
- **PDF:** page images compared, and tax totals checked by hand on the samples.
- **Browser:** New → Quotation → wizard → approval → PDF → Re-Quote → Approved / Declined, at 1440, 1024 and 390 px, as Super Admin, Admin and the review Sales user. Test data kept; dev DB backed up before writes.

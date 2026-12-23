<!-- Copied unchanged from the owner's quotation handover (quotation-handover/SPEC.md) on 2026-12-24 for SPEC-0005-ADD-002. Owner decisions recorded in QUOTATION_MODULE_PLAN.md take precedence where they differ (for example: one combined quotation per lead, no PDF upload in the wizard, the quotation number given at approval). -->

# Quotation module: requirement

Status words: **Confirmed** means Testron has asked for it. **Default** means a sensible choice made for this spec; ask before building something that depends heavily on it.

## 1. Purpose

Create, revise and store techno-commercial quotations from the requirement collected on a lead. There are four types.

| Form | Quotation type |
| --- | --- |
| TE-QF-001 | New / Custom Machinery |
| TE-QF-002 | Machinery Spares |
| TE-QF-004 | Service and Maintenance |
| TE-QF-005 | Research & Process Development |

TE-QF-003 is not covered. Ask what it is before adding it.

## 2. Flow

1. A lead is created and the requirement form is filled in the application, or a filled PDF is uploaded and read. *(Confirmed)*
2. The lead moves to the Quotation stage. The requirement freezes and draft R0 is created. *(Confirmed)*
3. The user completes the quotation in the builder.
4. The quotation is approved and issued. The PDF is saved in Documents. *(Saving is confirmed; approval is a default)*
5. The outcome is recorded: Accepted, Rejected, Expired or Requote.
6. Requote opens the next revision and records what changed. Steps 3 to 5 repeat. *(Confirmed)*

## 3. Requirement on the lead

- Store answers by PDF field name, for example `001_33` or `f0028`, with the form code and form revision. `poc/form-fields.js` holds every field name, label and section. The same mapping then serves the screen and the PDF.
- PDF upload reads the form fields, shows what was read, and fills the lead form after the user confirms. Keep the original PDF in Documents.
- Refuse PDFs without form fields. Do not use OCR.
- Upload limits (default): PDF only, checked by content, 20 MB.

## 4. Freezing the requirement

- Moving to the Quotation stage needs: customer name, contact, email or phone, a form type, and the inputs that type needs to calculate. Show all missing items together.
- On success, in one transaction: save requirement **version 1** as a full, unchangeable copy (answers, form code and revision, source PDF, user, time); create the quotation; create draft R0; change the lead stage; write the audit entry.
- After that the requirement is read-only on the lead. Show "Frozen on <date> by <user>, version 1". Enforce this on the server, not only by disabling the screen.
- Moving the lead back to an earlier stage does not unfreeze it. If R0 was never issued, an authorised user may cancel the quotation with a reason, which reopens the requirement. *(Default)*
- After freezing, a requirement changes only during a requote. This creates **version 2** and leaves version 1 as it was. Each quotation revision records the version it used. *(Default)*

## 5. Quotation builder

Behaviour comes from the POC. Steps: Lead & form, Customer, Inputs, Scope, BOM, Drawing (machinery only), Sections, Pages, Price, Terms, Review.

Keep these behaviours:
- Inputs come from the requirement. Anything interpreted from free text is listed for the user to check, with the customer's own words.
- Every BOM line stores its source (form, rule, template, optional, manual) and its reason. Reasons are internal and never print.
- A user's edit wins over the rule. If inputs change later, keep the edit, mark it, and show what the rule now gives.
- Each line is supplied by Testron, supplied by the customer, or not needed. Customer lines print with the required specification and are never priced. Not needed lines are left out.
- Barrel changes in the drawing update the barrel table, inputs and BOM.
- Specification materials follow the BOM.
- Prices by group or by item, plus other charges. Discount excludes freight. Tax applies after discount and freight.
- Any change after review clears the review.

Corrections in the builder do not change the frozen requirement. Where an input differs from the requirement, show both values.

BOM lines need permanent IDs. The POC uses rule keys such as `motor`, and `fb0`, `fb1` for rows from the customer's BOM. Rows from the customer's BOM and lines added by hand must keep the same ID across revisions even if their order changes, or the change list will be wrong.

## 6. Status and outcome

Revision status: Draft, Pending approval, Approved, Issued, Superseded, Cancelled.
Quotation outcome: Open, Accepted, Rejected, Expired, Requote.

| From | Action | To | Rule |
| --- | --- | --- | --- |
| Draft | Submit | Pending approval | All blocking checks pass, prices released |
| Pending approval | Return | Draft | Comment required |
| Pending approval | Approve | Approved | Not the same person who submitted (default) |
| Approved | Issue | Issued | PDF created and saved in Documents |
| Issued | Requote | R(n) stays Issued; R(n+1) Draft opens | Reason required |
| Issued | R(n+1) is issued | Superseded | Automatic |
| Issued | Accept / Reject | Outcome set | Reason required for Reject |
| Issued | Validity date passes | Outcome Expired | Can still be requoted |

- Content is locked from Pending approval onwards. Returning it unlocks it.
- One quotation has at most one open draft revision. Enforce this in the database.
- R(n) stays Issued until R(n+1) is issued, and becomes Superseded then. If the new draft is cancelled, R(n) is still the valid offer. *(Default)*
- Only the latest issued revision can be accepted.

## 7. Requote and change record

**Opening a requote.** The user gives a reason: price, scope, technical change, delivery or terms, validity, other. They also say whether the requirement changed. If it did, they edit a copy that becomes the next requirement version.

**The new revision** has the same quotation number and the next revision number: `TE-QTN-202612-0001` R0, R1, R2. It starts as a full copy of the previous revision, including manual edits, prices, scope, photos and the same master and rule versions. Date is today; validity restarts.

**Master and rule versions stay the same by default.** Otherwise a price list or rule update would appear as a customer change. Offer "Update to current masters" as a separate choice that shows its effect before it is applied.

**What changed.** Compare the complete stored copies of the two revisions, using `reference/revision-diff.js`. It covers requirement version, customer, inputs, scope, barrel layout, calculated values, BOM, sections, terms and price. Extend it to cover photos and page choices. Order the list by cause first (requirement, inputs, scope), then effects.
- Work out the list on the server while drafting. Save it with the revision when it is issued, and never recalculate it afterwards.
- The user writes a short customer summary. The system suggests one from the list; the user confirms it.
- Submitting a requote with no changes needs a confirmation.

**On the quotation PDF**, from R1 onwards, add a "Revision history" page after Customer Details: revision, date and customer summary for every issued revision, then the customer-visible changes from the previous revision. Never print the internal reason, BOM reasons, costs, margins or approval comments. Whether to print old prices is a setting, off by default.

**Revisions screen.** List all revisions with status, date, prepared by, approved by, total, change from previous total, reason and PDF. Allow comparison of any two. If currencies differ, do not calculate a price difference.

## 8. Documents

- Issuing creates the PDF, saves it in the existing Documents module, and links it to the lead, customer, quotation and revision.
- File name: `TE-QTN-202612-0001_R1_Customer-Name.pdf`. Store size, SHA-256 checksum, user and time.
- Issued PDFs are never replaced or regenerated. Send and download the stored file.
- Draft previews carry the draft mark and are not saved in Documents.
- If saving fails, the revision stays Approved and can be issued again. There must be no Issued revision without a file, and repeated attempts must not create two files.

## 9. Data

Adapt names and types to the application.

| Table | Main content |
| --- | --- |
| requirement_version | lead, version, form code, form revision, answers (JSON), source document, frozen by, frozen at. Unique: lead + version. Insert only |
| quotation | number, lead, customer, type, outcome, current revision. Unique: number; one active quotation per lead (default) |
| quotation_revision | quotation, revision number, requirement version, status, builder state (JSON), content snapshot (JSON), engine version, master version IDs, currency, totals in minor units, date, validity, reason, customer summary, change list (JSON), document, prepared / approved / issued by and at, lock version. Unique: quotation + revision number |
| quotation_line | revision, permanent line ID, group, item, specification, material, quantity, unit, supplied by, source, HSN/SAC, rate, amount |
| quotation_event | quotation, revision, user, action, details, time. Insert only |
| master versions | company profile, terms, why cards, standard terms, bank, machine models, BOM rules, items, photos, signatories |
| number_counter | series, period, last number |

`content snapshot` uses the shape in `reference/expected/*.json`. `builder state` keeps the user's edits so a draft can be reopened. Lines are also stored as rows for search and reports; the snapshot is the record of what was offered.

## 10. Roles (default)

| Action | Sales | Engineering | Approver | Admin |
| --- | --- | --- | --- | --- |
| Create, edit draft, submit, requote | Yes | Technical steps | Yes | Yes |
| Approve or return | No | No | Yes | Yes |
| Issue, send, record outcome | Yes | No | Yes | Yes |
| Edit masters | No | BOM rules | No | Yes |
| Edit bank details | No | No | No | Yes |

Map these to existing roles. Sales users see the quotations their lead access allows.

## 11. What the POC does not do

- It saves in the browser. Replace that with server drafts.
- It has no login, approval, revisions, numbering or sending.
- `samples.js`, sample leads and example.com data are for testing only. Do not ship them.
- Rule limits, energy values, materials and the gearbox limit are samples. Load them as unconfirmed master data and show that status until engineering approves them.
- Bank account values are placeholders. Do not print a quotation for issue while they are missing.
- The standard terms come from an existing quotation. Do not reword legal text.
- Photos are held as data URLs. Store them as files.
- `pdf-lib.min.js` is a browser copy. Use the npm package.

## 12. Acceptance

1. All eight samples give the expected snapshot, from the lead and from the PDF.
2. After the stage change, every attempt to edit the requirement is refused, including by direct API call.
3. Two users moving the same lead together create one quotation and one R0.
4. Many quotations created at the same moment get different numbers.
5. The server's total is used even if the browser sends another.
6. An unapproved revision cannot be issued. A locked revision cannot be edited.
7. Issuing saves one PDF in Documents, linked to the revision, with a checksum.
8. After R1 and R2 are issued, the R0 record and PDF are unchanged.
9. The change list for the requote example matches `requote-R0-to-R1-changes.json`.
10. Changing a master does not change any issued revision, or a new revision that keeps the old versions.
11. Reordering customer BOM rows does not create false changes.
12. Internal reasons, costs and comments never appear in the PDF or in its data.
13. Generated PDFs match the reference PDFs in layout.
14. Two users editing one draft do not silently overwrite each other.
15. Text such as `<script>` in any field prints as plain text.

## 13. Phases

1. Engine, form reading, comparison and tests
2. Database, masters, freeze and numbering
3. Pages and PDF
4. Builder screens
5. Approval, documents, requote and revisions
6. Final review and user guides

Each phase ends with passing tests and Testron's approval.

## 14. Questions to settle with Testron

1. Pricing: fixed price list, cost plus margin, or typed rates?
2. Validity: 30 or 15 days? The POC uses 30.
3. Largest machine: Ø97 or Ø150 mm? The POC uses Ø97.
4. Who approves, and above what value or discount?
5. Who may allow a requirement change during a requote?
6. May one lead have more than one active quotation, for example a machine and spares?
7. Should the Revision history page show old and new prices?
8. What does TE-QF-003 cover?
9. Should the customer-supplied item clause also exclude damage caused by that item? Needs legal advice.

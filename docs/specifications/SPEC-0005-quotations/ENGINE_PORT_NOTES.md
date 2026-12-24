# Quotation engine: port notes (SPEC-0005-ADD-002, Phase 1)

The engine is in `packages/shared/src/quotation/` and is imported as `@testron/shared/quotation`. It is pure code, with no database, HTTP, screen or clock access.

It is ported from the owner's handover POC:
- `poc/rules.js`, `engine.js`, `forms.js` and `formats.js`;
- `reference/load-poc.js` and `revision-diff.js`.

The POC copies are in `packages/shared/tests/fixtures/quotation-poc/`.

## Proof that the port matches

All checks are in `packages/shared/tests/quotationEngine.test.ts`.

| Check | Result |
|---|---|
| 8 sample forms, from the PDF field values | Same snapshot, notes, scope evidence and dates as `reference/expected` |
| The same 8 samples, converted to our stored-answer format (and validated), then run | Same results |
| Re-quote R0 → R1 | Same snapshots and change list |
| Pricing cases | Same totals |
| Our forms against the TE-QF PDFs | Same field count, order, kind and labels. The 2 cut-short labels in TE-QF-002 are the PDF's own |

The expected files are oracles and were not edited.

## Where the port differs from the POC

| # | POC | Port | Effect on the reference results |
|---|---|---|---|
| 1 | Each run overwrote the shared rule tables (P, CAP, HK). The form reader used whichever capacity table the last run had left behind | Rule tables and machine masters are passed in for each quotation. A test runs two rule sets in turn and shows neither affects the other | None |
| 2 | Money was computed with floats, rounded to cents afterwards | Exact integer minor units, read digit by digit from the decimal text. Rounding is half up, once per amount | None. Differs only where floats mis-round (0.1 × 0.2 gives 0.02, not 0.020000000000000004) |
| 3 | A material missing from the rule tables crashed the run | A warning ("… is not in the material rule tables"), with the first metallurgy used | None |
| 4 | An unknown service area printed an empty checklist line | The area name is printed | None |
| 5 | A BOM edit could change any field of a line | Only item, specification, material, quantity and unit can be edited | None |
| 6 | Spares priced from the customer's own BOM cleared every rule warning | The unknown-material warning (3) is kept | None |
| 7 | The PDF reader (`readPdf`) | Not ported (owner, 2026-12-24). Requirements come from the lead. Our form fields map to PDF field names by position, and a test locks this | None |
| 8 | A spares section could have only one entry, as in the PDF | Our repeatable sections can have more. The first entry feeds the rules, and a note asks a person to check the rest | None (the samples have one entry each) |
| 9 | Labels of the fault list, reports, deliverables and inspection documents came from the PDF | They come from our form options, which have the same text | None |
| 10 | Sample quotation number TE-QTN-202612-0001 | Blank. The number is given at approval (SPEC-0018-ADD-001) | None (not in the snapshot) |

## Added beyond the POC (owner decisions, 2026-12-24)

- **One combined quotation, with a part per requirement type.**
  - `quoteStateFromLead` builds it.
  - `combineParts` makes one price table, then applies the discount to goods only, adds the quotation-level charges (packing, transport, insurance: an amount, "Extra at actual" or "Included"), and works out tax once.
  - A part's own freight field is not used.
- **Tax by place of supply** (`quoteTax.ts`):

  | Company | Customer | Tax |
  |---|---|---|
  | India | In the home state | CGST + SGST, half the rate each |
  | India | Another Indian state | IGST |
  | India | Outside India | Export, zero-rated |
  | UAE | In the UAE | VAT |
  | UAE | Outside the UAE | Zero-rated |

  - Rates, the home state and the export wording are settings, until Masters holds them.
  - A missing country, or a missing state for an Indian customer, blocks approval.
- **Price layouts.** There is a new "set" layout: one price for the part, with its BOM groups listed a), b), c).
  - `applyHouseDefaults` makes machines "set" and spares "item".
  - Without it a part keeps the POC's "group" layout, which is how the reference results stay comparable.
- **Amounts in words** (lakh and crore for INR; thousand and million otherwise). INR figures use Indian grouping.
- **`reviewChecks`.** These block approval:
  - no part, or a machine with no model;
  - a missing rate, or an empty part;
  - customer name, address or place of supply missing;
  - Unconfirmed masters, or placeholder bank details;
  - no signatory;
  - a total below zero.

  Rule warnings and unchecked form notes are shown, but do not block.
- **`buildQuoteDocument`.** The subject, the model summary, the specification heading and the set-price row all take the model name from one place, and every total is computed. Draft documents have no signature. From revision 1 the subject is marked "(Revised Quotation)".
- **`diffQuoteRevisions`.** It reports:
  - parts added or removed;
  - each part's changes, tagged with the part;
  - customer details and validity once;
  - quotation-level price changes (currency, discount, charges, tax basis, grand total).

## Still the POC's samples (to be confirmed in Masters, Phase 2)

- Energy per kg, metallurgy choices, capacity limits and heater ratings (rule tables).
- Do/Di and the torque limit.
- Motor sizes.
- HSN/SAC suggestions.
- Default terms and charges.
- Tax wording.
- Currency names in words.

## Phase 3: the page code (CHG-000064)

Ported from `poc/document.js`, `poc/drawings.js` and `poc/quote.css` to `packages/shared/src/quotation/` (`pages.ts`, `layout.ts`, `drawings.ts`, `pageCss.ts`, `pageAssets.ts`). The page design, section order, tables and page breaking are the POC's. For the 4 sample forms, our pages match the POC page for page (`apps/api/scripts/quote-pdf-compare.ts` draws them side by side: 18, 13, 12 and 13 pages on both sides).

Where it differs from the POC:

- **One combined quotation.** Each part's own sections follow one another, titled with the part ("Machinery: Bill of Materials") when there is more than one part. Profile, customer, offer, terms, Why Testron and the terms and conditions appear once.
- **Content comes from the masters.** Company, letterhead, footer, registration, bank, clauses, terms and conditions (filtered by "applies to") and component makes. Nothing is hard-coded to the UAE company.
- **House additions.**
  - The chosen machine model's summary row and specification sheet, headed from the model's own name.
  - A Component Makes section.
  - A Revision History page from Rev 1.
  - The amount in words.
  - Service engineer day rate and trial days in the terms.
- **The price table is the combined offer.** It uses `buildQuoteDocument`: description with the a), b), c) list, HSN / SAC, quantity, unit, rate and amount, a group row per part, then:
  - total;
  - discount;
  - charges;
  - total before tax;
  - each tax line (CGST + SGST, IGST, VAT, or the export wording);
  - grand total.

  The POC's single "Tax / VAT (n %)" row and its Material column are gone. While a rate is missing, the totals print "Pending" and no amount in words, as in the POC.
- **Commercial terms across parts.** A term the parts share prints once. If the parts differ, it prints per part ("Machinery: 20 weeks …; Spares: 8 weeks …").
- **Warranty wording.** The POC's warranty text pointed at "Clauses 13–15". It now refers to the Standard Terms & Conditions, because the clause numbers depend on the terms master.
- **Drafts.**
  - A DRAFT mark on every page.
  - "DRAFT, NOT APPROVED" on the cover.
  - The number prints as "Draft".
  - The signature line reads "Draft, not for signature".
  - The signatory is never printed on a draft.
- **Section text.**
  - "About Testron Engineering" is now "About Us".
  - The bank warning names the issuing company from the master.
- **Photos.** Drawings are always used until the photo library exists. Uploaded photos are not carried over from the POC.
- **Annexure (the requirement record).** Not printed yet: the POC's `FORMS.answers` page needs the lead's frozen answers, laid out per form. That follows with the wizard (Phase 4).
- **Escaping.** All text is escaped, including drawing labels and master text. The POC escaped most fields but not every master field.
- **Printing.** `layoutQuotePages` is self-contained, so the print browser runs the same code the wizard preview will.
  - The print page has a Content-Security-Policy and is offline.
  - Every request except inline data: images is aborted.
  - The logo and watermark are inline images.
  - The POC's Google Fonts link is gone. Pages print in Calibri where it is installed, otherwise Carlito or a sans-serif fallback, until the owner approves a Carlito font file.

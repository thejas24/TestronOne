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

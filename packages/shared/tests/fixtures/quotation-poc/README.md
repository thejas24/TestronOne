# Quotation POC fixtures (SPEC-0005-ADD-002)

Copied unchanged on 2026-12-24 from the owner's quotation handover
(`quotation-handover/poc` and `quotation-handover/reference`).

- `poc/` is the proof of concept the engine in `packages/shared/src/quotation/` is ported from. It is reference only: it is not built, linted or shipped.
- `reference/expected/` holds the expected engine output for the 8 sample forms, the re-quote R0/R1 pair and the pricing cases. These are test oracles: never edit them to make a test pass.
- `package.json` (added here, not from the handover) only tells Node these POC scripts are CommonJS, because `packages/shared` is an ES module package.
- All sample data is made up (example.com addresses, 000 phone numbers, placeholder bank details).

Left in the handover folder on purpose: `pdf-lib.min.js` (third-party), the blank and filled form PDFs, and the reference quotation PDFs (needed in Phase 3).

The owner's real customer quotations never go in this folder or anywhere in git.

import { LEAD_IMPORT_HEADERS, LEAD_IMPORT_SAMPLE_ROW, type LeadImportResult } from "@testron/shared";

export { IMPORT_MAX_BYTES } from "@testron/shared";

export class ImportFileError extends Error {
  constructor(
    message: string,
    readonly field = "file",
  ) {
    super(message);
  }
}

export function templateRows(): string[][] {
  return [[...LEAD_IMPORT_HEADERS], [...LEAD_IMPORT_SAMPLE_ROW]];
}

function assertCsvFile(file: Express.Multer.File) {
  if (file.buffer.includes(0)) {
    throw new ImportFileError("Upload a CSV file (up to 2 MB).");
  }
  const name = (file.originalname || "").toLowerCase();
  if (!name.endsWith(".csv") && !name.endsWith(".txt")) {
    throw new ImportFileError("Upload a CSV file (up to 2 MB).");
  }
  const mime = (file.mimetype || "").split(";")[0].trim().toLowerCase();
  const allowed = new Set([
    "",
    "text/csv",
    "text/plain",
    "application/csv",
    "application/vnd.ms-excel",
  ]);
  if (mime && !allowed.has(mime)) {
    throw new ImportFileError("Upload a CSV file (up to 2 MB).");
  }
}

export async function importLeadsFromCsv(
  file: Express.Multer.File,
  ownerId: number,
  activeEntityId: number,
  actorId: number,
): Promise<LeadImportResult> {
  // Preserve the caller context in the signature while company matching is gated.
  void ownerId;
  void activeEntityId;
  void actorId;
  assertCsvFile(file);

  // CRM-P0-DB (DB-A, item 2): every qualified Lead now requires a valid same-entity Company
  // (DB-level NOT NULL + composite FK). CSV import has no unambiguous way to map a free-text
  // `company_name` column to a real Company row — no Company lookup/matching capability
  // exists yet, and auto-creating a placeholder Company per row is explicitly disallowed
  // ("do not introduce placeholder Companies for real business records"). Rather than guess a
  // matching heuristic or let every row fail with an opaque FK violation, CSV import is
  // explicitly gated off here until CRM-P1/CRM-P2 defines a real Company-matching workflow.
  throw new ImportFileError(
    "CSV Lead import is temporarily unavailable: every imported Lead now requires a matched " +
      "Company, and that matching capability is not yet implemented (pending CRM-P1/CRM-P2).",
  );

}

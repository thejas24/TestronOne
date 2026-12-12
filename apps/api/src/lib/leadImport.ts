import {
  LEAD_IMPORT_HEADERS,
  LEAD_IMPORT_SAMPLE_ROW,
  IMPORT_MAX_ROWS,
  type LeadImportResult,
} from "@testron/shared";
import { parse } from "csv-parse/sync";
import { z } from "zod";
import { importValue } from "./csvSanitize.js";
import { countryEntityMismatchMessage } from "./countryEntityMismatch.js";
import { resolveEntityIdFromCountry } from "./entityRouting.js";
import { findLeadDuplicates } from "./leadDuplicates.js";
import { normalizeLeadWebsite } from "./leadWebsite.js";
import { authorizeMutation } from "./mutationAuthorization.js";
import { reserveLeadNumbers } from "./numberSequence.js";
import { prisma } from "./prisma.js";

export { IMPORT_MAX_BYTES } from "@testron/shared";

const optionalText = z.string().trim().max(255).optional().default("");

const optionalWebsite = z
  .string()
  .trim()
  .max(255)
  .optional()
  .default("")
  .transform((value) => (value ? normalizeLeadWebsite(value) : ""))
  .refine((value) => value === "" || z.string().url().safeParse(value).success, {
    message: "Invalid website URL",
  });

const importRowSchema = z
  .object({
    customer_name: z.string().trim().min(1).max(255),
    company_name: z.string().trim().min(1).max(255),
    company_address: z.string().trim().min(1),
    city: z.string().trim().min(1).max(255),
    state: z.string().trim().min(1).max(255),
    country: z.string().trim().min(1).max(255),
    contact_person: z.string().trim().min(1).max(255),
    contact_person_designation: optionalText,
    email: z.string().trim().email().max(255),
    phone: z.string().trim().min(1).max(255),
    website: optionalWebsite,
    industry_type: optionalText,
    reference: optionalText,
  })
  .strict();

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

function normalizeHeaderKey(header: string) {
  let value = header.replace(/^\uFEFF/, "").trim();
  if (value.includes(" ")) {
    value = value.replaceAll(" ", "_");
  }
  return value.toLowerCase();
}

function isEmptyRow(cells: string[]) {
  return cells.every((cell) => cell === "");
}

function cellsToRecord(cells: string[]) {
  const record: Record<string, string> = {};
  for (const [index, header] of LEAD_IMPORT_HEADERS.entries()) {
    record[header] = importValue(cells[index] ?? "");
  }
  return record;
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
  assertCsvFile(file);

  let rows: string[][];
  try {
    rows = parse(file.buffer, {
      bom: true,
      relax_column_count: true,
      skip_empty_lines: false,
      relax_quotes: true,
    }) as string[][];
  } catch {
    throw new ImportFileError("The CSV file does not contain a valid header row.");
  }

  if (rows.length === 0) {
    throw new ImportFileError("The CSV file does not contain a valid header row.");
  }

  const headers = (rows[0] ?? []).map((header) => normalizeHeaderKey(String(header ?? "")));
  if (
    headers.length !== LEAD_IMPORT_HEADERS.length ||
    LEAD_IMPORT_HEADERS.some((header, index) => headers[index] !== header)
  ) {
    throw new ImportFileError(
      `The CSV header row must contain these columns in order: ${LEAD_IMPORT_HEADERS.join(", ")}`,
    );
  }

  const dataRows: Array<{ row: number; record: Record<string, string> }> = [];
  for (let index = 1; index < rows.length; index += 1) {
    const rowNumber = index + 1;
    const cells = (rows[index] ?? []).map((cell) => String(cell ?? ""));
    const record = cellsToRecord(cells);
    if (isEmptyRow(LEAD_IMPORT_HEADERS.map((header) => record[header] ?? ""))) {
      continue;
    }
    dataRows.push({ row: rowNumber, record });
  }

  if (dataRows.length > IMPORT_MAX_ROWS) {
    throw new ImportFileError(`The CSV may contain at most ${IMPORT_MAX_ROWS} data rows.`);
  }

  const errors: LeadImportResult["errors"] = [];
  const duplicateWarnings: LeadImportResult["duplicateWarnings"] = [];
  const toInsert: Array<{
    entityId: number;
    customerName: string;
    companyName: string;
    companyAddress: string;
    city: string;
    state: string;
    country: string;
    contactPerson: string;
    contactPersonDesignation: string;
    email: string;
    phone: string;
    website: string;
    industryType: string;
    reference: string;
    status: "new";
    ownerId: number;
  }> = [];

  for (const item of dataRows) {
    const parsed = importRowSchema.safeParse(item.record);
    if (!parsed.success) {
      errors.push({
        row: item.row,
        messages: parsed.error.issues.map((issue) => {
          const field = String(issue.path[0] ?? "row");
          return `${field}: ${issue.message}`;
        }),
      });
      continue;
    }
    const rowEntityId = await resolveEntityIdFromCountry(parsed.data.country);
    if (rowEntityId !== activeEntityId) {
      errors.push({
        row: item.row,
        messages: [`country: ${countryEntityMismatchMessage(rowEntityId, activeEntityId)}`],
      });
      continue;
    }
    const duplicates = await findLeadDuplicates(rowEntityId, {
      email: parsed.data.email,
      phone: parsed.data.phone,
      companyName: parsed.data.company_name,
    });
    if (duplicates.length > 0) {
      duplicateWarnings.push({ row: item.row, duplicates });
    }
    toInsert.push({
      entityId: rowEntityId,
      customerName: parsed.data.customer_name,
      companyName: parsed.data.company_name,
      companyAddress: parsed.data.company_address,
      city: parsed.data.city,
      state: parsed.data.state,
      country: parsed.data.country,
      contactPerson: parsed.data.contact_person,
      contactPersonDesignation: parsed.data.contact_person_designation,
      email: parsed.data.email.toLowerCase(),
      phone: parsed.data.phone,
      website: parsed.data.website,
      industryType: parsed.data.industry_type,
      reference: parsed.data.reference,
      status: "new",
      ownerId,
    });
  }

  if (toInsert.length > 0) {
    // SEC-B: CSV parsing, per-row validation and duplicate-checking above can take a
    // meaningful amount of wall-clock time for a large file — the single middleware-time
    // authorization check at the start of this request could otherwise be stale by the time
    // this bulk write actually runs. Re-check the actor's grant on `activeEntityId`, through
    // `tx`, immediately before the insert, and perform the insert itself inside that same
    // transaction, closing that TOCTOU window the same way the single-record routes do.
    // Partial-failure policy for this bulk operation: it is all-or-nothing — either every row
    // that passed per-row validation above is inserted, or (if the fresh authorization check
    // fails) none of them are; there is no partial commit of some but not all `toInsert` rows.
    const numbers = await reserveLeadNumbers(toInsert.length);
    await prisma.$transaction(async (tx) => {
      await authorizeMutation(tx, { actorId, explicitEntityId: activeEntityId, requiredModule: "leads" });
      await tx.lead.createMany({
        data: toInsert.map((lead, index) => ({ ...lead, leadNumber: numbers[index] })),
      });
    });
  }

  return {
    imported: toInsert.length,
    failed: errors.length,
    errors,
    duplicateWarnings,
  };
}
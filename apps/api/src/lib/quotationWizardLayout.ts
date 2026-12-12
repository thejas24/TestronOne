import type { Prisma } from "@prisma/client";
import {
  isQuotationHeadingMode,
  phase30DefaultHeadingModes,
  QUOTATION_SHEETS,
  validateHeadingModeMap,
  type QuotationHeadingMode,
} from "@testron/shared";
import { prisma } from "./prisma.js";

export const WIZARD_LAYOUT_ROW_ID = 1;

export class QuotationWizardLayoutError extends Error {
  field?: string;
  status: number;

  constructor(message: string, options?: { field?: string; status?: number }) {
    super(message);
    this.name = "QuotationWizardLayoutError";
    this.field = options?.field;
    this.status = options?.status ?? 400;
  }
}

export function parseStoredHeadingModes(raw: Prisma.JsonValue): Record<string, QuotationHeadingMode> {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return phase30DefaultHeadingModes();
  }

  const modes: Record<string, QuotationHeadingMode> = {};
  for (const [id, mode] of Object.entries(raw)) {
    if (typeof mode === "string" && isQuotationHeadingMode(mode)) {
      modes[id] = mode;
    }
  }

  const errors = validateHeadingModeMap(modes);
  if (errors.length > 0) {
    return phase30DefaultHeadingModes();
  }

  return modes;
}

export async function loadWizardHeadingModes(): Promise<Record<string, QuotationHeadingMode>> {
  const row = await prisma.quotationWizardLayout.findUnique({
    where: { id: WIZARD_LAYOUT_ROW_ID },
  });
  if (!row) {
    return phase30DefaultHeadingModes();
  }
  return parseStoredHeadingModes(row.headings);
}

export async function saveWizardHeadingModes(
  modes: Record<string, QuotationHeadingMode>,
  client: Pick<typeof prisma, "quotationWizardLayout"> | Prisma.TransactionClient = prisma,
): Promise<Record<string, QuotationHeadingMode>> {
  const errors = validateHeadingModeMap(modes);
  if (errors.length > 0) {
    throw new QuotationWizardLayoutError(errors[0], { field: "headings" });
  }

  await client.quotationWizardLayout.upsert({
    where: { id: WIZARD_LAYOUT_ROW_ID },
    create: { id: WIZARD_LAYOUT_ROW_ID, headings: modes },
    update: { headings: modes },
  });

  return modes;
}

export function buildQuotationSheetCatalogPayload(
  layout: Record<string, QuotationHeadingMode>,
) {
  return {
    sheets: QUOTATION_SHEETS,
    layout,
  };
}

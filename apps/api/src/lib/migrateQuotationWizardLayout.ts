import { phase30DefaultHeadingModes } from "@testron/shared";
import { WIZARD_LAYOUT_ROW_ID } from "./quotationWizardLayout.js";
import { prisma } from "./prisma.js";

/** Seed the global wizard layout with Phase 30 defaults when missing. */
export async function migrateQuotationWizardLayout() {
  const existing = await prisma.quotationWizardLayout.findUnique({
    where: { id: WIZARD_LAYOUT_ROW_ID },
  });
  if (existing) {
    return;
  }

  await prisma.quotationWizardLayout.create({
    data: {
      id: WIZARD_LAYOUT_ROW_ID,
      headings: phase30DefaultHeadingModes(),
      wizardStepEpoch: 0,
    },
  });
  console.log("Seeded quotation wizard layout with Phase 30 defaults");
}

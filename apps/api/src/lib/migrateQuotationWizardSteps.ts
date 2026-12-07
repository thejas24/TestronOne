import { mapLegacyWizardStep } from "@testron/shared";
import { loadWizardHeadingModes, WIZARD_LAYOUT_ROW_ID } from "./quotationWizardLayout.js";
import { loadIssuableEntities } from "./userPermissions.js";
import { prisma } from "./prisma.js";
import type { PublicUser } from "@testron/shared";

const WIZARD_STEP_EPOCH = 1;

/** Remap Phase 30 wizard step numbers onto layout-driven indices once. */
export async function migrateQuotationWizardSteps() {
  const layoutRow = await prisma.quotationWizardLayout.findUnique({
    where: { id: WIZARD_LAYOUT_ROW_ID },
  });
  if (!layoutRow) {
    return;
  }

  const epoch = (layoutRow as { wizardStepEpoch?: number }).wizardStepEpoch ?? 0;
  if (epoch >= WIZARD_STEP_EPOCH) {
    return;
  }

  const layout = await loadWizardHeadingModes();
  const quotations = await prisma.quotation.findMany({
    select: { id: true, wizardStep: true, preparedById: true },
  });

  for (const row of quotations) {
    if (row.wizardStep > 5) {
      continue;
    }

    const preparer = await prisma.user.findUnique({
      where: { id: row.preparedById },
      select: { id: true, role: true },
    });
    if (!preparer) {
      continue;
    }

    const actor = preparer as PublicUser;
    const issuable = await loadIssuableEntities(actor);
    const includeEntity = issuable.length > 1;
    const mapped = mapLegacyWizardStep(row.wizardStep, layout, includeEntity);
    if (mapped !== row.wizardStep) {
      await prisma.quotation.update({
        where: { id: row.id },
        data: { wizardStep: mapped },
      });
    }
  }

  await prisma.quotationWizardLayout.update({
    where: { id: WIZARD_LAYOUT_ROW_ID },
    data: { wizardStepEpoch: WIZARD_STEP_EPOCH },
  });
  console.log("Remapped quotation wizard steps for layout-driven wizard");
}

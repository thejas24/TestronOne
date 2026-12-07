import type { Lead } from "@prisma/client";
import type { PublicUser } from "@testron/shared";
import {
  allowedTransitions,
  buildWizardVisibleSteps,
  isEntityCode,
  isLeadStatus,
  LEAD_STATUS_LABELS,
  reviewWizardStepIndex,
  type QuotationDetail,
  type QuotationWizardDetail,
} from "@testron/shared";
import { canAccessLead } from "./leadAccess.js";
import { transitionStatus } from "./leadStatus.js";
import { prisma } from "./prisma.js";
import {
  documentSectionSchema,
  quotationDetailInclude,
  quotationDetailToDraftInput,
  autosaveQuotationDraftBodySchema,
  autosaveQuotationDraftSchema,
  saveQuotationDraftData,
  toQuotationDetail,
  wizardStep0Schema,
  type StartQuotationInput,
  type AutosaveQuotationDraftInput,
} from "./quotation.js";
import {
  ensureDraftQuotation,
  issuingEntityNeedsReseed,
  quotationEntityReseedData,
  storedIssuingEntityCode,
} from "./quotationDraft.js";
import { quotationDefaultsForEntity } from "./quotationDefaults.js";
import { getFallbackEntity } from "./entity.js";
import { loadIssuableEntities, userMayIssueFromEntity } from "./userPermissions.js";
import { loadWizardHeadingModes } from "./quotationWizardLayout.js";
import { wizardTemplateDefaults } from "./wizardTemplateDefaults.js";
import {
  applySheetStepSave,
  buildSheetStepSaveSchema,
} from "./quotationWizardSheetSave.js";

export class QuotationWizardError extends Error {
  field?: string;
  status: number;

  constructor(message: string, options?: { field?: string; status?: number }) {
    super(message);
    this.name = "QuotationWizardError";
    this.field = options?.field;
    this.status = options?.status ?? 400;
  }
}

function assertLeadAccess(
  actor: PublicUser,
  lead: { ownerId: number; entityId: number },
  activeEntityId: number,
) {
  if (lead.entityId !== activeEntityId) {
    throw new QuotationWizardError("Quotation not found", { status: 404 });
  }
  if (!canAccessLead(actor, lead, activeEntityId)) {
    throw new QuotationWizardError("Forbidden", { status: 403 });
  }
}

async function toWizardDetail(
  quotationId: number,
  actor: PublicUser,
): Promise<QuotationWizardDetail> {
  const row = await prisma.quotation.findUniqueOrThrow({
    where: { id: quotationId },
    include: quotationDetailInclude(),
  });
  return attachWizardFields(await toQuotationDetail(row), actor, row.issuingEntityCode);
}

export async function attachWizardFields(
  detail: QuotationDetail,
  actor: PublicUser,
  issuingEntityCode: string,
): Promise<QuotationWizardDetail> {
  const fallbackCode = getFallbackEntity()?.code;
  const code = isEntityCode(issuingEntityCode)
    ? issuingEntityCode
    : isEntityCode(detail.lead.entityCode)
      ? detail.lead.entityCode
      : fallbackCode && isEntityCode(fallbackCode)
        ? fallbackCode
        : "uae";
  return {
    ...detail,
    issuableEntities: await loadIssuableEntities(actor),
    entityDefaults: quotationDefaultsForEntity(code),
    templateDefaults: wizardTemplateDefaults(detail.quotation.currency, code),
  };
}

export async function startQuotation(options: {
  leadId: number;
  input: StartQuotationInput;
  actor: PublicUser;
  activeEntityId: number;
}): Promise<QuotationWizardDetail> {
  const lead = await prisma.lead.findUnique({
    where: { id: options.leadId },
    include: { owner: { select: { id: true, name: true } } },
  });
  if (!lead) {
    throw new QuotationWizardError("Quotation not found", { status: 404 });
  }
  assertLeadAccess(options.actor, lead, options.activeEntityId);

  const existing = await prisma.quotation.findUnique({ where: { leadId: lead.id } });
  const code = options.input.issuingEntityCode ?? storedIssuingEntityCode(existing, lead);

  if (!(await userMayIssueFromEntity(options.actor, code))) {
    throw new QuotationWizardError("You cannot issue quotations from that entity.", {
      field: "issuingEntityCode",
      status: 403,
    });
  }

  let working: Lead = lead;
  if (working.status !== "quotation") {
    if (!isLeadStatus(working.status) || !allowedTransitions(working.status).includes("quotation")) {
      throw new QuotationWizardError(
        `Cannot start a quotation from ${isLeadStatus(working.status) ? LEAD_STATUS_LABELS[working.status] : working.status}.`,
        { field: "status" },
      );
    }
    working = await transitionStatus(working, "quotation", options.actor);
  }

  const draft = await ensureDraftQuotation(working, options.actor.id, code);
  return toWizardDetail(draft.id, options.actor);
}

function parseWizardStepIndex(raw: string, maxSavableIndex: number): number {
  const step = Number(raw);
  if (!Number.isInteger(step) || step < 0 || step > maxSavableIndex) {
    throw new QuotationWizardError("Invalid wizard step", { field: "step" });
  }
  return step;
}

export async function saveQuotationWizardStep(options: {
  leadId: number;
  step: string;
  body: unknown;
  actor: PublicUser;
  activeEntityId: number;
}): Promise<QuotationWizardDetail> {
  const layout = await loadWizardHeadingModes();
  const issuableEntities = await loadIssuableEntities(options.actor);
  const includeEntityStep = issuableEntities.length > 1;
  const visibleSteps = buildWizardVisibleSteps(layout, includeEntityStep);
  const reviewIndex = reviewWizardStepIndex(visibleSteps);
  const stepIndex = parseWizardStepIndex(options.step, reviewIndex);
  const stepDef = visibleSteps.find((row) => row.index === stepIndex);
  if (!stepDef) {
    throw new QuotationWizardError("Invalid wizard step", { field: "step" });
  }
  if (stepDef.kind === "review") {
    throw new QuotationWizardError("Review is not saved as a wizard step", { field: "step" });
  }

  const quotation = await prisma.quotation.findFirst({
    where: { leadId: options.leadId },
    include: quotationDetailInclude(),
  });
  if (!quotation) {
    throw new QuotationWizardError("Quotation not found", { status: 404 });
  }
  assertLeadAccess(options.actor, quotation.lead, options.activeEntityId);

  if (quotation.lead.status !== "quotation") {
    throw new QuotationWizardError(
      "Quotations can only be edited while the lead is in Quotation status.",
      { field: "status" },
    );
  }
  if (quotation.status !== "draft") {
    throw new QuotationWizardError("Only draft quotations can be saved.", { field: "status" });
  }

  const nextWizardStep = Math.max(quotation.wizardStep, stepIndex + 1);

  if (stepDef.kind === "entity") {
    const parsed = wizardStep0Schema.safeParse(options.body);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      throw new QuotationWizardError(issue?.message ?? "Invalid input", {
        field: issue?.path.join(".") || "issuingEntityCode",
      });
    }
    const data = parsed.data;
    if (!(await userMayIssueFromEntity(options.actor, data.issuingEntityCode))) {
      throw new QuotationWizardError("You cannot issue quotations from that entity.", {
        field: "issuingEntityCode",
        status: 403,
      });
    }
    const reseed = issuingEntityNeedsReseed(
      quotation.issuingEntityCode,
      data.issuingEntityCode,
      quotation.lead,
    );
    await prisma.quotation.update({
      where: { id: quotation.id },
      data: reseed
        ? { ...quotationEntityReseedData(data.issuingEntityCode), wizardStep: nextWizardStep }
        : { issuingEntityCode: data.issuingEntityCode, wizardStep: nextWizardStep },
    });
    return toWizardDetail(quotation.id, options.actor);
  }

  const sheetId = stepDef.sheetId;
  if (!sheetId) {
    throw new QuotationWizardError("Invalid wizard step", { field: "step" });
  }

  const schema = buildSheetStepSaveSchema(sheetId, layout);
  const parsed = schema.safeParse(options.body ?? {});
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new QuotationWizardError(issue?.message ?? "Invalid input", {
      field: issue?.path.join(".") || "quotation",
    });
  }

  const existingDocumentContent = documentSectionSchema.parse(quotation.documentContent);
  await applySheetStepSave({
    quotationId: quotation.id,
    existingDocumentContent,
    data: parsed.data,
    nextWizardStep,
  });
  return toWizardDetail(quotation.id, options.actor);
}

function mergeAutosaveDraft(
  existing: AutosaveQuotationDraftInput,
  partial: AutosaveQuotationDraftInput,
): AutosaveQuotationDraftInput {
  return {
    ...existing,
    ...partial,
    documentContent: {
      ...existing.documentContent,
      ...partial.documentContent,
      headingOverrides: {
        ...(existing.documentContent.headingOverrides ?? {}),
        ...(partial.documentContent.headingOverrides ?? {}),
      },
    },
    lineItems: partial.lineItems ?? existing.lineItems,
  };
}

export async function autosaveQuotationDraft(options: {
  leadId: number;
  body: unknown;
  actor: PublicUser;
  activeEntityId: number;
}): Promise<QuotationWizardDetail> {
  const quotation = await prisma.quotation.findFirst({
    where: { leadId: options.leadId },
    include: quotationDetailInclude(),
  });
  if (!quotation) {
    throw new QuotationWizardError("Quotation not found", { status: 404 });
  }
  assertLeadAccess(options.actor, quotation.lead, options.activeEntityId);

  if (quotation.lead.status !== "quotation") {
    throw new QuotationWizardError(
      "Quotations can only be edited while the lead is in Quotation status.",
      { field: "status" },
    );
  }
  if (quotation.status !== "draft") {
    throw new QuotationWizardError("Only draft quotations can be saved.", { field: "status" });
  }

  const parsed = autosaveQuotationDraftBodySchema.safeParse(options.body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new QuotationWizardError(issue?.message ?? "Invalid input", {
      field: issue?.path.join(".") || "quotation",
    });
  }

  const { wizardStep, ...draftFields } = parsed.data;
  const existingDetail = await toQuotationDetail(quotation);
  const existingInput = quotationDetailToDraftInput(existingDetail);
  const merged = mergeAutosaveDraft(
    autosaveQuotationDraftSchema.parse(existingInput),
    draftFields,
  );
  const nextWizardStep =
    wizardStep != null
      ? Math.max(quotation.wizardStep, wizardStep + 1)
      : quotation.wizardStep;

  await prisma.$transaction(async (tx) => {
    await saveQuotationDraftData(tx, quotation.id, merged);
    await tx.quotation.update({
      where: { id: quotation.id },
      data: { wizardStep: nextWizardStep },
    });
  });

  return toWizardDetail(quotation.id, options.actor);
}

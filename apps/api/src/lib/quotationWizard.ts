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
  authorizeMutation,
  authorizeQuotationTarget,
  findSoleQuotationForLead,
  MutationAuthorizationError,
} from "./mutationAuthorization.js";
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
  // Initial, feedback-only check: lets an unauthorized caller get a clean 403/404 without
  // paying for a transaction. Not authoritative — the authoritative re-check runs fresh,
  // inside the same transaction as the write, below.
  const initialCheck = await prisma.lead.findUnique({
    where: { id: options.leadId },
    include: { owner: { select: { id: true, name: true } } },
  });
  if (!initialCheck) {
    throw new QuotationWizardError("Quotation not found", { status: 404 });
  }
  assertLeadAccess(options.actor, initialCheck, options.activeEntityId);

  let existing;
  try {
    existing = await findSoleQuotationForLead(prisma, initialCheck.id);
  } catch (cause) {
    if (cause instanceof MutationAuthorizationError) {
      throw new QuotationWizardError(cause.message, { status: cause.status });
    }
    throw cause;
  }
  const code = options.input.issuingEntityCode ?? storedIssuingEntityCode(existing, initialCheck);

  if (!(await userMayIssueFromEntity(options.actor, code))) {
    throw new QuotationWizardError("You cannot issue quotations from that entity.", {
      field: "issuingEntityCode",
      status: 403,
    });
  }

  const draftId = await prisma.$transaction(async (tx) => {
    const authorized = await authorizeMutation(tx, {
          actorId: options.actor.id,
          explicitEntityId: options.activeEntityId,
          requiredModule: "quotations",
        });
    const lead = await tx.lead.findFirst({ where: { id: options.leadId, entityId: authorized.entityId } });
    if (!lead) {
      throw new MutationAuthorizationError("Quotation not found", 404);
    }
    if (!canAccessLead(authorized.actor, lead, authorized.entityId)) {
      throw new MutationAuthorizationError("Forbidden", 403);
    }
    // final-verification-correction item 6: issuing-entity eligibility is re-checked here, fresh
    // through `tx`, not trusted from the pre-transaction check above — a grant revoked between
    // that check and this write must not slip through.
    if (!(await userMayIssueFromEntity(authorized.actor, code, tx))) {
      throw new MutationAuthorizationError("You cannot issue quotations from that entity.", 403, "issuingEntityCode");
    }

    let working: Lead = lead;
    if (working.status !== "quotation") {
      if (!isLeadStatus(working.status) || !allowedTransitions(working.status).includes("quotation")) {
        throw new MutationAuthorizationError(
          `Cannot start a quotation from ${isLeadStatus(working.status) ? LEAD_STATUS_LABELS[working.status] : working.status}.`,
          400,
          "status",
        );
      }
      working = await transitionStatus(working, "quotation", authorized.actor, null, undefined, tx);
    }

    const draft = await ensureDraftQuotation(working, authorized.actor.id, code, tx);
    return draft.id;
  }).catch((cause) => {
    if (cause instanceof MutationAuthorizationError) {
      throw new QuotationWizardError(cause.message, { field: cause.field, status: cause.status });
    }
    throw cause;
  });

  return toWizardDetail(draftId, options.actor);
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

  // Initial, feedback-only check: not authoritative — see startQuotation's identical note.
  const initialCheck = await prisma.quotation.findFirst({
    where: { leadId: options.leadId },
    include: quotationDetailInclude(),
  });
  if (!initialCheck) {
    throw new QuotationWizardError("Quotation not found", { status: 404 });
  }
  assertLeadAccess(options.actor, initialCheck.lead, options.activeEntityId);

  // Entity-step and business-rule validation happen outside the transaction (they only parse
  // the request body against the layout/entity-issuance rules, with no state mutation), but the
  // actual write — along with a fresh re-check of the lead/quotation's own state — runs inside
  // one transaction below, re-loaded fresh via authorizeQuotationTarget rather than trusting the
  // `initialCheck` read above.
  let entityStepData: { issuingEntityCode: string } | null = null;
  let sheetStepParsed: unknown = null;
  if (stepDef.kind === "entity") {
    const parsed = wizardStep0Schema.safeParse(options.body);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      throw new QuotationWizardError(issue?.message ?? "Invalid input", {
        field: issue?.path.join(".") || "issuingEntityCode",
      });
    }
    if (!(await userMayIssueFromEntity(options.actor, parsed.data.issuingEntityCode))) {
      throw new QuotationWizardError("You cannot issue quotations from that entity.", {
        field: "issuingEntityCode",
        status: 403,
      });
    }
    entityStepData = parsed.data;
  } else {
    const sheetId = stepDef.sheetId ?? null;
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
    sheetStepParsed = parsed.data;
  }

  const quotationId = await prisma.$transaction(async (tx) => {
    const authorized = await authorizeMutation(tx, {
          actorId: options.actor.id,
          explicitEntityId: options.activeEntityId,
          requiredModule: "quotations",
        });
    const { lead, quotation } = await authorizeQuotationTarget(tx, options.leadId, authorized.actor, authorized.entityId);

    if (lead.status !== "quotation") {
      throw new MutationAuthorizationError(
        "Quotations can only be edited while the lead is in Quotation status.",
        400,
        "status",
      );
    }
    if (quotation.status !== "draft") {
      throw new MutationAuthorizationError("Only draft quotations can be saved.", 400, "status");
    }

    const nextWizardStep = Math.max(quotation.wizardStep, stepIndex + 1);

    if (entityStepData) {
      // final-verification-correction item 6: re-checked fresh through `tx`, not trusted from
      // the pre-transaction check earlier in this function.
      if (!(await userMayIssueFromEntity(authorized.actor, entityStepData.issuingEntityCode, tx))) {
        throw new MutationAuthorizationError("You cannot issue quotations from that entity.", 403, "issuingEntityCode");
      }
      const reseed = issuingEntityNeedsReseed(quotation.issuingEntityCode, entityStepData.issuingEntityCode, lead);
      await tx.quotation.update({
        where: { id: quotation.id },
        data: reseed
          ? { ...quotationEntityReseedData(entityStepData.issuingEntityCode), wizardStep: nextWizardStep }
          : { issuingEntityCode: entityStepData.issuingEntityCode, wizardStep: nextWizardStep },
      });
      return quotation.id;
    }

    const existingDocumentContent = documentSectionSchema.parse(quotation.documentContent);
    await applySheetStepSave(
      {
        quotationId: quotation.id,
        existingDocumentContent,
        data: sheetStepParsed as Parameters<typeof applySheetStepSave>[0]["data"],
        nextWizardStep,
      },
      tx,
    );
    return quotation.id;
  }).catch((cause) => {
    if (cause instanceof MutationAuthorizationError) {
      throw new QuotationWizardError(cause.message, { field: cause.field, status: cause.status });
    }
    throw cause;
  });

  return toWizardDetail(quotationId, options.actor);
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
  // Initial, feedback-only check: not authoritative — see startQuotation's identical note.
  const initialCheck = await prisma.quotation.findFirst({
    where: { leadId: options.leadId },
    include: quotationDetailInclude(),
  });
  if (!initialCheck) {
    throw new QuotationWizardError("Quotation not found", { status: 404 });
  }
  assertLeadAccess(options.actor, initialCheck.lead, options.activeEntityId);

  const parsed = autosaveQuotationDraftBodySchema.safeParse(options.body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new QuotationWizardError(issue?.message ?? "Invalid input", {
      field: issue?.path.join(".") || "quotation",
    });
  }

  const { wizardStep, ...draftFields } = parsed.data;
  const existingDetail = await toQuotationDetail(initialCheck);
  const existingInput = quotationDetailToDraftInput(existingDetail);
  const merged = mergeAutosaveDraft(
    autosaveQuotationDraftSchema.parse(existingInput),
    draftFields,
  );

  const quotationId = await prisma.$transaction(async (tx) => {
    const authorized = await authorizeMutation(tx, {
          actorId: options.actor.id,
          explicitEntityId: options.activeEntityId,
          requiredModule: "quotations",
        });
    const { lead, quotation } = await authorizeQuotationTarget(tx, options.leadId, authorized.actor, authorized.entityId);

    if (lead.status !== "quotation") {
      throw new MutationAuthorizationError(
        "Quotations can only be edited while the lead is in Quotation status.",
        400,
        "status",
      );
    }
    if (quotation.status !== "draft") {
      throw new MutationAuthorizationError("Only draft quotations can be saved.", 400, "status");
    }

    const nextWizardStep =
      wizardStep != null ? Math.max(quotation.wizardStep, wizardStep + 1) : quotation.wizardStep;

    await saveQuotationDraftData(tx, quotation.id, merged);
    await tx.quotation.update({
      where: { id: quotation.id },
      data: { wizardStep: nextWizardStep },
    });
    return quotation.id;
  }).catch((cause) => {
    if (cause instanceof MutationAuthorizationError) {
      throw new QuotationWizardError(cause.message, { field: cause.field, status: cause.status });
    }
    throw cause;
  });

  return toWizardDetail(quotationId, options.actor);
}

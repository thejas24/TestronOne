import { Prisma } from "@prisma/client";
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import type { PublicUser } from "@testron/shared";
import { buildQuotePages, isTwoDecimalCurrency, requestedCurrency, normalizeRate, quotePdfFileName, toBaseMinor, type QuoteState } from "@testron/shared/quotation";
import { convertDraftAmounts } from "../lib/quoteCurrencyConvert.js";
import { activeRate, quoteCurrencies } from "../lib/exchangeRates.js";
import { fieldError } from "../lib/http.js";
import { canAccessLead, parseLeadId, visibleLeadWhere } from "../lib/leadAccess.js";
import { recordActivity, transitionStatus } from "../lib/leadStatus.js";
import { authorizeLeadTarget, authorizeMutation, MutationAuthorizationError } from "../lib/mutationAuthorization.js";
import { prisma } from "../lib/prisma.js";
import { draftMastersChanged, quoteDocContext, quotePagesSource } from "../lib/quoteDocument.js";
import { renderQuotePdf } from "../lib/quotationPdf/quotePdf.js";
import { QuotationPdfError } from "../lib/quotationPdf/types.js";
import {
  OPEN_REVISION_STATUSES,
  allocateQuoteNumber,
  answersOfVersion,
  buildDraftState,
  currentRuleState,
  checkDraftState,
  frozenTypesOf,
  isQuotePartType,
  partsFromRequirement,
  partsOfState,
  toQuoteSummary,
  toRevisionSummary,
  stableJson,
} from "../lib/quotes.js";
import { freezeRequirement } from "../lib/requirementFreeze.js";
import { lostReasonLabel } from "../lib/companyMasterLists.js";
import { readDealInput } from "../lib/dealValue.js";
import { unlinkStoredFiles } from "../lib/documents.js";
import { storeQuoteUpload } from "../lib/uploads.js";
import {
  REQUOTE_CATEGORIES,
  ReviewBlockedError,
  SENT_CHANNELS,
  assertNoBlockingIssues,
  entityToday,
  evaluateRevision,
  isApprover,
  quoteLinesOf,
  sha256Hex,
  validUntilOf,
} from "../lib/quoteWorkflow.js";
import { fillCatalogueLines, freezeCosting } from "../lib/quoteCosting.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireEntity } from "../middleware/requireEntity.js";
import { requireFreshPassword } from "../middleware/requireFreshPassword.js";
import { requireModule } from "../middleware/requireModule.js";
import { requireRole } from "../middleware/requireRole.js";

/**
 * SPEC-0005-ADD-002 Phase 2: quotations (the new Quote* tables). Ready-to-quote list, start a draft,
 * autosave, start over, discard, list and detail; Phase 3 adds the draft preview PDF; Phase 4 the
 * wizard's document context and the summary counts; Phase 5 submit, return, approve (numbers the
 * quote, prints and stores the PDF), mark as sent, the customer's outcome and Re-Quote.
 * Every write re-checks the actor, entity, module and lead inside its own transaction.
 */
export const quotesRouter = Router();

quotesRouter.use(requireAuth, requireFreshPassword, requireRole("admin", "sales", "super_admin"), requireEntity, requireModule("quotations"));

const actor = (res: Response): PublicUser => res.locals.user;
const activeEntityId = (res: Response): number => res.locals.entityId as number;

function sendError(res: Response, error: MutationAuthorizationError) {
  if (error instanceof ReviewBlockedError) {
    res.status(error.status).json({ error: error.message, code: error.code, issues: error.issues });
    return;
  }
  res.status(error.status).json(error.field ? { error: error.message, field: error.field } : { error: error.message });
}

const ALREADY_STARTED = "This lead already has a quotation. Open it from the Quotations list.";

function isUniqueViolation(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

/**
 * Runs a quote write: fresh actor/entity/module check, then the quote and its lead re-read inside
 * the same transaction (Sales only on leads they own; never another entity's quote).
 */
/** As quoteMutation, but throws instead of answering (for multi-step work such as approval). */
async function inQuoteTx<T>(
  id: number,
  res: Response,
  work: (tx: Prisma.TransactionClient, ctx: { user: PublicUser; quote: NonNullable<Awaited<ReturnType<typeof prisma.quote.findFirst>>>; lead: Awaited<ReturnType<typeof authorizeLeadTarget>> }) => Promise<T>,
): Promise<T> {
  const user = actor(res);
  return prisma.$transaction(async (tx) => {
    const authorized = await authorizeMutation(tx, { actorId: user.id, explicitEntityId: activeEntityId(res), requiredModule: "quotations" });
    const quote = await tx.quote.findFirst({ where: { id, entityId: authorized.entityId } });
    if (!quote) throw new MutationAuthorizationError("Quotation not found", 404);
    const lead = await authorizeLeadTarget(tx, quote.leadId, authorized.actor, authorized.entityId);
    return work(tx, { user: authorized.actor, quote, lead });
  });
}

async function quoteMutation<T>(
  req: Request,
  res: Response,
  work: (tx: Prisma.TransactionClient, ctx: { user: PublicUser; quote: NonNullable<Awaited<ReturnType<typeof prisma.quote.findFirst>>>; lead: Awaited<ReturnType<typeof authorizeLeadTarget>> }) => Promise<T>,
): Promise<T | undefined> {
  const id = parseLeadId(String(req.params.id));
  if (id === null) {
    res.status(400).json({ error: "Invalid quotation" });
    return undefined;
  }
  const user = actor(res);
  try {
    return await prisma.$transaction(async (tx) => {
      const authorized = await authorizeMutation(tx, { actorId: user.id, explicitEntityId: activeEntityId(res), requiredModule: "quotations" });
      const quote = await tx.quote.findFirst({ where: { id, entityId: authorized.entityId } });
      if (!quote) throw new MutationAuthorizationError("Quotation not found", 404);
      const lead = await authorizeLeadTarget(tx, quote.leadId, authorized.actor, authorized.entityId);
      return work(tx, { user: authorized.actor, quote, lead });
    });
  } catch (error) {
    if (error instanceof MutationAuthorizationError) {
      sendError(res, error);
      return undefined;
    }
    throw error;
  }
}

async function openRevision(tx: Prisma.TransactionClient, quoteId: number) {
  return tx.quoteRevision.findFirst({ where: { quoteId, status: { in: [...OPEN_REVISION_STATUSES] } } });
}

/** Leads at the Quotation stage that this user can see and that have no quotation yet. */
quotesRouter.get("/ready", async (_req, res) => {
  const user = actor(res);
  const leads = await prisma.lead.findMany({
    where: { ...visibleLeadWhere(user, activeEntityId(res)), status: "quotation", quotes: { none: { status: { not: "cancelled" } } } },
    orderBy: { updatedAt: "desc" },
    take: 200,
    select: {
      id: true,
      leadNumber: true,
      companyName: true,
      customerName: true,
      requirementTypes: true,
      updatedAt: true,
      owner: { select: { id: true, name: true } },
      requirementVersions: { orderBy: { version: "desc" }, take: 1, select: { version: true, requirementTypes: true, answers: true, createdAt: true } },
    },
  });
  // SPEC-0005-ADD-004: the currencies a new quotation can be started in.
  const base = await prisma.entityConfiguration.findUnique({ where: { entityId: activeEntityId(res) }, select: { baseCurrency: true } });
  const currencies = base?.baseCurrency ? await quoteCurrencies(prisma, activeEntityId(res), base.baseCurrency) : [];
  res.setHeader("Cache-Control", "no-store");
  res.json({
    currencies,
    leads: leads.map((l) => {
      const frozen = l.requirementVersions[0];
      return {
        id: l.id,
        leadNumber: l.leadNumber,
        companyName: l.companyName,
        customerName: l.customerName,
        owner: l.owner,
        requirementTypes: frozenTypesOf(frozen ?? l),
        frozenAt: frozen?.createdAt.toISOString() ?? null,
        requirementVersion: frozen?.version ?? null,
        // CHG-000072: the currency the customer asked for in the requirement form, if any.
        requestedCurrency: frozen ? requestedCurrency(frozenTypesOf(frozen), answersOfVersion(frozen)) : null,
      };
    }),
  });
});

/** Quotations of leads this user can see (cancelled ones only when asked). */
quotesRouter.get("/", async (req, res) => {
  const user = actor(res);
  const includeCancelled = req.query.includeCancelled === "true";
  const leadIdRaw = typeof req.query.leadId === "string" ? parseLeadId(req.query.leadId) : null;
  const quotes = await prisma.quote.findMany({
    where: {
      entityId: activeEntityId(res),
      lead: visibleLeadWhere(user, activeEntityId(res)),
      ...(includeCancelled ? {} : { status: { not: "cancelled" } }),
      ...(leadIdRaw !== null ? { leadId: leadIdRaw } : {}),
    },
    orderBy: { updatedAt: "desc" },
    take: 200,
    include: {
      lead: { select: { id: true, leadNumber: true, companyName: true, status: true, owner: { select: { id: true, name: true } } } },
      revisions: { where: { status: { not: "discarded" } }, orderBy: { revision: "desc" }, take: 1, include: { createdBy: { select: { id: true, name: true } }, document: { select: { id: true, originalName: true, size: true } } } },
    },
  });
  res.setHeader("Cache-Control", "no-store");
  res.json({
    quotes: quotes.map((q) => ({
      ...toQuoteSummary(q),
      lead: q.lead,
      current: q.revisions[0] ? toRevisionSummary(q.revisions[0]) : null,
    })),
  });
});

const startSchema = z
  .object({
    leadId: z.number().int().positive(),
    parts: z.array(z.string().refine(isQuotePartType, "Unknown part")).min(1).max(4).optional(),
    enquiryRef: z.string().trim().max(200).optional(),
    /** SPEC-0005-ADD-004: the quote currency; the entity's base currency when left out. */
    currency: z.string().trim().toUpperCase().length(3).optional(),
  })
  .strict();

/**
 * SPEC-0005-ADD-004: the currency fields of a revision. A rate typed for this quotation is used as
 * it is (source "manual", Masters need not have the currency); otherwise the currency must have an
 * active rate in Masters (copied, source "master"). The base currency needs no rate. Only
 * currencies with 2 decimals can be quoted, as all amounts are kept in hundredths.
 */
async function currencyFields(tx: Prisma.TransactionClient, entityId: number, base: string, currency: string, typedRate?: string | null) {
  if (currency === base) return { currency, baseCurrency: base, exchangeRate: null, exchangeRateSource: null };
  if (!ISO_CODES.has(currency)) throw new MutationAuthorizationError("Choose a valid currency code (ISO 4217), e.g. USD.", 400, "currency");
  if (!isTwoDecimalCurrency(currency)) throw new MutationAuthorizationError(`${currency} amounts do not have 2 decimals, so quotations cannot use it yet.`, 400, "currency");
  const master = await activeRate(tx, entityId, currency);
  if (typedRate !== undefined && typedRate !== null) {
    const rate = normalizeRate(typedRate);
    if (!rate) throw new MutationAuthorizationError("Enter a positive rate with at most 6 decimal places.", 400, "rate");
    return { currency, baseCurrency: base, exchangeRate: rate, exchangeRateSource: master && rate === master.rate ? "master" : "manual" };
  }
  if (!master) throw new MutationAuthorizationError(`${currency} has no rate in Masters. Add it under Masters → Exchange Rates, or type a rate for this quotation.`, 409, "currency");
  return { currency, baseCurrency: base, exchangeRate: master.rate, exchangeRateSource: "master" };
}

const ISO_CODES: ReadonlySet<string> = new Set(Intl.supportedValuesOf("currency").map((c) => c.toUpperCase()));

/**
 * Starts the quotation for a ready lead: re-checks the lead (Quotation stage, visible, no quotation
 * yet) and creates the quote with Rev 0 as a draft, pre-filled from the frozen requirement. Two
 * users starting the same lead at once still get one quote (partial unique index + re-check).
 */
quotesRouter.post("/", async (req, res) => {
  const parsed = startSchema.safeParse(req.body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    fieldError(res, String(issue?.path[0] ?? "leadId"), issue?.message ?? "Invalid request");
    return;
  }
  const user = actor(res);
  try {
    const created = await prisma.$transaction(async (tx) => {
      const authorized = await authorizeMutation(tx, { actorId: user.id, explicitEntityId: activeEntityId(res), requiredModule: "quotations" });
      const lead = await authorizeLeadTarget(tx, parsed.data.leadId, authorized.actor, authorized.entityId);
      if (lead.status !== "quotation") {
        throw new MutationAuthorizationError("Move the lead to the Quotation stage first.", 409, "leadId");
      }
      if (await tx.quote.count({ where: { leadId: lead.id, status: { not: "cancelled" } } })) {
        throw new MutationAuthorizationError(ALREADY_STARTED, 409, "leadId");
      }
      // A lead moved to Quotation before this module existed has no saved requirement yet.
      const version =
        (await tx.requirementVersion.findFirst({ where: { leadId: lead.id }, orderBy: { version: "desc" } })) ??
        (await freezeRequirement(tx, lead, authorized.actor.id, "quotation_stage"));
      const parts = parsed.data.parts?.filter(isQuotePartType) ?? partsFromRequirement(frozenTypesOf(version));
      const { state, currency: base } = await buildDraftState(tx, lead.entityId, [...new Set(parts)], answersOfVersion(version));
      const money = await currencyFields(tx, lead.entityId, base, parsed.data.currency ?? base);
      state.f.currency = money.currency;
      const quote = await tx.quote.create({
        data: { entityId: lead.entityId, leadId: lead.id, companyId: lead.companyId, enquiryRef: parsed.data.enquiryRef ?? "", createdById: authorized.actor.id },
      });
      const revision = await tx.quoteRevision.create({
        data: { entityId: lead.entityId, quoteId: quote.id, revision: 0, requirementVersionId: version.id, state: state as object, ...money, createdById: authorized.actor.id },
      });
      await tx.quoteEvent.create({
        data: { entityId: lead.entityId, quoteId: quote.id, quoteRevisionId: revision.id, type: "created", actorId: authorized.actor.id, data: { parts: partsOfState(state), requirementVersion: version.version } },
      });
      await recordActivity({ leadId: lead.id, type: "note", summary: "Quotation draft started.", actorId: authorized.actor.id }, tx);
      return { quote, revision };
    });
    res.status(201).json({ quote: toQuoteSummary(created.quote), revision: { ...toRevisionSummary(created.revision), state: created.revision.state, wizardStep: 0, lockVersion: created.revision.lockVersion } });
  } catch (error) {
    if (error instanceof MutationAuthorizationError) {
      sendError(res, error);
      return;
    }
    if (isUniqueViolation(error)) {
      res.status(409).json({ error: ALREADY_STARTED, field: "leadId" });
      return;
    }
    throw error;
  }
});

/** One quotation with its revisions, history and the open draft's wizard state. */
quotesRouter.get("/:id", async (req, res) => {
  const id = parseLeadId(String(req.params.id));
  if (id === null) {
    res.status(400).json({ error: "Invalid quotation" });
    return;
  }
  const user = actor(res);
  const quote = await prisma.quote.findFirst({
    where: { id, entityId: activeEntityId(res) },
    include: {
      lead: { select: { id: true, entityId: true, ownerId: true, leadNumber: true, companyName: true, customerName: true, status: true, industryType: true } },
      revisions: { orderBy: { revision: "asc" }, include: { createdBy: { select: { id: true, name: true } }, updatedBy: { select: { id: true, name: true } }, approvedBy: { select: { id: true, name: true } }, document: { select: { id: true, originalName: true, size: true } }, requirementVersion: true } },
      events: { orderBy: { createdAt: "asc" }, include: { actor: { select: { id: true, name: true } } } },
    },
  });
  if (!quote || !canAccessLead(user, quote.lead, activeEntityId(res))) {
    res.status(404).json({ error: "Quotation not found" });
    return;
  }
  const open = quote.revisions.find((r) => (OPEN_REVISION_STATUSES as readonly string[]).includes(r.status));
  const frozen = open?.requirementVersion ?? quote.revisions.at(-1)?.requirementVersion ?? null;
  // CHG-000086: the masters this draft's copy no longer matches (any revision), so the wizard can offer Use Current Masters.
  const mastersChanged = open?.status === "draft" ? await draftMastersChanged(prisma, quote.entityId, open) : [];
  res.setHeader("Cache-Control", "no-store");
  res.json({
    quote: {
      ...toQuoteSummary(quote),
      lead: { id: quote.lead.id, leadNumber: quote.lead.leadNumber, companyName: quote.lead.companyName, customerName: quote.lead.customerName, status: quote.lead.status, industryType: quote.lead.industryType ?? "" },
      revisions: quote.revisions.map(toRevisionSummary),
      open: open ? { id: open.id, revision: open.revision, status: open.status, state: open.state, wizardStep: open.wizardStep, lockVersion: open.lockVersion, updatedAt: open.updatedAt.toISOString(), updatedBy: open.updatedBy ?? open.createdBy, mastersChanged } : null,
      requirement: frozen
        ? { version: frozen.version, requirementTypes: frozenTypesOf(frozen), answers: answersOfVersion(frozen), formRevisions: frozen.formRevisions, frozenAt: frozen.createdAt.toISOString() }
        : null,
      events: quote.events.map((e) => ({ id: e.id, type: e.type, revisionId: e.quoteRevisionId, comment: e.comment, data: e.data, actor: e.actor, createdAt: e.createdAt.toISOString() })),
    },
  });
});

const draftSchema = z
  .object({
    lockVersion: z.number().int().positive(),
    state: z.unknown(),
    wizardStep: z.number().int().min(0).max(20).optional(),
  })
  .strict();

/**
 * Autosave. A save naming an older lockVersion is refused with the current one, never merged, so
 * two tabs (or two people) can never silently overwrite each other.
 */
quotesRouter.put("/:id/draft", async (req, res) => {
  const parsed = draftSchema.safeParse(req.body);
  if (!parsed.success) {
    fieldError(res, String(parsed.error.issues[0]?.path[0] ?? "state"), "Invalid draft");
    return;
  }
  const result = await quoteMutation(req, res, async (tx, { quote, user }) => {
    const open = await openRevision(tx, quote.id);
    if (!open) throw new MutationAuthorizationError("This quotation has no draft to save.", 409);
    if (open.status !== "draft") throw new MutationAuthorizationError("This revision is waiting for approval and cannot be changed.", 409);
    // CHG-000072: the engineering rule tables (state.m) and the currency are the server's: the copy
    // the browser sends back is ignored. Start, Start Over and Use Current Masters set them.
    const sent = checkDraftState(parsed.data.state);
    const stored = open.state as unknown as Partial<QuoteState> | null;
    const state = await fillCatalogueLines(tx, quote.entityId, { ...sent, m: stored?.m ?? sent.m, f: { ...sent.f, currency: open.currency } });
    // CHG-000089: the stored draft through the same steps, so a save that changes nothing compares equal.
    let before: unknown = stored;
    try {
      const was = checkDraftState(stored);
      before = await fillCatalogueLines(tx, quote.entityId, { ...was, m: stored?.m ?? was.m, f: { ...was.f, currency: open.currency } });
    } catch { /* an older stored shape: any save counts as a change */ }
    const saved = await tx.quoteRevision.updateMany({
      where: { id: open.id, status: "draft", lockVersion: parsed.data.lockVersion },
      // CHG-000089: only a change to the draft itself names you as its last saver; moving between steps does not.
      data: { state: state as object, wizardStep: parsed.data.wizardStep ?? open.wizardStep, ...(stableJson(state) !== stableJson(before) ? { updatedById: user.id } : {}), lockVersion: { increment: 1 } },
    });
    if (saved.count === 0) {
      throw new MutationAuthorizationError("Someone else changed this draft. Reload to see their changes.", 409, "lockVersion");
    }
    await tx.quote.update({ where: { id: quote.id }, data: { updatedAt: new Date() } });
    return tx.quoteRevision.findUniqueOrThrow({ where: { id: open.id } });
  });
  if (result) {
    res.json({ revision: { id: result.id, lockVersion: result.lockVersion, wizardStep: result.wizardStep, updatedAt: result.updatedAt.toISOString() } });
  }
});

const startOverSchema = z.object({ lockVersion: z.number().int().positive() }).strict();

/** Start Over: rebuilds the draft from the frozen requirement (Rev 0) or the last issued revision. */
quotesRouter.post("/:id/start-over", async (req, res) => {
  const parsed = startOverSchema.safeParse(req.body);
  if (!parsed.success) {
    fieldError(res, "lockVersion", "Reload the draft and try again.");
    return;
  }
  const result = await quoteMutation(req, res, async (tx, { quote, user }) => {
    const open = await openRevision(tx, quote.id);
    if (!open || open.status !== "draft") throw new MutationAuthorizationError("This quotation has no draft to start over.", 409);
    let state: Prisma.InputJsonValue;
    const issued = open.revision > 0 ? await tx.quoteRevision.findFirst({ where: { quoteId: quote.id, status: { in: ["issued", "superseded"] } }, orderBy: { revision: "desc" } }) : null;
    const base = open.baseCurrency ?? open.currency;
    if (issued) {
      // CHG-000072: the issued amounts move to the draft's currency and rate when either changed since.
      const copied = issued.state as unknown as QuoteState;
      const from = { base, currency: issued.currency, rate: issued.currency === base ? null : issued.exchangeRate };
      const to = { base, currency: open.currency, rate: open.currency === base ? null : open.exchangeRate };
      const moved = from.currency !== to.currency || from.rate !== to.rate;
      if (moved && ((from.currency !== base && !from.rate) || (to.currency !== base && !to.rate))) {
        throw new MutationAuthorizationError("The amounts cannot be converted because a rate is missing. Set the rate first.", 409, "rate");
      }
      const next = moved ? (await convertDraftAmounts(tx, quote.entityId, copied, from, to)).state : copied;
      state = { ...next, f: { ...next.f, currency: open.currency } } as unknown as Prisma.InputJsonValue;
    } else {
      const version = open.requirementVersionId ? await tx.requirementVersion.findUnique({ where: { id: open.requirementVersionId } }) : null;
      if (!version) throw new MutationAuthorizationError("The frozen requirement for this draft was not found.", 409);
      const fromRequirement = partsFromRequirement(frozenTypesOf(version));
      const parts = fromRequirement.length ? fromRequirement : partsOfState(open.state);
      const rebuilt = (await buildDraftState(tx, quote.entityId, parts, answersOfVersion(version))).state;
      state = { ...rebuilt, f: { ...rebuilt.f, currency: open.currency } } as object;
    }
    const saved = await tx.quoteRevision.updateMany({
      where: { id: open.id, status: "draft", lockVersion: parsed.data.lockVersion },
      data: { state, wizardStep: 0, updatedById: user.id, lockVersion: { increment: 1 } },
    });
    if (saved.count === 0) throw new MutationAuthorizationError("Someone else changed this draft. Reload to see their changes.", 409, "lockVersion");
    await tx.quoteEvent.create({ data: { entityId: quote.entityId, quoteId: quote.id, quoteRevisionId: open.id, type: "started_over", actorId: user.id } });
    return tx.quoteRevision.findUniqueOrThrow({ where: { id: open.id } });
  });
  if (result) {
    res.json({ revision: { id: result.id, state: result.state, wizardStep: result.wizardStep, lockVersion: result.lockVersion, updatedAt: result.updatedAt.toISOString() } });
  }
});

const discardSchema = z.object({ reason: z.string().trim().max(500).optional() }).strict();

/**
 * Discard Draft. Rev 0: the quote is cancelled (no number was ever given) and the lead is ready to
 * quote again. A Re-Quote draft: the last issued revision stays the valid offer and the lead
 * returns to Quotation Released. The discarded revision and the history are kept.
 */
quotesRouter.post("/:id/discard", async (req, res) => {
  const parsed = discardSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    fieldError(res, "reason", "Reason must be 500 characters or fewer.");
    return;
  }
  const reason = parsed.data.reason || null;
  const result = await quoteMutation(req, res, async (tx, { quote, lead, user }) => {
    const open = await openRevision(tx, quote.id);
    if (!open) throw new MutationAuthorizationError("This quotation has no draft to discard.", 409);
    if (open.status !== "draft") throw new MutationAuthorizationError("This revision is waiting for approval. Ask the approver to return it first.", 409);
    const now = new Date();
    await tx.quoteRevision.update({ where: { id: open.id }, data: { status: "discarded", discardedById: user.id, discardedAt: now, discardReason: reason } });
    await tx.quoteEvent.create({ data: { entityId: quote.entityId, quoteId: quote.id, quoteRevisionId: open.id, type: "discarded", actorId: user.id, comment: reason } });
    const issued = await tx.quoteRevision.count({ where: { quoteId: quote.id, status: { in: ["issued", "superseded"] } } });
    if (issued === 0) {
      await tx.quote.update({ where: { id: quote.id }, data: { status: "cancelled", cancelledAt: now, cancelledById: user.id, cancelReason: reason } });
      await tx.quoteEvent.create({ data: { entityId: quote.entityId, quoteId: quote.id, type: "cancelled", actorId: user.id, comment: reason } });
      await recordActivity({ leadId: lead.id, type: "note", summary: `Quotation draft discarded.${reason ? ` Reason: ${reason}` : ""}`, actorId: user.id }, tx);
      return { cancelled: true };
    }
    await tx.quote.update({ where: { id: quote.id }, data: { updatedAt: now } });
    if (lead.status === "quotation") {
      await transitionStatus(lead, "quotation_released", user, "Re-Quote draft discarded; the last issued revision stays valid.", null, tx);
    }
    await recordActivity({ leadId: lead.id, type: "note", summary: `Re-Quote draft discarded.${reason ? ` Reason: ${reason}` : ""}`, actorId: user.id }, tx);
    return { cancelled: false };
  });
  if (result) {
    res.json(result);
  }
});

/**
 * Draft preview PDF of the open revision (Phase 3): the same pages the approved PDF will have, with
 * DRAFT on every page and no signature. Never stored. Same visibility as the quote itself.
 */
quotesRouter.get("/:id/preview", async (req, res) => {
  const id = parseLeadId(String(req.params.id));
  if (id === null) {
    res.status(400).json({ error: "Invalid quotation" });
    return;
  }
  const user = actor(res);
  const quote = await prisma.quote.findFirst({
    where: { id, entityId: activeEntityId(res) },
    include: { lead: { select: { id: true, entityId: true, ownerId: true, leadNumber: true } } },
  });
  if (!quote || !canAccessLead(user, quote.lead, activeEntityId(res))) {
    res.status(404).json({ error: "Quotation not found" });
    return;
  }
  const open = await openRevision(prisma, quote.id);
  if (!open) {
    res.status(409).json({ error: "This quotation has no draft to preview." });
    return;
  }
  try {
    const { input } = await quotePagesSource(prisma, quote, open, { draft: true });
    const built = buildQuotePages(input);
    const printed = await renderQuotePdf(built.spec, `Draft quotation for ${quote.lead.leadNumber}`);
    if (printed.blocked.length) {
      console.error(`Quote ${quote.id} preview tried to fetch ${printed.blocked.length} resource(s); refused.`);
      res.status(500).json({ error: "The preview could not be made safely." });
      return;
    }
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="${quotePdfFileName("Draft", open.revision, quote.lead.leadNumber)}"`);
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.send(printed.pdf);
  } catch (error) {
    if (error instanceof MutationAuthorizationError) {
      sendError(res, error);
      return;
    }
    if (error instanceof QuotationPdfError) {
      console.error(`Quote ${quote.id} preview failed: ${error.message}`);
      res.status(503).json({ error: "The PDF could not be made right now. Try again shortly." });
      return;
    }
    throw error;
  }
});

/**
 * Phase 4: what the wizard needs besides its own state to build the live preview and the review
 * checks (customer from the Company record, the entity's masters, the frozen requirement). The
 * preview in the browser runs the same shared code as the printed PDF. Same visibility as the quote.
 */
quotesRouter.get("/:id/document", async (req, res) => {
  const id = parseLeadId(String(req.params.id));
  if (id === null) {
    res.status(400).json({ error: "Invalid quotation" });
    return;
  }
  const user = actor(res);
  const quote = await prisma.quote.findFirst({
    where: { id, entityId: activeEntityId(res) },
    include: { lead: { select: { id: true, entityId: true, ownerId: true } } },
  });
  if (!quote || !canAccessLead(user, quote.lead, activeEntityId(res))) {
    res.status(404).json({ error: "Quotation not found" });
    return;
  }
  const revision =
    (await openRevision(prisma, quote.id)) ??
    (await prisma.quoteRevision.findFirst({ where: { quoteId: quote.id, status: { not: "discarded" } }, orderBy: { revision: "desc" } }));
  if (!revision) {
    res.status(409).json({ error: "This quotation has no revision to show." });
    return;
  }
  try {
    const { context } = await quoteDocContext(prisma, quote, revision);
    const base = revision.baseCurrency ?? revision.currency;
    const [choices, master] = await Promise.all([quoteCurrencies(prisma, quote.entityId, base), revision.currency === base ? null : activeRate(prisma, quote.entityId, revision.currency)]);
    res.setHeader("Cache-Control", "no-store");
    res.json({
      revision: { id: revision.id, revision: revision.revision, status: revision.status },
      context,
      currency: {
        base,
        current: revision.currency,
        rate: revision.exchangeRate,
        source: revision.exchangeRateSource,
        masterRate: master?.rate ?? null,
        masterRateAt: master?.updatedAt.toISOString() ?? null,
        choices: choices.includes(revision.currency) ? choices : [...choices, revision.currency],
      },
    });
  } catch (error) {
    if (error instanceof MutationAuthorizationError) {
      sendError(res, error);
      return;
    }
    throw error;
  }
});

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Phase 4: counts for the dashboard and the Quotations page, over the quotations of leads this user
 * can see in the active entity. Open quoted value is the total before tax of each quote's issued
 * offer still waiting for the customer, per currency (never added across currencies).
 */
quotesRouter.get("/stats/summary", async (_req, res) => {
  const user = actor(res);
  const entityId = activeEntityId(res);
  const visible = visibleLeadWhere(user, entityId);
  const now = new Date();
  const week = new Date(now.getTime() + 7 * DAY_MS);
  const isApprover = user.role === "admin" || user.role === "super_admin";
  const [ready, drafts, awaiting, awaitingMine, issued] = await Promise.all([
    prisma.lead.count({ where: { ...visible, status: "quotation", quotes: { none: { status: { not: "cancelled" } } } } }),
    prisma.quoteRevision.count({ where: { entityId, status: "draft", quote: { status: { not: "cancelled" }, lead: visible } } }),
    prisma.quoteRevision.count({ where: { entityId, status: "awaiting_approval", quote: { status: { not: "cancelled" }, lead: visible } } }),
    isApprover
      ? prisma.quoteRevision.count({ where: { entityId, status: "awaiting_approval", NOT: { submittedById: user.id }, quote: { status: { not: "cancelled" }, lead: visible } } })
      : Promise.resolve(0),
    prisma.quoteRevision.findMany({
      where: { entityId, status: "issued", quote: { status: { not: "cancelled" }, outcome: null, lead: visible } },
      select: { currency: true, beforeTaxMinor: true, beforeTaxBaseMinor: true, baseCurrency: true, validUntil: true },
    }),
  ]);
  const value = new Map<string, number>();
  // SPEC-0005-ADD-004: also the total in the base currency, from each issued revision's frozen base amount.
  const base = await prisma.entityConfiguration.findUnique({ where: { entityId }, select: { baseCurrency: true } });
  let baseTotal = 0;
  let baseMissing = 0;
  // CHG-000072: offers past their validity date are counted apart, not as open value.
  const expired = issued.filter((r) => r.validUntil && r.validUntil < now).length;
  for (const r of issued) {
    if (r.validUntil && r.validUntil < now) continue;
    if (r.beforeTaxMinor != null) value.set(r.currency, (value.get(r.currency) ?? 0) + Number(r.beforeTaxMinor));
    if (r.beforeTaxBaseMinor != null && r.baseCurrency === base?.baseCurrency) baseTotal += Number(r.beforeTaxBaseMinor);
    else if (r.currency === base?.baseCurrency && r.beforeTaxMinor != null) baseTotal += Number(r.beforeTaxMinor);
    else if (r.beforeTaxMinor != null) baseMissing += 1;
  }
  res.setHeader("Cache-Control", "no-store");
  res.json({
    summary: {
      readyToQuote: ready,
      drafts,
      awaitingApproval: awaiting,
      awaitingMyApproval: awaitingMine,
      issuedOpen: issued.length,
      expiredNoAnswer: expired,
      expiringThisWeek: issued.filter((r) => r.validUntil && r.validUntil >= now && r.validUntil <= week).length,
      openValue: [...value.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([currency, beforeTaxMinor]) => ({ currency, beforeTaxMinor })),
      openValueBase: base?.baseCurrency ? { currency: base.baseCurrency, beforeTaxMinor: baseTotal, notConverted: baseMissing } : null,
    },
  });
});

// ------------------------------------------------------------------------------------------------
// Phase 5: approval, sending, the customer's outcome and Re-Quote.

const submitSchema = z.object({ lockVersion: z.number().int().positive(), confirmNoChanges: z.boolean().optional() }).strict();

/**
 * Submit for approval. The server reruns the review checks on the stored draft; any blocking check
 * refuses it. A Re-Quote with no changes needs a confirmation. From here the content is locked.
 */
quotesRouter.post("/:id/submit", async (req, res) => {
  const parsed = submitSchema.safeParse(req.body);
  if (!parsed.success) {
    fieldError(res, "lockVersion", "Reload the draft and try again.");
    return;
  }
  const result = await quoteMutation(req, res, async (tx, { quote, lead, user }) => {
    const open = await openRevision(tx, quote.id);
    if (!open || open.status !== "draft") throw new MutationAuthorizationError("This quotation has no draft to submit.", 409);
    if (open.lockVersion !== parsed.data.lockVersion) throw new MutationAuthorizationError("Someone else changed this draft. Reload to see their changes.", 409, "lockVersion");
    const evaluated = await evaluateRevision(tx, quote, open, { draft: true });
    assertNoBlockingIssues(evaluated.issues, "submitted");
    if (open.revision > 0 && evaluated.changes && evaluated.changes.count === 0 && !parsed.data.confirmNoChanges) {
      throw new ReviewBlockedError("Nothing has changed since the last issued revision. Submit anyway?", [], "no_changes");
    }
    const now = new Date();
    // SPEC-0005-ADD-003: a costing frozen at an earlier submit (then returned) is replaced.
    await tx.quoteRevisionCosting.deleteMany({ where: { quoteRevisionId: open.id } });
    const saved = await tx.quoteRevision.updateMany({
      where: { id: open.id, status: "draft", lockVersion: parsed.data.lockVersion },
      data: { status: "awaiting_approval", submittedById: user.id, submittedAt: now, updatedById: user.id, lockVersion: { increment: 1 } },
    });
    if (saved.count === 0) throw new MutationAuthorizationError("Someone else changed this draft. Reload to see their changes.", 409, "lockVersion");
    await freezeCosting(tx, open, evaluated.costing, user.id);
    await tx.quote.update({ where: { id: quote.id }, data: { updatedAt: now } });
    await tx.quoteEvent.create({ data: { entityId: quote.entityId, quoteId: quote.id, quoteRevisionId: open.id, type: "submitted", actorId: user.id, data: { totalMinor: evaluated.built.offer.totalMinor, currency: evaluated.built.offer.currency } } });
    await recordActivity({ leadId: lead.id, type: "note", summary: `Quotation Rev ${open.revision} submitted for approval.`, actorId: user.id }, tx);
    return tx.quoteRevision.findUniqueOrThrow({ where: { id: open.id } });
  });
  if (result) res.json({ revision: { ...toRevisionSummary(result), lockVersion: result.lockVersion } });
});

const returnSchema = z.object({ comment: z.string().trim().min(1, "Say what needs changing.").max(1000) }).strict();

/** Return to the preparer (Admin or Super Admin; comment required). The draft opens for editing again. */
quotesRouter.post("/:id/return", async (req, res) => {
  const parsed = returnSchema.safeParse(req.body);
  if (!parsed.success) {
    fieldError(res, "comment", parsed.error.issues[0]?.message ?? "Say what needs changing.");
    return;
  }
  const result = await quoteMutation(req, res, async (tx, { quote, lead, user }) => {
    if (!isApprover(user)) throw new MutationAuthorizationError("Only an Admin or Super Admin can return a quotation.", 403);
    const open = await openRevision(tx, quote.id);
    if (!open || open.status !== "awaiting_approval") throw new MutationAuthorizationError("This quotation is not waiting for approval.", 409);
    const now = new Date();
    await tx.quoteRevision.update({ where: { id: open.id }, data: { status: "draft", returnedById: user.id, returnedAt: now, returnComment: parsed.data.comment, updatedById: user.id, lockVersion: { increment: 1 } } });
    await tx.quote.update({ where: { id: quote.id }, data: { updatedAt: now } });
    await tx.quoteEvent.create({ data: { entityId: quote.entityId, quoteId: quote.id, quoteRevisionId: open.id, type: "returned", actorId: user.id, comment: parsed.data.comment } });
    await recordActivity({ leadId: lead.id, type: "note", summary: `Quotation Rev ${open.revision} returned for changes: ${parsed.data.comment}`, actorId: user.id }, tx);
    return tx.quoteRevision.findUniqueOrThrow({ where: { id: open.id } });
  });
  if (result) res.json({ revision: { ...toRevisionSummary(result), lockVersion: result.lockVersion } });
});

const approveSchema = z.object({ lockVersion: z.number().int().positive() }).strict();

/** Approve and issue (above). */
async function approveQuote(req: Request, res: Response, id: number, lockVersion: number) {
  // 1. Fresh checks, the number (kept on the quote if printing later fails, so a retry reuses it)
  //    and the pages, all worked out on the server from the stored draft.
  const prepared = await inQuoteTx(id, res, async (tx, { quote, lead, user }) => {
    if (!isApprover(user)) throw new MutationAuthorizationError("Only an Admin or Super Admin can approve a quotation.", 403);
    const open = await openRevision(tx, quote.id);
    if (!open || open.status !== "awaiting_approval") throw new MutationAuthorizationError("This quotation is not waiting for approval.", 409);
    if (open.lockVersion !== lockVersion) throw new MutationAuthorizationError("This quotation changed. Reload and check it again.", 409, "lockVersion");
    if (open.submittedById === user.id) throw new MutationAuthorizationError("You submitted this quotation, so another Admin or Super Admin must approve it.", 403);
    if (open.baseCurrency && open.currency !== open.baseCurrency && !open.exchangeRate) {
      throw new MutationAuthorizationError(`Set the exchange rate for ${open.currency} before approving.`, 409, "currency");
    }
    const date = await entityToday(tx, quote.entityId);
    const before = await evaluateRevision(tx, quote, open, { draft: false, date });
    assertNoBlockingIssues(before.issues, "approved");
    await allocateQuoteNumber(tx, quote);
    const numbered = await tx.quote.findUniqueOrThrow({ where: { id: quote.id } });
    const evaluated = await evaluateRevision(tx, numbered, open, { draft: false, date });
    return { open, quote: numbered, lead, evaluated, date };
  });
  const { open, quote, lead, evaluated, date } = prepared;
  const number = quote.number ?? "";

  // 2. Print outside any transaction. A failure leaves the revision waiting for approval.
  const printed = await renderQuotePdf(evaluated.built.spec, `Quotation ${number} Rev ${open.revision}`);
  if (printed.blocked.length) {
    console.error(`Quote ${quote.id} PDF tried to fetch ${printed.blocked.length} resource(s); refused.`);
    throw new QuotationPdfError("The PDF could not be made safely.");
  }
  const sha256 = sha256Hex(printed.pdf);
  const stored = await storeQuoteUpload({ leadId: lead.id, originalName: quotePdfFileName(number, open.revision, evaluated.context.customer.name), mimeType: "application/pdf", buffer: printed.pdf });

  // 3. One transaction: the file, the lines, the issued revision, the previous one superseded, the
  //    lead released. Re-checked: if someone approved, returned or changed it meanwhile, nothing is
  //    kept and the file is removed; the unique revision link means a retry never stores a second file.
  try {
    return await inQuoteTx(id, res, async (tx, { quote: fresh, lead: freshLead, user }) => {
      if (!isApprover(user)) throw new MutationAuthorizationError("Only an Admin or Super Admin can approve a quotation.", 403);
      const current = await tx.quoteRevision.findUnique({ where: { id: open.id } });
      if (!current || current.status !== "awaiting_approval" || current.lockVersion !== lockVersion || fresh.number !== quote.number) {
        throw new MutationAuthorizationError("This quotation changed while it was being approved. Reload and check it again.", 409);
      }
      if (current.submittedById === user.id) throw new MutationAuthorizationError("You submitted this quotation, so another Admin or Super Admin must approve it.", 403);
      const { built, snapshot, changes, masterVersionIds, context, state, input } = evaluated;
      const offer = built.offer;
      const now = new Date();
      const document = await tx.leadDocument.create({
        data: {
          leadId: freshLead.id, uploadedBy: user.id, originalName: stored.originalName, storedName: stored.storedName, path: stored.path, mimeType: stored.mimeType, size: stored.size,
          documentType: "quotation", quotationRevision: open.revision, quoteId: fresh.id, quoteRevisionId: open.id, sha256,
          description: `Quotation ${number} Rev ${open.revision}`,
        },
      });
      const lines = quoteLinesOf(built);
      if (lines.length) await tx.quoteLine.createMany({ data: lines.map((l) => ({ ...l, entityId: fresh.entityId, quoteRevisionId: open.id })) });
      // SPEC-0005-ADD-004: a foreign-currency revision is never approved without its rate, so the
      // base amounts below are never quote-currency amounts under the base currency's name.
      const foreign = !!open.baseCurrency && open.currency !== open.baseCurrency;
      if (foreign && !open.exchangeRate) throw new MutationAuthorizationError(`Set the exchange rate for ${open.currency} before approving.`, 409, "currency");
      await tx.quoteRevision.updateMany({ where: { quoteId: fresh.id, status: "issued" }, data: { status: "superseded" } });
      await tx.quoteRevision.update({
        where: { id: open.id },
        data: {
          status: "issued", approvedById: user.id, approvedAt: now, state: state as object, snapshot: snapshot as object, masterVersionIds: masterVersionIds as object,
          placeOfSupply: offer.tax.place, subtotalMinor: BigInt(offer.goodsMinor), discountMinor: BigInt(offer.discountMinor), chargesMinor: BigInt(offer.chargesMinor),
          beforeTaxMinor: BigInt(offer.beforeTaxMinor), taxMinor: BigInt(offer.tax.taxMinor), totalMinor: BigInt(offer.totalMinor), taxLines: offer.tax.lines as object,
          ...(foreign && open.exchangeRate
            ? { beforeTaxBaseMinor: BigInt(toBaseMinor(offer.beforeTaxMinor, open.exchangeRate)), totalBaseMinor: BigInt(toBaseMinor(offer.totalMinor, open.exchangeRate)) }
            : open.baseCurrency ? { beforeTaxBaseMinor: BigInt(offer.beforeTaxMinor), totalBaseMinor: BigInt(offer.totalMinor) } : {}),
          validUntil: validUntilOf(date, input.validityDays), customer: context.customer as object,
          changeList: changes ? ({ ...changes, summary: state.doc?.summary?.trim() ?? "" } as object) : Prisma.DbNull,
        },
      });
      await tx.quote.update({ where: { id: fresh.id }, data: { updatedAt: now } });
      await tx.quoteEvent.create({ data: { entityId: fresh.entityId, quoteId: fresh.id, quoteRevisionId: open.id, type: "approved", actorId: user.id, data: { number, documentId: document.id, sha256, totalMinor: offer.totalMinor, currency: offer.currency } } });
      if (freshLead.status === "quotation") {
        await transitionStatus(freshLead, "quotation_released", user, `Quotation ${number} Rev ${open.revision} approved and issued.`, null, tx);
      }
      await recordActivity({ leadId: freshLead.id, type: "note", summary: `Quotation ${number} Rev ${open.revision} approved. PDF stored: ${stored.originalName}`, actorId: user.id }, tx);
      return { revisionId: open.id, documentId: document.id, number };
    });
  } catch (error) {
    await unlinkStoredFiles([stored.path]);
    throw error;
  }
}

/**
 * Approve (Admin or Super Admin, never the submitter): numbers the quote at its first approval,
 * prints the PDF and stores it on the lead with its SHA-256, issues the revision, supersedes the
 * previous one and moves the lead to Quotation Released.
 */
quotesRouter.post("/:id/approve", async (req, res) => {
  const id = parseLeadId(String(req.params.id));
  const parsed = approveSchema.safeParse(req.body);
  if (id === null || !parsed.success) {
    res.status(400).json({ error: id === null ? "Invalid quotation" : "Reload the quotation and try again." });
    return;
  }
  try {
    const result = await approveQuote(req, res, id, parsed.data.lockVersion);
    res.json(result);
  } catch (error) {
    if (error instanceof MutationAuthorizationError) {
      sendError(res, error);
      return;
    }
    if (error instanceof QuotationPdfError) {
      console.error(`Quote ${id} approval PDF failed: ${error.message}`);
      res.status(503).json({ error: "The PDF could not be made right now. The quotation is still waiting for approval; try again shortly." });
      return;
    }
    if (isUniqueViolation(error)) {
      res.status(409).json({ error: "This revision was already issued. Reload to see it." });
      return;
    }
    throw error;
  }
});

/** The latest issued revision of a quote still waiting for the customer. */
async function liveIssued(tx: Prisma.TransactionClient, quote: { id: number; status: string; outcome: string | null }) {
  if (quote.status !== "open" || quote.outcome) throw new MutationAuthorizationError("This quotation already has the customer's answer.", 409);
  const issued = await tx.quoteRevision.findFirst({ where: { quoteId: quote.id, status: "issued" }, orderBy: { revision: "desc" } });
  if (!issued) throw new MutationAuthorizationError("This quotation has not been issued yet.", 409);
  return issued;
}

const sentSchema = z
  .object({
    sentOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the date it was sent."),
    channel: z.enum(SENT_CHANNELS),
  })
  .strict();

/** Mark as sent (optional): the date and how the issued PDF went to the customer. */
quotesRouter.post("/:id/sent", async (req, res) => {
  const parsed = sentSchema.safeParse(req.body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    fieldError(res, String(issue?.path[0] ?? "sentOn"), issue?.message ?? "Invalid request");
    return;
  }
  const result = await quoteMutation(req, res, async (tx, { quote, lead, user }) => {
    const issued = await liveIssued(tx, quote);
    const sentAt = new Date(`${parsed.data.sentOn}T12:00:00Z`);
    if (Number.isNaN(sentAt.getTime()) || sentAt.getTime() > Date.now() + 36 * 3600 * 1000) throw new MutationAuthorizationError("The sent date cannot be in the future.", 400, "sentOn");
    if (issued.approvedAt && sentAt.getTime() < issued.approvedAt.getTime() - 36 * 3600 * 1000) throw new MutationAuthorizationError("The sent date cannot be before the quotation was issued.", 400, "sentOn");
    await tx.quoteRevision.update({ where: { id: issued.id }, data: { sentAt, sentChannel: parsed.data.channel } });
    await tx.quoteEvent.create({ data: { entityId: quote.entityId, quoteId: quote.id, quoteRevisionId: issued.id, type: "sent", actorId: user.id, data: { sentOn: parsed.data.sentOn, channel: parsed.data.channel } } });
    await recordActivity({ leadId: lead.id, type: "note", summary: `Quotation ${quote.number ?? ""} Rev ${issued.revision} marked as sent (${parsed.data.channel}) on ${parsed.data.sentOn}.`, actorId: user.id }, tx);
    return tx.quoteRevision.findUniqueOrThrow({ where: { id: issued.id } });
  });
  if (result) res.json({ revision: toRevisionSummary(result) });
});

const outcomeSchema = z.discriminatedUnion("outcome", [
  z.object({ outcome: z.literal("approved"), dealValue: z.union([z.string(), z.number()]), dealCurrency: z.string(), notes: z.string().trim().max(2000).optional(), confirmExpired: z.boolean().optional() }).strict(),
  z.object({ outcome: z.literal("declined"), lostReason: z.string().trim().min(1, "Choose why the customer declined."), notes: z.string().trim().max(2000).optional() }).strict(),
  z
    .object({
      outcome: z.literal("requote"),
      category: z.enum(REQUOTE_CATEGORIES),
      reason: z.string().trim().min(1, "Say why the customer asked for a new revision.").max(500),
      requirementChanged: z.boolean(),
    })
    .strict(),
]);

/**
 * The customer's answer on the latest issued revision. Approved: the lead is won with the deal
 * value (pre-filled in the screen with the total before tax). Declined: the lead is lost with a
 * Lost Reason. Re-Quote: Rev n+1 opens as a draft copy (same number, same master versions,
 * today's date) and the lead goes back to Quotation; a changed requirement saves the next version.
 */
quotesRouter.post("/:id/outcome", async (req, res) => {
  const parsed = outcomeSchema.safeParse(req.body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    fieldError(res, String(issue?.path[0] ?? "outcome"), issue?.message ?? "Invalid request");
    return;
  }
  const body = parsed.data;
  const result = await quoteMutation(req, res, async (tx, { quote, lead, user }) => {
    if (lead.status !== "quotation_released") throw new MutationAuthorizationError("Record the customer's answer once the quotation has been released.", 409);
    if (await openRevision(tx, quote.id)) throw new MutationAuthorizationError("A new revision is already in progress. Finish or discard it first.", 409);
    const issued = await liveIssued(tx, quote);
    const now = new Date();
    const label = `Quotation ${quote.number ?? ""} Rev ${issued.revision}`;
    if (body.outcome === "approved") {
      const deal = readDealInput(body as unknown as Record<string, unknown>);
      if (!deal) throw new MutationAuthorizationError("Enter the final deal value.", 400, "dealValue");
      // CHG-000072: an Approved answer on an offer past its validity date needs a confirmation.
      if (issued.validUntil && issued.validUntil < now && !body.confirmExpired) {
        throw new MutationAuthorizationError(`This offer expired on ${issued.validUntil.toISOString().slice(0, 10)}. Confirm to record the customer's approval anyway.`, 409, "confirmExpired");
      }
      await tx.quote.update({ where: { id: quote.id }, data: { status: "won", outcome: "approved", outcomeAt: now, outcomeById: user.id, outcomeNotes: body.notes || null } });
      await tx.quoteEvent.create({ data: { entityId: quote.entityId, quoteId: quote.id, quoteRevisionId: issued.id, type: "outcome_approved", actorId: user.id, comment: body.notes || null, data: { dealMinor: deal.minor, currency: deal.currency } } });
      await transitionStatus(lead, "won", user, `${label} approved by the customer.${body.notes ? ` ${body.notes}` : ""}`, null, tx, deal);
      // SPEC-0005-ADD-004: the deal in the base currency at the quotation's frozen rate. A later
      // manual edit or reopen clears it (leadStatus, leadDealValue), as the rate no longer applies.
      if (issued.baseCurrency && deal.currency === issued.baseCurrency) {
        await tx.lead.update({ where: { id: lead.id }, data: { dealValueBaseMinor: BigInt(deal.minor) } });
      } else if (issued.exchangeRate && issued.baseCurrency && deal.currency === issued.currency) {
        await tx.lead.update({ where: { id: lead.id }, data: { dealValueBaseMinor: BigInt(toBaseMinor(deal.minor, issued.exchangeRate)) } });
      }
      return { outcome: "approved" as const };
    }
    if (body.outcome === "declined") {
      const reasonLabel = await lostReasonLabel(tx, body.lostReason);
      if (!reasonLabel) throw new MutationAuthorizationError("Choose why the customer declined.", 400, "lostReason");
      await tx.quote.update({ where: { id: quote.id }, data: { status: "lost", outcome: "declined", outcomeAt: now, outcomeById: user.id, outcomeReason: body.lostReason, outcomeNotes: body.notes || null } });
      await tx.quoteEvent.create({ data: { entityId: quote.entityId, quoteId: quote.id, quoteRevisionId: issued.id, type: "outcome_declined", actorId: user.id, comment: body.notes || null, data: { lostReason: body.lostReason } } });
      await transitionStatus(lead, "lost", user, `${label} declined by the customer.`, { reason: body.lostReason, notes: body.notes || null, label: reasonLabel }, tx);
      return { outcome: "declined" as const };
    }
    // Re-Quote: the next revision starts as a full copy of the issued one.
    const version = body.requirementChanged ? await freezeRequirement(tx, lead, user.id, "requote") : null;
    const last = await tx.quoteRevision.findFirst({ where: { quoteId: quote.id }, orderBy: { revision: "desc" } });
    const nextRevision = (last?.revision ?? issued.revision) + 1;
    const copied = issued.state as { f?: Record<string, unknown>; doc?: Record<string, unknown> };
    const today = await entityToday(tx, quote.entityId, now);
    const { summary: _summary, ...doc } = copied.doc ?? {};
    const state = { ...copied, f: { ...(copied.f ?? {}), rev: String(nextRevision), date: today }, doc };
    await tx.quoteEvent.create({ data: { entityId: quote.entityId, quoteId: quote.id, quoteRevisionId: issued.id, type: "outcome_requote", actorId: user.id, comment: body.reason, data: { category: body.category, requirementChanged: body.requirementChanged } } });
    const draft = await tx.quoteRevision.create({
      data: {
        entityId: quote.entityId, quoteId: quote.id, revision: nextRevision, requirementVersionId: version?.id ?? issued.requirementVersionId, state: state as object,
        masterVersionIds: (issued.masterVersionIds ?? Prisma.DbNull) as Prisma.InputJsonValue, currency: issued.currency,
        baseCurrency: issued.baseCurrency, exchangeRate: issued.exchangeRate, exchangeRateSource: issued.exchangeRateSource,
        requoteCategory: body.category, requoteReason: body.reason, requirementChanged: body.requirementChanged, createdById: user.id,
      },
    });
    await tx.quoteEvent.create({ data: { entityId: quote.entityId, quoteId: quote.id, quoteRevisionId: draft.id, type: "revision_started", actorId: user.id, data: { revision: nextRevision, requirementVersion: version?.version ?? null } } });
    await tx.quote.update({ where: { id: quote.id }, data: { updatedAt: now } });
    await transitionStatus(lead, "quotation", user, `Re-Quote of ${label}: ${body.reason}`, null, tx);
    return { outcome: "requote" as const, revisionId: draft.id, revision: nextRevision };
  });
  if (result) res.json(result);
});

const updateMastersSchema = z.object({ lockVersion: z.number().int().positive() }).strict();

/** A Re-Quote draft keeps the previous revision's master versions; this moves it to the current ones. */
quotesRouter.post("/:id/update-masters", async (req, res) => {
  const parsed = updateMastersSchema.safeParse(req.body);
  if (!parsed.success) {
    fieldError(res, "lockVersion", "Reload the draft and try again.");
    return;
  }
  const result = await quoteMutation(req, res, async (tx, { quote, user }) => {
    const open = await openRevision(tx, quote.id);
    if (!open || open.status !== "draft") throw new MutationAuthorizationError("This quotation has no draft to update.", 409);
    // SPEC-0005-ADD-004: a rate taken from Masters moves to the current one too; a typed rate stays.
    // When Masters no longer has the currency, the rate is kept but marked as this quotation's own.
    const fromMasters = !!open.baseCurrency && open.currency !== open.baseCurrency && open.exchangeRateSource !== "manual";
    const master = fromMasters ? await activeRate(tx, quote.entityId, open.currency) : null;
    const rateData = master ? { exchangeRate: master.rate, exchangeRateSource: "master" } : fromMasters && open.exchangeRate ? { exchangeRateSource: "manual" } : {};
    const saved = await tx.quoteRevision.updateMany({
      where: { id: open.id, status: "draft", lockVersion: parsed.data.lockVersion },
      data: { masterVersionIds: Prisma.DbNull, ...rateData, state: { ...(open.state as object), m: await currentRuleState(tx, quote.entityId) } as object, updatedById: user.id, lockVersion: { increment: 1 } },
    });
    if (saved.count === 0) throw new MutationAuthorizationError("Someone else changed this draft. Reload to see their changes.", 409, "lockVersion");
    await tx.quoteEvent.create({ data: { entityId: quote.entityId, quoteId: quote.id, quoteRevisionId: open.id, type: "masters_updated", actorId: user.id, ...(fromMasters && !master ? { data: { rateNoLongerInMasters: open.currency } } : {}) } });
    return tx.quoteRevision.findUniqueOrThrow({ where: { id: open.id } });
  });
  if (result) res.json({ revision: { id: result.id, lockVersion: result.lockVersion } });
});

/** One revision's stored record (snapshot, change list, totals) for the Revisions screen and compare. */
quotesRouter.get("/:id/revisions/:revisionId", async (req, res) => {
  const id = parseLeadId(String(req.params.id));
  const revisionId = parseLeadId(String(req.params.revisionId));
  if (id === null || revisionId === null) {
    res.status(400).json({ error: "Invalid quotation" });
    return;
  }
  const user = actor(res);
  const quote = await prisma.quote.findFirst({ where: { id, entityId: activeEntityId(res) }, include: { lead: { select: { id: true, entityId: true, ownerId: true } } } });
  if (!quote || !canAccessLead(user, quote.lead, activeEntityId(res))) {
    res.status(404).json({ error: "Quotation not found" });
    return;
  }
  const r = await prisma.quoteRevision.findFirst({
    where: { id: revisionId, quoteId: quote.id, entityId: quote.entityId },
    include: { createdBy: { select: { id: true, name: true } }, approvedBy: { select: { id: true, name: true } }, submittedBy: { select: { id: true, name: true } }, document: { select: { id: true, originalName: true, size: true, sha256: true } } },
  });
  if (!r) {
    res.status(404).json({ error: "Revision not found" });
    return;
  }
  res.setHeader("Cache-Control", "no-store");
  res.json({
    revision: {
      ...toRevisionSummary(r),
      approvedBy: r.approvedBy,
      submittedBy: r.submittedBy,
      snapshot: r.snapshot,
      changeList: r.changeList,
      taxLines: r.taxLines,
      customer: r.customer,
      document: r.document,
    },
  });
});

// ------------------------------------------------------------------------------------------------
// SPEC-0005-ADD-003 (CHG-000068): the internal cost and margin. Admin and Super Admin only.

/**
 * The cost and margin of a revision: worked out now from the catalogue while it is a draft;
 * the copy frozen at submit once it is waiting for approval or issued. Never printed.
 */
quotesRouter.get("/:id/costing", async (req, res) => {
  const id = parseLeadId(String(req.params.id));
  const revisionId = req.query.revisionId === undefined ? null : parseLeadId(String(req.query.revisionId));
  if (id === null || (req.query.revisionId !== undefined && revisionId === null)) {
    res.status(400).json({ error: "Invalid quotation" });
    return;
  }
  const user = actor(res);
  if (!isApprover(user)) {
    res.status(403).json({ error: "Only an Admin or Super Admin can see costs." });
    return;
  }
  const quote = await prisma.quote.findFirst({ where: { id, entityId: activeEntityId(res) }, include: { lead: { select: { id: true, entityId: true, ownerId: true } } } });
  if (!quote || !canAccessLead(user, quote.lead, activeEntityId(res))) {
    res.status(404).json({ error: "Quotation not found" });
    return;
  }
  const revision = revisionId
    ? await prisma.quoteRevision.findFirst({ where: { id: revisionId, quoteId: quote.id, entityId: quote.entityId } })
    : await prisma.quoteRevision.findFirst({ where: { quoteId: quote.id, entityId: quote.entityId, status: { in: ["draft", "awaiting_approval", "issued"] } }, orderBy: { revision: "desc" } });
  if (!revision) {
    res.status(404).json({ error: "Revision not found" });
    return;
  }
  res.setHeader("Cache-Control", "no-store");
  if (revision.status === "draft") {
    const evaluated = await prisma.$transaction((tx) => evaluateRevision(tx, quote, revision, { draft: true }));
    res.json({ revisionId: revision.id, frozen: false, frozenAt: null, costing: evaluated.costing });
    return;
  }
  const frozen = await prisma.quoteRevisionCosting.findUnique({ where: { quoteRevisionId: revision.id } });
  res.json({ revisionId: revision.id, frozen: true, frozenAt: frozen?.frozenAt.toISOString() ?? null, costing: frozen?.costing ?? null });
});

// ------------------------------------------------------------------------------------------------
// SPEC-0005-ADD-004 (CHG-000071): the quote currency and its exchange rate.

const currencySchema = z
  .object({
    lockVersion: z.number().int().positive(),
    currency: z.string().trim().toUpperCase().length(3),
    /** A rate typed for this quotation; left out (or null) to take the rate from Masters. */
    rate: z.union([z.string(), z.number()]).nullable().optional(),
    /** Convert the draft's amounts to the new currency or rate in the same save (default true). */
    convert: z.boolean().optional(),
  })
  .strict();

/**
 * Changes a draft's currency or exchange rate. The rate is kept on the revision: issued revisions
 * never change when Masters changes. Unless `convert` is false, every amount in the draft moves to
 * the new currency or rate in the same transaction (convertDraftAmounts), so a failure changes nothing.
 */
quotesRouter.post("/:id/currency", async (req, res) => {
  const parsed = currencySchema.safeParse(req.body);
  if (!parsed.success) {
    fieldError(res, String(parsed.error.issues[0]?.path[0] ?? "currency"), "Invalid currency");
    return;
  }
  const result = await quoteMutation(req, res, async (tx, { quote, user }) => {
    const open = await openRevision(tx, quote.id);
    if (!open || open.status !== "draft") throw new MutationAuthorizationError("This quotation has no draft to change.", 409);
    const base = open.baseCurrency ?? open.currency;
    const rate = parsed.data.rate === undefined || parsed.data.rate === null ? undefined : String(parsed.data.rate);
    const money = await currencyFields(tx, quote.entityId, base, parsed.data.currency, rate);
    const state = open.state as unknown as QuoteState;
    const from = { base, currency: open.currency, rate: open.currency === base ? null : open.exchangeRate };
    const to = { base, currency: money.currency, rate: money.exchangeRate };
    const moved = from.currency !== to.currency || from.rate !== to.rate;
    if (parsed.data.convert !== false && moved && from.currency !== base && !from.rate) {
      throw new MutationAuthorizationError(`The amounts cannot be converted because ${open.currency} has no rate yet. Untick conversion or set the rate first.`, 409, "rate");
    }
    const next = parsed.data.convert !== false && moved
      ? await convertDraftAmounts(tx, quote.entityId, state, from, to)
      : { state: { ...state, f: { ...(state.f ?? {}), currency: money.currency } }, changed: 0 };
    const saved = await tx.quoteRevision.updateMany({
      where: { id: open.id, status: "draft", lockVersion: parsed.data.lockVersion },
      data: { ...money, state: next.state as object, updatedById: user.id, lockVersion: { increment: 1 } },
    });
    if (saved.count === 0) throw new MutationAuthorizationError("Someone else changed this draft. Reload to see their changes.", 409, "lockVersion");
    await tx.quoteEvent.create({
      data: { entityId: quote.entityId, quoteId: quote.id, quoteRevisionId: open.id, type: "currency_changed", actorId: user.id, data: { from: { currency: open.currency, rate: open.exchangeRate }, to: { currency: money.currency, rate: money.exchangeRate, source: money.exchangeRateSource }, converted: next.changed } },
    });
    return { revision: await tx.quoteRevision.findUniqueOrThrow({ where: { id: open.id } }), converted: next.changed };
  });
  if (result) {
    const r = result.revision;
    res.json({ revision: { id: r.id, lockVersion: r.lockVersion, currency: r.currency, baseCurrency: r.baseCurrency, exchangeRate: r.exchangeRate, exchangeRateSource: r.exchangeRateSource }, converted: result.converted });
  }
});

import type { Prisma, Quote, QuoteRevision } from "@prisma/client";
import {
  QUOTE_PART_TYPES,
  REQUIREMENT_OF_PART,
  applyHouseDefaults,
  quoteStateFromLead,
  ruleOptionsOf,
  materialsOf,
  defaultIncoterm,
  withBarrelRules,
  DEFAULT_RULE_MASTERS,
  DEFAULT_RULE_TABLES,
  type MasterContent,
  type QuotePartType,
  type QuoteState,
  type RuleMasters,
  type RuleTables,
} from "@testron/shared/quotation";
import type { RequirementAnswers, RequirementType } from "@testron/shared";
import { MutationAuthorizationError } from "./mutationAuthorization.js";
import { allocateNumberingReferenceForEntity, setNumberingConfiguration } from "./numberingEngine.js";
import { parseRequirementTypes } from "./requirementRequests.js";
import { zonedDateKey } from "./zonedDate.js";

/**
 * SPEC-0005-ADD-002 Phase 2: the quote record's server side (start, autosave, start over, discard).
 * Pure engine work comes from @testron/shared/quotation; this file only loads, checks and stores.
 */

export const OPEN_REVISION_STATUSES = ["draft", "awaiting_approval"] as const;

/** Largest wizard state accepted by autosave (JSON text). The POC's largest sample is ~40 KB. */
export const MAX_DRAFT_STATE_BYTES = 512 * 1024;

export function isQuotePartType(value: unknown): value is QuotePartType {
  return typeof value === "string" && (QUOTE_PART_TYPES as readonly string[]).includes(value);
}

/** The requirement types a set of quote parts reads its answers from. */
function requirementTypesOf(parts: readonly QuotePartType[]): RequirementType[] {
  return parts.map((p) => REQUIREMENT_OF_PART[p] as RequirementType);
}

/** Parts the lead's frozen requirement asks for, in the engine's fixed order. */
export function partsFromRequirement(types: readonly RequirementType[]): QuotePartType[] {
  return QUOTE_PART_TYPES.filter((p) => types.includes(REQUIREMENT_OF_PART[p] as RequirementType));
}

export async function entityQuoteSettings(tx: Prisma.TransactionClient, entityId: number) {
  const config = await tx.entityConfiguration.findUnique({ where: { entityId } });
  const currency = config?.baseCurrency;
  const timezone = config?.timezone;
  if (!currency || !timezone) {
    throw new MutationAuthorizationError("This company has no base currency or time zone set. Ask a Super Admin to set them under Masters.", 409);
  }
  return { currency, timezone };
}

/** The current (highest) version of one quotation master, or null when none is set up yet. */
export async function currentMaster(tx: Prisma.TransactionClient, entityId: number, kind: string) {
  return tx.quoteMasterVersion.findFirst({ where: { entityId, kind }, orderBy: { version: "desc" } });
}

/** The rules master, plus (CHG-000074) the Materials master's lists, which travel in state.m with the rules. */
async function ruleOptions(tx: Prisma.TransactionClient, entityId: number): Promise<{ rules?: RuleTables; masters?: RuleMasters }> {
  const [row, mats] = await Promise.all([currentMaster(tx, entityId, "rules"), currentMaster(tx, entityId, "materials")]);
  const { rules, masters } = ruleOptionsOf(row?.content as MasterContent | null | undefined);
  const materials = materialsOf(mats?.content as MasterContent | null | undefined);
  // CHG-000075: new and refreshed drafts get the barrel length and heater rules.
  return { rules: withBarrelRules(rules ?? DEFAULT_RULE_TABLES), masters: materials ? { ...(masters ?? DEFAULT_RULE_MASTERS), materials } : masters };
}

/** The engineering rule tables (state.m) from the entity's current rules master. */
export async function currentRuleState(tx: Prisma.TransactionClient, entityId: number): Promise<QuoteState["m"]> {
  const { rules, masters } = await ruleOptions(tx, entityId);
  return { ...(masters ?? DEFAULT_RULE_MASTERS), rules: rules ?? withBarrelRules(DEFAULT_RULE_TABLES) };
}

/** JSON with object keys sorted, so two equal values compare equal whatever order they were stored in. */
export function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.keys(value as object).filter((k) => (value as Record<string, unknown>)[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${stableJson((value as Record<string, unknown>)[k])}`).join(",")}}`;
  return JSON.stringify(value) ?? "null";
}

/**
 * CHG-000086: which masters a draft's copy (state.m) no longer matches: "Suggestion rules" (rule
 * tables, Do/Di, torque limit) and "Materials". Empty when the draft is up to date.
 */
export function mastersChangedOf(draft: Partial<QuoteState["m"]> | null | undefined, current: QuoteState["m"]): string[] {
  const d = (draft ?? {}) as Partial<QuoteState["m"]>;
  const out: string[] = [];
  if (stableJson(d.rules) !== stableJson(current.rules) || stableJson(d.doDi) !== stableJson(current.doDi) || stableJson(d.torqueLimit) !== stableJson(current.torqueLimit)) out.push("Suggestion rules");
  if (stableJson(d.materials) !== stableJson(current.materials)) out.push("Materials");
  return out;
}

/**
 * Builds a draft's wizard state from the frozen requirement: the engine's suggestions per part,
 * the house price layout (machines one set price, spares line by line), today's date in the
 * entity's own time zone, and the entity's currency. Nothing is required: a part with no answers
 * starts from the defaults and the wizard asks for the inputs.
 */
export async function buildDraftState(
  tx: Prisma.TransactionClient,
  entityId: number,
  parts: readonly QuotePartType[],
  answers: RequirementAnswers,
  now = new Date(),
): Promise<{ state: QuoteState; currency: string }> {
  if (!parts.length) {
    throw new MutationAuthorizationError("Choose at least one part to quote for.", 400, "parts");
  }
  const { currency, timezone } = await entityQuoteSettings(tx, entityId);
  const today = zonedDateKey(now, timezone);
  // CHG-000077: each part starts from the company's default Incoterm (Incoterms master, else India
  // FOB Nhava Sheva and none for the UAE); an Incoterm read from the customer's form still wins.
  const [entity, incoterms] = await Promise.all([tx.entity.findUnique({ where: { id: entityId }, select: { code: true } }), currentMaster(tx, entityId, "incoterms")]);
  const inco = (p: QuotePartType) => defaultIncoterm(incoterms?.content as MasterContent | null | undefined, entity?.code ?? "", p);
  const state = quoteStateFromLead(requirementTypesOf(parts), answers, { today, inco, ...(await ruleOptions(tx, entityId)) }, { currency });
  for (const p of parts) {
    const q = state.q[p];
    if (q) state.q[p] = applyHouseDefaults(p, q);
  }
  return { state, currency };
}

/**
 * Light shape check for an autosaved wizard state: the engine owns the detail, but the stored
 * value must at least be a quote state whose parts are known part types.
 */
export function checkDraftState(value: unknown): QuoteState {
  const bad = () => new MutationAuthorizationError("The quotation draft could not be read. Reload and try again.", 400, "state");
  if (!value || typeof value !== "object" || Array.isArray(value)) throw bad();
  const s = value as Record<string, unknown>;
  if (!isQuotePartType(s.type)) throw bad();
  for (const key of ["m", "q", "f"]) {
    if (!s[key] || typeof s[key] !== "object" || Array.isArray(s[key])) throw bad();
  }
  const partKeys = Object.keys(s.q as object);
  if (!partKeys.length || !partKeys.every(isQuotePartType) || !(partKeys as string[]).includes(s.type)) throw bad();
  if (Buffer.byteLength(JSON.stringify(value)) > MAX_DRAFT_STATE_BYTES) {
    throw new MutationAuthorizationError("The quotation draft is too large to save.", 413, "state");
  }
  return value as QuoteState;
}

export function partsOfState(state: unknown): QuotePartType[] {
  const q = (state as { q?: object } | null)?.q;
  return q && typeof q === "object" ? QUOTE_PART_TYPES.filter((p) => p in q) : [];
}

export function frozenTypesOf(version: { requirementTypes: string }): RequirementType[] {
  return parseRequirementTypes(version.requirementTypes);
}

export function answersOfVersion(version: { answers: Prisma.JsonValue }): RequirementAnswers {
  const value = version.answers;
  return value && typeof value === "object" && !Array.isArray(value) ? (value as RequirementAnswers) : {};
}

const minor = (v: bigint | null) => (v == null ? null : Number(v));

export function toRevisionSummary(
  r: QuoteRevision & { createdBy?: { id: number; name: string } | null; approvedBy?: { id: number; name: string } | null; document?: { id: number; originalName: string; size: number } | null },
) {
  return {
    id: r.id,
    revision: r.revision,
    status: r.status,
    parts: partsOfState(r.state),
    currency: r.currency,
    totalMinor: minor(r.totalMinor),
    beforeTaxMinor: minor(r.beforeTaxMinor),
    baseCurrency: r.baseCurrency,
    exchangeRate: r.exchangeRate,
    exchangeRateSource: r.exchangeRateSource,
    totalBaseMinor: minor(r.totalBaseMinor),
    beforeTaxBaseMinor: minor(r.beforeTaxBaseMinor),
    validUntil: r.validUntil?.toISOString() ?? null,
    sentAt: r.sentAt?.toISOString() ?? null,
    sentChannel: r.sentChannel,
    requoteCategory: r.requoteCategory,
    requoteReason: r.requoteReason,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
    createdBy: r.createdBy ? { id: r.createdBy.id, name: r.createdBy.name } : null,
    submittedAt: r.submittedAt?.toISOString() ?? null,
    approvedAt: r.approvedAt?.toISOString() ?? null,
    returnedAt: r.returnedAt?.toISOString() ?? null,
    returnComment: r.returnComment,
    discardedAt: r.discardedAt?.toISOString() ?? null,
    submittedById: r.submittedById,
    approvedBy: r.approvedBy ? { id: r.approvedBy.id, name: r.approvedBy.name } : null,
    requirementChanged: r.requirementChanged,
    lockVersion: r.lockVersion,
    document: r.document ? { id: r.document.id, originalName: r.document.originalName, size: r.document.size } : null,
  };
}

export function toQuoteSummary(q: Quote) {
  return {
    id: q.id,
    entityId: q.entityId,
    leadId: q.leadId,
    companyId: q.companyId,
    number: q.number,
    status: q.status,
    enquiryRef: q.enquiryRef,
    outcome: q.outcome,
    outcomeAt: q.outcomeAt?.toISOString() ?? null,
    cancelledAt: q.cancelledAt?.toISOString() ?? null,
    cancelReason: q.cancelReason,
    createdAt: q.createdAt.toISOString(),
    updatedAt: q.updatedAt.toISOString(),
  };
}

/** SPEC-0018-ADD-001: the quotation number series (one per entity, monthly, given at approval). */
export const QUOTATION_DOCUMENT_TYPE = "quotation";

/** Default series per entity code, e.g. TE-IN-QTN-2026-12-0001. A Super Admin can change the prefix. */
export const QUOTATION_NUMBERING_DEFAULTS: Record<string, { prefix: string }> = {
  india: { prefix: "TE-IN-QTN-" },
  uae: { prefix: "TE-UAE-QTN-" },
};

/** Creates the entity's quotation series if it has none yet (used by the masters seed). */
export async function ensureQuotationNumbering(tx: Prisma.TransactionClient, entity: { id: number; code: string }, actorId: number) {
  const existing = await tx.numberingConfiguration.findFirst({ where: { entityId: entity.id, documentType: QUOTATION_DOCUMENT_TYPE, active: true } });
  if (existing) return { created: false, config: existing };
  const defaults = QUOTATION_NUMBERING_DEFAULTS[entity.code];
  if (!defaults) throw new Error(`No default quotation series for entity code "${entity.code}"`);
  const config = await setNumberingConfiguration(tx, {
    entityId: entity.id,
    documentType: QUOTATION_DOCUMENT_TYPE,
    prefix: defaults.prefix,
    padding: 4,
    periodType: "month",
    resetPolicy: "monthly",
    createdBy: actorId,
  });
  return { created: true, config };
}

/**
 * Gives the quote its number at its first approval, inside the approval transaction; a Re-Quote
 * keeps the number it already has. Discarded drafts never reach this, so they use no number.
 * The numbering engine records every allocation (insert-only) and the unique (entityId, number)
 * key on Quote refuses any duplicate, rolling the whole approval back.
 */
export async function allocateQuoteNumber(tx: Prisma.TransactionClient, quote: { id: number; entityId: number; number: string | null }, now = new Date()) {
  if (quote.number) return quote.number;
  const config = await tx.numberingConfiguration.findFirst({ where: { entityId: quote.entityId, documentType: QUOTATION_DOCUMENT_TYPE, active: true } });
  if (!config) {
    throw new MutationAuthorizationError("The quotation number series is not set up for this company. A Super Admin can set it up under Masters.", 409);
  }
  const { reference } = await allocateNumberingReferenceForEntity(tx, quote.entityId, QUOTATION_DOCUMENT_TYPE, now);
  await tx.quote.update({ where: { id: quote.id }, data: { number: reference } });
  return reference;
}

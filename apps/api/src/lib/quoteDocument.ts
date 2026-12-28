import type { Prisma } from "@prisma/client";
import {
  PAGE_MASTER_KINDS,
  QUOTE_MASTER_DEFS,
  RETIRED_QUOTE_MASTER_KINDS,
  quotePagesInputFrom,
  type IssuingEntity,
  type MasterContent,
  type PageMasterKind,
  type QuoteDocContext,
  type QuotePagesInput,
  type QuoteSnapshot,
} from "@testron/shared/quotation";
import type { RequirementAnswers } from "@testron/shared";
import { activeRate, fxOf } from "./exchangeRates.js";
import { MutationAuthorizationError } from "./mutationAuthorization.js";
import { answersOfVersion, checkDraftState, currentMaster, currentRuleState, mastersChangedOf, stableJson } from "./quotes.js";

/**
 * SPEC-0005-ADD-002: gathers what the quotation pages need for one revision: the customer from the
 * Company record (refreshed while in draft), the entity's current quotation masters and the frozen
 * requirement. The page input itself is built by the shared quotePagesInputFrom, the same function
 * the wizard's live preview runs. Reads only; the caller has already checked the user may see the quote.
 */

export { PAGE_MASTER_KINDS };

const TAX_ID_TYPE: Record<IssuingEntity, { type: string; label: string }> = { india: { type: "in_gstin", label: "GSTIN" }, uae: { type: "uae_trn", label: "TRN" } };

function asContent(value: Prisma.JsonValue | undefined): MasterContent {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as MasterContent) : {};
}

type QuoteRef = { id: number; entityId: number; companyId: number; number: string | null; enquiryRef: string };
type RevisionRef = { revision: number; state: Prisma.JsonValue; currency: string; baseCurrency?: string | null; exchangeRate?: string | null; createdById: number; requirementVersionId?: number | null; masterVersionIds?: Prisma.JsonValue | null };

/** Master versions a revision is pinned to (a Re-Quote keeps the previous revision's), by kind. */
export function pinnedMasterIds(value: Prisma.JsonValue | null | undefined): Partial<Record<PageMasterKind, number>> {
  const out: Partial<Record<PageMasterKind, number>> = {};
  if (!value || typeof value !== "object" || Array.isArray(value)) return out;
  for (const kind of PAGE_MASTER_KINDS) {
    const id = (value as Record<string, unknown>)[kind];
    if (typeof id === "number" && Number.isInteger(id) && id > 0) out[kind] = id;
  }
  return out;
}

/** The text of the customer summary a revision was issued with. */
function summaryOf(r: { changeList: Prisma.JsonValue | null; state: Prisma.JsonValue }): string {
  const list = r.changeList as { summary?: unknown } | null;
  if (list && typeof list.summary === "string") return list.summary;
  const doc = (r.state as { doc?: { summary?: unknown } } | null)?.doc;
  return typeof doc?.summary === "string" ? doc.summary : "";
}

export type QuoteDocSource = {
  context: QuoteDocContext;
  /** Master kind -> QuoteMasterVersion id used. Empty kinds are absent. */
  masterVersionIds: Partial<Record<PageMasterKind, number>>;
};

/**
 * CHG-000086: every master a draft no longer matches, the ones Use Current Masters would bring in:
 * its copy of the suggestion rules and materials, the page masters a Re-Quote pinned (by content, so
 * a re-confirmation alone does not count), and an exchange rate taken from Masters.
 */
export async function draftMastersChanged(
  db: Prisma.TransactionClient,
  entityId: number,
  open: { state: Prisma.JsonValue; masterVersionIds?: Prisma.JsonValue | null; currency?: string | null; baseCurrency?: string | null; exchangeRate?: string | null; exchangeRateSource?: string | null },
): Promise<string[]> {
  const out = mastersChangedOf((open.state as { m?: Parameters<typeof mastersChangedOf>[0] } | null)?.m, await currentRuleState(db, entityId));
  const pinned = pinnedMasterIds(open.masterVersionIds);
  for (const kind of PAGE_MASTER_KINDS) {
    const id = pinned[kind];
    if (!id) continue;
    const [was, now] = await Promise.all([db.quoteMasterVersion.findFirst({ where: { id, entityId, kind } }), currentMaster(db, entityId, kind)]);
    if (stableJson(was?.content ?? null) !== stableJson(now?.content ?? null)) out.push(QUOTE_MASTER_DEFS[kind].label);
  }
  if (open.baseCurrency && open.currency && open.currency !== open.baseCurrency && open.exchangeRateSource !== "manual") {
    const rate = await activeRate(db, entityId, open.currency);
    if (rate && rate.rate !== open.exchangeRate) out.push("Exchange rate");
  }
  return out;
}

/** The context of one revision (see QuoteDocContext). Signatory phone and email are left out. */
export async function quoteDocContext(tx: Prisma.TransactionClient, quote: QuoteRef, revision: RevisionRef): Promise<QuoteDocSource> {
  const entity = await tx.entity.findUnique({ where: { id: quote.entityId }, select: { code: true } });
  if (!entity || (entity.code !== "india" && entity.code !== "uae")) {
    throw new MutationAuthorizationError("Quotations are set up for the India and UAE companies only.", 409);
  }
  const issuing = entity.code as IssuingEntity;

  const masters: QuoteDocContext["masters"] = {};
  const masterVersionIds: QuoteDocSource["masterVersionIds"] = {};
  const unconfirmedMasters: string[] = [];
  // A revision pinned to master versions (a Re-Quote) keeps them until the user updates to the current ones.
  const pinned = pinnedMasterIds(revision.masterVersionIds);
  for (const kind of PAGE_MASTER_KINDS) {
    const pinnedId = pinned[kind];
    const row = pinnedId
      ? ((await tx.quoteMasterVersion.findFirst({ where: { id: pinnedId, entityId: quote.entityId, kind } })) ?? (await currentMaster(tx, quote.entityId, kind)))
      : await currentMaster(tx, quote.entityId, kind);
    if (!row) continue;
    masters[kind] = asContent(row.content);
    masterVersionIds[kind] = row.id;
    // Retired kinds (moved to the catalogue) can no longer be confirmed, so they never block.
    if (row.status !== "confirmed" && !RETIRED_QUOTE_MASTER_KINDS.includes(kind)) unconfirmedMasters.push(QUOTE_MASTER_DEFS[kind].label);
  }
  const people = masters.signatories?.people;
  if (masters.signatories && Array.isArray(people)) {
    masters.signatories = { ...masters.signatories, people: people.map((p) => ({ name: p.name ?? "", title: p.title ?? "" })) };
  }

  const company = await tx.company.findFirst({
    where: { id: quote.companyId, entityId: quote.entityId },
    include: { addresses: { orderBy: [{ isDefault: "desc" }, { id: "asc" }] }, contacts: { where: { active: true }, orderBy: [{ isPrimary: "desc" }, { id: "asc" }] }, taxRegistrations: { orderBy: { id: "asc" } } },
  });
  if (!company) throw new MutationAuthorizationError("The quotation's company was not found.", 404);
  const address = company.addresses[0];
  const contact = company.contacts[0];
  const taxId = TAX_ID_TYPE[issuing];
  const registration = company.taxRegistrations.find((r) => r.type === taxId.type);
  const addressText = address
    ? [address.line1, address.line2, [address.city, address.state, address.postalCode].filter(Boolean).join(", "), address.country].filter((l) => l && l.trim()).join("\n")
    : "";

  const creator = await tx.user.findUnique({ where: { id: revision.createdById }, select: { name: true } });
  let requirement: RequirementAnswers | null = null;
  let requirementVersion = 1;
  if (revision.requirementVersionId) {
    const version = await tx.requirementVersion.findFirst({ where: { id: revision.requirementVersionId, entityId: quote.entityId } });
    requirement = version ? answersOfVersion(version) : null;
    if (version) requirementVersion = version.version;
  }
  // From Rev 1: the issued revisions before this one, for the change list and the Revision History page.
  const earlier = revision.revision > 0
    ? await tx.quoteRevision.findMany({ where: { quoteId: quote.id, entityId: quote.entityId, revision: { lt: revision.revision }, status: { in: ["issued", "superseded"] } }, orderBy: { revision: "asc" } })
    : [];
  const last = earlier.at(-1);

  const context: QuoteDocContext = {
    issuing,
    number: quote.number ?? "",
    revision: revision.revision,
    currency: revision.currency,
    fx: fxOf(revision),
    enquiryRef: quote.enquiryRef,
    creatorName: creator?.name ?? "",
    customer: {
      name: company.legalName,
      address: addressText,
      contact: contact ? [contact.name, contact.role].filter(Boolean).join(", ") : "",
      email: contact?.email || company.email,
      phone: contact?.phone || company.phone,
      country: address?.country || company.country,
      state: address?.state || "",
      taxLabel: taxId.label,
      ...(registration ? { taxId: registration.number } : {}),
    },
    masters,
    unconfirmedMasters,
    requirement,
    requirementVersion,
    ...(revision.revision > 0
      ? {
          previous: (last?.snapshot as QuoteSnapshot | null | undefined) ?? null,
          history: earlier.map((r) => ({ revision: r.revision, date: String((r.state as { f?: { date?: unknown } } | null)?.f?.date ?? r.approvedAt?.toISOString().slice(0, 10) ?? ""), summary: summaryOf(r) })),
        }
      : {}),
  };
  return { context, masterVersionIds };
}

export type QuotePagesSource = {
  input: QuotePagesInput;
  context: QuoteDocContext;
  masterVersionIds: Partial<Record<PageMasterKind, number>>;
  /** Labels of masters used that are not confirmed yet (approval is blocked on these). */
  unconfirmedMasters: string[];
};

/** The page input of one revision, from its stored wizard state. */
export async function quotePagesSource(tx: Prisma.TransactionClient, quote: QuoteRef, revision: RevisionRef, opts: { draft: boolean }): Promise<QuotePagesSource> {
  const state = checkDraftState(revision.state);
  const { context, masterVersionIds } = await quoteDocContext(tx, quote, revision);
  return { input: quotePagesInputFrom(context, state, opts), context, masterVersionIds, unconfirmedMasters: context.unconfirmedMasters };
}

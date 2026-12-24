import type { Prisma } from "@prisma/client";
import {
  chargesOf,
  machineModelsOf,
  placeOfSupply,
  QUOTE_MASTER_DEFS,
  taxSettingsOf,
  type IssuingEntity,
  type MachineModel,
  type MasterContent,
  type MasterRow,
  type QuotePagesInput,
  type QuotePartType,
  type QuoteState,
} from "@testron/shared/quotation";
import { MutationAuthorizationError } from "./mutationAuthorization.js";
import { checkDraftState, currentMaster, partsOfState } from "./quotes.js";

/**
 * SPEC-0005-ADD-002 Phase 3: gathers what the quotation pages need for one revision: the wizard
 * state, the customer from the Company record (refreshed while in draft), and the entity's current
 * quotation masters. Reads only; the caller has already checked the user may see the quote.
 */

/** Masters the pages print from, with the master version each came from. */
export const PAGE_MASTER_KINDS = ["company", "bank", "clauses", "charges", "component_makes", "machine_models", "signatories", "tax"] as const;
type PageMasterKind = (typeof PAGE_MASTER_KINDS)[number];

const TAX_ID_TYPE: Record<IssuingEntity, { type: string; label: string }> = { india: { type: "in_gstin", label: "GSTIN" }, uae: { type: "uae_trn", label: "TRN" } };

function asContent(value: Prisma.JsonValue | undefined): MasterContent {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as MasterContent) : {};
}

export type QuotePagesSource = {
  input: QuotePagesInput;
  /** Master kind -> QuoteMasterVersion id used. Empty kinds are absent. */
  masterVersionIds: Partial<Record<PageMasterKind, number>>;
  /** Labels of masters used that are not confirmed yet (approval is blocked on these). */
  unconfirmedMasters: string[];
};

export async function quotePagesSource(
  tx: Prisma.TransactionClient,
  quote: { id: number; entityId: number; companyId: number; number: string | null; enquiryRef: string },
  revision: { revision: number; state: Prisma.JsonValue; currency: string; createdById: number },
  opts: { draft: boolean },
): Promise<QuotePagesSource> {
  const state: QuoteState = checkDraftState(revision.state);
  const entity = await tx.entity.findUnique({ where: { id: quote.entityId }, select: { code: true } });
  if (!entity || (entity.code !== "india" && entity.code !== "uae")) {
    throw new MutationAuthorizationError("Quotations are set up for the India and UAE companies only.", 409);
  }
  const issuing = entity.code as IssuingEntity;

  const masters: Partial<Record<PageMasterKind, MasterContent>> = {};
  const masterVersionIds: QuotePagesSource["masterVersionIds"] = {};
  const unconfirmedMasters: string[] = [];
  for (const kind of PAGE_MASTER_KINDS) {
    const row = await currentMaster(tx, quote.entityId, kind);
    if (!row) continue;
    masters[kind] = asContent(row.content);
    masterVersionIds[kind] = row.id;
    if (row.status !== "confirmed") unconfirmedMasters.push(QUOTE_MASTER_DEFS[kind].label);
  }

  const company = await tx.company.findFirst({
    where: { id: quote.companyId, entityId: quote.entityId },
    include: { addresses: { orderBy: [{ isDefault: "desc" }, { id: "asc" }] }, contacts: { where: { active: true }, orderBy: [{ isPrimary: "desc" }, { id: "asc" }] }, taxRegistrations: { orderBy: { id: "asc" } } },
  });
  if (!company) throw new MutationAuthorizationError("The quotation's company was not found.", 404);
  const address = company.addresses[0];
  const contact = company.contacts[0];
  const choices = state.doc ?? {};
  const country = choices.place?.country?.trim() || address?.country || company.country;
  const stateName = choices.place?.state?.trim() || address?.state || "";
  const taxId = TAX_ID_TYPE[issuing];
  const registration = company.taxRegistrations.find((r) => r.type === taxId.type);
  const addressText = address
    ? [address.line1, address.line2, [address.city, address.state, address.postalCode].filter(Boolean).join(", "), address.country].filter((l) => l && l.trim()).join("\n")
    : "";

  const tax = taxSettingsOf(masters.tax);
  const place = placeOfSupply(issuing, { country, state: stateName }, tax);
  const models: Partial<Record<QuotePartType, MachineModel | null>> = {};
  const modelList = machineModelsOf(masters.machine_models);
  for (const part of partsOfState(state)) {
    const name = choices.models?.[part];
    models[part] = name ? (modelList.find((m) => m.name === name) ?? null) : null;
  }
  const people = Array.isArray(masters.signatories?.people) ? (masters.signatories.people as MasterRow[]) : [];
  const signer = choices.signatory ? people.find((p) => p.name === choices.signatory) : undefined;
  const creator = await tx.user.findUnique({ where: { id: revision.createdById }, select: { name: true } });
  const f = state.f;
  const charges = masters.charges ?? {};

  const input: QuotePagesInput = {
    state,
    settings: { currency: revision.currency, discountPercent: f.discount || "0", charges: choices.charges ?? chargesOf(charges), place, tax },
    number: quote.number ?? "",
    revision: revision.revision,
    date: f.date || "",
    validityDays: f.validity || (typeof charges.validityDays === "string" ? charges.validityDays : "") || "30",
    reference: quote.enquiryRef || f.reference || "",
    ...(f.subject ? { subject: f.subject } : {}),
    preparedBy: f.by || creator?.name || "",
    customer: {
      name: company.legalName,
      address: addressText,
      contact: contact ? [contact.name, contact.role].filter(Boolean).join(", ") : "",
      email: contact?.email || company.email,
      phone: contact?.phone || company.phone,
      taxLabel: taxId.label,
      ...(registration ? { taxId: registration.number } : {}),
    },
    masters: { company: masters.company ?? {}, bank: masters.bank ?? {}, clauses: masters.clauses ?? {}, charges, makes: masters.component_makes ?? {} },
    models,
    signatory: signer ? { name: signer.name ?? "", title: signer.title ?? "" } : null,
    draft: opts.draft,
  };
  return { input, masterVersionIds, unconfirmedMasters };
}

/**
 * SPEC-0005-ADD-002 Phase 4: everything outside the wizard state that the quotation pages and the
 * review checks need (customer from the Company record, the entity's masters, the frozen
 * requirement). The server gathers it once; the same pure functions below then build the page
 * input for the printed PDF and for the wizard's live preview, so the two cannot disagree.
 */
import type { RequirementAnswers } from "../requirementForms.js";
import { PART_NAMES } from "./rules.js";
import { NOT_APPLICABLE_CODE, type IncotermRow, chargesAgainstIncoterm, incotermRows, parseIncoterm } from "./incoterms.js";
import { requirementAnnex, type RequirementAnnex } from "./annex.js";
import { diffQuoteRevisions, snapshotQuote, type QuoteChange, type QuoteSnapshot } from "./combine.js";
import type { MachineModel } from "./document.js";
import type { DerivedPart } from "./engine.js";
import { REQUIREMENT_OF_PART } from "./formFields.js";
import { chargesOf, labelValueLines, machineModelsOf, missingRequired, taxSettingsOf, type MasterContent, type MasterRow } from "./masters.js";
import { makeRowsOf } from "./models.js";
import { fromBaseText, isForeign, type QuoteFx } from "./fx.js";
import { buildQuotePages, type QuotePages, type QuotePagesInput } from "./pages.js";
import { placeOfSupply, type IssuingEntity } from "./quoteTax.js";
import { reviewChecks, type ReviewIssue } from "./review.js";
import { QUOTE_PART_TYPES, type QuotePartType, type QuoteState } from "./types.js";

/** Masters the pages print from. */
export const PAGE_MASTER_KINDS = ["company", "bank", "clauses", "charges", "component_makes", "machine_models", "signatories", "tax", "incoterms"] as const;
export type PageMasterKind = (typeof PAGE_MASTER_KINDS)[number];

export type QuoteDocContext = {
  issuing: IssuingEntity;
  /** Blank until the number is given at approval. */
  number: string;
  revision: number;
  currency: string;
  /** SPEC-0005-ADD-004: the quote currency against the entity's base currency and the revision's rate. */
  fx?: QuoteFx | null;
  /** Where the enquiry came from, when set on the quote itself. */
  enquiryRef: string;
  /** Who started this revision (default "Prepared by"). */
  creatorName: string;
  /** From the Company record: default address, primary contact, GSTIN (India) or TRN (UAE). */
  customer: { name: string; address: string; contact: string; email: string; phone: string; country: string; state: string; taxLabel: string; taxId?: string };
  masters: Partial<Record<PageMasterKind, MasterContent>>;
  /** Labels of the masters in use that are not confirmed yet. */
  unconfirmedMasters: string[];
  /** The frozen requirement answers this revision was started from (null when none). */
  requirement: RequirementAnswers | null;
  /** From Rev 1: what changed since the last issued revision, when already worked out (issued revisions). */
  changes?: QuoteChange[] | null;
  /** The requirement version this revision was started from (1 when none was saved). */
  requirementVersion?: number;
  /** From Rev 1: the last issued revision's stored snapshot, to work out the change list of a draft. */
  previous?: QuoteSnapshot | null;
  /** From Rev 1: every issued revision before this one, oldest first, for the Revision History page. */
  history?: Array<{ revision: number; date: string; summary: string }>;
};

/** A copy of the state as this revision will store it (its revision number set). */
function asRevision(state: QuoteState, revision: number): QuoteState {
  return { ...state, f: { ...state.f, rev: String(revision) } };
}

/** The storable snapshot of a revision, as approval saves it. */
export function quoteSnapshotOf(ctx: QuoteDocContext, state: QuoteState, settings: QuotePagesInput["settings"]): QuoteSnapshot {
  return snapshotQuote(asRevision(state, ctx.revision), settings, ctx.requirementVersion ?? 1);
}

/** From Rev 1: what changed since the last issued revision. Null on Rev 0. */
export function quoteChanges(ctx: QuoteDocContext, state: QuoteState, settings: QuotePagesInput["settings"]) {
  if (ctx.revision === 0) return null;
  if (ctx.previous) return diffQuoteRevisions(ctx.previous, quoteSnapshotOf(ctx, state, settings));
  return ctx.changes ? { fromRevision: ctx.revision - 1, toRevision: ctx.revision, count: ctx.changes.length, sameCurrency: true, totalChangeMinor: null, changes: ctx.changes } : null;
}

export type Signatory = { name: string; title: string };

export const quoteModels = (ctx: QuoteDocContext): MachineModel[] => machineModelsOf(ctx.masters.machine_models);

export function quoteSignatories(ctx: QuoteDocContext): Signatory[] {
  const people = ctx.masters.signatories?.people;
  return (Array.isArray(people) ? (people as MasterRow[]) : []).filter((p) => p.name?.trim()).map((p) => ({ name: p.name ?? "", title: p.title ?? "" }));
}

const str = (c: MasterContent | undefined, k: string): string => {
  const v = c?.[k];
  return typeof v === "string" ? v : "";
};

const PLACEHOLDER = /placeholder|to be (confirmed|filled|advised|provided)|\btb[acd]\b|x{4,}|filled from|not available|sample/i;

/** True while the bank master is missing a required value or still holds placeholder text. */
export function bankDetailsArePlaceholders(bank: MasterContent | undefined): boolean {
  if (!bank) return true;
  if (missingRequired("bank", bank).length) return true;
  return ["beneficiary", "bankName", "accountNumber", "iban", "swift", "ifsc"].some((k) => PLACEHOLDER.test(str(bank, k)));
}

/** The customer's place for tax: the quote's own override, else the Company record. */
export function quotePlace(ctx: QuoteDocContext, state: QuoteState): { country: string; state: string } {
  const p = state.doc?.place;
  return { country: p?.country?.trim() || ctx.customer.country, state: p?.state?.trim() || ctx.customer.state };
}

/** Annexure data per part, from the frozen requirement. */
export function quoteAnnex(ctx: QuoteDocContext, state: QuoteState): Partial<Record<QuotePartType, RequirementAnnex | null>> {
  const out: Partial<Record<QuotePartType, RequirementAnnex | null>> = {};
  for (const p of QUOTE_PART_TYPES) if (state.q[p]) out[p] = requirementAnnex(p, ctx.requirement?.[REQUIREMENT_OF_PART[p]]);
  return out;
}

/** The page input for one revision: the wizard state plus the context. Pure. */
export function quotePagesInputFrom(ctx: QuoteDocContext, state: QuoteState, opts: { draft: boolean }): QuotePagesInput {
  const choices = state.doc ?? {};
  const tax = taxSettingsOf(ctx.masters.tax);
  const place = placeOfSupply(ctx.issuing, quotePlace(ctx, state), tax);
  const modelList = quoteModels(ctx);
  const models: Partial<Record<QuotePartType, MachineModel | null>> = {};
  for (const part of QUOTE_PART_TYPES) {
    const q = state.q[part];
    if (!q) continue;
    // SPEC-0005-ADD-003: a catalogue model loaded into the part wins, from its frozen copy.
    if (q.mm) {
      models[part] = { name: q.mm.name, summary: labelValueLines(q.mm.summary), spec: labelValueLines(q.mm.spec) };
      continue;
    }
    const name = choices.models?.[part];
    models[part] = name ? (modelList.find((m) => m.name === name) ?? null) : null;
  }
  // The make table follows the BOM when the machine was built from a catalogue model.
  const machine = state.q.machine;
  const makes: MasterContent = machine?.mm ? { makes: makeRowsOf(machine) } : (ctx.masters.component_makes ?? {});
  const signer = choices.signatory ? quoteSignatories(ctx).find((p) => p.name === choices.signatory) : undefined;
  const f = state.f;
  const charges = chargesInQuoteCurrency(ctx.masters.charges ?? {}, ctx.fx);
  const c = ctx.customer;
  const settings: QuotePagesInput["settings"] = { currency: ctx.currency, discountPercent: f.discount || "0", charges: choices.charges ?? chargesOf(charges), place, tax };
  const changes = quoteChanges(ctx, state, settings);
  return {
    state,
    settings,
    number: ctx.number,
    revision: ctx.revision,
    date: f.date || "",
    validityDays: f.validity || str(charges, "validityDays") || "30",
    reference: ctx.enquiryRef || f.reference || "",
    ...(f.subject ? { subject: f.subject } : {}),
    preparedBy: f.by || ctx.creatorName,
    customer: { name: c.name, address: c.address, contact: c.contact, email: c.email, phone: c.phone, taxLabel: c.taxLabel, ...(c.taxId ? { taxId: c.taxId } : {}) },
    masters: { company: ctx.masters.company ?? {}, bank: ctx.masters.bank ?? {}, clauses: ctx.masters.clauses ?? {}, charges, makes, incoterms: ctx.masters.incoterms ?? {} },
    models,
    signatory: signer ?? null,
    draft: opts.draft,
    ...(changes ? { changes: changes.changes, history: ctx.history ?? [] } : {}),
    annex: quoteAnnex(ctx, state),
  };
}

/**
 * The charges master with its amounts (fixed charges, engineer day rate) turned into the quote
 * currency, since the master keeps them in the base currency. Unchanged when no rate is set.
 */
export function chargesInQuoteCurrency(content: MasterContent, fx: QuoteFx | null | undefined): MasterContent {
  if (!isForeign(fx) || !fx.rate) return content;
  const rate = fx.rate;
  const out: MasterContent = { ...content };
  const day = str(content, "engineerDayRate");
  if (day.trim()) out.engineerDayRate = fromBaseText(day, rate);
  if (Array.isArray(content.charges)) {
    out.charges = content.charges.map((r) => (String(r.amount ?? "").trim() ? { ...r, amount: fromBaseText(r.amount, rate) } : r));
  }
  return out;
}

/** Screw diameter and L/D written in a model name such as "TSE 40/48". */
export function modelSize(name: string): { d: number; ld: number } | null {
  const m = /(\d{2,3})\s*\/\s*(\d{2})\b/.exec(name);
  return m ? { d: Number(m[1]), ld: Number(m[2]) } : null;
}

/** A warning when the chosen model's size differs from what the inputs work out. */
export function modelMismatch(model: MachineModel, D: DerivedPart): string | null {
  const size = modelSize(model.name);
  const d = Number(D.g.x.d);
  const ld = Number(D.g.x.ld);
  if (!size || !Number.isFinite(d) || !Number.isFinite(ld) || !d || !ld) return null;
  if (size.d === d && size.ld === ld) return null;
  return `The model ${model.name} has a ${size.d} mm screw at L/D ${size.ld}, but the inputs work out ${d} mm at L/D ${ld}. Check the model or the inputs.`;
}

/** Review checks for the wizard's Review step and for approval (Phase 5), from the same context. */
export function quoteReview(ctx: QuoteDocContext, state: QuoteState, built: QuotePages = buildQuotePages(quotePagesInputFrom(ctx, state, { draft: true }))): ReviewIssue[] {
  const place = quotePlace(ctx, state);
  const uncheckedNotes: Partial<Record<QuotePartType, number>> = {};
  for (const p of QUOTE_PART_TYPES) {
    const n = state.q[p]?.notes?.filter((x) => !x.ok).length ?? 0;
    if (n) uncheckedNotes[p] = n;
  }
  const signatory = state.doc?.signatory && quoteSignatories(ctx).some((s) => s.name === state.doc?.signatory) ? state.doc.signatory : null;
  const issues = reviewChecks({
    offer: built.offer,
    derived: built.derived,
    models: Object.fromEntries(QUOTE_PART_TYPES.filter((p) => state.q[p]).map((p) => [p, built.document.models.find((m) => m.part === p)?.name ?? null])),
    customer: { name: ctx.customer.name, address: ctx.customer.address, country: place.country, state: place.state },
    unconfirmedMasters: ctx.unconfirmedMasters,
    bankDetailsArePlaceholders: bankDetailsArePlaceholders(ctx.masters.bank),
    signatory,
    uncheckedNotes,
  });
  if (isForeign(ctx.fx) && !ctx.fx.rate) {
    issues.push({ code: "no_exchange_rate", message: `No exchange rate for ${ctx.fx.currency}. Add one under Masters → Exchange Rates, or set the rate on this quotation (Price step).`, blocking: true });
  }
  // CHG-000077: each goods part needs an Incoterm and its place; freight and insurance should follow it.
  const incoRows = incotermRows(ctx.masters.incoterms);
  const charges = state.doc?.charges ?? chargesOf(ctx.masters.charges ?? {});
  const used: IncotermRow[] = [];
  for (const p of QUOTE_PART_TYPES) {
    const q = state.q[p];
    if (!q) continue;
    const text = String(q.t.inco ?? "").trim();
    const got = parseIncoterm(text, incoRows);
    if (!text) issues.push({ code: "no_incoterm", message: `Choose the Incoterm for ${PART_NAMES[p]} on the Terms step.`, blocking: false, part: p });
    else if (!got.row) issues.push({ code: "unknown_incoterm", message: `"${text}" is not an Incoterm in Masters. Choose one on the Terms step.`, blocking: false, part: p });
    else if (got.row.code !== NOT_APPLICABLE_CODE && !got.place) issues.push({ code: "no_incoterm_place", message: `Enter the ${(got.row.place || "place").toLowerCase()} for ${got.row.code} (${PART_NAMES[p]}, Terms step).`, blocking: false, part: p });
    if (got.row && got.row.code !== NOT_APPLICABLE_CODE) used.push(got.row);
  }
  // Charges are for the whole quotation, so they are checked once, and only when the parts agree on who pays.
  const payers = new Set(used.map((r) => `${r.freight}/${r.insurance}`));
  if (payers.size > 1) issues.push({ code: "mixed_incoterms", message: `The parts use Incoterms with different freight or insurance payers (${[...new Set(used.map((r) => r.code))].join(", ")}). The charges are for the whole quotation: say on the Price step who pays.`, blocking: false });
  else if (used[0]) for (const m of chargesAgainstIncoterm(charges, used[0])) issues.push({ code: "charge_vs_incoterm", message: m, blocking: false });
  const machine = built.derived.machine;
  const name = state.doc?.models?.machine;
  const model = name ? quoteModels(ctx).find((m) => m.name === name) : undefined;
  if (machine && model) {
    const w = modelMismatch(model, machine);
    if (w) issues.push({ code: "model_mismatch", message: w, blocking: false, part: "machine" });
  }
  return issues;
}

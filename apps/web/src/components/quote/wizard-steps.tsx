import {
  AlertTriangle, ArrowLeft, Coins, ArrowRight, Banknote, BookOpen, Boxes, Building2, Check, CheckCircle2, CircleSlash, ClipboardList, Cog, FileText,
  Files, GitCompare, Layers, Minus, ListChecks, MapPin, Package, PencilRuler, Plus, Receipt, RotateCcw, ScrollText, ShieldCheck, SlidersHorizontal,
  Info, Ship, Sparkles, Trash2, Truck, Undo2, UserRound, X, type LucideIcon,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { REQUIREMENT_FORMS, REQUIREMENT_TYPE_LABELS } from "@testron/shared";
import {
  DEFAULT_BARREL_RULES, DRAWING_PARTS, MATERIALS, materialKindLabel, PART_FORMATS, PART_NAMES, PART_PAGES, PLACE_OF_SUPPLY_LABELS, QUOTE_PAGE_TOGGLES, QUOTE_PART_TYPES,
  REQUIREMENT_OF_PART, SCOPE_PRESETS, SET_ROW, barrelBehaviour, barrelPurposes, barrelTypesOf, canApprove, chargesOf, drawExtruder, formatMinor, inputFields,
  chargesInQuoteCurrency, productRateIn, toBaseMinor, quoteAnnex, quoteModels, quotePagesInputFrom, quotePlace, quoteReview, catalogueReviewIssues, quoteSignatories, quoteStateFromAnswers, applyHouseDefaults, chargesAgainstIncoterm, chargesForIncoterm, composeIncoterm, defaultIncoterm, incotermRows, parseIncoterm, NOT_APPLICABLE_CODE,
  type DerivedLine, type DerivedPart, type InputOption, type PartState, type QuoteCharge, type QuoteDocContext, type QuotePages, type QuotePartType,
  type QuoteState, type Supply,
} from "@testron/shared/quotation";
import type { QuoteDetail } from "@/api/quotes";
import { selectClass, useMasterLabel } from "@/components/company-fields";
import { CardTitle } from "@/components/company/card-title";
import { Notice } from "@/components/page-chips";
import { AnswerSummary } from "@/components/requirement-form/answer-summary";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import { cn } from "@/lib/cn";
import { notify } from "@/lib/notify";
import { formatDate } from "@/lib/format-date";
import { CostMarginPanel, ProductLink, ProductPicker, QuoteCostingCard, productDisplay, useCanSeeCost, useLiveCosting } from "./catalogue-bits";
import { QuoteCurrencyField, rateLine, type QuoteMoney } from "./currency-bits";
import { changedFromModel, ModelBomPanel, ModelChooser, useModelDiff } from "./model-bits";
import { PART_ICONS } from "./quote-meta";
import { Flag, Segmented, Stat, StepHead, Tag, WField, textareaClass } from "./quote-ui";

/**
 * SPEC-0005-ADD-002 Phase 4: the wizard's steps (the POC's steps, with the house content). Every
 * change goes through `update`, which works on a copy of the state; the engine in
 * @testron/shared/quotation works out the BOM, sections and prices from it.
 */

export type WizardCtx = {
  entityId: number;
  state: QuoteState;
  update: (change: (s: QuoteState) => void, keepReviewed?: boolean) => void;
  part: QuotePartType;
  setPart: (p: QuotePartType) => void;
  D: DerivedPart;
  built: QuotePages;
  ctx: QuoteDocContext;
  quote: QuoteDetail;
  readOnly: boolean;
  goStep: (key: StepKey) => void;
  /** Phase 5: Submit for Approval (or the approver's actions), shown at the end of the Review step. */
  review?: (todo: number) => ReactNode;
  /** SPEC-0005-ADD-004: the quote currency and how to change it. */
  money?: QuoteMoney;
};

export type StepKey = "lead" | "customer" | "inputs" | "scope" | "bom" | "drawing" | "sections" | "pages" | "price" | "terms" | "review";
export type StepDef = { key: StepKey; label: string; icon: LucideIcon; perPart: boolean; target: (p: QuotePartType) => string | null };

export const STEPS: StepDef[] = [
  { key: "lead", label: "Requirement & Parts", icon: ClipboardList, perPart: false, target: () => null },
  { key: "customer", label: "Customer & Letter", icon: Building2, perPart: false, target: () => "customer" },
  { key: "inputs", label: "Inputs & Model", icon: SlidersHorizontal, perPart: true, target: (p) => `${p}:req` },
  { key: "scope", label: "Scope of Supply", icon: ListChecks, perPart: true, target: (p) => `${p}:bom` },
  { key: "bom", label: "Bill of Materials", icon: Boxes, perPart: true, target: (p) => `${p}:bom` },
  { key: "drawing", label: "Drawing", icon: PencilRuler, perPart: false, target: () => "machine:overview" },
  { key: "sections", label: "Sections", icon: FileText, perPart: true, target: (p) => (p === "machine" ? "machine:spec" : `${p}:req`) },
  { key: "pages", label: "Pages", icon: Files, perPart: false, target: () => null },
  { key: "price", label: "Price", icon: Banknote, perPart: true, target: () => "offer" },
  { key: "terms", label: "Terms", icon: ScrollText, perPart: true, target: () => "terms" },
  { key: "review", label: "Review", icon: ShieldCheck, perPart: false, target: () => null },
];


const parts = (s: QuoteState) => QUOTE_PART_TYPES.filter((p) => s.q[p]);
const money = (minor: number, cur: string) => `${formatMinor(minor, cur)} ${cur}`;
const uid = (prefix: string) => `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

/** Changes the current part only. */
function usePartUpdate(w: WizardCtx) {
  return (change: (q: PartState, s: QuoteState) => void) =>
    w.update((s) => {
      const q = s.q[w.part];
      if (q) change(q, s);
    });
}

/** Which part a per-part step works on. */
export function PartSwitch({ w }: { w: WizardCtx }) {
  const list = parts(w.state);
  if (list.length < 2) return null;
  return (
    <Segmented
      label="Part"
      value={w.part}
      options={list.map((p) => [p, PART_NAMES[p], PART_ICONS[p]] as const)}
      onChange={(p) => w.setPart(p)}
    />
  );
}

// ---------------------------------------------------------------- 1. Requirement and parts

export function LeadStep({ w }: { w: WizardCtx }) {
  const req = w.quote.requirement;
  const have = parts(w.state);
  const [showAnswers, setShowAnswers] = useState<QuotePartType | null>(null);
  const addPart = (p: QuotePartType) =>
    w.update((s) => {
      const answers = req?.answers?.[REQUIREMENT_OF_PART[p]];
      const fresh = quoteStateFromAnswers(p, answers, { today: s.f.date || new Date().toISOString().slice(0, 10), rules: s.m.rules, masters: { doDi: s.m.doDi, torqueLimit: s.m.torqueLimit },
        // CHG-000077: the company's default Incoterm, unless the customer's form gave one.
        inco: (t) => defaultIncoterm(w.ctx.masters.incoterms, w.ctx.issuing, t) });
      const q = fresh.q[p];
      if (q) s.q[p] = applyHouseDefaults(p, q);
    });
  const removePart = (p: QuotePartType) => {
    if (have.length < 2) return;
    if (!window.confirm(`Remove ${PART_NAMES[p]} from this quotation? Its inputs, scope and prices are cleared.`)) return;
    w.update((s) => {
      delete s.q[p];
      if (s.type === p) s.type = QUOTE_PART_TYPES.find((t) => s.q[t]) ?? s.type;
      if (s.doc?.models) delete s.doc.models[p];
    });
    if (w.part === p) w.setPart(QUOTE_PART_TYPES.find((t) => t !== p && w.state.q[t]) ?? w.part);
  };
  return (
    <div className="flex flex-col gap-4">
      <StepHead icon={ClipboardList} title="Requirement and parts">
        The requirement is taken from the lead as it was when the lead moved to Quotation. Choose the parts this quotation covers.
      </StepHead>
      <Card>
        <CardTitle icon={BookOpen}>Requirement from the lead</CardTitle>
        {req ? (
          <p className="mt-2 text-table text-muted-foreground">
            Version {req.version}, saved {formatDate(req.frozenAt)}.{" "}
            {req.requirementTypes.length ? `Types: ${req.requirementTypes.map((t) => REQUIREMENT_TYPE_LABELS[t]).join(", ")}.` : "No requirement type was ticked."}
          </p>
        ) : (
          <p className="mt-2 text-table text-muted-foreground">No requirement was saved for this lead. Enter the inputs in the wizard.</p>
        )}
      </Card>
      <div className="grid gap-3 md:grid-cols-2">
        {QUOTE_PART_TYPES.map((p) => {
          const q = w.state.q[p];
          const Icon = PART_ICONS[p];
          const answers = req?.answers?.[REQUIREMENT_OF_PART[p]];
          const answered = answers ? Object.keys(answers).length : 0;
          return (
            <Card key={p} className={cn(!q && "border-dashed bg-muted/20")}>
              <div className="flex items-start gap-3">
                <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", q ? "bg-primary/10 text-brand-foreground" : "bg-muted text-muted-foreground")}><Icon className="size-5" aria-hidden /></span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-foreground">{PART_FORMATS[p].name}</p>
                  <p className="text-label text-muted-foreground">{PART_FORMATS[p].blurb}</p>
                  <p className="mt-1.5 text-label">
                    {q?.form ? (
                      <span className="text-foreground">Form {REQUIREMENT_FORMS[REQUIREMENT_OF_PART[p]].code}: {q.form.filled} answers used{q.from ? `, ${Object.keys(q.from).length} inputs filled` : ""}</span>
                    ) : answered ? (
                      <span className="text-foreground">{answered} answers on the lead</span>
                    ) : (
                      <span className="text-muted-foreground">No form on the lead</span>
                    )}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {q ? (
                  <Button size="sm" variant="secondary" disabled={w.readOnly || have.length < 2} onClick={() => removePart(p)}><Trash2 aria-hidden />Remove Part</Button>
                ) : (
                  <Button size="sm" variant="secondary" disabled={w.readOnly} onClick={() => addPart(p)}><Plus aria-hidden />Add Part</Button>
                )}
                {answered ? (
                  <Button size="sm" variant="ghost" onClick={() => setShowAnswers(showAnswers === p ? null : p)}><ListChecks aria-hidden />{showAnswers === p ? "Hide Answers" : "See Answers"}</Button>
                ) : null}
              </div>
            </Card>
          );
        })}
      </div>
      {showAnswers && req?.answers?.[REQUIREMENT_OF_PART[showAnswers]] ? (
        <Card>
          <CardTitle icon={ListChecks} action={<Button size="sm" variant="ghost" onClick={() => setShowAnswers(null)}><X aria-hidden />Close</Button>}>
            {REQUIREMENT_FORMS[REQUIREMENT_OF_PART[showAnswers]].title}
          </CardTitle>
          <div className="mt-3"><AnswerSummary def={REQUIREMENT_FORMS[REQUIREMENT_OF_PART[showAnswers]]} answers={req.answers[REQUIREMENT_OF_PART[showAnswers]]!} /></div>
        </Card>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------- 2. Customer and letter

export function CustomerStep({ w }: { w: WizardCtx }) {
  const c = w.ctx.customer;
  const f = w.state.f;
  const place = quotePlace(w.ctx, w.state);
  const signatories = quoteSignatories(w.ctx);
  const setF = (k: string, v: string) => w.update((s) => { s.f[k] = v; });
  const setPlace = (k: "country" | "state", v: string) => w.update((s) => { s.doc ??= {}; s.doc.place = { ...s.doc.place, [k]: v }; });
  return (
    <div className="flex flex-col gap-4">
      <StepHead icon={Building2} title="Customer and letter">
        The customer comes from the company record and is refreshed until the quotation is approved. Change the company itself on its own page.
      </StepHead>
      <Card>
        <CardTitle icon={Building2} action={<Link className="text-table text-link-foreground hover:underline" to={`/companies/${w.quote.companyId}`}>Open Company</Link>}>{c.name}</CardTitle>
        <dl className="mt-3 grid gap-x-6 gap-y-2 text-table sm:grid-cols-2">
          <Row label="Address">{c.address ? <span className="whitespace-pre-line">{c.address}</span> : <Missing>No address on the company</Missing>}</Row>
          <Row label="Contact">{c.contact || <Missing>No contact</Missing>}</Row>
          <Row label="Email / Phone">{[c.email, c.phone].filter(Boolean).join(" / ") || <Missing>None</Missing>}</Row>
          <Row label={c.taxLabel}>{c.taxId || <span className="text-muted-foreground">Not registered</span>}</Row>
        </dl>
      </Card>
      <Card>
        <CardTitle icon={MapPin}>Place of supply</CardTitle>
        <p className="mt-1 text-label text-muted-foreground">Tax depends on the customer's country and, in India, the state. Change them here only for this quotation.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <WField id="q-country" label="Country" tag={w.state.doc?.place?.country ? "you" : "company"}>
            <Input id="q-country" disabled={w.readOnly} value={w.state.doc?.place?.country ?? ""} placeholder={c.country || "Country"} onChange={(e) => setPlace("country", e.target.value)} />
          </WField>
          <WField id="q-state" label="State" tag={w.state.doc?.place?.state ? "you" : "company"}>
            <Input id="q-state" disabled={w.readOnly} value={w.state.doc?.place?.state ?? ""} placeholder={c.state || "State"} onChange={(e) => setPlace("state", e.target.value)} />
          </WField>
        </div>
        <p className="mt-3 flex items-center gap-2 text-table">
          <StatusBadge tone={w.built.offer.tax.place === "unknown" ? "warning" : "info"}>{PLACE_OF_SUPPLY_LABELS[w.built.offer.tax.place]}</StatusBadge>
          <span className="text-muted-foreground">{[place.state, place.country].filter(Boolean).join(", ")}</span>
        </p>
      </Card>
      <Card>
        <CardTitle icon={FileText}>Letter</CardTitle>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <WField id="q-ref" label="Reference" tag="you" hint="Where the enquiry came from, as printed on the letter.">
            <Input id="q-ref" disabled={w.readOnly} maxLength={200} value={w.quote.enquiryRef || f.reference || ""} onChange={(e) => setF("reference", e.target.value)} />
          </WField>
          <WField id="q-subject" label="Subject" tag={f.subject ? "you" : "calc"} hint="Left blank, it is made from the models and parts.">
            <Input id="q-subject" disabled={w.readOnly} maxLength={300} value={f.subject ?? ""} placeholder={w.built.document.subject} onChange={(e) => setF("subject", e.target.value)} />
          </WField>
          <WField id="q-validity" label="Validity (days)" tag="master">
            <Input id="q-validity" disabled={w.readOnly} inputMode="numeric" value={f.validity ?? ""} onChange={(e) => setF("validity", e.target.value.replace(/\D/g, "").slice(0, 3))} />
          </WField>
          <WField id="q-by" label="Prepared by" tag={f.by ? "you" : "calc"}>
            <Input id="q-by" disabled={w.readOnly} maxLength={200} value={f.by ?? ""} placeholder={w.ctx.creatorName} onChange={(e) => setF("by", e.target.value)} />
          </WField>
          <WField id="q-sign" label="Signatory" tag="master" hint={signatories.length ? "Printed only on the approved quotation, never on drafts." : "Add signatories in Masters → Quotations."}>
            <select id="q-sign" className={selectClass} disabled={w.readOnly} value={w.state.doc?.signatory ?? ""} onChange={(e) => w.update((s) => { s.doc ??= {}; s.doc.signatory = e.target.value || undefined; })}>
              <option value="">Choose…</option>
              {signatories.map((p) => <option key={p.name} value={p.name}>{p.name}{p.title ? `, ${p.title}` : ""}</option>)}
            </select>
          </WField>
          {w.money ? (
            <QuoteCurrencyField entityId={w.entityId} quoteId={w.quote.id} state={w.state} money={w.money} readOnly={w.readOnly} />
          ) : (
            <WField id="q-cur" label="Currency" tag="master">
              <Input id="q-cur" disabled value={w.ctx.currency} />
            </WField>
          )}
        </div>
        <p className="mt-3 text-label text-muted-foreground">The quotation number and date are given when the quotation is approved. Drafts print "Draft".</p>
      </Card>
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-label text-muted-foreground">{label}</dt>
      <dd className="break-words font-medium text-foreground">{children}</dd>
    </div>
  );
}
const Missing = ({ children }: { children: ReactNode }) => <span className="font-normal text-warning-foreground">{children}</span>;

// ---------------------------------------------------------------- 3. Inputs and model

export function InputsStep({ w }: { w: WizardCtx }) {
  const up = usePartUpdate(w);
  const q = w.state.q[w.part]!;
  const D = w.D;
  const fields = inputFields(w.part, w.state.m.rules);
  const models = quoteModels(w.ctx);
  const mismatch = w.part === "machine" ? quoteReview(w.ctx, w.state, w.built).find((i) => i.code === "model_mismatch") : undefined;
  const notes = q.notes ?? [];
  return (
    <div className="flex flex-col gap-4">
      <StepHead icon={SlidersHorizontal} title="Inputs and model">These answers work out the bill of materials, the technical pages and the checks.</StepHead>
      <PartSwitch w={w} />
      {notes.length ? (
        <Card>
          <CardTitle icon={ListChecks}>Check these points from the form</CardTitle>
          <div className="mt-2 flex flex-col gap-1.5">
            {notes.map((n, i) => (
              <label key={i} className="flex items-start gap-2 text-table">
                <input type="checkbox" className="mt-1 accent-primary" disabled={w.readOnly} checked={n.ok} onChange={(e) => w.update((s) => { const x = s.q[w.part]?.notes?.[i]; if (x) x.ok = e.target.checked; }, true)} />
                <span className={cn(n.ok && "text-muted-foreground line-through")}>{n.t}</span>
              </label>
            ))}
          </div>
        </Card>
      ) : null}
      {w.part === "machine" ? (
        <Card>
          <CardTitle icon={Cog}>Machine model</CardTitle>
          <div className="mt-3"><ModelChooser w={w} /></div>
          {q.mm ? null : <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <WField id="q-model" label="Model" tag="master" hint={models.length ? "Older model list (Masters → Quotations): the subject, the summary row and the specification sheet use it when no catalogue model is chosen." : "Choose a catalogue model above."}>
              <select id="q-model" className={selectClass} disabled={w.readOnly} value={w.state.doc?.models?.machine ?? ""} onChange={(e) => w.update((s) => { s.doc ??= {}; s.doc.models = { ...s.doc.models, machine: e.target.value || undefined }; })}>
                <option value="">Choose…</option>
                {models.map((m) => <option key={m.name} value={m.name}>{m.name}</option>)}
              </select>
            </WField>
            <div className="flex flex-col justify-end text-table text-muted-foreground">
              Inputs work out Ø{String(D.g.x.d ?? "–")} mm, L/D {String(D.g.x.ld ?? "–")}, {String(D.g.x.mot ?? "–")} kW.
            </div>
          </div>}
          {mismatch ? <div className="mt-3"><Flag icon={AlertTriangle}>{mismatch.message}</Flag></div> : null}
        </Card>
      ) : null}
      <Card>
        <CardTitle icon={SlidersHorizontal}>{PART_NAMES[w.part]} inputs</CardTitle>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {fields.filter((f) => f.kind !== "chk").map((f) => {
            const v = q.v[f.id];
            const id = `in-${f.id}`;
            return (
              <WField key={f.id} id={id} label={f.label} tag={q.from?.[f.id] ? "form" : "you"} hint={f.help}>
                {f.id === "ld" && w.part === "machine" && w.state.m.rules.BL ? (
                  <LdField id={id} options={f.options} value={String(v ?? "")} readOnly={w.readOnly} onChange={(val) => up((x) => { x.v.ld = val; })} />
                ) : f.kind === "sel" ? (
                  <select id={id} className={selectClass} disabled={w.readOnly} value={String(v ?? "")} onChange={(e) => up((x) => { x.v[f.id] = e.target.value; })}>
                    {f.options.map((o) => { const [a, b] = Array.isArray(o) ? o : [o, o]; return <option key={String(a)} value={String(a)}>{String(b)}</option>; })}
                  </select>
                ) : (
                  <Input id={id} disabled={w.readOnly} inputMode={f.kind === "num" ? "decimal" : undefined} value={String(v ?? "")} onChange={(e) => up((x) => { x.v[f.id] = e.target.value; })} />
                )}
              </WField>
            );
          })}
        </div>
        {fields.filter((f) => f.kind === "chk").map((f) => {
          const v = Array.isArray(q.v[f.id]) ? (q.v[f.id] as string[]) : [];
          return (
            <fieldset key={f.id} className="mt-4">
              <legend className="text-table font-medium">{f.label}</legend>
              <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
                {f.options.map((o) => {
                  const val = String(Array.isArray(o) ? o[0] : o);
                  return (
                    <label key={val} className="flex items-center gap-2 text-table">
                      <input type="checkbox" className="accent-primary" disabled={w.readOnly} checked={v.includes(val)} onChange={(e) => up((x) => { const cur = Array.isArray(x.v[f.id]) ? (x.v[f.id] as string[]) : []; x.v[f.id] = e.target.checked ? [...cur, val] : cur.filter((y) => y !== val); })} />
                      {String(Array.isArray(o) ? o[1] : o)}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          );
        })}
      </Card>
      {w.part === "machine" && w.state.m.rules.BL ? <BarrelsCard w={w} /> : null}
      {PART_FORMATS[w.part].extra.length ? (
        <Card>
          <CardTitle icon={ClipboardList}>Other details</CardTitle>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {PART_FORMATS[w.part].extra.map(([k, label]) => (
              <WField key={k} id={`x-${k}`} label={label} tag="form">
                <Input id={`x-${k}`} disabled={w.readOnly} value={String(q.x[k] ?? "")} onChange={(e) => up((x) => { x.x[k] = e.target.value; })} />
              </WField>
            ))}
          </div>
        </Card>
      ) : null}
      <LiveBox D={D} />
    </div>
  );
}

/** CHG-000075: L/D from the standard list, or Custom with a whole number of your own (16–80). */
function LdField({ id, options, value, readOnly, onChange }: { id: string; options: readonly InputOption[]; value: string; readOnly: boolean; onChange: (v: string) => void }) {
  const list = options.map((o) => String(Array.isArray(o) ? o[0] : o));
  const [custom, setCustom] = useState(!list.includes(value));
  const [text, setText] = useState(value);
  // Follow the saved value when something else changes it (form answers, house defaults, Start Over).
  useEffect(() => {
    if (value === text) return;
    setText(value);
    setCustom(!list.includes(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  const n = Number(text);
  const bad = custom && !(Number.isInteger(n) && n >= 16 && n <= 80);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex gap-2">
        <select id={id} className={selectClass} disabled={readOnly} value={custom ? "custom" : value} onChange={(e) => { if (e.target.value === "custom") { setCustom(true); setText(value); } else { setCustom(false); onChange(e.target.value); } }}>
          {list.map((o) => <option key={o} value={o}>{o}</option>)}
          <option value="custom">Custom…</option>
        </select>
        {custom ? <Input aria-label="Custom L/D" inputMode="numeric" className="w-24 shrink-0" disabled={readOnly} value={text} onChange={(e) => { const t = e.target.value.replace(/\D/g, "").slice(0, 3); setText(t); onChange(t); }} /> : null}
      </div>
      {bad ? <span className="text-label text-warning-foreground">Enter a whole number from 16 to 80. The quotation can't be submitted until you do.</span> : null}
    </div>
  );
}

/** CHG-000085: short codes for barrels in the narrow strip, with a key below; own types use their initials. */
const BARREL_CODES: Record<string, string> = { Feed: "F", Closed: "C", Vent: "V", Side: "S", Vac: "VV" };
const BARREL_NAMES: Record<string, string> = { Feed: "Feed", Closed: "Closed", Vent: "Atmospheric vent", Side: "Side feed", Vac: "Vacuum vent" };
const barrelCode = (s: { t: string }) => BARREL_CODES[s.t] ?? s.t.split(/\s+/).map((w) => w[0]?.toUpperCase() ?? "").join("").slice(0, 3);

/** What the inputs work out (POC "What it generates"). */
function LiveBox({ D }: { D: DerivedPart }) {
  const g = D.g;
  const codes = D.type === "machine";
  return (
    <Card>
      <CardTitle icon={Layers}>What the inputs work out</CardTitle>
      {g.strip.length ? (
        <div className="mt-3 flex overflow-hidden rounded-md border border-border" aria-label="Barrel layout">
          {g.strip.map((s, i) => (
            <div key={i} title={s.t} style={{ flex: `${s.g || 1} 1 0` }} className={cn("min-w-0 border-r border-border px-1 py-1.5 text-center text-[11px] last:border-r-0", s.c ? "bg-primary/10" : "bg-muted/30")}>
              <b className="block tabular-nums">{s.n ?? i + 1}</b>
              <span className="block truncate text-muted-foreground">{codes ? barrelCode(s) : s.t}</span>
            </div>
          ))}
        </div>
      ) : null}
      {codes ? <p className="mt-1.5 text-label text-muted-foreground">{[...new Map(g.strip.map((s) => [s.t, `${barrelCode(s)} ${BARREL_NAMES[s.t] ?? s.t}`])).values()].join(" · ")}</p> : null}
      {g.cap ? <p className="mt-1.5 text-label text-muted-foreground">{g.cap}</p> : null}
      {g.fl.length ? <div className="mt-3 flex flex-col gap-2">{g.fl.map((x, i) => <Flag key={i} icon={AlertTriangle}>{x}</Flag>)}</div> : null}
      <dl className="mt-3 grid gap-2 sm:grid-cols-2">
        {g.calc.map((c, i) => (
          <div key={i} className="rounded-md border border-border px-3 py-2">
            <dt className="text-label text-muted-foreground">{c[0]}</dt>
            <dd className="text-table font-semibold">{String(c[1])}</dd>
            <dd className="text-label text-muted-foreground">{c[2]}</dd>
          </div>
        ))}
        <div className="rounded-md border border-border px-3 py-2">
          <dt className="text-label text-muted-foreground">Bill of materials</dt>
          <dd className="text-table font-semibold">{D.lines.length} lines</dd>
          <dd className="text-label text-muted-foreground">{D.groups.join(", ")}</dd>
        </div>
      </dl>
      <p className="mt-3 text-label text-muted-foreground">Rules and limits come from Masters → Quotations → Suggestion rules. Engineering confirms the result.</p>
    </Card>
  );
}

// ---------------------------------------------------------------- 4. Scope

const SUPPLY: ReadonlyArray<readonly [Supply, string, LucideIcon]> = [["T", "Testron", Check], ["C", "Customer", UserRound], ["N", "Not needed", CircleSlash]];

function setSupply(q: PartState, key: string, s: Supply) {
  const o = q.sp[key];
  q.sp[key] = { s, src: "you", e: o && o.src !== "you" ? o.e : (o?.e ?? ""), chk: false };
}

const EVIDENCE: Record<string, string> = { form: "Ticked in form", text: "Read from form text", you: "Set by you" };

export function ScopeStep({ w }: { w: WizardCtx }) {
  const up = usePartUpdate(w);
  const D = w.D;
  const q = w.state.q[w.part]!;
  const check = D.all.filter((l) => l.ev?.chk);
  const groups = [...new Set(D.all.map((l) => l.grp))];
  const [item, setItem] = useState({ name: "", spec: "", who: "C" as Supply });
  const row = (l: DerivedLine) => (
    <div key={l.key} className={cn("flex flex-col gap-2 border-t border-border py-2.5 sm:flex-row sm:items-center", l.ev?.chk && "rounded-md border border-warning-border/30 bg-warning-surface/40 px-2")}>
      <div className="min-w-0 flex-1">
        <p className="text-table font-medium">{l.item}</p>
        {l.spec ? <p className="text-label text-muted-foreground">{l.spec}</p> : null}
        {l.ev?.e || l.src === "opt" ? (
          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-label text-muted-foreground">
            <Tag kind={l.ev?.src === "you" ? "you" : l.ev ? "form" : "opt"}>{l.ev ? EVIDENCE[l.ev.src] ?? "From form" : "Optional"}</Tag>
            {l.ev?.e}
            {l.ev?.chk && !w.readOnly ? <button type="button" className="text-link-foreground hover:underline" onClick={() => up((x) => { const e = x.sp[l.key]; if (e) e.chk = false; })}>This is correct</button> : null}
          </p>
        ) : null}
      </div>
      <Segmented label={`Who supplies ${l.item}`} value={l.sp} options={SUPPLY} disabled={w.readOnly} onChange={(s) => up((x) => setSupply(x, l.key, s))} />
    </div>
  );
  return (
    <div className="flex flex-col gap-4">
      <StepHead icon={ListChecks} title="Who supplies what">Customer items are listed with the specification they must meet, and are not priced. Not needed items are left out.</StepHead>
      <PartSwitch w={w} />
      {w.part === "machine" ? (
        <WField id="q-pre" label="Start from" hint="Changing this resets the choices below, except customer items.">
          <select id="q-pre" className={cn(selectClass, "sm:w-80")} disabled={w.readOnly} value={q.pre} onChange={(e) => up((x) => { x.pre = e.target.value; for (const k of Object.keys(x.sp)) if (x.sp[k]?.s !== "C") delete x.sp[k]; })}>
            {Object.entries(SCOPE_PRESETS).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}
          </select>
        </WField>
      ) : null}
      <div className="grid grid-cols-3 gap-2">
        <Stat icon={Check} label="Testron" value={D.lines.length} />
        <Stat icon={UserRound} label="Customer" value={D.cust.length} />
        <Stat icon={CircleSlash} label="Not needed" value={D.none.length} />
      </div>
      {D.g.fl.map((x, i) => <Flag key={i} icon={AlertTriangle}>{x}</Flag>)}
      {check.length ? (
        <Card>
          <CardTitle icon={AlertTriangle} action={w.readOnly ? null : <Button size="sm" variant="secondary" onClick={() => up((x) => { for (const e of Object.values(x.sp)) e.chk = false; })}><CheckCircle2 aria-hidden />All Are Correct</Button>}>Check first ({check.length})</CardTitle>
          <p className="mt-1 text-label text-muted-foreground">Read from the customer's own words in the form.</p>
          <div className="mt-2">{check.map(row)}</div>
        </Card>
      ) : null}
      {groups.map((G) => {
        const lines = D.all.filter((l) => l.grp === G && !l.ev?.chk);
        if (!lines.length) return null;
        return (
          <Card key={G}>
            <CardTitle
              icon={Boxes}
              action={lines.length > 2 && !w.readOnly ? (
                <span className="flex flex-wrap items-center gap-1 text-label text-muted-foreground">Set all:
                  {SUPPLY.map(([s, label]) => <button key={s} type="button" className="rounded px-1.5 py-0.5 text-link-foreground hover:bg-accent" onClick={() => up((x) => { for (const l of D.all) if (l.grp === G && l.src !== "opt") setSupply(x, l.key, s); })}>{label}</button>)}
                </span>
              ) : null}
            >{G}</CardTitle>
            <div className="mt-2">{lines.map(row)}</div>
          </Card>
        );
      })}
      {!w.readOnly ? (
        <Card>
          <CardTitle icon={Plus}>Add anything else</CardTitle>
          <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto_auto]">
            <Input aria-label="Item" placeholder="Item, such as premixer" maxLength={200} value={item.name} onChange={(e) => setItem({ ...item, name: e.target.value })} />
            <Input aria-label="Specification" placeholder="Specification" maxLength={300} value={item.spec} onChange={(e) => setItem({ ...item, spec: e.target.value })} />
            <select aria-label="Supplied by" className={selectClass} value={item.who} onChange={(e) => setItem({ ...item, who: e.target.value as Supply })}>
              <option value="C">Customer supplies</option>
              <option value="T">Testron supplies</option>
            </select>
            <Button disabled={!item.name.trim()} onClick={() => { const key = uid("add-"); up((x) => { x.add.push({ key, item: item.name.trim(), spec: item.spec.trim(), m: "none", moc: "Not applicable", qty: 1, unit: "no." }); x.sp[key] = { s: item.who, src: "you", e: "Added by you", chk: false }; }); setItem({ name: "", spec: "", who: item.who }); }}><Plus aria-hidden />Add Item</Button>
          </div>
        </Card>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------- 5. Bill of materials

/**
 * CHG-000081: an added line's material type (Bearings, Seals, a type of the Materials master…), so its
 * material comes from that type's list. Changing it picks the list's first material.
 */
function AddedMaterialType({ w, lineKey }: { w: WizardCtx; lineKey: string }) {
  const up = usePartUpdate(w);
  const lists: Record<string, readonly string[]> = w.state.m.materials ?? MATERIALS;
  const added = w.state.q[w.part]?.add.find((a) => a.key === lineKey);
  if (!added) return null;
  const kinds = ["none", ...Object.keys(lists).filter((k) => k !== "none" && lists[k]?.length)];
  if (!kinds.includes(added.m)) kinds.push(added.m);
  return (
    <select aria-label="Material type" className={selectClass} disabled={w.readOnly} value={added.m} onChange={(e) => {
      const m = e.target.value;
      up((x) => {
        const a = x.add.find((y) => y.key === lineKey);
        if (!a) return;
        a.m = m;
        a.moc = (lists[m] ?? MATERIALS.none)[0] ?? a.moc;
        if (x.e[lineKey]) { delete x.e[lineKey].moc; if (!Object.keys(x.e[lineKey]).length) delete x.e[lineKey]; }
      });
    }}>
      {kinds.map((k) => <option key={k} value={k}>{materialKindLabel(k)}</option>)}
    </select>
  );
}

const SRC_TAG: Record<string, "rule" | "tpl" | "man" | "form" | "opt"> = { rule: "rule", tpl: "tpl", man: "man", form: "form", opt: "opt" };

export function BomStep({ w }: { w: WizardCtx }) {
  const up = usePartUpdate(w);
  const makeLabel = useMasterLabel("make");
  const D = w.D;
  const { live, diff } = useModelDiff(w);
  const edit = (l: DerivedLine, field: "item" | "spec" | "moc" | "qty", value: string) =>
    up((x) => {
      const gen = D.g.L.find((g) => g.key === l.key);
      const base = gen ? gen[field] : x.add.find((a) => a.key === l.key)?.[field];
      const e = (x.e[l.key] ??= {});
      if (String(base ?? "") === value) {
        delete e[field];
        if (!Object.keys(e).length) delete x.e[l.key];
      } else e[field] = { v: value, b: base ?? "" };
    });
  const row = (l: DerivedLine) => {
    const edited = l.ed && l.src !== "man";
    return (
      <div key={l.key} className="border-t border-border py-2.5">
        <div className="grid gap-2 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.4fr)_minmax(0,1fr)_5rem_auto]">
          <Input aria-label="Item" disabled={w.readOnly} value={l.item} onChange={(e) => edit(l, "item", e.target.value)} />
          <Input aria-label="Specification" placeholder="Specification" disabled={w.readOnly} value={l.spec} onChange={(e) => edit(l, "spec", e.target.value)} />
          <div className="flex min-w-0 flex-col gap-1">
            {l.src === "man" ? <AddedMaterialType w={w} lineKey={l.key} /> : null}
            <select aria-label="Material" className={selectClass} disabled={w.readOnly} value={l.moc} onChange={(e) => edit(l, "moc", e.target.value)}>
              {(l.mocs.includes(l.moc) ? l.mocs : [l.moc, ...l.mocs]).map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div className="flex items-center gap-1.5">
            <Input aria-label="Quantity" inputMode="decimal" disabled={w.readOnly} value={String(l.qty)} onChange={(e) => edit(l, "qty", e.target.value)} />
            <span className="shrink-0 text-label text-muted-foreground">{l.unit}</span>
          </div>
          <Button size="sm" variant="ghost" aria-label={`Mark ${l.item} as not needed`} title="Not needed" disabled={w.readOnly} onClick={() => up((x) => setSupply(x, l.key, "N"))}><X aria-hidden /></Button>
        </div>
        <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-label text-muted-foreground">
          <Tag kind={edited ? "edited" : (SRC_TAG[l.src] ?? "rule")} />
          {l.why}
          {edited && !w.readOnly ? <button type="button" className="inline-flex items-center gap-1 text-link-foreground hover:underline" onClick={() => up((x) => { delete x.e[l.key]; })}><Undo2 className="size-3" aria-hidden />Use generated values</button> : null}
          {l.old.length ? <span className="text-warning-foreground">Inputs have changed. The rule now gives: {l.old.map((o) => String(o[1])).join(", ")}</span> : null}
          {l.src === "man" && !w.readOnly ? <GroupSelect w={w} line={l} /> : null}
          {changedFromModel(diff, l.key) ? <span className="inline-flex items-center gap-1 rounded-full bg-warning-surface px-2 py-0.5 text-warning-foreground"><Cog className="size-3" aria-hidden />{changedFromModel(diff, l.key)}</span> : null}
          {l.sp === "T" ? (
            <ProductLink
              entityId={w.entityId}
              currency={w.ctx.currency}
              item={l.item}
              linked={!!w.state.q[w.part]?.pl?.[l.key]}
              text={w.state.q[w.part]?.pd?.[l.key]}
              readOnly={w.readOnly}
              onLink={(p) => up((x) => { (x.pl ??= {})[l.key] = p.id; (x.pd ??= {})[l.key] = productDisplay(p, makeLabel); })}
              onUnlink={() => up((x) => { if (x.pl) delete x.pl[l.key]; if (x.pd) delete x.pd[l.key]; })}
            />
          ) : null}
        </p>
      </div>
    );
  };
  return (
    <div className="flex flex-col gap-4">
      <StepHead icon={Boxes} title="Bill of materials">Each line shows why it is there. Your edits stay if the inputs change later. Reasons are never printed.</StepHead>
      <PartSwitch w={w} />
      <ModelBomPanel w={w} live={live} diff={diff} />
      {D.groups.map((G, i) => (
        <Card key={G}>
          <CardTitle icon={Boxes}>{String.fromCharCode(65 + i)}. {G}</CardTitle>
          <div className="mt-2">{D.lines.filter((l) => l.grp === G).map(row)}</div>
        </Card>
      ))}
      {D.cust.length ? (
        <Card>
          <CardTitle icon={UserRound}>Supplied by customer</CardTitle>
          <p className="mt-1 text-label text-muted-foreground">Listed with the specification they must meet. Not priced.</p>
          <div className="mt-2">{D.cust.map(row)}</div>
        </Card>
      ) : null}
      <p className="text-table text-muted-foreground">
        {D.none.length} {D.none.length === 1 ? "item is" : "items are"} marked Not needed.{" "}
        <button type="button" className="text-link-foreground hover:underline" onClick={() => w.goStep("scope")}>Change them in Scope</button>
      </p>
      {!w.readOnly ? <ItemList w={w} /> : null}
    </div>
  );
}

const ADDITIONAL = "Additional items";

/** CHG-000073: the BOM groups an added line can join: the part's own groups, then Additional items. */
function bomGroups(w: WizardCtx): string[] {
  return [...new Set([...w.D.g.L.map((l) => l.grp), ...w.D.groups].filter((g) => g !== ADDITIONAL)), ADDITIONAL];
}

/** A group the scope preset leaves out must not hide a line the user put there: it stays Testron supply unless the user chose otherwise. */
function keepSupplied(q: PartState, key: string) {
  if (!q.sp[key]) setSupply(q, key, "T");
}

/** Moves a line added from the item list into another BOM group. Machine model lines keep their model group. */
function GroupSelect({ w, line }: { w: WizardCtx; line: DerivedLine }) {
  const up = usePartUpdate(w);
  const added = w.state.q[w.part]?.add.find((a) => a.key === line.key);
  if (!added || added.ml != null) return null;
  return (
    <select
      aria-label={`BOM group for ${line.item}`}
      className={cn(selectClass, "h-7 w-auto py-0 text-label")}
      value={added.g || ADDITIONAL}
      onChange={(e) => {
        const to = e.target.value;
        const from = added.g || ADDITIONAL;
        up((x) => {
          const a = x.add.find((y) => y.key === line.key);
          if (!a) return;
          if (to === ADDITIONAL) delete a.g;
          else a.g = to;
          keepSupplied(x, line.key);
        });
        if (w.state.q[w.part]?.mode === "group") notify.warning("Check the group prices", `Prices are per group: look at the prices of ${from} and ${to} on the Price step.`);
      }}
    >
      {bomGroups(w).map((g) => <option key={g} value={g}>{g}</option>)}
    </select>
  );
}

/** The item catalogue (Catalogue → Products): adds a line linked to its product, with its default rate in the quote currency. */
function ItemList({ w }: { w: WizardCtx }) {
  const up = usePartUpdate(w);
  const makeLabel = useMasterLabel("make");
  const [added, setAdded] = useState<number[]>([]);
  const [group, setGroup] = useState(ADDITIONAL);
  const groups = bomGroups(w);
  const into = groups.includes(group) ? group : ADDITIONAL;
  const cur = w.ctx.currency;
  return (
    <Card>
      <CardTitle icon={Package}>Item list</CardTitle>
      <p className="mt-1 text-label text-muted-foreground">Added items join the bill of materials in the group chosen below, linked to their product, with their rate in {cur}: the product's own {cur} rate, else {w.ctx.fx && w.ctx.fx.currency !== w.ctx.fx.base ? `its ${w.ctx.fx.base} rate converted at this quotation's rate` : "none"}.</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label htmlFor="item-group" className="text-table font-medium">Add to</label>
        <select id="item-group" className={cn(selectClass, "w-auto")} value={into} onChange={(e) => setGroup(e.target.value)}>
          {groups.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
      </div>
      <div className="mt-3">
        <ProductPicker
          entityId={w.entityId}
          currency={cur}
          fx={w.ctx.fx}
          actionLabel="Add"
          picked={added}
          onPick={(p) => {
            const key = uid("cat-");
            const priced = productRateIn(p.prices, w.ctx.fx && w.ctx.fx.currency === cur ? w.ctx.fx : { base: cur, currency: cur, rate: null });
            const rate = priced?.rate;
            up((x) => {
              x.add.push({ key, item: p.description, spec: [p.code, p.source === "bought_in" ? [makeLabel(p.makeCode), p.model].filter(Boolean).join(" ") : ""].filter(Boolean).join(" · "), m: "none", moc: p.material || MATERIALS.none[0] || "Not applicable", qty: 1, unit: p.unit, ...(into !== ADDITIONAL ? { g: into } : {}) });
              if (into !== ADDITIONAL) keepSupplied(x, key);
              if (rate !== undefined) x.pr[key] = String(rate);
              if (p.hsnCode) x.hs[key] = p.hsnCode;
              (x.pl ??= {})[key] = p.id;
              (x.pd ??= {})[key] = productDisplay(p, makeLabel);
            });
            setAdded([...added, p.id]);
          }}
        />
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------- 6. Drawing (machinery)

/** CHG-000083: an <img> shows an SVG only with its namespace; the shared drawings are made for inline use and leave it out. */
const svgDataUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.startsWith("<svg ") && !svg.includes("xmlns=") ? svg.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ') : svg)}`;

export function DrawingStep({ w }: { w: WizardCtx }) {
  const D = w.built.derived.machine;
  if (!D || !D.dr) return <Notice icon={PencilRuler}>The drawing is for machinery only.</Notice>;
  const dr = D.dr;
  const upm = (change: (q: PartState) => void) => w.update((s) => { const q = s.q.machine; if (q) change(q); });
  const svg = drawExtruder(barrelPurposes(D.g.strip), String(D.g.x.ld ?? ""), dr, D.g.strip.map((c) => c.len ?? 4));
  const q = w.state.q.machine;
  return (
    <div className="flex flex-col gap-4">
      <StepHead icon={PencilRuler} title="Machine drawing">Barrel changes also update the barrel table, inputs and BOM. Equipment and labels change the drawing only.</StepHead>
      <Card>
        <img alt="General arrangement drawing" className="w-full rounded-md border border-border bg-white" src={svgDataUrl(svg)} />
      </Card>
      <BarrelsCard w={w} />
      <Card>
        <CardTitle icon={PencilRuler}>Equipment and labels</CardTitle>
        <p className="mt-1 text-label text-muted-foreground">Clear a label to hide its text.</p>
        <div className="mt-3 flex flex-col gap-2">
          {DRAWING_PARTS.map(([k]) => {
            const p = dr.p[k];
            if (!p) return null;
            return (
              <div key={k} className="grid items-center gap-2 sm:grid-cols-[14rem_1fr]">
                <label className="flex items-center gap-2 text-table">
                  <input type="checkbox" className="accent-primary" disabled={w.readOnly || !p.ok} checked={p.show} onChange={(e) => upm((x) => { x.dr ??= {}; x.dr.show = { ...x.dr.show, [k]: e.target.checked }; })} />
                  {p.def}
                </label>
                {p.ok ? <Input aria-label={`Label for ${p.def}`} maxLength={24} disabled={w.readOnly} value={p.text} onChange={(e) => upm((x) => { x.dr ??= {}; x.dr.text = { ...x.dr.text, [k]: e.target.value }; })} /> : <span className="text-label text-muted-foreground">Not in this quotation</span>}
              </div>
            );
          })}
          <label className="flex items-center gap-2 text-table"><input type="checkbox" className="accent-primary" disabled={w.readOnly} checked={dr.nums} onChange={(e) => upm((x) => { x.dr = { ...x.dr, nums: e.target.checked }; })} />Barrel numbers</label>
          <label className="flex items-center gap-2 text-table"><input type="checkbox" className="accent-primary" disabled={w.readOnly} checked={dr.dim} onChange={(e) => upm((x) => { x.dr = { ...x.dr, dim: e.target.checked }; })} />L/D dimension line</label>
          <WField id="dr-cap" label="Caption">
            <Input id="dr-cap" maxLength={60} disabled={w.readOnly} value={dr.cap} onChange={(e) => upm((x) => { x.dr = { ...x.dr, cap: e.target.value }; })} />
          </WField>
        </div>
        <div className="mt-3">
          <Button size="sm" variant="secondary" disabled={w.readOnly || !(q?.bl || q?.dr)} onClick={() => upm((x) => { delete x.bl; delete x.blLd; delete x.dr; })}><RotateCcw aria-hidden />Reset to Generated Drawing</Button>
        </div>
      </Card>
    </div>
  );
}


/** CHG-000075: the barrel layout (type and length of each barrel), shared by Inputs and Drawing. */
function BarrelsCard({ w }: { w: WizardCtx }) {
  const D = w.built.derived.machine;
  if (!D) return null;
  const upm = (change: (q: PartState) => void) => w.update((s) => { const q = s.q.machine; if (q) change(q); });
  const strip = D.g.strip.map((s) => s.t);
  // CHG-000075: a layout with lengths keeps each barrel's length with it; older layouts stay types only (4D).
  const cells = D.g.strip.map((s) => ({ t: s.t, len: s.len }));
  const rules = w.state.m.rules;
  const as = (t: string) => barrelBehaviour(t, rules);
  const sides = strip.filter((t) => as(t) === "Side").length;
  // CHG-000082: own barrel types (Masters → Suggestion rules) need barrel length rules; a type no longer listed stays shown.
  const types = barrelTypesOf(rules.BL ? rules : null);
  const BL = w.state.m.rules.BL;
  const ld = Number(D.g.x.ld) || 0;
  const total = cells.reduce((s, c) => s + (c.len ?? 4), 0);
  const allowed = (i: number) => (!BL ? [] : i === 0 ? BL.feed : i === cells.length - 1 ? BL.last : BL.middle);
  const layout = (a: Array<{ t: string; len?: number }>) => upm((q) => {
    q.bl = a.map((c) => (c.len === undefined ? c.t : { t: c.t, len: c.len }));
    if (BL) q.blLd = ld;
    q.v.side = a.filter((c) => as(c.t) === "Side").length;
    q.v.vac = a.some((c) => as(c.t) === "Vac") ? "Yes" : "No";
  });
  const move = (i: number, d: number) => { const a = [...cells]; const j = i + d; if (j < 1 || j >= a.length) return; [a[i], a[j]] = [a[j]!, a[i]!]; layout(a); };
  const HPB = w.state.m.rules.HPB ?? DEFAULT_BARREL_RULES.HPB;
  const HW = w.state.m.rules.HW ?? DEFAULT_BARREL_RULES.HW;
  const heatText = (len: number) => { const k = HPB[String(len)] ?? 0; return k ? `${k} × ${HW} W` : "no heaters"; };
  return (
    <Card>
      <CardTitle icon={Layers}>Barrels</CardTitle>
      <p className="mt-1 text-label text-muted-foreground">Barrel 1 is always the feed. Up to two side feeds.{BL ? " Lengths are limited to what each position allows (Masters → Suggestion rules)." : ""}</p>
      {BL ? <p className={cn("mt-2 text-table font-medium", total === ld ? "text-success-foreground" : "text-warning-foreground")}>Barrels: {total}D of {ld} L/D{total === ld ? "" : ` — ${total < ld ? "add" : "remove"} ${Math.abs(ld - total)}D`}</p> : null}
      {BL ? <BarrelStrip cells={cells.map((c) => ({ t: c.t, as: as(c.t), len: c.len ?? 4 }))} /> : null}
      {/* CHG-000083: one barrel per row; the card sits beside the preview, too narrow for two columns. */}
      <div className="mt-3 flex flex-col gap-2">
        {strip.map((t, i) => (
          <div key={i} className="flex items-center gap-2">
            <span className="w-6 shrink-0 text-right text-label font-semibold tabular-nums">{i + 1}</span>
            {i ? (
              <>
                <select aria-label={`Barrel ${i + 1} type`} className={cn(selectClass, "min-w-36 flex-1")} disabled={w.readOnly} value={t} onChange={(e) => { const a = [...cells]; a[i] = { ...a[i]!, t: e.target.value }; layout(a); }}>
                  {[...types, ...(types.some((x) => x.t === t) ? [] : [{ t, label: t, as: as(t) }])].map((x) => <option key={x.t} value={x.t} disabled={x.as === "Side" && as(t) !== "Side" && sides > 1}>{x.label}{x.as !== x.t ? ` (like ${types.find((y) => y.t === x.as)?.label ?? x.as})` : ""}</option>)}
                </select>
                <Button size="sm" variant="ghost" aria-label={`Move barrel ${i + 1} towards the feed`} disabled={w.readOnly || i < 2} onClick={() => move(i, -1)}><ArrowLeft aria-hidden /></Button>
                <Button size="sm" variant="ghost" aria-label={`Move barrel ${i + 1} towards the die`} disabled={w.readOnly || i === strip.length - 1} onClick={() => move(i, 1)}><ArrowRight aria-hidden /></Button>
              </>
            ) : <span className="min-w-36 flex-1 text-table text-muted-foreground">Feed</span>}
            {BL ? (
              <select aria-label={`Barrel ${i + 1} length`} className={cn(selectClass, "w-20 shrink-0")} disabled={w.readOnly} value={cells[i]?.len ?? 4} onChange={(e) => { const a = [...cells]; a[i] = { ...a[i]!, len: Number(e.target.value) }; layout(a); }}>
                {[...new Set([...allowed(i), cells[i]?.len ?? 4])].sort((x, y) => x - y).map((l) => <option key={l} value={l}>{l}D{allowed(i).includes(l) ? "" : " (not allowed here)"}</option>)}
              </select>
            ) : null}
            {BL ? <span className="w-40 shrink-0 truncate text-label text-muted-foreground">{i === 0 ? "Feed, cooling only" : `${i === cells.length - 1 ? "Last" : "Middle"}, ${heatText(cells[i]?.len ?? 4)}`}</span> : null}
          </div>
        ))}
      </div>
      {BL ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" disabled={w.readOnly} onClick={() => { const a = cells.map((c) => ({ ...c, len: c.len ?? 4 })); a.splice(Math.max(1, a.length - 1), 0, { t: "Closed", len: 4 }); layout(a); }}><Plus aria-hidden />Add Barrel</Button>
          <Button size="sm" variant="secondary" disabled={w.readOnly || cells.length < 3 || !cells.slice(1, -1).some((c) => c.t === "Closed")} onClick={() => { const a = cells.map((c) => ({ ...c, len: c.len ?? 4 })); let j = -1; for (let k = a.length - 2; k >= 1; k--) if (a[k]!.t === "Closed") { j = k; break; } if (j > 0) { a.splice(j, 1); layout(a); } }}><Minus aria-hidden />Remove Barrel</Button>
        </div>
      ) : null}
    </Card>
  );
}

const BARREL_TINT: Record<string, string> = { Feed: "bg-primary/25", Side: "bg-primary/25", Vent: "bg-warning-surface", Vac: "bg-warning-surface", Closed: "bg-muted" };

/** The barrels drawn to scale, feed on the left. */
function BarrelStrip({ cells }: { cells: Array<{ t: string; as: string; len: number }> }) {
  return (
    <div aria-hidden className="mt-3 flex h-9 w-full overflow-hidden rounded-md border border-border">
      {cells.map((c, i) => (
        <div key={i} style={{ flexGrow: c.len, flexBasis: 0 }} className={cn("flex min-w-0 items-center justify-center border-r border-border text-[10px] font-medium tabular-nums text-foreground last:border-r-0", BARREL_TINT[c.as] ?? "bg-muted")} title={`${i + 1}: ${c.t}, ${c.len}D`}>
          {c.len}D
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- 7. Sections

export function SectionsStep({ w }: { w: WizardCtx }) {
  const up = usePartUpdate(w);
  return (
    <div className="flex flex-col gap-4">
      <StepHead icon={FileText} title="Technical sections">One point on each line. Lines written as "Label: value" print as a table. Company profile and standard terms come from Masters.</StepHead>
      <PartSwitch w={w} />
      {w.D.sec.map((s, i) =>
        s.t === "Materials of construction" ? (
          <Card key={s.t}>
            <CardTitle icon={Layers}>{s.t}</CardTitle>
            <p className="mt-1 text-label text-muted-foreground">Follows the bill of materials: {s.x.split("\n").join("; ")}</p>
          </Card>
        ) : (
          <Card key={s.t}>
            <CardTitle
              icon={FileText}
              action={<span className="flex items-center gap-2">{s.stale ? <span className="text-label text-warning-foreground">Inputs changed since your edit</span> : null}<Tag kind={s.ed ? "edited" : "rule"}>{s.ed ? "Edited by you" : "Generated"}</Tag></span>}
            >
              <label htmlFor={`sec-${i}`}>{s.t}</label>
            </CardTitle>
            <textarea id={`sec-${i}`} className={cn(textareaClass, "mt-2")} disabled={w.readOnly} rows={Math.max(3, s.x.split("\n").length + 1)} value={s.x} onChange={(e) => up((x) => { if (e.target.value === s.b) delete x.se[s.t]; else x.se[s.t] = { v: e.target.value, b: s.b }; })} />
            {s.ed && !w.readOnly ? <button type="button" className="mt-1 inline-flex items-center gap-1 text-label text-link-foreground hover:underline" onClick={() => up((x) => { delete x.se[s.t]; })}><Undo2 className="size-3" aria-hidden />Use generated text</button> : null}
          </Card>
        ),
      )}
    </div>
  );
}

// ---------------------------------------------------------------- 8. Pages

export function PagesStep({ w }: { w: WizardCtx }) {
  const list = parts(w.state);
  const first = list[0] ? w.state.q[list[0]] : undefined;
  const annex = quoteAnnex(w.ctx, w.state);
  const toggle = (label: string, checked: boolean, onChange: (v: boolean) => void, note?: string, disabled?: boolean) => (
    <label key={label} className="flex items-start gap-2 py-1.5 text-table">
      <input type="checkbox" className="mt-1 accent-primary" disabled={w.readOnly || disabled} checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}{note ? <span className="block text-label text-muted-foreground">{note}</span> : null}</span>
    </label>
  );
  return (
    <div className="flex flex-col gap-4">
      <StepHead icon={Files} title="Pages">Section numbers, contents and cross-references update by themselves. Customer details, the offer, the terms and the standard terms are always included.</StepHead>
      <Card>
        <CardTitle icon={BookOpen}>Whole quotation</CardTitle>
        <div className="mt-2">
          {QUOTE_PAGE_TOGGLES.map(([k, label]) => toggle(label, first?.on[k] !== false, (v) => w.update((s) => { for (const p of parts(s)) { const q = s.q[p]; if (q) q.on[k] = v; } })))}
        </div>
      </Card>
      {list.map((p) => {
        const q = w.state.q[p]!;
        const Icon = PART_ICONS[p];
        return (
          <Card key={p}>
            <CardTitle icon={Icon}>{PART_NAMES[p]}</CardTitle>
            <div className="mt-2">
              {PART_PAGES[p].map(([k, label]) => toggle(label, q.on[k] !== false, (v) => w.update((s) => { const x = s.q[p]; if (x) x.on[k] = v; }), k === "makes" ? "Printed when the Component Makes master has rows." : undefined))}
              {toggle("Annexure: Requirement Record", q.on.annex === true && !!annex[p], (v) => w.update((s) => { const x = s.q[p]; if (x) x.on.annex = v; }), annex[p] ? "Every answer the customer gave in the requirement form." : "Needs answers in the lead's requirement form.", !annex[p])}
            </div>
          </Card>
        );
      })}
      <Notice icon={Files}>Photos come with the photo library. Until then the pages show line drawings.</Notice>
    </div>
  );
}

// ---------------------------------------------------------------- 9. Price

const MODES: ReadonlyArray<readonly ["set" | "group" | "item", string]> = [["set", "One set price"], ["group", "Price per group"], ["item", "Line by line"]];

export function PriceStep({ w }: { w: WizardCtx }) {
  const up = usePartUpdate(w);
  const q = w.state.q[w.part]!;
  const D = w.D;
  const offer = w.built.offer;
  const cur = offer.currency;
  const charges: QuoteCharge[] = w.state.doc?.charges ?? chargesOf(chargesInQuoteCurrency(w.ctx.masters.charges ?? {}, w.ctx.fx));
  const setCharges = (next: QuoteCharge[]) => w.update((s) => { s.doc ??= {}; s.doc.charges = next; });
  const rateKey = (k: string) => (q.mode === "item" ? q.pr : q.gp)[k] ?? "";
  const hsnKey = (k: string) => (q.mode === "item" ? k : q.mode === "set" ? SET_ROW : `g:${k}`);
  return (
    <div className="flex flex-col gap-4">
      <StepHead icon={Banknote} title="Commercial offer">Rates are in {cur}. While a rate is missing the totals print as Pending.</StepHead>
      <PartSwitch w={w} />
      <Card>
        <CardTitle icon={Banknote}>{PART_NAMES[w.part]}</CardTitle>
        <div className="mt-3"><Segmented label="Price layout" value={q.mode} options={MODES} disabled={w.readOnly} onChange={(m) => up((x) => { x.mode = m; })} /></div>
        <div className="mt-3 hidden grid-cols-[minmax(0,1fr)_6.5rem_8rem_8rem] gap-2 text-label font-medium text-muted-foreground md:grid"><span>Item</span><span>HSN / SAC</span><span>Rate ({cur})</span><span className="text-right">Amount</span></div>
        {D.rows.filter((r) => r.x === undefined).map((r) => {
          const k = r.k ?? "";
          return (
            <div key={k} className="grid grid-cols-2 items-center gap-2 border-t border-border py-2 md:grid-cols-[minmax(0,1fr)_6.5rem_8rem_8rem]">
              <div className="col-span-2 min-w-0 md:col-span-1">
                <p className="text-table font-medium">{r.d}</p>
                <p className="line-clamp-3 text-label text-muted-foreground" title={r.s || undefined}>{[r.s?.split("\n").map((x) => x.trim()).filter(Boolean).join(" · "), r.n ? `${r.n} lines` : `${r.q} ${r.u}`].filter(Boolean).join(" · ")}</p>
              </div>
              <span className="text-label text-muted-foreground md:hidden" aria-hidden>HSN / SAC</span>
              <Input aria-label={`HSN or SAC, ${r.d}`} disabled={w.readOnly} value={r.h} onChange={(e) => up((x) => { x.hs[hsnKey(k)] = e.target.value; })} />
              <span className="text-label text-muted-foreground md:hidden" aria-hidden>Rate ({cur})</span>
              <Input aria-label={`Rate, ${r.d}`} inputMode="decimal" disabled={w.readOnly} placeholder={r.n ? "Group price" : "Unit price"} value={rateKey(k)} onChange={(e) => up((x) => { (x.mode === "item" ? x.pr : x.gp)[k] = e.target.value.replace(/[^\d.]/g, ""); })} />
              <span className={cn("col-span-2 text-right text-table tabular-nums md:col-span-1", !String(r.r).trim() && "text-warning-foreground")}>{String(r.r).trim() ? money(r.a, cur) : "To enter"}</span>
            </div>
          );
        })}
        <h3 className="mt-4 text-table font-semibold">Other charges in this part</h3>
        {q.ex.map((l, i) => (
          <div key={i} className="mt-2 grid gap-2 rounded-md border border-border p-2 md:grid-cols-[minmax(0,2fr)_repeat(4,minmax(0,1fr))_auto]">
            <Input aria-label="Description" disabled={w.readOnly} value={l[0]} onChange={(e) => up((x) => { const r = x.ex[i]; if (r) r[0] = e.target.value; })} />
            <Input aria-label="HSN or SAC" placeholder="HSN / SAC" disabled={w.readOnly} value={l[2]} onChange={(e) => up((x) => { const r = x.ex[i]; if (r) r[2] = e.target.value; })} />
            <Input aria-label="Quantity" placeholder="Qty" inputMode="decimal" disabled={w.readOnly} value={l[3]} onChange={(e) => up((x) => { const r = x.ex[i]; if (r) r[3] = e.target.value; })} />
            <Input aria-label="Unit" placeholder="Unit" disabled={w.readOnly} value={l[4]} onChange={(e) => up((x) => { const r = x.ex[i]; if (r) r[4] = e.target.value; })} />
            <Input aria-label="Rate" placeholder="Rate" inputMode="decimal" disabled={w.readOnly} value={l[5]} onChange={(e) => up((x) => { const r = x.ex[i]; if (r) r[5] = e.target.value.replace(/[^\d.]/g, ""); })} />
            <Button size="sm" variant="ghost" aria-label={`Remove ${l[0]}`} disabled={w.readOnly} onClick={() => up((x) => { x.ex.splice(i, 1); })}><Trash2 aria-hidden /></Button>
          </div>
        ))}
        {!w.readOnly ? <Button className="mt-2" size="sm" variant="secondary" onClick={() => up((x) => { x.ex.push(["New charge", "", "", "1", "Job", ""]); })}><Plus aria-hidden />Add a Charge</Button> : null}
      </Card>
      <Card>
        <CardTitle icon={Receipt}>Whole quotation</CardTitle>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <WField id="q-disc" label="Discount on goods (%)" tag="you" hint="Charges are not discounted. Shown only when above 0.">
            <Input id="q-disc" inputMode="decimal" disabled={w.readOnly} value={w.state.f.discount ?? "0"} onChange={(e) => w.update((s) => { s.f.discount = e.target.value.replace(/[^\d.]/g, ""); })} />
          </WField>
        </div>
        <h3 className="mt-4 text-table font-semibold">Packing, transport and insurance</h3>
        {charges.map((c, i) => (
          // CHG-000084: the label gets its own line; beside the buttons it was cut to "Tran", "Insu" next to the preview.
          <div key={i} className="mt-2 grid items-center gap-x-2 gap-y-1 sm:grid-cols-[auto_minmax(6rem,9rem)]">
            <span className="text-table sm:col-span-2">{c.label}</span>
            <Segmented
              label={c.label}
              value={c.mode}
              disabled={w.readOnly}
              options={[["extra_at_actual", "Extra at actual"], ["amount", "Amount"], ["included", "Included"], ["by_customer", "By customer"]] as const}
              onChange={(mode) => setCharges(charges.map((x, j) => (j === i ? { ...x, mode } : x)))}
            />
            <Input aria-label={`${c.label} amount`} inputMode="decimal" disabled={w.readOnly || c.mode !== "amount"} value={c.mode === "amount" ? c.amount : ""} onChange={(e) => setCharges(charges.map((x, j) => (j === i ? { ...x, amount: e.target.value.replace(/[^\d.]/g, "") } : x)))} />
          </div>
        ))}
        <Totals w={w} />
      </Card>
      <LiveCosting w={w} />
    </div>
  );
}

/** SPEC-0005-ADD-003: internal cost and margin while pricing (Admin and Super Admin only). */
function LiveCosting({ w }: { w: WizardCtx }) {
  const canSee = useCanSeeCost();
  const frozen = !!w.quote.open && w.quote.open.status !== "draft";
  const costing = useLiveCosting(w.entityId, w.state, w.built, canSee && !frozen, w.ctx.fx);
  if (canSee && frozen && w.quote.open) return <QuoteCostingCard entityId={w.entityId} quoteId={w.quote.id} revisionId={w.quote.open.id} />;
  if (!costing) return null;
  return <CostMarginPanel costing={costing} note="Worked out from the linked products while you edit. It is frozen when the quotation is submitted. Link BOM lines to products to cost them." />;
}

function Totals({ w }: { w: WizardCtx }) {
  const o = w.built.offer;
  const cur = o.currency;
  const pending = o.missingRates > 0;
  const rows: Array<[string, string, boolean?]> = [
    ["Goods", money(o.goodsMinor, cur)],
    ...(o.discountMinor ? [[`Discount ${o.discountPercent}%`, `− ${money(o.discountMinor, cur)}`] as [string, string]] : []),
    ...o.charges.map((c) => [c.label, c.text] as [string, string]),
    // While a rate is missing the PDF prints these as Pending; the summary says the same.
    ["Total before tax", pending ? "Pending" : money(o.beforeTaxMinor, cur)],
    ...o.tax.lines.map((t) => [t.label, pending ? "Pending" : money(t.amountMinor, cur)] as [string, string]),
    ["Grand total", pending ? "Pending" : money(o.totalMinor, cur), true],
  ];
  return (
    <div className="mt-4 rounded-md border border-border bg-muted/30 p-3">
      <p className="mb-2 flex items-center gap-2 text-label text-muted-foreground"><MapPin className="size-3.5" aria-hidden />{PLACE_OF_SUPPLY_LABELS[o.tax.place]}</p>
      <dl className="flex flex-col gap-1 text-table">
        {rows.map(([l, v, strong]) => (
          <div key={l} className={cn("flex justify-between gap-3", strong && "border-t border-border pt-1.5 font-semibold")}>
            <dt>{l}</dt>
            <dd className="tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      {pending ? <p className="mt-2 text-label text-warning-foreground">{o.missingRates} {o.missingRates === 1 ? "rate is" : "rates are"} still to be entered. The totals print as Pending.</p> : o.totalInWords ? <p className="mt-2 text-label text-muted-foreground">{o.totalInWords}</p> : null}
      {w.ctx.fx && w.ctx.fx.currency !== w.ctx.fx.base ? (
        <p className="mt-2 flex items-center gap-1.5 text-label text-muted-foreground">
          <Coins className="size-3.5" aria-hidden />
          {w.ctx.fx.rate
            ? <>{rateLine(w.ctx.fx.currency, w.ctx.fx.rate, w.ctx.fx.base)}{!pending ? ` · about ${money(toBaseMinor(o.beforeTaxMinor, w.ctx.fx.rate), w.ctx.fx.base)} before tax` : ""}. Internal, never printed; change it on Customer & Letter.</>
            : <>No exchange rate for {w.ctx.fx.currency}. Set one on Customer & Letter.</>}
        </p>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------- 10. Terms

const TERMS: ReadonlyArray<[string, string]> = [["weeks", "Delivery (weeks)"], ["warranty", "Warranty (months)"], ["origin", "Country of origin"]];
const PAYMENT: ReadonlyArray<[string, string]> = [["p1", "Advance with order (%)"], ["p2", "Second payment (%)"], ["ev2", "Second payment due"], ["p3", "Third payment (%)"], ["ev3", "Third payment due"]];

export function TermsStep({ w }: { w: WizardCtx }) {
  const up = usePartUpdate(w);
  const t = w.state.q[w.part]!.t;
  const pay = ["p1", "p2", "p3"].reduce((s, k) => s + (Number(t[k]) || 0), 0);
  const field = ([k, label]: [string, string]) => (
    <WField key={k} id={`t-${k}`} label={label} tag="master">
      <Input id={`t-${k}`} disabled={w.readOnly} value={t[k] ?? ""} onChange={(e) => up((x) => { x.t[k] = e.target.value; })} />
    </WField>
  );
  return (
    <div className="flex flex-col gap-4">
      <StepHead icon={ScrollText} title="Commercial terms">Starting values come from the terms for this part. Changes apply to this quotation only.</StepHead>
      <PartSwitch w={w} />
      <Card>
        <CardTitle icon={ScrollText}>Delivery and warranty</CardTitle>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">{TERMS.map(field)}</div>
      </Card>
      <IncotermCard w={w} />
      <Card>
        <CardTitle icon={Banknote}>Payment</CardTitle>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">{PAYMENT.map(field)}</div>
        <div className="mt-3">{pay === 100 ? <Flag ok icon={CheckCircle2}>Payment stages add up to 100%.</Flag> : <Flag icon={AlertTriangle}>Payment stages add up to {pay}%.</Flag>}</div>
      </Card>
    </div>
  );
}

/** CHG-000077: the Incoterm from the Incoterms master, its place, and freight and insurance to match. */
function IncotermCard({ w }: { w: WizardCtx }) {
  const up = usePartUpdate(w);
  const rows = incotermRows(w.ctx.masters.incoterms);
  const text = w.state.q[w.part]!.t.inco ?? "";
  const got = parseIncoterm(text, rows);
  const row = got.row;
  const choices = rows.filter((r) => r.active || r.code === row?.code);
  const charges: QuoteCharge[] = w.state.doc?.charges ?? chargesOf(chargesInQuoteCurrency(w.ctx.masters.charges ?? {}, w.ctx.fx));
  const clash = row ? chargesAgainstIncoterm(charges, row) : [];
  const choose = (code: string) => {
    const next = rows.find((r) => r.code === code);
    // The place carries over only when it means the same thing (for example port of loading under FOB and FAS).
    const keep = !!row && !!next && next.code !== NOT_APPLICABLE_CODE && row.place.trim().toLowerCase() === next.place.trim().toLowerCase();
    up((x) => { x.t.inco = code ? composeIncoterm(code, keep ? got.place : "") : ""; });
    // Charges are for the whole quotation: they follow only when no other part has an Incoterm with other payers.
    const others = parts(w.state).filter((p) => p !== w.part).map((p) => parseIncoterm(w.state.q[p]?.t.inco ?? "", rows).row).filter((r): r is NonNullable<typeof r> => !!r && r.code !== NOT_APPLICABLE_CODE);
    if (next && others.some((r) => r.freight !== next.freight || r.insurance !== next.insurance)) {
      notify.warning("Charges not changed", `Another part uses ${others.map((r) => r.code).join(", ")}, with other freight or insurance payers. Set the charges on the Price step.`);
    } else if (next && next.code !== NOT_APPLICABLE_CODE) {
      const fixed = chargesForIncoterm(charges, next);
      if (JSON.stringify(fixed) !== JSON.stringify(charges)) {
        w.update((s) => { s.doc ??= {}; s.doc.charges = fixed; });
        notify.info(`Set to match ${next.code}`, "Freight and insurance on the Price step now follow this Incoterm, and the charges are kept on this quotation. You can still change them.");
      }
    }
  };
  return (
    <Card>
      <CardTitle icon={Ship}>Incoterm</CardTitle>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <WField id="t-inco" label="Incoterm" tag="master" hint={row ? undefined : text ? `Now: "${text}" (not in the list)` : "None chosen yet"}>
          <select id="t-inco" className={selectClass} disabled={w.readOnly} value={row?.code ?? ""} onChange={(e) => choose(e.target.value)}>
            <option value="">Choose…</option>
            {choices.map((r) => <option key={r.code} value={r.code}>{r.code === NOT_APPLICABLE_CODE ? r.name : `${r.code} · ${r.name}`}{r.active ? "" : " (retired)"}</option>)}
          </select>
        </WField>
        {row && row.code !== NOT_APPLICABLE_CODE ? (
          <WField id="t-inco-place" label={row.place || "Place"} tag="you">
            <Input id="t-inco-place" disabled={w.readOnly} value={got.place} onChange={(e) => up((x) => { x.t.inco = e.target.value.trim() ? `${row.code} – ${e.target.value.replace(/^\s+/, "")}` : row.code; })} onBlur={() => { const tidy = composeIncoterm(row.code, got.place); if (tidy !== text) up((x) => { x.t.inco = tidy; }); }} />
          </WField>
        ) : null}
      </div>
      {row?.meaning ? <p className="mt-3 flex items-start gap-2 text-table text-muted-foreground"><Info className="mt-0.5 size-4 shrink-0" aria-hidden />{row.meaning}</p> : null}
      {row && row.code !== NOT_APPLICABLE_CODE ? (
        <p className="mt-2 flex items-center gap-2 text-label text-muted-foreground"><Truck className="size-4" aria-hidden />Main freight: {row.freight === "testron" ? "Testron" : "customer"} · Insurance: {row.insurance === "testron" ? "Testron" : "customer"}</p>
      ) : null}
      {clash.map((m) => <div key={m} className="mt-2"><Flag icon={AlertTriangle}>{m}</Flag></div>)}
    </Card>
  );
}

// ---------------------------------------------------------------- 11. Review

export function ReviewStep({ w }: { w: WizardCtx }) {
  // Linked products are looked up for everyone (an Unconfirmed one blocks approval); costs only reach Admins.
  const costing = useLiveCosting(w.entityId, w.state, w.built, true, w.ctx.fx);
  const canSeeCost = useCanSeeCost();
  const issues = [
    ...quoteReview(w.ctx, w.state, w.built),
    ...(costing ? catalogueReviewIssues(costing) : []),
    // CHG-000072: a below-cost warning for Admins only (Sales never see costs); it does not block.
    ...(canSeeCost && costing && costing.total.costMinor > 0 && costing.total.marginMinor < 0 ? [{ code: "below_cost", message: "The offer is priced below our cost. See Cost & margin.", blocking: false }] : []),
  ];
  const blocking = issues.filter((i) => i.blocking);
  const warnings = issues.filter((i) => !i.blocking);
  const reviewed = parts(w.state).every((p) => w.state.q[p]?.ok);
  return (
    <div className="flex flex-col gap-4">
      <StepHead icon={ShieldCheck} title="Review">These checks run again on the server before the quotation can be approved.</StepHead>
      {canSeeCost && w.quote.open && w.quote.open.status !== "draft" ? <QuoteCostingCard entityId={w.entityId} quoteId={w.quote.id} revisionId={w.quote.open.id} /> : null}
      <Card>
        <CardTitle icon={canApprove(issues) ? CheckCircle2 : AlertTriangle}>{blocking.length ? `${blocking.length} to do before approval` : "Ready for approval"}</CardTitle>
        <ul className="mt-3 flex flex-col gap-2">
          {blocking.map((i, n) => <li key={`b${n}`}><Flag icon={AlertTriangle}>{i.part ? <b>{PART_NAMES[i.part]}: </b> : null}{i.message}</Flag></li>)}
          {!blocking.length ? <li><Flag ok icon={CheckCircle2}>Nothing blocks approval.</Flag></li> : null}
        </ul>
        {warnings.length ? (
          <>
            <h3 className="mt-4 text-table font-semibold">To look at</h3>
            <ul className="mt-2 flex flex-col gap-1.5">
              {warnings.map((i, n) => <li key={`w${n}`} className="flex items-start gap-2 text-table text-muted-foreground"><AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning-foreground" aria-hidden />{i.part ? `${PART_NAMES[i.part]}: ` : ""}{i.message}</li>)}
            </ul>
          </>
        ) : null}
      </Card>
      <Card>
        <label className="flex items-start gap-2 text-table">
          <input type="checkbox" className="mt-1 accent-primary" disabled={w.readOnly} checked={reviewed} onChange={(e) => w.update((s) => { for (const p of parts(s)) { const q = s.q[p]; if (q) q.ok = e.target.checked; } }, true)} />
          <span>I have reviewed the bill of materials, sections, prices and terms.<span className="block text-label text-muted-foreground">Any later change clears this tick.</span></span>
        </label>
      </Card>
      {w.ctx.revision > 0 ? <RevisionSummary w={w} /> : null}
      {w.review?.(blocking.length)}
    </div>
  );
}

/** From Rev 1: what changed since the last issued revision, and the summary the customer reads. */
function RevisionSummary({ w }: { w: WizardCtx }) {
  const changes = (quotePagesInputFrom(w.ctx, w.state, { draft: true }).changes ?? []).filter((c) => c.area !== "Calculated values");
  const summary = w.state.doc?.summary ?? "";
  const suggest = () => changes.slice(0, 6).map((c) => `${c.item}${c.kind === "changed" && c.to ? `: ${c.to}` : c.kind === "added" ? " added" : c.kind === "removed" ? " removed" : ""}`).join("; ");
  return (
    <Card>
      <CardTitle icon={GitCompare}>Changes since Rev {w.ctx.revision - 1}</CardTitle>
      {changes.length ? (
        <ul className="mt-3 flex flex-col gap-1 text-table">
          {changes.slice(0, 12).map((c, i) => <li key={i} className="flex gap-2"><span className="w-36 shrink-0 text-muted-foreground">{c.area}{c.part ? ` (${c.part})` : ""}</span><span className="min-w-0">{c.item}{c.kind === "changed" ? `: ${c.from || "—"} → ${c.to || "—"}` : ` ${c.kind}`}</span></li>)}
          {changes.length > 12 ? <li className="text-label text-muted-foreground">and {changes.length - 12} more</li> : null}
        </ul>
      ) : <p className="mt-2 text-table text-muted-foreground">No changes yet. Submitting will ask for a confirmation.</p>}
      <div className="mt-4">
        <WField label="Summary for the customer" id="rev-summary" hint="Printed on the Revision History page. Keep it short.">
          <textarea id="rev-summary" rows={2} maxLength={300} className={textareaClass} disabled={w.readOnly} value={summary} onChange={(e) => { const v = e.target.value; w.update((s) => { s.doc ??= {}; s.doc.summary = v; }, true); }} />
        </WField>
        {changes.length && !summary.trim() && !w.readOnly ? <Button size="sm" variant="secondary" className="mt-2" onClick={() => { const v = suggest(); w.update((s) => { s.doc ??= {}; s.doc.summary = v.slice(0, 300); }, true); }}><Sparkles aria-hidden />Suggest from the changes</Button> : null}
      </div>
    </Card>
  );
}


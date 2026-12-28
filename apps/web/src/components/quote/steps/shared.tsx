import {
ArrowLeft,ArrowRight,Banknote,Boxes,Building2,ClipboardList,FileText,
Files,Layers,Minus,ListChecks,PencilRuler,Plus,ScrollText,ShieldCheck,SlidersHorizontal,type LucideIcon
} from "lucide-react";
import { type ReactNode } from "react";
import {
DEFAULT_BARREL_RULES,PART_NAMES,QUOTE_PART_TYPES,barrelBehaviour,barrelTypesOf,formatMinor,type DerivedPart,type PartState,type QuoteDocContext,type QuotePages,type QuotePartType,
type QuoteState,type Supply
,type ReviewIssue } from "@testron/shared/quotation";
import type { QuoteDetail } from "@/api/quotes";
import { selectClass } from "@/components/company-fields";
import { CardTitle } from "@/components/company/card-title";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { type QuoteMoney } from "../currency-bits";
import { PART_ICONS } from "../quote-meta";
import { Segmented } from "../quote-ui";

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
  /** CHG-000088: the Review issues, worked out once by the page for the step bar and the Review step. */
  issues: ReviewIssue[];
  /** CHG-000088: whether this user can open Masters (Admin tier), for the Review links. */
  canOpenMasters: boolean;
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


export const parts = (s: QuoteState) => QUOTE_PART_TYPES.filter((p) => s.q[p]);
export const money = (minor: number, cur: string) => `${formatMinor(minor, cur)} ${cur}`;
export const uid = (prefix: string) => `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

/** Changes the current part only. */
export function usePartUpdate(w: WizardCtx) {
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


export function setSupply(q: PartState, key: string, s: Supply) {
  const o = q.sp[key];
  q.sp[key] = { s, src: "you", e: o && o.src !== "you" ? o.e : (o?.e ?? ""), chk: false };
}



/** CHG-000075: the barrel layout (type and length of each barrel), shared by Inputs and Drawing. */
export function BarrelsCard({ w }: { w: WizardCtx }) {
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

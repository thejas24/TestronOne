import { useState, type KeyboardEvent } from "react";
import { Coins,Banknote,Filter,MapPin,Plus,Receipt,Trash2 } from "lucide-react";
import { PART_NAMES,PLACE_OF_SUPPLY_LABELS,SET_ROW,QUOTE_PART_TYPES,isBlank,parseDecimal,chargesOf,chargesInQuoteCurrency,toBaseMinor,type QuoteCharge } from "@testron/shared/quotation";
import { CardTitle } from "@/components/company/card-title";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { CostMarginPanel,QuoteCostingCard,useCanSeeCost,useLiveCosting } from "../catalogue-bits";
import { rateLine } from "../currency-bits";
import { Segmented,StepHead,WField } from "../quote-ui";
import { PartSwitch,money,usePartUpdate,type WizardCtx } from "./shared";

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
  // CHG-000089: rows with no rate, across all parts.
  const missing = offer.parts.reduce((n, p) => n + p.missingRates, 0);
  const [onlyMissing, setOnlyMissing] = useState<Set<string> | null>(null);
  const filterOn = onlyMissing !== null;
  const showMissing = () => setOnlyMissing(new Set(missingRows(w).map((m) => m.id)));
  return (
    <div className="flex flex-col gap-4">
      <StepHead icon={Banknote} title="Commercial offer">Rates are in {cur}. While a rate is missing the totals print as Pending.</StepHead>
      {missing || filterOn ? (
        <label className="flex w-fit items-center gap-2 text-table">
          <input type="checkbox" className="accent-primary" checked={filterOn} onChange={(e) => (e.target.checked ? showMissing() : setOnlyMissing(null))} />
          <Filter className="size-4 text-muted-foreground" aria-hidden />
          Show only missing rates ({missing})
        </label>
      ) : null}
      {filterOn ? <MissingRates w={w} keys={onlyMissing} onDone={() => setOnlyMissing(null)} /> : <PartSwitch w={w} />}
      {filterOn ? null : <Card>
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
      </Card>}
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

/** A priced row: a BOM line or group (`key`), or one of the part's other charges (`x`, its index). */
type MissingRow = { part: (typeof QUOTE_PART_TYPES)[number]; id: string; key: string; x?: number; d: string; detail: string; n?: number };

/** The priced rows of every part, with whether each still needs a rate (the engine's rule: no rate and a quantity above zero). */
function priceRows(w: WizardCtx): Array<MissingRow & { has: boolean }> {
  const out: Array<MissingRow & { has: boolean }> = [];
  for (const part of QUOTE_PART_TYPES) {
    const D = w.built.derived[part];
    if (!w.state.q[part] || !D) continue;
    for (const r of D.rows) {
      const key = r.k ?? "";
      out.push({ part, id: `${part}:${r.x === undefined ? key : `x${r.x}`}`, key, x: r.x, d: r.d, detail: r.n ? `${r.n} lines` : `${r.q} ${r.u}`, n: r.n, has: !(isBlank(r.r) && parseDecimal(r.q)?.units) });
    }
  }
  return out;
}

/** The priced rows that have no rate yet, part by part. */
export const missingRows = (w: WizardCtx): MissingRow[] => priceRows(w).filter((r) => !r.has);

/**
 * CHG-000089: only the rows that had no rate when the filter was turned on, from every part, so a row
 * stays in view while its rate is typed. Enter moves to the next one; the list closes when none is left.
 */
function MissingRates({ w, keys, onDone }: { w: WizardCtx; keys: Set<string>; onDone: () => void }) {
  const cur = w.built.offer.currency;
  const rows = priceRows(w).filter((r) => keys.has(r.id));
  const left = w.built.offer.parts.reduce((n, p) => n + p.missingRates, 0);
  const value = (m: MissingRow) => { const q = w.state.q[m.part]!; return m.x !== undefined ? (q.ex[m.x]?.[5] ?? "") : ((q.mode === "item" ? q.pr : q.gp)[m.key] ?? ""); };
  const set = (m: MissingRow, v: string) => w.update((s) => {
    const q = s.q[m.part];
    const clean = v.replace(/[^\d.]/g, "");
    if (!q) return;
    if (m.x !== undefined) { const r = q.ex[m.x]; if (r) r[5] = clean; } else (q.mode === "item" ? q.pr : q.gp)[m.key] = clean;
  });
  const next = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const all = [...document.querySelectorAll<HTMLInputElement>("input[data-missing-rate]")];
    const i = all.indexOf(e.currentTarget);
    const after = [...all.slice(i + 1), ...all.slice(0, i)].find((x) => !x.value.trim());
    if (after) after.focus();
    else if (!left) onDone();
  };
  return (
    <Card>
      <CardTitle icon={Filter}>{left ? `${left} ${left === 1 ? "rate" : "rates"} to enter` : "All rates are entered"}</CardTitle>
      {!rows.length ? <p className="mt-2 text-table text-muted-foreground">Nothing left to price.</p> : null}
      {QUOTE_PART_TYPES.filter((p) => rows.some((m) => m.part === p)).map((p) => (
        <div key={p} className="mt-3">
          <h3 className="text-table font-semibold">{PART_NAMES[p]}</h3>
          {rows.filter((m) => m.part === p).map((m) => (
            <div key={m.id} className="grid grid-cols-[minmax(0,1fr)_8rem] items-center gap-2 border-t border-border py-2">
              <div className="min-w-0"><p className="text-table font-medium">{m.d}</p><p className="text-label text-muted-foreground">{m.detail}</p></div>
              <Input data-missing-rate aria-label={`Rate (${cur}), ${PART_NAMES[p]}, ${m.d}`} inputMode="decimal" disabled={w.readOnly} placeholder={m.n ? "Group price" : "Unit price"} value={value(m)} onChange={(e) => set(m, e.target.value)} onKeyDown={next} />
            </div>
          ))}
        </div>
      ))}
      {!left ? <Button className="mt-3" size="sm" variant="secondary" onClick={onDone}>Show all rows</Button> : null}
    </Card>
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

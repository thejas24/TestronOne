import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Calculator, Check, CircleDashed, Factory, Link2, Link2Off, Lock, Package, Plus, Search, TrendingDown, TrendingUp, Truck, X } from "lucide-react";
import { useMemo, useState } from "react";
import type { Product } from "@testron/shared";
import { computeCosting, formatMinor, linkedProductIds, PART_NAMES, productRateIn, QUOTE_PART_TYPES, type CostingProduct, type ProductLinks, type QuoteCosting, type QuoteFx, type QuotePages, type QuoteState } from "@testron/shared/quotation";
import { fetchProductsByIds } from "@/api/products";
import { fetchQuoteCosting, searchProducts } from "@/api/quotes";
import { useMasterLabel } from "@/components/company-fields";
import { CardTitle } from "@/components/company/card-title";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useSession } from "@/context/session-context";
import { cn } from "@/lib/cn";

/**
 * SPEC-0005-ADD-003: catalogue pieces of the quotation screens: the product picker, the BOM line
 * link to a product, and the internal Cost & margin panel (Admin and Super Admin only; the
 * server leaves costs out for anyone else and refuses the costing endpoint).
 */

export const useCanSeeCost = () => {
  const { user } = useSession();
  return user?.role === "admin" || user?.role === "super_admin";
};

/** "CODE · Bought in · Make Model" for a product. */
export function productDisplay(p: Product, makeLabel: (code: string) => string): string {
  return [p.code, p.source === "bought_in" ? ["Bought in", makeLabel(p.makeCode), p.model].filter(Boolean).join(" ") : "In house"].join(" · ");
}

/** The selling rate shown for a product: its own rate in the currency, else (SPEC-0005-ADD-004) its base rate converted. */
export function rateText(p: Product, currency: string, fx?: QuoteFx | null): string {
  const r = productRateIn(p.prices, fx && fx.currency === currency ? fx : { base: currency, currency, rate: null });
  return r ? `${r.rate} ${currency} / ${p.unit}${r.converted ? ` (from ${fx?.base})` : ""}` : `No ${currency} rate`;
}

export function ProductPicker({ entityId, currency, fx, actionLabel, onPick, picked = [] }: { entityId: number; currency: string; fx?: QuoteFx | null; actionLabel: string; onPick: (p: Product) => void; picked?: number[] }) {
  const [search, setSearch] = useState("");
  const makeLabel = useMasterLabel("make");
  const products = useQuery({ queryKey: ["quote-products", entityId, search], queryFn: ({ signal }) => searchProducts(entityId, search, signal), staleTime: 30_000 });
  return (
    <div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input type="search" aria-label="Search products" placeholder="Search code, description or model" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      <ul className="mt-2 max-h-72 divide-y divide-border overflow-y-auto" aria-label="Products">
        {(products.data?.products ?? []).map((p) => {
          const Icon = p.source === "bought_in" ? Truck : Factory;
          const extra = Object.entries(p.customValues).map(([, v]) => (typeof v === "boolean" ? (v ? "Yes" : "No") : String(v))).filter(Boolean);
          return (
            <li key={p.id} className="flex items-center gap-3 py-2">
              <Icon className={cn("size-4 shrink-0", p.source === "bought_in" ? "text-info-foreground" : "text-success-foreground")} aria-label={p.source === "bought_in" ? "Bought in" : "In house"} />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 truncate text-table font-medium">{p.description}{!p.confirmed ? <span className="inline-flex items-center gap-1 text-label font-normal text-warning-foreground"><CircleDashed className="size-3" aria-hidden />Unconfirmed</span> : null}</p>
                <p className="truncate text-label text-muted-foreground">
                  {[p.code, p.source === "bought_in" ? [makeLabel(p.makeCode), p.model].filter(Boolean).join(" ") : "", p.material, p.hsnCode && `HSN ${p.hsnCode}`, rateText(p, currency, fx), ...extra].filter(Boolean).join(" · ")}
                </p>
              </div>
              <Button size="sm" variant="secondary" onClick={() => onPick(p)}>
                {picked.includes(p.id) ? <><Check aria-hidden />Added</> : <><Plus aria-hidden />{actionLabel}</>}
              </Button>
            </li>
          );
        })}
        {products.data && !products.data.products.length ? <li className="py-3 text-table text-muted-foreground">No matching product. Add it in Catalogue → Products.</li> : null}
      </ul>
    </div>
  );
}

/** Under a BOM line: the linked product, or "Link to product". */
export function ProductLink({ entityId, currency, item, linked, text, readOnly, onLink, onUnlink }: {
  entityId: number; currency: string; item: string; linked: boolean; text?: string; readOnly: boolean; onLink: (p: Product) => void; onUnlink: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {linked ? (
        <span className="inline-flex items-center gap-1 rounded-full border border-info-border/30 bg-info-surface px-2 py-0.5 text-label text-info-foreground">
          <Package className="size-3" aria-hidden />{text || "Linked product"}
          {!readOnly ? <button type="button" aria-label={`Unlink the product from ${item}`} className="ml-0.5 rounded-sm hover:text-foreground" onClick={onUnlink}><Link2Off className="size-3" aria-hidden /></button> : null}
        </span>
      ) : !readOnly ? (
        <button type="button" className="inline-flex items-center gap-1 text-link-foreground hover:underline" onClick={() => setOpen(true)}><Link2 className="size-3" aria-hidden />Link to product</button>
      ) : null}
      {open ? (
        <Dialog open onClose={() => setOpen(false)} size="md" title={`Link ${item} to a product`} description="The link gives this line its cost and its make. The line's own text, quantity and price stay as they are.">
          <ProductPicker entityId={entityId} currency={currency} actionLabel="Link" onPick={(p) => { onLink(p); setOpen(false); }} />
        </Dialog>
      ) : null}
    </>
  );
}

const productLinks = (state: QuoteState): ProductLinks => Object.fromEntries(QUOTE_PART_TYPES.filter((t) => state.q[t]?.pl).map((t) => [t, state.q[t]!.pl!]));

/** The live cost and margin of the draft being edited, worked out from the linked products. */
export function useLiveCosting(entityId: number, state: QuoteState, built: Pick<QuotePages, "offer" | "derived">, enabled: boolean, fx?: QuoteFx | null): QuoteCosting | null {
  const links = productLinks(state);
  const ids = linkedProductIds(links).sort((a, b) => a - b);
  const makeLabel = useMasterLabel("make");
  const products = useQuery({
    queryKey: ["quote-linked-products", entityId, ids.join(",")],
    queryFn: ({ signal }) => fetchProductsByIds(entityId, ids, signal),
    enabled: enabled && ids.length > 0,
    staleTime: 30_000,
  });
  const data = products.data;
  // CHG-000088: worked out again only when the draft, its products or the rate change.
  return useMemo(() => {
    if (!enabled) return null;
    const map = new Map<number, CostingProduct>(
      (data?.products ?? []).map((p) => [p.id, { id: p.id, code: p.code, description: p.description, source: p.source, make: makeLabel(p.makeCode), model: p.model, costs: p.costs ?? {}, confirmed: p.confirmed, active: p.active }]),
    );
    return computeCosting(built, productLinks(state), map, fx);
  }, [enabled, built, state, data, fx, makeLabel]);
}

const money = (minor: number, cur: string) => `${formatMinor(minor, cur)} ${cur}`;

export function CostMarginPanel({ costing, note }: { costing: QuoteCosting; note?: string }) {
  const t = costing.total;
  const loss = t.marginMinor < 0;
  const cur = costing.currency;
  const unknown = costing.parts.flatMap((p) => p.lines.filter((l) => l.missing).map((l) => ({ ...l, part: p.type })));
  return (
    <Card className="border-dashed">
      <CardTitle icon={Calculator}>Cost & margin <span className="ml-1 inline-flex items-center gap-1 text-label font-normal text-muted-foreground"><Lock className="size-3" aria-hidden />Internal, never printed</span></CardTitle>
      {note ? <p className="mt-1 text-label text-muted-foreground">{note}</p> : null}
      {/* CHG-000072: say it plainly when the offer is priced below our cost. */}
      {loss ? <p className="mt-2 flex items-center gap-1.5 text-table font-medium text-danger-foreground"><TrendingDown className="size-4" aria-hidden />Below cost: this offer loses {money(Math.abs(t.marginMinor), cur)} before charges.</p> : null}
      <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Figure label="Price before tax" value={money(t.priceMinor, cur)} hint="After discount; charges left out" />
        <Figure label="Our cost" value={money(t.costMinor, cur)} hint={t.unknownLines ? `${t.unknownLines} line${t.unknownLines === 1 ? "" : "s"} without a cost` : "All lines costed"} />
        <Figure label={loss ? "Loss" : "Profit"} value={money(Math.abs(t.marginMinor), cur)} tone={loss ? "loss" : "profit"} icon={loss ? TrendingDown : TrendingUp} />
        <Figure label="Margin" value={t.marginPercent === null ? "—" : `${t.marginPercent.toFixed(1)}%`} tone={loss ? "loss" : "profit"} />
      </dl>
      {costing.base ? (
        <p className="mt-2 text-label text-muted-foreground">
          In {costing.base.currency} at 1 {cur} = {costing.base.rate} {costing.base.currency}: price {money(costing.base.priceMinor, costing.base.currency)}, cost {money(costing.base.costMinor, costing.base.currency)}, {costing.base.marginMinor < 0 ? "loss" : "profit"} {money(Math.abs(costing.base.marginMinor), costing.base.currency)}.
        </p>
      ) : null}
      {costing.parts.some((p) => p.lines.some((l) => l.converted)) ? <p className="mt-1 text-label text-muted-foreground">Costs with no {cur} value are converted from {costing.base?.currency ?? "the base currency"}.</p> : null}
      {costing.parts.length > 1 ? (
        <table className="mt-3 w-full text-table">
          <thead className="text-label text-muted-foreground"><tr><th className="py-1 text-left">Part</th><th className="text-right">Price</th><th className="text-right">Cost</th><th className="text-right">Margin</th></tr></thead>
          <tbody>
            {costing.parts.map((p) => (
              <tr key={p.type} className="border-t border-border">
                <td className="py-1">{PART_NAMES[p.type]}</td>
                <td className="text-right tabular-nums">{formatMinor(p.priceMinor, cur)}</td>
                <td className="text-right tabular-nums">{formatMinor(p.costMinor, cur)}</td>
                <td className={cn("text-right tabular-nums", p.marginMinor < 0 ? "text-danger-foreground" : "text-success-foreground")}>{p.marginPercent === null ? "—" : `${p.marginPercent.toFixed(1)}%`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {unknown.length ? (
        <details className="mt-3 rounded-md border border-warning-border/30 bg-warning-surface/40 p-2 text-label">
          <summary className="flex cursor-pointer items-center gap-2 text-warning-foreground"><AlertTriangle className="size-3.5" aria-hidden />The margin is incomplete: {unknown.length} line{unknown.length === 1 ? " has" : "s have"} no cost in {cur}</summary>
          <ul className="mt-2 list-inside list-disc text-muted-foreground">
            {unknown.slice(0, 30).map((l) => <li key={`${l.part}-${l.key}`}>{l.item}: {l.missing === "no_product" ? "not linked to a product" : `${l.productCode} has no ${cur} cost`}</li>)}
          </ul>
        </details>
      ) : null}
    </Card>
  );
}

function Figure({ label, value, hint, tone, icon: Icon }: { label: string; value: string; hint?: string; tone?: "profit" | "loss"; icon?: typeof TrendingUp }) {
  return (
    <div className="rounded-md border border-border bg-muted/20 p-2.5">
      <dt className="flex items-center gap-1 text-label text-muted-foreground">{Icon ? <Icon className="size-3.5" aria-hidden /> : null}{label}</dt>
      <dd className={cn("mt-0.5 text-table font-semibold tabular-nums", tone === "loss" && "text-danger-foreground", tone === "profit" && "text-success-foreground")}>{value}</dd>
      {hint ? <p className="text-label text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

/** The frozen (or live, for a draft) costing of a saved quotation, from the server. */
export function QuoteCostingCard({ entityId, quoteId, revisionId }: { entityId: number; quoteId: number; revisionId?: number }) {
  const canSee = useCanSeeCost();
  const q = useQuery({ queryKey: ["quote-costing", entityId, quoteId, revisionId ?? "current"], queryFn: ({ signal }) => fetchQuoteCosting(entityId, quoteId, revisionId, signal), enabled: canSee });
  if (!canSee || !q.data) return null;
  if (!q.data.costing) {
    return (
      <Card className="border-dashed">
        <CardTitle icon={Calculator}>Cost & margin</CardTitle>
        <p className="mt-1 flex items-center gap-2 text-label text-muted-foreground"><X className="size-3.5" aria-hidden />No costing was recorded for this revision (issued before costs were kept).</p>
      </Card>
    );
  }
  return <CostMarginPanel costing={q.data.costing} note={q.data.frozen ? `Frozen when it was submitted${q.data.frozenAt ? `, ${new Date(q.data.frozenAt).toLocaleString()}` : ""}. Later cost changes do not alter it.` : "Worked out now from the catalogue costs."} />;
}

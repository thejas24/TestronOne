import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle, ArrowRightLeft, BadgeCheck, Boxes, CheckCircle2, CircleDashed, Copy, Download, Factory, FileUp, History, Pencil, Plus, Power, Search,
  SlidersHorizontal, Trash2, Truck, Upload, X,
} from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router";
import type { Product, ProductCustomValue, ProductFieldDefinition, ProductSource } from "@testron/shared";
import { ApiError } from "@/api/errors";
import {
  copyProduct, createProduct, deactivateProduct, entityCurrency, fetchManagedProducts, fetchProductFields, fetchProductHistory, importProducts, marginPercent,
  productsExportUrl, updateProduct, type ProductImportResult, type ProductInput, type ProductStatusFilter,
} from "@/api/products";
import { Field, MasterSelect, selectClass, useMasterLabel, useMasterValues } from "@/components/company-fields";
import { Button } from "@/components/ui/button";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeading } from "@/components/ui/page-heading";
import { RecordCard, RecordCardList } from "@/components/ui/record-card";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import { useSession } from "@/context/session-context";
import { useNarrowScreen } from "@/hooks/use-narrow-screen";
import { cn } from "@/lib/cn";
import { notify } from "@/lib/notify";

/**
 * SPEC-0012-ADD-002: Catalogue → Products (Admin and Super Admin). Every Bill of Materials item as
 * a product: made in house or bought in (make and model), what it costs us and what we sell it at
 * per currency, the margin, the owner's own fields, the cost history, CSV export and import.
 */

function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

const amount = (n: number | undefined) => (n === undefined ? "—" : n.toLocaleString("en-IN", { maximumFractionDigits: 2 }));

export function SourceChip({ source }: { source: ProductSource }) {
  const Icon = source === "bought_in" ? Truck : Factory;
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-label font-label", source === "bought_in" ? "border-info-border/30 bg-info-surface text-info-foreground" : "border-success-border/30 bg-success-surface text-success-foreground")}>
      <Icon className="size-3.5" aria-hidden />{source === "bought_in" ? "Bought in" : "In house"}
    </span>
  );
}

function MarginText({ price, cost }: { price?: number; cost?: number }) {
  const m = marginPercent(price, cost);
  if (m === null) return <span className="text-muted-foreground">—</span>;
  return <span className={cn("tabular-nums font-medium", m < 0 ? "text-danger-foreground" : "text-success-foreground")}>{m.toFixed(1)}%</span>;
}

export function CatalogueProductsPage() {
  const { activeEntityId, entities, user } = useSession();
  const narrow = useNarrowScreen();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get("q") ?? "");
  const term = useDebounced(search.trim());
  const [editing, setEditing] = useState<Product | "new" | null>(null);
  const [history, setHistory] = useState<Product | null>(null);
  const [importing, setImporting] = useState(false);
  const [copying, setCopying] = useState<Product | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const superAdmin = user?.role === "super_admin";
  const entityCode = entities.find((e) => e.id === activeEntityId)?.code;
  const baseCurrency = entityCurrency(entityCode);

  const page = Math.max(Number(params.get("page")) || 1, 1);
  const source = (params.get("source") ?? "") as ProductSource | "";
  const make = params.get("make") ?? "";
  const category = params.get("category") ?? "";
  const status = (params.get("status") ?? "active") as ProductStatusFilter;
  const update = (changes: Record<string, string | null>) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(changes)) { if (v) next.set(k, v); else next.delete(k); }
      if (!("page" in changes)) next.delete("page");
      return next;
    }, { replace: true });
  };
  useEffect(() => { if ((params.get("q") ?? "") !== term) update({ q: term || null }); }, [term]); // eslint-disable-line react-hooks/exhaustive-deps

  const list = useQuery({
    queryKey: ["catalogue-products", activeEntityId, term, source, make, category, status, page],
    queryFn: ({ signal }) => fetchManagedProducts(activeEntityId!, { search: term, source, make, category, status, page }, signal),
    enabled: activeEntityId !== undefined,
    placeholderData: (previous) => previous,
  });
  const fields = useQuery({ queryKey: ["product-fields", activeEntityId], queryFn: ({ signal }) => fetchProductFields(activeEntityId!, signal), enabled: activeEntityId !== undefined });
  const makes = useMasterValues("make", true) ?? [];
  const categories = useMasterValues("productCategory", true) ?? [];
  const makeLabel = useMasterLabel("make");
  const categoryLabel = useMasterLabel("productCategory");

  const deactivate = useMutation({
    mutationFn: async (p: Product) => { if (p.active) await deactivateProduct(activeEntityId!, p.id); else await updateProduct(activeEntityId!, p.id, { active: true }); },
    onSuccess: (_d, p) => { notify.success(p.active ? `${p.code} deactivated` : `${p.code} active again`); void qc.invalidateQueries({ queryKey: ["catalogue-products"] }); },
    onError: (e) => notify.error(e instanceof ApiError ? e.message : "Could not change the product."),
  });

  const rows = useMemo(() => list.data?.products ?? [], [list.data]);
  const currencies = useMemo(() => {
    const all = new Set<string>(baseCurrency ? [baseCurrency] : []);
    for (const p of rows) for (const c of [...Object.keys(p.prices), ...Object.keys(p.costs ?? {})]) all.add(c);
    return [...all].sort((a, b) => (a === baseCurrency ? -1 : b === baseCurrency ? 1 : a.localeCompare(b)));
  }, [rows, baseCurrency]);
  const shown = currencies[0] ?? "";
  const anyFilter = !!(term || source || make || category || status !== "active");
  const clearFilters = () => { setSearch(""); update({ q: null, source: null, make: null, category: null, status: null }); };

  const columns: Array<DataTableColumn<Product>> = [
    {
      id: "product", header: "Product", className: "min-w-[14rem] max-w-[22rem]",
      cell: (p) => (
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <button type="button" className="truncate text-left font-medium text-foreground hover:text-brand-foreground hover:underline" onClick={() => setEditing(p)}>{p.description}</button>
            {!p.confirmed ? <StatusBadge tone="warning">Unconfirmed</StatusBadge> : null}
            {!p.active ? <StatusBadge tone="neutral">Inactive</StatusBadge> : null}
          </div>
          <div className="truncate text-label text-muted-foreground">
            <span className="font-mono">{p.code}</span>{[categoryLabel(p.category), p.assembly].filter(Boolean).map((s) => <span key={s}> · {s}</span>)}
          </div>
        </div>
      ),
    },
    {
      id: "source", header: "Source",
      cell: (p) => (
        <div className="flex flex-col items-start gap-0.5">
          <SourceChip source={p.source} />
          {p.source === "bought_in" ? <span className="max-w-[12rem] truncate text-label text-muted-foreground" title={[makeLabel(p.makeCode), p.model].filter(Boolean).join(" · ")}>{[makeLabel(p.makeCode), p.model].filter(Boolean).join(" · ")}</span> : null}
        </div>
      ),
    },
    { id: "unit", header: "Unit", className: "hidden xl:table-cell", cell: (p) => p.unit },
    { id: "cost", header: `Cost ${shown}`, align: "right", cell: (p) => <span className="tabular-nums">{amount(p.costs?.[shown])}</span> },
    { id: "price", header: `Selling ${shown}`, align: "right", cell: (p) => <span className="tabular-nums">{amount(p.prices[shown])}</span> },
    { id: "margin", header: "Margin", align: "right", cell: (p) => <MarginText price={p.prices[shown]} cost={p.costs?.[shown]} /> },
    {
      id: "actions", header: "", align: "right",
      cell: (p) => (
        <div className="flex justify-end gap-1">
          <Button size="sm" variant="ghost" className="px-2" aria-label={`Edit ${p.code}`} title="Edit" onClick={() => setEditing(p)}><Pencil aria-hidden /></Button>
          <Button size="sm" variant="ghost" className="px-2" aria-label={`Cost history of ${p.code}`} title="Cost history" onClick={() => setHistory(p)}><History aria-hidden /></Button>
          {superAdmin && entities.length > 1 ? <Button size="sm" variant="ghost" className="px-2" aria-label={`Copy ${p.code} to another entity`} title="Copy to another entity" onClick={() => setCopying(p)}><ArrowRightLeft aria-hidden /></Button> : null}
          <Button size="sm" variant="ghost" className="px-2" aria-label={p.active ? `Deactivate ${p.code}` : `Make ${p.code} active`} title={p.active ? "Deactivate" : "Make active"} disabled={deactivate.isPending} onClick={() => deactivate.mutate(p)}><Power aria-hidden /></Button>
        </div>
      ),
    },
  ];

  const filterSelects = (
    <>
      <select aria-label="Filter by source" className={cn(selectClass, "w-full sm:w-36", source && "border-primary/60")} value={source} onChange={(e) => update({ source: e.target.value || null })}>
        <option value="">All sources</option><option value="in_house">In house</option><option value="bought_in">Bought in</option>
      </select>
      <select aria-label="Filter by make" className={cn(selectClass, "w-full sm:w-40", make && "border-primary/60")} value={make} onChange={(e) => update({ make: e.target.value || null })}>
        <option value="">All makes</option>{makes.map((m) => <option key={m.code} value={m.code}>{m.active ? m.label : `${m.label} (retired)`}</option>)}
      </select>
      <select aria-label="Filter by category" className={cn(selectClass, "w-full sm:w-44", category && "border-primary/60")} value={category} onChange={(e) => update({ category: e.target.value || null })}>
        <option value="">All categories</option>{categories.map((m) => <option key={m.code} value={m.code}>{m.active ? m.label : `${m.label} (retired)`}</option>)}
      </select>
      <select aria-label="Show" className={cn(selectClass, "w-full sm:w-36", status !== "active" && "border-primary/60")} value={status} onChange={(e) => update({ status: e.target.value === "active" ? null : e.target.value })}>
        <option value="active">Active</option><option value="unconfirmed">Unconfirmed</option><option value="inactive">Inactive</option><option value="all">All</option>
      </select>
    </>
  );

  const toolbar = (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden />
          <Input aria-label="Search products" placeholder="Search code, description, model" className="pl-8 pr-8" value={search} onChange={(e) => setSearch(e.target.value)} />
          {search ? <button type="button" aria-label="Clear search" className="absolute right-2 top-2 rounded-sm p-0.5 text-muted-foreground hover:text-foreground" onClick={() => setSearch("")}><X className="h-4 w-4" aria-hidden /></button> : null}
        </div>
        {narrow ? <Button variant="secondary" size="sm" onClick={() => setFiltersOpen(true)}><SlidersHorizontal aria-hidden />Filters</Button> : filterSelects}
      </div>
      {anyFilter ? (
        <div className="flex items-center gap-2 text-label text-muted-foreground">
          <span>{list.data ? `${list.data.total} ${list.data.total === 1 ? "product matches" : "products match"}` : "Filtering…"}</span>
          <Button variant="ghost" size="sm" onClick={clearFilters}><X aria-hidden />Clear Filters</Button>
        </div>
      ) : null}
    </>
  );

  const empty = (
    <EmptyState icon={Boxes} title={anyFilter ? "No products match these filters" : "No products yet"}
      description={anyFilter ? "Try another search or clear the filters." : "Add the first product, or import a CSV of your Bill of Materials items."}
      action={anyFilter ? <Button variant="secondary" size="sm" onClick={clearFilters}><X aria-hidden />Clear Filters</Button> : <Button size="sm" onClick={() => setEditing("new")}><Plus aria-hidden />New Product</Button>} />
  );
  const pagination = list.data ? { page, pageSize: list.data.pageSize, total: list.data.total, noun: list.data.total === 1 ? "product" : "products", onPageChange: (p: number) => update({ page: p > 1 ? String(p) : null }) } : undefined;

  return (
    <div className="flex flex-col gap-4">
      <PageHeading
        title={list.data && !anyFilter ? `Products · ${list.data.total}` : "Products"}
        description="Every Bill of Materials item: made in house or bought in, what it costs us and what we sell it at. Costs are seen only by Admins and Super Admins."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" asChild><a href={productsExportUrl(activeEntityId ?? 0)} download><Download aria-hidden />Export CSV</a></Button>
            <Button variant="secondary" onClick={() => setImporting(true)}><Upload aria-hidden />Import CSV</Button>
            <Button onClick={() => setEditing("new")}><Plus aria-hidden />New Product</Button>
          </div>
        }
      />
      {list.isError ? <p role="alert" className="text-danger-foreground">Could not load products. {list.error instanceof ApiError ? list.error.message : ""}</p> : null}
      {currencies.length > 1 ? (
        <p className="text-label text-muted-foreground">The table shows {shown}. Open a product to see its other currencies ({currencies.slice(1).join(", ")}).</p>
      ) : null}
      {narrow ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3 shadow-subtle">{toolbar}</div>
          {list.isLoading ? <Skeleton className="h-28 w-full" /> : rows.length === 0 ? empty : (
            <RecordCardList label="Products">
              {rows.map((p) => (
                <RecordCard key={p.id} onClick={() => setEditing(p)}
                  title={<div className="min-w-0"><span className="block truncate font-medium">{p.description}</span><span className="block truncate font-mono text-label font-normal text-muted-foreground">{p.code}</span></div>}
                  badge={<SourceChip source={p.source} />}
                  fields={[["Make", p.source === "bought_in" ? [makeLabel(p.makeCode), p.model].filter(Boolean).join(" · ") : ""], [`Cost ${shown}`, amount(p.costs?.[shown])], [`Selling ${shown}`, amount(p.prices[shown])], ["Margin", <MarginText key="m" price={p.prices[shown]} cost={p.costs?.[shown]} />]]}
                />
              ))}
            </RecordCardList>
          )}
          {pagination && pagination.total > pagination.pageSize ? (
            <div className="flex items-center justify-between text-label text-muted-foreground">
              <Button variant="ghost" size="sm" disabled={page <= 1} onClick={() => pagination.onPageChange(page - 1)}>Previous</Button>
              <span role="status" aria-live="polite">Page {page} of {Math.ceil(pagination.total / pagination.pageSize)}</span>
              <Button variant="ghost" size="sm" disabled={page * pagination.pageSize >= pagination.total} onClick={() => pagination.onPageChange(page + 1)}>Next</Button>
            </div>
          ) : null}
          <Dialog open={filtersOpen} onClose={() => setFiltersOpen(false)} title="Filter Products">
            <div className="flex flex-col gap-3">{filterSelects}<div className="flex justify-end"><Button onClick={() => setFiltersOpen(false)}>Done</Button></div></div>
          </Dialog>
        </div>
      ) : (
        <DataTable label="Products" columns={columns} rows={rows} getRowId={(p) => String(p.id)} loading={list.isLoading} empty={empty} toolbar={toolbar} pagination={pagination} />
      )}
      {editing ? (
        <ProductDialog key={editing === "new" ? "new" : editing.id} product={editing === "new" ? null : editing} fields={fields.data?.fields ?? []} baseCurrency={baseCurrency}
          onClose={() => setEditing(null)} onSaved={() => { setEditing(null); void qc.invalidateQueries({ queryKey: ["catalogue-products"] }); }} />
      ) : null}
      {history ? <HistoryDialog product={history} onClose={() => setHistory(null)} /> : null}
      {importing ? <ImportDialog onClose={() => setImporting(false)} onDone={() => void qc.invalidateQueries({ queryKey: ["catalogue-products"] })} /> : null}
      {copying ? <CopyDialog product={copying} onClose={() => setCopying(null)} /> : null}
    </div>
  );
}

type MoneyRow = { currency: string; price: string; cost: string };

function moneyRows(p: Product | null, base: string): MoneyRow[] {
  const cur = new Set<string>([...(p ? [...Object.keys(p.prices), ...Object.keys(p.costs ?? {})] : []), ...(base ? [base] : [])]);
  return [...cur].sort((a, b) => (a === base ? -1 : b === base ? 1 : a.localeCompare(b))).map((c) => ({ currency: c, price: p?.prices[c] !== undefined ? String(p.prices[c]) : "", cost: p?.costs?.[c] !== undefined ? String(p.costs[c]) : "" }));
}

const AMOUNT = /^\d+(\.\d{1,2})?$/;

function ProductDialog({ product, fields, baseCurrency, onClose, onSaved }: { product: Product | null; fields: ProductFieldDefinition[]; baseCurrency: string; onClose: () => void; onSaved: () => void }) {
  const { activeEntityId } = useSession();
  const [f, setF] = useState({
    code: product?.code ?? "", description: product?.description ?? "", material: product?.material ?? "", hsnCode: product?.hsnCode ?? "", unit: product?.unit ?? "pcs",
    source: product?.source ?? ("in_house" as ProductSource), makeCode: product?.makeCode ?? "", model: product?.model ?? "", category: product?.category ?? "", assembly: product?.assembly ?? "",
    confirmed: product?.confirmed ?? false,
  });
  const [money, setMoney] = useState<MoneyRow[]>(() => moneyRows(product, baseCurrency));
  const [custom, setCustom] = useState<Record<string, ProductCustomValue | "">>(() => ({ ...(product?.customValues ?? {}) }));
  const [newCurrency, setNewCurrency] = useState("");
  const [error, setError] = useState<{ field?: string; message: string } | null>(null);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const active = fields.filter((x) => x.active);
  const retired = fields.filter((x) => !x.active && product?.customValues[x.key] !== undefined);

  const save = useMutation({
    mutationFn: () => {
      const prices: Record<string, number> = {};
      const costs: Record<string, number> = {};
      for (const m of money) {
        if (m.price.trim()) prices[m.currency] = Number(m.price);
        if (m.cost.trim()) costs[m.currency] = Number(m.cost);
      }
      const customValues: Record<string, ProductCustomValue | null> = {};
      for (const d of active) {
        const v = custom[d.key];
        customValues[d.key] = v === "" || v === undefined ? null : d.type === "number" ? Number(v) : v;
      }
      const body: ProductInput = { ...f, prices, costs, customValues, makeCode: f.source === "bought_in" ? f.makeCode : "", model: f.source === "bought_in" ? f.model : "" };
      return product ? updateProduct(activeEntityId!, product.id, body) : createProduct(activeEntityId!, body);
    },
    onSuccess: () => { notify.success(product ? "Product saved" : "Product added"); onSaved(); },
    onError: (e) => setError({ field: e instanceof ApiError ? e.field : undefined, message: e instanceof ApiError ? e.message : "Could not save the product." }),
  });

  const badMoney = money.find((m) => (m.price.trim() && !AMOUNT.test(m.price.trim())) || (m.cost.trim() && !AMOUNT.test(m.cost.trim())));
  const missingRequired = active.find((d) => d.required && d.type !== "yes_no" && (custom[d.key] === undefined || custom[d.key] === ""));
  const canSave = f.code.trim() && f.description.trim() && !badMoney && !missingRequired && (f.source === "in_house" || f.makeCode);
  const err = (field: string) => (error?.field === field ? error.message : undefined);

  return (
    <Dialog open onClose={onClose} size="lg" title={product ? `Edit ${product.code}` : "New Product"}
      description="Costs are internal: only Admins and Super Admins see them, and they never print on a quotation."
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="flex items-center gap-2 text-table">
            <input type="checkbox" className="size-4 accent-[var(--color-primary)]" checked={f.confirmed} onChange={(e) => set("confirmed", e.target.checked)} />
            <BadgeCheck className="size-4 text-success-foreground" aria-hidden />Confirmed (ready to quote)
          </label>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose}><X aria-hidden />Cancel</Button>
            <Button disabled={!canSave || save.isPending} onClick={() => { setError(null); save.mutate(); }}><CheckCircle2 aria-hidden />{save.isPending ? "Saving…" : "Save Product"}</Button>
          </div>
        </div>
      }>
      <div className="flex flex-col gap-5">
        {error && !error.field ? <p role="alert" className="text-table text-danger-foreground">{error.message}</p> : null}
        <section className="grid gap-3 sm:grid-cols-2">
          <Field label="Code" htmlFor="p-code" error={err("code")}><Input id="p-code" value={f.code} maxLength={64} onChange={(e) => set("code", e.target.value)} /></Field>
          <Field label="Unit" htmlFor="p-unit" error={err("unit")}><Input id="p-unit" value={f.unit} maxLength={32} onChange={(e) => set("unit", e.target.value)} /></Field>
          <div className="sm:col-span-2"><Field label="Description" htmlFor="p-desc" error={err("description")}><Input id="p-desc" value={f.description} maxLength={500} onChange={(e) => set("description", e.target.value)} /></Field></div>
          <MasterSelect id="p-cat" label="Category" category="productCategory" value={f.category} onChange={(v) => set("category", v)} error={err("category")} />
          <Field label="Assembly" htmlFor="p-asm" error={err("assembly")}><Input id="p-asm" value={f.assembly} maxLength={120} placeholder="e.g. Extruder, Gearbox, Panel" onChange={(e) => set("assembly", e.target.value)} /></Field>
          <Field label="Material" htmlFor="p-mat"><Input id="p-mat" value={f.material} maxLength={255} onChange={(e) => set("material", e.target.value)} /></Field>
          <Field label="HSN / SAC" htmlFor="p-hsn"><Input id="p-hsn" value={f.hsnCode} maxLength={64} onChange={(e) => set("hsnCode", e.target.value)} /></Field>
        </section>

        <section className="flex flex-col gap-3">
          <h3 className="text-table font-semibold">Source</h3>
          <div role="radiogroup" aria-label="Source" className="grid gap-2 sm:grid-cols-2">
            {([["in_house", Factory, "Made in house", "Built by Testron"], ["bought_in", Truck, "Bought in", "Procured from a supplier: record the make and model"]] as const).map(([value, Icon, title, note]) => (
              <button key={value} type="button" role="radio" aria-checked={f.source === value} onClick={() => set("source", value)}
                className={cn("flex items-start gap-3 rounded-lg border p-3 text-left transition-colors", f.source === value ? "border-primary bg-primary/5" : "border-border hover:bg-accent/40")}>
                <Icon className="mt-0.5 size-5 text-brand-foreground" aria-hidden />
                <span><span className="block text-table font-medium">{title}</span><span className="block text-label text-muted-foreground">{note}</span></span>
              </button>
            ))}
          </div>
          {f.source === "bought_in" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <MasterSelect id="p-make" label="Make" category="make" value={f.makeCode} onChange={(v) => set("makeCode", v)} error={err("makeCode") ?? (!f.makeCode ? "Choose the make (add makes under Masters → Makes)." : undefined)} emptyLabel="Choose a make" />
              <Field label="Model" htmlFor="p-model" error={err("model")}><Input id="p-model" value={f.model} maxLength={200} placeholder="Supplier's model or part number" onChange={(e) => set("model", e.target.value)} /></Field>
            </div>
          ) : null}
        </section>

        <section className="flex flex-col gap-2">
          <h3 className="text-table font-semibold">Cost and selling rate</h3>
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full text-table">
              <thead className="bg-muted/40 text-label text-muted-foreground"><tr><th className="px-3 py-2 text-left">Currency</th><th className="px-3 py-2 text-right">Cost to us</th><th className="px-3 py-2 text-right">Selling rate</th><th className="px-3 py-2 text-right">Margin</th><th className="w-10" /></tr></thead>
              <tbody>
                {money.map((m, i) => {
                  const upd = (k: "price" | "cost", v: string) => setMoney((rows) => rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
                  const bad = (v: string) => v.trim() !== "" && !AMOUNT.test(v.trim());
                  return (
                    <tr key={m.currency} className="border-t border-border">
                      <td className="px-3 py-2 font-medium">{m.currency}</td>
                      <td className="px-3 py-1.5"><Input aria-label={`Cost in ${m.currency}`} inputMode="decimal" className={cn("text-right tabular-nums", bad(m.cost) && "border-danger-border")} value={m.cost} onChange={(e) => upd("cost", e.target.value)} /></td>
                      <td className="px-3 py-1.5"><Input aria-label={`Selling rate in ${m.currency}`} inputMode="decimal" className={cn("text-right tabular-nums", bad(m.price) && "border-danger-border")} value={m.price} onChange={(e) => upd("price", e.target.value)} /></td>
                      <td className="px-3 py-2 text-right"><MarginText price={AMOUNT.test(m.price.trim()) ? Number(m.price) : undefined} cost={AMOUNT.test(m.cost.trim()) ? Number(m.cost) : undefined} /></td>
                      <td className="px-1">{m.currency !== baseCurrency ? <Button size="sm" variant="ghost" className="px-2" aria-label={`Remove ${m.currency}`} onClick={() => setMoney((rows) => rows.filter((_, j) => j !== i))}><Trash2 aria-hidden /></Button> : null}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex items-end gap-2">
            <Field label="Add a currency" htmlFor="p-cur"><Input id="p-cur" className="w-28 uppercase" maxLength={3} placeholder="USD" value={newCurrency} onChange={(e) => setNewCurrency(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))} /></Field>
            <Button variant="secondary" size="sm" disabled={newCurrency.length !== 3 || money.some((m) => m.currency === newCurrency)} onClick={() => { setMoney((r) => [...r, { currency: newCurrency, price: "", cost: "" }]); setNewCurrency(""); }}><Plus aria-hidden />Add</Button>
          </div>
          {badMoney ? <p role="alert" className="text-label text-danger-foreground">Amounts are numbers with up to 2 decimals, e.g. 1250 or 99.50.</p> : null}
          <p className="text-label text-muted-foreground">Costs are never converted between currencies: a quotation in a currency with no cost here counts this item as cost unknown.</p>
        </section>

        {active.length || retired.length ? (
          <section className="flex flex-col gap-3">
            <h3 className="text-table font-semibold">More details</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {active.map((d) => <CustomField key={d.key} def={d} value={custom[d.key]} error={err(`customValues.${d.key}`)} onChange={(v) => setCustom((c) => ({ ...c, [d.key]: v }))} />)}
              {retired.map((d) => (
                <Field key={d.key} label={`${d.label} (removed field)`} htmlFor={`cf-${d.key}`}><Input id={`cf-${d.key}`} disabled value={String(product?.customValues[d.key] ?? "")} /></Field>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </Dialog>
  );
}

function CustomField({ def, value, error, onChange }: { def: ProductFieldDefinition; value: ProductCustomValue | "" | undefined; error?: string; onChange: (v: ProductCustomValue | "") => void }) {
  const id = `cf-${def.key}`;
  const label = `${def.label}${def.required ? " *" : ""}`;
  if (def.type === "yes_no") {
    return (
      <label className="flex items-center gap-2 self-end pb-2 text-table">
        <input type="checkbox" className="size-4 accent-[var(--color-primary)]" checked={value === true} onChange={(e) => onChange(e.target.checked)} />{def.label}
      </label>
    );
  }
  if (def.type === "dropdown") {
    const stored = typeof value === "string" && value && !def.options.includes(value) ? value : null;
    return (
      <Field label={label} htmlFor={id} error={error}>
        <select id={id} className={selectClass} value={typeof value === "string" ? value : ""} onChange={(e) => onChange(e.target.value)}>
          <option value="">Not set</option>
          {stored ? <option value={stored}>{stored} (retired)</option> : null}
          {def.options.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      </Field>
    );
  }
  return (
    <Field label={label} htmlFor={id} error={error}>
      <Input id={id} inputMode={def.type === "number" ? "decimal" : undefined} value={value === undefined || typeof value === "boolean" ? "" : String(value)} maxLength={500} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}

function moneyLine(m: Record<string, number>) {
  const keys = Object.keys(m).sort();
  return keys.length ? keys.map((k) => `${amount(m[k])} ${k}`).join(", ") : "—";
}

function HistoryDialog({ product, onClose }: { product: Product; onClose: () => void }) {
  const { activeEntityId } = useSession();
  const history = useQuery({ queryKey: ["product-history", activeEntityId, product.id], queryFn: ({ signal }) => fetchProductHistory(activeEntityId!, product.id, signal) });
  return (
    <Dialog open onClose={onClose} size="md" title={`Cost history · ${product.code}`} description="Every change to the cost or the selling rate, newest first. This history cannot be edited.">
      {history.isLoading ? <Skeleton className="h-24 w-full" /> : !history.data?.history.length ? (
        <EmptyState icon={History} title="No changes yet" description="Changes to the cost or selling rate appear here." />
      ) : (
        <ol className="flex flex-col gap-3">
          {history.data.history.map((h, i) => (
            <li key={i} className="rounded-md border border-border p-3 text-table">
              <p className="flex items-center gap-2 text-label text-muted-foreground"><History className="size-3.5" aria-hidden />{new Date(h.at).toLocaleString()} · {h.by}</p>
              <p className="mt-1"><span className="text-muted-foreground">Cost:</span> {moneyLine(h.costsBefore)} → <span className="font-medium">{moneyLine(h.costsAfter)}</span></p>
              <p><span className="text-muted-foreground">Selling:</span> {moneyLine(h.pricesBefore)} → <span className="font-medium">{moneyLine(h.pricesAfter)}</span></p>
            </li>
          ))}
        </ol>
      )}
    </Dialog>
  );
}

function ImportDialog({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { activeEntityId } = useSession();
  const [csv, setCsv] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [preview, setPreview] = useState<ProductImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const run = useMutation({
    mutationFn: (apply: boolean) => importProducts(activeEntityId!, csv ?? "", apply),
    onSuccess: (r, apply) => {
      setPreview(r);
      if (apply && r.applied) {
        notify.success(`Imported: ${r.rows.filter((x) => x.action === "create").length} added, ${r.rows.filter((x) => x.action === "update").length} updated`);
        onDone();
        onClose();
      }
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : "Could not read the file."),
  });
  const counts = preview ? { create: preview.rows.filter((r) => r.action === "create" && !r.errors.length).length, update: preview.rows.filter((r) => r.action === "update" && !r.errors.length).length, same: preview.rows.filter((r) => r.action === "unchanged").length } : null;
  return (
    <Dialog open onClose={onClose} size="lg" title="Import Products from CSV"
      description="Export first to get the columns. Rows are matched on code: new codes are added, existing ones updated. Nothing is saved if any row has an error."
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}><X aria-hidden />Cancel</Button>
          {preview && !preview.failed ? <Button disabled={run.isPending} onClick={() => { setError(null); run.mutate(true); }}><CheckCircle2 aria-hidden />Import {counts ? counts.create + counts.update : 0} Products</Button> : null}
        </div>
      }>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <Label htmlFor="csv-file" className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-table hover:bg-accent/40"><FileUp className="size-4" aria-hidden />Choose CSV file</Label>
          <input id="csv-file" type="file" accept=".csv,text/csv" className="sr-only" onChange={async (e) => {
            const file = e.target.files?.[0];
            setPreview(null);
            setError(null);
            if (!file) return;
            if (file.size > 850_000) { setError("The file is too large: import at most 2,000 products at a time."); return; }
            setFileName(file.name);
            const text = await file.text();
            setCsv(text);
            run.mutate(false);
          }} />
          {fileName ? <span className="text-table text-muted-foreground">{fileName}</span> : null}
        </div>
        {error ? <p role="alert" className="text-table text-danger-foreground">{error}</p> : null}
        {run.isPending ? <Skeleton className="h-20 w-full" /> : null}
        {preview && counts ? (
          <>
            <div className="flex flex-wrap gap-2 text-table">
              <StatusBadge tone="success">{counts.create} new</StatusBadge>
              <StatusBadge tone="info">{counts.update} updated</StatusBadge>
              <StatusBadge tone="neutral">{counts.same} unchanged</StatusBadge>
              {preview.failed ? <StatusBadge tone="danger">{preview.failed} with errors</StatusBadge> : null}
            </div>
            {preview.failed ? (
              <div className="rounded-md border border-danger-border/40 bg-danger-surface p-3">
                <p className="flex items-center gap-2 text-table font-medium text-danger-foreground"><AlertTriangle className="size-4" aria-hidden />Fix these rows and choose the file again</p>
                <ul className="mt-2 max-h-60 list-inside list-disc overflow-y-auto text-label text-danger-foreground">
                  {preview.rows.filter((r) => r.errors.length).map((r) => <li key={r.row}>Row {r.row}{r.code ? ` (${r.code})` : ""}: {r.errors.join(" ")}</li>)}
                </ul>
              </div>
            ) : <p className="flex items-center gap-2 text-table text-success-foreground"><CheckCircle2 className="size-4" aria-hidden />Every row is valid.</p>}
          </>
        ) : null}
      </div>
    </Dialog>
  );
}

function CopyDialog({ product, onClose }: { product: Product; onClose: () => void }) {
  const { activeEntityId, entities } = useSession();
  const others = entities.filter((e) => e.id !== activeEntityId);
  const [target, setTarget] = useState(others[0]?.id ?? 0);
  const copy = useMutation({
    mutationFn: () => copyProduct(activeEntityId!, product.id, target),
    onSuccess: () => { notify.success(`${product.code} copied to ${others.find((e) => e.id === target)?.name ?? "the other entity"} (Unconfirmed there)`); onClose(); },
    onError: (e) => notify.error(e instanceof ApiError ? e.message : "Could not copy the product."),
  });
  return (
    <Dialog open onClose={onClose} title={`Copy ${product.code}`} description="Copies the product with its costs, rates, make and model. It starts Unconfirmed in the other entity; fields that entity doesn't have are left out."
      footer={<div className="flex justify-end gap-2"><Button variant="ghost" onClick={onClose}><X aria-hidden />Cancel</Button><Button disabled={!target || copy.isPending} onClick={() => copy.mutate()}><Copy aria-hidden />Copy</Button></div>}>
      <Field label="Copy to" htmlFor="copy-target">
        <select id="copy-target" className={selectClass} value={target} onChange={(e) => setTarget(Number(e.target.value))}>
          {others.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </select>
      </Field>
    </Dialog>
  );
}

export function UnconfirmedChip({ children }: { children?: ReactNode }) {
  return <span className="inline-flex items-center gap-1 rounded-full border border-warning-border/30 bg-warning-surface px-2 py-0.5 text-label font-label text-warning-foreground"><CircleDashed className="size-3.5" aria-hidden />{children ?? "Unconfirmed"}</span>;
}

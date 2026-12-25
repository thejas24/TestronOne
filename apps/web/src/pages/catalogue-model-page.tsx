import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDown, ArrowLeft, ArrowRightLeft, ArrowUp, BadgeCheck, CheckCircle2, CircleDashed, ClipboardList, Copy, Factory, FileText, History, ListChecks, PackagePlus, Plus,
  Power, Save, Trash2, Truck, X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import type { Product } from "@testron/shared";
import { lineAmountMinor } from "@testron/shared/quotation";
import { ApiError } from "@/api/errors";
import {
  copyMachineModel, fetchMachineModel, fetchModelHistory, lineInputOf, minorText, updateMachineModel, type MachineModelView, type ModelLineInput, type ModelLineProductView,
} from "@/api/machine-models";
import { entityCurrency } from "@/api/products";
import { CATALOGUE_MODELS_ITEM } from "@/app/nav-config";
import { Field, useMasterLabel, useMasterValues } from "@/components/company-fields";
import { ProductPicker } from "@/components/quote/catalogue-bits";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import { useSession } from "@/context/session-context";
import { cn } from "@/lib/cn";
import { notify } from "@/lib/notify";
import { IndustryPicker } from "./catalogue-models-page";

/**
 * SPEC-0012-ADD-003: one machine model (Admin and Super Admin): its Bill of Materials (products or
 * free text, groups, quantities, optional lines), the specification printed on the quotation, and
 * its history. Saving raises the version; open quotations keep the version they loaded and are
 * offered "Reapply". A content change sends the model back to Unconfirmed until it is confirmed.
 */

type EditLine = ModelLineInput & { uid: string; product: ModelLineProductView | null };
type Draft = { code: string; name: string; description: string; industryCodes: string[]; summary: string; spec: string; confirmed: boolean; lines: EditLine[] };

let seq = 0;
const uid = () => `l${++seq}`;
const draftOf = (m: MachineModelView): Draft => ({
  code: m.code, name: m.name, description: m.description, industryCodes: m.industryCodes, summary: m.summary, spec: m.spec, confirmed: m.confirmed,
  lines: m.lines.map((l) => ({ ...lineInputOf(l), uid: uid(), product: l.product })),
});
const QTY = /^\d+(\.\d{1,3})?$/;
type Tab = "bom" | "spec" | "history";

export function CatalogueModelPage() {
  const { modelId } = useParams();
  const id = Number(modelId);
  const { activeEntityId, entities } = useSession();
  const entityId = activeEntityId ?? 0;
  const model = useQuery({ queryKey: ["machine-model", entityId, id], queryFn: ({ signal }) => fetchMachineModel(entityId, id, signal), enabled: entityId > 0 && Number.isInteger(id) });
  const currency = entityCurrency(entities.find((e) => e.id === entityId)?.code);
  if (model.isLoading) return <Skeleton className="h-64 w-full" />;
  if (!model.data) {
    return (
      <div className="flex flex-col gap-3">
        <p role="alert" className="text-danger-foreground">{model.error instanceof ApiError ? model.error.message : "Machine model not found."}</p>
        <Link to={CATALOGUE_MODELS_ITEM.path} className="inline-flex items-center gap-1 text-primary"><ArrowLeft className="size-4" aria-hidden />Machine Models</Link>
      </div>
    );
  }
  return <ModelEditor key={`${model.data.model.id}-${model.data.model.version}`} entityId={entityId} model={model.data.model} currency={currency} />;
}

function ModelEditor({ entityId, model, currency }: { entityId: number; model: MachineModelView; currency: string }) {
  const qc = useQueryClient();
  const { user, entities } = useSession();
  const [d, setD] = useState<Draft>(() => draftOf(model));
  const [tab, setTab] = useState<Tab>("bom");
  const [error, setError] = useState<{ field?: string; message: string } | null>(null);
  const [picking, setPicking] = useState(false);
  const [copying, setCopying] = useState<"new" | "entity" | null>(null);
  const industries = useMasterValues("industry") ?? [];
  const industryLabel = useMasterLabel("industry");
  const makeLabel = useMasterLabel("make");
  const initial = useMemo(() => JSON.stringify(draftOf(model), (k, v) => (k === "uid" ? undefined : v)), [model]);
  const dirty = JSON.stringify(d, (k, v) => (k === "uid" ? undefined : v)) !== initial;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const refresh = async () => {
    await qc.invalidateQueries({ queryKey: ["machine-models", entityId] });
    await qc.invalidateQueries({ queryKey: ["machine-model", entityId, model.id] });
  };
  const save = useMutation({
    mutationFn: (extra: { active?: boolean } = {}) =>
      updateMachineModel(entityId, model.id, {
        version: model.version, code: d.code, name: d.name, description: d.description, industryCodes: d.industryCodes, summary: d.summary, spec: d.spec, confirmed: d.confirmed,
        lines: d.lines.map(({ uid: _u, product: _p, ...l }) => l), ...extra,
      }),
    onSuccess: async (_r, extra) => {
      notify.success(extra.active === false ? "Model deactivated." : extra.active === true ? "Model reactivated." : "Model saved.");
      await refresh();
    },
    onError: (e) => setError({ field: e instanceof ApiError ? e.field : undefined, message: e instanceof ApiError ? e.message : "Could not save the model." }),
  });

  const setLine = (i: number, patch: Partial<EditLine>) => setD((x) => ({ ...x, lines: x.lines.map((l, j) => (j === i ? { ...l, ...patch } : l)) }));
  const move = (i: number, by: number) => setD((x) => {
    const lines = [...x.lines];
    const j = i + by;
    if (j < 0 || j >= lines.length) return x;
    [lines[i], lines[j]] = [lines[j]!, lines[i]!];
    return { ...x, lines };
  });
  const lastGroup = d.lines.at(-1)?.grp ?? "";
  const addProduct = (p: Product) => {
    const product: ModelLineProductView = { id: p.id, code: p.code, description: p.description, source: p.source, make: makeLabel(p.makeCode), model: p.model, assembly: p.assembly, active: p.active, confirmed: p.confirmed, costs: p.costs, prices: p.prices };
    setD((x) => ({ ...x, lines: [...x.lines, { uid: uid(), grp: p.assembly || lastGroup, productId: p.id, item: p.description, spec: [p.material].filter(Boolean).join(", "), qty: "1", unit: p.unit || "no.", optional: false, note: "", product }] }));
    notify.success(`${p.code} added to the BOM.`);
  };

  const figures = useMemo(() => {
    let cost = 0, price = 0, unknown = 0;
    for (const l of d.lines) {
      if (l.optional) continue;
      const c = l.product?.costs?.[currency], p = l.product?.prices?.[currency];
      if (c == null || p == null || !QTY.test(l.qty)) { unknown++; continue; }
      cost += lineAmountMinor(l.qty, String(c));
      price += lineAmountMinor(l.qty, String(p));
    }
    return { cost, price, margin: price - cost, pct: price > 0 ? Math.round(((price - cost) / price) * 1000) / 10 : null, unknown };
  }, [d.lines, currency]);

  const badLine = d.lines.findIndex((l) => !l.item.trim() || !QTY.test(l.qty) || !l.unit.trim());
  const canSave = dirty && d.code.trim() && d.name.trim() && badLine < 0 && !save.isPending;
  const err = (field: string) => (error?.field === field ? error.message : undefined);
  const groups = [...new Set(d.lines.map((l) => l.grp))];
  const other = entities.find((e) => e.id !== entityId);

  return (
    <div className="flex flex-col gap-4">
      <Link to={CATALOGUE_MODELS_ITEM.path} className="inline-flex w-fit items-center gap-1 text-table text-primary"><ArrowLeft className="size-4" aria-hidden />Machine Models</Link>
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-200 pb-3">
        <div className="min-w-0">
          <h1 className="flex flex-wrap items-center gap-2 text-base font-semibold text-neutral-800">
            {model.name}
            {model.confirmed ? <StatusBadge tone="success"><CheckCircle2 className="size-3" aria-hidden />Confirmed</StatusBadge> : <StatusBadge tone="warning"><CircleDashed className="size-3" aria-hidden />Unconfirmed</StatusBadge>}
            {!model.active ? <StatusBadge tone="neutral">Inactive</StatusBadge> : null}
          </h1>
          <p className="mt-0.5 text-sm text-neutral-600">
            <span className="font-mono">{model.code}</span> · version {model.version} · {model.industryCodes.length ? model.industryCodes.map(industryLabel).join(", ") : "No industry set"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" disabled={dirty} title={dirty ? "Save first" : undefined} onClick={() => setCopying("new")}><Copy aria-hidden />Save as New Model</Button>
          {user?.role === "super_admin" && other ? <Button variant="secondary" disabled={dirty} onClick={() => setCopying("entity")}><ArrowRightLeft aria-hidden />Copy to {other.name.split(" (")[0]}</Button> : null}
          <Button variant="secondary" disabled={dirty || save.isPending} onClick={() => { if (window.confirm(model.active ? "Deactivate this model? It can no longer be chosen in new quotations; quotations that use it keep it." : "Reactivate this model?")) save.mutate({ active: !model.active }); }}>
            <Power aria-hidden />{model.active ? "Deactivate" : "Reactivate"}
          </Button>
        </div>
      </header>

      {error && !error.field ? <p role="alert" className="text-table text-danger-foreground">{error.message}</p> : null}
      {error?.field?.startsWith("lines.") ? <p role="alert" className="text-table text-danger-foreground">BOM line {Number(error.field.split(".")[1]) + 1}: {error.message}</p> : null}

      <div role="tablist" aria-label="Model sections" className="flex gap-1 overflow-x-auto border-b border-border">
        {([["bom", "Bill of Materials", ListChecks], ["spec", "Details & Specification", FileText], ["history", "History", History]] as const).map(([t, label, Icon]) => (
          <button key={t} type="button" role="tab" id={`tab-${t}`} aria-selected={tab === t} aria-controls={`panel-${t}`} onClick={() => setTab(t)}
            className={cn("-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-2 text-table font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", tab === t ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>
            <Icon className="size-4" aria-hidden />{label}{t === "bom" ? <span className="rounded-full bg-accent px-1.5 text-label">{d.lines.length}</span> : null}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="flex flex-col gap-4">
        {tab === "bom" ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-label text-muted-foreground">Optional lines start unticked in a quotation. Lines are grouped by their group, in this order.</p>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => setD((x) => ({ ...x, lines: [...x.lines, { uid: uid(), grp: lastGroup, productId: null, item: "", spec: "", qty: "1", unit: "no.", optional: false, note: "", product: null }] }))}><Plus aria-hidden />Free-text Line</Button>
                <Button onClick={() => setPicking(true)}><PackagePlus aria-hidden />Add Product</Button>
              </div>
            </div>
            {!d.lines.length ? (
              <p className="rounded-lg border border-dashed border-border p-6 text-center text-table text-muted-foreground"><ClipboardList className="mx-auto mb-2 size-6" aria-hidden />No BOM lines yet. Add products from the catalogue.</p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-left text-table" aria-label="Bill of Materials">
                  <thead className="bg-muted/50 text-label font-label text-muted-foreground">
                    <tr><th className="px-2 py-2">#</th><th className="px-2 py-2">Group</th><th className="px-2 py-2">Item and product</th><th className="px-2 py-2">Specification</th><th className="px-2 py-2">Qty</th><th className="px-2 py-2">Unit</th><th className="px-2 py-2">Optional</th>{model.standard ? <th className="px-2 py-2 text-right">Cost {currency}</th> : null}<th className="px-2 py-2"><span className="sr-only">Actions</span></th></tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {d.lines.map((l, i) => {
                      const Icon = l.product?.source === "bought_in" ? Truck : Factory;
                      const unitCost = l.product?.costs?.[currency];
                      return (
                        <tr key={l.uid} className={cn(l.optional && "bg-muted/30")}>
                          <td className="px-2 py-1.5 text-muted-foreground">{i + 1}</td>
                          <td className="px-2 py-1.5"><Input aria-label={`Group of line ${i + 1}`} className="h-8 min-w-28" list="model-groups" value={l.grp} maxLength={120} onChange={(e) => setLine(i, { grp: e.target.value })} /></td>
                          <td className="px-2 py-1.5">
                            <Input aria-label={`Item of line ${i + 1}`} className="h-8 min-w-44" value={l.item} maxLength={300} onChange={(e) => setLine(i, { item: e.target.value })} />
                            {l.product ? (
                              <p className="mt-1 flex items-center gap-1 text-label text-muted-foreground">
                                <Icon className={cn("size-3.5", l.product.source === "bought_in" ? "text-info-foreground" : "text-success-foreground")} aria-hidden />
                                {[l.product.code, l.product.source === "bought_in" ? [l.product.make, l.product.model].filter(Boolean).join(" ") : "In house"].join(" · ")}
                                {!l.product.confirmed ? <span className="text-warning-foreground">· Unconfirmed</span> : null}
                                {!l.product.active ? <span className="text-danger-foreground">· Deactivated</span> : null}
                                <button type="button" className="ml-1 text-primary underline-offset-2 hover:underline" onClick={() => setLine(i, { productId: null, product: null })}>Unlink</button>
                              </p>
                            ) : <p className="mt-1 text-label text-muted-foreground">Free text: no product, no cost</p>}
                          </td>
                          <td className="px-2 py-1.5"><Input aria-label={`Specification of line ${i + 1}`} className="h-8 min-w-40" value={l.spec} maxLength={1000} onChange={(e) => setLine(i, { spec: e.target.value })} /></td>
                          <td className="px-2 py-1.5"><Input aria-label={`Quantity of line ${i + 1}`} aria-invalid={!QTY.test(l.qty)} className="h-8 w-20" inputMode="decimal" value={l.qty} onChange={(e) => setLine(i, { qty: e.target.value })} /></td>
                          <td className="px-2 py-1.5"><Input aria-label={`Unit of line ${i + 1}`} className="h-8 w-20" value={l.unit} maxLength={32} onChange={(e) => setLine(i, { unit: e.target.value })} /></td>
                          <td className="px-2 py-1.5 text-center"><input type="checkbox" aria-label={`Line ${i + 1} is optional`} className="size-4 accent-[var(--color-primary)]" checked={l.optional} onChange={(e) => setLine(i, { optional: e.target.checked })} /></td>
                          {model.standard ? <td className="px-2 py-1.5 text-right tabular-nums">{unitCost == null || !QTY.test(l.qty) ? <span className="text-warning-foreground">—</span> : minorText(lineAmountMinor(l.qty, String(unitCost)), "").trim()}</td> : null}
                          <td className="whitespace-nowrap px-2 py-1.5">
                            <Button variant="ghost" size="sm" className="px-2" aria-label={`Move line ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp aria-hidden /></Button>
                            <Button variant="ghost" size="sm" className="px-2" aria-label={`Move line ${i + 1} down`} disabled={i === d.lines.length - 1} onClick={() => move(i, 1)}><ArrowDown aria-hidden /></Button>
                            <Button variant="ghost" size="sm" className="px-2" aria-label={`Remove line ${i + 1}`} onClick={() => setD((x) => ({ ...x, lines: x.lines.filter((_, j) => j !== i) }))}><Trash2 aria-hidden /></Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <datalist id="model-groups">{groups.filter(Boolean).map((g) => <option key={g} value={g} />)}</datalist>
              </div>
            )}
            {model.standard && currency ? (
              <dl className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-card p-3 text-table sm:grid-cols-4" aria-label="Standard cost and margin">
                <div><dt className="text-label text-muted-foreground">Standard cost</dt><dd className="tabular-nums font-medium">{minorText(figures.cost, currency)}</dd></div>
                <div><dt className="text-label text-muted-foreground">Selling value</dt><dd className="tabular-nums font-medium">{minorText(figures.price, currency)}</dd></div>
                <div><dt className="text-label text-muted-foreground">Margin</dt><dd className={cn("tabular-nums font-medium", figures.margin < 0 ? "text-danger-foreground" : "text-success-foreground")}>{minorText(figures.margin, currency)}</dd></div>
                <div><dt className="text-label text-muted-foreground">Margin %</dt><dd className={cn("tabular-nums font-medium", figures.margin < 0 ? "text-danger-foreground" : "text-success-foreground")}>{figures.pct === null ? "—" : `${figures.pct.toFixed(1)}%`}</dd></div>
                {figures.unknown ? <p className="col-span-full text-label text-warning-foreground">{figures.unknown} {figures.unknown === 1 ? "line is" : "lines are"} left out: no product, or no {currency} cost or rate.</p> : null}
                <p className="col-span-full text-label text-muted-foreground">Optional lines are left out. Internal: never printed.</p>
              </dl>
            ) : null}
          </>
        ) : tab === "spec" ? (
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="flex flex-col gap-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Code" htmlFor="mm-code" error={err("code")}><Input id="mm-code" value={d.code} maxLength={64} onChange={(e) => setD({ ...d, code: e.target.value })} /></Field>
                <Field label="Name (printed on the quotation)" htmlFor="mm-name" error={err("name")}><Input id="mm-name" value={d.name} maxLength={200} onChange={(e) => setD({ ...d, name: e.target.value })} /></Field>
              </div>
              <Field label="Description" htmlFor="mm-desc"><Input id="mm-desc" value={d.description} maxLength={1000} onChange={(e) => setD({ ...d, description: e.target.value })} /></Field>
              <IndustryPicker values={d.industryCodes} options={industries} onChange={(industryCodes) => setD({ ...d, industryCodes })} error={err("industryCodes")} />
            </div>
            <div className="flex flex-col gap-3">
              <Field label="Summary row (one “Label: value” per line)" htmlFor="mm-sum"><textarea id="mm-sum" rows={4} maxLength={2000} className="rounded-md border border-input bg-background p-2 text-table" value={d.summary} onChange={(e) => setD({ ...d, summary: e.target.value })} /></Field>
              <Field label="Specification sheet (one “Label: value” per line)" htmlFor="mm-spec"><textarea id="mm-spec" rows={10} maxLength={8000} className="rounded-md border border-input bg-background p-2 text-table" value={d.spec} onChange={(e) => setD({ ...d, spec: e.target.value })} /></Field>
            </div>
          </div>
        ) : (
          <ModelHistory entityId={entityId} modelId={model.id} />
        )}
      </div>

      {tab !== "history" ? (
        <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card/95 p-3 shadow-subtle backdrop-blur">
          <label className="flex items-center gap-2 text-table">
            <input type="checkbox" className="size-4 accent-[var(--color-primary)]" checked={d.confirmed} onChange={(e) => setD({ ...d, confirmed: e.target.checked })} />
            <BadgeCheck className="size-4 text-success-foreground" aria-hidden />Confirmed (ready to quote)
          </label>
          <div className="flex items-center gap-2">
            {badLine >= 0 ? <span className="text-label text-danger-foreground">Line {badLine + 1} needs an item, a number quantity and a unit.</span> : dirty ? <span className="text-label text-warning-foreground">Unsaved changes</span> : null}
            {dirty ? <Button variant="ghost" onClick={() => { setD(draftOf(model)); setError(null); }}><X aria-hidden />Discard</Button> : null}
            <Button disabled={!canSave} onClick={() => { setError(null); save.mutate({}); }}><Save aria-hidden />{save.isPending ? "Saving…" : "Save Model"}</Button>
          </div>
        </div>
      ) : null}

      {picking ? (
        <Dialog open onClose={() => setPicking(false)} size="lg" title="Add Products to the BOM" description="Each product you add becomes a BOM line; set its group, quantity and specification in the table.">
          <ProductPicker entityId={entityId} currency={currency} actionLabel="Add" picked={d.lines.map((l) => l.productId).filter((x): x is number => x != null)} onPick={addProduct} />
        </Dialog>
      ) : null}
      {copying ? <CopyModelDialog entityId={entityId} model={model} mode={copying} targetEntityId={other?.id} onClose={() => setCopying(null)} /> : null}
    </div>
  );
}

function CopyModelDialog({ entityId, model, mode, targetEntityId, onClose }: { entityId: number; model: MachineModelView; mode: "new" | "entity"; targetEntityId?: number; onClose: () => void }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [code, setCode] = useState(`${model.code}-2`);
  const [name, setName] = useState(`${model.name} (variant)`);
  const [error, setError] = useState<string | null>(null);
  const copy = useMutation({
    mutationFn: () => copyMachineModel(entityId, model.id, mode === "new" ? { code, name } : { targetEntityId: targetEntityId ?? 0 }),
    onSuccess: async ({ model: created }) => {
      await qc.invalidateQueries({ queryKey: ["machine-models"] });
      if (mode === "new") {
        notify.success("Saved as a new model.");
        navigate(`${CATALOGUE_MODELS_ITEM.path}/${created.id}`);
      } else {
        notify.success("Copied to the other entity, Unconfirmed. Lines whose product code is missing there became free text.");
        onClose();
      }
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : "Could not copy the model."),
  });
  return (
    <Dialog open onClose={onClose} title={mode === "new" ? "Save as New Model" : "Copy to the Other Entity"}
      description={mode === "new" ? "A variant with the same BOM, for example with a different motor. It starts Unconfirmed." : "The copy starts Unconfirmed. Each line points at the product with the same code there, or becomes free text."}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}><X aria-hidden />Cancel</Button>
          <Button disabled={copy.isPending || (mode === "new" && (!code.trim() || !name.trim()))} onClick={() => { setError(null); copy.mutate(); }}><Copy aria-hidden />{copy.isPending ? "Copying…" : "Copy"}</Button>
        </div>
      }>
      {error ? <p role="alert" className="mb-2 text-table text-danger-foreground">{error}</p> : null}
      {mode === "new" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="New code" htmlFor="c-code"><Input id="c-code" value={code} maxLength={64} onChange={(e) => setCode(e.target.value)} /></Field>
          <Field label="New name" htmlFor="c-name"><Input id="c-name" value={name} maxLength={200} onChange={(e) => setName(e.target.value)} /></Field>
        </div>
      ) : <p className="text-table">Copy <strong>{model.name}</strong> ({model.code}) with its {model.lines.length} BOM lines?</p>}
    </Dialog>
  );
}

function ModelHistory({ entityId, modelId }: { entityId: number; modelId: number }) {
  const history = useQuery({ queryKey: ["machine-model-history", entityId, modelId], queryFn: ({ signal }) => fetchModelHistory(entityId, modelId, signal) });
  if (history.isLoading) return <Skeleton className="h-24 w-full" />;
  const rows = history.data?.history ?? [];
  if (!rows.length) return <p className="text-table text-muted-foreground">No history yet.</p>;
  const linesOf = (v: unknown) => (v && typeof v === "object" && Array.isArray((v as { lines?: unknown }).lines) ? ((v as { lines: unknown[] }).lines.length) : 0);
  return (
    <ol className="flex flex-col gap-2" aria-label="Model history">
      {rows.map((r) => (
        <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-border bg-card px-3 py-2 text-table">
          <History className="size-4 text-muted-foreground" aria-hidden />
          <span className="font-medium">Version {r.version}</span>
          <span className="capitalize">{r.action}</span>
          <span className="text-muted-foreground">by {r.by} · {new Date(r.at).toLocaleString()}</span>
          <span className="text-label text-muted-foreground">{linesOf(r.before)} → {linesOf(r.after)} BOM lines</span>
        </li>
      ))}
    </ol>
  );
}

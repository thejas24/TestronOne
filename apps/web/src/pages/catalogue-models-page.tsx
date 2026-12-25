import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, CircleDashed, Cog, Layers, ListChecks, Plus, Power, TrendingDown, TrendingUp, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import { ApiError } from "@/api/errors";
import { createMachineModel, fetchMachineModels, minorText, type MachineModelView } from "@/api/machine-models";
import { Field, useMasterLabel, useMasterValues } from "@/components/company-fields";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { PageHeading } from "@/components/ui/page-heading";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import { useSession } from "@/context/session-context";
import { cn } from "@/lib/cn";
import { CATALOGUE_MODELS_ITEM } from "@/app/nav-config";

/**
 * SPEC-0012-ADD-003: Catalogue → Machine Models (Admin and Super Admin). Standard machines per
 * industry with a ready BOM, grouped by industry, with the BOM's standard cost, selling value and
 * margin in the entity's base currency (never converted).
 */

const NO_INDUSTRY = "";

export function StandardFigures({ model, compact = false }: { model: MachineModelView; compact?: boolean }) {
  const s = model.standard;
  if (!s || !s.currency) return null;
  const pct = s.priceMinor > 0 ? Math.round((s.marginMinor / s.priceMinor) * 1000) / 10 : null;
  const loss = s.marginMinor < 0;
  const Trend = loss ? TrendingDown : TrendingUp;
  return (
    <dl className={cn("grid grid-cols-3 gap-2 text-label", compact ? "" : "rounded-md bg-muted/40 p-2")}>
      <div><dt className="text-muted-foreground">Standard cost</dt><dd className="tabular-nums font-medium">{minorText(s.costMinor, s.currency)}</dd></div>
      <div><dt className="text-muted-foreground">Selling value</dt><dd className="tabular-nums font-medium">{minorText(s.priceMinor, s.currency)}</dd></div>
      <div>
        <dt className="text-muted-foreground">Margin</dt>
        <dd className={cn("inline-flex items-center gap-1 tabular-nums font-medium", loss ? "text-danger-foreground" : "text-success-foreground")}>
          <Trend className="size-3.5" aria-hidden />{pct === null ? "—" : `${pct.toFixed(1)}%`}
        </dd>
      </div>
      {s.unknownLines ? <p className="col-span-3 text-warning-foreground">{s.unknownLines} {s.unknownLines === 1 ? "line has" : "lines have"} no {s.currency} cost or rate yet.</p> : null}
    </dl>
  );
}

export function CatalogueModelsPage() {
  const { activeEntityId } = useSession();
  const entityId = activeEntityId ?? 0;
  const [showInactive, setShowInactive] = useState(false);
  const [creating, setCreating] = useState(false);
  const industryLabel = useMasterLabel("industry");
  const list = useQuery({ queryKey: ["machine-models", entityId, "all"], queryFn: ({ signal }) => fetchMachineModels(entityId, { all: true }, signal), enabled: entityId > 0 });
  const models = useMemo(() => (list.data?.models ?? []).filter((m) => showInactive || m.active), [list.data, showInactive]);
  const groups = useMemo(() => {
    const map = new Map<string, MachineModelView[]>();
    for (const m of models) for (const code of m.industryCodes.length ? m.industryCodes : [NO_INDUSTRY]) map.set(code, [...(map.get(code) ?? []), m]);
    return [...map.entries()].sort(([a], [b]) => (a === NO_INDUSTRY ? 1 : b === NO_INDUSTRY ? -1 : industryLabel(a).localeCompare(industryLabel(b))));
  }, [models, industryLabel]);
  const inactiveCount = (list.data?.models ?? []).filter((m) => !m.active).length;

  return (
    <div className="flex flex-col gap-4">
      <PageHeading
        title={list.data ? `Machine Models · ${models.length}` : "Machine Models"}
        description="Standard machines per industry with a ready Bill of Materials. A quotation loads the model's BOM, then you tick, add, edit or remove lines for the project."
        actions={
          <div className="flex flex-wrap gap-2">
            {inactiveCount ? (
              <Button variant="secondary" onClick={() => setShowInactive((v) => !v)}><Power aria-hidden />{showInactive ? "Hide inactive" : `Show inactive (${inactiveCount})`}</Button>
            ) : null}
            <Button onClick={() => setCreating(true)}><Plus aria-hidden />New Model</Button>
          </div>
        }
      />
      {list.isError ? <p role="alert" className="text-danger-foreground">Could not load machine models. {list.error instanceof ApiError ? list.error.message : ""}</p> : null}
      {list.isLoading ? <Skeleton className="h-40 w-full" /> : !models.length ? (
        <EmptyState icon={Cog} title="No machine models yet" description="Create a model for an industry and build its Bill of Materials from your products."
          action={<Button size="sm" onClick={() => setCreating(true)}><Plus aria-hidden />New Model</Button>} />
      ) : (
        groups.map(([code, items]) => (
          <section key={code || "none"} aria-labelledby={`ind-${code || "none"}`} className="flex flex-col gap-2">
            <h2 id={`ind-${code || "none"}`} className="flex items-center gap-2 text-sm font-semibold text-neutral-700">
              <Layers className="size-4 text-muted-foreground" aria-hidden />{code ? industryLabel(code) : "No industry set"}<span className="font-normal text-muted-foreground">· {items.length}</span>
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {items.map((m) => (
                <li key={m.id}>
                  <Link to={`${CATALOGUE_MODELS_ITEM.path}/${m.id}`} className="flex h-full flex-col gap-2 rounded-lg border border-border bg-card p-3 shadow-subtle transition-colors hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-primary">
                    <div className="flex items-start gap-2">
                      <Cog className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{m.name}</p>
                        <p className="truncate font-mono text-label text-muted-foreground">{m.code} · v{m.version}</p>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        {m.confirmed ? <StatusBadge tone="success"><CheckCircle2 className="size-3" aria-hidden />Confirmed</StatusBadge> : <StatusBadge tone="warning"><CircleDashed className="size-3" aria-hidden />Unconfirmed</StatusBadge>}
                        {!m.active ? <StatusBadge tone="neutral">Inactive</StatusBadge> : null}
                      </div>
                    </div>
                    {m.description ? <p className="line-clamp-2 text-label text-muted-foreground">{m.description}</p> : null}
                    <p className="inline-flex items-center gap-1 text-label text-muted-foreground">
                      <ListChecks className="size-3.5" aria-hidden />{m.lines.length} BOM {m.lines.length === 1 ? "line" : "lines"}{m.lines.some((l) => l.optional) ? ` (${m.lines.filter((l) => l.optional).length} optional)` : ""}
                    </p>
                    <StandardFigures model={m} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
      {creating ? <NewModelDialog entityId={entityId} onClose={() => setCreating(false)} /> : null}
    </div>
  );
}

function NewModelDialog({ entityId, onClose }: { entityId: number; onClose: () => void }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const industries = useMasterValues("industry") ?? [];
  const [f, setF] = useState({ code: "", name: "", description: "", industryCodes: [] as string[] });
  const [error, setError] = useState<{ field?: string; message: string } | null>(null);
  const save = useMutation({
    mutationFn: () => createMachineModel(entityId, { ...f, summary: "", spec: "", confirmed: false, lines: [] }),
    onSuccess: async ({ model }) => {
      await qc.invalidateQueries({ queryKey: ["machine-models", entityId] });
      navigate(`${CATALOGUE_MODELS_ITEM.path}/${model.id}`);
    },
    onError: (e) => setError({ field: e instanceof ApiError ? e.field : undefined, message: e instanceof ApiError ? e.message : "Could not create the model." }),
  });
  const err = (field: string) => (error?.field === field ? error.message : undefined);
  return (
    <Dialog open onClose={onClose} title="New Machine Model" description="Build its Bill of Materials on the next screen."
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}><X aria-hidden />Cancel</Button>
          <Button disabled={!f.code.trim() || !f.name.trim() || save.isPending} onClick={() => { setError(null); save.mutate(); }}><CheckCircle2 aria-hidden />{save.isPending ? "Creating…" : "Create Model"}</Button>
        </div>
      }>
      <div className="flex flex-col gap-3">
        {error && !error.field ? <p role="alert" className="text-table text-danger-foreground">{error.message}</p> : null}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Code" htmlFor="m-code" error={err("code")}><Input id="m-code" value={f.code} maxLength={64} placeholder="e.g. TSE-40-FOOD" onChange={(e) => setF({ ...f, code: e.target.value })} /></Field>
          <Field label="Name" htmlFor="m-name" error={err("name")}><Input id="m-name" value={f.name} maxLength={200} placeholder="e.g. TSE 40/48" onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        </div>
        <Field label="Description" htmlFor="m-desc"><Input id="m-desc" value={f.description} maxLength={1000} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        <IndustryPicker values={f.industryCodes} options={industries} onChange={(industryCodes) => setF({ ...f, industryCodes })} error={err("industryCodes")} />
      </div>
    </Dialog>
  );
}

export function IndustryPicker({ values, options, onChange, error }: { values: string[]; options: Array<{ code: string; label: string }>; onChange: (v: string[]) => void; error?: string }) {
  return (
    <fieldset>
      <legend className="text-label font-label">Industries</legend>
      <div className="mt-1 flex flex-wrap gap-2">
        {options.map((o) => {
          const on = values.includes(o.code);
          return (
            <label key={o.code} className={cn("inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-label", on ? "border-primary bg-primary/10 text-primary" : "border-border")}>
              <input type="checkbox" className="sr-only" checked={on} onChange={() => onChange(on ? values.filter((v) => v !== o.code) : [...values, o.code])} />
              {on ? <CheckCircle2 className="size-3.5" aria-hidden /> : <Plus className="size-3.5" aria-hidden />}{o.label}
            </label>
          );
        })}
        {!options.length ? <p className="text-label text-muted-foreground">No industries in Masters → Lists yet.</p> : null}
      </div>
      {error ? <p role="alert" className="mt-1 text-label text-danger-foreground">{error}</p> : null}
    </fieldset>
  );
}

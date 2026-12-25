import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, CircleDashed, Cog, Layers, ListPlus, Plus, RefreshCw, Sparkles, Undo2, X } from "lucide-react";
import { useMemo, useState } from "react";
import {
  addModelLine, loadModel, modelDiff, modelProductText, modelSize, suggestModels, unloadModel,
  type CatalogueModel, type ModelDiff, type ModelLineProduct, type PartState,
} from "@testron/shared/quotation";
import { fetchMachineModel, fetchMachineModels, type MachineModelView } from "@/api/machine-models";
import { useMasterLabel } from "@/components/company-fields";
import { CardTitle } from "@/components/company/card-title";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { cn } from "@/lib/cn";
import type { WizardCtx } from "./wizard-steps";

/**
 * SPEC-0005-ADD-003: catalogue machine models in the wizard. Inputs & model: model cards, those for
 * the lead's industry first and the one matching the rule-built size marked. Bill of materials:
 * the loaded model's banner, its unticked and removed lines to add back, "Changed from model"
 * markers, and "Reapply" (with a preview) when the model has a newer version.
 */

const productsOf = (m: MachineModelView) =>
  new Map<number, ModelLineProduct>(m.lines.filter((l) => l.product).map((l) => [l.product!.id, { id: l.product!.id, code: l.product!.code, source: l.product!.source, make: l.product!.make, model: l.product!.model, assembly: l.product!.assembly }]));
const asCatalogue = (m: MachineModelView): CatalogueModel => ({ ...m, lines: m.lines.map(({ product: _p, ...l }) => l) });
const ruleKeysOf = (w: WizardCtx) => w.D.all.filter((l) => l.src !== "man").map((l) => l.key);

function applyModel(w: WizardCtx, m: MachineModelView) {
  const products = productsOf(m);
  const keys = ruleKeysOf(w);
  w.update((s) => {
    const q = s.q[w.part];
    if (!q) return;
    s.q[w.part] = loadModel(q, asCatalogue(m), products, keys);
    if (s.doc?.models) delete s.doc.models[w.part];
  });
}

/** Inputs & model: choose a catalogue model (machine part). */
export function ModelChooser({ w }: { w: WizardCtx }) {
  const q = w.state.q[w.part]!;
  const industryLabel = useMasterLabel("industry");
  const industry = w.quote.lead.industryType ?? "";
  const list = useQuery({ queryKey: ["machine-models", w.entityId, "active"], queryFn: ({ signal }) => fetchMachineModels(w.entityId, {}, signal), enabled: !q.mm && !w.readOnly });
  const size = Number(w.D.g.x.d) && Number(w.D.g.x.ld) ? { d: Number(w.D.g.x.d), ld: Number(w.D.g.x.ld) } : null;
  const ranked = useMemo(() => suggestModels(list.data?.models ?? [], industry, size, modelSize), [list.data, industry, size?.d, size?.ld]); // eslint-disable-line react-hooks/exhaustive-deps
  if (q.mm) {
    return (
      <div className="flex flex-wrap items-center gap-2 rounded-md border border-primary/30 bg-primary/5 p-3 text-table">
        <Cog className="size-4 text-primary" aria-hidden />
        <span>Built from catalogue model <strong>{q.mm.name}</strong> <span className="text-muted-foreground">({q.mm.code}, version {q.mm.version})</span>. Its BOM and specification sheet are used.</span>
        <Button size="sm" variant="ghost" className="ml-auto" onClick={() => w.goStep("bom")}><Layers aria-hidden />Open the BOM</Button>
      </div>
    );
  }
  if (w.readOnly) return null;
  return (
    <div className="flex flex-col gap-2">
      <p className="text-table text-muted-foreground">
        Start from a standard machine with its ready BOM{industry ? <>: models for <strong>{industryLabel(industry)}</strong> come first</> : null}. Or keep the BOM the rules build from your inputs.
      </p>
      {list.isLoading ? <p className="text-label text-muted-foreground">Loading models…</p> : !ranked.length ? (
        <p className="text-label text-muted-foreground">No machine models yet. Add them in Catalogue → Machine Models.</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2" aria-label="Machine models">
          {ranked.slice(0, 8).map(({ model: m, forIndustry, matchesRules }) => (
            <li key={m.id} className={cn("flex flex-col gap-1.5 rounded-md border p-3", matchesRules ? "border-success-border/50 bg-success-surface/40" : "border-border")}>
              <div className="flex items-start gap-2">
                <Cog className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{m.name}</p>
                  <p className="truncate text-label text-muted-foreground">{m.code} · {m.lines.filter((l) => !l.optional).length} BOM lines{m.lines.some((l) => l.optional) ? ` + ${m.lines.filter((l) => l.optional).length} optional` : ""}</p>
                </div>
                {!m.confirmed ? <StatusBadge tone="warning"><CircleDashed className="size-3" aria-hidden />Unconfirmed</StatusBadge> : null}
              </div>
              <div className="flex flex-wrap gap-1.5 text-label">
                {forIndustry ? <span className="inline-flex items-center gap-1 rounded-full bg-info-surface px-2 py-0.5 text-info-foreground"><Layers className="size-3" aria-hidden />{industryLabel(industry)}</span> : null}
                {matchesRules ? <span className="inline-flex items-center gap-1 rounded-full bg-success-surface px-2 py-0.5 text-success-foreground"><Sparkles className="size-3" aria-hidden />Matches the inputs (Ø{size?.d}, L/D {size?.ld})</span> : null}
              </div>
              <Button size="sm" variant="secondary" className="self-start" onClick={() => applyModel(w, m)}><Plus aria-hidden />Use this model</Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The loaded model as it is now in the catalogue (inactive included), for the BOM step. */
function useLiveModel(w: WizardCtx, part: PartState) {
  return useQuery({
    queryKey: ["machine-model", w.entityId, part.mm?.id, "any"],
    queryFn: ({ signal }) => fetchMachineModel(w.entityId, part.mm!.id, signal, true),
    enabled: !!part.mm,
    staleTime: 30_000,
  }).data?.model;
}

/** Bill of materials: the loaded model's banner, lines to add back, Reapply. Returns the diff for line markers. */
export function useModelDiff(w: WizardCtx): { live: MachineModelView | undefined; diff: ModelDiff | null } {
  const part = w.state.q[w.part]!;
  const live = useLiveModel(w, part);
  return { live, diff: live && part.mm ? modelDiff(part, asCatalogue(live)) : null };
}

export function ModelBomPanel({ w, live, diff }: { w: WizardCtx; live: MachineModelView | undefined; diff: ModelDiff | null }) {
  const part = w.state.q[w.part]!;
  const [reapply, setReapply] = useState(false);
  if (!part.mm) return null;
  const newer = live && live.version > part.mm.version;
  const addBack = [...(diff?.missing ?? []), ...(diff?.optional ?? [])];
  const products = live ? productsOf(live) : new Map<number, ModelLineProduct>();
  return (
    <Card>
      <CardTitle icon={Cog}>Model {part.mm.name}</CardTitle>
      <p className="mt-1 text-table text-muted-foreground">
        The BOM below started from {part.mm.code} version {part.mm.version}. Tick, add, edit or remove lines for this project; the rule-built lines are set to Not needed (change them in Scope).
      </p>
      {newer ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-md border border-warning-border/40 bg-warning-surface p-2 text-table text-warning-foreground">
          <AlertTriangle className="size-4" aria-hidden />The model was updated to version {live.version} since it was loaded.
          {!w.readOnly ? <Button size="sm" variant="secondary" className="ml-auto" onClick={() => setReapply(true)}><RefreshCw aria-hidden />Reapply model BOM</Button> : null}
        </div>
      ) : null}
      {live && !live.active ? <p className="mt-2 text-label text-warning-foreground">This model is deactivated in the catalogue. The quotation keeps it.</p> : null}
      {addBack.length && !w.readOnly ? (
        <div className="mt-3">
          <p className="flex items-center gap-1.5 text-label font-label"><ListPlus className="size-4" aria-hidden />Model lines not in this quotation</p>
          <ul className="mt-1 divide-y divide-border">
            {addBack.map((l) => (
              <li key={l.id} className="flex items-center gap-2 py-1.5 text-table">
                <span className="min-w-0 flex-1 truncate">{l.item}{l.spec ? <span className="text-muted-foreground"> · {l.spec}</span> : null} <span className="text-muted-foreground">· {l.qty} {l.unit}</span></span>
                {l.optional ? <span className="text-label text-muted-foreground">Optional</span> : <span className="text-label text-warning-foreground">Removed</span>}
                <Button size="sm" variant="ghost" onClick={() => w.update((s) => { const q = s.q[w.part]; if (q) s.q[w.part] = addModelLine(q, l, l.productId != null ? products.get(l.productId) : undefined); })}><Plus aria-hidden />Add</Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {!w.readOnly ? (
        <div className="mt-3 flex justify-end">
          <Button size="sm" variant="ghost" onClick={() => { if (window.confirm("Take the model out? Its lines go, and the BOM the rules build comes back.")) w.update((s) => { const q = s.q[w.part]; if (q) s.q[w.part] = unloadModel(q); }); }}>
            <X aria-hidden />Take the model out
          </Button>
        </div>
      ) : null}
      {reapply && live ? <ReapplyDialog w={w} live={live} onClose={() => setReapply(false)} /> : null}
    </Card>
  );
}

function ReapplyDialog({ w, live, onClose }: { w: WizardCtx; live: MachineModelView; onClose: () => void }) {
  const part = w.state.q[w.part]!;
  const diff = modelDiff(part, asCatalogue(live));
  const edited = diff.changed.length;
  return (
    <Dialog open onClose={onClose} size="lg" title={`Reapply ${live.name} version ${live.version}`}
      description="The model's lines replace this quotation's model lines. Lines you added by hand stay; your edits to model lines are dropped."
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}><X aria-hidden />Cancel</Button>
          <Button onClick={() => { applyModel(w, live); onClose(); }}><RefreshCw aria-hidden />Reapply</Button>
        </div>
      }>
      <ul className="flex flex-col gap-1 text-table">
        <li className="flex items-center gap-2"><Plus className="size-4 text-success-foreground" aria-hidden />{diff.missing.length} {diff.missing.length === 1 ? "line comes" : "lines come"} in{diff.missing.length ? `: ${diff.missing.map((l) => l.item).join(", ")}` : ""}</li>
        <li className="flex items-center gap-2"><X className="size-4 text-danger-foreground" aria-hidden />{diff.removed.length} {diff.removed.length === 1 ? "line goes" : "lines go"}{diff.removed.length ? `: ${diff.removed.map((l) => l.item).join(", ")}` : ""}</li>
        <li className="flex items-center gap-2"><Undo2 className="size-4 text-warning-foreground" aria-hidden />{edited} {edited === 1 ? "line goes" : "lines go"} back to the model's values{edited ? `: ${diff.changed.map((c) => c.item).join(", ")}` : ""}</li>
        <li className="flex items-center gap-2"><CheckCircle2 className="size-4 text-muted-foreground" aria-hidden />Optional lines start unticked again.</li>
      </ul>
    </Dialog>
  );
}

/** "Changed from model" text for one BOM line, or null. */
export function changedFromModel(diff: ModelDiff | null, lineKey: string): string | null {
  if (!diff || !lineKey.startsWith("mm-")) return null;
  const c = diff.changed.find((x) => `mm-${x.lineId}` === lineKey);
  return c ? `Changed from model: ${c.fields.map((f) => `${f.field} ${f.from || "–"} → ${f.to || "–"}`).join(", ")}` : null;
}

export { modelProductText };

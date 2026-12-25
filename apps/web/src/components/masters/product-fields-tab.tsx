import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Boxes, CheckCircle2, Eye, EyeOff, Lock, Pencil, Plus, RotateCcw, SlidersHorizontal, Trash2, X } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { PRODUCT_FIELD_TYPE_LABELS, PRODUCT_FIELD_TYPES, type ProductFieldDefinition, type ProductFieldType } from "@testron/shared";
import { ApiError } from "@/api/errors";
import { createProductField, fetchProductFields, orderProductFields, updateProductField } from "@/api/products";
import { Field, selectClass } from "@/components/company-fields";
import { CardTitle } from "@/components/company/card-title";
import { Notice } from "@/components/page-chips";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState, LoadingState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import { useSession } from "@/context/session-context";
import { cn } from "@/lib/cn";
import { notify } from "@/lib/notify";

/**
 * SPEC-0019-ADD-005: Masters → Products. The fields added to every product of the active entity
 * (Super Admin edits; Admins read). A removed field is made inactive: products keep their values.
 * Makes and Product categories are master lists on the Lists tab.
 */
export function ProductFieldsTab({ onShowList }: { onShowList: (list: "make" | "productCategory") => void }) {
  const { activeEntityId, entities, user } = useSession();
  const qc = useQueryClient();
  const canEdit = user?.role === "super_admin";
  const [editing, setEditing] = useState<ProductFieldDefinition | "new" | null>(null);
  const q = useQuery({ queryKey: ["product-fields", activeEntityId], queryFn: ({ signal }) => fetchProductFields(activeEntityId!, signal), enabled: activeEntityId !== undefined });
  const refresh = () => void qc.invalidateQueries({ queryKey: ["product-fields"] });
  const toggle = useMutation({
    mutationFn: (p: { field: ProductFieldDefinition; patch: { active?: boolean; showInWizard?: boolean } }) => updateProductField(activeEntityId!, p.field.id, p.patch),
    onSuccess: refresh,
    onError: (e) => notify.error(e instanceof ApiError ? e.message : "Could not change the field."),
  });
  const reorder = useMutation({
    mutationFn: (ids: number[]) => orderProductFields(activeEntityId!, ids),
    onSuccess: refresh,
    onError: (e) => notify.error(e instanceof ApiError ? e.message : "Could not reorder the fields."),
  });
  const entityName = entities.find((e) => e.id === activeEntityId)?.name ?? "this entity";

  if (q.isLoading) return <LoadingState label="Loading product fields…" />;
  if (q.isError) return <Notice icon={Lock}>{q.error instanceof ApiError ? q.error.message : "Could not load the product fields."} Product fields need the Quotations module.</Notice>;
  const fields = q.data?.fields ?? [];
  const active = fields.filter((f) => f.active);
  const removed = fields.filter((f) => !f.active);
  const move = (i: number, by: number) => {
    const ids = active.map((f) => f.id);
    const [x] = ids.splice(i, 1);
    ids.splice(i + by, 0, x!);
    reorder.mutate([...ids, ...removed.map((f) => f.id)]);
  };

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle icon={SlidersHorizontal}>Product fields · {entityName}</CardTitle>
            <p className="mt-1 text-label text-muted-foreground">Extra details kept on every product, in this order. Tick "Show when quoting" to see a field in the quotation item list.</p>
          </div>
          {canEdit ? <Button size="sm" onClick={() => setEditing("new")}><Plus aria-hidden />Add Field</Button> : null}
        </div>
        {!canEdit ? <div className="mt-3"><Notice icon={Lock}>Read only. Only a Super Admin can change the product fields.</Notice></div> : null}
        {!active.length ? (
          <div className="mt-3"><EmptyState icon={SlidersHorizontal} title="No product fields yet" description="Products have code, description, category, assembly, source, make, model, unit, cost and selling rate. Add your own fields here, e.g. Power (kW) or Grade." /></div>
        ) : (
          <ul className="mt-3 divide-y divide-border rounded-md border border-border" aria-label="Product fields">
            {active.map((f, i) => (
              <li key={f.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-table font-medium">{f.label}{f.required ? <StatusBadge tone="warning">Required</StatusBadge> : null}</p>
                  <p className="truncate text-label text-muted-foreground"><span className="font-mono">{f.key}</span> · {PRODUCT_FIELD_TYPE_LABELS[f.type]}{f.type === "dropdown" ? ` · ${f.options.join(", ")}` : ""}</p>
                </div>
                <span className={cn("inline-flex items-center gap-1 text-label", f.showInWizard ? "text-success-foreground" : "text-muted-foreground")}>
                  {f.showInWizard ? <Eye className="size-3.5" aria-hidden /> : <EyeOff className="size-3.5" aria-hidden />}{f.showInWizard ? "Shown when quoting" : "Not shown when quoting"}
                </span>
                {canEdit ? (
                  <div className="flex gap-1">
                    <Button size="sm" variant="ghost" className="px-2" aria-label={`Move ${f.label} up`} disabled={i === 0 || reorder.isPending} onClick={() => move(i, -1)}><ArrowUp aria-hidden /></Button>
                    <Button size="sm" variant="ghost" className="px-2" aria-label={`Move ${f.label} down`} disabled={i === active.length - 1 || reorder.isPending} onClick={() => move(i, 1)}><ArrowDown aria-hidden /></Button>
                    <Button size="sm" variant="ghost" className="px-2" aria-label={`Edit ${f.label}`} onClick={() => setEditing(f)}><Pencil aria-hidden /></Button>
                    <Button size="sm" variant="ghost" className="px-2" aria-label={`Remove ${f.label}`} disabled={toggle.isPending} onClick={() => { if (window.confirm(`Remove ${f.label}? Products keep their values; you can restore the field later.`)) toggle.mutate({ field: f, patch: { active: false } }); }}><Trash2 aria-hidden /></Button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {removed.length ? (
          <details className="mt-3 text-table">
            <summary className="cursor-pointer text-muted-foreground">Removed fields ({removed.length})</summary>
            <ul className="mt-2 divide-y divide-border rounded-md border border-border">
              {removed.map((f) => (
                <li key={f.id} className="flex items-center gap-3 px-3 py-2 text-muted-foreground">
                  <span className="flex-1">{f.label} <span className="font-mono text-label">({f.key})</span></span>
                  {canEdit ? <Button size="sm" variant="ghost" onClick={() => toggle.mutate({ field: f, patch: { active: true } })}><RotateCcw aria-hidden />Restore</Button> : null}
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </Card>
      <div className="flex flex-col gap-4">
        <Card>
          <CardTitle icon={Boxes}>Catalogue lists</CardTitle>
          <p className="mt-1 text-label text-muted-foreground">Bought-in products choose their make from the Makes list; every product can have a category.</p>
          <div className="mt-3 flex flex-col gap-2">
            <Button variant="secondary" size="sm" onClick={() => onShowList("make")}><SlidersHorizontal aria-hidden />Edit Makes</Button>
            <Button variant="secondary" size="sm" onClick={() => onShowList("productCategory")}><SlidersHorizontal aria-hidden />Edit Product categories</Button>
            <Button variant="ghost" size="sm" asChild><Link to="/catalogue/products"><Boxes aria-hidden />Open Catalogue → Products</Link></Button>
          </div>
        </Card>
        {active.length ? (
          <Card>
            <CardTitle icon={Eye}>Form preview</CardTitle>
            <div className="mt-3 flex flex-col gap-2" aria-hidden>
              {active.map((f) => (
                <div key={f.id} className="flex flex-col gap-1">
                  <span className="text-label text-muted-foreground">{f.label}{f.required ? " *" : ""}</span>
                  {f.type === "yes_no" ? <span className="flex items-center gap-2 text-table"><span className="size-4 rounded border border-border" />Yes</span> : (
                    <span className="h-8 rounded-md border border-border bg-muted/30 px-2 text-label leading-8 text-muted-foreground">{f.type === "dropdown" ? f.options[0] ?? "Choose" : f.type === "number" ? "0" : "Text"}</span>
                  )}
                </div>
              ))}
            </div>
          </Card>
        ) : null}
      </div>
      {editing ? <FieldDialog field={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} /> : null}
    </div>
  );
}

function FieldDialog({ field, onClose, onSaved }: { field: ProductFieldDefinition | null; onClose: () => void; onSaved: () => void }) {
  const { activeEntityId } = useSession();
  const [label, setLabel] = useState(field?.label ?? "");
  const [type, setType] = useState<ProductFieldType>(field?.type ?? "text");
  const [options, setOptions] = useState((field?.options ?? []).join("\n"));
  const [required, setRequired] = useState(field?.required ?? false);
  const [showInWizard, setShowInWizard] = useState(field?.showInWizard ?? false);
  const [error, setError] = useState<string | null>(null);
  const optionList = options.split("\n").map((o) => o.trim()).filter(Boolean);
  const save = useMutation({
    mutationFn: () => {
      const body = { label: label.trim(), required, showInWizard, ...(type === "dropdown" ? { options: optionList } : {}) };
      return field ? updateProductField(activeEntityId!, field.id, body) : createProductField(activeEntityId!, { ...body, type });
    },
    onSuccess: () => { notify.success(field ? "Field saved" : "Field added"); onSaved(); },
    onError: (e) => setError(e instanceof ApiError ? e.message : "Could not save the field."),
  });
  const canSave = label.trim() && (type !== "dropdown" || optionList.length > 0);
  return (
    <Dialog open onClose={onClose} size="md" title={field ? `Edit ${field.label}` : "Add Product Field"}
      description={field ? "The type and key of a field cannot change." : "The key is made from the label and never changes."}
      footer={<div className="flex justify-end gap-2"><Button variant="ghost" onClick={onClose}><X aria-hidden />Cancel</Button><Button disabled={!canSave || save.isPending} onClick={() => { setError(null); save.mutate(); }}><CheckCircle2 aria-hidden />Save Field</Button></div>}>
      <div className="flex flex-col gap-3">
        {error ? <p role="alert" className="text-table text-danger-foreground">{error}</p> : null}
        <Field label="Label" htmlFor="pf-label"><Input id="pf-label" value={label} maxLength={80} placeholder="e.g. Power (kW)" onChange={(e) => setLabel(e.target.value)} /></Field>
        <Field label="Type" htmlFor="pf-type">
          <select id="pf-type" className={selectClass} value={type} disabled={!!field} onChange={(e) => setType(e.target.value as ProductFieldType)}>
            {PRODUCT_FIELD_TYPES.map((t) => <option key={t} value={t}>{PRODUCT_FIELD_TYPE_LABELS[t]}</option>)}
          </select>
        </Field>
        {type === "dropdown" ? (
          <Field label="Options (one per line)" htmlFor="pf-options">
            <textarea id="pf-options" rows={5} className="rounded-md border border-border bg-card px-3 py-2 text-table" value={options} onChange={(e) => setOptions(e.target.value)} />
          </Field>
        ) : null}
        {type !== "yes_no" ? <label className="flex items-center gap-2 text-table"><input type="checkbox" className="size-4" checked={required} onChange={(e) => setRequired(e.target.checked)} />Required on every product</label> : null}
        <label className="flex items-center gap-2 text-table"><input type="checkbox" className="size-4" checked={showInWizard} onChange={(e) => setShowInWizard(e.target.checked)} />Show when quoting (in the quotation item list)</label>
      </div>
    </Dialog>
  );
}

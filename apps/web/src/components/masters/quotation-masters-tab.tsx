import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRightLeft,
  ArrowDown, ArrowUp, BadgeCheck, Boxes, Building2, Check, Cog, History, Landmark, Layers, Lock, PenLine, Pencil, Percent, Plus,
  Receipt, ScrollText, ShieldAlert, SlidersHorizontal, Trash2, X, Ship, MapPin, Archive, Code2, Info, Copy, GitCompare, type LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import {
  materialKindsOf,
  materialKindLabel,
  MATERIALS,
  QUOTE_MASTER_DEFS,
  QUOTE_MASTER_GROUPS,
  QUOTE_MASTER_USED_IN,
  PAGE_MASTER_KINDS,
  builtInMaterialRows,
  builtInIncotermRows,
  materialName,
  materialsOf,
  type MaterialLists,
  RETIRED_QUOTE_MASTER_KINDS,
  emptyMasterContent,
  type MasterContent,
  type MasterField,
  type MasterRow,
  type QuoteMasterKind,
} from "@testron/shared/quotation";
import { fetchMastersEntities } from "@/api/masters";
import {
  confirmQuoteMaster,
  fetchQuoteMasterVersions,
  fetchQuoteMasters,
  saveQuoteMaster,
  type QuoteMasterKindView,
} from "@/api/quote-masters";
import { Field, selectClass } from "@/components/company-fields";
import { CardTitle } from "@/components/company/card-title";
import { Notice } from "@/components/page-chips";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, LoadingState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format-date";
import { notify } from "@/lib/notify";

/**
 * SPEC-0019-ADD-004 SCR-002: Masters → Quotations. The quotation masters of one entity: read first,
 * Edit and Confirm for Super Admin. Every save is a new version and comes back Unconfirmed; the
 * owner confirms each master once its required fields are filled. Admins read only.
 */
const KIND_ICONS: Record<QuoteMasterKind, LucideIcon> = {
  company: Building2, bank: Landmark, signatories: PenLine, machine_models: Cog, component_makes: Boxes,
  clauses: ScrollText, charges: Receipt, tax: Percent, rules: SlidersHorizontal, materials: Layers, incoterms: Ship,
};

const textareaClass = "w-full rounded-md border border-border bg-card px-3 py-2 text-table text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const errorText = (e: unknown) => (e instanceof Error ? e.message : undefined);
const mastersKey = (entityId: number) => ["quote-masters", entityId];

function StatusOf({ view }: { view: QuoteMasterKindView }) {
  if (!view.current) return <StatusBadge tone="neutral">Not set</StatusBadge>;
  if (view.current.status === "confirmed") return <StatusBadge tone="success">Confirmed</StatusBadge>;
  return <StatusBadge tone="warning">Unconfirmed</StatusBadge>;
}

export function QuotationMastersTab() {
  const entities = useQuery({ queryKey: ["masters-entities"], queryFn: ({ signal }) => fetchMastersEntities(signal) });
  const [entityId, setEntityId] = useState<number | null>(null);
  const [kind, setKind] = useState<QuoteMasterKind>("company");
  const [showRetired, setShowRetired] = useState(false);
  const list = entities.data?.entities ?? [];
  const active = list.find((e) => e.profile.id === entityId) ?? list[0];
  const masters = useQuery({
    queryKey: mastersKey(active?.profile.id ?? 0),
    queryFn: ({ signal }) => fetchQuoteMasters(active!.profile.id, signal),
    enabled: !!active,
  });
  if (entities.isLoading) return <LoadingState label="Loading entities…" />;
  if (!active) return <EmptyState icon={Building2} title="No entities" description="You have no entities assigned." />;
  return (
    <div className="flex flex-col gap-4">
      {list.length > 1 ? (
        <div role="group" aria-label="Entity" className="inline-flex w-fit max-w-full flex-wrap rounded-md border border-border bg-muted/40 p-0.5">
          {list.map((e) => (
            <button
              key={e.profile.id}
              type="button"
              aria-pressed={active.profile.id === e.profile.id}
              className={cn("inline-flex items-center gap-1.5 rounded-[5px] px-3 py-1.5 text-button font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", active.profile.id === e.profile.id && "bg-card text-foreground shadow-subtle")}
              onClick={() => setEntityId(e.profile.id)}
            >
              <Building2 className="size-4" aria-hidden />{e.profile.name}
            </button>
          ))}
        </div>
      ) : null}
      {masters.isLoading || !masters.data ? (
        <LoadingState label="Loading quotation masters…" />
      ) : (
        <>
          {!masters.data.canEdit ? <Notice icon={Lock}>Read only. Only a Super Admin can change quotation masters.</Notice> : null}
          {(() => {
            // CHG-000079: the same rule as the server (quoteDocument.ts): only a master that is set,
            // Unconfirmed, not retired and printed (PAGE_MASTER_KINDS) blocks approval; rules and materials never do. One never set uses the built-in values.
            const blocking = masters.data.kinds.filter((v) => v.current && v.current.status !== "confirmed" && !RETIRED_QUOTE_MASTER_KINDS.includes(v.kind) && (PAGE_MASTER_KINDS as readonly string[]).includes(v.kind));
            const notSet = masters.data.kinds.filter((v) => !v.current && !RETIRED_QUOTE_MASTER_KINDS.includes(v.kind));
            const link = (v: QuoteMasterKindView, i: number) => (
              <span key={v.kind}>{i ? ", " : ""}<button type="button" className="font-medium text-link-foreground hover:underline" onClick={() => setKind(v.kind)}>{QUOTE_MASTER_DEFS[v.kind].label}</button></span>
            );
            return (
              <>
                {blocking.length ? (
                  <Notice icon={ShieldAlert}>
                    {blocking.length === 1 ? "1 master needs" : `${blocking.length} masters need`} confirming before a quotation can be approved: {blocking.map(link)}.
                  </Notice>
                ) : null}
                {notSet.length ? <Notice icon={Info}>Not set up, so quotations use the built-in values: {notSet.map(link)}.</Notice> : null}
              </>
            );
          })()}
          <div className="grid items-start gap-4 lg:grid-cols-[17rem_minmax(0,1fr)]">
            <nav aria-label="Quotation masters" className="flex flex-col gap-3">
              {[...QUOTE_MASTER_GROUPS, ...(showRetired ? [{ label: "Retired (kept for old quotations)", kinds: RETIRED_QUOTE_MASTER_KINDS as readonly QuoteMasterKind[] }] : [])].map((g) => (
                <div key={g.label} className="flex flex-col gap-1">
                  <h3 className="px-3 text-label font-medium uppercase tracking-wide text-muted-foreground">{g.label}</h3>
                  {g.kinds.map((k) => {
                    const view = masters.data.kinds.find((v) => v.kind === k);
                    if (!view) return null;
                    const Icon = KIND_ICONS[k];
                    return (
                      <button
                        key={k}
                        type="button"
                        aria-current={kind === k ? "true" : undefined}
                        className={cn("flex items-center gap-2 rounded-md border border-transparent px-3 py-2 text-left text-table transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", kind === k && "border-border bg-card shadow-subtle")}
                        onClick={() => setKind(k)}
                      >
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-brand-foreground"><Icon className="size-4" aria-hidden /></span>
                        <span className="min-w-0 flex-1 font-medium leading-tight">{QUOTE_MASTER_DEFS[k].label}</span>
                        <StatusOf view={view} />
                      </button>
                    );
                  })}
                </div>
              ))}
              <button type="button" className="inline-flex items-center gap-1.5 px-3 text-label font-medium text-link-foreground hover:underline" aria-pressed={showRetired} onClick={() => { if (showRetired && RETIRED_QUOTE_MASTER_KINDS.includes(kind)) setKind("company"); setShowRetired(!showRetired); }}>
                <Archive className="size-3.5" aria-hidden />{showRetired ? "Hide retired masters" : "Show retired masters"}
              </button>
            </nav>
            <MasterCard
              key={`${active.profile.id}-${kind}-${masters.data.kinds.find((v) => v.kind === kind)?.current?.version ?? 0}`}
              entityId={active.profile.id}
              view={masters.data.kinds.find((v) => v.kind === kind)!}
              canEdit={masters.data.canEdit}
              materials={materialsOf(masters.data.kinds.find((v) => v.kind === "materials")?.current?.content)}
              others={list.filter((e) => e.profile.id !== active.profile.id).map((e) => ({ id: e.profile.id, name: e.profile.name }))}
            />
          </div>
        </>
      )}
    </div>
  );
}

function MasterCard({ entityId, view, canEdit, materials, others }: { entityId: number; view: QuoteMasterKindView; canEdit: boolean; materials: MaterialLists | undefined; others: Array<{ id: number; name: string }> }) {
  const qc = useQueryClient();
  const def = QUOTE_MASTER_DEFS[view.kind];
  const [editing, setEditing] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const current = view.current;
  const content = current?.content ?? emptyMasterContent(view.kind);
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: mastersKey(entityId) });
    void qc.invalidateQueries({ queryKey: ["quote-master-versions", entityId] });
  };
  const confirm = useMutation({
    mutationFn: () => confirmQuoteMaster(entityId, view.kind, current?.version ?? 0),
    onSuccess: () => { notify.success("Master confirmed", def.label); refresh(); },
    onError: (e) => notify.error("Could not confirm", errorText(e)),
  });
  const Icon = KIND_ICONS[view.kind];
  // SPEC-0019-ADD-005: moved to the catalogue; old versions stay readable for issued revisions.
  const retired = RETIRED_QUOTE_MASTER_KINDS.includes(view.kind);
  const editable = canEdit && !retired;
  return (
    <Card className="flex flex-col gap-3">
      <CardTitle
        icon={Icon}
        action={editable && !editing ? (
          <div className="flex flex-wrap gap-1">
            {current && current.status !== "confirmed" ? (
              <Button size="sm" variant="secondary" disabled={confirm.isPending || view.missing.length > 0} title={view.missing.length ? `Fill in first: ${view.missing.slice(0, 3).join("; ")}${view.missing.length > 3 ? " …" : ""}` : undefined} onClick={() => confirm.mutate()}>
                <BadgeCheck aria-hidden />{confirm.isPending ? "Confirming…" : "Confirm"}
              </Button>
            ) : null}
            <Button size="sm" variant="ghost" aria-label={`Edit ${def.label}`} onClick={() => setEditing(true)}><Pencil aria-hidden />Edit</Button>
          </div>
        ) : null}
      >
        {def.label}
      </CardTitle>
      <p className="text-label text-muted-foreground">{def.description}</p>
      <p className="flex items-start gap-1.5 text-label"><MapPin className="mt-0.5 size-3.5 shrink-0 text-brand-foreground" aria-hidden /><span><span className="font-medium">Used in: </span>{QUOTE_MASTER_USED_IN[view.kind]}</span></p>
      {retired ? (
        <Notice icon={ArrowRightLeft}>
          Moved to the catalogue: {view.kind === "machine_models" ? <>edit models and their BOMs in <Link className="font-medium text-link-foreground hover:underline" to="/catalogue/models">Catalogue → Machine Models</Link></> : <>makes now come from the bought-in products in a model&apos;s BOM (<Link className="font-medium text-link-foreground hover:underline" to="/catalogue/products">Catalogue → Products</Link>)</>}. The versions below stay for quotations already issued.
        </Notice>
      ) : null}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-label text-muted-foreground">
        <StatusOf view={view} />
        {current ? <span>Version {current.version} · {current.changedBy.name} · {formatDateTime(current.createdAt)}</span> : <span>Not set up yet.</span>}
        {view.versionCount > 1 ? (
          <button type="button" className="inline-flex items-center gap-1 font-medium text-link-foreground hover:underline" onClick={() => setShowHistory(!showHistory)}>
            <History className="size-3.5" aria-hidden />{showHistory ? "Hide history" : `History (${view.versionCount})`}
          </button>
        ) : null}
      </div>
      {current?.note ? <p className="text-label text-muted-foreground">{current.note}</p> : null}
      {view.missing.length ? (
        <Notice icon={ShieldAlert}>Still needed: {view.missing.slice(0, 6).join(", ")}{view.missing.length > 6 ? ` and ${view.missing.length - 6} more` : ""}.</Notice>
      ) : null}
      {showHistory ? <VersionHistory entityId={entityId} kind={view.kind} /> : null}
      {editing ? (
        <MasterEditor entityId={entityId} kind={view.kind} initial={content} expectedVersion={current?.version ?? 0} materials={materials} others={others} onDone={() => { setEditing(false); refresh(); }} onCancel={() => setEditing(false)} />
      ) : view.kind === "materials" ? (
        <>
          {current && current.status !== "confirmed" ? <MaterialsChanges entityId={entityId} current={content} /> : null}
          <MaterialsRead content={content} />
        </>
      ) : (
        <>
          {view.kind === "rules" ? <PolymerTable tables={String(content.tables ?? "")} /> : null}
          <MasterRead fields={def.fields} content={content} />
        </>
      )}
    </Card>
  );
}

function VersionHistory({ entityId, kind }: { entityId: number; kind: QuoteMasterKind }) {
  const q = useQuery({ queryKey: ["quote-master-versions", entityId, kind], queryFn: ({ signal }) => fetchQuoteMasterVersions(entityId, kind, signal) });
  if (q.isLoading) return <LoadingState label="Loading history…" />;
  return (
    <ol className="flex flex-col gap-1 rounded-md border border-border bg-muted/30 p-2 text-label">
      {(q.data?.versions ?? []).map((v) => (
        <li key={v.id} className="flex flex-wrap items-center gap-x-2">
          <span className="font-medium">Version {v.version}</span>
          <StatusBadge tone={v.status === "confirmed" ? "success" : "warning"}>{v.status === "confirmed" ? "Confirmed" : "Unconfirmed"}</StatusBadge>
          <span className="text-muted-foreground">{v.changedBy.name} · {formatDateTime(v.createdAt)}{v.note ? ` · ${v.note}` : ""}</span>
        </li>
      ))}
    </ol>
  );
}

function ReadValue({ label, value, long, mono }: { label: string; value: string; long?: boolean; mono?: boolean }) {
  const [open, setOpen] = useState(false);
  const text = value.trim();
  const clamp = long && (text.split("\n").length > 3 || text.length > 240);
  return (
    <div className={cn("min-w-0", long && "sm:col-span-2")}>
      <dt className="text-label text-muted-foreground">{label}</dt>
      <dd className={cn("whitespace-pre-wrap break-words text-table", mono && "font-mono text-label", !open && clamp && "line-clamp-3")}>{text || <span className="text-muted-foreground">—</span>}</dd>
      {clamp ? <button type="button" className="mt-0.5 text-label font-medium text-link-foreground hover:underline" onClick={() => setOpen(!open)}>{open ? "Show less" : "Show more"}</button> : null}
    </div>
  );
}

function MasterRead({ fields, content }: { fields: readonly MasterField[]; content: MasterContent }) {
  return (
    <div className="flex flex-col gap-4">
      {fields.some((f) => f.type !== "rows") ? (
        <dl className="grid gap-3 sm:grid-cols-2">
          {fields.filter((f) => f.type !== "rows" && f.type !== "json").map((f) => (
            <ReadValue key={f.key} label={f.label} value={String(content[f.key] ?? "")} long={f.type === "textarea"} />
          ))}
        </dl>
      ) : null}
      {fields.filter((f) => f.type === "json").map((f) => (
        <Advanced key={f.key} label={f.label}><ReadValue label={f.label} value={String(content[f.key] ?? "")} long mono /></Advanced>
      ))}
      {fields.filter((f) => f.type === "rows").map((f) => {
        const rows = (content[f.key] as MasterRow[] | undefined) ?? [];
        const cols = f.columns ?? [];
        return (
          <div key={f.key} className="flex flex-col gap-1">
            <h4 className="text-label font-medium text-muted-foreground">{f.label} ({rows.length})</h4>
            {rows.length ? (
              <ol className="flex flex-col divide-y divide-border rounded-md border border-border">
                {rows.map((r, i) => (
                  <li key={i} className="px-3 py-2 text-table">
                    <span className="font-medium">{r[cols[0]?.key ?? ""] || "—"}</span>
                    {cols.slice(1).map((c) => (r[c.key] ? <span key={c.key} className="block whitespace-pre-wrap break-words text-label text-muted-foreground line-clamp-2">{c.options?.find(([v]) => v === r[c.key])?.[1] ?? r[c.key]}</span> : null))}
                  </li>
                ))}
              </ol>
            ) : <p className="text-table text-muted-foreground">None yet.</p>}
          </div>
        );
      })}
    </div>
  );
}

/** CHG-000079: developer-only content (the raw rule tables) stays folded away. */
function Advanced({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="rounded-md border border-border bg-muted/20 px-3 py-2">
      <summary className="flex cursor-pointer items-center gap-1.5 text-label font-medium text-muted-foreground"><Code2 className="size-3.5" aria-hidden />Advanced: {label}</summary>
      <div className="mt-2">{children}</div>
    </details>
  );
}

function FieldInput({ id, field, value, onChange }: { id: string; field: MasterField; value: string; onChange: (v: string) => void }) {
  if (field.type === "textarea" || field.type === "json") {
    return <textarea id={id} className={cn(textareaClass, field.type === "json" && "font-mono text-label")} rows={field.type === "json" ? 12 : 4} maxLength={field.max} value={value} onChange={(e) => onChange(e.target.value)} />;
  }
  if (field.type === "select") {
    return (
      <select id={id} className={selectClass} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">—</option>
        {field.options?.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    );
  }
  return <Input id={id} value={value} maxLength={field.max} inputMode={field.type === "decimal" ? "decimal" : field.type === "integer" ? "numeric" : undefined} onChange={(e) => onChange(e.target.value)} />;
}

const labelOf = (f: MasterField) => `${f.label}${f.required ? " *" : ""}`;

function MasterEditor({ entityId, kind, initial, expectedVersion, materials, others = [], onDone, onCancel }: {
  entityId: number; kind: QuoteMasterKind; initial: MasterContent; expectedVersion: number; materials: MaterialLists | undefined; others?: Array<{ id: number; name: string }>; onDone: () => void; onCancel: () => void;
}) {
  const def = QUOTE_MASTER_DEFS[kind];
  const [draft, setDraft] = useState<MasterContent>(() => ({ ...emptyMasterContent(kind), ...structuredClone(initial) }));
  const [note, setNote] = useState("");
  const save = useMutation({
    mutationFn: () => saveQuoteMaster(entityId, kind, { content: draft, note: note.trim() || undefined, expectedVersion }),
    onSuccess: () => { notify.success("Master saved", `${def.label} is now Unconfirmed until confirmed.`); onDone(); },
    onError: (e) => notify.error("Could not save", errorText(e)),
  });
  const set = (key: string, value: string | MasterRow[]) => setDraft((d) => ({ ...d, [key]: value }));
  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      {kind === "rules" ? <PolymerTable tables={String(draft.tables ?? "")} materials={materials} onChange={(v) => set("tables", v)} /> : null}
      {def.fields.some((f) => f.type !== "rows") ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {def.fields.filter((f) => f.type !== "rows").map((f) => {
            const input = (
              <>
                <Field label={labelOf(f)} htmlFor={`qm-${f.key}`}>
                  <FieldInput id={`qm-${f.key}`} field={f} value={String(draft[f.key] ?? "")} onChange={(v) => set(f.key, v)} />
                </Field>
                {f.hint ? <p className="mt-0.5 text-label text-muted-foreground">{f.hint}</p> : null}
              </>
            );
            return (
              <div key={f.key} className={cn((f.type === "textarea" || f.type === "json") && "sm:col-span-2")}>
                {f.type === "json" ? <Advanced label={f.label}>{input}</Advanced> : input}
              </div>
            );
          })}
        </div>
      ) : null}
      {kind === "materials" ? (
        <>
          {others.map((o) => (
            <Button key={o.id} type="button" size="sm" variant="secondary" className="w-fit" onClick={async () => {
              try {
                // The other company's last confirmed list; its latest only when it was never confirmed.
                const versions = (await fetchQuoteMasterVersions(o.id, "materials")).versions;
                const pick = versions.find((v) => v.status === "confirmed") ?? versions[0];
                const other = pick?.content as MasterContent | undefined;
                const rows = (other?.materials as MasterRow[] | undefined) ?? [];
                if (!rows.length) { notify.warning("Nothing to copy", `${o.name} uses the built-in lists.`); return; }
                if (((draft.materials as MasterRow[] | undefined) ?? []).length && !window.confirm(`Replace this list with the ${rows.length} materials of ${o.name} (version ${pick!.version}, ${pick!.status})? Unsaved changes here are lost.`)) return;
                setDraft((d) => ({ ...d, materials: structuredClone(rows), types: structuredClone((other?.types as MasterRow[] | undefined) ?? []) }));
                notify.info("Copied", `Version ${pick!.version} (${pick!.status}) of ${o.name} replaces this list. Save to keep it.`);
              } catch (e) { notify.error("Could not copy", errorText(e)); }
            }}><Copy aria-hidden />Copy materials from {o.name}</Button>
          ))}
          <MaterialsEditor rows={(draft.materials as MasterRow[] | undefined) ?? []} types={(draft.types as MasterRow[] | undefined) ?? []} onChange={(rows) => set("materials", rows)} onTypes={(rows) => set("types", rows)} />
        </>
      ) : null}
      {kind === "incoterms" && !((draft.terms as MasterRow[] | undefined) ?? []).length ? (
        <p className="text-table text-muted-foreground">
          No Incoterms yet, so quotations use the eleven Incoterms® 2020 rules.{" "}
          <button type="button" className="font-medium text-link-foreground hover:underline" onClick={() => set("terms", builtInIncotermRows())}>Start from the built-in list</button>
        </p>
      ) : null}
      {kind === "materials" ? null : def.fields.filter((f) => f.type === "rows").map((f) => (
        <RowsEditor key={f.key} field={f} rows={(draft[f.key] as MasterRow[] | undefined) ?? []} onChange={(rows) => set(f.key, rows)} />
      ))}
      <Field label="What changed (optional)" htmlFor="qm-note"><Input id="qm-note" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      <div className="flex gap-2">
        <Button type="submit" disabled={save.isPending}><Check aria-hidden />{save.isPending ? "Saving…" : "Save"}</Button>
        <Button type="button" variant="secondary" onClick={onCancel}><X aria-hidden />Cancel</Button>
      </div>
    </form>
  );
}

function RowsEditor({ field, rows, onChange }: { field: MasterField; rows: MasterRow[]; onChange: (rows: MasterRow[]) => void }) {
  const cols = field.columns ?? [];
  const blank = () => Object.fromEntries(cols.map((c) => [c.key, ""])) as MasterRow;
  const move = (i: number, by: number) => {
    const next = [...rows];
    const [row] = next.splice(i, 1);
    next.splice(i + by, 0, row!);
    onChange(next);
  };
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-label font-medium text-muted-foreground">{field.label} ({rows.length})</legend>
      {rows.map((row, i) => (
        <div key={i} className="flex flex-col gap-2 rounded-md border border-border p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-label font-medium text-muted-foreground">{i + 1}</span>
            <div className="flex gap-1">
              <Button type="button" size="sm" variant="ghost" aria-label={`Move row ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp aria-hidden /></Button>
              <Button type="button" size="sm" variant="ghost" aria-label={`Move row ${i + 1} down`} disabled={i === rows.length - 1} onClick={() => move(i, 1)}><ArrowDown aria-hidden /></Button>
              <Button type="button" size="sm" variant="ghost" aria-label={`Remove row ${i + 1}`} onClick={() => onChange(rows.filter((_, j) => j !== i))}><Trash2 aria-hidden /></Button>
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {cols.map((c) => (
              <div key={c.key} className={cn(c.type === "textarea" && "sm:col-span-2")}>
                <Field label={labelOf(c)} htmlFor={`qm-${field.key}-${i}-${c.key}`}>
                  <FieldInput id={`qm-${field.key}-${i}-${c.key}`} field={c} value={row[c.key] ?? ""} onChange={(v) => onChange(rows.map((r, j) => (j === i ? { ...r, [c.key]: v } : r)))} />
                </Field>
                {c.hint ? <p className="mt-0.5 text-label text-muted-foreground">{c.hint}</p> : null}
              </div>
            ))}
          </div>
        </div>
      ))}
      {rows.length < (field.maxRows ?? 100) ? (
        <Button type="button" variant="secondary" size="sm" className="w-fit" onClick={() => onChange([...rows, blank()])}><Plus aria-hidden />Add {field.label.toLowerCase().replace(/s$/, "")}</Button>
      ) : null}
    </fieldset>
  );
}

// ---------------------------------------------------------------- CHG-000074: Materials master

const materialRowsByKind = (rows: MasterRow[], types: MasterRow[]) =>
  materialKindsOf({ types }).map((k) => [k, rows.map((r, i) => ({ r, i })).filter((x) => x.r.type === k)] as const);

function MaterialsRead({ content }: { content: MasterContent }) {
  const rows = (content.materials as MasterRow[] | undefined) ?? [];
  if (!rows.length) return <p className="text-table text-muted-foreground">Not set up: quotations use the built-in lists. Edit to start from them.</p>;
  return (
    <dl className="grid gap-3 sm:grid-cols-2">
      {materialRowsByKind(rows, (content.types as MasterRow[] | undefined) ?? []).map(([k, list]) => (
        <div key={k} className="min-w-0">
          <dt className="text-label text-muted-foreground">{materialKindLabel(k)} ({list.length})</dt>
          <dd className="text-table">
            {list.length ? list.map(({ r, i }) => (
              <span key={i} className={cn("block", r.active === "no" && "text-muted-foreground line-through")}>{r.name}{r.active === "no" ? " (retired)" : ""}</span>
            )) : <span className="text-muted-foreground">{MATERIALS[k as keyof typeof MATERIALS]?.length ? "Built-in list" : "None yet"}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** CHG-000081: what an Unconfirmed Materials version adds or removes against the last confirmed one. */
function MaterialsChanges({ entityId, current }: { entityId: number; current: MasterContent }) {
  const q = useQuery({ queryKey: ["quote-master-versions", entityId, "materials"], queryFn: ({ signal }) => fetchQuoteMasterVersions(entityId, "materials", signal) });
  const confirmed = q.data?.versions.find((v) => v.status === "confirmed");
  if (!q.data) return null;
  const keyOf = (r: MasterRow) => `${materialKindLabel(r.type ?? "")}: ${r.name}${r.active === "no" ? " (retired)" : ""}`;
  const now = new Set(((current.materials as MasterRow[] | undefined) ?? []).map(keyOf));
  const before = new Set((((confirmed?.content as MasterContent | undefined)?.materials as MasterRow[] | undefined) ?? []).map(keyOf));
  const added = [...now].filter((x) => !before.has(x));
  const removed = [...before].filter((x) => !now.has(x));
  return (
    <div className="flex flex-col gap-1 rounded-md border border-border bg-muted/30 p-3 text-label">
      <p className="flex items-center gap-1.5 font-medium"><GitCompare className="size-3.5" aria-hidden />{confirmed ? `Changed since version ${confirmed.version} (last confirmed)` : "Never confirmed"}</p>
      {added.length ? <p><span className="font-medium text-success-foreground">Added: </span>{added.join("; ")}</p> : null}
      {removed.length ? <p><span className="font-medium text-danger-foreground">Removed: </span>{removed.join("; ")}</p> : null}
      {confirmed && !added.length && !removed.length ? <p className="text-muted-foreground">No change to the materials.</p> : null}
    </div>
  );
}

function MaterialsEditor({ rows, types, onChange, onTypes }: { rows: MasterRow[]; types: MasterRow[]; onChange: (rows: MasterRow[]) => void; onTypes: (rows: MasterRow[]) => void }) {
  const [newType, setNewType] = useState("");
  const edit = (i: number, patch: MasterRow) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <div className="flex flex-col gap-4">
      {!rows.length ? (
        <Notice icon={Layers}>
          No materials yet, so quotations use the built-in lists.{" "}
          <button type="button" className="font-medium text-link-foreground hover:underline" onClick={() => onChange(builtInMaterialRows())}>Start from the built-in lists</button>
        </Notice>
      ) : null}
      {materialRowsByKind(rows, types).map(([k, list]) => (
        <fieldset key={k} className="flex flex-col gap-2 rounded-md border border-border p-3">
          <legend className="flex items-center gap-2 px-1 text-label font-medium text-muted-foreground">
            {materialKindLabel(k)} ({list.length})
            {types.some((t) => t.name === k) ? (
              <button type="button" className="font-normal text-link-foreground hover:underline" onClick={() => { onTypes(types.filter((t) => t.name !== k)); onChange(rows.filter((r) => r.type !== k)); }}>Remove type</button>
            ) : null}
          </legend>
          {list.map(({ r, i }) => (
            <div key={i} className="flex items-center gap-2">
              <Input aria-label={`${materialKindLabel(k)} material name`} placeholder="Name (an empty row is not saved)" maxLength={80} value={r.name ?? ""} onChange={(e) => edit(i, { name: e.target.value })} />
              <label className="flex shrink-0 items-center gap-1.5 text-label">
                <input type="checkbox" className="accent-primary" checked={r.active !== "no"} onChange={(e) => edit(i, { active: e.target.checked ? "yes" : "no" })} />In use
              </label>
              <Button type="button" size="sm" variant="ghost" aria-label={`Remove ${r.name || "material"}`} onClick={() => onChange(rows.filter((_, j) => j !== i))}><Trash2 aria-hidden /></Button>
            </div>
          ))}
          <Button type="button" size="sm" variant="secondary" className="w-fit" onClick={() => onChange([...rows, { type: k, name: "", active: "yes" }])}><Plus aria-hidden />Add Material</Button>
        </fieldset>
      ))}
      <div className="flex flex-wrap items-end gap-2">
        <Field label="New material type" htmlFor="qm-new-type"><Input id="qm-new-type" maxLength={40} placeholder="e.g. Gaskets" value={newType} onChange={(e) => setNewType(e.target.value)} /></Field>
        <Button type="button" size="sm" variant="secondary" disabled={!newType.trim() || materialKindsOf({ types }).some((k) => k.toLowerCase() === newType.trim().toLowerCase() || materialKindLabel(k).toLowerCase() === newType.trim().toLowerCase())} onClick={() => { const name = newType.trim(); onTypes([...types, { name }]); onChange([...rows, { type: name, name: "", active: "yes" }]); setNewType(""); }}><Plus aria-hidden />Add Type</Button>
      </div>
      <p className="text-label text-muted-foreground">Untick In use to retire a material: quotations already made keep it; new BOM lines stop offering it. A material the polymer table uses cannot be retired until the table is changed.</p>
    </div>
  );
}

type PolymerRow = [number, number | string, number | string];

/**
 * The polymer table of the rule tables (kWh per kg, screw and barrel material), shown by material
 * name. Editing it writes names, never list positions, back into the JSON.
 */
function PolymerTable({ tables, materials, onChange }: { tables: string; materials?: MaterialLists; onChange?: (json: string) => void }) {
  let parsed: { P?: Record<string, PolymerRow> } & Record<string, unknown>;
  try {
    parsed = JSON.parse(tables || "{}");
  } catch {
    return null;
  }
  const P = parsed.P;
  if (!P || typeof P !== "object" || !Object.keys(P).length) return null;
  const options = (kind: "screw" | "barrel", current: string) => {
    const list = [...(materials?.[kind] ?? MATERIALS[kind])];
    return list.includes(current) || !current ? list : [current, ...list];
  };
  const write = (poly: string, at: 0 | 1 | 2, value: number | string) => {
    const next: Record<string, PolymerRow> = {};
    for (const [k, row] of Object.entries(P)) {
      const named: PolymerRow = [row[0], materialName("screw", row[1]), materialName("barrel", row[2])];
      if (k === poly) {
        if (at === 0 && typeof value === "number") named[0] = value;
        else if (at !== 0) named[at] = value;
      }
      next[k] = named;
    }
    onChange?.(JSON.stringify({ ...parsed, P: next }, null, 2));
  };
  return (
    <div className="flex flex-col gap-1">
      <h4 className="text-label font-medium text-muted-foreground">Material to be processed → power and metallurgy</h4>
      <div className="overflow-x-auto rounded-md border border-border">
        <table className="w-full text-table">
          <thead className="bg-muted/40 text-label text-muted-foreground">
            <tr><th className="px-3 py-2 text-left font-medium">Material to be processed</th><th className="px-3 py-2 text-left font-medium">kWh per kg</th><th className="px-3 py-2 text-left font-medium">Screw elements</th><th className="px-3 py-2 text-left font-medium">Barrels</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {Object.entries(P).map(([poly, row]) => {
              const screw = materialName("screw", row[1]);
              const barrel = materialName("barrel", row[2]);
              return (
                <tr key={poly}>
                  <td className="px-3 py-1.5 font-medium">{poly}</td>
                  <td className="px-3 py-1.5">
                    {onChange ? <Input key={`${poly}-${row[0]}`} aria-label={`kWh per kg for ${poly}`} inputMode="decimal" className="w-24" defaultValue={String(row[0])} onBlur={(e) => { const t = e.target.value.trim(); const n = Number(t); if (t && Number.isFinite(n) && n > 0) { if (n !== row[0]) write(poly, 0, n); } else e.target.value = String(row[0]); }} /> : row[0]}
                  </td>
                  {(["screw", "barrel"] as const).map((kind, j) => {
                    const value = kind === "screw" ? screw : barrel;
                    return (
                      <td key={kind} className="px-3 py-1.5">
                        {onChange ? (
                          <select aria-label={`${kind === "screw" ? "Screw" : "Barrel"} material for ${poly}`} className={selectClass} value={value} onChange={(e) => write(poly, (j + 1) as 1 | 2, e.target.value)}>
                            {options(kind, value).map((m) => <option key={m} value={m}>{m}{(materials?.[kind] ?? MATERIALS[kind]).includes(m) ? "" : " (not in Materials)"}</option>)}
                          </select>
                        ) : value || "—"}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-label text-muted-foreground">The choices come from the Materials master. Add or remove materials to be processed in the JSON below.</p>
    </div>
  );
}

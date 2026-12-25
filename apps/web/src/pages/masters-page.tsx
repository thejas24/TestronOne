import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle, Archive, ArchiveRestore, ArrowDown, ArrowLeftRight, ArrowRight, ArrowUp, Building2, Check, Contact, Factory, FileBadge, FileText, Globe, Hash, Inbox, Landmark,
  Boxes, ListChecks, Lock, Package, Shapes, Wrench, Pencil, Plus, Radar, Receipt, Search, Settings2, Tags, Target, X, XCircle, type LucideIcon,
} from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router";
import { COUNTRY_TAGGED_LISTS, MASTER_LIST_LABELS, type MasterListCategory, type MasterListValue, type NumberingRow } from "@testron/shared";
import {
  createListValue,
  fetchCountries,
  fetchCountryMismatches,
  fetchListValues,
  fetchMastersEntities,
  patchListValue,
  saveEntityProfile,
  saveEntitySettings,
  saveNumbering,
  type MastersEntity,
  type ProfilePatch,
} from "@/api/masters";
import { CountryField, Field, selectClass } from "@/components/company-fields";
import { CardTitle } from "@/components/company/card-title";
import { ExchangeRatesTab } from "@/components/masters/exchange-rates-tab";
import { ProductFieldsTab } from "@/components/masters/product-fields-tab";
import { QuotationMastersTab } from "@/components/masters/quotation-masters-tab";
import { Notice } from "@/components/page-chips";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, LoadingState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { PageHeading } from "@/components/ui/page-heading";
import { useSession } from "@/context/session-context";
import { useNarrowScreen } from "@/hooks/use-narrow-screen";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format-date";
import { notify } from "@/lib/notify";

/**
 * SPEC-0019-ADD-001 SCR-001: Masters. Admin and Super Admin; entities and numbering are edited by Super Admin only.
 * SPEC-0019-ADD-003 layout: three tabs (Entities, Lists, Countries) kept in the address; entity details and
 * settings read first with Edit per card; one list at a time with quiet row actions and retired values folded;
 * countries summarised per office. Same API calls, rules and permissions.
 * SPEC-0019-ADD-004: a fourth tab, Quotations, for the quotation masters of each entity.
 * SPEC-0019-ADD-006: a sixth tab, Exchange Rates, per entity.
 * SPEC-0019-ADD-005: a fifth tab, Products (the product fields), and the Makes and Product categories lists.
 */
const TABS = [
  { id: "entities", label: "Entities", icon: Landmark },
  { id: "lists", label: "Lists", icon: ListChecks },
  { id: "countries", label: "Countries", icon: Globe },
  { id: "quotations", label: "Quotations", icon: Receipt },
  { id: "products", label: "Products", icon: Boxes },
  { id: "rates", label: "Exchange Rates", icon: ArrowLeftRight },
] as const;
type TabId = (typeof TABS)[number]["id"];

const LIST_GROUPS: Array<{ label: string; lists: MasterListCategory[] }> = [
  { label: "Company", lists: ["industry", "companyClassification", "registrationType"] },
  { label: "Lead", lists: ["leadSource", "lostReason"] },
  { label: "Catalogue", lists: ["make", "productCategory"] },
];
const ALL_LISTS = LIST_GROUPS.flatMap((g) => g.lists);
const LIST_ICONS: Partial<Record<MasterListCategory, LucideIcon>> = {
  industry: Factory, companyClassification: Tags, registrationType: FileBadge, leadSource: Radar, lostReason: XCircle, make: Wrench, productCategory: Shapes,
};
const LIST_NOTES: Partial<Record<MasterListCategory, string>> = {
  registrationType: "Each type can belong to one country; a company sees its country's types and the ones for any country.",
  lostReason: "Quotation rejection keeps its own five reasons.",
};

const errorText = (e: unknown) => (e instanceof Error ? e.message : undefined);
const textareaClass = "w-full rounded-md border border-border bg-card px-3 py-2 text-table text-foreground disabled:opacity-70";
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DOC_LABELS: Record<string, string> = { company: "Company", enquiry: "Website enquiry", opportunity: "Opportunity", quotation: "Quotation", sales_order: "Sales order" };

/** Segmented buttons (tabs or a pressed choice), like the other list screens. */
function Segmented<T extends string | number>({ label, items, value, onChange, as = "tab" }: {
  label: string; items: Array<{ id: T; label: string; icon?: LucideIcon }>; value: T; onChange: (v: T) => void; as?: "tab" | "toggle";
}) {
  return (
    <div role={as === "tab" ? "tablist" : "group"} aria-label={label} className="inline-flex w-fit max-w-full flex-wrap rounded-md border border-border bg-muted/40 p-0.5">
      {items.map((t) => (
        <button
          key={t.id}
          type="button"
          {...(as === "tab" ? { role: "tab", "aria-selected": value === t.id } : { "aria-pressed": value === t.id })}
          className={cn("inline-flex items-center gap-1.5 rounded-[5px] px-3 py-1.5 text-button font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", value === t.id && "bg-card text-foreground shadow-subtle")}
          onClick={() => onChange(t.id)}
        >
          {t.icon ? <t.icon className="size-4" aria-hidden /> : null}{t.label}
        </button>
      ))}
    </div>
  );
}

/** A label and value; empty values show a dash; long text previews three lines with Show more. */
function ReadRow({ label, value, long }: { label: string; value: string; long?: boolean }) {
  const [open, setOpen] = useState(false);
  const text = value.trim();
  const clamp = long && (text.split("\n").length > 3 || text.length > 240);
  return (
    <div className={cn("min-w-0", long && "sm:col-span-2")}>
      <dt className="text-label text-muted-foreground">{label}</dt>
      <dd className={cn("whitespace-pre-wrap break-words text-table", !open && clamp && "line-clamp-3")}>{text || <span className="text-muted-foreground">—</span>}</dd>
      {clamp ? <button type="button" className="mt-0.5 text-label font-medium text-link-foreground hover:underline" onClick={() => setOpen(!open)}>{open ? "Show less" : "Show more"}</button> : null}
    </div>
  );
}

/** Card heading Edit button (named for its card, so several can sit on one page). */
const EditButton = ({ what, onClick }: { what: string; onClick: () => void }) => (
  <Button size="sm" variant="ghost" aria-label={`Edit ${what}`} onClick={onClick}><Pencil aria-hidden />Edit</Button>
);
const SaveCancel = ({ pending, disabled, onCancel, label = "Save" }: { pending: boolean; disabled?: boolean; onCancel: () => void; label?: string }) => (
  <div className="flex gap-2 sm:col-span-full">
    <Button type="submit" disabled={disabled || pending}><Check aria-hidden />{pending ? "Saving…" : label}</Button>
    <Button type="button" variant="secondary" onClick={onCancel}><X aria-hidden />Cancel</Button>
  </div>
);

export function MastersPage() {
  const [params, setParams] = useSearchParams();
  const raw = params.get("tab") ?? "";
  const tab: TabId = TABS.some((t) => t.id === raw) ? (raw as TabId) : "entities";
  /** Change some address parameters; switching tab drops the other tabs' parameters. */
  const go = (patch: Record<string, string | null>) => setParams((prev) => {
    const next = new URLSearchParams(prev);
    for (const [k, v] of Object.entries(patch)) { if (v) next.set(k, v); else next.delete(k); }
    return next;
  }, { replace: true });
  const setTab = (t: TabId) => go({ tab: t === "entities" ? null : t, list: null, entity: null });
  return (
    <section aria-labelledby="masters-heading" className="flex flex-col gap-4">
      <PageHeading title="Masters" description="Entity details, numbering, quotation masters and the lists used across the CRM." />
      <Segmented label="Masters sections" items={[...TABS]} value={tab} onChange={setTab} />
      {tab === "entities" ? <EntitiesTab onShowCountries={(code) => go({ tab: "countries", list: null, entity: code })} /> : null}
      {tab === "lists" ? <ListsTab selected={params.get("list") ?? ""} onSelect={(c) => go({ list: c === "industry" ? null : c })} /> : null}
      {tab === "countries" ? <CountriesTab office={params.get("entity") ?? ""} onOffice={(code) => go({ entity: code || null })} /> : null}
      {tab === "quotations" ? <QuotationMastersTab /> : null}
      {tab === "rates" ? <ExchangeRatesTab /> : null}
      {tab === "products" ? <ProductFieldsTab onShowList={(list) => go({ tab: "lists", list, entity: null })} /> : null}
    </section>
  );
}

// ---------------------------------------------------------------- entities

function EntitiesTab({ onShowCountries }: { onShowCountries: (code: string) => void }) {
  const q = useQuery({ queryKey: ["masters-entities"], queryFn: ({ signal }) => fetchMastersEntities(signal) });
  const [selected, setSelected] = useState<number | null>(null);
  // CHG-000053: count from the fixed country list (same query as the Countries tab), not from the
  // entity rows, which also hold routing spellings such as "usa" or "bharat".
  const countryList = useQuery({ queryKey: ["masters-countries"], queryFn: ({ signal }) => fetchCountries(signal) });
  if (q.isLoading) return <LoadingState label="Loading entities…" />;
  if (!q.data?.entities.length) return <EmptyState icon={Package} title="No entities" description="You have no entities assigned." />;
  const entity = q.data.entities.find((e) => e.profile.id === selected) ?? q.data.entities[0]!;
  const canEdit = q.data.canEdit;
  const served = countryList.data ? countryList.data.countries.filter((c) => c.entityCode === entity.profile.code).length : null;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        {q.data.entities.length > 1 ? (
          <Segmented label="Entity" as="toggle" items={q.data.entities.map((e) => ({ id: e.profile.id, label: e.profile.name, icon: Building2 }))} value={entity.profile.id} onChange={setSelected} />
        ) : null}
        {!canEdit ? <Notice icon={Lock}>Read only. Only a Super Admin can change entity details.</Notice> : null}
      </div>
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <div className="flex flex-col gap-4">
          {PROFILE_SECTIONS.map((sec) => <ProfileSection key={`${entity.profile.id}-${sec.id}`} entity={entity} canEdit={canEdit} section={sec} />)}
        </div>
        <div className="flex flex-col gap-4">
          <SettingsCard key={`s${entity.profile.id}-${entity.settings.version}`} entity={entity} canEdit={canEdit} />
          <NumberingCard entity={entity} canEdit={canEdit} />
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 px-1 text-table text-muted-foreground">
            <Globe className="size-4" aria-hidden />
            {served === null ? "Countries that route enquiries and leads here." : `${served} ${served === 1 ? "country routes" : "countries route"} enquiries and leads here.`}
            <button type="button" className="inline-flex items-center gap-1 font-medium text-link-foreground hover:underline" onClick={() => onShowCountries(entity.profile.code)}>View in Countries<ArrowRight className="size-3.5" aria-hidden /></button>
          </p>
        </div>
      </div>
    </div>
  );
}

type ProfileField = { key: keyof ProfilePatch; label: string; long?: boolean };
const PROFILE_SECTIONS: Array<{ id: string; title: string; icon: LucideIcon; hint?: string; fields: ProfileField[] }> = [
  {
    id: "identity", title: "Identity", icon: Landmark, hint: "These details appear on documents for this entity.",
    fields: [
      { key: "name", label: "Display Name" },
      { key: "legalName", label: "Legal Name" },
      { key: "tradeLicense", label: "Trade Licence" },
      { key: "trnLabel", label: "Tax number label (for example TRN or GSTIN)" },
      { key: "trn", label: "Tax Number" },
    ],
  },
  {
    id: "contact", title: "Contact", icon: Contact,
    fields: [
      { key: "address", label: "Address", long: true },
      { key: "website", label: "Website" },
      { key: "email", label: "Email" },
      { key: "phone", label: "Phone" },
    ],
  },
  {
    id: "documents", title: "Bank and Terms", icon: FileText,
    fields: [
      { key: "bankDetailsText", label: "Bank Details", long: true },
      { key: "standardTermsText", label: "Standard Terms", long: true },
    ],
  },
];

/** One part of the entity profile: read first; Edit (Super Admin) saves only the fields that changed. */
function ProfileSection({ entity, canEdit, section }: { entity: MastersEntity; canEdit: boolean; section: (typeof PROFILE_SECTIONS)[number] }) {
  const qc = useQueryClient();
  const initial = useMemo(() => Object.fromEntries(section.fields.map((f) => [f.key, entity.profile[f.key] ?? ""])) as Record<string, string>, [entity, section]);
  const [editing, setEditing] = useState(false);
  const [f, setF] = useState(initial);
  const dirty = section.fields.some((x) => f[x.key] !== initial[x.key]);
  const save = useMutation({
    mutationFn: () => saveEntityProfile(entity.profile.id, Object.fromEntries(section.fields.filter((x) => f[x.key] !== initial[x.key]).map((x) => [x.key, f[x.key]]))),
    onSuccess: () => { notify.success("Entity details saved"); setEditing(false); void qc.invalidateQueries({ queryKey: ["masters-entities"] }); },
    onError: (e) => notify.error("Could not save", errorText(e)),
  });
  const action = section.id === "identity"
    ? <span className="flex items-center gap-2"><span className="rounded-md bg-muted px-2 py-0.5 font-mono text-label uppercase text-muted-foreground">{entity.profile.code}</span>{canEdit && !editing ? <EditButton what={section.title} onClick={() => { setF(initial); setEditing(true); }} /> : null}</span>
    : canEdit && !editing ? <EditButton what={section.title} onClick={() => { setF(initial); setEditing(true); }} /> : null;
  return (
    <Card>
      <CardTitle icon={section.icon} action={action}>{section.title}</CardTitle>
      {section.hint ? <p className="mt-1 text-label text-muted-foreground">{section.hint}</p> : null}
      {editing ? (
        <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
          {section.fields.map((x) => (
            <div key={x.key} className={x.long ? "sm:col-span-2" : undefined}>
              <Field label={x.label} htmlFor={`ep-${x.key}`}>
                {x.long ? (
                  <textarea id={`ep-${x.key}`} rows={x.key === "address" ? 3 : 6} className={textareaClass} value={f[x.key]} onChange={(e) => setF({ ...f, [x.key]: e.target.value })} />
                ) : (
                  <Input id={`ep-${x.key}`} value={f[x.key]} onChange={(e) => setF({ ...f, [x.key]: e.target.value })} />
                )}
              </Field>
            </div>
          ))}
          <SaveCancel pending={save.isPending} disabled={!dirty} onCancel={() => setEditing(false)} />
        </form>
      ) : (
        <dl className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {section.fields.map((x) => <ReadRow key={x.key} label={x.label} value={initial[x.key] ?? ""} long={x.long} />)}
        </dl>
      )}
    </Card>
  );
}

function SettingsCard({ entity, canEdit }: { entity: MastersEntity; canEdit: boolean }) {
  const qc = useQueryClient();
  const s = entity.settings;
  const initial = {
    baseCurrency: s.baseCurrency,
    timezone: s.timezone,
    financialYearStartMonth: s.financialYearStartMonth === null ? "" : String(s.financialYearStartMonth),
    defaultPaymentTerms: s.defaultPaymentTerms,
    defaultDeliveryTerms: s.defaultDeliveryTerms,
    defaultWarrantyTerms: s.defaultWarrantyTerms,
  };
  const [editing, setEditing] = useState(false);
  const [f, setF] = useState(initial);
  const save = useMutation({
    mutationFn: () => saveEntitySettings(entity.profile.id, {
      ...f,
      financialYearStartMonth: f.financialYearStartMonth ? Number(f.financialYearStartMonth) : null,
      expectedVersion: s.version,
    }),
    onSuccess: () => { notify.success("Settings saved"); setEditing(false); void qc.invalidateQueries({ queryKey: ["masters-entities"] }); },
    onError: (e) => notify.error("Could not save settings", errorText(e)),
  });
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  const TERMS = [["defaultPaymentTerms", "Default Payment Terms"], ["defaultDeliveryTerms", "Default Delivery Terms"], ["defaultWarrantyTerms", "Default Warranty Terms"]] as const;
  return (
    <Card>
      <CardTitle icon={Settings2} action={canEdit && !editing ? <EditButton what="Settings" onClick={() => { setF(initial); setEditing(true); }} /> : null}>Settings</CardTitle>
      <p className="mt-1 text-label text-muted-foreground">
        {s.lastChangedAt ? `Last changed ${formatDateTime(s.lastChangedAt)}${s.lastChangedBy ? ` by ${s.lastChangedBy}` : ""}.` : "Not changed yet."}
      </p>
      {editing ? (
        <form className="mt-3 grid gap-3 sm:grid-cols-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
          <Field label="Base Currency" htmlFor="es-cur"><Input id="es-cur" maxLength={3} value={f.baseCurrency} onChange={(e) => set("baseCurrency")(e.target.value.toUpperCase())} /></Field>
          <Field label="Timezone" htmlFor="es-tz"><Input id="es-tz" placeholder="Asia/Dubai" value={f.timezone} onChange={(e) => set("timezone")(e.target.value)} /></Field>
          <Field label="Financial Year Starts" htmlFor="es-fy">
            <select id="es-fy" className={selectClass} value={f.financialYearStartMonth} onChange={(e) => set("financialYearStartMonth")(e.target.value)}>
              <option value="">Not set</option>
              {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </select>
          </Field>
          {TERMS.map(([k, label]) => (
            <div key={k} className="sm:col-span-3">
              <Field label={label} htmlFor={`es-${k}`}>
                <textarea id={`es-${k}`} rows={2} className={textareaClass} value={f[k]} onChange={(e) => set(k)(e.target.value)} />
              </Field>
            </div>
          ))}
          <SaveCancel pending={save.isPending} onCancel={() => setEditing(false)} label="Save Settings" />
        </form>
      ) : (
        <dl className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-3">
          <ReadRow label="Base Currency" value={initial.baseCurrency} />
          <ReadRow label="Timezone" value={initial.timezone} />
          <ReadRow label="Financial Year Starts" value={s.financialYearStartMonth ? MONTHS[s.financialYearStartMonth - 1]! : "Not set"} />
          {TERMS.map(([k, label]) => <div key={k} className="sm:col-span-3"><ReadRow label={label} value={initial[k]} long /></div>)}
        </dl>
      )}
    </Card>
  );
}

function NumberingCard({ entity, canEdit }: { entity: MastersEntity; canEdit: boolean }) {
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <Card>
      <CardTitle icon={Hash}>Numbering</CardTitle>
      <p className="mt-1 text-label text-muted-foreground">A change applies to new numbers only. Numbers already given never change. Quotation numbers restart each month and are given when a quotation is approved. Lead numbers are not configurable yet.</p>
      <div className="overflow-x-auto">
        <table className="mt-2 w-full text-left text-table">
          <thead className="text-label text-muted-foreground"><tr><th className="py-1 pr-3">Document</th><th className="pr-3">Next Number</th><th className="pr-3">Version</th><th /></tr></thead>
          <tbody>
            {entity.numbering.map((n) => (
              editing === n.documentType ? (
                <NumberingEditRow key={n.documentType} entityId={entity.profile.id} row={n} onDone={() => setEditing(null)} />
              ) : (
                <tr key={n.documentType} className="border-t border-border">
                  <td className="py-1.5 pr-3">{DOC_LABELS[n.documentType] ?? n.documentType}</td>
                  <td className="pr-3 font-mono">{n.preview}</td>
                  <td className="pr-3">{n.version}</td>
                  <td className="text-right">{canEdit ? <Button size="sm" variant="ghost" onClick={() => setEditing(n.documentType)}><Pencil aria-hidden />Edit</Button> : null}</td>
                </tr>
              )
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function NumberingEditRow({ entityId, row, onDone }: { entityId: number; row: NumberingRow; onDone: () => void }) {
  const qc = useQueryClient();
  const [prefix, setPrefix] = useState(row.prefix);
  const [suffix, setSuffix] = useState(row.suffix);
  const [padding, setPadding] = useState(row.padding);
  const preview = `${prefix}${row.periodKey ? `${row.periodKey}-` : ""}${String(row.nextNumber).padStart(padding, "0")}${suffix}`;
  const save = useMutation({
    mutationFn: () => saveNumbering(entityId, row.documentType, { prefix, suffix, padding, expectedVersion: row.version }),
    onSuccess: () => { notify.success("Numbering saved", `Next number: ${preview}`); void qc.invalidateQueries({ queryKey: ["masters-entities"] }); onDone(); },
    onError: (e) => notify.error("Could not save numbering", errorText(e)),
  });
  const submit = () => {
    if (window.confirm(`New ${DOC_LABELS[row.documentType] ?? row.documentType} numbers will look like ${preview}. Numbers already given stay as they are. Continue?`)) save.mutate();
  };
  return (
    <tr className="border-t border-border align-top">
      <td colSpan={4} className="py-2">
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Prefix" htmlFor="nb-prefix"><Input id="nb-prefix" className="w-36" value={prefix} onChange={(e) => setPrefix(e.target.value.replace(/\s/g, ""))} /></Field>
          <Field label="Digits" htmlFor="nb-pad"><Input id="nb-pad" type="number" min={1} max={9} className="w-20" value={padding} onChange={(e) => setPadding(Math.min(9, Math.max(1, Number(e.target.value) || 1)))} /></Field>
          <Field label="Suffix" htmlFor="nb-suffix"><Input id="nb-suffix" className="w-24" value={suffix} onChange={(e) => setSuffix(e.target.value.replace(/\s/g, ""))} /></Field>
          <span className="pb-2 font-mono text-table">{preview}</span>
          <Button size="sm" disabled={!prefix || save.isPending} onClick={submit}><Check aria-hidden />Save</Button>
          <Button size="sm" variant="secondary" onClick={onDone}><X aria-hidden />Cancel</Button>
        </div>
      </td>
    </tr>
  );
}

// ---------------------------------------------------------------- lists

const listKey = (category: MasterListCategory) => ["master-list", category, "all"];
const useListValues = (category: MasterListCategory) => useQuery({ queryKey: listKey(category), queryFn: ({ signal }) => fetchListValues(category, true, signal) });

function ListCount({ category }: { category: MasterListCategory }) {
  const q = useListValues(category);
  return <span className="text-label tabular-nums text-muted-foreground">{q.data ? q.data.values.filter((v) => v.active).length : ""}</span>;
}

/** One list at a time: a menu of the lists (a select on phones) and the chosen list's editor. */
function ListsTab({ selected, onSelect }: { selected: string; onSelect: (c: MasterListCategory) => void }) {
  const narrow = useNarrowScreen();
  const current: MasterListCategory = (ALL_LISTS as string[]).includes(selected) ? (selected as MasterListCategory) : "industry";
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[15rem_minmax(0,1fr)]">
      {narrow ? (
        <select aria-label="List" className={selectClass} value={current} onChange={(e) => onSelect(e.target.value as MasterListCategory)}>
          {LIST_GROUPS.map((g) => <optgroup key={g.label} label={`${g.label} lists`}>{g.lists.map((c) => <option key={c} value={c}>{MASTER_LIST_LABELS[c]}</option>)}</optgroup>)}
        </select>
      ) : (
        <nav aria-label="Lists" className="flex flex-col gap-3 rounded-lg border border-border bg-card p-2 shadow-subtle">
          {LIST_GROUPS.map((g) => (
            <div key={g.label}>
              <p className="px-2 pb-1 pt-1 text-label font-medium uppercase tracking-wide text-muted-foreground">{g.label}</p>
              <ul className="flex flex-col gap-0.5">
                {g.lists.map((c) => {
                  const Icon = LIST_ICONS[c] ?? Package;
                  return (
                    <li key={c}>
                      <button
                        type="button"
                        aria-current={c === current ? "true" : undefined}
                        className={cn("flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-table transition-colors hover:bg-accent/50", c === current && "bg-primary/10 font-medium text-foreground")}
                        onClick={() => onSelect(c)}
                      >
                        <Icon className={cn("size-4 shrink-0", c === current ? "text-brand-foreground" : "text-muted-foreground")} aria-hidden />
                        <span className="min-w-0 flex-1 truncate">{MASTER_LIST_LABELS[c]}</span>
                        <ListCount category={c} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
      )}
      <ListEditor key={current} category={current} note={LIST_NOTES[current]} />
    </div>
  );
}

const codeFrom = (label: string) => label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);

export function ListEditor({ category, note }: { category: MasterListCategory; note?: string }) {
  const qc = useQueryClient();
  const { role } = useSession().user ?? {};
  const canEdit = role === "admin" || role === "super_admin";
  const q = useListValues(category);
  const refresh = () => void qc.invalidateQueries({ queryKey: ["master-list", category] });
  const tagged = COUNTRY_TAGGED_LISTS.includes(category);
  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState("");
  const [country, setCountry] = useState("");
  const [renaming, setRenaming] = useState<{ code: string; label: string } | null>(null);
  const values = q.data?.values ?? [];
  const active = values.filter((v) => v.active);
  const retired = values.filter((v) => !v.active);
  const Icon = LIST_ICONS[category] ?? Package;

  const add = useMutation({
    mutationFn: () => createListValue(category, { code, label: label.trim(), sortOrder: ((values.at(-1)?.sortOrder ?? 0) + 10), ...(tagged ? { country } : {}) }),
    onSuccess: () => { setLabel(""); setCountry(""); notify.success("Value added"); refresh(); },
    onError: (e) => notify.error("Could not add", errorText(e)),
  });
  const patch = useMutation({
    mutationFn: (p: { code: string; body: { label?: string; sortOrder?: number; active?: boolean } }) => patchListValue(category, p.code, p.body),
    onSuccess: () => { setRenaming(null); refresh(); },
    onError: (e) => notify.error("Could not save", errorText(e)),
  });
  /** Swap two active values; then renumber active values (then retired) 10, 20, 30… where they differ. */
  const move = async (index: number, dir: -1 | 1) => {
    const a = active[index];
    const b = active[index + dir];
    if (!a || !b) return;
    const ordered = [...active];
    ordered[index] = b;
    ordered[index + dir] = a;
    try {
      for (const [i, v] of [...ordered, ...retired].entries()) if (v.sortOrder !== i * 10 + 10) await patchListValue(category, v.code, { sortOrder: i * 10 + 10 });
    } catch (e) {
      notify.error("Could not reorder", errorText(e));
    }
    refresh();
  };
  // SPEC-0019-ADD-002: a country-tagged code starts with the country, so "VAT No" can exist for two countries.
  const code = codeFrom(tagged && country.trim() ? `${country} ${label}` : label);

  const row = (v: MasterListValue, i: number | null) => (
    <li key={v.code} className="group flex flex-wrap items-center gap-2 px-3 py-1.5">
      {renaming?.code === v.code ? (
        <form className="flex flex-1 items-center gap-2" onSubmit={(e) => { e.preventDefault(); patch.mutate({ code: v.code, body: { label: renaming.label.trim() } }); }}>
          <Input aria-label={`New name for ${v.label}`} className="h-8 flex-1" value={renaming.label} onChange={(e) => setRenaming({ code: v.code, label: e.target.value })} autoFocus />
          <Button size="sm" type="submit" disabled={!renaming.label.trim() || patch.isPending}><Check aria-hidden />Save</Button>
          <Button size="sm" type="button" variant="secondary" onClick={() => setRenaming(null)}><X aria-hidden />Cancel</Button>
        </form>
      ) : (
        <>
          <span className={cn("min-w-[9rem] flex-1 break-words text-table", !v.active && "text-muted-foreground")}>
            {v.label}
            {tagged ? <span className="ml-2 inline-flex items-center gap-1 text-label text-muted-foreground"><Globe className="size-3" aria-hidden />{v.country || "Any country"}</span> : null}
          </span>
          {canEdit ? (
            // Shown on hover or keyboard focus on wider screens; always on phones. Always in the tab order.
            <span className="ml-auto flex shrink-0 items-center gap-0.5 transition-opacity sm:gap-1 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
              {i !== null ? (
                <>
                  <Button size="sm" variant="ghost" aria-label={`Move ${v.label} up`} disabled={i === 0} onClick={() => void move(i, -1)}><ArrowUp className="size-4" aria-hidden /></Button>
                  <Button size="sm" variant="ghost" aria-label={`Move ${v.label} down`} disabled={i === active.length - 1} onClick={() => void move(i, 1)}><ArrowDown className="size-4" aria-hidden /></Button>
                </>
              ) : null}
              <Button size="sm" variant="ghost" onClick={() => setRenaming({ code: v.code, label: v.label })}><Pencil aria-hidden /><span className="sr-only sm:not-sr-only">Rename</span></Button>
              <Button size="sm" variant="ghost" disabled={patch.isPending} onClick={() => patch.mutate({ code: v.code, body: { active: !v.active } })}>
                {v.active ? <Archive aria-hidden /> : <ArchiveRestore aria-hidden />}<span className="sr-only sm:not-sr-only">{v.active ? "Retire" : "Restore"}</span>
              </Button>
            </span>
          ) : null}
        </>
      )}
    </li>
  );

  return (
    <Card>
      <CardTitle
        icon={Icon}
        action={canEdit && !adding ? <Button size="sm" variant="secondary" onClick={() => setAdding(true)}><Plus aria-hidden />Add Value</Button> : null}
      >
        {MASTER_LIST_LABELS[category]}
        {q.data ? <span className="ml-1 text-label font-normal text-muted-foreground">· {active.length} active</span> : null}
      </CardTitle>
      <p className="mt-1 text-label text-muted-foreground">Retired values stay on records that already use them and are hidden from new choices.{note ? ` ${note}` : ""}</p>
      {canEdit && adding ? (
        <form className="mt-3 flex flex-wrap items-end gap-2 rounded-md border border-primary/30 bg-primary/5 p-3" onSubmit={(e) => { e.preventDefault(); add.mutate(); }}>
          <Field label="Add a Value" htmlFor={`add-${category}`}><Input id={`add-${category}`} className="w-full sm:w-64" autoFocus value={label} onChange={(e) => setLabel(e.target.value)} /></Field>
          {tagged ? <div className="w-full sm:w-64"><CountryField id={`add-${category}-country`} label="Country (blank = any)" value={country} onChange={setCountry} /></div> : null}
          <Button type="submit" disabled={code.length < 2 || add.isPending}><Plus aria-hidden />Add</Button>
          <Button type="button" variant="ghost" onClick={() => { setAdding(false); setLabel(""); setCountry(""); }}>Done</Button>
          {code.length >= 2 && values.some((v) => v.code === code) ? <span className="w-full text-label text-danger-foreground">That value already exists.</span> : null}
        </form>
      ) : null}
      {q.isLoading ? <LoadingState label="Loading…" /> : (
        <>
          <ul className="mt-3 divide-y divide-border rounded-md border border-border" aria-label={MASTER_LIST_LABELS[category]}>
            {active.map((v, i) => row(v, i))}
            {active.length === 0 ? <li className="px-3 py-2 text-table text-muted-foreground">No values yet.</li> : null}
          </ul>
          {retired.length ? (
            <details className="mt-3 text-table">
              <summary className="cursor-pointer text-label font-medium text-muted-foreground hover:text-foreground">Retired ({retired.length})</summary>
              <ul className="mt-2 divide-y divide-border rounded-md border border-dashed border-border" aria-label={`Retired ${MASTER_LIST_LABELS[category]}`}>
                {retired.map((v) => row(v, null))}
              </ul>
            </details>
          ) : null}
        </>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------- countries

/** A count per office first; search and the office filter drive the table. Records to correct only when there are some. */
function CountriesTab({ office, onOffice }: { office: string; onOffice: (code: string) => void }) {
  const countries = useQuery({ queryKey: ["masters-countries"], queryFn: ({ signal }) => fetchCountries(signal) });
  const mismatches = useQuery({ queryKey: ["masters-country-mismatches"], queryFn: ({ signal }) => fetchCountryMismatches(signal) });
  const [term, setTerm] = useState("");
  const all = countries.data?.countries ?? [];
  const offices = [...new Set(all.map((c) => c.entityCode).filter((c): c is string => !!c))].sort();
  const shown = all.filter((c) => c.name.toLowerCase().includes(term.trim().toLowerCase()) && (!office || c.entityCode === office));
  const path = { company: "/companies", lead: "/leads", enquiry: "/enquiries" } as const;
  const total = mismatches.data?.total ?? 0;
  const tile = (code: string, label: ReactNode, count: number) => (
    <button
      key={code || "all"}
      type="button"
      aria-pressed={office === code}
      className={cn("flex min-w-[8rem] flex-col items-start rounded-lg border bg-card px-4 py-3 text-left shadow-subtle transition-colors hover:bg-accent/40", office === code ? "border-primary/60 ring-1 ring-primary/30" : "border-border")}
      onClick={() => onOffice(code)}
    >
      <span className="text-label font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
      <span className="text-kpi font-semibold tabular-nums text-foreground">{count}</span>
      <span className="text-label text-muted-foreground">{count === 1 ? "country" : "countries"}</span>
    </button>
  );
  return (
    <div className="flex flex-col gap-4">
      {mismatches.isLoading ? null : total > 0 ? (
        <Card className="border-warning-border/50">
          <CardTitle icon={AlertTriangle} action={<span className="text-label font-medium text-warning-foreground">{total} {total === 1 ? "record" : "records"}</span>}>Records to Correct</CardTitle>
          <p className="mt-1 text-label text-muted-foreground">Companies, leads and enquiries whose country is not in the list. Nothing is changed automatically: open the record and choose the country. A lead takes its country from its company.</p>
          <ul className="mt-2 max-h-[40vh] divide-y divide-border overflow-auto">
            {mismatches.data!.mismatches.map((m) => (
              <li key={`${m.kind}-${m.id}`} className="flex flex-wrap items-center gap-2 py-1.5 text-table">
                <span className="inline-flex items-center gap-1 text-label text-muted-foreground">{m.kind === "company" ? <Building2 className="size-3.5" aria-hidden /> : m.kind === "lead" ? <Target className="size-3.5" aria-hidden /> : <Inbox className="size-3.5" aria-hidden />}{m.kind === "company" ? "Company" : m.kind === "lead" ? "Lead" : "Enquiry"}</span>
                <Link className="font-medium text-link-foreground hover:underline" to={`${path[m.kind]}/${m.id}`}>{m.label}</Link>
                <span className="text-muted-foreground">"{m.country}"</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : <Notice icon={Check}>All records use a country from the list.</Notice>}
      {countries.isLoading ? <LoadingState label="Loading countries…" /> : (
        <>
          <div role="group" aria-label="Office" className="flex flex-wrap gap-3">
            {tile("", "All offices", all.length)}
            {offices.map((code) => tile(code, code, all.filter((c) => c.entityCode === code).length))}
          </div>
          <Card>
            <CardTitle icon={Globe} action={<span className="text-label text-muted-foreground">{shown.length} of {all.length}</span>}>Country List</CardTitle>
            <p className="mt-1 text-label text-muted-foreground">The fixed list used on companies and leads. The entity decides which office handles enquiries and leads from that country.</p>
            <div className="relative mt-3 w-full sm:w-72">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" aria-hidden />
              <Input aria-label="Search countries" placeholder="Search" className="pl-8 pr-8" value={term} onChange={(e) => setTerm(e.target.value)} />
              {term ? <button type="button" aria-label="Clear search" className="absolute right-2 top-2 rounded-sm p-0.5 text-muted-foreground hover:text-foreground" onClick={() => setTerm("")}><X className="size-4" aria-hidden /></button> : null}
            </div>
            <div className="mt-3 max-h-[55vh] overflow-auto rounded-md border border-border">
              <table className="w-full text-left text-table">
                <thead className="sticky top-0 bg-muted text-label text-muted-foreground"><tr><th className="px-3 py-2">Country</th><th className="px-3">Office</th></tr></thead>
                <tbody>
                  {shown.map((c) => <tr key={c.name} className="border-t border-border"><td className="px-3 py-1.5">{c.name}</td><td className="px-3">{c.entityCode ? <span className="rounded-md bg-primary/10 px-1.5 py-0.5 font-mono text-label uppercase text-brand-foreground">{c.entityCode}</span> : <span className="text-muted-foreground">—</span>}</td></tr>)}
                  {shown.length === 0 ? <tr><td colSpan={2} className="px-3 py-3 text-muted-foreground">No country matches.</td></tr> : null}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}


import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Package, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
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
import { Button } from "@/components/ui/button";
import { Card, CardHeading } from "@/components/ui/card";
import { EmptyState, LoadingState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { PageHeading } from "@/components/ui/page-heading";
import { StatusBadge } from "@/components/ui/status-badge";
import { useSession } from "@/context/session-context";
import { notify } from "@/lib/notify";

/** SPEC-0019-ADD-001 SCR-001: Masters. Admin and Super Admin; entities and numbering are edited by Super Admin only. */
const TABS = [
  { id: "entities", label: "Entities" },
  { id: "company", label: "Company Lists" },
  { id: "lead", label: "Lead Lists" },
  { id: "countries", label: "Countries" },
] as const;
type TabId = (typeof TABS)[number]["id"];

const errorText = (e: unknown) => (e instanceof Error ? e.message : undefined);
const textareaClass = "w-full rounded-md border border-border bg-card px-3 py-2 text-table text-foreground disabled:opacity-70";
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DOC_LABELS: Record<string, string> = { company: "Company", enquiry: "Website enquiry", opportunity: "Opportunity", sales_order: "Sales order" };

export function MastersPage() {
  const [tab, setTab] = useState<TabId>("entities");
  return (
    <section aria-labelledby="masters-heading" className="flex flex-col gap-4">
      <PageHeading title="Masters" description="Entity details, numbering and the lists used across the CRM." />
      <div role="tablist" aria-label="Masters sections" className="flex flex-wrap gap-1">
        {TABS.map((t) => (
          <Button key={t.id} role="tab" aria-selected={tab === t.id} variant={tab === t.id ? "primary" : "secondary"} size="sm" onClick={() => setTab(t.id)}>{t.label}</Button>
        ))}
      </div>
      {tab === "entities" ? <EntitiesTab /> : null}
      {tab === "company" ? (
        <div className="grid gap-4 xl:grid-cols-2">
          <ListEditor category="industry" />
          <ListEditor category="companyClassification" />
          <ListEditor category="registrationType" note="Each type can belong to one country; a company sees its country's types and the ones for any country." />
        </div>
      ) : null}
      {tab === "lead" ? (
        <div className="grid gap-4 xl:grid-cols-2">
          <ListEditor category="leadSource" />
          <ListEditor category="lostReason" note="Quotation rejection keeps its own five reasons." />
        </div>
      ) : null}
      {tab === "countries" ? <CountriesTab /> : null}
    </section>
  );
}

// ---------------------------------------------------------------- entities

function EntitiesTab() {
  const q = useQuery({ queryKey: ["masters-entities"], queryFn: ({ signal }) => fetchMastersEntities(signal) });
  const [selected, setSelected] = useState<number | null>(null);
  if (q.isLoading) return <LoadingState label="Loading entities…" />;
  if (!q.data?.entities.length) return <EmptyState icon={Package} title="No entities" description="You have no entities assigned." />;
  const entity = q.data.entities.find((e) => e.profile.id === selected) ?? q.data.entities[0]!;
  const canEdit = q.data.canEdit;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        {q.data.entities.map((e) => (
          <Button key={e.profile.id} size="sm" variant={e.profile.id === entity.profile.id ? "primary" : "secondary"} aria-pressed={e.profile.id === entity.profile.id} onClick={() => setSelected(e.profile.id)}>
            {e.profile.name}
          </Button>
        ))}
        {!canEdit ? <span className="text-label text-muted-foreground">Read only. Only a Super Admin can change entity details.</span> : null}
      </div>
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <ProfileCard key={`p${entity.profile.id}`} entity={entity} canEdit={canEdit} />
        <div className="flex flex-col gap-4">
          <SettingsCard key={`s${entity.profile.id}-${entity.settings.version}`} entity={entity} canEdit={canEdit} />
          <NumberingCard entity={entity} canEdit={canEdit} />
          <Card>
            <CardHeading>Countries Served</CardHeading>
            <details className="text-table">
              <summary className="cursor-pointer">{entity.countries.length} countries route enquiries and leads to this entity</summary>
              <p className="mt-2 text-label text-muted-foreground">{entity.countries.join(", ")}</p>
            </details>
          </Card>
        </div>
      </div>
    </div>
  );
}

const PROFILE_FIELDS: Array<{ key: keyof ProfilePatch; label: string; long?: boolean }> = [
  { key: "name", label: "Display Name" },
  { key: "legalName", label: "Legal Name" },
  { key: "address", label: "Address", long: true },
  { key: "tradeLicense", label: "Trade Licence" },
  { key: "trnLabel", label: "Tax number label (for example TRN or GSTIN)" },
  { key: "trn", label: "Tax Number" },
  { key: "website", label: "Website" },
  { key: "email", label: "Email" },
  { key: "phone", label: "Phone" },
  { key: "bankDetailsText", label: "Bank Details", long: true },
  { key: "standardTermsText", label: "Standard Terms", long: true },
];

function ProfileCard({ entity, canEdit }: { entity: MastersEntity; canEdit: boolean }) {
  const qc = useQueryClient();
  const initial = useMemo(() => Object.fromEntries(PROFILE_FIELDS.map((f) => [f.key, entity.profile[f.key] ?? ""])) as Record<keyof ProfilePatch, string>, [entity]);
  const [f, setF] = useState(initial);
  useEffect(() => setF(initial), [initial]);
  const dirty = PROFILE_FIELDS.some((x) => f[x.key] !== initial[x.key]);
  const save = useMutation({
    mutationFn: () => saveEntityProfile(entity.profile.id, Object.fromEntries(PROFILE_FIELDS.filter((x) => f[x.key] !== initial[x.key]).map((x) => [x.key, f[x.key]]))),
    onSuccess: () => { notify.success("Entity details saved"); void qc.invalidateQueries({ queryKey: ["masters-entities"] }); },
    onError: (e) => notify.error("Could not save", errorText(e)),
  });
  return (
    <Card>
      <CardHeading>Entity Details</CardHeading>
      <p className="text-label text-muted-foreground">Code <span className="font-mono">{entity.profile.code}</span>. These details appear on documents for this entity.</p>
      <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        {PROFILE_FIELDS.map((x) => (
          <div key={x.key} className={x.long ? "sm:col-span-2" : undefined}>
            <Field label={x.label} htmlFor={`ep-${x.key}`}>
              {x.long ? (
                <textarea id={`ep-${x.key}`} rows={3} className={textareaClass} disabled={!canEdit} value={f[x.key]} onChange={(e) => setF({ ...f, [x.key]: e.target.value })} />
              ) : (
                <Input id={`ep-${x.key}`} disabled={!canEdit} value={f[x.key]} onChange={(e) => setF({ ...f, [x.key]: e.target.value })} />
              )}
            </Field>
          </div>
        ))}
        {canEdit ? <div className="sm:col-span-2"><Button type="submit" disabled={!dirty || save.isPending}>{save.isPending ? "Saving…" : "Save Details"}</Button></div> : null}
      </form>
    </Card>
  );
}

function SettingsCard({ entity, canEdit }: { entity: MastersEntity; canEdit: boolean }) {
  const qc = useQueryClient();
  const s = entity.settings;
  const [f, setF] = useState({
    baseCurrency: s.baseCurrency,
    timezone: s.timezone,
    financialYearStartMonth: s.financialYearStartMonth === null ? "" : String(s.financialYearStartMonth),
    defaultPaymentTerms: s.defaultPaymentTerms,
    defaultDeliveryTerms: s.defaultDeliveryTerms,
    defaultWarrantyTerms: s.defaultWarrantyTerms,
  });
  const save = useMutation({
    mutationFn: () => saveEntitySettings(entity.profile.id, {
      ...f,
      financialYearStartMonth: f.financialYearStartMonth ? Number(f.financialYearStartMonth) : null,
      expectedVersion: s.version,
    }),
    onSuccess: () => { notify.success("Settings saved"); void qc.invalidateQueries({ queryKey: ["masters-entities"] }); },
    onError: (e) => notify.error("Could not save settings", errorText(e)),
  });
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  return (
    <Card>
      <CardHeading>Settings</CardHeading>
      <p className="text-label text-muted-foreground">
        {s.lastChangedAt ? `Last changed ${new Date(s.lastChangedAt).toLocaleString()}${s.lastChangedBy ? ` by ${s.lastChangedBy}` : ""}.` : "Not changed yet."}
      </p>
      <form className="mt-3 grid gap-3 sm:grid-cols-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Field label="Base Currency" htmlFor="es-cur"><Input id="es-cur" maxLength={3} disabled={!canEdit} value={f.baseCurrency} onChange={(e) => set("baseCurrency")(e.target.value.toUpperCase())} /></Field>
        <Field label="Timezone" htmlFor="es-tz"><Input id="es-tz" placeholder="Asia/Dubai" disabled={!canEdit} value={f.timezone} onChange={(e) => set("timezone")(e.target.value)} /></Field>
        <Field label="Financial Year Starts" htmlFor="es-fy">
          <select id="es-fy" className={selectClass} disabled={!canEdit} value={f.financialYearStartMonth} onChange={(e) => set("financialYearStartMonth")(e.target.value)}>
            <option value="">Not set</option>
            {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
        </Field>
        {(["defaultPaymentTerms", "defaultDeliveryTerms", "defaultWarrantyTerms"] as const).map((k) => (
          <div key={k} className="sm:col-span-3">
            <Field label={k === "defaultPaymentTerms" ? "Default Payment Terms" : k === "defaultDeliveryTerms" ? "Default Delivery Terms" : "Default Warranty Terms"} htmlFor={`es-${k}`}>
              <textarea id={`es-${k}`} rows={2} className={textareaClass} disabled={!canEdit} value={f[k]} onChange={(e) => set(k)(e.target.value)} />
            </Field>
          </div>
        ))}
        {canEdit ? <div className="sm:col-span-3"><Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save Settings"}</Button></div> : null}
      </form>
    </Card>
  );
}

function NumberingCard({ entity, canEdit }: { entity: MastersEntity; canEdit: boolean }) {
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <Card>
      <CardHeading>Numbering</CardHeading>
      <p className="text-label text-muted-foreground">A change applies to new numbers only. Numbers already given never change. Lead and quotation numbers are not configurable yet.</p>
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
                  <td className="text-right">{canEdit ? <Button size="sm" variant="ghost" onClick={() => setEditing(n.documentType)}>Edit</Button> : null}</td>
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
  const preview = `${prefix}${String(row.nextNumber).padStart(padding, "0")}${suffix}`;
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
          <Button size="sm" disabled={!prefix || save.isPending} onClick={submit}>Save</Button>
          <Button size="sm" variant="secondary" onClick={onDone}>Cancel</Button>
        </div>
      </td>
    </tr>
  );
}

// ---------------------------------------------------------------- lists

const codeFrom = (label: string) => label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);

export function ListEditor({ category, note }: { category: MasterListCategory; note?: string }) {
  const qc = useQueryClient();
  const { role } = useSession().user ?? {};
  const canEdit = role === "admin" || role === "super_admin";
  const key = ["master-list", category, "all"];
  const q = useQuery({ queryKey: key, queryFn: ({ signal }) => fetchListValues(category, true, signal) });
  const refresh = () => void qc.invalidateQueries({ queryKey: ["master-list", category] });
  const tagged = COUNTRY_TAGGED_LISTS.includes(category);
  const [label, setLabel] = useState("");
  const [country, setCountry] = useState("");
  const [renaming, setRenaming] = useState<{ code: string; label: string } | null>(null);
  const values = q.data?.values ?? [];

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
  const move = async (index: number, dir: -1 | 1) => {
    const a = values[index];
    const b = values[index + dir];
    if (!a || !b) return;
    // Renumber the two rows so they swap even when their stored orders are equal.
    const low = Math.min(index, index + dir) * 10 + 10;
    try {
      await patchListValue(category, (dir === -1 ? a : b).code, { sortOrder: low });
      await patchListValue(category, (dir === -1 ? b : a).code, { sortOrder: low + 10 });
      for (const [i, v] of values.entries()) if (v !== a && v !== b && v.sortOrder !== i * 10 + 10) await patchListValue(category, v.code, { sortOrder: i * 10 + 10 });
    } catch (e) {
      notify.error("Could not reorder", errorText(e));
    }
    refresh();
  };
  // SPEC-0019-ADD-002: a country-tagged code starts with the country, so "VAT No" can exist for two countries.
  const code = codeFrom(tagged && country.trim() ? `${country} ${label}` : label);

  return (
    <Card>
      <CardHeading>{MASTER_LIST_LABELS[category]}</CardHeading>
      <p className="text-label text-muted-foreground">Retired values stay on records that already use them and are hidden from new choices.{note ? ` ${note}` : ""}</p>
      {q.isLoading ? <LoadingState label="Loading…" /> : (
        <ul className="mt-2 divide-y divide-border" aria-label={MASTER_LIST_LABELS[category]}>
          {values.map((v: MasterListValue, i) => (
            <li key={v.code} className="flex flex-wrap items-center gap-2 py-1.5">
              {renaming?.code === v.code ? (
                <form className="flex flex-1 items-center gap-2" onSubmit={(e) => { e.preventDefault(); patch.mutate({ code: v.code, body: { label: renaming.label.trim() } }); }}>
                  <Input aria-label={`New name for ${v.label}`} className="h-8 flex-1" value={renaming.label} onChange={(e) => setRenaming({ code: v.code, label: e.target.value })} autoFocus />
                  <Button size="sm" type="submit" disabled={!renaming.label.trim() || patch.isPending}>Save</Button>
                  <Button size="sm" type="button" variant="secondary" onClick={() => setRenaming(null)}>Cancel</Button>
                </form>
              ) : (
                <>
                  <span className={`flex-1 text-table ${v.active ? "" : "text-muted-foreground line-through"}`}>{v.label}{tagged ? <span className="ml-2 text-label text-muted-foreground">{v.country || "Any country"}</span> : null}</span>
                  {!v.active ? <StatusBadge tone="neutral">Retired</StatusBadge> : null}
                  {canEdit ? (
                    <span className="flex items-center gap-1">
                      <Button size="sm" variant="ghost" aria-label={`Move ${v.label} up`} disabled={i === 0} onClick={() => void move(i, -1)}><ArrowUp className="size-4" aria-hidden /></Button>
                      <Button size="sm" variant="ghost" aria-label={`Move ${v.label} down`} disabled={i === values.length - 1} onClick={() => void move(i, 1)}><ArrowDown className="size-4" aria-hidden /></Button>
                      <Button size="sm" variant="ghost" onClick={() => setRenaming({ code: v.code, label: v.label })}>Rename</Button>
                      <Button size="sm" variant="ghost" disabled={patch.isPending} onClick={() => patch.mutate({ code: v.code, body: { active: !v.active } })}>{v.active ? "Retire" : "Restore"}</Button>
                    </span>
                  ) : null}
                </>
              )}
            </li>
          ))}
          {values.length === 0 ? <li className="py-2 text-table text-muted-foreground">No values yet.</li> : null}
        </ul>
      )}
      {canEdit ? (
        <form className="mt-3 flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); add.mutate(); }}>
          <Field label="Add a Value" htmlFor={`add-${category}`}><Input id={`add-${category}`} className="w-64" value={label} onChange={(e) => setLabel(e.target.value)} /></Field>
          {tagged ? <div className="w-64"><CountryField id={`add-${category}-country`} label="Country (blank = any)" value={country} onChange={setCountry} /></div> : null}
          <Button type="submit" disabled={code.length < 2 || add.isPending}>Add</Button>
          {code.length >= 2 && values.some((v) => v.code === code) ? <span className="text-label text-danger-foreground">That value already exists.</span> : null}
        </form>
      ) : null}
    </Card>
  );
}

// ---------------------------------------------------------------- countries

function CountriesTab() {
  const countries = useQuery({ queryKey: ["masters-countries"], queryFn: ({ signal }) => fetchCountries(signal) });
  const mismatches = useQuery({ queryKey: ["masters-country-mismatches"], queryFn: ({ signal }) => fetchCountryMismatches(signal) });
  const [term, setTerm] = useState("");
  const shown = (countries.data?.countries ?? []).filter((c) => c.name.toLowerCase().includes(term.trim().toLowerCase()));
  const path = { company: "/companies", lead: "/leads", enquiry: "/enquiries" } as const;
  return (
    <div className="grid items-start gap-4 xl:grid-cols-2">
      <Card>
        <CardHeading>Country List</CardHeading>
        <p className="text-label text-muted-foreground">The fixed list used on companies and leads. The entity decides which office handles enquiries and leads from that country.</p>
        <div className="relative mt-2 w-72">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <Input aria-label="Search countries" placeholder="Search" className="pl-8" value={term} onChange={(e) => setTerm(e.target.value)} />
        </div>
        <div className="mt-2 max-h-[60vh] overflow-auto">
          <table className="w-full text-left text-table">
            <thead className="sticky top-0 bg-card text-label text-muted-foreground"><tr><th className="py-1 pr-3">Country</th><th>Entity</th></tr></thead>
            <tbody>
              {shown.map((c) => <tr key={c.name} className="border-t border-border"><td className="py-1 pr-3">{c.name}</td><td className="uppercase">{c.entityCode ?? "—"}</td></tr>)}
            </tbody>
          </table>
        </div>
      </Card>
      <Card>
        <CardHeading>Records to Correct</CardHeading>
        <p className="text-label text-muted-foreground">Companies, leads and enquiries whose country is not in the list. Nothing is changed automatically: open the record and choose the country. A lead takes its country from its company.</p>
        {mismatches.isLoading ? <LoadingState label="Checking…" /> : (mismatches.data?.mismatches.length ?? 0) === 0 ? (
          <p className="mt-2 text-table">All records use a country from the list.</p>
        ) : (
          <>
            <p className="mt-2 text-table">{mismatches.data!.total} record(s)</p>
            <ul className="mt-1 max-h-[55vh] divide-y divide-border overflow-auto">
              {mismatches.data!.mismatches.map((m) => (
                <li key={`${m.kind}-${m.id}`} className="flex flex-wrap items-center gap-2 py-1.5 text-table">
                  <StatusBadge tone="neutral">{m.kind === "company" ? "Company" : m.kind === "lead" ? "Lead" : "Enquiry"}</StatusBadge>
                  <Link className="underline" to={`${path[m.kind]}/${m.id}`}>{m.label}</Link>
                  <span className="text-muted-foreground">"{m.country}"</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>
    </div>
  );
}

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { ApiError } from "@/api/errors";
import { createCompany, fetchCompanies, fetchDuplicates, type CompanyRow, type CompanySort } from "@/api/companies";
import { fetchLeadOwners } from "@/api/leads";
import { AddressFields, type AddressValue } from "@/components/address-fields";
import { NumberDuplicates, RegistrationRowEditor, emptyRegistration, registrationsValid, type RegistrationDraft } from "@/components/registration-fields";
import { Field, MasterField, selectClass, useMasterLabel, useMasterValues } from "@/components/company-fields";
import { Button } from "@/components/ui/button";
import { DataTable, type DataTableColumn, type SortState } from "@/components/ui/data-table";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { PageHeading } from "@/components/ui/page-heading";
import { StatusBadge } from "@/components/ui/status-badge";
import { RecordCard, RecordCardList } from "@/components/ui/record-card";
import { Skeleton } from "@/components/ui/skeleton";
import { useNarrowScreen } from "@/hooks/use-narrow-screen";
import { useSession } from "@/context/session-context";
import { cn } from "@/lib/cn";
import { formatRelative } from "@/lib/format-relative";
import { notify } from "@/lib/notify";

function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

/** SPEC-0017-ADD-002: list filters kept in the address, so back, reload and shared links keep the view. */
const FILTER_KEYS = ["country", "industry", "classification", "owner"] as const;
type FilterKey = (typeof FILTER_KEYS)[number];
const SORTABLE: Record<string, string> = { company: "name", country: "country", leads: "leads", activity: "activity" };

/** Square initials mark for a company (people get the round Avatar). */
export function CompanyMark({ name }: { name: string }) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const text = ((parts[0]?.[0] ?? "?") + (parts.length > 1 ? parts[1]![0] ?? "" : "")).toUpperCase();
  return <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-label font-semibold text-brand-foreground">{text}</span>;
}

function contactTitle(c: CompanyRow["mainContact"]) {
  return c ? [c.name, c.phone, c.email].filter(Boolean).join(" · ") : undefined;
}

export function CompaniesPage() {
  const { activeEntityId, user } = useSession();
  const narrow = useNarrowScreen();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [creating, setCreating] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const isAdmin = user?.role === "admin" || user?.role === "super_admin";

  const archived = params.get("status") === "archived";
  const page = Math.max(Number(params.get("page")) || 1, 1);
  const sortParam = (params.get("sort") || "name") as CompanySort;
  const filters = Object.fromEntries(FILTER_KEYS.map((k) => [k, params.get(k) ?? ""])) as Record<FilterKey, string>;
  const [search, setSearch] = useState(params.get("q") ?? "");
  const term = useDebounced(search.trim());

  /** Change some address parameters; any change other than the page goes back to page 1. */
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
    queryKey: ["companies", activeEntityId, term, archived, filters, sortParam, page],
    queryFn: ({ signal }) => fetchCompanies(activeEntityId!, {
      q: term, archived, country: filters.country, industry: filters.industry, classification: filters.classification,
      ownerId: filters.owner ? Number(filters.owner) : undefined, sort: sortParam, page,
    }, signal),
    enabled: activeEntityId !== undefined,
    placeholderData: (previous) => previous,
  });
  const owners = useQuery({ queryKey: ["lead-owners", activeEntityId], queryFn: ({ signal }) => fetchLeadOwners(activeEntityId!, signal), enabled: activeEntityId !== undefined && isAdmin });
  const industries = useMasterValues("industry", true) ?? [];
  const classifications = useMasterValues("companyClassification", true) ?? [];
  const industryLabel = useMasterLabel("industry");
  const classificationLabel = useMasterLabel("companyClassification");

  const activeFilters = FILTER_KEYS.filter((k) => filters[k] && (k !== "owner" || isAdmin)).length;
  const anyFilter = activeFilters > 0 || term !== "";
  const clearFilters = () => { setSearch(""); update({ q: null, country: null, industry: null, classification: null, owner: null }); };

  const sort: SortState = { id: Object.keys(SORTABLE).find((k) => SORTABLE[k] === sortParam.replace(/^-/, "")) ?? "company", desc: sortParam.startsWith("-") };
  const onSortChange = (s: SortState) => update({ sort: `${s.desc ? "-" : ""}${SORTABLE[s.id]}` === "name" ? null : `${s.desc ? "-" : ""}${SORTABLE[s.id]}` });

  const subline = (c: CompanyRow) => [c.reference, classificationLabel(c.classification), industryLabel(c.industry)].filter(Boolean);
  const leadsCell = (c: CompanyRow) =>
    c.leadCount === 0 ? <span className="text-muted-foreground">—</span> : (
      <Link className="whitespace-nowrap hover:underline" to={`/leads?companyId=${c.id}`} aria-label={`${c.openLeadCount} open of ${c.leadCount} leads for ${c.legalName}`}>
        <span className="font-medium text-foreground">{c.openLeadCount} open</span><span className="text-muted-foreground"> · {c.leadCount} total</span>
      </Link>
    );
  const activityCell = (c: CompanyRow) =>
    c.lastActivityAt ? <span className="whitespace-nowrap" title={new Date(c.lastActivityAt).toLocaleString()}>{formatRelative(c.lastActivityAt)}</span> : <span className="text-muted-foreground">—</span>;

  const columns = useMemo<Array<DataTableColumn<CompanyRow>>>(() => [
    {
      id: "company", header: "Company", sortable: true, className: "min-w-[13rem] max-w-[15rem] xl:max-w-[28rem]",
      cell: (c) => (
        <div className="flex items-center gap-3">
          <CompanyMark name={c.legalName} />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Link className="truncate font-medium text-foreground hover:text-brand-foreground hover:underline" to={`/companies/${c.id}`} title={c.legalName}>{c.legalName}</Link>
              {c.archivedAt ? <StatusBadge tone="neutral">Archived</StatusBadge> : null}
            </div>
            <div className="truncate text-label text-muted-foreground" title={[c.tradingName, ...subline(c)].filter(Boolean).join(" · ")}>
              {c.tradingName ? <>{c.tradingName} · </> : null}
              <span className="font-mono">{c.reference}</span>
              {subline(c).slice(1).map((s) => <span key={s}> · {s}</span>)}
            </div>
          </div>
        </div>
      ),
    },
    { id: "country", header: "Country", sortable: true, className: "whitespace-nowrap", cell: (c) => c.country || <span className="text-muted-foreground">—</span> },
    {
      // Below 1280 px the contact column is left out so the table fits; phones show it on the cards.
      id: "contact", header: "Main Contact", className: "hidden max-w-[14rem] xl:table-cell",
      cell: (c) => c.mainContact ? <span className="block truncate" title={contactTitle(c.mainContact)}>{c.mainContact.name}</span> : <span className="text-muted-foreground">—</span>,
    },
    { id: "leads", header: "Leads", sortable: true, align: "right", cell: leadsCell },
    { id: "activity", header: "Last Activity", sortable: true, className: "hidden xl:table-cell", cell: activityCell },
    { id: "owner", header: "Owner", cell: (c) => <span className="whitespace-nowrap">{c.ownerName}</span> },
  ], [industryLabel, classificationLabel]); // eslint-disable-line react-hooks/exhaustive-deps

  const filterSelects = (
    <>
      <FilterSelect label="Country" value={filters.country} onChange={(v) => update({ country: v })} all="All Countries"
        options={(list.data?.countries ?? []).map((c) => [c, c])} />
      <FilterSelect label="Industry" value={filters.industry} onChange={(v) => update({ industry: v })} all="All Industries"
        options={industries.map((v) => [v.code, v.active ? v.label : `${v.label} (retired)`])} />
      <FilterSelect label="Classification" value={filters.classification} onChange={(v) => update({ classification: v })} all="All Classifications"
        options={classifications.map((v) => [v.code, v.active ? v.label : `${v.label} (retired)`])} />
      {isAdmin ? (
        <FilterSelect label="Owner" value={filters.owner} onChange={(v) => update({ owner: v })} all="All Owners"
          options={(owners.data?.owners ?? []).map((o) => [String(o.id), o.name])} />
      ) : null}
    </>
  );

  const toolbar = (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <Input aria-label="Search companies" placeholder="Search name or reference" className="pl-8 pr-8" value={search} onChange={(e) => setSearch(e.target.value)} />
          {search ? (
            <button type="button" aria-label="Clear search" className="absolute right-2 top-2 rounded-sm p-0.5 text-muted-foreground hover:text-foreground" onClick={() => setSearch("")}>
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
        {narrow ? (
          <Button variant="secondary" size="sm" onClick={() => setFiltersOpen(true)}>
            <SlidersHorizontal aria-hidden="true" />Filters{activeFilters ? ` (${activeFilters})` : ""}
          </Button>
        ) : filterSelects}
        <div role="group" aria-label="Show" className="ml-auto flex overflow-hidden rounded-md border border-input text-label font-label">
          {([["active", "Active"], ["archived", "Archived"]] as const).map(([value, text]) => {
            const on = (value === "archived") === archived;
            return (
              <button key={value} type="button" aria-pressed={on}
                className={cn("px-3 py-1.5 transition-colors duration-[var(--motion-duration-hover)]", on ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-accent/40")}
                onClick={() => update({ status: value === "archived" ? "archived" : null })}>
                {text}
              </button>
            );
          })}
        </div>
      </div>
      {anyFilter ? (
        <div className="flex items-center gap-2 text-label text-muted-foreground">
          <span>{list.data ? `${list.data.total} ${list.data.total === 1 ? "company matches" : "companies match"}` : "Filtering…"}</span>
          <Button variant="ghost" size="sm" onClick={clearFilters}>Clear Filters</Button>
        </div>
      ) : null}
    </>
  );

  const empty = (
    <EmptyState
      icon={Building2}
      title={anyFilter ? "No companies match these filters" : archived ? "No archived companies" : "No companies yet"}
      description={anyFilter ? "Try another search or clear the filters." : archived ? "Archived companies appear here." : "Create the first company to start adding leads."}
      action={anyFilter ? <Button variant="secondary" size="sm" onClick={clearFilters}>Clear Filters</Button> : undefined}
    />
  );

  const rows = list.data?.items ?? [];
  const pagination = list.data ? { page, pageSize: list.data.pageSize, total: list.data.total, noun: list.data.total === 1 ? "company" : "companies", onPageChange: (p: number) => update({ page: p > 1 ? String(p) : null }) } : undefined;

  return (
    <div className="flex flex-col gap-4">
      <PageHeading
        title={list.data && !anyFilter && !archived ? `Companies · ${list.data.total}` : "Companies"}
        description="Customer companies in the active entity. Every lead belongs to one company."
        actions={<Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" aria-hidden="true" />New Company</Button>}
      />
      {list.isError ? <p role="alert" className="text-danger-foreground">Could not load companies. {list.error instanceof ApiError ? list.error.message : ""}</p> : null}
      {narrow ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3 shadow-subtle">{toolbar}</div>
          {list.isLoading ? <Skeleton className="h-28 w-full" /> : rows.length === 0 ? empty : (
            <RecordCardList label="Companies">
              {rows.map((c) => (
                <RecordCard
                  key={c.id}
                  onClick={() => navigate(`/companies/${c.id}`)}
                  title={
                    <div className="flex items-center gap-2">
                      <CompanyMark name={c.legalName} />
                      <div className="min-w-0">
                        <Link className="block truncate font-medium text-foreground hover:underline" to={`/companies/${c.id}`}>{c.legalName}</Link>
                        <div className="truncate text-label font-normal text-muted-foreground"><span className="font-mono">{c.reference}</span>{subline(c).slice(1).map((s) => <span key={s}> · {s}</span>)}</div>
                      </div>
                    </div>
                  }
                  badge={c.archivedAt ? <StatusBadge tone="neutral">Archived</StatusBadge> : null}
                  fields={[["Country", c.country], ["Contact", c.mainContact ? <span title={contactTitle(c.mainContact)}>{c.mainContact.name}</span> : ""], ["Leads", c.leadCount ? leadsCell(c) : ""], ["Last Activity", c.lastActivityAt ? activityCell(c) : ""], ["Owner", c.ownerName]]}
                />
              ))}
            </RecordCardList>
          )}
          {pagination && pagination.total > pagination.pageSize ? (
            <div className="flex items-center justify-between text-label text-muted-foreground">
              <Button variant="ghost" size="sm" aria-label="Previous page" disabled={page <= 1} onClick={() => pagination.onPageChange(page - 1)}>Previous</Button>
              <span role="status" aria-live="polite">Page {page} of {Math.ceil(pagination.total / pagination.pageSize)}</span>
              <Button variant="ghost" size="sm" aria-label="Next page" disabled={page * pagination.pageSize >= pagination.total} onClick={() => pagination.onPageChange(page + 1)}>Next</Button>
            </div>
          ) : null}
          <Dialog open={filtersOpen} onClose={() => setFiltersOpen(false)} title="Filter Companies">
            <div className="flex flex-col gap-3">
              {filterSelects}
              <div className="flex justify-end gap-2">
                {activeFilters ? <Button variant="ghost" onClick={clearFilters}>Clear Filters</Button> : null}
                <Button onClick={() => setFiltersOpen(false)}>Done</Button>
              </div>
            </div>
          </Dialog>
        </div>
      ) : (
        <DataTable
          label="Companies"
          columns={columns}
          rows={rows}
          getRowId={(c) => String(c.id)}
          sort={sort}
          onSortChange={onSortChange}
          onRowClick={(c) => navigate(`/companies/${c.id}`)}
          loading={list.isLoading || list.isFetching}
          empty={empty}
          toolbar={toolbar}
          pagination={pagination}
        />
      )}
      {creating ? <CreateCompanyDialog onClose={() => setCreating(false)} /> : null}
    </div>
  );
}

function FilterSelect({ label, value, onChange, all, options }: { label: string; value: string; onChange: (v: string) => void; all: string; options: Array<[string, ReactNode]> }) {
  const known = options.some(([v]) => v === value);
  return (
    <select aria-label={`Filter by ${label.toLowerCase()}`} className={cn(selectClass, "h-9 w-full sm:w-40 truncate", value && "border-primary/60 text-foreground")} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{all}</option>
      {value && !known ? <option value={value}>{value}</option> : null}
      {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
    </select>
  );
}

/**
 * Shared by the Companies list and the new-lead company picker. `onCreated` replaces the default
 * redirect to the company page. `forLead` (new-lead page): the address is required, because a lead
 * copies it and cannot be created without line 1, city and state (review 2026-12-23).
 * SPEC-0017-ADD-003: wide dialog in three sections (Company, Contact Details, Address) with the
 * actions pinned at the bottom; the address uses the shared AddressFields with a State list.
 */
export function CreateCompanyDialog({ onClose, onCreated, initial, forLead = false }: { onClose: () => void; onCreated?: (company: { id: number; reference: string; legalName: string }) => void; initial?: Partial<{ legalName: string; country: string; website: string; phone: string; email: string }>; forLead?: boolean }) {
  const { activeEntityId } = useSession();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [f, setF] = useState({ legalName: initial?.legalName ?? "", tradingName: "", industry: "", classification: "prospect", website: initial?.website ?? "", phone: initial?.phone ?? "", email: initial?.email ?? "" });
  const [addr, setAddr] = useState<AddressValue>({ country: initial?.country ?? "", state: "", city: "", postalCode: "", line1: "", line2: "" });
  const [regs, setRegs] = useState<RegistrationDraft[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const { country: addressCountry, ...addressRest } = addr;
  const hasAddress = Object.values(addressRest).some((v) => v.trim() !== "");
  const name = useDebounced(f.legalName, 400);
  const country = useDebounced(addressCountry, 400);
  const dup = useQuery({
    queryKey: ["company-duplicates", activeEntityId, name, country, f.website],
    queryFn: ({ signal }) => fetchDuplicates(activeEntityId!, { legalName: name, country, website: f.website }, signal),
    enabled: activeEntityId !== undefined && name.trim().length >= 3,
  });
  const create = useMutation({
    mutationFn: () => {
      const registrations = regs.filter((r) => r.type || r.number.trim()).map((r) => ({ type: r.type, number: r.number, expiresAt: r.expiresAt || null }));
      const body = { ...f, country: addressCountry, ...(registrations.length ? { registrations } : {}) };
      return createCompany(activeEntityId!, hasAddress ? { ...body, address: { ...addressRest, country: addressCountry } } : body);
    },
    onSuccess: ({ company }) => { void qc.invalidateQueries({ queryKey: ["companies"] }); notify.success("Company created", company.reference); onClose(); if (onCreated) onCreated(company); else navigate(`/companies/${company.id}`); },
    onError: (e) => { if (e instanceof ApiError && e.field) setErrors({ [e.field]: e.message }); else notify.error("Could not create company", e instanceof Error ? e.message : undefined); },
  });
  const matches = dup.data?.matches ?? [];
  const addressErrors = { country: errors.country, state: errors["address.state"] ?? errors.state, city: errors["address.city"] ?? errors.city, line1: errors["address.line1"] ?? errors.line1 };

  return (
    <Dialog
      open
      size="lg"
      onClose={onClose}
      title="New Company"
      description={forLead ? "Company Name, Country and the address are needed for the lead. Contacts can be added after." : "Company Name and Country are required. Address and contacts can be added after."}
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="create-company-form" disabled={create.isPending || !registrationsValid(regs)}>{create.isPending ? "Creating…" : "Create Company"}</Button>
        </>
      }
    >
      <form id="create-company-form" className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); setErrors({}); create.mutate(); }}>
        <FormSection title="Company">
          <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
            <Field label="Company Name" htmlFor="c-legal" error={errors.legalName}><Input id="c-legal" required autoFocus value={f.legalName} onChange={(e) => set("legalName")(e.target.value)} /></Field>
            <Field label="Trading Name" htmlFor="c-trading"><Input id="c-trading" value={f.tradingName} onChange={(e) => set("tradingName")(e.target.value)} /></Field>
            <MasterField id="c-industry" label="Industry" category="industry" value={f.industry} onChange={set("industry")} error={errors.industry} />
            <MasterField id="c-class" label="Classification" category="companyClassification" value={f.classification} onChange={set("classification")} error={errors.classification} />
          </div>
          {matches.length > 0 ? (
            <div role="status" className="rounded-md border border-warning-border/40 bg-warning-surface p-3 text-table text-warning-foreground">
              <p className="font-medium">Possible duplicates. You can still continue.</p>
              <ul className="mt-1 list-disc pl-5">
                {matches.map((m) => (
                  <li key={m.id}><Link className="underline" to={`/companies/${m.id}`} target="_blank">{m.legalName} ({m.reference})</Link> — {m.tier === "strong" ? "Likely the same company" : "Possible match"}: {m.reasons.join(", ")}{m.archived ? " · archived" : ""}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </FormSection>
        <FormSection title="Contact Details">
          <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-3">
            <Field label="Email" htmlFor="c-email" error={errors.email}><Input id="c-email" type="email" value={f.email} onChange={(e) => set("email")(e.target.value)} /></Field>
            <Field label="Phone" htmlFor="c-phone"><Input id="c-phone" value={f.phone} onChange={(e) => set("phone")(e.target.value)} /></Field>
            <Field label="Website" htmlFor="c-web"><Input id="c-web" value={f.website} onChange={(e) => set("website")(e.target.value)} /></Field>
          </div>
        </FormSection>
        <FormSection title="Address" hint={forLead ? undefined : "Optional, except Country"}>
          <AddressFields idPrefix="c" value={addr} onChange={setAddr} required={forLead} countryRequired errors={addressErrors} />
        </FormSection>
        <FormSection title="Tax and Registration" hint="Optional">
          {regs.map((r, i) => (
            <RegistrationRowEditor
              key={i}
              idPrefix={`c-reg-${i}`}
              value={r}
              country={addressCountry}
              error={errors[`registrations.${i}.number`] ?? errors[`registrations.${i}.type`]}
              onChange={(next) => setRegs((p) => p.map((x, j) => (j === i ? next : x)))}
              onRemove={() => setRegs((p) => p.filter((_, j) => j !== i))}
            />
          ))}
          <NumberDuplicates entityId={activeEntityId} numbers={regs.map((r) => r.number)} />
          <div>
            <Button type="button" variant="secondary" size="sm" onClick={() => setRegs((p) => [...p, emptyRegistration()])}>Add Number</Button>
          </div>
          {regs.length === 0 ? <p className="text-label text-muted-foreground">For example the TRN or Trade Licence No in the UAE, or the GSTIN in India. The types follow the Country above.</p> : null}
        </FormSection>
      </form>
    </Dialog>
  );
}

/** A titled group of fields inside a form dialog (SPEC-0017-ADD-003). */
function FormSection({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3" aria-label={title}>
      <div className="flex items-baseline justify-between gap-2 border-b border-border pb-1.5">
        <h3 className="text-label font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>
        {hint ? <span className="text-label text-muted-foreground">{hint}</span> : null}
      </div>
      {children}
    </section>
  );
}

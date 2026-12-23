import { useQuery } from "@tanstack/react-query";
import { AlertCircle, Building2, CalendarClock, Plus, Search, SlidersHorizontal, Target, X } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import {
  LEAD_FORM_FILTERS, LEAD_FORM_FILTER_LABELS, LEAD_STATUSES, LEAD_STATUS_LABELS, REQUIREMENT_TYPES, REQUIREMENT_TYPE_LABELS, formatDealValue, type Lead,
} from "@testron/shared";
import { ApiError } from "@/api/errors";
import { LEAD_SORT_KEYS, fetchLeadOwners, fetchLeads } from "@/api/leads";
import { NEW_LEAD_PATH } from "@/app/nav-config";
import { selectClass, useMasterValues } from "@/components/company-fields";
import { REQUIREMENT_TYPE_ICONS } from "@/components/requirement-form/type-icons";
import { Button } from "@/components/ui/button";
import { DataTable, type DataTableColumn, type SortState } from "@/components/ui/data-table";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { PageHeading } from "@/components/ui/page-heading";
import { RecordCard, RecordCardList } from "@/components/ui/record-card";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import { useSession } from "@/context/session-context";
import { useNarrowScreen } from "@/hooks/use-narrow-screen";
import { cn } from "@/lib/cn";
import { formatDate, formatDateTime } from "@/lib/format-date";
import { formatRelative } from "@/lib/format-relative";
import { LEAD_STATUS_TONE } from "@/lib/lead-status-tone";
import { CompanyMark } from "./companies-page";

function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

/** The filters kept in the address (SPEC-0004-ADD-005), besides the search and the company. */
const FILTER_KEYS = ["status", "requirementType", "source", "ownerId", "followUp", "form"] as const;
const OPEN = (l: Lead) => l.status !== "won" && l.status !== "lost";

/** A filter select: highlighted when set; the label is also its accessible name. */
function FilterSelect({ label, value, onChange, all, options }: { label: string; value: string; onChange: (v: string) => void; all: string; options: Array<[string, ReactNode]> }) {
  return (
    <select aria-label={label} className={cn(selectClass, "h-9 w-full truncate sm:w-[8.5rem]", value && "border-primary/60 text-foreground")} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{all}</option>
      {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
    </select>
  );
}

/** Requirement types as small icon chips; the names are in the title and for screen readers. */
function RequirementChips({ lead }: { lead: Lead }) {
  if (!lead.requirementTypes.length) return <span className="text-muted-foreground">—</span>;
  const names = lead.requirementTypes.map((t) => REQUIREMENT_TYPE_LABELS[t]).join(", ");
  return (
    <span className="flex flex-wrap gap-1" title={names}>
      {lead.requirementTypes.map((t) => {
        const Icon = REQUIREMENT_TYPE_ICONS[t];
        return <span key={t} className="flex size-6 items-center justify-center rounded-md bg-muted text-muted-foreground"><Icon className="size-3.5" aria-hidden /></span>;
      })}
      <span className="sr-only">{names}</span>
    </span>
  );
}

/** Next follow-up: overdue in the warning colour with an icon; nothing for closed leads. */
function FollowUpCell({ lead }: { lead: Lead }) {
  if (!lead.nextFollowUpAt || !OPEN(lead)) return <span className="text-muted-foreground">—</span>;
  const overdue = new Date(lead.nextFollowUpAt).getTime() < Date.now();
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap", overdue && "font-medium text-warning-foreground")} title={formatDateTime(lead.nextFollowUpAt)}>
      {overdue ? <AlertCircle className="size-3.5" aria-hidden /> : <CalendarClock className="size-3.5 text-muted-foreground" aria-hidden />}
      {overdue ? <span className="sr-only">Overdue: </span> : null}
      {formatDate(lead.nextFollowUpAt)}
    </span>
  );
}

function UnreadDot({ lead }: { lead: Lead }) {
  return lead.unread ? <span className="size-2 shrink-0 rounded-full bg-primary" title="New activity"><span className="sr-only">New activity</span></span> : null;
}

function LeadCell({ lead }: { lead: Lead }) {
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-1.5">
        <UnreadDot lead={lead} />
        <Link className="font-mono text-label font-semibold text-brand-foreground hover:underline" to={`/leads/${lead.id}`}>{lead.leadNumber}</Link>
      </div>
      <div className="truncate text-label text-muted-foreground">{lead.contactPerson || "No contact"}</div>
    </div>
  );
}

function CompanyCell({ lead }: { lead: Lead }) {
  if (!lead.company) return <span>{lead.companyName}</span>;
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <CompanyMark name={lead.company.legalName} />
      <div className="min-w-0">
        <Link className="block truncate font-medium text-foreground hover:text-brand-foreground hover:underline" to={`/companies/${lead.company.id}`} title={lead.company.legalName}>{lead.company.legalName}</Link>
        <div className="truncate font-mono text-label text-muted-foreground">{lead.company.reference}</div>
      </div>
    </div>
  );
}

/** Last change; the created time when a row has none. */
const updatedOf = (l: Lead) => l.updatedAt || l.createdAt;
const dealText = (l: Lead) => (l.dealValueMinor != null && l.dealCurrency ? formatDealValue(l.dealValueMinor, l.dealCurrency) : "");

/**
 * SPEC-0004 SCR-001: leads in the active entity, with the company on every row. CHG-000046 layout
 * (like the Companies list): the shared table in a card with the search and filters in its toolbar,
 * lead number with contact, company mark, status, requirement icons, follow-up, deal value, owner
 * and last update; cards and a Filters dialog on phones. Same filters, address parameters and API.
 */
export function LeadsPage() {
  const { activeEntityId, user } = useSession();
  const navigate = useNavigate();
  // SPEC-0004-ADD-005: filters live in the address, so dashboard links, back and reload keep the view.
  const [params, setParams] = useSearchParams();
  const get = (k: string) => params.get(k) ?? "";
  const update = (patch: Record<string, string | null>) => setParams((prev) => {
    const next = new URLSearchParams(prev);
    for (const [k, v] of Object.entries(patch)) { if (v) next.set(k, v); else next.delete(k); }
    if (!("page" in patch)) next.delete("page");
    return next;
  }, { replace: true });
  const companyId = Number(get("companyId")) || undefined;
  const status = get("status");
  const ownerId = get("ownerId");
  const requirementType = get("requirementType");
  const source = get("source");
  const followUp = get("followUp");
  const form = get("form");
  const page = Math.max(Number(get("page")) || 1, 1);
  // SPEC-0004-ADD-013: column sort in the address; none means the server's default order
  // (latest updated first, or soonest follow-up first under the follow-up filter).
  const sortParam = (LEAD_SORT_KEYS as readonly string[]).includes(get("sort").replace(/^-/, "")) ? get("sort") : "";
  const sort: SortState = sortParam
    ? { id: sortParam.replace(/^-/, ""), desc: sortParam.startsWith("-") }
    : followUp ? { id: "followUp", desc: false } : { id: "updated", desc: true };
  const onSortChange = (s: SortState) => {
    const isDefault = followUp ? s.id === "followUp" && !s.desc : s.id === "updated" && s.desc;
    update({ sort: isDefault ? null : `${s.desc ? "-" : ""}${s.id}` });
  };
  const [search, setSearch] = useState(get("q"));
  const [filtersOpen, setFiltersOpen] = useState(false);
  const narrow = useNarrowScreen();
  const sources = useMasterValues("leadSource", true) ?? [];
  const term = useDebounced(search);
  useEffect(() => { if (term.trim() !== get("q")) update({ q: term.trim() || null }); }, [term]); // eslint-disable-line react-hooks/exhaustive-deps
  const isAdmin = user?.role === "admin" || user?.role === "super_admin";
  const activeFilters = FILTER_KEYS.filter((k) => get(k) && (k !== "ownerId" || isAdmin)).length;
  const anyFilter = !!(term || activeFilters || companyId);
  const clearFilters = () => { setSearch(""); setParams(sortParam ? { sort: sortParam } : {}, { replace: true }); };
  const owners = useQuery({ queryKey: ["lead-owners", activeEntityId], queryFn: ({ signal }) => fetchLeadOwners(activeEntityId!, signal), enabled: activeEntityId !== undefined && isAdmin });
  const list = useQuery({
    queryKey: ["leads", activeEntityId, term, status, ownerId, requirementType, source, companyId, followUp, form, sortParam, page],
    queryFn: ({ signal }) => fetchLeads(activeEntityId!, { search: term, status, ownerId, requirementType, source, companyId, followUp, form, page, sort: sortParam || undefined, timezone: followUp ? Intl.DateTimeFormat().resolvedOptions().timeZone : undefined }, signal),
    enabled: activeEntityId !== undefined,
    placeholderData: (previous) => previous,
  });
  const rows = list.data?.leads ?? [];
  const companyName = companyId ? rows.find((l) => l.company?.id === companyId)?.company?.legalName ?? "this company" : "";

  const columns = useMemo<Array<DataTableColumn<Lead>>>(() => [
    { id: "lead", header: "Lead", sortable: true, className: "min-w-[9rem]", cell: (l) => <LeadCell lead={l} /> },
    { id: "company", header: "Company", sortable: true, className: "min-w-[10rem] max-w-[12rem] xl:min-w-[12rem] xl:max-w-[22rem]", cell: (l) => <CompanyCell lead={l} /> },
    { id: "status", header: "Status", sortable: true, className: "whitespace-nowrap", cell: (l) => <StatusBadge tone={LEAD_STATUS_TONE[l.status]}>{LEAD_STATUS_LABELS[l.status]}</StatusBadge> },
    { id: "requirements", header: "Requirements", className: "hidden xl:table-cell", cell: (l) => <RequirementChips lead={l} /> },
    { id: "followUp", header: "Follow-up", sortable: true, cell: (l) => <FollowUpCell lead={l} /> },
    {
      // Below 1280 px the deal value is left out so the table fits; phones show it on the cards.
      id: "deal", header: "Deal Value", align: "right", className: "hidden whitespace-nowrap xl:table-cell",
      cell: (l) => dealText(l) || <span className="text-muted-foreground">—</span>,
    },
    { id: "owner", header: "Owner", sortable: true, className: "whitespace-nowrap", cell: (l) => l.owner.name },
    { id: "updated", header: "Updated", sortable: true, className: "hidden whitespace-nowrap xl:table-cell", cell: (l) => <span title={formatDateTime(updatedOf(l))}>{formatRelative(updatedOf(l))}</span> },
  ], []);

  const filterSelects = (
    <>
      <FilterSelect label="Status" value={status} onChange={(v) => update({ status: v || null })} all="All Statuses" options={LEAD_STATUSES.map((s) => [s, LEAD_STATUS_LABELS[s]])} />
      <FilterSelect label="Requirement type" value={requirementType} onChange={(v) => update({ requirementType: v || null })} all="All Types" options={REQUIREMENT_TYPES.map((t) => [t, REQUIREMENT_TYPE_LABELS[t]])} />
      <FilterSelect label="Lead source" value={source} onChange={(v) => update({ source: v || null })} all="All Sources" options={sources.map((v) => [v.code, v.active ? v.label : `${v.label} (retired)`])} />
      {isAdmin ? <FilterSelect label="Owner" value={ownerId} onChange={(v) => update({ ownerId: v || null })} all="All Owners" options={(owners.data?.owners ?? []).map((o) => [String(o.id), o.name])} /> : null}
      <FilterSelect label="Follow-up" value={followUp} onChange={(v) => update({ followUp: v || null })} all="All Follow-Ups" options={[["overdue", "Overdue"], ["due_today", "Due Today"], ["upcoming", "Upcoming"]]} />
      <FilterSelect label="Requirement form" value={form} onChange={(v) => update({ form: v || null })} all="All Forms" options={LEAD_FORM_FILTERS.map((f) => [f, LEAD_FORM_FILTER_LABELS[f]])} />
    </>
  );

  const toolbar = (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-56">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" aria-hidden />
          <Input aria-label="Search leads" placeholder="Search leads" className="pl-8 pr-8" value={search} onChange={(e) => setSearch(e.target.value)} />
          {search ? (
            <button type="button" aria-label="Clear search" className="absolute right-2 top-2 rounded-sm p-0.5 text-muted-foreground hover:text-foreground" onClick={() => setSearch("")}>
              <X className="size-4" aria-hidden />
            </button>
          ) : null}
        </div>
        {narrow ? (
          <Button variant="secondary" size="sm" onClick={() => setFiltersOpen(true)}><SlidersHorizontal aria-hidden />Filters{activeFilters ? ` (${activeFilters})` : ""}</Button>
        ) : filterSelects}
      </div>
      {anyFilter ? (
        <div className="flex flex-wrap items-center gap-2 text-label text-muted-foreground">
          {companyId ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 py-0.5 pl-2.5 pr-1 text-foreground">
              <Building2 className="size-3.5 text-brand-foreground" aria-hidden />Company: {companyName}
              <button type="button" aria-label="Clear Company Filter" className="rounded-full p-0.5 hover:bg-primary/20" onClick={() => update({ companyId: null })}><X className="size-3.5" aria-hidden /></button>
            </span>
          ) : null}
          <span>{list.data ? `${list.data.total} ${list.data.total === 1 ? "lead matches" : "leads match"}` : "Filtering…"}</span>
          <Button variant="ghost" size="sm" onClick={clearFilters}>Clear Filters</Button>
        </div>
      ) : null}
    </>
  );

  const empty = (
    <EmptyState
      icon={Target}
      title={anyFilter ? "No leads match these filters" : "No leads yet"}
      description={anyFilter ? "Try another search or clear the filters." : "Create the first lead from a company."}
      action={anyFilter ? <Button variant="secondary" size="sm" onClick={clearFilters}>Clear Filters</Button> : <Button size="sm" onClick={() => navigate(NEW_LEAD_PATH)}><Plus aria-hidden />New Lead</Button>}
    />
  );
  const pagination = list.data ? { page, pageSize: list.data.perPage, total: list.data.total, noun: list.data.total === 1 ? "lead" : "leads", onPageChange: (p: number) => update({ page: p > 1 ? String(p) : null }) } : undefined;

  return (
    <div className="flex flex-col gap-4">
      <PageHeading
        title={list.data && !anyFilter ? `Leads · ${list.data.total}` : "Leads"}
        description="Every lead belongs to one company. Company details are changed on the company."
        actions={<Button onClick={() => navigate(NEW_LEAD_PATH)}><Plus aria-hidden />New Lead</Button>}
      />
      {list.isError ? <p role="alert" className="text-danger-foreground">Could not load leads. {list.error instanceof ApiError ? list.error.message : ""}</p> : null}
      {narrow ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3 shadow-subtle">{toolbar}</div>
          {list.isLoading ? <Skeleton className="h-28 w-full" /> : rows.length === 0 ? empty : (
            <RecordCardList label="Leads">
              {rows.map((l) => (
                <RecordCard
                  key={l.id}
                  onClick={() => navigate(`/leads/${l.id}`)}
                  title={
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <UnreadDot lead={l} />
                        <Link className="font-mono text-label font-semibold text-brand-foreground hover:underline" to={`/leads/${l.id}`}>{l.leadNumber}</Link>
                      </div>
                      <div className="truncate text-label font-normal text-muted-foreground">{l.contactPerson}</div>
                    </div>
                  }
                  badge={<StatusBadge tone={LEAD_STATUS_TONE[l.status]}>{LEAD_STATUS_LABELS[l.status]}</StatusBadge>}
                  fields={[
                    ["Company", l.company ? <Link className="hover:underline" to={`/companies/${l.company.id}`}>{l.company.legalName}</Link> : l.companyName],
                    ["Requirements", l.requirementTypes.map((t) => REQUIREMENT_TYPE_LABELS[t]).join(", ")],
                    ["Follow-up", l.nextFollowUpAt && OPEN(l) ? <FollowUpCell lead={l} /> : ""],
                    ["Deal Value", dealText(l)],
                    ["Owner", l.owner.name],
                    ["Updated", formatRelative(updatedOf(l))],
                  ]}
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
          <Dialog open={filtersOpen} onClose={() => setFiltersOpen(false)} title="Filter Leads">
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
          label="Leads"
          columns={columns}
          rows={rows}
          getRowId={(l) => String(l.id)}
          onRowClick={(l) => navigate(`/leads/${l.id}`)}
          loading={list.isLoading || list.isFetching}
          empty={empty}
          toolbar={toolbar}
          pagination={pagination}
          sort={sort}
          onSortChange={onSortChange}
        />
      )}
    </div>
  );
}

import { useQuery } from "@tanstack/react-query";
import { AlertCircle, Inbox, Search, UserCheck, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { ApiError } from "@/api/errors";
import { ENQUIRY_STATUS_LABELS, ENQUIRY_STATUS_TONE, OVERDUE_DAYS, fetchEnquiries, isOverdue, type EnquiryRow } from "@/api/enquiries";
import { Button } from "@/components/ui/button";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { PageHeading } from "@/components/ui/page-heading";
import { RecordCard, RecordCardList } from "@/components/ui/record-card";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import { useSession } from "@/context/session-context";
import { useNarrowScreen } from "@/hooks/use-narrow-screen";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format-date";
import { formatRelative } from "@/lib/format-relative";
import { CompanyMark } from "./companies-page";

const TABS = [["open", "Open"], ["new", "New"], ["contacted", "Contacted"], ["closed", "Closed"], ["all", "All"]] as const;

function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

/** Status, with Overdue beside a New enquiry older than the overdue limit (one rule with the dashboard). */
export function EnquiryStatus({ enquiry }: { enquiry: EnquiryRow }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <StatusBadge tone={ENQUIRY_STATUS_TONE[enquiry.status]}>{ENQUIRY_STATUS_LABELS[enquiry.status]}</StatusBadge>
      {isOverdue(enquiry) ? <StatusBadge tone="danger">Overdue</StatusBadge> : null}
    </span>
  );
}

function EnquiryCell({ e }: { e: EnquiryRow }) {
  return (
    <div className="min-w-0">
      <Link className="block truncate font-medium text-brand-foreground hover:underline" to={`/enquiries/${e.id}`}>{e.sourceName || "(no name)"}</Link>
      <div className="truncate text-label text-muted-foreground">{e.sourceEmail}</div>
    </div>
  );
}

function CompanyCell({ e }: { e: EnquiryRow }) {
  if (!e.sourceCompanyName) return <span className="text-muted-foreground">—</span>;
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <CompanyMark name={e.sourceCompanyName} />
      <span className="truncate" title={e.sourceCompanyName}>{e.sourceCompanyName}</span>
    </div>
  );
}

const Received = ({ e }: { e: EnquiryRow }) => <span className="whitespace-nowrap" title={formatDateTime(e.submittedAt)}>{formatRelative(e.submittedAt)}</span>;

/**
 * SPEC-0014-SCR-001: website enquiries waiting to be qualified into leads, or closed. SPEC-0014-ADD-004
 * layout (like the Leads list): the shared table in a card with the status tabs, search and
 * Assigned to Me in its toolbar; name and email, company, country, assignee, status and received
 * time; cards on phones. The tab, search, Assigned to Me and page are kept in the address. Same API.
 */
export function EnquiriesPage() {
  const { activeEntityId } = useSession();
  const navigate = useNavigate();
  // SPEC-0014-ADD-003: the tab is kept in the address, so the dashboard can open it.
  const [params, setParams] = useSearchParams();
  const update = (patch: Record<string, string | null>) => setParams((prev) => {
    const next = new URLSearchParams(prev);
    for (const [k, v] of Object.entries(patch)) { if (v) next.set(k, v); else next.delete(k); }
    if (!("page" in patch)) next.delete("page");
    return next;
  }, { replace: true });
  const raw = params.get("status") ?? "";
  const status: string = TABS.some(([v]) => v === raw) ? raw : "open";
  const mine = params.get("mine") === "1";
  const page = Math.max(Number(params.get("page")) || 1, 1);
  const [search, setSearch] = useState(params.get("q") ?? "");
  const term = useDebounced(search.trim());
  useEffect(() => { if (term !== (params.get("q") ?? "")) update({ q: term || null }); }, [term]); // eslint-disable-line react-hooks/exhaustive-deps
  const narrow = useNarrowScreen();
  const anyFilter = !!(term || mine);
  const clearFilters = () => { setSearch(""); update({ q: null, mine: null }); };

  const list = useQuery({
    queryKey: ["enquiries", activeEntityId, status, term, page, mine],
    queryFn: ({ signal }) => fetchEnquiries(activeEntityId!, { status, q: term, page, mine: mine ? "1" : undefined }, signal),
    enabled: activeEntityId !== undefined,
    placeholderData: (previous) => previous,
  });
  const rows = list.data?.items ?? [];

  const columns = useMemo<Array<DataTableColumn<EnquiryRow>>>(() => [
    { id: "enquiry", header: "Enquiry", className: "min-w-[10rem] max-w-[16rem] xl:min-w-[12rem]", cell: (e) => <EnquiryCell e={e} /> },
    { id: "company", header: "Company", className: "min-w-[10rem] max-w-[16rem] xl:min-w-[12rem] xl:max-w-[22rem]", cell: (e) => <CompanyCell e={e} /> },
    { id: "country", header: "Country", className: "hidden whitespace-nowrap xl:table-cell", cell: (e) => e.sourceCountry || <span className="text-muted-foreground">—</span> },
    { id: "assigned", header: "Assigned to", className: "whitespace-nowrap", cell: (e) => e.assignedToName ?? <span className="text-muted-foreground">Unassigned</span> },
    { id: "status", header: "Status", className: "whitespace-nowrap", cell: (e) => <EnquiryStatus enquiry={e} /> },
    { id: "received", header: "Received", className: "whitespace-nowrap", cell: (e) => <Received e={e} /> },
  ], []);

  const tabs = (
    <div role="tablist" aria-label="Enquiry status" className="inline-flex flex-wrap rounded-md border border-border bg-muted/40 p-0.5">
      {TABS.map(([value, label]) => (
        <button
          key={value}
          type="button"
          role="tab"
          aria-selected={status === value}
          className={cn(
            "rounded-[5px] px-3 py-1.5 text-button font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            status === value && "bg-card text-foreground shadow-subtle",
          )}
          onClick={() => update({ status: value === "open" ? null : value })}
        >
          {label}
        </button>
      ))}
    </div>
  );

  const toolbar = (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {tabs}
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" aria-hidden />
          <Input aria-label="Search enquiries" placeholder="Name, company or email" className="pl-8 pr-8" value={search} onChange={(e) => setSearch(e.target.value)} />
          {search ? (
            <button type="button" aria-label="Clear search" className="absolute right-2 top-2 rounded-sm p-0.5 text-muted-foreground hover:text-foreground" onClick={() => setSearch("")}>
              <X className="size-4" aria-hidden />
            </button>
          ) : null}
        </div>
        <Button variant={mine ? "primary" : "secondary"} size="sm" aria-pressed={mine} onClick={() => update({ mine: mine ? null : "1" })}>
          <UserCheck aria-hidden />Assigned to Me
        </Button>
      </div>
      {anyFilter ? (
        <div className="flex flex-wrap items-center gap-2 text-label text-muted-foreground">
          <span>{list.data ? `${list.data.total} ${list.data.total === 1 ? "enquiry matches" : "enquiries match"}` : "Filtering…"}</span>
          <Button variant="ghost" size="sm" onClick={clearFilters}>Clear Filters</Button>
        </div>
      ) : null}
    </>
  );

  const openTab = status === "new" || status === "open" || status === "contacted";
  const empty = (
    <EmptyState
      icon={Inbox}
      title={anyFilter ? "No enquiries match" : openTab ? "No open enquiries" : "No enquiries found"}
      description={anyFilter ? "Try another search or clear the filters." : openTab ? "New website submissions appear here." : "Nothing in this tab yet."}
      action={anyFilter ? <Button variant="secondary" size="sm" onClick={clearFilters}>Clear Filters</Button> : undefined}
    />
  );
  const pagination = list.data ? { page, pageSize: list.data.pageSize, total: list.data.total, noun: list.data.total === 1 ? "enquiry" : "enquiries", onPageChange: (p: number) => update({ page: p > 1 ? String(p) : null }) } : undefined;

  return (
    <div className="flex flex-col gap-4">
      <PageHeading title="Enquiries" description="Website enquiries for the active entity. Qualify one into a lead under a company, or close it with a reason." />
      {list.isError ? <p role="alert" className="text-danger-foreground">Could not load enquiries. {list.error instanceof ApiError ? list.error.message : ""}</p> : null}
      {narrow ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3 shadow-subtle">{toolbar}</div>
          {list.isLoading ? <Skeleton className="h-28 w-full" /> : rows.length === 0 ? empty : (
            <RecordCardList label="Enquiries">
              {rows.map((e) => (
                <RecordCard
                  key={e.id}
                  onClick={() => navigate(`/enquiries/${e.id}`)}
                  title={<EnquiryCell e={e} />}
                  badge={<EnquiryStatus enquiry={e} />}
                  fields={[["Company", e.sourceCompanyName], ["Country", e.sourceCountry], ["Assigned to", e.assignedToName ?? "Unassigned"], ["Received", <Received key="r" e={e} />]]}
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
        </div>
      ) : (
        <DataTable
          label="Enquiries"
          columns={columns}
          rows={rows}
          getRowId={(e) => String(e.id)}
          onRowClick={(e) => navigate(`/enquiries/${e.id}`)}
          loading={list.isLoading || list.isFetching}
          empty={empty}
          toolbar={toolbar}
          pagination={pagination}
        />
      )}
      <p className="flex items-center gap-1.5 text-label text-muted-foreground">
        <AlertCircle className="size-3.5" aria-hidden />A New enquiry not contacted within {OVERDUE_DAYS} days is marked Overdue.
      </p>
    </div>
  );
}

import { useQuery } from "@tanstack/react-query";
import { Inbox, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ApiError } from "@/api/errors";
import { ageLabel, fetchEnquiries, isOverdue } from "@/api/enquiries";
import { Button } from "@/components/ui/button";
import { EmptyState, LoadingState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { PageHeading } from "@/components/ui/page-heading";
import { StatusBadge } from "@/components/ui/status-badge";
import { RecordCard, RecordCardList } from "@/components/ui/record-card";
import { useNarrowScreen } from "@/hooks/use-narrow-screen";
import { useSession } from "@/context/session-context";

const TABS = [["open", "Open"], ["new", "New"], ["contacted", "Contacted"], ["closed", "Closed"], ["all", "All"]] as const;

/** SPEC-0014-SCR-001: website enquiries waiting to be qualified into leads, or closed. */
export function EnquiriesPage() {
  const { activeEntityId } = useSession();
  // SPEC-0014-ADD-003: the tab is kept in the address, so the dashboard can open it.
  const [params, setParams] = useSearchParams();
  const raw = params.get("status") ?? "";
  const status: string = TABS.some(([v]) => v === raw) ? raw : "open";
  const setStatus = (v: string) => setParams((prev) => { const n = new URLSearchParams(prev); if (v === "open") n.delete("status"); else n.set("status", v); return n; }, { replace: true });
  const [mine, setMine] = useState(false);
  const [search, setSearch] = useState("");
  const narrow = useNarrowScreen();
  const [term, setTerm] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => { const t = setTimeout(() => setTerm(search), 300); return () => clearTimeout(t); }, [search]);
  const list = useQuery({
    queryKey: ["enquiries", activeEntityId, status, term, page, mine],
    queryFn: ({ signal }) => fetchEnquiries(activeEntityId!, { status, q: term, page, mine: mine ? "1" : undefined }, signal),
    enabled: activeEntityId !== undefined,
  });
  const pages = list.data ? Math.max(Math.ceil(list.data.total / list.data.pageSize), 1) : 1;
  return (
    <div className="flex flex-col gap-4">
      <PageHeading title="Enquiries" description="Website enquiries for the active entity. Qualify one into a lead under a company, or close it with a reason." />
      <div className="flex flex-wrap items-end gap-3">
        <div role="tablist" aria-label="Enquiry status" className="flex flex-wrap gap-1">
          {TABS.map(([value, label]) => (
            <Button key={value} role="tab" aria-selected={status === value} variant={status === value ? "primary" : "secondary"} size="sm" onClick={() => { setStatus(value); setPage(1); }}>{label}</Button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-table"><input type="checkbox" checked={mine} onChange={(e) => { setMine(e.target.checked); setPage(1); }} />Assigned to Me</label>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <Input aria-label="Search enquiries" placeholder="Name, company or email" className="pl-8" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </div>
      </div>
      {list.isLoading ? <LoadingState label="Loading enquiries…" /> : null}
      {list.isError ? <p role="alert" className="text-danger-foreground">Could not load enquiries. {list.error instanceof ApiError ? list.error.message : ""}</p> : null}
      {list.data && list.data.items.length === 0 ? <EmptyState icon={Inbox} title={status === "new" || status === "open" ? "No open enquiries" : "No enquiries found"} description={term ? "Nothing matches your search." : "Website submissions appear here."} /> : null}
      {list.data && list.data.items.length > 0 ? (
        <>
          {narrow ? (
            <RecordCardList label="Enquiries">
              {list.data.items.map((e) => (
                <RecordCard
                  key={e.id}
                  title={<Link className="font-medium text-primary hover:underline" to={`/enquiries/${e.id}`}>{e.sourceName || "(no name)"}</Link>}
                  badge={<span className="flex flex-wrap justify-end gap-1"><StatusBadge tone={e.status === "new" ? "info" : e.status === "contacted" ? "warning" : e.status === "qualified" ? "success" : "neutral"}>{e.status === "new" ? "New" : e.status === "contacted" ? "Contacted" : e.status === "qualified" ? "Qualified" : "Rejected"}</StatusBadge>{isOverdue(e) ? <StatusBadge tone="danger">Overdue</StatusBadge> : null}</span>}
                  fields={[["Received", <>{new Date(e.submittedAt).toLocaleString()} <span className="text-muted-foreground">({ageLabel(e.submittedAt)})</span></>], ["Company", e.sourceCompanyName], ["Email", e.sourceEmail], ["Country", e.sourceCountry], ["Assigned to", e.assignedToName ?? "—"]]}
                />
              ))}
            </RecordCardList>
          ) : (
          <table className="w-full text-left text-table">
            <thead className="border-b border-border text-label text-muted-foreground">
              <tr><th className="py-2 pr-3">Received</th><th className="pr-3">Name</th><th className="pr-3">Company</th><th className="pr-3">Email</th><th className="pr-3">Country</th><th className="pr-3">Assigned to</th><th>Status</th></tr>
            </thead>
            <tbody>
              {list.data.items.map((e) => (
                <tr key={e.id} className="border-b border-border/60">
                  <td className="py-2 pr-3">{new Date(e.submittedAt).toLocaleString()}<span className="block text-label text-muted-foreground">{ageLabel(e.submittedAt)}</span></td>
                  <td className="pr-3"><Link className="font-medium text-primary hover:underline" to={`/enquiries/${e.id}`}>{e.sourceName || "(no name)"}</Link></td>
                  <td className="pr-3">{e.sourceCompanyName}</td><td className="pr-3">{e.sourceEmail}</td><td className="pr-3">{e.sourceCountry}</td><td className="pr-3">{e.assignedToName ?? "—"}</td>
                  <td className="flex flex-wrap gap-1"><StatusBadge tone={e.status === "new" ? "info" : e.status === "contacted" ? "warning" : e.status === "qualified" ? "success" : "neutral"}>{e.status === "new" ? "New" : e.status === "contacted" ? "Contacted" : e.status === "qualified" ? "Qualified" : "Rejected"}</StatusBadge>{isOverdue(e) ? <StatusBadge tone="danger">Overdue</StatusBadge> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
          )}
          <div className="flex flex-wrap items-center gap-3 text-table">
            <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
            <span>Page {page} of {pages} · {list.data.total} enquiries</span>
            <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
          </div>
        </>
      ) : null}
    </div>
  );
}

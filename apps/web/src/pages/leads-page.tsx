import { useQuery } from "@tanstack/react-query";
import { Plus, Search, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { LEAD_FORM_FILTERS, LEAD_FORM_FILTER_LABELS, LEAD_STATUSES, LEAD_STATUS_LABELS, REQUIREMENT_TYPES, REQUIREMENT_TYPE_LABELS } from "@testron/shared";
import { StatusBadge } from "@/components/ui/status-badge";
import { LEAD_STATUS_TONE } from "@/lib/lead-status-tone";
import { ApiError } from "@/api/errors";
import { fetchLeadOwners, fetchLeads } from "@/api/leads";
import { useMasterValues } from "@/components/company-fields";
import { RecordCard, RecordCardList } from "@/components/ui/record-card";
import { useNarrowScreen } from "@/hooks/use-narrow-screen";
import { NEW_LEAD_PATH } from "@/app/nav-config";
import { Button } from "@/components/ui/button";
import { EmptyState, LoadingState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { PageHeading } from "@/components/ui/page-heading";
import { useSession } from "@/context/session-context";

const selectClass = "h-9 w-full rounded-md border border-input bg-background px-2 text-table sm:w-auto";

function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

/** SPEC-0004 SCR-001: leads in the active entity, with the company on every row. */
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
  const [search, setSearch] = useState(get("q"));
  const narrow = useNarrowScreen();
  const sources = useMasterValues("leadSource", true) ?? [];
  const term = useDebounced(search);
  useEffect(() => { if (term.trim() !== get("q")) update({ q: term.trim() || null }); }, [term]); // eslint-disable-line react-hooks/exhaustive-deps
  const setPage = (p: number) => update({ page: p > 1 ? String(p) : null });
  const anyFilter = !!(term || status || ownerId || requirementType || source || followUp || form || companyId);
  const isAdmin = user?.role === "admin" || user?.role === "super_admin";
  const owners = useQuery({ queryKey: ["lead-owners", activeEntityId], queryFn: ({ signal }) => fetchLeadOwners(activeEntityId!, signal), enabled: activeEntityId !== undefined && isAdmin });
  const list = useQuery({
    queryKey: ["leads", activeEntityId, term, status, ownerId, requirementType, source, companyId, followUp, form, page],
    queryFn: ({ signal }) => fetchLeads(activeEntityId!, { search: term, status, ownerId, requirementType, source, companyId, followUp, form, page, timezone: followUp ? Intl.DateTimeFormat().resolvedOptions().timeZone : undefined }, signal),
    enabled: activeEntityId !== undefined,
  });
  const pages = list.data ? Math.max(Math.ceil(list.data.total / list.data.perPage), 1) : 1;

  return (
    <div className="flex flex-col gap-4">
      <PageHeading
        title="Leads"
        description="Every lead belongs to one company. Company details are changed on the company."
        actions={<Button onClick={() => navigate(NEW_LEAD_PATH)}><Plus className="h-4 w-4" aria-hidden="true" />New Lead</Button>}
      />
      <div className="flex flex-wrap items-end gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <Input aria-label="Search leads" placeholder="Lead, company or contact" className="pl-8" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select aria-label="Status" className={selectClass} value={status} onChange={(e) => update({ status: e.target.value || null })}>
          <option value="">All Statuses</option>
          {LEAD_STATUSES.map((s) => <option key={s} value={s}>{LEAD_STATUS_LABELS[s]}</option>)}
        </select>
        <select aria-label="Requirement type" className={selectClass} value={requirementType} onChange={(e) => update({ requirementType: e.target.value || null })}>
          <option value="">All Requirements</option>
          {REQUIREMENT_TYPES.map((t) => <option key={t} value={t}>{REQUIREMENT_TYPE_LABELS[t]}</option>)}
        </select>
        <select aria-label="Lead source" className={selectClass} value={source} onChange={(e) => update({ source: e.target.value || null })}>
          <option value="">All Sources</option>
          {sources.map((v) => <option key={v.code} value={v.code}>{v.active ? v.label : `${v.label} (retired)`}</option>)}
        </select>
        {isAdmin ? (
          <select aria-label="Owner" className={selectClass} value={ownerId} onChange={(e) => update({ ownerId: e.target.value || null })}>
            <option value="">All Owners</option>
            {(owners.data?.owners ?? []).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        ) : null}
        <select aria-label="Follow-up" className={selectClass} value={followUp} onChange={(e) => update({ followUp: e.target.value || null })}>
          <option value="">All Follow-Ups</option>
          <option value="overdue">Overdue</option>
          <option value="due_today">Due Today</option>
          <option value="upcoming">Upcoming</option>
        </select>
        <select aria-label="Requirement form" className={selectClass} value={form} onChange={(e) => update({ form: e.target.value || null })}>
          <option value="">All Requirement Forms</option>
          {LEAD_FORM_FILTERS.map((f) => <option key={f} value={f}>{LEAD_FORM_FILTER_LABELS[f]}</option>)}
        </select>
        {companyId ? <Button variant="secondary" size="sm" onClick={() => update({ companyId: null })}>Clear Company Filter</Button> : null}
        {anyFilter ? <Button variant="ghost" size="sm" onClick={() => { setSearch(""); setParams({}, { replace: true }); }}>Clear Filters</Button> : null}
      </div>

      {list.isLoading ? <LoadingState label="Loading leads…" /> : null}
      {list.isError ? <p role="alert" className="text-danger-foreground">Could not load leads. {list.error instanceof ApiError ? list.error.message : ""}</p> : null}
      {list.data && list.data.leads.length === 0 ? (
        <EmptyState icon={Users} title="No leads found" description={anyFilter ? "Nothing matches the filters." : "Create the first lead from a company."} />
      ) : null}
      {list.data && list.data.leads.length > 0 ? (
        <>
          {narrow ? (
            <RecordCardList label="Leads">
              {list.data.leads.map((l) => (
                <RecordCard
                  key={l.id}
                  title={<Link className="font-mono text-label text-primary hover:underline" to={`/leads/${l.id}`}>{l.leadNumber}</Link>}
                  badge={<StatusBadge tone={LEAD_STATUS_TONE[l.status]}>{LEAD_STATUS_LABELS[l.status]}</StatusBadge>}
                  fields={[
                    ["Company", l.company ? <Link className="hover:underline" to={`/companies/${l.company.id}`}>{l.company.legalName}</Link> : l.companyName],
                    ["Contact", l.contactPerson],
                    ["Requirements", l.requirementTypes.length ? l.requirementTypes.map((t) => REQUIREMENT_TYPE_LABELS[t]).join(", ") : "—"],
                    ["Owner", l.owner.name],
                    ["Created", new Date(l.createdAt).toLocaleDateString()],
                  ]}
                />
              ))}
            </RecordCardList>
          ) : (
          <table className="w-full text-left text-table">
            <thead className="border-b border-border text-label text-muted-foreground">
              <tr><th className="py-2 pr-3">Lead</th><th className="pr-3">Company</th><th className="pr-3">Contact</th><th className="pr-3">Status</th><th className="pr-3">Requirements</th><th className="pr-3">Owner</th><th>Created</th></tr>
            </thead>
            <tbody>
              {list.data.leads.map((l) => (
                <tr key={l.id} className="border-b border-border/60">
                  <td className="py-2 pr-3"><Link className="font-mono text-label text-primary hover:underline" to={`/leads/${l.id}`}>{l.leadNumber}</Link></td>
                  <td className="pr-3">
                    {l.company ? <Link className="hover:underline" to={`/companies/${l.company.id}`}><span className="font-mono text-label text-muted-foreground">{l.company.reference}</span> {l.company.legalName}</Link> : l.companyName}
                  </td>
                  <td className="pr-3">{l.contactPerson}</td>
                  <td className="pr-3"><StatusBadge tone={LEAD_STATUS_TONE[l.status]}>{LEAD_STATUS_LABELS[l.status]}</StatusBadge></td>
                  <td className="pr-3">{l.requirementTypes.length ? l.requirementTypes.map((t) => REQUIREMENT_TYPE_LABELS[t]).join(", ") : "—"}</td>
                  <td className="pr-3">{l.owner.name}</td>
                  <td>{new Date(l.createdAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
          )}
          <div className="flex flex-wrap items-center gap-3 text-table">
            <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
            <span>Page {page} of {pages} · {list.data.total} leads</span>
            <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
          </div>
        </>
      ) : null}
    </div>
  );
}

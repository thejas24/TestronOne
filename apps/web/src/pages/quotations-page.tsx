import { useQuery } from "@tanstack/react-query";
import { CalendarClock, CheckCircle2, ClipboardList, FilePen, FileText, Handshake, Hourglass, Plus, Send, ThumbsDown, TimerOff, type LucideIcon } from "lucide-react";
import { Link, useSearchParams } from "react-router";
import { REQUIREMENT_TYPE_LABELS } from "@testron/shared";
import { PART_NAMES, formatMinor } from "@testron/shared/quotation";
import { fetchQuoteStats, fetchQuotes, fetchReadyLeads, type QuoteListItem } from "@/api/quotes";
import { PART_ICONS, QUOTE_STATUS } from "@/components/quote/quote-meta";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, LoadingState } from "@/components/ui/empty-state";
import { PageHeading } from "@/components/ui/page-heading";
import { StatusBadge } from "@/components/ui/status-badge";
import { useSession } from "@/context/session-context";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format-date";

/**
 * SPEC-0005-ADD-002 Phase 4: Quotations. Ready to quote (leads at the Quotation stage with no
 * quotation yet), drafts, waiting for approval, issued and all. Only quotations of leads the user
 * can see are listed (the API applies the same lead visibility as the Leads list).
 */
type Tab = "ready" | "drafts" | "approval" | "issued" | "all";
const TABS: ReadonlyArray<[Tab, string, LucideIcon]> = [
  ["ready", "Ready to Quote", ClipboardList],
  ["drafts", "Drafts", FilePen],
  ["approval", "Awaiting Approval", Hourglass],
  ["issued", "Issued", Send],
  ["all", "All", FileText],
];

const inTab = (tab: Tab, q: QuoteListItem) =>
  tab === "all" ? true : tab === "drafts" ? q.current?.status === "draft" : tab === "approval" ? q.current?.status === "awaiting_approval" : tab === "issued" ? q.current?.status === "issued" : false;

export function QuotationsPage() {
  const { activeEntityId } = useSession();
  const entityId = activeEntityId!;
  const [params, setParams] = useSearchParams();
  const tab = (TABS.find(([t]) => t === params.get("tab"))?.[0] ?? "ready") as Tab;
  const stats = useQuery({ queryKey: ["quotes", "stats", entityId], queryFn: ({ signal }) => fetchQuoteStats(entityId, signal), enabled: activeEntityId !== undefined });
  const ready = useQuery({ queryKey: ["quotes", "ready", entityId], queryFn: ({ signal }) => fetchReadyLeads(entityId, signal), enabled: activeEntityId !== undefined });
  const quotes = useQuery({ queryKey: ["quotes", "list", entityId], queryFn: ({ signal }) => fetchQuotes(entityId, {}, signal), enabled: activeEntityId !== undefined });
  const s = stats.data?.summary;
  const counts: Record<Tab, number | undefined> = {
    ready: s?.readyToQuote,
    drafts: s?.drafts,
    approval: s?.awaitingApproval,
    issued: quotes.data?.quotes.filter((q) => inTab("issued", q)).length,
    all: quotes.data?.quotes.length,
  };
  return (
    <div className="flex flex-col gap-4">
      <PageHeading title="Quotations" description="Prepare quotations for leads at the Quotation stage." actions={<Button asChild><Link to="/quotations/new"><Plus aria-hidden />New Quotation</Link></Button>} />
      {s && (s.expiringThisWeek > 0 || s.awaitingMyApproval > 0) ? (
        <ul className="flex flex-wrap gap-2" aria-label="Needs attention">
          {s.awaitingMyApproval > 0 ? <li><StatusBadge tone="warning">{s.awaitingMyApproval} awaiting your approval</StatusBadge></li> : null}
          {s.expiringThisWeek > 0 ? <li><StatusBadge tone="danger">{s.expiringThisWeek} expiring this week</StatusBadge></li> : null}
        </ul>
      ) : null}
      <div role="tablist" aria-label="Quotations" className="-mx-1 flex gap-1 overflow-x-auto px-1">
        {TABS.map(([t, label, Icon]) => (
          <button
            key={t}
            role="tab"
            type="button"
            aria-selected={tab === t}
            onClick={() => setParams(t === "ready" ? {} : { tab: t }, { replace: true })}
            className={cn("flex shrink-0 items-center gap-1.5 rounded-md border border-transparent px-3 py-1.5 text-button font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", tab === t && "border-border bg-card text-foreground shadow-subtle")}
          >
            <Icon className="size-4" aria-hidden />
            {label}
            {counts[t] !== undefined ? <span className="rounded-full bg-muted px-1.5 text-label tabular-nums">{counts[t]}</span> : null}
          </button>
        ))}
      </div>
      {tab === "ready" ? <ReadyList loading={ready.isLoading} leads={ready.data?.leads ?? []} /> : <QuoteList loading={quotes.isLoading} quotes={(quotes.data?.quotes ?? []).filter((q) => inTab(tab, q))} tab={tab} />}
    </div>
  );
}

function ReadyList({ loading, leads }: { loading: boolean; leads: NonNullable<Awaited<ReturnType<typeof fetchReadyLeads>>>["leads"] }) {
  if (loading) return <LoadingState label="Loading leads…" />;
  if (!leads.length) return <EmptyState icon={CheckCircle2} title="No lead is waiting for a quotation" description="Leads appear here when they move to the Quotation stage." />;
  return (
    <Card className="p-0">
      <ul className="divide-y divide-border" aria-label="Ready to quote">
        {leads.map((l) => (
          <li key={l.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-brand-foreground"><ClipboardList className="size-4" aria-hidden /></span>
            <div className="min-w-0 flex-1">
              <p className="text-table font-medium">
                <Link to={`/leads/${l.id}`} className="font-mono text-link-foreground hover:underline">{l.leadNumber}</Link>
                <span className="text-muted-foreground"> · </span>{l.companyName}
              </p>
              <p className="text-label text-muted-foreground">
                {l.requirementTypes.length ? l.requirementTypes.map((t) => REQUIREMENT_TYPE_LABELS[t]).join(", ") : "No requirement type"} · {l.owner.name}
                {l.frozenAt ? ` · Ready since ${formatDate(l.frozenAt)}` : ""}
              </p>
            </div>
            <Button asChild size="sm"><Link to={`/quotations/new?lead=${l.id}`}><Plus aria-hidden />Create Quotation</Link></Button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function QuoteList({ loading, quotes, tab }: { loading: boolean; quotes: QuoteListItem[]; tab: Tab }) {
  if (loading) return <LoadingState label="Loading quotations…" />;
  if (!quotes.length) {
    const text: Record<Tab, string> = { ready: "", drafts: "No draft is open.", approval: "Nothing is waiting for approval.", issued: "No quotation has been issued yet.", all: "No quotation yet." };
    return <EmptyState icon={FileText} title={text[tab]} />;
  }
  return (
    <Card className="p-0">
      <ul className="divide-y divide-border" aria-label="Quotations">
        {quotes.map((q) => {
          const r = q.current;
          const s = r ? QUOTE_STATUS[r.status] : null;
          const live = q.status === "open" && !q.outcome;
          const left = r?.status === "issued" && r.validUntil ? new Date(r.validUntil).getTime() - Date.now() : null;
          const expired = live && left != null && left < 0;
          const expiring = live && left != null && left >= 0 && left < 7 * 864e5;
          return (
            <li key={q.id}>
              <Link to={`/quotations/${q.id}`} className="flex flex-wrap items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
                <span className="flex shrink-0 gap-1" aria-label={r ? r.parts.map((p) => PART_NAMES[p]).join(", ") : undefined}>
                  {(r?.parts ?? []).map((p) => { const Icon = PART_ICONS[p]; return <span key={p} title={PART_NAMES[p]} className="flex size-7 items-center justify-center rounded-md bg-primary/10 text-brand-foreground"><Icon className="size-3.5" aria-hidden /></span>; })}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-table font-medium">
                    <span className="font-mono">{q.number ?? `Draft for ${q.lead.leadNumber}`}</span>
                    {r ? <span className="text-muted-foreground">{` · Rev ${r.revision}`}</span> : null}
                    <span className="text-muted-foreground"> · </span>{q.lead.companyName}
                  </p>
                  <p className="text-label text-muted-foreground">
                    {q.lead.leadNumber} · {q.lead.owner.name}{r?.createdBy ? ` · started by ${r.createdBy.name}` : ""} · edited {formatDate(r?.updatedAt ?? q.updatedAt)}
                  </p>
                </div>
                <span className="flex shrink-0 flex-col items-end gap-1">
                  {q.status === "won" ? <StatusBadge tone="success"><Handshake className="size-3.5" aria-hidden />Won</StatusBadge> : q.status === "lost" ? <StatusBadge tone="danger"><ThumbsDown className="size-3.5" aria-hidden />Declined</StatusBadge> : s ? <StatusBadge tone={s.tone}>{s.label}</StatusBadge> : null}
                  {q.status === "cancelled" ? <StatusBadge tone="neutral">Cancelled</StatusBadge> : null}
                  {expired ? <StatusBadge tone="danger"><TimerOff className="size-3.5" aria-hidden />Expired</StatusBadge> : null}
                  {r?.beforeTaxMinor != null ? <span className="text-label tabular-nums text-muted-foreground">{formatMinor(r.beforeTaxMinor, r.currency)} {r.currency} before tax</span> : null}
                  {expiring ? <span className="flex items-center gap-1 text-label text-danger-foreground"><CalendarClock className="size-3.5" aria-hidden />Expires {formatDate(r!.validUntil!)}</span> : null}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

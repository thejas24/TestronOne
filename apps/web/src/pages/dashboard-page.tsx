import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  CalendarClock,
  ClipboardList,
  Inbox,
  Mail,
  MessageSquare,
  Percent,
  Phone,
  RefreshCcw,
  ThumbsDown,
  ThumbsUp,
  TrendingDown,
  TrendingUp,
  Users,
  Users2,
} from "lucide-react";
import type { ComponentType } from "react";
import { Cell, Pie, PieChart } from "recharts";
import type { ActivityType, DashboardEnquiries, DashboardRequirementForms, Lead, LeadFormFilter, LeadStatus } from "@testron/shared";
import { ENQUIRY_OVERDUE_DAYS, LEAD_FORM_FILTER_LABELS, LEAD_STATUSES } from "@testron/shared";
import { formatDate, formatDateTime, formatLongDate } from "@/lib/format-date";
import { fetchDashboard } from "@/api/dashboard";
import { ApiError } from "@/api/errors";
import { Link } from "react-router";
import { useSession } from "@/context/session-context";
import { usePermissions } from "@/context/use-permissions";
import { PageHeading } from "@/components/ui/page-heading";
import { Card, CardHeading } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  ChartColorScope,
  ChartContainer,
  ChartLegendContent,
  ChartTooltipContent,
  Tooltip,
} from "@/components/ui/chart";
import { LEAD_STATUS_CHART_CONFIG, LEAD_STATUS_TONE, leadStatusChartKey } from "@/lib/lead-status-tone";
import { usePrefersReducedMotion } from "@/hooks/use-reduced-motion";

function timezone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

function isSameLocalDate(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** Mirrors the backend's own bucket boundary (reminderBuckets.ts: `classifyFollowUp`) using the
 *  browser's local clock/timezone — a client-side read of the same rule, not a new one. */
function followUpBucket(nextFollowUpAt: string | null, now: Date): "overdue" | "due_today" | "upcoming" | null {
  if (!nextFollowUpAt) return null;
  const instant = new Date(nextFollowUpAt);
  if (instant.getTime() < now.getTime()) return "overdue";
  if (isSameLocalDate(instant, now)) return "due_today";
  return "upcoming";
}

const ACTIVITY_ICON: Record<ActivityType, ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>> = {
  note: MessageSquare,
  call: Phone,
  email: Mail,
  meeting: Users2,
  status_change: RefreshCcw,
  follow_up_change: CalendarClock,
};

/**
 * A delta's ARROW direction is the raw numeric change (up if the count increased, down if it
 * decreased) — that is a fact about the number, never about whether the change is good news.
 * Its COLOR is a separate judgment: whether that direction is favorable for THIS metric.
 * `favorableDirection: "increase"` means a rising count is good (e.g. won deals); `"decrease"`
 * means a falling count is good (e.g. lost deals) — so a *rise* in lost deals must show an
 * upward arrow in the DANGER color, not a downward arrow repainted green, which the previous
 * version did by negating the lost-deal delta before rendering it.
 */
function DeltaIndicator({ delta, favorableDirection }: { delta: number; favorableDirection: "increase" | "decrease" }) {
  if (delta === 0) {
    return <span className="text-muted-foreground">No change vs last month</span>;
  }
  const rose = delta > 0;
  const favorable = rose ? favorableDirection === "increase" : favorableDirection === "decrease";
  const colorClass = favorable ? "text-success-foreground" : "text-danger-foreground";
  const Arrow = rose ? TrendingUp : TrendingDown;
  return (
    <span className={`flex items-center gap-1 ${colorClass}`}>
      <Arrow aria-hidden="true" className="h-3.5 w-3.5" />
      {rose ? "+" : "-"}
      {Math.abs(delta)} vs last month
    </span>
  );
}

function KpiCard({
  icon: Icon,
  tone,
  label,
  value,
  caption,
  delta,
  favorableDirection,
  to,
}: {
  icon: typeof Users;
  tone: "neutral" | "danger" | "warning" | "success" | "info";
  label: string;
  value: React.ReactNode;
  /** A short line under the figure, used when the figure alone would mislead (e.g. no closed deals). */
  caption?: string;
  delta?: number;
  favorableDirection?: "increase" | "decrease";
  /** SPEC-0011-ADD-001 R2: the filtered list this figure comes from. */
  to?: string;
}) {
  const toneClass: Record<typeof tone, string> = {
    neutral: "bg-muted text-muted-foreground",
    danger: "bg-danger-surface text-danger-foreground",
    warning: "bg-warning-surface text-warning-foreground",
    success: "bg-success-surface text-success-foreground",
    info: "bg-info-surface text-info-foreground",
  };
  const card = (
    <Card className={`h-full motion-safe:animate-in motion-safe:fade-in motion-safe:duration-[var(--motion-duration-dialog)] ${to ? "transition-colors group-hover:border-primary/40 group-hover:bg-accent/40" : ""}`}>
      <div className="flex items-start justify-between gap-2">
        <CardHeading>{label}</CardHeading>
        <span className={`shrink-0 rounded-md p-1.5 ${toneClass[tone]}`}>
          <Icon aria-hidden="true" className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-2 text-kpi font-heading tabular-nums text-foreground">{value}</p>
      {caption ? <p className="mt-1 text-label font-label text-muted-foreground">{caption}</p> : null}
      {delta !== undefined && favorableDirection && (
        <p className="mt-1 text-label font-label">
          <DeltaIndicator delta={delta} favorableDirection={favorableDirection} />
        </p>
      )}
    </Card>
  );
  return to ? (
    <Link to={to} className="group block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">{card}</Link>
  ) : card;
}

/** A figure inside a card (requirement forms, enquiries); a link when `to` is given. */
function CountTile({ label, value, hint, tone, to }: { label: string; value: number; hint: string; tone: string; to?: string }) {
  const body = (
    <>
      <dt className="text-label text-muted-foreground">{label}</dt>
      <dd className={`mt-1 text-2xl font-semibold tabular-nums ${value > 0 ? tone : "text-muted-foreground"}`}>{value}</dd>
      <dd className="mt-0.5 text-label text-muted-foreground">{hint}</dd>
    </>
  );
  const frame = "block h-full rounded-md border border-border p-3";
  return to ? (
    <div><Link to={to} title={hint} className={`${frame} transition-colors hover:border-primary/40 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`}><dl>{body}</dl></Link></div>
  ) : (
    <div title={hint} className={frame}><dl>{body}</dl></div>
  );
}

/** Customer requirement links on the leads this user can see (SPEC-0004-ADD-002 follow-up). */
function RequirementFormsCard({ counts, linkable }: { counts: DashboardRequirementForms; linkable: boolean }) {
  const items: { key: LeadFormFilter; value: number; hint: string; tone: string }[] = [
    { key: "awaiting_link", value: counts.awaitingLink, hint: "Types ticked, no link created yet", tone: "text-muted-foreground" },
    { key: "sent", value: counts.sent, hint: "Link sent, nothing filled in yet", tone: "text-info-foreground" },
    { key: "in_progress", value: counts.inProgress, hint: "Customer has started filling in", tone: "text-warning-foreground" },
    { key: "submitted", value: counts.submitted, hint: "Answers received", tone: "text-success-foreground" },
    { key: "expired", value: counts.expired, hint: "Link expired before submission", tone: "text-danger-foreground" },
  ];
  return (
    <Card>
      <CardHeading>Customer Requirement Forms</CardHeading>
      <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {items.map((item) => (
          <CountTile key={item.key} label={LEAD_FORM_FILTER_LABELS[item.key]} value={item.value} hint={item.hint} tone={item.tone} to={linkable ? `/leads?form=${item.key}` : undefined} />
        ))}
      </div>
    </Card>
  );
}

/** SPEC-0011-ADD-001 R3: website enquiries of the active entity (in place of Pipeline Value until Quotations exist). */
function EnquiriesCard({ counts }: { counts: DashboardEnquiries }) {
  return (
    <Card>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Inbox aria-hidden="true" className="h-4 w-4 text-muted-foreground" />
          <CardHeading>Enquiries</CardHeading>
        </div>
        <Link to="/enquiries" className="text-table text-link-foreground hover:underline">Open Inbox →</Link>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-3">
        <CountTile label="New" value={counts.new} hint="Waiting to be contacted" tone="text-info-foreground" to="/enquiries?status=new" />
        <CountTile label="Overdue" value={counts.overdue} hint={`New for more than ${ENQUIRY_OVERDUE_DAYS} days`} tone="text-danger-foreground" to="/enquiries?status=new" />
        <CountTile label="Contacted" value={counts.contacted} hint="Contacted, not yet qualified" tone="text-warning-foreground" to="/enquiries?status=contacted" />
        <CountTile label="Handled This Month" value={counts.handledThisMonth} hint="Qualified into a lead or closed" tone="text-success-foreground" to="/enquiries?status=closed" />
      </div>
    </Card>
  );
}

const leadCompany = (lead: Lead) => lead.company?.legalName ?? lead.companyName;

function OpenLeadsPreview({ leads, linkable, showOwner, now }: { leads: Lead[]; linkable: boolean; showOwner: boolean; now: Date }) {
  if (leads.length === 0) {
    return (
      <div className="mt-2">
        <EmptyState title="No open leads" description="Open leads will appear here once created." illustration="no-results" />
      </div>
    );
  }
  return (
    <div className="mt-2 overflow-x-auto">
      <table className="w-full text-table font-table">
        <thead>
          <tr className="border-b border-border text-left text-muted-foreground">
            <th scope="col" className="py-1.5 pr-3 font-normal">Lead</th>
            <th scope="col" className="py-1.5 pr-3 font-normal">Company</th>
            <th scope="col" className="py-1.5 pr-3 font-normal">Contact</th>
            <th scope="col" className="py-1.5 pr-3 font-normal">Status</th>
            {showOwner ? <th scope="col" className="py-1.5 pr-3 font-normal">Owner</th> : null}
            <th scope="col" className="py-1.5 font-normal">Next Follow-Up</th>
          </tr>
        </thead>
        <tbody>
          {/* Server already excludes won/lost from this list (dashboardStats.ts). */}
          {leads.map((lead) => {
            const overdue = followUpBucket(lead.nextFollowUpAt, now) === "overdue";
            return (
              <tr key={lead.id} className="border-b border-border last:border-0">
                <td className="whitespace-nowrap py-1.5 pr-3 font-mono text-label">
                  {linkable ? <Link to={`/leads/${lead.id}`} className="text-link-foreground hover:underline">{lead.leadNumber}</Link> : lead.leadNumber}
                </td>
                <td className="py-1.5 pr-3 text-foreground">{leadCompany(lead)}</td>
                <td className="py-1.5 pr-3 text-muted-foreground">{lead.contactPerson || "—"}</td>
                <td className="py-1.5 pr-3">
                  <StatusBadge tone={LEAD_STATUS_TONE[lead.status]}>
                    {LEAD_STATUS_CHART_CONFIG[leadStatusChartKey(lead.status)]?.label ?? lead.status}
                  </StatusBadge>
                </td>
                {showOwner ? <td className="py-1.5 pr-3 text-muted-foreground">{lead.owner.name}</td> : null}
                <td className={`whitespace-nowrap py-1.5 ${overdue ? "text-danger-foreground" : "text-muted-foreground"}`}>
                  {lead.nextFollowUpAt ? formatDate(lead.nextFollowUpAt) : "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** SPEC-0011-ADD-001 R1: greeting by the time of day, with the user's first name. */
function greeting(now: Date, name: string | undefined) {
  const hour = now.getHours();
  const part = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const raw = name?.trim().split(/\s+/)[0];
  // Names are shown with a capital first letter even when stored in lower case ("thejas").
  const first = raw ? raw.charAt(0).toUpperCase() + raw.slice(1) : undefined;
  return first ? `${part}, ${first}` : part;
}

function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

function LeadDistributionChart({ leadsByStatus }: { leadsByStatus: { status: LeadStatus; label: string; count: number }[] }) {
  const reducedMotion = usePrefersReducedMotion();
  const total = leadsByStatus.reduce((sum, row) => sum + row.count, 0);
  const counts = Object.fromEntries(leadsByStatus.map((row) => [leadStatusChartKey(row.status), row.count]));

  if (total === 0) {
    return (
      <div className="mt-2">
        <EmptyState title="No leads yet" description="The lead distribution chart will appear once leads exist." illustration="no-results" />
      </div>
    );
  }

  const data = leadsByStatus
    .filter((row) => row.count > 0)
    .map((row) => {
      const key = leadStatusChartKey(row.status);
      const share = Math.round((row.count / total) * 100);
      return { name: key, value: row.count, label: row.label, share };
    });

  return (
    // `ChartColorScope` (not `ChartContainer`) is the shared ancestor here, on purpose: it must
    // wrap the chart AND the legend, since both reference the same `--color-<key>` variables —
    // see chart.tsx's doc comment for the scoping bug this fixes.
    <ChartColorScope
      config={LEAD_STATUS_CHART_CONFIG}
      className="mt-2 flex flex-col items-center gap-5 xl:flex-row xl:items-center"
    >
      <div className="relative w-full max-w-[280px] shrink-0">
        <ChartContainer>
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius="60%"
              outerRadius="92%"
              strokeWidth={2}
              isAnimationActive={!reducedMotion}
              animationDuration={600}
            >
              {data.map((entry) => (
                // `style={{ fill: ... }}` rather than the `fill` prop: Recharts renders the
                // latter as a plain SVG attribute, which does not resolve a `var(--color-...)`
                // reference (confirmed live). Each cell carries its own `aria-label`, read by a
                // screen reader that inspects the SVG directly — but verified live, Recharts'
                // Pie only exposes ONE focusable tab stop for the whole chart (its own built-in
                // accessibility layer, the `<g class="recharts-pie">` wrapper), not one per
                // cell: a `tabIndex` set on an individual `<Cell>` is overridden back to `-1` by
                // Recharts' own rendering. Per-slice arrow-key cycling is therefore a genuine,
                // honestly-flagged tooling limitation (see SESSION_HANDOVER.md), not something
                // claimed here — the chart's full data is always available non-visually via
                // `ChartLegendContent` below regardless.
                <Cell
                  key={entry.name}
                  style={{ fill: `var(--color-${entry.name})` }}
                  role="img"
                  aria-label={`${entry.label}: ${entry.value} lead${entry.value === 1 ? "" : "s"}, ${entry.share}% of total`}
                />
              ))}
            </Pie>
            <Tooltip content={<ChartTooltipContent config={LEAD_STATUS_CHART_CONFIG} total={total} />} />
          </PieChart>
        </ChartContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-kpi font-heading tabular-nums text-foreground">{total}</span>
          <span className="text-label font-label text-muted-foreground">leads total</span>
        </div>
      </div>
      <div className="w-full min-w-0 flex-1">
        <ChartLegendContent config={LEAD_STATUS_CHART_CONFIG} counts={counts} total={total} />
        <p className="mt-2 text-label font-label text-muted-foreground">
          Percentages are rounded and may not add up to exactly 100%.
        </p>
      </div>
    </ChartColorScope>
  );
}

export function DashboardPage() {
  const session = useSession();
  const canOpenLeads = usePermissions().hasModule("leads");
  const query = useQuery({
    // Tagged with the active entity so a switch (which clears every non-session query, see
    // session-context.tsx) always triggers a real refetch rather than reusing a stale cache
    // entry for the entity that was active a moment ago — verified live: switching UAE/India
    // never briefly shows the previous entity's figures, since react-query shows its loading
    // skeleton (isLoading) rather than stale data while the new entity's request is in flight.
    queryKey: ["dashboard", session.activeEntityId],
    // The query key above and this request's own `entityId` are the SAME captured value
    // (`session.activeEntityId` read once, here, when this queryFn closure is built for this
    // query-key instance) — not two independent reads that could drift if the session's
    // active entity changes while this request is in flight (CRM-P0-SEC REQ-SEC-01).
    queryFn: ({ signal }) => fetchDashboard(timezone(), session.activeEntityId as number, signal),
    enabled: Boolean(session.activeEntityId),
  });

  if (!session.activeEntityId) {
    return (
      <div>
        <PageHeading title="Dashboard" />
        <div className="mt-4">
          <EmptyState title="No active entity" description="Select an entity above to view its dashboard." />
        </div>
      </div>
    );
  }

  if (query.isLoading) {
    return (
      <div>
        <PageHeading title="Dashboard" />
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6" aria-label="Loading dashboard">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      </div>
    );
  }

  if (query.isError) {
    const err = query.error;
    const message =
      err instanceof ApiError && err.isPermissionDenied
        ? "You do not have access to the dashboard."
        : err instanceof ApiError
          ? err.message
          : "Could not load the dashboard.";
    return (
      <div>
        <PageHeading title="Dashboard" />
        <div className="mt-4">
          <EmptyState title="Unable to show the dashboard" description={message} />
        </div>
      </div>
    );
  }

  const dashboard = query.data?.dashboard;
  if (!dashboard) {
    return (
      <div>
        <PageHeading title="Dashboard" />
        <div className="mt-4">
          <EmptyState title="No data yet" description="Nothing to show for this entity yet." />
        </div>
      </div>
    );
  }

  const { managerKpis } = dashboard;
  const now = new Date();
  const leadsByStatus = LEAD_STATUSES.map(
    (status) => dashboard.leadsByStatus.find((row) => row.status === status) ?? { status, label: status, count: 0 },
  );
  const link = (to: string) => (canOpenLeads ? to : undefined);
  const isSales = session.user?.role === "sales";
  const entityName = session.entities.find((e) => e.id === session.activeEntityId)?.name;
  const summary = [
    dashboard.overdueFollowUpsCount ? plural(dashboard.overdueFollowUpsCount, "follow-up") + " overdue" : "",
    dashboard.dueTodayFollowUpsCount ? `${dashboard.dueTodayFollowUpsCount} due today` : "",
    dashboard.enquiries?.new ? plural(dashboard.enquiries.new, "new enquiry", "new enquiries") : "",
  ].filter(Boolean);

  return (
    <div className="space-y-6">
      <div>
        <PageHeading title={greeting(now, session.user?.name)} description={[entityName, formatLongDate(now)].filter(Boolean).join(" · ")} />
        <p className="mt-1 text-table text-foreground" data-testid="dashboard-summary">{summary.length ? summary.join(" · ") : "Nothing due today."}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <KpiCard icon={Users} tone="info" label="Open Leads" value={dashboard.openLeadsCount} to={link("/leads")} />
        <KpiCard icon={AlertTriangle} tone="danger" label="Overdue Follow-Ups" value={dashboard.overdueFollowUpsCount} to={link("/leads?followUp=overdue")} />
        <KpiCard icon={CalendarClock} tone="warning" label="Due Today" value={dashboard.dueTodayFollowUpsCount} to={link("/leads?followUp=due_today")} />
        <KpiCard
          icon={ThumbsUp}
          tone="success"
          label="Won This Month"
          value={managerKpis.wonThisMonth.current}
          delta={managerKpis.wonThisMonth.delta}
          favorableDirection="increase"
          to={link("/leads?status=won")}
        />
        <KpiCard
          icon={ThumbsDown}
          tone="neutral"
          label="Lost This Month"
          value={managerKpis.lostThisMonth.current}
          delta={managerKpis.lostThisMonth.delta}
          favorableDirection="decrease"
          to={link("/leads?status=lost")}
        />
        <KpiCard
          icon={Percent}
          tone="info"
          label="Win Rate This Month"
          /* Zero closed deals is not a 0% win rate: the backend returns null then (dashboardStats.ts). */
          value={managerKpis.winRatePercent === null ? "—" : `${managerKpis.winRatePercent}%`}
          caption={managerKpis.winRatePercent === null ? "No closed deals this month" : undefined}
        />
      </div>

      {/* SPEC-0011-ADD-001 R4: Pipeline Value is not shown until Quotations are built (its totals
          could not be given in one currency). Enquiries take its place for Leads module holders. */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {dashboard.enquiries ? <EnquiriesCard counts={dashboard.enquiries} /> : null}
        <Card className={dashboard.enquiries ? undefined : "lg:col-span-2"}>
          <div className="flex items-center gap-2">
            <ClipboardList aria-hidden="true" className="h-4 w-4 text-muted-foreground" />
            <CardHeading>Lead Distribution</CardHeading>
          </div>
          <LeadDistributionChart leadsByStatus={leadsByStatus} />
        </Card>
      </div>

      <Card>
        <div className="flex items-center justify-between gap-3">
          <CardHeading>Open Leads</CardHeading>
          {canOpenLeads ? (
            <Link to="/leads" className="text-table text-link-foreground hover:underline">
              View All{dashboard.openLeadsCount > dashboard.openLeads.length ? ` ${dashboard.openLeadsCount}` : ""} →
            </Link>
          ) : null}
        </div>
        <OpenLeadsPreview leads={dashboard.openLeads} linkable={canOpenLeads} showOwner={!isSales} now={now} />
      </Card>

      {dashboard.requirementForms ? <RequirementFormsCard counts={dashboard.requirementForms} linkable={canOpenLeads} /> : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <div className="flex items-center justify-between gap-3">
            <CardHeading>Follow-Ups Due</CardHeading>
            {canOpenLeads && dashboard.overdueFollowUpsCount > 0 ? (
              <Link to="/leads?followUp=overdue" className="text-table text-link-foreground hover:underline">View Overdue →</Link>
            ) : null}
          </div>
          {dashboard.dueFollowUps.length === 0 ? (
            <div className="mt-2">
              <EmptyState title="No follow-ups due" illustration="no-follow-ups" />
            </div>
          ) : (
            <ul className="mt-2 divide-y divide-border" aria-label="Follow-ups due">
              {dashboard.dueFollowUps.map((lead) => {
                const bucket = followUpBucket(lead.nextFollowUpAt, now);
                return (
                  <li key={lead.id} className="flex items-center justify-between gap-3 py-1.5 text-table font-table">
                    <span className="flex min-w-0 items-baseline gap-2">
                      {canOpenLeads ? (
                        <Link to={`/leads/${lead.id}`} className="shrink-0 font-mono text-label text-link-foreground hover:underline">{lead.leadNumber}</Link>
                      ) : <span className="shrink-0 font-mono text-label">{lead.leadNumber}</span>}
                      <span className="min-w-0 truncate text-foreground">{leadCompany(lead)}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      {bucket === "overdue" && <StatusBadge tone="danger">Overdue</StatusBadge>}
                      {bucket === "due_today" && <StatusBadge tone="warning">Due Today</StatusBadge>}
                      <span className="whitespace-nowrap text-muted-foreground">
                        {lead.nextFollowUpAt ? formatDate(lead.nextFollowUpAt) : "—"}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeading>Recent Activity</CardHeading>
          {/* Server already orders these most-recent-first (dashboardStats.ts). */}
          {dashboard.recentActivities.length === 0 ? (
            <div className="mt-2">
              <EmptyState title="No recent activity" />
            </div>
          ) : (
            <ul className="mt-2 divide-y divide-border" aria-label="Recent activity">
              {dashboard.recentActivities.map((activity) => {
                const Icon = ACTIVITY_ICON[activity.type];
                return (
                  <li key={activity.id} className="flex items-start gap-2 py-1.5 text-table font-table">
                    <Icon aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    <div className="min-w-0">
                      <p className="text-foreground">{activity.summary}</p>
                      <p className="text-muted-foreground">
                        {canOpenLeads ? (
                          <Link to={`/leads/${activity.lead.id}`} className="font-mono text-label text-link-foreground hover:underline">{activity.lead.leadNumber}</Link>
                        ) : <span className="font-mono text-label">{activity.lead.leadNumber}</span>}
                        {" · "}{activity.lead.companyName} · {activity.creator.name} · {formatDateTime(activity.createdAt)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

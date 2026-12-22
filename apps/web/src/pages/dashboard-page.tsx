import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  CalendarClock,
  CircleDollarSign,
  ClipboardList,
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
import type { ActivityType, DashboardRequirementForms, Lead, LeadStatus } from "@testron/shared";
import { LEAD_STATUSES } from "@testron/shared";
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
  delta,
  favorableDirection,
}: {
  icon: typeof Users;
  tone: "neutral" | "danger" | "warning" | "success" | "info";
  label: string;
  value: React.ReactNode;
  delta?: number;
  favorableDirection?: "increase" | "decrease";
}) {
  const toneClass: Record<typeof tone, string> = {
    neutral: "bg-muted text-muted-foreground",
    danger: "bg-danger-surface text-danger-foreground",
    warning: "bg-warning-surface text-warning-foreground",
    success: "bg-success-surface text-success-foreground",
    info: "bg-info-surface text-info-foreground",
  };
  return (
    <Card className="motion-safe:animate-in motion-safe:fade-in motion-safe:duration-[var(--motion-duration-dialog)]">
      <div className="flex items-start justify-between">
        <CardHeading>{label}</CardHeading>
        <span className={`rounded-md p-1.5 ${toneClass[tone]}`}>
          <Icon aria-hidden="true" className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-2 text-kpi font-heading tabular-nums text-foreground">{value}</p>
      {delta !== undefined && favorableDirection && (
        <p className="mt-1 text-label font-label">
          <DeltaIndicator delta={delta} favorableDirection={favorableDirection} />
        </p>
      )}
    </Card>
  );
}

/** Customer requirement links on the leads this user can see (SPEC-0004-ADD-002 follow-up). */
function RequirementFormsCard({ counts }: { counts: DashboardRequirementForms }) {
  const items: { label: string; value: number; hint: string; tone: string }[] = [
    { label: "Awaiting link", value: counts.awaitingLink, hint: "Types ticked, no link created yet", tone: "text-muted-foreground" },
    { label: "Sent", value: counts.sent, hint: "Link sent, nothing filled in yet", tone: "text-info-foreground" },
    { label: "In progress", value: counts.inProgress, hint: "Customer has started filling in", tone: "text-warning-foreground" },
    { label: "Submitted", value: counts.submitted, hint: "Answers received", tone: "text-success-foreground" },
    { label: "Expired", value: counts.expired, hint: "Link expired before submission", tone: "text-danger-foreground" },
  ];
  return (
    <Card>
      <CardHeading>Customer requirement forms</CardHeading>
      <dl className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {items.map((item) => (
          <div key={item.label} className="rounded-md border border-border p-3" title={item.hint}>
            <dt className="text-label text-muted-foreground">{item.label}</dt>
            <dd className={`mt-1 text-2xl font-semibold tabular-nums ${item.value > 0 ? item.tone : "text-muted-foreground"}`}>{item.value}</dd>
            <dd className="mt-0.5 text-label text-muted-foreground">{item.hint}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function OpenLeadsPreview({ leads, linkable }: { leads: Lead[]; linkable: boolean }) {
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
            <th scope="col" className="py-1.5 pr-3 font-normal">Company</th>
            <th scope="col" className="py-1.5 pr-3 font-normal">Contact</th>
            <th scope="col" className="py-1.5 pr-3 font-normal">Status</th>
            <th scope="col" className="py-1.5 pr-3 font-normal">Owner</th>
            <th scope="col" className="py-1.5 font-normal">Next follow-up</th>
          </tr>
        </thead>
        <tbody>
          {/* Server already excludes won/lost from this list (dashboardStats.ts: `status: {
              notIn: ["won", "lost"] }`) — no re-filtering needed here. Rows link to the lead
              when the user holds the leads module. */}
          {leads.map((lead) => (
            <tr key={lead.id} className="border-b border-border last:border-0">
              <td className="py-1.5 pr-3 text-foreground">
                {linkable ? <Link to={`/leads/${lead.id}`} className="hover:underline">{lead.companyName}</Link> : lead.companyName}
              </td>
              <td className="py-1.5 pr-3 text-muted-foreground">{lead.contactPerson || "—"}</td>
              <td className="py-1.5 pr-3">
                <StatusBadge tone={LEAD_STATUS_TONE[lead.status]}>
                  {LEAD_STATUS_CHART_CONFIG[leadStatusChartKey(lead.status)]?.label ?? lead.status}
                </StatusBadge>
              </td>
              <td className="py-1.5 pr-3 text-muted-foreground">{lead.owner.name}</td>
              <td className="py-1.5 text-muted-foreground">
                {lead.nextFollowUpAt ? new Date(lead.nextFollowUpAt).toLocaleDateString() : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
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
      className="mt-2 flex flex-col items-center gap-5 lg:flex-row lg:items-center"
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

  return (
    <div className="space-y-6">
      <PageHeading title="Dashboard" description={session.entities.find((e) => e.id === session.activeEntityId)?.name} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <KpiCard icon={Users} tone="info" label="Open leads" value={dashboard.openLeadsCount} />
        <KpiCard icon={AlertTriangle} tone="danger" label="Overdue follow-ups" value={dashboard.overdueFollowUpsCount} />
        <KpiCard icon={CalendarClock} tone="warning" label="Due today" value={dashboard.dueTodayFollowUpsCount} />
        <KpiCard
          icon={ThumbsUp}
          tone="success"
          label="Won this month"
          value={managerKpis.wonThisMonth.current}
          delta={managerKpis.wonThisMonth.delta}
          favorableDirection="increase"
        />
        <KpiCard
          icon={ThumbsDown}
          tone="neutral"
          label="Lost this month"
          value={managerKpis.lostThisMonth.current}
          delta={managerKpis.lostThisMonth.delta}
          favorableDirection="decrease"
        />
        <KpiCard
          icon={Percent}
          tone="info"
          label="Win rate this month"
          /* Zero closed deals is not the same fact as a 0% win rate — distinguished explicitly
             rather than letting `null` fall through arithmetic into a fabricated "0%" (the
             backend already encodes this: dashboardStats.ts only computes a rate when
             `closedThisMonth > 0`, otherwise returning `null`). */
          value={managerKpis.winRatePercent === null ? "No closed deals yet" : `${managerKpis.winRatePercent}%`}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <div className="flex items-center gap-2">
            <CircleDollarSign aria-hidden="true" className="h-4 w-4 text-muted-foreground" />
            <CardHeading>Pipeline value</CardHeading>
          </div>
          {/* The numeric totals are WITHHELD, not shown as an "approximate" figure:
              Quotation.currency is a free-text field per quotation (schema.prisma) with no
              entity-level default enforced — quotationDefaults.ts itself sets different
              defaults per entity ("USD" / "INR"), so "UAE" cannot be assumed to mean AED.
              pipelineValueReport.ts sums `grandTotal` across quotations without checking they
              share one currency, and the API response carries no currency field at all for this
              total. A sum of amounts in different currencies is not a meaningful monetary figure
              — calling it "approximate" implied it was still a real number in some single unit,
              which it is not. Each labeled row below shows an unavailable-value indicator
              instead of a number, rather than one combined block replacing both labels — so
              "Open pipeline value" and "Weighted forecast" both stay visible as the figures they
              are, just not computable yet. Flagged as a known limitation (see
              SESSION_HANDOVER.md) rather than fixed, since fixing it needs a backend change
              outside this sprint's scope. */}
          <dl className="mt-2 space-y-1.5">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-label font-label text-muted-foreground">Open pipeline value</dt>
              <dd className="text-table font-table text-muted-foreground">Unavailable</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-label font-label text-muted-foreground">Weighted forecast</dt>
              <dd className="text-table font-table text-muted-foreground">Unavailable</dd>
            </div>
          </dl>
          <p className="mt-2.5 flex items-start gap-1.5 text-label font-label text-warning-foreground">
            <AlertTriangle aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Currency not verified — the underlying quotations may use different currencies, so
            no total is shown.
          </p>
        </Card>

        <Card>
          <div className="flex items-center gap-2">
            <ClipboardList aria-hidden="true" className="h-4 w-4 text-muted-foreground" />
            <CardHeading>Lead distribution</CardHeading>
          </div>
          <LeadDistributionChart leadsByStatus={leadsByStatus} />
        </Card>
      </div>

      <Card>
        <div className="flex items-center justify-between gap-3">
          <CardHeading>Open leads</CardHeading>
          {canOpenLeads ? (
            <Link to="/leads" className="text-table text-link-foreground hover:underline">
              View all{dashboard.openLeadsCount > dashboard.openLeads.length ? ` ${dashboard.openLeadsCount}` : ""} →
            </Link>
          ) : null}
        </div>
        <OpenLeadsPreview leads={dashboard.openLeads} linkable={canOpenLeads} />
      </Card>

      {dashboard.requirementForms ? <RequirementFormsCard counts={dashboard.requirementForms} /> : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeading>Follow-ups due</CardHeading>
          {dashboard.dueFollowUps.length === 0 ? (
            <div className="mt-2">
              <EmptyState title="No follow-ups due" illustration="no-follow-ups" />
            </div>
          ) : (
            <ul className="mt-2 divide-y divide-border">
              {dashboard.dueFollowUps.map((lead) => {
                const bucket = followUpBucket(lead.nextFollowUpAt, now);
                return (
                  <li key={lead.id} className="flex items-center justify-between gap-3 py-1.5 text-table font-table">
                    <span className="min-w-0 truncate text-foreground">{lead.companyName}</span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      {bucket === "overdue" && <StatusBadge tone="danger">Overdue</StatusBadge>}
                      {bucket === "due_today" && <StatusBadge tone="warning">Due today</StatusBadge>}
                      <span className="text-muted-foreground">
                        {lead.nextFollowUpAt ? new Date(lead.nextFollowUpAt).toLocaleDateString() : "—"}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeading>Recent activity</CardHeading>
          {/* Server already orders these most-recent-first (dashboardStats.ts); rendered in the
              order received, not re-sorted. */}
          {dashboard.recentActivities.length === 0 ? (
            <div className="mt-2">
              <EmptyState title="No recent activity" />
            </div>
          ) : (
            <ul className="mt-2 divide-y divide-border">
              {dashboard.recentActivities.map((activity) => {
                const Icon = ACTIVITY_ICON[activity.type];
                return (
                  <li key={activity.id} className="flex items-start gap-2 py-1.5 text-table font-table">
                    <Icon aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    <div className="min-w-0">
                      <p className="text-foreground">{activity.summary}</p>
                      <p className="text-muted-foreground">
                        {activity.lead.customerName} · {activity.creator.name} ·{" "}
                        {new Date(activity.createdAt).toLocaleString(undefined, {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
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

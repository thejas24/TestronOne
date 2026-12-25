import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CalendarCheck,
  CalendarClock,
  ChartPie,
  CheckCircle2,
  ClipboardList,
  Clock,
  FilePen,
  FileText,
  History,
  Hourglass,
  Inbox,
  Link2,
  Mail,
  MailCheck,
  MessageSquare,
  PenLine,
  Percent,
  Phone,
  PhoneCall,
  Plus,
  RefreshCcw,
  Send,
  ThumbsDown,
  ThumbsUp,
  TimerOff,
  TrendingDown,
  TrendingUp,
  Users,
  Users2,
  type LucideIcon,
} from "lucide-react";
import type { ComponentType, ReactNode } from "react";
import { Cell, Pie, PieChart } from "recharts";
import type { ActivityType, DashboardEnquiries, DashboardRequirementForms, Lead, LeadFormFilter, LeadStatus } from "@testron/shared";
import { ENQUIRY_OVERDUE_DAYS, LEAD_FORM_FILTER_LABELS, LEAD_STATUSES } from "@testron/shared";
import { formatDate, formatDateTime, formatLongDate } from "@/lib/format-date";
import { fetchDashboard } from "@/api/dashboard";
import { fetchQuoteStats } from "@/api/quotes";
import { formatMinor } from "@testron/shared/quotation";
import { ApiError } from "@/api/errors";
import { Link, useNavigate } from "react-router";
import { useSession } from "@/context/session-context";
import { usePermissions } from "@/context/use-permissions";
import { PageHeading } from "@/components/ui/page-heading";
import { Card } from "@/components/ui/card";
import { CardTitle } from "@/components/company/card-title";
import { Button } from "@/components/ui/button";
import { RecordCard, RecordCardList } from "@/components/ui/record-card";
import { useNarrowScreen } from "@/hooks/use-narrow-screen";
import { NEW_LEAD_PATH } from "@/app/nav-config";
import { cn } from "@/lib/cn";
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

type Tone = "neutral" | "danger" | "warning" | "success" | "info";
const TONE_CLASS: Record<Tone, string> = {
  neutral: "bg-muted text-muted-foreground",
  danger: "bg-danger-surface text-danger-foreground",
  warning: "bg-warning-surface text-warning-foreground",
  success: "bg-success-surface text-success-foreground",
  info: "bg-info-surface text-info-foreground",
};

/** CHG-000054: icon on top, the figure, then the label, so a long label never squeezes the icon. */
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
  icon: LucideIcon;
  tone: Tone;
  label: string;
  value: ReactNode;
  /** A short line under the figure, used when the figure alone would mislead (e.g. no closed deals). */
  caption?: string;
  delta?: number;
  favorableDirection?: "increase" | "decrease";
  /** SPEC-0011-ADD-001 R2: the filtered list this figure comes from. */
  to?: string;
}) {
  const card = (
    <Card className={cn("flex h-full flex-col motion-safe:animate-in motion-safe:fade-in motion-safe:duration-[var(--motion-duration-dialog)]", to && "transition-colors group-hover:border-primary/40 group-hover:bg-accent/40")}>
      <div className="flex items-start justify-between gap-2">
        <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", TONE_CLASS[tone])}>
          <Icon aria-hidden="true" className="size-[18px]" />
        </span>
        {to ? <ArrowUpRight aria-hidden="true" className="size-4 text-muted-foreground opacity-60 transition-opacity group-hover:opacity-100" /> : null}
      </div>
      <p className="mt-3 text-kpi font-heading tabular-nums leading-none text-foreground">{value}</p>
      <p className="mt-1.5 text-table font-medium text-muted-foreground">{label}</p>
      {caption ? <p className="mt-1 text-label font-label text-muted-foreground">{caption}</p> : null}
      {delta !== undefined && favorableDirection && (
        <p className="mt-auto pt-1.5 text-label font-label">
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
function CountTile({ icon: Icon, label, value, hint, tone, to }: { icon: LucideIcon; label: string; value: number; hint: string; tone: string; to?: string }) {
  const body = (
    <>
      <dt className="flex items-center gap-1.5 text-label text-muted-foreground">
        <Icon aria-hidden="true" className={cn("size-3.5 shrink-0", value > 0 ? tone : undefined)} />
        {label}
      </dt>
      <dd className={cn("mt-1 text-2xl font-semibold tabular-nums", value > 0 ? tone : "text-muted-foreground")}>{value}</dd>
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

/** "Open Inbox", "View All" style link at the right of a card title. */
function CardLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="inline-flex shrink-0 items-center gap-1 text-table text-link-foreground hover:underline">
      {children}
      <ArrowRight aria-hidden="true" className="size-3.5" />
    </Link>
  );
}

/** Customer requirement links on the leads this user can see (SPEC-0004-ADD-002 follow-up). */
function RequirementFormsCard({ counts, linkable }: { counts: DashboardRequirementForms; linkable: boolean }) {
  const items: { key: LeadFormFilter; icon: LucideIcon; value: number; hint: string; tone: string }[] = [
    { key: "awaiting_link", icon: Link2, value: counts.awaitingLink, hint: "Types ticked, no link created yet", tone: "text-foreground" },
    { key: "sent", icon: Send, value: counts.sent, hint: "Link sent, nothing filled in yet", tone: "text-info-foreground" },
    { key: "in_progress", icon: PenLine, value: counts.inProgress, hint: "Customer has started filling in", tone: "text-warning-foreground" },
    { key: "submitted", icon: CheckCircle2, value: counts.submitted, hint: "Answers received", tone: "text-success-foreground" },
    { key: "expired", icon: TimerOff, value: counts.expired, hint: "Link expired before submission", tone: "text-danger-foreground" },
  ];
  return (
    <Card>
      <CardTitle icon={ClipboardList}>Customer Requirement Forms</CardTitle>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {items.map((item) => (
          <CountTile key={item.key} icon={item.icon} label={LEAD_FORM_FILTER_LABELS[item.key]} value={item.value} hint={item.hint} tone={item.tone} to={linkable ? `/leads?form=${item.key}` : undefined} />
        ))}
      </div>
    </Card>
  );
}

/**
 * SPEC-0005-ADD-002 Phase 4: quotation counts of the leads this user can see. Open quoted value is
 * the total before tax of issued offers still waiting for the customer, one line per currency.
 */
function QuotationsCard({ entityId, isApprover }: { entityId: number; isApprover: boolean }) {
  const stats = useQuery({ queryKey: ["quotes", "stats", entityId], queryFn: ({ signal }) => fetchQuoteStats(entityId, signal) });
  const s = stats.data?.summary;
  if (!s) return null;
  return (
    <Card>
      <CardTitle icon={FileText} action={<CardLink to="/quotations">Open Quotations</CardLink>}>Quotations</CardTitle>
      <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <CountTile icon={ClipboardList} label="Ready to Quote" value={s.readyToQuote} hint="Leads at the Quotation stage with no quotation yet" tone="text-info-foreground" to="/quotations" />
        <CountTile icon={FilePen} label="Drafts" value={s.drafts} hint="Being prepared" tone="text-foreground" to="/quotations?tab=drafts" />
        <CountTile
          icon={Hourglass}
          label={isApprover ? "Awaiting Your Approval" : "Awaiting Approval"}
          value={isApprover ? s.awaitingMyApproval : s.awaitingApproval}
          hint={isApprover ? "Submitted by someone else, for you to approve" : "Waiting for an Admin to approve"}
          tone="text-warning-foreground"
          to="/quotations?tab=approval"
        />
        <CountTile icon={TimerOff} label="Expiring This Week" value={s.expiringThisWeek} hint="Issued offers whose validity ends within 7 days" tone="text-danger-foreground" to="/quotations?tab=issued" />
      </div>
      <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-table">
        <span className="text-muted-foreground">Open quoted value, before tax:</span>
        {s.openValue.length ? s.openValue.map((v) => <span key={v.currency} className="font-semibold tabular-nums">{formatMinor(v.beforeTaxMinor, v.currency)} {v.currency}</span>) : <span className="text-muted-foreground">None yet</span>}
        {/* SPEC-0005-ADD-004: with more than one currency, the total in the base currency at each quotation's frozen rate. */}
        {s.openValueBase && (s.openValue.length > 1 || (s.openValue[0] && s.openValue[0].currency !== s.openValueBase.currency)) ? (
          <span className="text-muted-foreground">
            In {s.openValueBase.currency}: <span className="font-semibold tabular-nums text-foreground">{formatMinor(s.openValueBase.beforeTaxMinor, s.openValueBase.currency)} {s.openValueBase.currency}</span>
            {s.openValueBase.notConverted ? ` (${s.openValueBase.notConverted} not converted)` : ""}
          </span>
        ) : null}
        {/* CHG-000072: expired offers are not open value; they are counted apart. */}
        {s.expiredNoAnswer ? <span className="text-danger-foreground">Expired, no answer: {s.expiredNoAnswer}</span> : null}
      </p>
    </Card>
  );
}

/** SPEC-0011-ADD-001 R3: website enquiries of the active entity (in place of Pipeline Value until Quotations exist). */
function EnquiriesCard({ counts }: { counts: DashboardEnquiries }) {
  return (
    <Card>
      <CardTitle icon={Inbox} action={<CardLink to="/enquiries">Open Inbox</CardLink>}>Enquiries</CardTitle>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <CountTile icon={Inbox} label="New" value={counts.new} hint="Waiting to be contacted" tone="text-info-foreground" to="/enquiries?status=new" />
        <CountTile icon={Clock} label="Overdue" value={counts.overdue} hint={`New for more than ${ENQUIRY_OVERDUE_DAYS} days`} tone="text-danger-foreground" to="/enquiries?status=new" />
        <CountTile icon={PhoneCall} label="Contacted" value={counts.contacted} hint="Contacted, not yet qualified" tone="text-warning-foreground" to="/enquiries?status=contacted" />
        <CountTile icon={MailCheck} label="Handled This Month" value={counts.handledThisMonth} hint="Qualified into a lead or closed" tone="text-success-foreground" to="/enquiries?status=closed" />
      </div>
    </Card>
  );
}

const leadCompany = (lead: Lead) => lead.company?.legalName ?? lead.companyName;

function statusLabel(lead: Lead) {
  return LEAD_STATUS_CHART_CONFIG[leadStatusChartKey(lead.status)]?.label ?? lead.status;
}

function OpenLeadsPreview({ leads, linkable, showOwner, now }: { leads: Lead[]; linkable: boolean; showOwner: boolean; now: Date }) {
  const narrow = useNarrowScreen();
  const navigate = useNavigate();
  if (leads.length === 0) {
    return (
      <div className="mt-3">
        <EmptyState title="No open leads" description="Open leads will appear here once created." illustration="no-results" />
      </div>
    );
  }
  const followUp = (lead: Lead) => {
    const overdue = followUpBucket(lead.nextFollowUpAt, now) === "overdue";
    return lead.nextFollowUpAt ? <span className={overdue ? "text-danger-foreground" : undefined}>{formatDate(lead.nextFollowUpAt)}</span> : null;
  };
  const number = (lead: Lead) =>
    linkable ? <Link to={`/leads/${lead.id}`} className="font-mono text-label text-link-foreground hover:underline">{lead.leadNumber}</Link> : <span className="font-mono text-label">{lead.leadNumber}</span>;

  if (narrow) {
    return (
      <div className="mt-3">
        <RecordCardList label="Open leads">
          {leads.map((lead) => (
            <RecordCard
              key={lead.id}
              title={<span className="flex flex-col gap-0.5">{number(lead)}<span className="text-foreground">{leadCompany(lead)}</span></span>}
              badge={<StatusBadge tone={LEAD_STATUS_TONE[lead.status]}>{statusLabel(lead)}</StatusBadge>}
              fields={[
                ["Contact", lead.contactPerson || null],
                ["Owner", showOwner ? lead.owner.name : null],
                ["Follow-up", followUp(lead)],
              ]}
              onClick={linkable ? () => navigate(`/leads/${lead.id}`) : undefined}
            />
          ))}
        </RecordCardList>
      </div>
    );
  }
  return (
    <div className="mt-3 overflow-x-auto rounded-md border border-border">
      <table className="w-full text-table font-table">
        <thead className="bg-muted/40">
          <tr className="border-b border-border text-left text-muted-foreground">
            <th scope="col" className="px-3 py-2 font-medium">Lead</th>
            <th scope="col" className="px-3 py-2 font-medium">Company</th>
            <th scope="col" className="px-3 py-2 font-medium">Contact</th>
            <th scope="col" className="px-3 py-2 font-medium">Status</th>
            {showOwner ? <th scope="col" className="px-3 py-2 font-medium">Owner</th> : null}
            <th scope="col" className="px-3 py-2 font-medium">Next Follow-Up</th>
          </tr>
        </thead>
        <tbody>
          {/* Server already excludes won/lost from this list (dashboardStats.ts). */}
          {leads.map((lead) => (
            <tr key={lead.id} className="border-b border-border transition-colors last:border-0 hover:bg-accent/30">
              <td className="whitespace-nowrap px-3 py-2">{number(lead)}</td>
              <td className="px-3 py-2 text-foreground">{leadCompany(lead)}</td>
              <td className="px-3 py-2 text-muted-foreground">{lead.contactPerson || "—"}</td>
              <td className="px-3 py-2">
                <StatusBadge tone={LEAD_STATUS_TONE[lead.status]}>{statusLabel(lead)}</StatusBadge>
              </td>
              {showOwner ? <td className="px-3 py-2 text-muted-foreground">{lead.owner.name}</td> : null}
              <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">{followUp(lead) ?? "—"}</td>
            </tr>
          ))}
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
  const permissions = usePermissions();
  const canOpenLeads = permissions.hasModule("leads");
  const canQuote = permissions.hasModule("quotations");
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
  // CHG-000054: the summary items are chips that open the list they count (when the user has Leads).
  const summary: { key: string; text: string; icon: LucideIcon; tone: Tone; to: string }[] = [
    dashboard.overdueFollowUpsCount ? { key: "overdue", text: plural(dashboard.overdueFollowUpsCount, "follow-up") + " overdue", icon: AlertTriangle, tone: "danger" as const, to: "/leads?followUp=overdue" } : null,
    dashboard.dueTodayFollowUpsCount ? { key: "today", text: `${dashboard.dueTodayFollowUpsCount} due today`, icon: CalendarClock, tone: "warning" as const, to: "/leads?followUp=due_today" } : null,
    dashboard.enquiries?.new ? { key: "enquiries", text: plural(dashboard.enquiries.new, "new enquiry", "new enquiries"), icon: Inbox, tone: "info" as const, to: "/enquiries?status=new" } : null,
  ].filter((x): x is NonNullable<typeof x> => x !== null);

  return (
    <div className="space-y-6">
      <div>
        <PageHeading
          title={greeting(now, session.user?.name)}
          description={[entityName, formatLongDate(now)].filter(Boolean).join(" · ")}
          actions={canOpenLeads ? <Button asChild><Link to={NEW_LEAD_PATH}><Plus aria-hidden />New Lead</Link></Button> : undefined}
        />
        <ul className="mt-2 flex flex-wrap gap-2" aria-label="Today" data-testid="dashboard-summary">
          {summary.length ? summary.map((item) => {
            const inner = (
              <>
                <item.icon aria-hidden="true" className="size-3.5 shrink-0" />
                {item.text}
              </>
            );
            const chip = cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-label font-medium", TONE_CLASS[item.tone]);
            return (
              <li key={item.key}>
                {canOpenLeads ? <Link to={item.to} className={cn(chip, "transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring")}>{inner}</Link> : <span className={chip}>{inner}</span>}
              </li>
            );
          }) : (
            <li className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-label font-medium", TONE_CLASS.success)}>
              <CheckCircle2 aria-hidden="true" className="size-3.5" />
              Nothing due today.
            </li>
          )}
        </ul>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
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
          <CardTitle icon={ChartPie}>Lead Distribution</CardTitle>
          <LeadDistributionChart leadsByStatus={leadsByStatus} />
        </Card>
      </div>

      {canQuote && session.activeEntityId ? <QuotationsCard entityId={session.activeEntityId} isApprover={session.user?.role === "admin" || session.user?.role === "super_admin"} /> : null}

      <Card>
        <CardTitle
          icon={Users}
          action={canOpenLeads ? <CardLink to="/leads">View All{dashboard.openLeadsCount > dashboard.openLeads.length ? ` ${dashboard.openLeadsCount}` : ""}</CardLink> : null}
        >
          Open Leads
        </CardTitle>
        <OpenLeadsPreview leads={dashboard.openLeads} linkable={canOpenLeads} showOwner={!isSales} now={now} />
      </Card>

      {dashboard.requirementForms ? <RequirementFormsCard counts={dashboard.requirementForms} linkable={canOpenLeads} /> : null}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardTitle
            icon={CalendarClock}
            action={canOpenLeads && dashboard.overdueFollowUpsCount > 0 ? <CardLink to="/leads?followUp=overdue">View Overdue</CardLink> : null}
          >
            Follow-Ups Due
          </CardTitle>
          {dashboard.dueFollowUps.length === 0 ? (
            <p className="mt-3 flex items-center gap-2 rounded-md bg-success-surface px-3 py-2.5 text-table text-success-foreground">
              <CalendarCheck aria-hidden="true" className="size-4 shrink-0" />
              <span><span className="font-medium">No follow-ups due</span>. You are all caught up.</span>
            </p>
          ) : (
            <ul className="mt-2 divide-y divide-border" aria-label="Follow-ups due">
              {dashboard.dueFollowUps.map((lead) => {
                const bucket = followUpBucket(lead.nextFollowUpAt, now);
                return (
                  <li key={lead.id} className="flex items-center justify-between gap-3 py-2 text-table font-table">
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
          <CardTitle icon={History}>Recent Activity</CardTitle>
          {/* Server already orders these most-recent-first (dashboardStats.ts). */}
          {dashboard.recentActivities.length === 0 ? (
            <div className="mt-3">
              <EmptyState title="No recent activity" />
            </div>
          ) : (
            <ul className="mt-2 divide-y divide-border" aria-label="Recent activity">
              {dashboard.recentActivities.map((activity) => {
                const Icon = ACTIVITY_ICON[activity.type];
                return (
                  <li key={activity.id} className="flex items-start gap-3 py-2 text-table font-table">
                    <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-brand-foreground">
                      <Icon aria-hidden="true" className="size-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="break-words text-foreground">{activity.summary}</p>
                      <p className="text-label text-muted-foreground">
                        {canOpenLeads ? (
                          <Link to={`/leads/${activity.lead.id}`} className="font-mono text-link-foreground hover:underline">{activity.lead.leadNumber}</Link>
                        ) : <span className="font-mono">{activity.lead.leadNumber}</span>}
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

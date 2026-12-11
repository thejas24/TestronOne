import { useQuery } from "@tanstack/react-query";
import { fetchDashboard } from "@/api/dashboard";
import { ApiError } from "@/api/errors";
import { useSession } from "@/context/session-context";
import { PageHeading } from "@/components/ui/page-heading";
import { Card, CardHeading } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";

function timezone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export function DashboardPage() {
  const session = useSession();
  const query = useQuery({
    // Tagged with the active entity so a switch (which clears every non-session query, see
    // session-context.tsx) always triggers a real refetch rather than reusing a stale cache
    // entry for the entity that was active a moment ago.
    queryKey: ["dashboard", session.activeEntityId],
    queryFn: ({ signal }) => fetchDashboard(timezone(), signal),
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
        <div className="mt-4 grid grid-cols-4 gap-3" aria-label="Loading dashboard">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20" />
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

  const hasOpenLeads = dashboard.openLeadsCount > 0;

  return (
    <div className="space-y-6">
      <PageHeading title="Dashboard" description={session.entities.find((e) => e.id === session.activeEntityId)?.name} />

      <div className="grid grid-cols-4 gap-3">
        <Card>
          <CardHeading>Open leads</CardHeading>
          <p className="mt-1 text-2xl font-semibold text-neutral-800">{dashboard.openLeadsCount}</p>
        </Card>
        <Card>
          <CardHeading>Overdue follow-ups</CardHeading>
          <p className="mt-1 text-2xl font-semibold text-danger-foreground">{dashboard.overdueFollowUpsCount}</p>
        </Card>
        <Card>
          <CardHeading>Due today</CardHeading>
          <p className="mt-1 text-2xl font-semibold text-warning-foreground">{dashboard.dueTodayFollowUpsCount}</p>
        </Card>
        <Card>
          <CardHeading>Win rate this month</CardHeading>
          <p className="mt-1 text-2xl font-semibold text-neutral-800">
            {dashboard.managerKpis.winRatePercent === null ? "—" : `${dashboard.managerKpis.winRatePercent}%`}
          </p>
        </Card>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardHeading>Leads by status</CardHeading>
          {hasOpenLeads ? (
            <ul className="mt-2 space-y-1.5">
              {dashboard.leadsByStatus.map((row) => (
                <li key={row.status} className="flex items-center justify-between text-sm">
                  <span className="text-neutral-800">{row.label}</span>
                  <span className="font-medium text-neutral-800">{row.count}</span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-2">
              <EmptyState title="No leads yet" illustration="no-results" />
            </div>
          )}
        </Card>

        <Card>
          <CardHeading>Pipeline value</CardHeading>
          {/* No currency symbol shown: the backend does not tie a single currency to an
              entity or to this aggregate (each quotation carries its own `currency` field,
              QuotationSummary.currency) — attaching one here would be an unverified
              assumption, not a confirmed fact. Documented as a known limitation. */}
          <p className="mt-1 text-2xl font-semibold text-neutral-800">{dashboard.managerKpis.openPipelineValue.toLocaleString()}</p>
          <p className="text-xs text-neutral-600">Weighted forecast: {dashboard.managerKpis.weightedForecast.toLocaleString()}</p>
        </Card>
      </div>

      <Card>
        <CardHeading>Follow-ups due</CardHeading>
        {dashboard.dueFollowUps.length === 0 ? (
          <div className="mt-2">
            <EmptyState title="No follow-ups due" illustration="no-follow-ups" />
          </div>
        ) : (
          <ul className="mt-2 divide-y divide-neutral-100">
            {dashboard.dueFollowUps.map((lead) => (
              <li key={lead.id} className="flex items-center justify-between py-1.5 text-sm">
                <span className="text-neutral-800">{lead.companyName}</span>
                <span className="text-neutral-600">{lead.nextFollowUpAt ? new Date(lead.nextFollowUpAt).toLocaleDateString() : "—"}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <CardHeading>Recent activity</CardHeading>
        {dashboard.recentActivities.length === 0 ? (
          <div className="mt-2">
            <EmptyState title="No recent activity" />
          </div>
        ) : (
          <ul className="mt-2 divide-y divide-neutral-100">
            {dashboard.recentActivities.map((activity) => (
              <li key={activity.id} className="py-1.5 text-sm">
                <span className="text-neutral-800">{activity.summary}</span>
                <span className="ml-1 text-neutral-600">— {activity.lead.customerName}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

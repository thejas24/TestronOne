/**
 * Design Vision Prototype A — Premium dashboard concept (dev-preview only, synthetic data).
 * Visual direction: the owner-supplied dashboard SVG reference (download (1).svg) — compact
 * sidebar, refined header + entity selector, Testron branding, KPI cards, pipeline/forecast card,
 * a local-SVG lead-distribution donut, an open-leads preview table — used here as a reference
 * for proportions and information density, not copied as a rigid layout. Every value below is
 * explicitly labeled "Not live data" in the section wrapper (see dev-design-vision-page.tsx).
 * No business API connections; no real auth/shell files are touched.
 */
import {
  LayoutDashboard,
  Users,
  FileText,
  Bell,
  Settings2,
  ChevronDown,
  ArrowRight,
} from "lucide-react";
import { LeadDonutChart } from "./lead-donut-chart";
import { ProtoStatusBadge, type ProtoTone } from "./proto-status-badge";

const NAV = [
  { label: "Dashboard", icon: LayoutDashboard, active: true },
  { label: "Leads", icon: Users, active: false },
  { label: "Quotations", icon: FileText, active: false },
  { label: "Reminders", icon: Bell, active: false },
];

const LEADS = [
  { company: "Zayed Manufacturing Group", status: "New" as const, owner: "Local Admin", followUp: "Today" },
  { company: "Sharjah Steel Works LLC", status: "Contacted" as const, owner: "Local Admin", followUp: "Tomorrow" },
  { company: "Falcon Valve & Fittings", status: "Quotation" as const, owner: "Local Admin", followUp: "—" },
  { company: "Desert Crane Trading FZE", status: "Won" as const, owner: "Local Admin", followUp: "—" },
];

const STATUS_TONE: Record<string, ProtoTone> = {
  New: "info",
  Contacted: "neutral",
  Quotation: "warning",
  Won: "success",
  Lost: "danger",
};

export function DashboardPrototype({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <div className="flex h-[640px] overflow-hidden rounded-xl border border-border shadow-elevated bg-card">
      {/* Sidebar */}
      <aside
        className="flex flex-col border-r border-sidebar-border bg-sidebar transition-[width] duration-[var(--motion-duration-sidebar)] ease-[var(--motion-ease-decelerate)] overflow-hidden"
        style={{ width: collapsed ? "64px" : "208px" }}
      >
        <div className="flex items-center gap-2 px-4 py-4 whitespace-nowrap">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground text-label font-label">
            T
          </div>
          {!collapsed && (
            <div className="leading-tight">
              <div className="text-card-heading font-card-heading text-sidebar-foreground">TESTRON</div>
              <div className="text-supporting font-supporting text-muted-foreground">ONE Workspace</div>
            </div>
          )}
        </div>
        <nav className="flex-1 space-y-1 px-2">
          {NAV.map((item) => (
            <div
              key={item.label}
              className={`flex items-center gap-2.5 rounded-md px-2.5 py-2 text-nav font-nav whitespace-nowrap transition-colors duration-[var(--motion-duration-hover)] ${
                item.active
                  ? "bg-accent text-accent-foreground"
                  : "text-sidebar-foreground/70 hover:bg-accent/50"
              }`}
            >
              <item.icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              {!collapsed && item.label}
            </div>
          ))}
        </nav>
        <div className="flex items-center gap-2 px-3 py-3 whitespace-nowrap">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-label font-label">
            T
          </div>
          {!collapsed && (
            <div className="leading-tight">
              <div className="text-label font-label">Thejas</div>
              <div className="text-supporting font-supporting text-muted-foreground">Super Admin</div>
            </div>
          )}
        </div>
      </aside>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-border bg-card/80 backdrop-blur-sm px-6 py-3">
          <div className="text-supporting font-supporting text-muted-foreground">Workspace / Overview</div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-label font-label hover:bg-accent/40 transition-colors duration-[var(--motion-duration-hover)]"
            >
              UAE Workspace <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <Settings2 className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
            <div className="h-7 w-7 rounded-full bg-primary/15 border border-primary/30" />
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <div>
            <h2 className="text-page-heading font-heading">Sales overview</h2>
            <p className="text-supporting font-supporting text-muted-foreground">Testron Engineering FZC LLC</p>
          </div>

          <div className="grid grid-cols-4 gap-4">
            {[
              { label: "Open leads", value: "6", dotClass: "bg-info-foreground" },
              { label: "Overdue", value: "0", dotClass: "bg-danger-foreground" },
              { label: "Due today", value: "0", dotClass: "bg-warning-foreground" },
              { label: "Win rate", value: "—", dotClass: "bg-success-foreground" },
            ].map((kpi) => (
              <div key={kpi.label} className="rounded-lg border border-border bg-card p-3.5 shadow-subtle">
                <div className="flex items-center gap-1.5 text-label font-label text-muted-foreground">
                  <span className={`h-1.5 w-1.5 rounded-full ${kpi.dotClass}`} />
                  {kpi.label}
                </div>
                <div className="mt-1 text-kpi font-heading">{kpi.value}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-5 gap-4">
            <div className="col-span-3 rounded-lg border border-border bg-card p-4 shadow-subtle">
              <p className="text-label font-label text-muted-foreground">Open pipeline value</p>
              <p className="text-kpi font-heading mt-1">AED 2,293,200.00</p>
              <p className="text-table font-table text-link-foreground mt-0.5">
                Weighted forecast: AED 917,280.00
              </p>
              <div className="mt-3 h-1.5 rounded-full bg-muted overflow-hidden">
                <div className="h-full w-[40%] rounded-full bg-primary" />
              </div>
            </div>
            <div className="col-span-2 rounded-lg border border-border bg-card p-4 shadow-subtle">
              <p className="text-label font-label text-muted-foreground mb-2">Leads by status</p>
              <div className="flex items-center gap-4">
                <LeadDonutChart
                  size={72}
                  slices={[
                    { label: "New", count: 2, colorVar: "var(--info-foreground)" },
                    { label: "Contacted", count: 2, colorVar: "var(--color-neutral-400)" },
                    { label: "Quotation", count: 2, colorVar: "var(--warning-foreground)" },
                    { label: "Won", count: 1, colorVar: "var(--success-foreground)" },
                    { label: "Lost", count: 1, colorVar: "var(--danger-foreground)" },
                  ]}
                />
                <ul className="space-y-1 text-table font-table">
                  <li className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-[var(--info-foreground)]" />New · 2</li>
                  <li className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-[var(--color-neutral-400)]" />Contacted · 2</li>
                  <li className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-[var(--warning-foreground)]" />Quotation · 2</li>
                  <li className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-[var(--success-foreground)]" />Won · 1</li>
                </ul>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card shadow-subtle overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-border">
              <p className="text-card-heading font-card-heading">Open leads</p>
              <a className="flex items-center gap-1 text-label font-label text-link-foreground" href="#">
                View all leads <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
            <table className="w-full text-table font-table">
              <thead className="bg-muted/50 text-label font-label text-muted-foreground">
                <tr>
                  <th className="text-left px-4 py-2 font-label">Company</th>
                  <th className="text-left px-4 py-2 font-label">Status</th>
                  <th className="text-left px-4 py-2 font-label">Owner</th>
                  <th className="text-left px-4 py-2 font-label">Follow-up</th>
                </tr>
              </thead>
              <tbody>
                {LEADS.map((l) => (
                  <tr key={l.company} className="border-t border-border">
                    <td className="px-4 py-2">{l.company}</td>
                    <td className="px-4 py-2">
                      <ProtoStatusBadge tone={STATUS_TONE[l.status]}>{l.status}</ProtoStatusBadge>
                    </td>
                    <td className="px-4 py-2 text-muted-foreground">{l.owner}</td>
                    <td className="px-4 py-2 text-muted-foreground">{l.followUp}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

import { useState } from "react";
import { Toaster, toast } from "sonner";
import {
  LayoutDashboard,
  Users,
  FileText,
  Bell,
  Plus,
  Pencil,
  Trash2,
  Download,
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeading } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyStateIllustration } from "@/components/illustrations/empty-state-illustration";
import { EngineeringIllustration } from "@/components/illustrations/engineering-illustration";
import { AnimatedCheckmark } from "@/components/illustrations/animated-checkmark";

/**
 * FE-DS.2A component demonstration — dev-only. Independent-audit correction: an earlier version
 * of this comment claimed a DEV route guard plus a dynamic `import()` was sufficient to keep
 * this page out of a production build; that was tested and found false — Rollup's code-splitting
 * still discovered and emitted a chunk for the `import()` call site even though the route using
 * it was dead-code-eliminated. The actual mechanism (see router.tsx) is that the
 * `lazy(() => import(...))` call itself, not just the route object, is inside
 * `if (import.meta.env.DEV) { ... }`, so esbuild removes the whole call site — Sonner included —
 * before Rollup's module graph ever sees it. Verified by inspecting `apps/web/dist/assets/` after
 * a clean build: no `dev-design-system-page-*.js` chunk of any kind is emitted. No
 * authentication, no business data, no account information — purely static token/primitive
 * examples. Visit at /dev/design-system while `npm run dev -w @testron/web` (or the workspace
 * `dev:web` script) is running.
 */
export function DevDesignSystemPage() {
  const [dark, setDark] = useState(document.documentElement.classList.contains("dark"));
  const [reducedMotionDemo, setReducedMotionDemo] = useState(false);
  const [checkmarkKey, setCheckmarkKey] = useState(0);

  function toggleDark() {
    document.documentElement.classList.toggle("dark");
    setDark((v) => !v);
  }

  return (
    <div className="min-h-screen bg-background p-8 text-foreground">
      <Toaster richColors position="top-right" />
      <div className="mx-auto max-w-5xl space-y-10">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-page-heading font-heading">FE-DS.2A Design System Demonstration</h1>
            <p className="text-supporting font-supporting text-muted-foreground">
              Manrope Variable · shadcn/ui tokens · macOS-inspired surfaces and motion
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={toggleDark}>
            {dark ? "Switch to light" : "Switch to dark"}
          </Button>
        </div>

        {/* --- Typography hierarchy ------------------------------------------------------ */}
        <section className="space-y-3">
          <h2 className="text-section-heading font-section">Typography hierarchy</h2>
          <div className="space-y-2 rounded-lg border border-border bg-card p-4 shadow-subtle">
            <p className="text-page-heading font-heading">Page heading — 28px / 700</p>
            <p className="text-section-heading font-section">Section heading — 19px / 650</p>
            <p className="text-kpi font-heading tabular-nums">AED 1,284,500 — KPI value, 30px / 700</p>
            <p className="text-card-heading font-card-heading text-muted-foreground">Card heading — 15px / 600</p>
            <p className="text-nav font-nav">Navigation item — 14px / 575</p>
            <p className="text-body font-body">
              Body text, 14px / 450 — the quick brown fox jumps over the lazy dog. Distinguishable
              characters: 0 O 1 I l 5 S 8 B.
            </p>
            <p className="text-table font-table">
              Table content, 13.5px / 475 — Quotation #Q-2026-0412, Entity: Testron Engineering FZE
            </p>
            <p className="text-label font-label text-muted-foreground">Label — 13.5px / 550</p>
            <p className="text-supporting font-supporting text-muted-foreground">
              Supporting text — 12px / 400, used for timestamps and helper copy.
            </p>
            <p className="text-button font-button">Button label — 13.5px / 600</p>
          </div>
        </section>

        {/* --- Financial and engineering glyph coverage ---------------------------------- */}
        <section className="space-y-2">
          <h2 className="text-section-heading font-section">Financial and engineering samples (glyph coverage)</h2>
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-lg border border-border bg-card p-4 shadow-subtle">
              <h3 className="text-card-heading font-card-heading text-muted-foreground">Financial values</h3>
              <ul className="mt-2 space-y-1 text-table font-table tabular-nums">
                <li>AED 1,284,500.00</li>
                <li>$ 48,230.75 / £ 36,900.10 / € 42,115.40</li>
                <li>₹ 2,45,680.00 (Indian Rupee sign, U+20B9)</li>
                <li>Delta: +4.8% / −2.1%</li>
              </ul>
            </div>
            <div className="rounded-lg border border-border bg-card p-4 shadow-subtle">
              <h3 className="text-card-heading font-card-heading text-muted-foreground">Engineering specifications</h3>
              <ul className="mt-2 space-y-1 text-table font-table tabular-nums">
                <li>Barrel Ø 120 mm, tolerance ±0.05 mm</li>
                <li>Melt temperature 220 °C</li>
                <li>Screw clearance 50 µm (micro sign, U+00B5 — see fonts.css note)</li>
                <li>Output 3.2 m³/h, torque 1,450 N·m</li>
              </ul>
            </div>
          </div>
        </section>

        {/* --- Buttons and feedback -------------------------------------------------------- */}
        <section className="space-y-2">
          <h2 className="text-section-heading font-section">Buttons, badges, press feedback</h2>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              className="active:scale-[0.97] transition-transform duration-[var(--motion-duration-press)] ease-[var(--motion-ease-out)]"
            >
              Primary (press to feel the 120ms scale)
            </Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="destructive">Destructive</Button>
            <Button
              variant="primary"
              onClick={() =>
                toast.success("Sonner toast — animated notification feedback, FE-DS.2A verification only.")
              }
            >
              Show toast
            </Button>
          </div>
          <div className="flex gap-2">
            <StatusBadge tone="success">Active</StatusBadge>
            <StatusBadge tone="warning">Pending</StatusBadge>
            <StatusBadge tone="danger">Overdue</StatusBadge>
            <StatusBadge tone="neutral">Soon</StatusBadge>
            <StatusBadge tone="info">New</StatusBadge>
          </div>
        </section>

        {/* --- Surfaces and elevation ------------------------------------------------------ */}
        <section className="space-y-2">
          <h2 className="text-section-heading font-section">Surfaces and elevation (macOS-inspired, restrained)</h2>
          <div className="grid grid-cols-3 gap-4">
            <div className="rounded-lg border border-border bg-card p-4 shadow-subtle transition-shadow duration-[var(--motion-duration-hover)] ease-[var(--motion-ease-out)] hover:shadow-elevated">
              <p className="text-card-heading font-card-heading">Subtle → elevated</p>
              <p className="text-supporting font-supporting text-muted-foreground mt-1">Hover for card lift</p>
            </div>
            <div className="rounded-lg border border-border bg-card p-4 shadow-floating">
              <p className="text-card-heading font-card-heading">Floating</p>
              <p className="text-supporting font-supporting text-muted-foreground mt-1">Popovers, dropdowns</p>
            </div>
            <Card>
              <CardHeading>Existing Card (unmigrated)</CardHeading>
              <p className="text-supporting font-supporting text-muted-foreground mt-1">Shown for comparison — FE-DS.2B</p>
            </Card>
          </div>
        </section>

        {/* --- Translucent floating control concept (demo-only, not applied to existing components) */}
        <section className="space-y-2">
          <h2 className="text-section-heading font-section">Restrained translucent floating control (concept)</h2>
          <div className="relative h-28 rounded-lg border border-border bg-muted/40">
            <div className="absolute left-6 top-6 flex items-center gap-2 rounded-full border border-border bg-popover/80 px-3 py-1.5 shadow-floating backdrop-blur-md">
              <span className="text-label font-label">Entity: Testron Engineering FZE</span>
            </div>
          </div>
          <p className="text-supporting font-supporting text-muted-foreground">
            Concept only — not wired to the real entity selector; actual component migration is FE-DS.2B.
          </p>
        </section>

        {/* --- Inputs, focus, skeletons ----------------------------------------------------- */}
        <section className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <h2 className="text-section-heading font-section mb-1">Inputs and focus indicators</h2>
            <Label htmlFor="demo-input">Entity name</Label>
            <Input id="demo-input" placeholder="Tab to this field to see the focus ring" />
          </div>
          <div>
            <h2 className="text-section-heading font-section mb-1">Loading skeletons</h2>
            <div className="flex gap-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-16" />
              <Skeleton className="h-4 w-32" />
            </div>
          </div>
        </section>

        {/* --- Easing comparison ------------------------------------------------------------ */}
        <section className="space-y-2">
          <h2 className="text-section-heading font-section">Standard vs. decelerate vs. overshoot easing (hover each row)</h2>
          <p className="text-supporting font-supporting text-muted-foreground">
            Independent-audit correction: the middle row was previously mislabeled "ease-spring" — its
            curve, cubic-bezier(0.22, 1, 0.36, 1), never exceeds its own target value, so it is smooth
            deceleration, not an overshoot. The third row is a genuine overshoot curve (cubic-bezier(0.34,
            1.56, 0.64, 1), a control point above y=1), kept separate and used sparingly (see the success
            checkmark below), not applied to frequent chrome like dropdowns/sidebar/dialogs.
          </p>
          <div className="grid grid-cols-3 gap-4">
            <div className="rounded-lg border border-border bg-card p-4 shadow-subtle">
              <p className="text-label font-label text-muted-foreground mb-2">
                Standard — ease-in-out, 180ms (no deceleration shaping)
              </p>
              <div className="h-10 w-32 rounded-md bg-accent text-accent-foreground flex items-center justify-center text-table font-table transition-transform duration-[var(--motion-duration-dropdown)] ease-in-out hover:translate-x-3">
                Hover me
              </div>
            </div>
            <div className="rounded-lg border border-border bg-card p-4 shadow-subtle">
              <p className="text-label font-label text-muted-foreground mb-2">
                Decelerate — cubic-bezier(0.22, 1, 0.36, 1) (ease-decelerate token, no overshoot)
              </p>
              <div className="h-10 w-32 rounded-md bg-accent text-accent-foreground flex items-center justify-center text-table font-table transition-transform duration-[var(--motion-duration-dropdown)] ease-[var(--motion-ease-decelerate)] hover:translate-x-3">
                Hover me
              </div>
            </div>
            <div className="rounded-lg border border-border bg-card p-4 shadow-subtle">
              <p className="text-label font-label text-muted-foreground mb-2">
                Overshoot — cubic-bezier(0.34, 1.56, 0.64, 1) (ease-overshoot token, spring-like overshoot easing)
              </p>
              <div className="h-10 w-32 rounded-md bg-accent text-accent-foreground flex items-center justify-center text-table font-table transition-transform duration-[var(--motion-duration-dropdown)] ease-[var(--motion-ease-overshoot)] hover:translate-x-3">
                Hover me
              </div>
            </div>
          </div>
        </section>

        {/* --- Sidebar / dialog / drawer motion concepts ------------------------------------ */}
        <section className="space-y-2">
          <h2 className="text-section-heading font-section">Sidebar, dialog and drawer motion concepts</h2>
          <SidebarCollapseDemo />
          <DialogEntranceDemo />
        </section>

        {/* --- Reduced motion ---------------------------------------------------------------- */}
        <section className="space-y-2">
          <h2 className="text-section-heading font-section">Reduced motion</h2>
          <p className="text-supporting font-supporting text-muted-foreground">
            The OS-level <code>prefers-reduced-motion: reduce</code> setting collapses every
            transition/animation globally (see styles/index.css). This toggle simulates the same
            effect locally for demonstration, by forcing the KPI card's transition duration to near-zero.
          </p>
          <div className="flex items-center gap-3">
            <Button variant="secondary" size="sm" onClick={() => setReducedMotionDemo((v) => !v)}>
              {reducedMotionDemo ? "Motion reduced" : "Normal motion"}
            </Button>
            <div
              className="h-10 w-40 rounded-md bg-primary text-primary-foreground flex items-center justify-center text-table font-table transition-transform ease-[var(--motion-ease-decelerate)] hover:scale-110"
              style={{ transitionDuration: reducedMotionDemo ? "0.01ms" : "var(--motion-duration-kpi)" }}
            >
              KPI card
            </div>
          </div>
        </section>

        {/* --- Vector design: icons, illustrations, animation (FE-DS.2A vector-first standard) --- */}
        <section className="space-y-4">
          <h2 className="text-section-heading font-section">Vector design</h2>

          <div className="rounded-lg border border-border bg-card p-4 shadow-subtle space-y-3">
            <p className="text-card-heading font-card-heading text-muted-foreground">
              Navigation and action icons (Lucide, 16px / stroke 2, currentColor)
            </p>
            <div className="flex flex-wrap items-center gap-4 text-foreground">
              <span className="flex items-center gap-1.5 text-table font-table">
                <LayoutDashboard className="h-4 w-4" aria-hidden="true" /> Dashboard
              </span>
              <span className="flex items-center gap-1.5 text-table font-table">
                <Users className="h-4 w-4" aria-hidden="true" /> Leads
              </span>
              <span className="flex items-center gap-1.5 text-table font-table">
                <FileText className="h-4 w-4" aria-hidden="true" /> Quotations
              </span>
              <span className="flex items-center gap-1.5 text-table font-table">
                <Bell className="h-4 w-4" aria-hidden="true" /> Notifications
              </span>
              <span className="mx-2 h-4 w-px bg-border" />
              <button
                type="button"
                aria-label="Add"
                title="Add"
                className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors duration-[var(--motion-duration-hover)]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Edit"
                title="Edit"
                className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors duration-[var(--motion-duration-hover)]"
              >
                <Pencil className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Delete"
                title="Delete"
                className="rounded-md p-1.5 text-destructive hover:bg-destructive/10 transition-colors duration-[var(--motion-duration-hover)]"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Download"
                title="Download"
                className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors duration-[var(--motion-duration-hover)]"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <p className="text-card-heading font-card-heading text-muted-foreground pt-2">
              Status icons (20px / stroke 1.75, semantic color tokens)
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <span className="flex items-center gap-1.5 text-table font-table text-success-foreground">
                <CheckCircle2 className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" /> Active
              </span>
              <span className="flex items-center gap-1.5 text-table font-table text-warning-foreground">
                <Clock className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" /> Pending
              </span>
              <span className="flex items-center gap-1.5 text-table font-table text-destructive">
                <AlertTriangle className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" /> Overdue
              </span>
              <span className="flex items-center gap-1.5 text-table font-table text-muted-foreground">
                <XCircle className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" /> Cancelled
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="rounded-lg border border-border bg-card p-4 shadow-subtle text-center">
              <EmptyStateIllustration variant="no-results" className="mx-auto h-24 w-24 text-muted-foreground" />
              <p className="mt-2 text-label font-label">No results found</p>
            </div>
            <div className="rounded-lg border border-border bg-card p-4 shadow-subtle text-center">
              <EmptyStateIllustration variant="no-follow-ups" className="mx-auto h-24 w-24 text-muted-foreground" />
              <p className="mt-2 text-label font-label">No pending follow-ups</p>
            </div>
            <div className="rounded-lg border border-border bg-card p-4 shadow-subtle text-center">
              <EmptyStateIllustration variant="success" className="mx-auto h-24 w-24 text-success-foreground" />
              <p className="mt-2 text-label font-label">Action completed</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-lg border border-border bg-card p-4 shadow-subtle text-center">
              <EngineeringIllustration variant="extruder" className="mx-auto h-24 w-24 text-muted-foreground" />
              <p className="mt-2 text-label font-label">Twin-screw extruder (concept)</p>
            </div>
            <div className="rounded-lg border border-border bg-card p-4 shadow-subtle text-center">
              <EngineeringIllustration variant="gearbox" className="mx-auto h-24 w-24 text-muted-foreground" />
              <p className="mt-2 text-label font-label">Gearbox (concept)</p>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card p-4 shadow-subtle flex items-center gap-4">
            <AnimatedCheckmark key={checkmarkKey} className="h-16 w-16 text-success-foreground" />
            <div>
              <p className="text-card-heading font-card-heading">Animated success feedback</p>
              <p className="text-supporting font-supporting text-muted-foreground">
                CSS stroke-draw, respects prefers-reduced-motion (see index.css).
              </p>
              <Button variant="secondary" size="sm" className="mt-2" onClick={() => setCheckmarkKey((k) => k + 1)}>
                Replay
              </Button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function SidebarCollapseDemo() {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <div className="flex h-32 overflow-hidden rounded-lg border border-border bg-card shadow-subtle">
      <div
        className="border-r border-sidebar-border bg-sidebar transition-[width] ease-[var(--motion-ease-decelerate)] overflow-hidden"
        style={{ width: collapsed ? "56px" : "160px", transitionDuration: "var(--motion-duration-sidebar)" }}
      >
        <div className="p-3 text-label font-label text-sidebar-foreground whitespace-nowrap">
          {collapsed ? "T" : "Testron ONE"}
        </div>
      </div>
      <div className="flex flex-1 items-center justify-center">
        <Button variant="secondary" size="sm" onClick={() => setCollapsed((v) => !v)}>
          {collapsed ? "Expand" : "Collapse"} (300ms)
        </Button>
      </div>
    </div>
  );
}

/*
 * Independent-audit correction (item 2): the previous version used `{open && (<div ...>)}` —
 * React mounts the element already at its final (fully-opened) class state, so there is no
 * "from" value for the CSS transition to interpolate from on mount, and unmounting removes the
 * node immediately with no time for an exit transition to play. Transition classes alone, on a
 * conditionally-mounted node, do not produce a real entrance/exit animation — only a cut. This
 * version keeps the node mounted while entering/exiting, toggles a `data-state` attribute one
 * frame after mount (so the browser has committed the "from" styles first) to drive the actual
 * entrance transition, and defers unmounting until the matching exit transition has had time to
 * finish, so there is now a genuine, verifiable entrance and exit animation.
 */
function DialogEntranceDemo() {
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);

  function handleOpen() {
    setMounted(true);
    requestAnimationFrame(() => requestAnimationFrame(() => setVisible(true)));
  }

  function handleClose() {
    setVisible(false);
    window.setTimeout(() => setMounted(false), 260);
  }

  return (
    <div className="relative h-32 rounded-lg border border-border bg-muted/40">
      <div className="flex h-full items-center justify-center">
        <Button variant="secondary" size="sm" onClick={mounted ? handleClose : handleOpen}>
          {mounted ? "Close" : "Open"} dialog concept (260ms)
        </Button>
      </div>
      {mounted && (
        <div
          data-state={visible ? "open" : "closed"}
          className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors duration-[var(--motion-duration-dialog)] ease-[var(--motion-ease-out)] data-[state=open]:bg-black/40"
          onClick={handleClose}
        >
          <div
            data-state={visible ? "open" : "closed"}
            className="rounded-lg border border-border bg-popover p-4 shadow-floating opacity-0 scale-95 transition-all duration-[var(--motion-duration-dialog)] ease-[var(--motion-ease-decelerate)] data-[state=open]:opacity-100 data-[state=open]:scale-100"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-card-heading font-card-heading">Dialog concept</p>
            <p className="text-supporting font-supporting text-muted-foreground mt-1">
              Concept only — the real Dialog (correction 06) is unchanged this sprint. Now has a
              real entrance (fade + scale-up) and exit (reverse) transition, verified in-browser.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

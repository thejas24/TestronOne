/**
 * Design Vision Validation — dev-only preview, never shipped in a production build. Same
 * build-isolation mechanism as dev-design-system-page.tsx: the `lazy(() => import(...))` call
 * for this page lives inside `if (import.meta.env.DEV) { ... }` in router.tsx, so esbuild removes
 * the whole call site before Rollup's module graph ever sees it — verified empirically (see
 * TECHNICAL_VERIFICATION in the audit package). Four working prototypes, synthetic data only, no
 * real authenticated business routes modified. Visit at /dev/design-vision while
 * `npm run dev -w @testron/web` is running.
 */
import { useState } from "react";
import { Toaster } from "sonner";
import { DashboardPrototype } from "@/components/prototypes/dashboard-prototype";
import { LoginPrototype } from "@/components/prototypes/login-prototype";
import { DataWorkspacePrototype } from "@/components/prototypes/data-workspace-prototype";
import { InteractionPrototype } from "@/components/prototypes/interaction-prototype";
import { Button } from "@/components/ui/button";

const TABS = [
  { id: "dashboard", label: "A · Premium dashboard" },
  { id: "login", label: "B · Premium login" },
  { id: "workspace", label: "C · Data workspace" },
  { id: "interactions", label: "D · Interaction system" },
] as const;

export function DevDesignVisionPage() {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("dashboard");
  const [dark, setDark] = useState(document.documentElement.classList.contains("dark"));
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  function toggleDark() {
    document.documentElement.classList.toggle("dark");
    setDark((v) => !v);
  }

  return (
    <div className="min-h-screen bg-background p-8 text-foreground">
      <Toaster richColors position="top-right" />
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-page-heading font-heading">Design Vision Validation</h1>
            <p className="text-supporting font-supporting text-muted-foreground">
              Four working prototypes — synthetic data only. Not live. No real business routes modified.
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={toggleDark}>
            {dark ? "Switch to light" : "Switch to dark"}
          </Button>
        </div>

        <div className="flex gap-1 rounded-lg bg-muted/50 p-1 w-fit">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-md px-3 py-1.5 text-nav font-nav transition-colors duration-[var(--motion-duration-hover)] ${
                tab === t.id ? "bg-card shadow-subtle" : "text-muted-foreground hover:bg-card/50"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <p className="rounded-md border border-border bg-muted/30 px-3 py-2 text-label font-label text-muted-foreground">
          Not live data — every value, row and metric below is synthetic, for layout/interaction
          demonstration only.
        </p>

        {tab === "dashboard" && (
          <div className="space-y-2">
            <Button variant="secondary" size="sm" onClick={() => setSidebarCollapsed((v) => !v)}>
              {sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            </Button>
            <DashboardPrototype collapsed={sidebarCollapsed} />
          </div>
        )}
        {tab === "login" && <LoginPrototype />}
        {tab === "workspace" && <DataWorkspacePrototype />}
        {tab === "interactions" && <InteractionPrototype />}
      </div>
    </div>
  );
}

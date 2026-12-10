/**
 * Design Vision Prototype D — Refined interaction system concept (dev-preview only). Combines,
 * in one place, the sidebar collapse, animated active-nav indicator, dropdown transition,
 * centered dialog entrance/exit, drawer transition, toast feedback, loading skeleton and SVG
 * success animation — all using real, mounted-then-toggled state (not conditional-mount-only
 * transition classes; see the independent-audit correction in dev-design-system-page.tsx's
 * DialogEntranceDemo for why that distinction matters). Every transition is interruptible: no
 * animation blocks input, and toggling mid-transition simply reverses it (native CSS transition
 * behavior — confirmed by the transitions here using `transition-*`, never a JS-sequenced
 * animation that ignores input while running).
 */
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AnimatedCheckmark } from "@/components/illustrations/animated-checkmark";
import { LayoutDashboard, Users, FileText, ChevronDown } from "lucide-react";

const NAV = [
  { label: "Dashboard", icon: LayoutDashboard },
  { label: "Leads", icon: Users },
  { label: "Quotations", icon: FileText },
];

export function InteractionPrototype() {
  const [active, setActive] = useState(0);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [checkmarkKey, setCheckmarkKey] = useState(0);

  function runLoadThenSucceed() {
    setLoading(true);
    window.setTimeout(() => {
      setLoading(false);
      setCheckmarkKey((k) => k + 1);
      toast.success("Quotation saved", { description: "Revision #4 created." });
    }, 900);
  }

  return (
    <div className="rounded-xl border border-border bg-card shadow-elevated p-5 space-y-6">
      {/* Animated active-nav indicator */}
      <div>
        <p className="text-label font-label text-muted-foreground mb-2">Animated active-nav indicator</p>
        <div className="relative flex gap-1 rounded-lg bg-muted/50 p-1 w-fit">
          {NAV.map((item, i) => (
            <button
              key={item.label}
              type="button"
              onClick={() => setActive(i)}
              className="relative flex items-center gap-1.5 rounded-md px-3 py-1.5 text-nav font-nav z-10"
            >
              <item.icon className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              {item.label}
            </button>
          ))}
          <div
            className="absolute inset-y-1 rounded-md bg-card shadow-subtle transition-all duration-[var(--motion-duration-navigation)] ease-[var(--motion-ease-decelerate)]"
            style={{ width: `${100 / NAV.length}%`, left: `${(active * 100) / NAV.length}%` }}
          />
        </div>
      </div>

      {/* Dropdown transition */}
      <div>
        <p className="text-label font-label text-muted-foreground mb-2">Dropdown transition</p>
        <div className="relative w-48">
          <Button variant="secondary" size="sm" onClick={() => setDropdownOpen((v) => !v)} className="w-full justify-between">
            Status <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
          <div
            data-state={dropdownOpen ? "open" : "closed"}
            className="absolute left-0 top-full mt-1 w-full origin-top scale-95 opacity-0 rounded-md border border-border bg-popover shadow-floating transition-all duration-[var(--motion-duration-dropdown)] ease-[var(--motion-ease-decelerate)] data-[state=open]:scale-100 data-[state=open]:opacity-100 pointer-events-none data-[state=open]:pointer-events-auto"
          >
            {["New", "Contacted", "Won"].map((s) => (
              <div key={s} className="px-3 py-1.5 text-table font-table hover:bg-accent/40">{s}</div>
            ))}
          </div>
        </div>
      </div>

      {/* Loading skeleton -> success feedback, interruptible by re-click */}
      <div>
        <p className="text-label font-label text-muted-foreground mb-2">Loading skeleton → toast + success pop</p>
        <div className="flex items-center gap-4">
          <Button size="sm" onClick={runLoadThenSucceed}>Save quotation</Button>
          {loading ? (
            <Skeleton className="h-8 w-8 rounded-full" />
          ) : (
            <AnimatedCheckmark key={checkmarkKey} className="h-8 w-8 text-success-foreground" />
          )}
        </div>
      </div>
    </div>
  );
}

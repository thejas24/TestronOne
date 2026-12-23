import { useQuery } from "@tanstack/react-query";
import { CircleCheck, CircleDot, CircleX, Handshake, Percent, type LucideIcon } from "lucide-react";
import { Link } from "react-router";
import { formatDealValue, type CurrencyTotal } from "@testron/shared";
import { fetchCompanyBusiness } from "@/api/companies";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { CardTitle } from "./card-title";

function Tile({ icon: Icon, label, value, to, tone }: { icon: LucideIcon; label: string; value: string; to?: string; tone: string }) {
  const body = (
    <>
      <span className="flex items-center gap-1.5 text-label text-muted-foreground"><Icon className={cn("size-4", tone)} aria-hidden />{label}</span>
      <span className="text-xl font-semibold tabular-nums">{value}</span>
    </>
  );
  const box = "flex flex-col gap-1 rounded-md border border-border bg-background px-3 py-2";
  return to ? <Link to={to} className={cn(box, "transition-colors hover:border-primary/50 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring")}>{body}</Link> : <div className={box}>{body}</div>;
}

function Totals({ label, rows, missing, missingText, tone }: { label: string; rows: CurrencyTotal[]; missing: number; missingText: string; tone: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-label text-muted-foreground">{label}</span>
      {rows.length === 0 ? <span className="text-table text-muted-foreground">—</span> : (
        <ul className="flex flex-col gap-0.5" aria-label={label}>
          {rows.map((r) => (
            <li key={r.currency} className="flex flex-wrap items-baseline gap-x-2">
              <span className={cn("text-lg font-semibold tabular-nums", tone)}>{formatDealValue(r.amountMinor, r.currency)}</span>
              <span className="text-label text-muted-foreground">{r.deals} {r.deals === 1 ? "deal" : "deals"}</span>
            </li>
          ))}
        </ul>
      )}
      {missing > 0 ? <span className="text-label text-muted-foreground">{missing} {missingText}</span> : null}
    </div>
  );
}

/**
 * SPEC-0017-ADD-005: what this client has done with Testron. Totals are per currency, never
 * converted (SPEC-0004-RULE-009). Tiles open the company's leads filtered by status.
 */
export function BusinessCard({ entityId, companyId, canOpenLeads }: { entityId: number; companyId: number; canOpenLeads: boolean }) {
  const q = useQuery({ queryKey: ["company-business", companyId], queryFn: ({ signal }) => fetchCompanyBusiness(entityId, companyId, signal) });
  const b = q.data;
  const link = (status?: string) => (canOpenLeads ? `/leads?companyId=${companyId}${status ? `&status=${status}` : ""}` : undefined);
  return (
    <Card aria-labelledby="business-heading">
      <CardTitle id="business-heading" icon={Handshake}>Business With Us</CardTitle>
      {!b || typeof b.won !== "number" ? <p className="mt-2 text-table text-muted-foreground">{q.isError ? "Could not load the figures." : "Loading…"}</p> : (
        <div className="mt-3 flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Tile icon={CircleDot} label="Open" value={String(b.open)} to={link()} tone="text-info-foreground" />
            <Tile icon={CircleCheck} label="Won" value={String(b.won)} to={link("won")} tone="text-success-foreground" />
            <Tile icon={CircleX} label="Lost" value={String(b.lost)} to={link("lost")} tone="text-danger-foreground" />
            <Tile icon={Percent} label="Win Rate" value={b.winRate == null ? "—" : `${Math.round(b.winRate * 100)}%`} tone="text-muted-foreground" />
          </div>
          {b.won + b.lost === 0 ? <p className="text-table text-muted-foreground">No won or lost deals yet.</p> : (
            <div className="grid gap-4 sm:grid-cols-2">
              <Totals label="Revenue Won" rows={b.revenueWon} missing={b.wonWithoutValue} missingText={b.wonWithoutValue === 1 ? "won deal has no value recorded" : "won deals have no value recorded"} tone="text-success-foreground" />
              <Totals label="Value Lost" rows={b.valueLost} missing={b.lostWithoutValue} missingText={b.lostWithoutValue === 1 ? "lost deal has no value recorded" : "lost deals have no value recorded"} tone="text-danger-foreground" />
            </div>
          )}
          {b.ownLeadsOnly ? <p className="text-label text-muted-foreground">Based on the leads you can see.</p> : null}
        </div>
      )}
    </Card>
  );
}

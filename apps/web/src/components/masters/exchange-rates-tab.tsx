import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeftRight, Building2, Coins, History, Lock, Pencil, Plus, Power, RotateCcw } from "lucide-react";
import { useState } from "react";
import { DEAL_CURRENCIES } from "@testron/shared";
import { normalizeRate } from "@testron/shared/quotation";
import { fetchMastersEntities } from "@/api/masters";
import { fetchExchangeRateHistory, fetchExchangeRates, saveExchangeRate, type ExchangeRateView } from "@/api/quote-masters";
import { Field } from "@/components/company-fields";
import { CardTitle } from "@/components/company/card-title";
import { Notice } from "@/components/page-chips";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState, LoadingState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import { useSession } from "@/context/session-context";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format-date";
import { notify } from "@/lib/notify";

/**
 * SPEC-0019-ADD-006: Masters → Exchange Rates. Per entity, "1 currency = rate base currency".
 * An entity quotes in its base currency and in each currency with an active rate here. A
 * quotation copies the rate when it starts (or changes currency); issued ones keep theirs.
 * Read by Admins, changed by a Super Admin.
 */
const ISO = typeof Intl.supportedValuesOf === "function" ? new Set(Intl.supportedValuesOf("currency")) : new Set<string>(DEAL_CURRENCIES);
const SUGGESTED = ["USD", "EUR", "GBP", "CAD", "SAR", "QAR", "AED", "INR"];

export function ExchangeRatesTab() {
  const entities = useQuery({ queryKey: ["masters-entities"], queryFn: ({ signal }) => fetchMastersEntities(signal) });
  const [entityId, setEntityId] = useState<number | null>(null);
  const canEdit = useSession().user?.role === "super_admin";
  const list = entities.data?.entities ?? [];
  const active = list.find((e) => e.profile.id === entityId) ?? list[0];
  const rates = useQuery({ queryKey: ["exchange-rates", active?.profile.id ?? 0], queryFn: ({ signal }) => fetchExchangeRates(active!.profile.id, signal), enabled: !!active });
  const [editing, setEditing] = useState<ExchangeRateView | "new" | null>(null);
  const [history, setHistory] = useState<string | null>(null);

  if (entities.isLoading) return <LoadingState label="Loading entities…" />;
  if (!active) return <EmptyState icon={Building2} title="No entities" description="You have no entities assigned." />;
  const base = rates.data?.baseCurrency ?? null;
  const rows = rates.data?.rates ?? [];
  return (
    <div className="flex flex-col gap-4">
      {list.length > 1 ? (
        <div role="group" aria-label="Entity" className="inline-flex w-fit max-w-full flex-wrap rounded-md border border-border bg-muted/40 p-0.5">
          {list.map((e) => (
            <button
              key={e.profile.id}
              type="button"
              aria-pressed={active.profile.id === e.profile.id}
              className={cn("inline-flex items-center gap-1.5 rounded-[5px] px-3 py-1.5 text-button font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", active.profile.id === e.profile.id && "bg-card text-foreground shadow-subtle")}
              onClick={() => { setEntityId(e.profile.id); setHistory(null); }}
            >
              <Building2 className="size-4" aria-hidden />{e.profile.name}
            </button>
          ))}
        </div>
      ) : null}
      {!canEdit ? <Notice icon={Lock}>Read only. Only a Super Admin can change exchange rates.</Notice> : null}
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <CardTitle icon={ArrowLeftRight}>Exchange rates</CardTitle>
            <p className="mt-1 max-w-2xl text-label text-muted-foreground">
              {base ? <>Accounts are kept in <b>{base}</b>. Quotations can go out in {base} and in each active currency below. A quotation takes the rate when it starts and keeps it once issued; it can be changed on the quotation. Rates are internal and never printed.</> : "Set the base currency of this entity first."}
            </p>
          </div>
          {canEdit && base ? <Button onClick={() => setEditing("new")}><Plus aria-hidden />Add Currency</Button> : null}
        </div>
        {rates.isLoading ? (
          <LoadingState label="Loading exchange rates…" />
        ) : rows.length ? (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[36rem] text-left text-table">
              <thead className="text-label text-muted-foreground">
                <tr><th className="py-2">Currency</th><th>Rate</th><th>Status</th><th>Last changed</th><th className="text-right">Actions</th></tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-t border-border">
                    <td className="py-2 font-medium"><span className="inline-flex items-center gap-2"><Coins className="size-4 text-brand-foreground" aria-hidden />{r.currency}</span></td>
                    <td className="tabular-nums">1 {r.currency} = {r.rate} {base}</td>
                    <td>{r.active ? <StatusBadge tone="success">Active</StatusBadge> : <StatusBadge tone="neutral">Inactive</StatusBadge>}</td>
                    <td className="text-muted-foreground">{formatDateTime(r.updatedAt)} · {r.updatedBy.name}</td>
                    <td className="text-right">
                      <span className="inline-flex gap-1">
                        <Button size="sm" variant="ghost" onClick={() => setHistory(history === r.currency ? null : r.currency)} aria-label={`History of ${r.currency}`}><History aria-hidden /></Button>
                        {canEdit ? <Button size="sm" variant="ghost" onClick={() => setEditing(r)} aria-label={`Change ${r.currency}`}><Pencil aria-hidden /></Button> : null}
                        {canEdit ? <ActiveToggle entityId={active.profile.id} row={r} /> : null}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-3 text-table text-muted-foreground">No other currencies yet: quotations go out in {base ?? "the base currency"} only.</p>
        )}
      </Card>
      {history ? <RateHistory entityId={active.profile.id} currency={history} base={base ?? ""} /> : null}
      {editing && base ? <RateDialog entityId={active.profile.id} base={base} row={editing === "new" ? null : editing} taken={rows.map((r) => r.currency)} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}

function ActiveToggle({ entityId, row }: { entityId: number; row: ExchangeRateView }) {
  const qc = useQueryClient();
  const toggle = useMutation({
    mutationFn: () => saveExchangeRate(entityId, row.currency, { active: !row.active }),
    onSuccess: () => { notify.success(row.active ? `${row.currency} made inactive` : `${row.currency} active again`); void qc.invalidateQueries({ queryKey: ["exchange-rates", entityId] }); },
    onError: (e) => notify.error("Could not change", e instanceof Error ? e.message : undefined),
  });
  return (
    <Button size="sm" variant="ghost" disabled={toggle.isPending} onClick={() => toggle.mutate()} aria-label={row.active ? `Deactivate ${row.currency}` : `Activate ${row.currency}`}>
      {row.active ? <Power aria-hidden /> : <RotateCcw aria-hidden />}
    </Button>
  );
}

function RateDialog({ entityId, base, row, taken, onClose }: { entityId: number; base: string; row: ExchangeRateView | null; taken: string[]; onClose: () => void }) {
  const qc = useQueryClient();
  const [currency, setCurrency] = useState(row?.currency ?? "");
  const [rate, setRate] = useState(row?.rate ?? "");
  const code = currency.trim().toUpperCase();
  const codeError = row ? null : !code ? null : !/^[A-Z]{3}$/.test(code) || !ISO.has(code) ? "Not a currency code (ISO 4217), e.g. USD" : code === base ? `${base} is the base currency` : taken.includes(code) ? "Already in the list" : null;
  const rateOk = normalizeRate(rate) !== null;
  const save = useMutation({
    mutationFn: () => saveExchangeRate(entityId, code, { rate, active: true }),
    onSuccess: () => { notify.success(`${code} rate saved`, `1 ${code} = ${normalizeRate(rate)} ${base}`); void qc.invalidateQueries({ queryKey: ["exchange-rates", entityId] }); onClose(); },
    onError: (e) => notify.error("Could not save the rate", e instanceof Error ? e.message : undefined),
  });
  return (
    <Dialog
      open
      onClose={onClose}
      title={row ? `Change the ${row.currency} rate` : "Add a currency"}
      description="New quotations take this rate. Issued quotations keep their own, and drafts keep theirs until Use Current Masters."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button disabled={!code || !!codeError || !rateOk || save.isPending} onClick={() => save.mutate()}><Coins aria-hidden />Save</Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <Field label="Currency" htmlFor="fx-cur" error={codeError ?? undefined}>
          <Input id="fx-cur" list="fx-suggest" disabled={!!row} maxLength={3} value={currency} placeholder="USD" onChange={(e) => setCurrency(e.target.value.toUpperCase())} />
          <datalist id="fx-suggest">{SUGGESTED.filter((c) => c !== base && !taken.includes(c)).map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
        <Field label={`1 ${code || "…"} = ? ${base}`} htmlFor="fx-rate" error={rate && !rateOk ? "A positive number with at most 6 decimals" : undefined}>
          <Input id="fx-rate" inputMode="decimal" value={rate} placeholder="3.6725" onChange={(e) => setRate(e.target.value)} />
        </Field>
      </div>
    </Dialog>
  );
}

function RateHistory({ entityId, currency, base }: { entityId: number; currency: string; base: string }) {
  const q = useQuery({ queryKey: ["exchange-rate-history", entityId, currency], queryFn: ({ signal }) => fetchExchangeRateHistory(entityId, currency, signal) });
  return (
    <Card>
      <CardTitle icon={History}>{currency} rate history</CardTitle>
      {q.isLoading ? <LoadingState label="Loading history…" /> : (
        <ul className="mt-2 flex flex-col gap-1 text-table">
          {(q.data?.history ?? []).map((h) => (
            <li key={h.id} className="flex flex-wrap gap-x-2">
              <span className="text-muted-foreground">{formatDateTime(h.createdAt)} · {h.changedBy.name}:</span>
              <span>{h.rateBefore ?? "none"} → {h.rateAfter ?? "inactive"}{h.rateAfter ? ` ${base}` : ""}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

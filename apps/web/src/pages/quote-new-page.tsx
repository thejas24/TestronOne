import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, CheckCircle2, ClipboardList, Coins, FilePlus2, X } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { REQUIREMENT_TYPE_LABELS } from "@testron/shared";
import { PART_FORMATS, PART_OF_REQUIREMENT, QUOTE_PART_TYPES, type QuotePartType } from "@testron/shared/quotation";
import { ApiError } from "@/api/errors";
import { fetchReadyLeads, startQuote, type ReadyLead } from "@/api/quotes";
import { selectClass } from "@/components/company-fields";
import { CardTitle } from "@/components/company/card-title";
import { PART_ICONS } from "@/components/quote/quote-meta";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, LoadingState } from "@/components/ui/empty-state";
import { PageHeading } from "@/components/ui/page-heading";
import { useSession } from "@/context/session-context";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format-date";
import { notify } from "@/lib/notify";

/**
 * SPEC-0005-ADD-002 Phase 4: the wizard's first step before a draft exists. Pick a lead from the
 * ready list (or arrive with one chosen from the lead page), confirm the parts, and Start: the
 * server checks the lead again and creates the draft. No quotation number is used until approval.
 */
export function QuoteNewPage() {
  const { activeEntityId } = useSession();
  const entityId = activeEntityId!;
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const leadId = Number(params.get("lead")) || null;
  const ready = useQuery({ queryKey: ["quotes", "ready", entityId], queryFn: ({ signal }) => fetchReadyLeads(entityId, signal), enabled: activeEntityId !== undefined });
  const lead = ready.data?.leads.find((l) => l.id === leadId) ?? null;
  const [picked, setPicked] = useState<{ lead: number; parts: QuotePartType[] } | null>(null);
  // SPEC-0005-ADD-004: the base currency first, then those with a rate in Masters → Exchange Rates.
  const currencies = ready.data?.currencies ?? [];
  const [pickedCurrency, setPickedCurrency] = useState<{ lead: number; currency: string } | null>(null);
  // CHG-000072: the customer's requested currency is chosen first when the company can quote in it.
  const requested = lead?.requestedCurrency ?? null;
  const currency = lead && pickedCurrency?.lead === lead.id ? pickedCurrency.currency : requested && currencies.includes(requested) ? requested : (currencies[0] ?? "");
  const defaults = (l: ReadyLead) => QUOTE_PART_TYPES.filter((p) => l.requirementTypes.some((t) => PART_OF_REQUIREMENT[t] === p));
  const parts = lead ? (picked?.lead === lead.id ? picked.parts : defaults(lead)) : [];
  const start = useMutation({
    mutationFn: () => startQuote(entityId, { leadId: lead!.id, parts, ...(currency && currency !== currencies[0] ? { currency } : {}) }),
    onSuccess: (r) => {
      void qc.invalidateQueries({ queryKey: ["quotes"] });
      void qc.invalidateQueries({ queryKey: ["lead", lead!.id] });
      navigate(`/quotations/${r.quote.id}?step=lead`, { replace: true });
    },
    onError: (e) => notify.error("Could not start the quotation", e instanceof ApiError ? e.message : undefined),
  });
  const toggle = (p: QuotePartType) => {
    if (!lead) return;
    const next = parts.includes(p) ? parts.filter((x) => x !== p) : [...parts, p];
    setPicked({ lead: lead.id, parts: QUOTE_PART_TYPES.filter((x) => next.includes(x)) });
  };

  return (
    <div className="flex flex-col gap-4">
      <PageHeading title="New Quotation" description="Choose a lead that is ready to quote, then the parts the quotation covers." actions={<Button asChild variant="secondary"><Link to="/quotations"><X aria-hidden />Cancel</Link></Button>} />
      {ready.isLoading ? <LoadingState label="Loading leads…" /> : null}
      {ready.data && !ready.data.leads.length ? (
        <EmptyState icon={CheckCircle2} title="No lead is ready to quote" description="Move a lead to the Quotation stage first. A lead that already has a quotation is not listed." />
      ) : null}
      {leadId && ready.data && !lead ? (
        <p role="alert" className="text-table text-warning-foreground">This lead is not ready to quote: it is not at the Quotation stage, already has a quotation, or you cannot see it.</p>
      ) : null}
      {ready.data?.leads.length ? (
        <Card>
          <CardTitle icon={ClipboardList}>Lead</CardTitle>
          <ul className="mt-3 flex flex-col gap-2" aria-label="Leads ready to quote">
            {ready.data.leads.map((l) => (
              <li key={l.id}>
                <label className={cn("flex cursor-pointer items-start gap-3 rounded-md border border-border px-3 py-2.5 transition-colors hover:bg-muted/40", l.id === leadId && "border-primary/50 bg-primary/5")}>
                  <input type="radio" name="lead" className="mt-1 accent-primary" checked={l.id === leadId} onChange={() => setParams({ lead: String(l.id) }, { replace: true })} />
                  <span className="min-w-0">
                    <span className="block text-table font-medium"><span className="font-mono">{l.leadNumber}</span> · {l.companyName}</span>
                    <span className="block text-label text-muted-foreground">
                      {l.requirementTypes.length ? l.requirementTypes.map((t) => REQUIREMENT_TYPE_LABELS[t]).join(", ") : "No requirement type"} · {l.owner.name}{l.frozenAt ? ` · Ready since ${formatDate(l.frozenAt)}` : ""}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
      {lead ? (
        <Card>
          <CardTitle icon={FilePlus2}>Parts</CardTitle>
          <p className="mt-1 text-label text-muted-foreground">One combined quotation, with a part for each requirement. Parts can be added or removed later in the wizard.</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {QUOTE_PART_TYPES.map((p) => {
              const Icon = PART_ICONS[p];
              const on = parts.includes(p);
              return (
                <label key={p} className={cn("flex cursor-pointer items-start gap-3 rounded-md border border-border px-3 py-2.5 transition-colors hover:bg-muted/40", on && "border-primary/50 bg-primary/5")}>
                  <input type="checkbox" className="mt-1 accent-primary" checked={on} onChange={() => toggle(p)} />
                  <Icon className="mt-0.5 size-4 shrink-0 text-brand-foreground" aria-hidden />
                  <span className="min-w-0">
                    <span className="block text-table font-medium">{PART_FORMATS[p].name}</span>
                    <span className="block text-label text-muted-foreground">{PART_FORMATS[p].blurb}</span>
                  </span>
                </label>
              );
            })}
          </div>
          {currencies.length > 1 ? (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <label htmlFor="new-cur" className="flex items-center gap-2 text-table font-medium"><Coins className="size-4 text-brand-foreground" aria-hidden />Currency</label>
              <select id="new-cur" className={cn(selectClass, "w-40")} value={currency} onChange={(e) => lead && setPickedCurrency({ lead: lead.id, currency: e.target.value })}>
                {currencies.map((c, i) => <option key={c} value={c}>{c}{i === 0 ? " (base)" : ""}</option>)}
              </select>
              <p className="text-label text-muted-foreground">{requested && currencies.includes(requested) ? `The customer asked for ${requested}. ` : ""}Can be changed later on Customer & Letter.</p>
            </div>
          ) : null}
          {requested && !currencies.includes(requested) ? (
            <p className="mt-3 text-label text-muted-foreground">The customer asked for {requested}. Add its rate under Masters → Exchange Rates, or type a rate for this quotation on Customer &amp; Letter.</p>
          ) : null}
          <div className="mt-4 flex items-center justify-end gap-3">
            {!parts.length ? <p className="text-label text-muted-foreground">Choose at least one part.</p> : null}
            <Button disabled={!parts.length || start.isPending} onClick={() => start.mutate()}>{start.isPending ? "Starting…" : "Start Quotation"}<ArrowRight aria-hidden /></Button>
          </div>
        </Card>
      ) : null}
    </div>
  );
}

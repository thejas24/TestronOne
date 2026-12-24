import { useQuery } from "@tanstack/react-query";
import { ArrowRight, FileDown, FileText, Info, Plus } from "lucide-react";
import { Link } from "react-router";
import { PART_NAMES, formatMinor } from "@testron/shared/quotation";
import type { LeadWorkspace } from "@testron/shared";
import { fetchQuotes, quotePreviewUrl } from "@/api/quotes";
import { CardTitle } from "@/components/company/card-title";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatDate } from "@/lib/format-date";
import { PART_ICONS, QUOTE_STATUS } from "./quote-meta";

/**
 * SPEC-0005-ADD-002 Phase 4: the Quotation section of the lead page. Shows the lead's quotation
 * with its current revision and the next action: Create Quotation when the lead is ready to quote,
 * Continue Draft while a draft is open. Issued PDFs and revisions are added with approval (Phase 5).
 */
export function LeadQuotationCard({ lead, entityId }: { lead: LeadWorkspace; entityId: number }) {
  const quotes = useQuery({ queryKey: ["quotes", "lead", entityId, lead.id], queryFn: ({ signal }) => fetchQuotes(entityId, { leadId: lead.id, includeCancelled: true }, signal) });
  const list = quotes.data?.quotes ?? [];
  const live = list.find((q) => q.status !== "cancelled");
  const discarded = list.filter((q) => q.status === "cancelled").length;
  const r = live?.current;
  const s = r ? QUOTE_STATUS[r.status] : null;
  const ready = !live && lead.status === "quotation";
  const action = live ? (
    <Button asChild size="sm"><Link to={`/quotations/${live.id}`}>{r?.status === "draft" ? "Continue Draft" : "Open"}<ArrowRight aria-hidden /></Link></Button>
  ) : ready ? (
    <Button asChild size="sm"><Link to={`/quotations/new?lead=${lead.id}`}><Plus aria-hidden />Create Quotation</Link></Button>
  ) : null;
  return (
    <Card>
      <CardTitle icon={FileText} action={action}>Quotation</CardTitle>
      {quotes.isLoading ? <p className="mt-3 text-table text-muted-foreground">Loading…</p> : null}
      {live && r ? (
        <div className="mt-3 flex flex-wrap items-start gap-3 rounded-lg border border-border p-3">
          <span className="flex shrink-0 gap-1">
            {r.parts.map((p) => { const Icon = PART_ICONS[p]; return <span key={p} title={PART_NAMES[p]} className="flex size-8 items-center justify-center rounded-md bg-primary/10 text-brand-foreground"><Icon className="size-4" aria-hidden /></span>; })}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-table font-medium">
              <span className="font-mono">{live.number ?? "Draft"}</span>
              <span className="text-muted-foreground">{` · Rev ${r.revision}`}</span>
              {s ? <span className="ml-2 align-middle"><StatusBadge tone={s.tone}>{s.label}</StatusBadge></span> : null}
            </p>
            <p className="text-label text-muted-foreground">
              {r.parts.map((p) => PART_NAMES[p]).join(", ")}
              {r.createdBy ? ` · started by ${r.createdBy.name}` : ""} · edited {formatDate(r.updatedAt)}
            </p>
            {r.beforeTaxMinor != null ? <p className="mt-1 text-table tabular-nums">{formatMinor(r.beforeTaxMinor, r.currency)} {r.currency} before tax</p> : null}
            {r.returnComment ? <p className="mt-1 text-label text-warning-foreground">Returned: {r.returnComment}</p> : null}
          </div>
          {r.status === "draft" || r.status === "awaiting_approval" ? (
            <Button asChild size="sm" variant="secondary"><a href={quotePreviewUrl(entityId, live.id)} target="_blank" rel="noopener"><FileDown aria-hidden />Preview PDF</a></Button>
          ) : null}
        </div>
      ) : null}
      {!quotes.isLoading && !live ? (
        <p className="mt-3 flex items-start gap-2 text-table text-muted-foreground">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          {ready ? "This lead is ready to quote. The requirement was saved when the lead moved to Quotation." : "Move the lead to the Quotation stage to prepare a quotation."}
        </p>
      ) : null}
      {discarded ? <p className="mt-2 text-label text-muted-foreground">{discarded} discarded {discarded === 1 ? "draft" : "drafts"} kept in the history.</p> : null}
    </Card>
  );
}

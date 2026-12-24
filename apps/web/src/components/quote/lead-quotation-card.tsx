import { useQuery } from "@tanstack/react-query";
import { ArrowRight, FileDown, FileText, Handshake, Info, Plus, ThumbsDown, TimerOff } from "lucide-react";
import { Link } from "react-router";
import { PART_NAMES, formatMinor } from "@testron/shared/quotation";
import { isLeadClosed, type LeadWorkspace } from "@testron/shared";
import { fetchQuote, fetchQuotes, issuedPdfUrl, quotePreviewUrl } from "@/api/quotes";
import { CardTitle } from "@/components/company/card-title";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatDate } from "@/lib/format-date";
import { isExpired } from "./quote-overview";
import { PART_ICONS, QUOTE_STATUS } from "./quote-meta";

/**
 * SPEC-0005-ADD-002 Phase 4: the Quotation section of the lead page. Shows the lead's quotation
 * with its current revision and the next action: Create Quotation when the lead is ready to quote,
 * Continue Draft while a draft is open; Phase 5 adds the issued PDFs of every revision, the
 * customer's answer and the expiry badge.
 */
export function LeadQuotationCard({ lead, entityId }: { lead: LeadWorkspace; entityId: number }) {
  const quotes = useQuery({ queryKey: ["quotes", "lead", entityId, lead.id], queryFn: ({ signal }) => fetchQuotes(entityId, { leadId: lead.id, includeCancelled: true }, signal) });
  const list = quotes.data?.quotes ?? [];
  const live = list.find((q) => q.status !== "cancelled");
  const discarded = list.filter((q) => q.status === "cancelled").length;
  const r = live?.current;
  const detail = useQuery({ queryKey: ["quote", entityId, live?.id], queryFn: ({ signal }) => fetchQuote(entityId, live!.id, signal), enabled: !!live });
  const pdfs = (detail.data?.quote.revisions ?? []).filter((x) => x.document);
  const issued = [...(detail.data?.quote.revisions ?? [])].reverse().find((x) => x.status === "issued");
  const waiting = !!live && live.status === "open" && !live.outcome && r?.status === "issued";
  const s = r ? QUOTE_STATUS[r.status] : null;
  const ready = !live && lead.status === "quotation";
  const action = live ? (
    <Button asChild size="sm"><Link to={`/quotations/${live.id}`}>{r?.status === "draft" ? "Continue Draft" : r?.status === "awaiting_approval" ? "Open for Approval" : waiting ? "Customer's Answer" : "Open"}<ArrowRight aria-hidden /></Link></Button>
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
              {live.outcome === "approved" ? <span className="ml-2 align-middle"><StatusBadge tone="success"><Handshake className="size-3.5" aria-hidden />Customer approved</StatusBadge></span> : null}
              {live.outcome === "declined" ? <span className="ml-2 align-middle"><StatusBadge tone="danger"><ThumbsDown className="size-3.5" aria-hidden />Customer declined</StatusBadge></span> : null}
              {issued && !live.outcome && isExpired(issued) ? <span className="ml-2 align-middle"><StatusBadge tone="danger"><TimerOff className="size-3.5" aria-hidden />Expired</StatusBadge></span> : null}
            </p>
            <p className="text-label text-muted-foreground">
              {r.parts.map((p) => PART_NAMES[p]).join(", ")}
              {r.createdBy ? ` · started by ${r.createdBy.name}` : ""} · edited {formatDate(r.updatedAt)}
            </p>
            {r.beforeTaxMinor != null ? <p className="mt-1 text-table tabular-nums">{formatMinor(r.beforeTaxMinor, r.currency)} {r.currency} before tax</p> : null}
            {r.status === "draft" && r.returnComment ? <p className="mt-1 text-label text-warning-foreground">Returned: {r.returnComment}</p> : null}
            {issued?.validUntil && !live.outcome ? <p className="text-label text-muted-foreground">Rev {issued.revision} valid until {formatDate(issued.validUntil)}{issued.sentAt ? ` · sent ${formatDate(issued.sentAt)}` : ""}</p> : null}
            {pdfs.length ? (
              <p className="mt-2 flex flex-wrap gap-2">
                {pdfs.map((x) => <a key={x.id} className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-label hover:bg-muted/60" href={issuedPdfUrl(entityId, lead.id, x.document!.id)} target="_blank" rel="noopener"><FileText className="size-3.5" aria-hidden />Rev {x.revision} PDF</a>)}
              </p>
            ) : null}
          </div>
          {r.status === "draft" || r.status === "awaiting_approval" ? (
            <Button asChild size="sm" variant="secondary"><a href={quotePreviewUrl(entityId, live.id)} target="_blank" rel="noopener"><FileDown aria-hidden />Preview PDF</a></Button>
          ) : null}
        </div>
      ) : null}
      {!quotes.isLoading && !live ? (
        <p className="mt-3 flex items-start gap-2 text-table text-muted-foreground">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          {ready ? "This lead is ready to quote. The requirement was saved when the lead moved to Quotation." : isLeadClosed(lead.status) ? "This lead closed without a quotation." : "Move the lead to the Quotation stage to prepare a quotation."}
        </p>
      ) : null}
      {discarded ? <p className="mt-2 text-label text-muted-foreground">{discarded} discarded {discarded === 1 ? "draft" : "drafts"} kept in the history.</p> : null}
    </Card>
  );
}

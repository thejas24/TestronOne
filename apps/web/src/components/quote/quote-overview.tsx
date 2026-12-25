import { useQuery } from "@tanstack/react-query";
import { Banknote, CalendarClock, FileCheck2, FileText, GitCompare, Handshake, History, ListChecks, Send, ThumbsDown, TimerOff } from "lucide-react";
import { useState } from "react";
import { diffQuoteRevisions, formatMinor } from "@testron/shared/quotation";
import { fetchQuoteRevision, issuedPdfUrl, REQUOTE_CATEGORIES, SENT_CHANNELS, type QuoteDetail, type QuoteRevisionSummary } from "@/api/quotes";
import { CardTitle } from "@/components/company/card-title";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { LoadingState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatDate, formatDateTime } from "@/lib/format-date";
import { OutcomeDialog, SentDialog } from "./quote-actions";
import { QUOTE_STATUS } from "./quote-meta";
import { Stat } from "./quote-ui";
import { QuoteCostingCard } from "./catalogue-bits";

/** SPEC-0005-ADD-002 Phase 5: an issued quotation: the valid offer, the customer's answer, every revision. */

const money = (minor: number | null, currency: string) => (minor == null ? "—" : `${formatMinor(minor, currency)} ${currency}`);
const CATEGORY = Object.fromEntries(REQUOTE_CATEGORIES) as Record<string, string>;
const CHANNEL = Object.fromEntries(SENT_CHANNELS) as Record<string, string>;

export const isExpired = (r: Pick<QuoteRevisionSummary, "validUntil">) => !!r.validUntil && new Date(r.validUntil).getTime() < Date.now();

const EVENT_LABELS: Record<string, string> = {
  created: "Draft started",
  started_over: "Started over",
  submitted: "Submitted for approval",
  returned: "Returned for changes",
  approved: "Approved and issued",
  discarded: "Draft discarded",
  cancelled: "Quotation cancelled",
  sent: "Marked as sent",
  outcome_approved: "Customer approved",
  outcome_declined: "Customer declined",
  outcome_requote: "Customer asked for a Re-Quote",
  revision_started: "New revision started",
  masters_updated: "Updated to the current masters",
  currency_changed: "Currency or exchange rate changed",
};

export function QuoteOverview({ entityId, quote, onRequote }: { entityId: number; quote: QuoteDetail; onRequote: () => void }) {
  const [sending, setSending] = useState(false);
  const [answering, setAnswering] = useState(false);
  const issued = [...quote.revisions].reverse().find((r) => r.status === "issued");
  const canAnswer = quote.status === "open" && !quote.outcome && !!issued && quote.lead.status === "quotation_released" && !quote.open;
  return (
    <div className="flex flex-col gap-4">
      {issued ? (
        <Card>
          <CardTitle
            icon={FileText}
            action={issued.document ? <Button asChild size="sm" variant="secondary"><a href={issuedPdfUrl(entityId, quote.lead.id, issued.document.id)} target="_blank" rel="noopener"><FileText aria-hidden />Open PDF</a></Button> : null}
          >
            {quote.outcome ? "Final offer" : "Valid offer"}: Rev {issued.revision}
          </CardTitle>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <Stat icon={Banknote} label="Total before tax" value={money(issued.beforeTaxMinor, issued.currency)} />
            <Stat icon={Banknote} label="Grand total" value={money(issued.totalMinor, issued.currency)} />
            <Stat icon={FileCheck2} label={issued.approvedBy ? `Issued by ${issued.approvedBy.name}` : "Issued"} value={issued.approvedAt ? formatDate(issued.approvedAt) : "—"} />
            <Stat icon={CalendarClock} label="Valid until" value={issued.validUntil ? formatDate(issued.validUntil) : "—"} />
          </div>
          {issued.exchangeRate && issued.baseCurrency && issued.currency !== issued.baseCurrency ? (
            <p className="mt-2 text-label text-muted-foreground">
              At 1 {issued.currency} = {issued.exchangeRate} {issued.baseCurrency} (frozen when issued): {money(issued.beforeTaxBaseMinor, issued.baseCurrency)} before tax, {money(issued.totalBaseMinor, issued.baseCurrency)} in all. Internal, never printed.
            </p>
          ) : null}
          <div className="mt-3 flex flex-wrap items-center gap-2 text-table text-muted-foreground">
            {isExpired(issued) && !quote.outcome ? <StatusBadge tone="danger"><TimerOff className="size-3.5" aria-hidden />Expired. It can still be re-quoted.</StatusBadge> : null}
            {issued.sentAt ? <span className="inline-flex items-center gap-1"><Send className="size-4" aria-hidden />Sent {formatDate(issued.sentAt)}{issued.sentChannel ? ` by ${CHANNEL[issued.sentChannel] ?? issued.sentChannel}` : ""}</span> : <span className="inline-flex items-center gap-1"><Send className="size-4" aria-hidden />Not marked as sent</span>}
          </div>
          {quote.outcome ? (
            <p className="mt-3 flex items-center gap-2 text-table">
              {quote.outcome === "approved" ? <Handshake className="size-4 text-success-foreground" aria-hidden /> : <ThumbsDown className="size-4 text-danger-foreground" aria-hidden />}
              {quote.outcome === "approved" ? "The customer approved this offer. The lead is won." : "The customer declined this offer. The lead is lost."}
              {quote.outcomeAt ? <span className="text-muted-foreground">{formatDate(quote.outcomeAt)}</span> : null}
            </p>
          ) : canAnswer ? (
            <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
              <Button variant="secondary" onClick={() => setSending(true)}><Send aria-hidden />Mark as Sent</Button>
              <Button onClick={() => setAnswering(true)}><Handshake aria-hidden />Customer's Answer</Button>
            </div>
          ) : null}
        </Card>
      ) : null}
      {issued ? <QuoteCostingCard entityId={entityId} quoteId={quote.id} revisionId={issued.id} /> : null}
      <RevisionsCard entityId={entityId} quote={quote} />
      <HistoryCard quote={quote} />
      {sending ? <SentDialog entityId={entityId} quote={quote} onClose={() => setSending(false)} /> : null}
      {answering && issued ? <OutcomeDialog entityId={entityId} quote={quote} issued={issued} onClose={() => setAnswering(false)} onRequote={onRequote} /> : null}
    </div>
  );
}

/** Every revision with its status, who prepared and approved it, the total and its PDF; compare any two. */
export function RevisionsCard({ entityId, quote }: { entityId: number; quote: QuoteDetail }) {
  const [picked, setPicked] = useState<number[]>([]);
  const [comparing, setComparing] = useState(false);
  const revisions = quote.revisions.filter((r) => r.status !== "discarded");
  const stored = revisions.filter((r) => r.status === "issued" || r.status === "superseded");
  const toggle = (id: number) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p.slice(-1), id]));
  return (
    <Card>
      <CardTitle icon={ListChecks} action={stored.length > 1 ? <Button size="sm" variant="secondary" disabled={picked.length !== 2} onClick={() => setComparing(true)}><GitCompare aria-hidden />Compare</Button> : null}>Revisions</CardTitle>
      {stored.length > 1 ? <p className="mt-1 text-label text-muted-foreground">Tick two issued revisions to compare them.</p> : null}
      <ul className="mt-3 flex flex-col divide-y divide-border">
        {revisions.map((r) => {
          const prev = stored.filter((x) => x.revision < r.revision).at(-1);
          const delta = prev && prev.currency === r.currency && prev.totalMinor != null && r.totalMinor != null && r.status !== "draft" ? r.totalMinor - prev.totalMinor : null;
          const s = QUOTE_STATUS[r.status];
          const compare = r.status === "issued" || r.status === "superseded";
          return (
            <li key={r.id} className="flex flex-wrap items-start gap-x-4 gap-y-1 py-3">
              <label className="flex min-w-[9rem] items-center gap-2">
                {compare && stored.length > 1 ? <input type="checkbox" className="accent-primary" aria-label={`Compare Rev ${r.revision}`} checked={picked.includes(r.id)} onChange={() => toggle(r.id)} /> : null}
                <span className="font-medium tabular-nums">Rev {r.revision}</span>
                <StatusBadge tone={s.tone}>{s.label}</StatusBadge>
              </label>
              <div className="min-w-0 flex-1 text-table">
                <p className="tabular-nums">
                  {money(r.totalMinor, r.currency)}
                  {delta != null && delta !== 0 ? <span className={delta < 0 ? "ml-2 text-success-foreground" : "ml-2 text-warning-foreground"}>{delta > 0 ? "+" : "−"}{formatMinor(Math.abs(delta), r.currency)}</span> : null}
                </p>
                <p className="text-label text-muted-foreground">
                  Prepared by {r.createdBy?.name ?? "—"}
                  {r.approvedBy ? ` · approved by ${r.approvedBy.name}` : ""}
                  {r.approvedAt ? ` · ${formatDate(r.approvedAt)}` : ` · ${formatDate(r.createdAt)}`}
                </p>
                {r.requoteCategory ? <p className="text-label text-muted-foreground">Re-Quote: {CATEGORY[r.requoteCategory] ?? r.requoteCategory}{r.requoteReason ? `, ${r.requoteReason}` : ""}{r.requirementChanged ? " · requirement changed" : ""}</p> : null}
              </div>
              {r.document ? <Button asChild size="sm" variant="ghost"><a href={issuedPdfUrl(entityId, quote.lead.id, r.document.id)} target="_blank" rel="noopener"><FileText aria-hidden />PDF</a></Button> : null}
            </li>
          );
        })}
      </ul>
      {comparing && picked.length === 2 ? <CompareDialog entityId={entityId} quote={quote} ids={picked} onClose={() => setComparing(false)} /> : null}
    </Card>
  );
}

function CompareDialog({ entityId, quote, ids, onClose }: { entityId: number; quote: QuoteDetail; ids: number[]; onClose: () => void }) {
  const [a, b] = [...ids].sort((x, y) => (quote.revisions.find((r) => r.id === x)?.revision ?? 0) - (quote.revisions.find((r) => r.id === y)?.revision ?? 0));
  const first = useQuery({ queryKey: ["quote-revision", entityId, quote.id, a], queryFn: ({ signal }) => fetchQuoteRevision(entityId, quote.id, a!, signal), enabled: !!a });
  const second = useQuery({ queryKey: ["quote-revision", entityId, quote.id, b], queryFn: ({ signal }) => fetchQuoteRevision(entityId, quote.id, b!, signal), enabled: !!b });
  const A = first.data?.revision;
  const B = second.data?.revision;
  const diff = A?.snapshot && B?.snapshot ? diffQuoteRevisions(A.snapshot, B.snapshot) : null;
  return (
    <Dialog open size="lg" onClose={onClose} title={A && B ? `Rev ${A.revision} compared with Rev ${B.revision}` : "Compare revisions"} footer={<Button onClick={onClose}>Close</Button>}>
      {!diff ? (
        <LoadingState label="Loading revisions…" />
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-table text-muted-foreground">
            {diff.count} {diff.count === 1 ? "change" : "changes"}.{" "}
            {diff.sameCurrency && diff.totalChangeMinor != null ? `Total ${diff.totalChangeMinor >= 0 ? "up" : "down"} by ${formatMinor(Math.abs(diff.totalChangeMinor), B!.currency)} ${B!.currency}.` : "The currencies differ, so no price difference is worked out."}
          </p>
          <div className="max-h-[60vh] overflow-auto rounded-md border border-border">
            <table className="w-full text-table">
              <thead className="bg-muted/50 text-left text-label text-muted-foreground"><tr><th className="px-3 py-2">Area</th><th className="px-3 py-2">Item</th><th className="px-3 py-2">Rev {A!.revision}</th><th className="px-3 py-2">Rev {B!.revision}</th></tr></thead>
              <tbody>
                {diff.changes.map((c, i) => (
                  <tr key={i} className="border-t border-border align-top">
                    <td className="px-3 py-2">{c.area}{c.part ? <span className="block text-label text-muted-foreground">{c.part}</span> : null}</td>
                    <td className="px-3 py-2">{c.item}{c.field && c.field !== "value" && c.field !== "line" ? <span className="block text-label text-muted-foreground">{c.field}</span> : null}</td>
                    <td className="px-3 py-2 text-muted-foreground">{c.from || "—"}</td>
                    <td className="px-3 py-2">{c.to || "—"}</td>
                  </tr>
                ))}
                {!diff.changes.length ? <tr><td colSpan={4} className="px-3 py-3 text-muted-foreground">No differences.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Dialog>
  );
}

function HistoryCard({ quote }: { quote: QuoteDetail }) {
  if (!quote.events.length) return null;
  const rev = (id: number | null) => quote.revisions.find((r) => r.id === id)?.revision;
  return (
    <Card>
      <CardTitle icon={History}>History</CardTitle>
      <ol className="mt-3 flex flex-col gap-2">
        {[...quote.events].reverse().map((e) => (
          <li key={e.id} className="flex items-start gap-2 text-table">
            <CalendarClock className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span className="min-w-0">
              <span className="font-medium">{EVENT_LABELS[e.type] ?? e.type}</span>
              {rev(e.revisionId) != null ? <span className="text-muted-foreground"> · Rev {rev(e.revisionId)}</span> : null}
              <span className="block text-label text-muted-foreground">{e.actor?.name ?? "—"} · {formatDateTime(e.createdAt)}</span>
              {e.comment ? <span className="block text-label">{e.comment}</span> : null}
            </span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, CornerUpLeft, FileCheck2, Handshake, RefreshCcw, Send, ThumbsDown, TimerOff, XCircle } from "lucide-react";
import { useState } from "react";
import { LOST_REASONS, LOST_REASON_LABELS, minorToInput } from "@testron/shared";
import { ApiError } from "@/api/errors";
import {
  approveQuote,
  markQuoteSent,
  recordQuoteOutcome,
  returnQuote,
  REQUOTE_CATEGORIES,
  SENT_CHANNELS,
  submitQuote,
  type QuoteDetail,
  type QuoteRevisionSummary,
  type RequoteCategory,
  type ReviewIssueBody,
  type SentChannel,
} from "@/api/quotes";
import { Field, selectClass, useMasterValues } from "@/components/company-fields";
import { DealValueFields, dealDraftError, type DealDraft } from "@/components/deal-value";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format-date";
import { notify } from "@/lib/notify";
import { Flag, Segmented, textareaClass } from "./quote-ui";

/** SPEC-0005-ADD-002 Phase 5: submit, approve or return, mark as sent, and the customer's answer. */

/** Everything a change to the quote's state shows up in. */
export function useQuoteRefresh(entityId: number, quote: Pick<QuoteDetail, "id" | "lead">) {
  const qc = useQueryClient();
  return async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["quote", entityId, quote.id] }),
      qc.invalidateQueries({ queryKey: ["quote-doc", entityId, quote.id] }),
      qc.invalidateQueries({ queryKey: ["quotes"] }),
      qc.invalidateQueries({ queryKey: ["lead", quote.lead.id] }),
    ]);
  };
}

const errorText = (e: unknown) => (e instanceof Error ? e.message : undefined);
const issuesOf = (e: unknown): ReviewIssueBody[] => {
  const p = e instanceof ApiError ? (e.payload as { issues?: ReviewIssueBody[] } | undefined) : undefined;
  return Array.isArray(p?.issues) ? p.issues : [];
};
const codeOf = (e: unknown) => (e instanceof ApiError ? (e.payload as { code?: string } | undefined)?.code : undefined);

/** Review step: Submit for Approval. Saves first, then the server reruns every check. */
export function SubmitPanel({ entityId, quote, revision, flush, lockVersion, disabled, todo = 0 }: { entityId: number; quote: QuoteDetail; revision: number; flush: () => Promise<void>; lockVersion: () => number; disabled: boolean; todo?: number }) {
  const refresh = useQuoteRefresh(entityId, quote);
  const [confirm, setConfirm] = useState(false);
  const [issues, setIssues] = useState<ReviewIssueBody[]>([]);
  const submit = useMutation({
    mutationFn: async (confirmNoChanges: boolean) => {
      await flush();
      return submitQuote(entityId, quote.id, { lockVersion: lockVersion(), ...(confirmNoChanges ? { confirmNoChanges } : {}) });
    },
    onSuccess: async () => {
      setConfirm(false);
      notify.success("Submitted for approval", "An Admin or Super Admin other than you approves it.");
      await refresh();
    },
    onError: (e) => {
      if (codeOf(e) === "no_changes") {
        setConfirm(true);
        return;
      }
      const found = issuesOf(e);
      setIssues(found);
      notify.error("Could not submit", found.length ? `The server found ${found.length} ${found.length === 1 ? "item" : "items"} to fix first.` : errorText(e));
    },
  });
  return (
    <div className="flex flex-col gap-3 rounded-md border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 flex-1 text-table text-muted-foreground">
          {todo > 0 ? `Finish the ${todo} ${todo === 1 ? "item" : "items"} above to submit.` : revision > 0 ? "Submitting locks Rev " + revision + "." : "Submitting locks the draft."}{todo > 0 ? null : " The approver checks it, then the PDF is made, numbered and stored on the lead."}
        </p>
        <Button disabled={disabled || todo > 0 || submit.isPending} onClick={() => submit.mutate(false)}><Send aria-hidden />{submit.isPending ? "Submitting…" : "Submit for Approval"}</Button>
      </div>
      {issues.length && !todo ? <ul className="flex flex-col gap-1.5">{issues.map((i, n) => <li key={n}><Flag icon={XCircle}>{i.message}</Flag></li>)}</ul> : null}
      <Dialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Submit with no changes?"
        description={`Nothing in the offer has changed since Rev ${revision - 1}.`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(false)}>Keep Editing</Button>
            <Button disabled={submit.isPending} onClick={() => submit.mutate(true)}><Send aria-hidden />Submit Anyway</Button>
          </>
        }
      >
        <p className="text-table text-muted-foreground">The customer receives the same offer with a new revision number and date.</p>
      </Dialog>
    </div>
  );
}

/** Waiting for approval: Approve or Return for an approver who did not submit it. */
export function ApprovalActions({ entityId, quote, open, userId, approver }: { entityId: number; quote: QuoteDetail; open: { lockVersion: number }; userId: number | undefined; approver: boolean }) {
  const refresh = useQuoteRefresh(entityId, quote);
  const [returning, setReturning] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [issues, setIssues] = useState<ReviewIssueBody[]>([]);
  const current = quote.revisions.find((r) => r.status === "awaiting_approval");
  const own = current?.submittedById != null && current.submittedById === userId;
  const approve = useMutation({
    mutationFn: () => approveQuote(entityId, quote.id, open.lockVersion),
    onSuccess: async (r) => {
      setConfirming(false);
      notify.success(`Quotation ${r.number} issued`, "The PDF is stored on the lead.");
      await refresh();
    },
    onError: (e) => {
      setIssues(issuesOf(e));
      notify.error("Could not approve", errorText(e));
    },
  });
  if (!approver) return <p className="text-table">Waiting for an Admin or Super Admin to approve it.</p>;
  if (own) return <p className="text-table">You submitted this revision, so another Admin or Super Admin approves it. You can still return it for changes.{" "}<Button size="sm" variant="secondary" className="ml-2" onClick={() => setReturning(true)}><CornerUpLeft aria-hidden />Return</Button>{returning ? <ReturnDialog entityId={entityId} quote={quote} onClose={() => setReturning(false)} /> : null}</p>;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <p className="min-w-0 flex-1 text-table">Check the preview, then approve it or send it back with a comment.</p>
        <Button size="sm" variant="secondary" onClick={() => setReturning(true)}><CornerUpLeft aria-hidden />Return</Button>
        <Button size="sm" disabled={approve.isPending} onClick={() => setConfirming(true)}><FileCheck2 aria-hidden />Approve and Issue</Button>
      </div>
      {issues.length ? <ul className="flex flex-col gap-1.5">{issues.map((i, n) => <li key={n}><Flag icon={XCircle}>{i.message}</Flag></li>)}</ul> : null}
      {returning ? <ReturnDialog entityId={entityId} quote={quote} onClose={() => setReturning(false)} /> : null}
      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Approve and issue?"
        description={quote.number ? `It keeps the number ${quote.number}.` : "The quotation gets its number now."}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirming(false)}>Cancel</Button>
            <Button disabled={approve.isPending} onClick={() => approve.mutate()}><FileCheck2 aria-hidden />{approve.isPending ? "Making the PDF…" : "Approve and Issue"}</Button>
          </>
        }
      >
        <p className="text-table text-muted-foreground">The PDF is made from the server's own figures, signed, and stored on the lead. It is never changed afterwards. The lead moves to Quotation Released.</p>
      </Dialog>
    </div>
  );
}

function ReturnDialog({ entityId, quote, onClose }: { entityId: number; quote: QuoteDetail; onClose: () => void }) {
  const refresh = useQuoteRefresh(entityId, quote);
  const [comment, setComment] = useState("");
  const send = useMutation({
    mutationFn: () => returnQuote(entityId, quote.id, comment.trim()),
    onSuccess: async () => {
      notify.success("Returned for changes");
      onClose();
      await refresh();
    },
    onError: (e) => notify.error("Could not return", errorText(e)),
  });
  return (
    <Dialog
      open
      onClose={onClose}
      title="Return for changes?"
      description="The draft opens for editing again. Your comment is shown to whoever prepares it."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button disabled={!comment.trim() || send.isPending} onClick={() => send.mutate()}><CornerUpLeft aria-hidden />Return</Button>
        </>
      }
    >
      <label htmlFor="return-comment" className="text-table font-medium">What needs changing</label>
      <textarea id="return-comment" rows={3} maxLength={1000} className={cn(textareaClass, "mt-1")} value={comment} onChange={(e) => setComment(e.target.value)} />
    </Dialog>
  );
}

const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Mark as sent: when and how the issued PDF went to the customer. */
export function SentDialog({ entityId, quote, onClose }: { entityId: number; quote: QuoteDetail; onClose: () => void }) {
  const refresh = useQuoteRefresh(entityId, quote);
  const [sentOn, setSentOn] = useState(todayKey());
  const [channel, setChannel] = useState<SentChannel>("email");
  const save = useMutation({
    mutationFn: () => markQuoteSent(entityId, quote.id, { sentOn, channel }),
    onSuccess: async () => {
      notify.success("Marked as sent", "Set a follow-up on the lead to chase the customer's answer.");
      onClose();
      await refresh();
    },
    onError: (e) => notify.error("Could not save", errorText(e)),
  });
  return (
    <Dialog
      open
      onClose={onClose}
      title="Mark as sent"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button disabled={!sentOn || save.isPending} onClick={() => save.mutate()}><Send aria-hidden />Save</Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Sent on" htmlFor="sent-on"><Input id="sent-on" type="date" max={todayKey()} value={sentOn} onChange={(e) => setSentOn(e.target.value)} /></Field>
        <Field label="How" htmlFor="sent-channel">
          <select id="sent-channel" className={selectClass} value={channel} onChange={(e) => setChannel(e.target.value as SentChannel)}>
            {SENT_CHANNELS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Field>
      </div>
    </Dialog>
  );
}

type Answer = "approved" | "requote" | "declined";

/** The customer's answer on the latest issued revision. */
export function OutcomeDialog({ entityId, quote, issued, onClose, onRequote }: { entityId: number; quote: QuoteDetail; issued: QuoteRevisionSummary; onClose: () => void; onRequote: () => void }) {
  const refresh = useQuoteRefresh(entityId, quote);
  const [answer, setAnswer] = useState<Answer>("approved");
  const [deal, setDeal] = useState<DealDraft>({ value: issued.beforeTaxMinor != null ? minorToInput(issued.beforeTaxMinor) : "", currency: issued.currency });
  const [notes, setNotes] = useState("");
  const [lostReason, setLostReason] = useState("");
  const [category, setCategory] = useState<RequoteCategory>("price");
  const [reason, setReason] = useState("");
  const [changed, setChanged] = useState(false);
  // CHG-000072: an Approved answer on an expired offer needs a tick.
  const expired = !!issued.validUntil && new Date(issued.validUntil).getTime() < Date.now();
  const [confirmExpired, setConfirmExpired] = useState(false);
  const lostReasons = useMasterValues("lostReason") ?? LOST_REASONS.map((code) => ({ code, label: LOST_REASON_LABELS[code] }));
  const dealError = answer === "approved" ? dealDraftError(deal, true) : null;
  const save = useMutation({
    mutationFn: () =>
      recordQuoteOutcome(
        entityId,
        quote.id,
        answer === "approved"
          ? { outcome: "approved", dealValue: deal.value.trim(), dealCurrency: deal.currency, ...(notes.trim() ? { notes: notes.trim() } : {}), ...(expired ? { confirmExpired } : {}) }
          : answer === "declined"
            ? { outcome: "declined", lostReason, ...(notes.trim() ? { notes: notes.trim() } : {}) }
            : { outcome: "requote", category, reason: reason.trim(), requirementChanged: changed },
      ),
    onSuccess: async (r) => {
      notify.success(r.outcome === "approved" ? "Customer approved. The lead is won." : r.outcome === "declined" ? "Customer declined. The lead is lost." : `Rev ${r.revision} started as a draft`);
      onClose();
      await refresh();
      if (r.outcome === "requote") onRequote();
    },
    onError: (e) => notify.error("Could not save the answer", errorText(e)),
  });
  const blocked = save.isPending || (answer === "approved" && (!!dealError || (expired && !confirmExpired))) || (answer === "declined" && !lostReason) || (answer === "requote" && !reason.trim());
  const ICON: Record<Answer, typeof Handshake> = { approved: Handshake, requote: RefreshCcw, declined: ThumbsDown };
  const Icon = ICON[answer];
  return (
    <Dialog
      open
      size="md"
      onClose={onClose}
      title="Customer's answer"
      description={`On ${quote.number ?? "the quotation"} Rev ${issued.revision}.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant={answer === "declined" ? "destructive" : "primary"} disabled={blocked} onClick={() => save.mutate()}><Icon aria-hidden />{answer === "approved" ? "Mark Approved" : answer === "declined" ? "Mark Declined" : "Start Re-Quote"}</Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Segmented label="Answer" value={answer} onChange={(v) => setAnswer(v as Answer)} options={[["approved", "Approved"], ["requote", "Re-Quote"], ["declined", "Declined"]]} />
        {answer === "approved" ? (
          <>
            <p className="flex items-start gap-2 text-table text-muted-foreground"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success-foreground" aria-hidden />The lead is won with this deal value. It starts from the total before tax; change it if the final figure differs.</p>
            <DealValueFields draft={deal} onChange={setDeal} required error={dealError} idPrefix="outcome" />
            {expired ? (
              <label className="flex items-start gap-2 text-table">
                <input type="checkbox" className="mt-1 accent-primary" checked={confirmExpired} onChange={(e) => setConfirmExpired(e.target.checked)} />
                <span>
                  <span className="flex items-center gap-1.5 font-medium text-danger-foreground"><TimerOff className="size-4" aria-hidden />This offer expired on {issued.validUntil ? formatDate(issued.validUntil) : "its validity date"}.</span>
                  <span className="block text-label text-muted-foreground">Record the customer&apos;s approval anyway.</span>
                </span>
              </label>
            ) : null}
          </>
        ) : null}
        {answer === "declined" ? (
          <Field label="Why the customer declined" htmlFor="outcome-lost">
            <select id="outcome-lost" className={selectClass} value={lostReason} onChange={(e) => setLostReason(e.target.value)}>
              <option value="">Choose a reason</option>
              {lostReasons.map((r) => <option key={r.code} value={r.code}>{r.label}</option>)}
            </select>
          </Field>
        ) : null}
        {answer === "requote" ? (
          <>
            <p className="text-table text-muted-foreground">Rev {issued.revision + 1} starts as a copy of Rev {issued.revision}, with the same number and today's date. Rev {issued.revision} stays the valid offer until the new one is issued.</p>
            <Field label="Reason" htmlFor="rq-category">
              <select id="rq-category" className={selectClass} value={category} onChange={(e) => setCategory(e.target.value as RequoteCategory)}>
                {REQUOTE_CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </Field>
            <Field label="What the customer asked for (internal, never printed)" htmlFor="rq-reason">
              <textarea id="rq-reason" rows={3} maxLength={500} className={textareaClass} value={reason} onChange={(e) => setReason(e.target.value)} />
            </Field>
            <label className="flex items-start gap-2 text-table">
              <input type="checkbox" className="mt-1 accent-primary" checked={changed} onChange={(e) => setChanged(e.target.checked)} />
              <span>The customer's requirement changed<span className="block text-label text-muted-foreground">A new requirement version is saved and the change is listed on the revision. Enter the new values in the wizard.</span></span>
            </label>
          </>
        ) : null}
        {answer !== "requote" ? (
          <Field label="Notes (optional)" htmlFor="outcome-notes">
            <textarea id="outcome-notes" rows={2} maxLength={2000} className={textareaClass} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
        ) : null}
      </div>
    </Dialog>
  );
}

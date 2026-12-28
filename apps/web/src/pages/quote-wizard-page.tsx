import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, ArrowRight, Check, CloudOff, CornerUpLeft, Database, Eye, FileDown, FileText, Hourglass, Loader2, PencilLine, RotateCcw, Target, Trash2, X } from "lucide-react";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { buildQuotePages, quotePagesInputFrom, QUOTE_PART_TYPES, type QuoteDocContext, type QuotePartType } from "@testron/shared/quotation";
import { ApiError } from "@/api/errors";
import { discardQuoteDraft, fetchQuote, fetchQuoteDocument, quotePreviewUrl, startQuoteOver, updateQuoteMasters, type OpenRevision, type QuoteCurrencyInfo, type QuoteDetail } from "@/api/quotes";
import { ApprovalActions, SubmitPanel, useQuoteRefresh } from "@/components/quote/quote-actions";
import { QuoteOverview } from "@/components/quote/quote-overview";
import { QUOTE_STATUS } from "@/components/quote/quote-meta";
import { QuotePreview } from "@/components/quote/quote-preview";
import { textareaClass } from "@/components/quote/quote-ui";
import { useQuoteDraft, type SaveStatus } from "@/components/quote/use-quote-draft";
import {
  BomStep, CustomerStep, DrawingStep, InputsStep, LeadStep, PagesStep, PriceStep, ReviewStep, STEPS, ScopeStep, SectionsStep, TermsStep,
  blockingByStep, useReviewIssues, type StepDef, type StepKey, type WizardCtx,
} from "@/components/quote/wizard-steps";
import { Button } from "@/components/ui/button";
import { shouldAskResume } from "@/components/quote/resume";
import { MASTERS_PATH, NAV_ITEMS } from "@/app/nav-config";
import { usePermissions } from "@/context/use-permissions";
import { Card } from "@/components/ui/card";
import { Banner, MastersChangedBanner } from "@/components/quote/quote-banner";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState, LoadingState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { useSession } from "@/context/session-context";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format-date";
import { notify } from "@/lib/notify";

/**
 * SPEC-0005-ADD-002 Phase 4 (SCR): the quotation wizard. The draft is saved as you work; leaving
 * keeps it. Reopening offers Continue or Start Over. Browser Back moves to the previous step. The
 * live A4 preview beside the form runs the same page code as the printed PDF.
 */
export function QuoteWizardPage() {
  const id = Number(useParams().id);
  const { activeEntityId } = useSession();
  const entityId = activeEntityId!;
  const detail = useQuery({ queryKey: ["quote", entityId, id], queryFn: ({ signal }) => fetchQuote(entityId, id, signal), enabled: activeEntityId !== undefined && Number.isInteger(id), staleTime: Infinity, refetchOnWindowFocus: false });
  const doc = useQuery({ queryKey: ["quote-doc", entityId, id], queryFn: ({ signal }) => fetchQuoteDocument(entityId, id, signal), enabled: activeEntityId !== undefined && Number.isInteger(id), staleTime: Infinity, refetchOnWindowFocus: false });

  if (detail.isLoading || doc.isLoading) return <LoadingState label="Loading quotation…" />;
  const err = detail.error ?? doc.error;
  if (err || !detail.data || !doc.data) {
    return <EmptyState icon={FileText} title="Could not open this quotation" description={err instanceof ApiError ? err.message : "Try again."} />;
  }
  const quote = detail.data.quote;
  if (!quote.open) return <NoDraft entityId={entityId} quote={quote} />;
  return <Wizard key={`${quote.open.id}-${detail.dataUpdatedAt}-${doc.dataUpdatedAt}`} entityId={entityId} quote={quote} open={quote.open} ctx={doc.data.context} currency={doc.data.currency} />;
}

function NoDraft({ entityId, quote }: { entityId: number; quote: QuoteDetail }) {
  const [, setParams] = useSearchParams();
  const issued = quote.revisions.some((r) => r.status === "issued" || r.status === "superseded");
  return (
    <div className="flex flex-col gap-4">
      <WizardHeader quote={quote} status={null} actions={<Button asChild variant="secondary" size="sm"><Link to={`/leads/${quote.lead.id}`}><Target aria-hidden />Open Lead</Link></Button>} />
      {issued ? (
        <QuoteOverview entityId={entityId} quote={quote} onRequote={() => setParams({ step: "lead" }, { replace: true })} />
      ) : (
        <EmptyState icon={FileText} title="No draft is open" description={quote.status === "cancelled" ? "This quotation was cancelled." : "This quotation has no draft to edit."} />
      )}
    </div>
  );
}

function Wizard({ entityId, quote, open, ctx, currency }: { entityId: number; quote: QuoteDetail; open: OpenRevision; ctx: QuoteDocContext; currency: QuoteCurrencyInfo }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const editable = open.status === "draft";
  const { user } = useSession();
  const approver = user?.role === "admin" || user?.role === "super_admin";
  const refresh = useQuoteRefresh(entityId, quote);
  const current = quote.revisions.find((r) => r.id === open.id);
  const masters = useMutation({
    mutationFn: async () => { await draft.flush(); return updateQuoteMasters(entityId, quote.id, draft.lockVersion()); },
    onSuccess: async () => { notify.success("Now using the current masters"); await refresh(); },
    onError: (e) => notify.error("Could not update", e instanceof Error ? e.message : undefined),
  });
  const draft = useQuoteDraft({ entityId, quoteId: quote.id, initial: open.state, lockVersion: open.lockVersion, step: open.wizardStep, editable });
  const { state } = draft;
  const [params, setParams] = useSearchParams();
  const hasMachine = !!state.q.machine;
  const steps = useMemo(() => STEPS.filter((s) => s.key !== "drawing" || hasMachine), [hasMachine]);
  const stepKey = (params.get("step") as StepKey | null) ?? null;
  const stepIndex = Math.max(0, steps.findIndex((s) => s.key === stepKey));
  const step = steps[stepIndex]!;
  const [part, setPartState] = useState<QuotePartType>(state.type);
  const currentPart = state.q[part] ? part : (QUOTE_PART_TYPES.find((p) => state.q[p]) ?? state.type);
  const [resume, setResume] = useState(() => shouldAskResume({ editable, hasStepInUrl: !!stepKey, lockVersion: open.lockVersion, wizardStep: open.wizardStep, updatedAt: open.updatedAt, updatedById: open.updatedBy?.id, meId: user?.id }));
  const [discarding, setDiscarding] = useState(false);
  const [confirmOver, setConfirmOver] = useState(false);
  const [view, setView] = useState<"form" | "preview">("form");
  const top = useRef<HTMLDivElement>(null);

  // First visit: open the step the draft was left at, without adding a history entry.
  useEffect(() => {
    const saved = STEPS[Math.min(open.wizardStep, STEPS.length - 1)]?.key;
    if (!stepKey) setParams({ step: saved && steps.some((x) => x.key === saved) ? saved : "lead" }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const { setStep } = draft;
  useEffect(() => { setStep(STEPS.findIndex((s) => s.key === step.key)); }, [step.key, setStep]);

  const goStep = useCallback((key: StepKey) => {
    setParams({ step: key });
    top.current?.scrollIntoView({ block: "start" });
  }, [setParams]);

  const built = useMemo(() => {
    try {
      return { ok: true as const, value: buildQuotePages(quotePagesInputFrom(ctx, state, { draft: true })) };
    } catch (e) {
      return { ok: false as const, error: e instanceof Error ? e.message : "The quotation could not be worked out." };
    }
  }, [ctx, state]);
  const issues = useReviewIssues(entityId, ctx, state, built.ok ? built.value : null);
  const { canSee } = usePermissions();
  const mastersNav = NAV_ITEMS.find((i) => i.path === MASTERS_PATH);
  const canOpenMasters = !!mastersNav && canSee(mastersNav);
  const deferredSpec = useDeferredValue(built.ok ? built.value.spec : null);

  const over = useMutation({
    mutationFn: () => startQuoteOver(entityId, quote.id, draft.lockVersion()),
    onSuccess: (r) => { draft.reset(r.revision.state, r.revision.lockVersion); setConfirmOver(false); setResume(false); setParams({ step: "lead" }, { replace: true }); notify.success("Started over from the requirement"); },
    onError: (e) => notify.error("Could not start over", e instanceof Error ? e.message : undefined),
  });

  const close = async () => {
    await draft.flush();
    void qc.invalidateQueries({ queryKey: ["quotes"] });
    navigate("/quotations");
  };

  if (!built.ok) {
    return <EmptyState icon={AlertTriangle} title="The quotation could not be worked out" description={built.error} />;
  }
  const w: WizardCtx = { entityId, state, update: draft.update, part: currentPart, setPart: setPartState, D: built.value.derived[currentPart]!, built: built.value, ctx, quote, readOnly: !editable || draft.status === "conflict", goStep, issues, canOpenMasters,
    money: { info: currency, flush: draft.flush, lockVersion: draft.lockVersion, refresh },
    review: editable ? (todo: number) => (
      <>
        <Card className="flex flex-wrap items-center gap-3 py-3">
          <Database className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <p className="min-w-0 flex-1 text-table text-muted-foreground">{open.revision > 0 ? `This revision keeps the master versions of Rev ${open.revision - 1}, so a later master edit does not show up as a customer change.` : "This draft keeps the suggestion rules and materials it started with."}{open.mastersChanged?.length ? ` Changed since: ${open.mastersChanged.join(" and ")}.` : " They are up to date."}</p>
          <Button size="sm" variant="secondary" disabled={masters.isPending || draft.status === "conflict"} onClick={() => masters.mutate()}><RotateCcw aria-hidden />Use Current Masters</Button>
        </Card>
        <SubmitPanel entityId={entityId} quote={quote} revision={open.revision} flush={draft.flush} lockVersion={draft.lockVersion} disabled={draft.status === "conflict"} todo={todo} />
      </>
    ) : undefined,
  };
  const target = step.target(currentPart);
  const Body = { lead: LeadStep, customer: CustomerStep, inputs: InputsStep, scope: ScopeStep, bom: BomStep, drawing: DrawingStep, sections: SectionsStep, pages: PagesStep, price: PriceStep, terms: TermsStep, review: ReviewStep }[step.key];

  return (
    <div ref={top} className="flex scroll-mt-4 flex-col gap-4">
      <WizardHeader
        quote={quote}
        status={<SaveBadge status={draft.status} savedAt={draft.savedAt} editable={editable} />}
        actions={
          <>
            <Button asChild variant="secondary" size="sm"><a href={quotePreviewUrl(entityId, quote.id)} target="_blank" rel="noopener"><FileDown aria-hidden />Preview PDF</a></Button>
            {editable ? <Button variant="secondary" size="sm" onClick={() => setConfirmOver(true)}><RotateCcw aria-hidden />Start Over</Button> : null}
            {editable ? <Button variant="secondary" size="sm" onClick={() => setDiscarding(true)}><Trash2 aria-hidden />Discard Draft</Button> : null}
            <Button size="sm" onClick={() => void close()}><X aria-hidden />Close</Button>
          </>
        }
      />
      {open.status === "awaiting_approval" ? (
        <Card className="flex flex-col gap-3 border-warning-border/40 bg-warning-surface py-3 text-warning-foreground">
          <p className="flex items-center gap-2 text-table font-medium"><Hourglass className="size-4 shrink-0" aria-hidden />Rev {open.revision} is waiting for approval and cannot be changed.</p>
          <div className="text-foreground"><ApprovalActions entityId={entityId} quote={quote} open={open} userId={user?.id} approver={approver} /></div>
        </Card>
      ) : null}
      {/* CHG-000072: a Re-Quote whose requirement changed starts as a copy of the old offer; say so. */}
      {editable && open.revision > 0 && current?.requirementChanged ? (
        <Banner icon={AlertTriangle} action={step.key !== "lead" ? <Button size="sm" variant="secondary" onClick={() => setParams({ step: "lead" })}>See the requirement</Button> : null}>
          The customer&apos;s requirement changed since Rev {open.revision - 1}{quote.requirement ? ` (now version ${quote.requirement.version})` : ""}. This draft is a copy of Rev {open.revision - 1}: update the inputs, scope and prices to match.
        </Banner>
      ) : null}
      {/* CHG-000086: any draft (Rev 0 too) can take the current masters; say when they changed. */}
      {editable ? <MastersChangedBanner changed={open.mastersChanged ?? []} disabled={masters.isPending || draft.status === "conflict"} onUse={() => masters.mutate()} /> : null}
      {editable && current?.returnComment && current.returnedAt ?<Banner icon={CornerUpLeft}>Returned for changes on {formatDateTime(current.returnedAt)}: {current.returnComment}</Banner> : null}
      {draft.status === "conflict" ? (
        <Banner icon={CloudOff} tone="danger" action={<Button size="sm" variant="secondary" onClick={() => window.location.reload()}><RotateCcw aria-hidden />Reload</Button>}>
          {draft.error ?? "Someone else changed this draft."} Your last change was not saved.
        </Banner>
      ) : null}

      {/* CHG-000085: the steps wrap onto a second line rather than hiding Terms and Review off the edge. */}
      <StepBar w={w} steps={steps} stepIndex={stepIndex} />

      <div role="group" aria-label="View" className="inline-flex w-fit rounded-md border border-border bg-muted/40 p-0.5 xl:hidden">
        {(["form", "preview"] as const).map((v) => (
          <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={cn("inline-flex items-center gap-1.5 rounded-[5px] px-3 py-1.5 text-button font-medium text-muted-foreground", view === v && "bg-card text-foreground shadow-subtle")}>
            {v === "form" ? <PencilLine className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}{v === "form" ? "Edit" : "Preview"}
          </button>
        ))}
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className={cn("min-w-0 flex-col gap-4", view === "form" ? "flex" : "hidden xl:flex")}>
          <Body w={w} />
          <div className="flex items-center justify-between gap-2 border-t border-border pt-4">
            <Button variant="secondary" disabled={stepIndex === 0} onClick={() => goStep(steps[stepIndex - 1]!.key)}><ArrowLeft aria-hidden />Back</Button>
            {stepIndex < steps.length - 1 ? <Button onClick={() => goStep(steps[stepIndex + 1]!.key)}>Next: {steps[stepIndex + 1]!.label}<ArrowRight aria-hidden /></Button> : null}
          </div>
        </div>
        <aside aria-label="Live preview" className={cn("min-w-0 xl:sticky xl:top-4 xl:h-[calc(100vh-2rem)]", view === "preview" ? "block h-[80vh]" : "hidden xl:block")}>
          {deferredSpec ? <QuotePreview spec={deferredSpec} title={`Draft quotation for ${quote.lead.leadNumber}`} scrollTo={target} /> : null}
        </aside>
      </div>

      <Dialog
        open={resume}
        onClose={() => setResume(false)}
        title="Continue this draft?"
        description={`Last saved ${formatDateTime(open.updatedAt)}${open.updatedBy && open.updatedBy.id !== user?.id ? ` by ${open.updatedBy.name}` : ""}. Continue where it was left, or start over from the lead's requirement.`}
        footer={
          <>
            <Button variant="secondary" onClick={() => { setResume(false); setConfirmOver(true); }}><RotateCcw aria-hidden />Start Over</Button>
            <Button onClick={() => setResume(false)}><ArrowRight aria-hidden />Continue</Button>
          </>
        }
      >
        <p className="text-table text-muted-foreground">Starting over replaces everything entered in this draft.</p>
      </Dialog>
      <Dialog
        open={confirmOver}
        onClose={() => setConfirmOver(false)}
        title="Start over?"
        description={open.revision > 0 ? "The draft is rebuilt from the last issued revision. Everything entered since is replaced." : "The draft is rebuilt from the lead's saved requirement. Everything entered in it is replaced."}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmOver(false)}>Cancel</Button>
            <Button variant="destructive" disabled={over.isPending} onClick={async () => { await draft.flush(); over.mutate(); }}><RotateCcw aria-hidden />{over.isPending ? "Starting over…" : "Start Over"}</Button>
          </>
        }
      >
        <p className="text-table text-muted-foreground">This cannot be undone.</p>
      </Dialog>
      {discarding ? <DiscardDialog entityId={entityId} quote={quote} revision={open.revision} beforeDiscard={draft.flush} onClose={() => setDiscarding(false)} /> : null}
    </div>
  );
}

function DiscardDialog({ entityId, quote, revision, beforeDiscard, onClose }: { entityId: number; quote: QuoteDetail; revision: number; beforeDiscard: () => Promise<void>; onClose: () => void }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [reason, setReason] = useState("");
  const discard = useMutation({
    mutationFn: async () => { await beforeDiscard(); return discardQuoteDraft(entityId, quote.id, reason.trim() || undefined); },
    onSuccess: (r) => {
      notify.success(r.cancelled ? "Draft discarded. The lead is ready to quote again." : "Re-Quote draft discarded. The last issued revision stays valid.");
      void qc.invalidateQueries({ queryKey: ["quotes"] });
      void qc.invalidateQueries({ queryKey: ["lead", quote.lead.id] });
      navigate(`/leads/${quote.lead.id}`);
    },
    onError: (e) => notify.error("Could not discard", e instanceof Error ? e.message : undefined),
  });
  return (
    <Dialog
      open
      onClose={onClose}
      title="Discard this draft?"
      description={revision > 0 ? "The last issued revision stays the valid offer." : "No quotation number was given, so none is used up. The lead goes back to Ready to Quote."}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant="destructive" disabled={discard.isPending} onClick={() => discard.mutate()}><Trash2 aria-hidden />{discard.isPending ? "Discarding…" : "Discard Draft"}</Button>
        </>
      }
    >
      <label htmlFor="discard-reason" className="text-table font-medium">Reason (optional)</label>
      <textarea id="discard-reason" rows={3} maxLength={500} className={cn(textareaClass, "mt-1")} value={reason} onChange={(e) => setReason(e.target.value)} />
    </Dialog>
  );
}

function WizardHeader({ quote, status, actions }: { quote: QuoteDetail; status: React.ReactNode; actions?: React.ReactNode }) {
  const current = quote.open ?? quote.revisions.at(-1);
  const s = current ? QUOTE_STATUS[current.status] : null;
  return (
    <header className="flex flex-col gap-3 border-b border-border pb-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-brand-foreground"><FileText className="size-6" aria-hidden /></span>
          <div className="min-w-0">
            <h1 className="break-words text-lg font-semibold text-foreground">
              {quote.number ? <span className="font-mono">{quote.number}</span> : <>Draft for <span className="font-mono">{quote.lead.leadNumber}</span></>}
              {current ? <span className="font-normal text-muted-foreground">{` · Rev ${current.revision}`}</span> : null}
            </h1>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-label text-muted-foreground">
              {s ? <StatusBadge tone={s.tone}>{s.label}</StatusBadge> : null}
              <Link className="text-link-foreground hover:underline" to={`/leads/${quote.lead.id}`}>{quote.lead.leadNumber}</Link>
              <span>{quote.lead.companyName}</span>
              {status}
            </p>
          </div>
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </header>
  );
}

function SaveBadge({ status, savedAt, editable }: { status: SaveStatus; savedAt: Date | null; editable: boolean }) {
  if (!editable) return null;
  const map: Record<SaveStatus, { icon: typeof Check; text: string; cls: string }> = {
    saved: { icon: Check, text: savedAt ? `Saved ${formatDateTime(savedAt)}` : "All changes saved", cls: "text-success-foreground" },
    pending: { icon: PencilLine, text: "Unsaved changes", cls: "text-muted-foreground" },
    saving: { icon: Loader2, text: "Saving…", cls: "text-muted-foreground" },
    error: { icon: CloudOff, text: "Not saved, retrying", cls: "text-warning-foreground" },
    conflict: { icon: AlertTriangle, text: "Not saved", cls: "text-danger-foreground" },
  };
  const m = map[status];
  return <span role="status" aria-live="polite" className={cn("inline-flex items-center gap-1", m.cls)}><m.icon className={cn("size-3.5", status === "saving" && "animate-spin")} aria-hidden />{m.text}</span>;
}


/** The wizard's steps. CHG-000088: each step shows how many things block approval there; Review shows the total. */
function StepBar({ w, steps, stepIndex }: { w: WizardCtx; steps: StepDef[]; stepIndex: number }) {
  const issues = w.issues;
  const todo: Partial<Record<StepKey, number>> = { ...blockingByStep(issues) };
  const total = issues.filter((i) => i.blocking).length;
  if (total) todo.review = total;
  return (
    <nav aria-label="Wizard steps" className="-mx-1 px-1">
      <ol className="flex flex-wrap gap-1">
        {steps.map((s, i) => (
          <li key={s.key}>
            <button
              type="button"
              aria-label={todo[s.key] ? `${s.label}, ${todo[s.key]} to do` : undefined}
              aria-current={s.key === steps[stepIndex]!.key ? "step" : undefined}
              onClick={() => w.goStep(s.key)}
              className={cn("flex items-center gap-1.5 rounded-md border border-transparent px-2.5 py-1.5 text-label font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", s.key === steps[stepIndex]!.key && "border-border bg-card text-foreground shadow-subtle")}
            >
              <span className={cn("flex size-5 items-center justify-center rounded-full text-[11px] tabular-nums", s.key === steps[stepIndex]!.key ? "bg-primary text-primary-foreground" : i < stepIndex ? "bg-primary/15 text-brand-foreground" : "bg-muted")}>{i < stepIndex ? <Check className="size-3" aria-hidden /> : i + 1}</span>
              {s.label}
              {todo[s.key] ? <span aria-hidden className="rounded-full bg-warning-surface px-1.5 text-[11px] font-semibold tabular-nums text-warning-foreground">{todo[s.key]}</span> : null}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

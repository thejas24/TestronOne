import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ClipboardList, Clock, Eye, MailOpen, Pencil, Save, SendHorizontal, CheckCircle2, Ban, Lock } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import {
  changedAnswers,
  isLeadClosed,
  isRequirementFrozen,
  REQUIREMENT_FORMS,
  REQUIREMENT_TYPES,
  type RequirementAnswers,
  type RequirementType,
  type TypeAnswers,
} from "@testron/shared";
import { ApiError } from "@/api/errors";
import { fetchLead } from "@/api/leads";
import { REQUIREMENT_STATUS_LABELS, saveStaffAnswers } from "@/api/requirementForms";
import { Notice } from "@/components/page-chips";
import { AnswerSummary } from "@/components/requirement-form/answer-summary";
import { FormRenderer } from "@/components/requirement-form/form-renderer";
import { FormTabs, FormTitle, ProgressBar, REQUIREMENT_STATUS_TONE, SectionNav } from "@/components/requirement-form/form-layout";
import { formProgress, type Progress } from "@/components/requirement-form/progress";
import { Button } from "@/components/ui/button";
import { LoadingState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { useSession } from "@/context/session-context";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format-date";
import { notify } from "@/lib/notify";

const LEAVE = "You have unsaved answers. Leave without saving?";

/**
 * CHG-000043 (SPEC-0004-ADD-009): a lead's requirement answers on their own page, laid out like
 * the customer form. Summary first (answered questions only), Edit Answers for the full form.
 * Same data and saves as before: the lead workspace and the staff-answers route (SPEC-0004-ADD-004).
 */
export function LeadRequirementsPage() {
  const id = Number(useParams().id);
  const { activeEntityId } = useSession();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const detail = useQuery({ queryKey: ["lead", id], queryFn: ({ signal }) => fetchLead(activeEntityId!, id, signal), enabled: activeEntityId !== undefined });
  const lead = detail.data?.lead;
  const [draft, setDraft] = useState<RequirementAnswers>({});
  const dirty = Object.keys(draft).length > 0;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const save = useMutation({
    mutationFn: (markSubmitted: boolean) => saveStaffAnswers(activeEntityId!, id, changedAnswers(lead!.requirement.answers, draft), markSubmitted),
    onSuccess: (_r, markSubmitted) => {
      setDraft({});
      notify.success(markSubmitted ? "Answers saved and marked submitted" : "Answers saved");
      void qc.invalidateQueries({ queryKey: ["lead", id] });
      void qc.invalidateQueries({ queryKey: ["leads"] });
    },
    onError: (e) => notify.error("Could not save answers", e instanceof Error ? e.message : undefined),
  });

  if (detail.isLoading) return <LoadingState label="Loading requirements…" />;
  if (detail.isError || !lead) return <p role="alert" className="text-danger-foreground">Could not load this lead. {detail.error instanceof ApiError ? detail.error.message : ""}</p>;

  const req = lead.requirement;
  const types = lead.requirementTypes;
  const asked = params.get("form");
  const active: RequirementType | undefined = types.find((t) => t === asked) ?? types[0];
  // SPEC-0005-ADD-002 / SPEC-0004-ADD-015: answers are read only once the requirement is frozen
  // (Quotation stages) or the lead is closed; the server refuses those saves too.
  const locked = !!lead && (isRequirementFrozen(lead.status) || isLeadClosed(lead.status));
  const editing = params.get("mode") === "edit" && !locked;
  const answersOf = (t: RequirementType) => (draft[t] ?? req.answers[t] ?? {}) as TypeAnswers;
  const perType = Object.fromEntries(types.map((t) => [t, formProgress(REQUIREMENT_FORMS[t], answersOf(t))])) as Partial<Record<RequirementType, Progress>>;
  const overall = Object.values(perType).reduce<Progress>((sum, p) => ({ answered: sum.answered + p!.answered, total: sum.total + p!.total }), { answered: 0, total: 0 });
  const kept = REQUIREMENT_TYPES.filter((t) => !types.includes(t) && req.answers[t] && Object.keys(req.answers[t]!).length > 0);
  const setParam = (next: Record<string, string | null>) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) { if (v === null) p.delete(k); else p.set(k, v); }
    setParams(p, { replace: true });
  };
  const toSummary = () => { if (dirty && !window.confirm(LEAVE)) return; setDraft({}); setParam({ mode: null }); };
  const title = lead.contactPerson?.trim() ? `${lead.leadNumber} / ${lead.contactPerson.trim()}` : lead.leadNumber;

  return (
    <div className="flex flex-col gap-4 pb-2">
      <header className="flex flex-col gap-3 border-b border-border pb-4">
        <Link to={`/leads/${id}`} onClick={(e) => { if (dirty && !window.confirm(LEAVE)) e.preventDefault(); }} className="inline-flex w-fit items-center gap-1.5 text-table text-link-foreground hover:underline">
          <ArrowLeft className="size-4" aria-hidden />{title}
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-brand-foreground"><ClipboardList className="size-6" aria-hidden /></span>
            <div className="min-w-0">
              <h1 className="text-lg font-semibold text-foreground">Requirements</h1>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-label text-muted-foreground">
                <span className="flex items-center gap-1.5">Customer form <StatusBadge tone={REQUIREMENT_STATUS_TONE[req.status] ?? "neutral"}>{REQUIREMENT_STATUS_LABELS[req.status]}</StatusBadge></span>
                {req.firstOpenedAt ? <span className="flex items-center gap-1"><MailOpen className="size-3.5" aria-hidden />Opened {formatDateTime(req.firstOpenedAt)}</span> : null}
                {req.submittedAt ? <span className="flex items-center gap-1"><CheckCircle2 className="size-3.5" aria-hidden />Submitted {formatDateTime(req.submittedAt)}</span> : null}
                {req.updatedAt && !req.submittedAt ? <span className="flex items-center gap-1"><Clock className="size-3.5" aria-hidden />Last saved {formatDateTime(req.updatedAt)}</span> : null}
              </p>
            </div>
          </div>
          {active && !locked ? (
            <div className="inline-flex rounded-lg border border-border bg-muted/40 p-1" role="group" aria-label="View">
              <button type="button" aria-pressed={!editing} onClick={toSummary} className={cn("flex items-center gap-1.5 rounded-md px-3 py-1.5 text-table", !editing ? "bg-card font-semibold shadow-subtle" : "text-muted-foreground hover:text-foreground")}>
                <Eye className="size-4" aria-hidden />Summary
              </button>
              <button type="button" aria-pressed={editing} onClick={() => setParam({ mode: "edit" })} className={cn("flex items-center gap-1.5 rounded-md px-3 py-1.5 text-table", editing ? "bg-card font-semibold shadow-subtle" : "text-muted-foreground hover:text-foreground")}>
                <Pencil className="size-4" aria-hidden />Edit Answers
              </button>
            </div>
          ) : null}
        </div>
      </header>

      {!active ? (
        <Notice icon={ClipboardList}>No requirement forms are chosen for this lead yet. <Link className="ml-1 text-link-foreground hover:underline" to={`/leads/${id}`}>Choose them on the lead.</Link></Notice>
      ) : (
        <>
          <div className="flex items-center gap-3">
            <ProgressBar label="Overall progress" progress={overall} />
            <span className="shrink-0 text-label text-muted-foreground">{overall.answered} of {overall.total} answered</span>
          </div>
          <FormTabs types={types} active={active} progress={perType} onSelect={(t) => setParam({ form: t })} />
          {kept.length ? <Notice icon={ClipboardList}>Answers are kept for forms no longer requested: {kept.map((t) => REQUIREMENT_FORMS[t].title).join(", ")}.</Notice> : null}
          {locked ? <Notice icon={Lock}>{isLeadClosed(lead!.status) ? "This lead is closed, so the answers are read only." : "The requirement was saved when the lead moved to Quotation, so the answers are read only. Changes go into the quotation."}</Notice> : null}
          {!locked && req.status === "revoked" ? <Notice icon={Ban}>The customer link is revoked. You can still save answers, but not mark them submitted.</Notice> : null}
          <FormTitle type={active} />
          <div className="grid gap-4 lg:grid-cols-[15rem_minmax(0,1fr)]">
            <SectionNav def={REQUIREMENT_FORMS[active]} answers={answersOf(active)} />
            {editing ? (
              <FormRenderer key={active} def={REQUIREMENT_FORMS[active]} answers={answersOf(active)} onChange={(next) => setDraft({ ...draft, [active]: next })} />
            ) : (
              <AnswerSummary key={active} def={REQUIREMENT_FORMS[active]} answers={answersOf(active)} />
            )}
          </div>
          {editing ? (
            <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center gap-3 border-t border-border bg-background/95 px-1 py-3 backdrop-blur">
              <Button type="button" disabled={!dirty || save.isPending} onClick={() => save.mutate(false)}><Save aria-hidden />Save Answers</Button>
              <Button type="button" variant="secondary" disabled={save.isPending || req.status === "revoked"} onClick={() => save.mutate(true)}><SendHorizontal aria-hidden />Save and Mark Submitted</Button>
              <Button type="button" variant="ghost" onClick={toSummary}><Eye aria-hidden />Back to Summary</Button>
              <span role="status" className="text-label text-muted-foreground">{save.isPending ? "Saving…" : dirty ? "Unsaved changes" : ""}</span>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

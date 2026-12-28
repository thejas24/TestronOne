import {
AlertTriangle,CheckCircle2,GitCompare,ShieldCheck,Sparkles
} from "lucide-react";
import { PART_NAMES,canApprove,quotePagesInputFrom,type ReviewIssue } from "@testron/shared/quotation";
import { CardTitle } from "@/components/company/card-title";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { QuoteCostingCard,useCanSeeCost } from "../catalogue-bits";
import { Flag,StepHead,WField,textareaClass } from "../quote-ui";
import { Link } from "react-router";
import { issueTarget } from "./review-issues";
import { parts,STEPS,type WizardCtx } from "./shared";

// ---------------------------------------------------------------- 11. Review

export function ReviewStep({ w }: { w: WizardCtx }) {
  const canSeeCost = useCanSeeCost();
  const issues = w.issues;
  const blocking = issues.filter((i) => i.blocking);
  const warnings = issues.filter((i) => !i.blocking);
  const reviewed = parts(w.state).every((p) => w.state.q[p]?.ok);
  return (
    <div className="flex flex-col gap-4">
      <StepHead icon={ShieldCheck} title="Review">These checks run again on the server before the quotation can be approved.</StepHead>
      {canSeeCost && w.quote.open && w.quote.open.status !== "draft" ? <QuoteCostingCard entityId={w.entityId} quoteId={w.quote.id} revisionId={w.quote.open.id} /> : null}
      <Card>
        <CardTitle icon={canApprove(issues) ? CheckCircle2 : AlertTriangle}>{blocking.length ? `${blocking.length} to do before approval` : "Ready for approval"}</CardTitle>
        <ul className="mt-3 flex flex-col gap-2">
          {blocking.map((i, n) => <li key={`b${n}`}><Flag icon={AlertTriangle}>{i.part ? <b>{PART_NAMES[i.part]}: </b> : null}{i.message}<IssueLink w={w} issue={i} /></Flag></li>)}
          {!blocking.length ? <li><Flag ok icon={CheckCircle2}>Nothing blocks approval.</Flag></li> : null}
        </ul>
        {warnings.length ? (
          <>
            <h3 className="mt-4 text-table font-semibold">To look at</h3>
            <ul className="mt-2 flex flex-col gap-1.5">
              {warnings.map((i, n) => <li key={`w${n}`} className="flex items-start gap-2 text-table text-muted-foreground"><AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning-foreground" aria-hidden /><span>{i.part ? `${PART_NAMES[i.part]}: ` : ""}{i.message}<IssueLink w={w} issue={i} /></span></li>)}
            </ul>
          </>
        ) : null}
      </Card>
      <Card>
        <label className="flex items-start gap-2 text-table">
          <input type="checkbox" className="mt-1 accent-primary" disabled={w.readOnly} checked={reviewed} onChange={(e) => w.update((s) => { for (const p of parts(s)) { const q = s.q[p]; if (q) q.ok = e.target.checked; } }, true)} />
          <span>I have reviewed the bill of materials, sections, prices and terms.<span className="block text-label text-muted-foreground">Any later change clears this tick.</span></span>
        </label>
      </Card>
      {w.ctx.revision > 0 ? <RevisionSummary w={w} /> : null}
      {w.review?.(blocking.length)}
    </div>
  );
}

/** From Rev 1: what changed since the last issued revision, and the summary the customer reads. */
function RevisionSummary({ w }: { w: WizardCtx }) {
  const changes = (quotePagesInputFrom(w.ctx, w.state, { draft: true }).changes ?? []).filter((c) => c.area !== "Calculated values");
  const summary = w.state.doc?.summary ?? "";
  const suggest = () => changes.slice(0, 6).map((c) => `${c.item}${c.kind === "changed" && c.to ? `: ${c.to}` : c.kind === "added" ? " added" : c.kind === "removed" ? " removed" : ""}`).join("; ");
  return (
    <Card>
      <CardTitle icon={GitCompare}>Changes since Rev {w.ctx.revision - 1}</CardTitle>
      {changes.length ? (
        <ul className="mt-3 flex flex-col gap-1 text-table">
          {changes.slice(0, 12).map((c, i) => <li key={i} className="flex gap-2"><span className="w-36 shrink-0 text-muted-foreground">{c.area}{c.part ? ` (${c.part})` : ""}</span><span className="min-w-0">{c.item}{c.kind === "changed" ? `: ${c.from || "—"} → ${c.to || "—"}` : ` ${c.kind}`}</span></li>)}
          {changes.length > 12 ? <li className="text-label text-muted-foreground">and {changes.length - 12} more</li> : null}
        </ul>
      ) : <p className="mt-2 text-table text-muted-foreground">No changes yet. Submitting will ask for a confirmation.</p>}
      <div className="mt-4">
        <WField label="Summary for the customer" id="rev-summary" hint="Printed on the Revision History page. Keep it short.">
          <textarea id="rev-summary" rows={2} maxLength={300} className={textareaClass} disabled={w.readOnly} value={summary} onChange={(e) => { const v = e.target.value; w.update((s) => { s.doc ??= {}; s.doc.summary = v; }, true); }} />
        </WField>
        {changes.length && !summary.trim() && !w.readOnly ? <Button size="sm" variant="secondary" className="mt-2" onClick={() => { const v = suggest(); w.update((s) => { s.doc ??= {}; s.doc.summary = v.slice(0, 300); }, true); }}><Sparkles aria-hidden />Suggest from the changes</Button> : null}
      </div>
    </Card>
  );
}

/** CHG-000088: a link from a review issue to the step (or Masters) where it is fixed. */
export function IssueLink({ w, issue }: { w: WizardCtx; issue: ReviewIssue }) {
  const target = issueTarget(issue.code);
  const cls = "ml-2 whitespace-nowrap text-label font-medium text-brand-foreground underline-offset-2 hover:underline";
  if (target === "masters") return w.canOpenMasters ? <Link to="/masters" className={cls}>Open Masters</Link> : <span className="ml-2 text-label text-muted-foreground">An Admin fixes this in Masters.</span>;
  const step = target ? STEPS.find((s) => s.key === target) : undefined;
  if (!step || (step.key === "drawing" && !w.state.q.machine)) return null;
  const part = issue.part;
  return (
    <button type="button" className={cls} onClick={() => { if (part && w.state.q[part]) w.setPart(part); w.goStep(step.key); }}>
      Go to {step.label}
    </button>
  );
}

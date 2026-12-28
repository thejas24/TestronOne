import { BookOpen,ClipboardList,ListChecks,Plus,Trash2,X } from "lucide-react";
import { useState } from "react";
import { REQUIREMENT_FORMS,REQUIREMENT_TYPE_LABELS } from "@testron/shared";
import {
PART_FORMATS,PART_NAMES,QUOTE_PART_TYPES,
REQUIREMENT_OF_PART,quoteStateFromAnswers,applyHouseDefaults,defaultIncoterm,type QuotePartType
} from "@testron/shared/quotation";
import { CardTitle } from "@/components/company/card-title";
import { AnswerSummary } from "@/components/requirement-form/answer-summary";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format-date";
import { PART_ICONS } from "../quote-meta";
import { StepHead } from "../quote-ui";
import { parts,type WizardCtx } from "./shared";

// ---------------------------------------------------------------- 1. Requirement and parts

export function LeadStep({ w }: { w: WizardCtx }) {
  const req = w.quote.requirement;
  const have = parts(w.state);
  const [showAnswers, setShowAnswers] = useState<QuotePartType | null>(null);
  const addPart = (p: QuotePartType) =>
    w.update((s) => {
      const answers = req?.answers?.[REQUIREMENT_OF_PART[p]];
      const fresh = quoteStateFromAnswers(p, answers, { today: s.f.date || new Date().toISOString().slice(0, 10), rules: s.m.rules, masters: { doDi: s.m.doDi, torqueLimit: s.m.torqueLimit },
        // CHG-000077: the company's default Incoterm, unless the customer's form gave one.
        inco: (t) => defaultIncoterm(w.ctx.masters.incoterms, w.ctx.issuing, t) });
      const q = fresh.q[p];
      if (q) s.q[p] = applyHouseDefaults(p, q);
    });
  const removePart = (p: QuotePartType) => {
    if (have.length < 2) return;
    if (!window.confirm(`Remove ${PART_NAMES[p]} from this quotation? Its inputs, scope and prices are cleared.`)) return;
    w.update((s) => {
      delete s.q[p];
      if (s.type === p) s.type = QUOTE_PART_TYPES.find((t) => s.q[t]) ?? s.type;
      if (s.doc?.models) delete s.doc.models[p];
    });
    if (w.part === p) w.setPart(QUOTE_PART_TYPES.find((t) => t !== p && w.state.q[t]) ?? w.part);
  };
  return (
    <div className="flex flex-col gap-4">
      <StepHead icon={ClipboardList} title="Requirement and parts">
        The requirement is taken from the lead as it was when the lead moved to Quotation. Choose the parts this quotation covers.
      </StepHead>
      <Card>
        <CardTitle icon={BookOpen}>Requirement from the lead</CardTitle>
        {req ? (
          <p className="mt-2 text-table text-muted-foreground">
            Version {req.version}, saved {formatDate(req.frozenAt)}.{" "}
            {req.requirementTypes.length ? `Types: ${req.requirementTypes.map((t) => REQUIREMENT_TYPE_LABELS[t]).join(", ")}.` : "No requirement type was ticked."}
          </p>
        ) : (
          <p className="mt-2 text-table text-muted-foreground">No requirement was saved for this lead. Enter the inputs in the wizard.</p>
        )}
      </Card>
      <div className="grid gap-3 md:grid-cols-2">
        {QUOTE_PART_TYPES.map((p) => {
          const q = w.state.q[p];
          const Icon = PART_ICONS[p];
          const answers = req?.answers?.[REQUIREMENT_OF_PART[p]];
          const answered = answers ? Object.keys(answers).length : 0;
          return (
            <Card key={p} className={cn(!q && "border-dashed bg-muted/20")}>
              <div className="flex items-start gap-3">
                <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", q ? "bg-primary/10 text-brand-foreground" : "bg-muted text-muted-foreground")}><Icon className="size-5" aria-hidden /></span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-foreground">{PART_FORMATS[p].name}</p>
                  <p className="text-label text-muted-foreground">{PART_FORMATS[p].blurb}</p>
                  <p className="mt-1.5 text-label">
                    {q?.form ? (
                      <span className="text-foreground">Form {REQUIREMENT_FORMS[REQUIREMENT_OF_PART[p]].code}: {q.form.filled} answers used{q.from ? `, ${Object.keys(q.from).length} inputs filled` : ""}</span>
                    ) : answered ? (
                      <span className="text-foreground">{answered} answers on the lead</span>
                    ) : (
                      <span className="text-muted-foreground">No form on the lead</span>
                    )}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {q ? (
                  <Button size="sm" variant="secondary" disabled={w.readOnly || have.length < 2} onClick={() => removePart(p)}><Trash2 aria-hidden />Remove Part</Button>
                ) : (
                  <Button size="sm" variant="secondary" disabled={w.readOnly} onClick={() => addPart(p)}><Plus aria-hidden />Add Part</Button>
                )}
                {answered ? (
                  <Button size="sm" variant="ghost" onClick={() => setShowAnswers(showAnswers === p ? null : p)}><ListChecks aria-hidden />{showAnswers === p ? "Hide Answers" : "See Answers"}</Button>
                ) : null}
              </div>
            </Card>
          );
        })}
      </div>
      {showAnswers && req?.answers?.[REQUIREMENT_OF_PART[showAnswers]] ? (
        <Card>
          <CardTitle icon={ListChecks} action={<Button size="sm" variant="ghost" onClick={() => setShowAnswers(null)}><X aria-hidden />Close</Button>}>
            {REQUIREMENT_FORMS[REQUIREMENT_OF_PART[showAnswers]].title}
          </CardTitle>
          <div className="mt-3"><AnswerSummary def={REQUIREMENT_FORMS[REQUIREMENT_OF_PART[showAnswers]]} answers={req.answers[REQUIREMENT_OF_PART[showAnswers]]!} /></div>
        </Card>
      ) : null}
    </div>
  );
}

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "react-router";
import {
  REQUIREMENT_FORMS,
  REQUIREMENT_FORM_DISCLAIMER,
  REQUIREMENT_TYPE_LABELS,
  type RequirementAnswers,
  type RequirementFormDef,
  type RequirementType,
  type TypeAnswers,
} from "@testron/shared";
import { CheckCircle2, Circle, CircleDashed } from "lucide-react";
import { fetchPublicForm, savePublicForm, submitPublicForm, type PublicForm } from "@/api/requirementForms";
import { FormRenderer } from "@/components/requirement-form/form-renderer";
import { formProgress, percent, sectionDomId, sectionProgress, type Progress } from "@/components/requirement-form/progress";
import { selectClass } from "@/components/company-fields";
import { Button } from "@/components/ui/button";

type SaveState = "idle" | "saving" | "saved" | "error";

/** SPEC-0004-ADD-002: customer requirements form. Public page: no session, no app shell. The token in the address is the only credential. */
export function PublicFormPage() {
  const token = useParams().token ?? "";
  const [form, setForm] = useState<PublicForm | null>(null);
  const [unavailable, setUnavailable] = useState<string | null>(null);
  const [answers, setAnswers] = useState<RequirementAnswers>({});
  const [tab, setTab] = useState<RequirementType | null>(null);
  const [save, setSave] = useState<SaveState>("idle");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dirty = useRef(false);
  const latest = useRef(answers);
  latest.current = answers;

  useEffect(() => {
    let live = true;
    fetchPublicForm(token)
      .then((r) => { if (!live) return; setForm(r.form); setAnswers(r.form.answers); setTab(r.form.types[0] ?? null); setDone(r.form.readOnly); })
      .catch((e: unknown) => { if (live) setUnavailable(e instanceof Error ? e.message : "This link is no longer available."); });
    return () => { live = false; };
  }, [token]);

  const flush = useCallback(async () => {
    if (!dirty.current) return true;
    dirty.current = false;
    setSave("saving");
    try { await savePublicForm(token, latest.current); setSave("saved"); return true; }
    catch (e) { dirty.current = true; setSave("error"); setError(e instanceof Error ? e.message : "Could not save."); return false; }
  }, [token]);

  useEffect(() => {
    if (!form || done) return;
    const t = setInterval(() => { void flush(); }, 4000);
    return () => clearInterval(t);
  }, [form, done, flush]);

  if (unavailable) {
    return <Shell><p role="alert" className="text-body">{unavailable}</p></Shell>;
  }
  if (!form || !tab) {
    return <Shell><p className="text-body text-muted-foreground">Loading your form…</p></Shell>;
  }

  const def = REQUIREMENT_FORMS[tab];
  const current = (answers[tab] ?? {}) as TypeAnswers;
  const perType = Object.fromEntries(form.types.map((t) => [t, formProgress(REQUIREMENT_FORMS[t], (answers[t] ?? {}) as TypeAnswers)])) as Partial<Record<RequirementType, Progress>>;
  const overall = Object.values(perType).reduce<Progress>((sum, p) => ({ answered: sum.answered + p!.answered, total: sum.total + p!.total }), { answered: 0, total: 0 });

  const change = (type: RequirementType, next: TypeAnswers) => { dirty.current = true; setSave("idle"); setAnswers((a) => ({ ...a, [type]: next })); };
  const submit = async () => {
    if (!window.confirm("Submit your requirements to Testron? You will not be able to change them afterwards.")) return;
    setBusy(true); setError("");
    try { await submitPublicForm(token, latest.current); setDone(true); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not submit. Please try again."); }
    finally { setBusy(false); }
  };

  return (
    <Shell>
      {done ? (
        <div role="status" className="mb-4 rounded-lg border border-success-border/40 bg-success-surface p-4 text-success-foreground">
          Thank you. Your requirements have been submitted to Testron. Our team will contact you.
        </div>
      ) : (
        <p className="mb-3 text-table text-muted-foreground">Fill in what you can. Your answers are saved as you type and you can return to this link later. Press Submit when you are done.</p>
      )}
      <ProgressBar label="Overall progress" progress={overall} />
      <div role="tablist" aria-label="Forms" className="mb-3 mt-4 flex flex-wrap gap-2">
        {form.types.map((t) => {
          const p = perType[t]!;
          return (
            <button key={t} type="button" role="tab" aria-selected={t === tab} onClick={() => setTab(t)} className={`flex items-center gap-2 rounded-md border px-3 py-1.5 text-table ${t === tab ? "border-primary bg-primary/10 font-semibold" : "border-border"}`}>
              {REQUIREMENT_TYPE_LABELS[t]}
              <span className="text-label font-normal text-muted-foreground">{percent(p)}%</span>
            </button>
          );
        })}
      </div>
      <h2 className="mb-2 text-body font-semibold">{def.title} <span className="font-mono text-label text-muted-foreground">{def.code} Rev {def.revision}</span></h2>
      <div className="grid gap-4 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <SectionNav def={def} answers={current} />
        <FormRenderer key={tab} def={def} answers={current} onChange={(next) => change(tab, next)} readOnly={done} />
      </div>
      <p className="mt-4 text-label text-muted-foreground">{REQUIREMENT_FORM_DISCLAIMER}</p>
      {!done ? (
        <div className="sticky bottom-0 mt-4 flex flex-wrap items-center gap-3 border-t border-border bg-background py-3">
          <Button type="button" disabled={busy} onClick={() => { void submit(); }}>Submit requirements</Button>
          <Button type="button" variant="secondary" disabled={busy} onClick={() => { void flush(); }}>Save now</Button>
          <span role="status" className="text-label text-muted-foreground">{save === "saving" ? "Saving…" : save === "saved" ? "Saved" : save === "error" ? "Not saved" : ""}</span>
          {error ? <span role="alert" className="text-label text-danger-foreground">{error}</span> : null}
        </div>
      ) : null}
    </Shell>
  );
}

function ProgressBar({ label, progress }: { label: string; progress: Progress }) {
  const value = percent(progress);
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
      <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${value}%` }} />
    </div>
  );
}

/** Section list for the open form: answered ticks, click to open and jump to a section. A select
 *  on small screens, a sticky list beside the form on wide screens. */
function SectionNav({ def, answers }: { def: RequirementFormDef; answers: TypeAnswers }) {
  const jump = (sectionId: string) => {
    const el = document.getElementById(sectionDomId(def.code, sectionId)) as HTMLDetailsElement | null;
    if (!el) return;
    el.open = true;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const rows = def.sections.map((section) => ({ section, p: sectionProgress(section, answers) }));
  return (
    <>
      <label className="flex flex-col gap-1 text-label font-medium lg:hidden">
        Go to section
        <select className={selectClass} value="" onChange={(e) => { if (e.target.value) jump(e.target.value); }}>
          <option value="">Choose a section…</option>
          {rows.map(({ section, p }) => (
            <option key={section.id} value={section.id}>{section.title} ({p.answered}/{p.total})</option>
          ))}
        </select>
      </label>
      <nav aria-label="Sections" className="hidden lg:block">
        <ol className="sticky top-4 flex max-h-[calc(100vh-2rem)] flex-col gap-0.5 overflow-y-auto rounded-lg border border-border bg-card p-2">
          {rows.map(({ section, p }) => {
            const complete = p.total > 0 && p.answered === p.total;
            const started = p.answered > 0;
            const Icon = complete ? CheckCircle2 : started ? CircleDashed : Circle;
            return (
              <li key={section.id}>
                <button type="button" onClick={() => jump(section.id)} className="flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-label hover:bg-muted">
                  <Icon aria-hidden="true" className={`mt-0.5 h-4 w-4 shrink-0 ${complete ? "text-success-foreground" : started ? "text-primary" : "text-muted-foreground"}`} />
                  <span className="flex-1">
                    {section.title}
                    {section.optional ? <span className="block text-muted-foreground">Optional</span> : null}
                  </span>
                  <span className="shrink-0 text-muted-foreground">{p.answered}/{p.total}</span>
                  <span className="sr-only">{complete ? "complete" : started ? "started" : "not started"}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border px-6 py-4"><h1 className="text-lg font-semibold">Testron Engineering</h1><p className="text-table text-muted-foreground">Customer requirements form</p></header>
      <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
    </div>
  );
}

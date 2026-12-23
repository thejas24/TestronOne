import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "react-router";
import {
  REQUIREMENT_FORMS,
  REQUIREMENT_FORM_DISCLAIMER,
  changedAnswers,
  type RequirementAnswers,
  type RequirementType,
  type TypeAnswers,
} from "@testron/shared";
import { fetchPublicForm, savePublicForm, submitPublicForm, type PublicForm } from "@/api/requirementForms";
import { FormRenderer } from "@/components/requirement-form/form-renderer";
import { FormTabs, FormTitle, ProgressBar, SectionNav } from "@/components/requirement-form/form-layout";
import { formProgress, type Progress } from "@/components/requirement-form/progress";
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
  // SPEC-0004-ADD-004: what the server holds as far as this page knows. Only the questions that
  // differ from it are sent, so answers Testron staff saved meanwhile are not overwritten.
  const base = useRef<RequirementAnswers>({});

  useEffect(() => {
    let live = true;
    fetchPublicForm(token)
      .then((r) => {
        if (!live) return;
        const stored: RequirementAnswers = { ...r.form.answers };
        for (const t of r.form.prefilled ?? []) delete stored[t];
        base.current = stored;
        setForm(r.form); setAnswers(r.form.answers); setTab(r.form.types[0] ?? null); setDone(r.form.readOnly); })
      .catch((e: unknown) => { if (live) setUnavailable(e instanceof Error ? e.message : "This link is no longer available."); });
    return () => { live = false; };
  }, [token]);

  const flush = useCallback(async () => {
    if (!dirty.current) return true;
    dirty.current = false;
    setSave("saving");
    const snapshot = latest.current;
    try { await savePublicForm(token, changedAnswers(base.current, snapshot)); base.current = snapshot; setSave("saved"); return true; }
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
    try { await submitPublicForm(token, changedAnswers(base.current, latest.current)); base.current = latest.current; setDone(true); }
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
      <div className="mb-3 mt-4"><FormTabs types={form.types} active={tab} progress={perType} onSelect={setTab} /></div>
      <div className="mb-3"><FormTitle type={tab} /></div>
      <div className="grid gap-4 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <SectionNav def={def} answers={current} />
        <FormRenderer key={tab} def={def} answers={current} onChange={(next) => change(tab, next)} readOnly={done} />
      </div>
      <p className="mt-4 text-label text-muted-foreground">{REQUIREMENT_FORM_DISCLAIMER}</p>
      {!done ? (
        <div className="sticky bottom-0 mt-4 flex flex-wrap items-center gap-3 border-t border-border bg-background py-3">
          <Button type="button" disabled={busy} onClick={() => { void submit(); }}>Submit Requirements</Button>
          <Button type="button" variant="secondary" disabled={busy} onClick={() => { void flush(); }}>Save Now</Button>
          <span role="status" className="text-label text-muted-foreground">{save === "saving" ? "Saving…" : save === "saved" ? "Saved" : save === "error" ? "Not saved" : ""}</span>
          {error ? <span role="alert" className="text-label text-danger-foreground">{error}</span> : null}
        </div>
      ) : null}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border px-6 py-4"><h1 className="text-lg font-semibold">Testron Engineering</h1><p className="text-table text-muted-foreground">Customer Requirements Form</p></header>
      <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
    </div>
  );
}

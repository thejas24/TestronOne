import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useParams } from "react-router";
import { AlertCircle, CalendarClock, Check, CloudUpload, Link2Off, Loader2, Save, SendHorizontal, ShieldCheck } from "lucide-react";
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
import { AnimatedCheckmark } from "@/components/illustrations/animated-checkmark";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { formatDate, formatDateTime } from "@/lib/format-date";

type SaveState = "idle" | "saving" | "saved" | "error";

const percent = (p: Progress) => (p.total ? Math.round((p.answered / p.total) * 100) : 0);
const timeOnly = (d: Date) => d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });

/**
 * SPEC-0004-ADD-002: customer requirements form. Public page: no session, no app shell. The token
 * in the address is the only credential. CHG-000055 (SPEC-0004-ADD-014): branded header, a
 * welcome card with the link's expiry date, progress in numbers, a clear save status, a confirm
 * dialog before submitting, saving when the tab is hidden and a warning before leaving with unsaved
 * answers, and proper screens for a submitted or unavailable link. Same API calls and payloads.
 */
export function PublicFormPage() {
  const token = useParams().token ?? "";
  const [form, setForm] = useState<PublicForm | null>(null);
  const [unavailable, setUnavailable] = useState<string | null>(null);
  const [answers, setAnswers] = useState<RequirementAnswers>({});
  const [tab, setTab] = useState<RequirementType | null>(null);
  const [save, setSave] = useState<SaveState>("idle");
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [done, setDone] = useState(false);
  const [justSubmitted, setJustSubmitted] = useState(false);
  const [confirming, setConfirming] = useState(false);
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
    try {
      await savePublicForm(token, changedAnswers(base.current, snapshot));
      base.current = snapshot; setSave("saved"); setSavedAt(new Date()); setError("");
      return true;
    } catch (e) { dirty.current = true; setSave("error"); setError(e instanceof Error ? e.message : "Could not save."); return false; }
  }, [token]);

  useEffect(() => {
    if (!form || done) return;
    const t = setInterval(() => { void flush(); }, 4000);
    // Save when the customer switches tab or app, and warn before closing with unsaved answers.
    const onHide = () => { if (document.visibilityState === "hidden") void flush(); };
    const onLeave = (e: BeforeUnloadEvent) => { if (dirty.current) e.preventDefault(); };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("beforeunload", onLeave);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", onHide); window.removeEventListener("beforeunload", onLeave); };
  }, [form, done, flush]);

  if (unavailable) {
    return (
      <Shell>
        <div className="mx-auto mt-6 max-w-lg rounded-xl border border-border bg-card p-8 text-center shadow-subtle">
          <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-warning-surface text-warning-foreground">
            <Link2Off className="size-6" aria-hidden />
          </span>
          <h2 className="mt-4 text-section-heading font-section text-foreground">This form cannot be opened</h2>
          <p role="alert" className="mt-2 text-table text-muted-foreground">{unavailable}</p>
          <p className="mt-4 text-label text-muted-foreground">If you already saved answers on this link, Testron still has them.</p>
        </div>
      </Shell>
    );
  }
  if (!form || !tab) {
    return (
      <Shell>
        <p role="status" className="mt-10 flex items-center justify-center gap-2 text-table text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden />Loading your form…
        </p>
      </Shell>
    );
  }

  const def = REQUIREMENT_FORMS[tab];
  const current = (answers[tab] ?? {}) as TypeAnswers;
  const perType = Object.fromEntries(form.types.map((t) => [t, formProgress(REQUIREMENT_FORMS[t], (answers[t] ?? {}) as TypeAnswers)])) as Partial<Record<RequirementType, Progress>>;
  const overall = Object.values(perType).reduce<Progress>((sum, p) => ({ answered: sum.answered + p!.answered, total: sum.total + p!.total }), { answered: 0, total: 0 });

  const change = (type: RequirementType, next: TypeAnswers) => { dirty.current = true; setSave("idle"); setAnswers((a) => ({ ...a, [type]: next })); };
  const submit = async () => {
    setBusy(true); setError("");
    try {
      await submitPublicForm(token, changedAnswers(base.current, latest.current));
      base.current = latest.current; dirty.current = false; setConfirming(false); setDone(true); setJustSubmitted(true);
      window.scrollTo?.({ top: 0, behavior: "smooth" });
    } catch (e) { setConfirming(false); setError(e instanceof Error ? e.message : "Could not submit. Please try again."); }
    finally { setBusy(false); }
  };
  const formNames = form.types.map((t) => REQUIREMENT_FORMS[t].title);

  return (
    <Shell>
      {done ? (
        <div role="status" className="mb-6 flex flex-col items-center rounded-xl border border-success-border/40 bg-success-surface p-6 text-center sm:flex-row sm:items-center sm:gap-5 sm:text-left">
          {justSubmitted ? <AnimatedCheckmark className="size-12 shrink-0 text-success-foreground" /> : <Check className="size-10 shrink-0 text-success-foreground" aria-hidden />}
          <div className="mt-3 sm:mt-0">
            <p className="text-section-heading font-section text-success-foreground">Thank you. Your requirements have been submitted to Testron.</p>
            <p className="mt-1 text-table text-success-foreground">
              Our team will review them and contact you.{form.submittedAt && !justSubmitted ? ` Submitted ${formatDateTime(form.submittedAt)}.` : ""} The answers below are read only.
            </p>
          </div>
        </div>
      ) : (
        <section aria-label="About this form" className="mb-6 rounded-xl border border-border bg-card p-5 shadow-subtle">
          <h2 className="text-section-heading font-section text-foreground">Tell us about your requirements</h2>
          <p className="mt-1 text-table text-muted-foreground">
            {formNames.length > 1 ? `This link has ${formNames.length} forms: ${formNames.join(", ")}. ` : ""}Fill in what you can; you do not need to answer everything.
          </p>
          <ul className="mt-4 grid gap-3 text-table sm:grid-cols-3">
            <Step icon={CloudUpload} title="Saved as you type">Your answers are kept on this link. You can close it and come back.</Step>
            <Step icon={CalendarClock} title={`Open until ${formatDate(form.expiresAt)}`}>After that the link stops working. Ask us for a new one if needed.</Step>
            <Step icon={SendHorizontal} title="Submit when ready">Press Submit Requirements at the bottom. After that the answers cannot be changed.</Step>
          </ul>
        </section>
      )}

      <div className="flex items-center gap-3">
        <ProgressBar label="Overall progress" progress={overall} />
        <span className="shrink-0 text-label tabular-nums text-muted-foreground">{overall.answered} of {overall.total} answered · {percent(overall)}%</span>
      </div>
      <div className="mb-3 mt-4"><FormTabs types={form.types} active={tab} progress={perType} onSelect={setTab} /></div>
      <div className="mb-3"><FormTitle type={tab} /></div>
      <div className="grid gap-4 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <SectionNav def={def} answers={current} />
        <FormRenderer key={tab} def={def} answers={current} onChange={(next) => change(tab, next)} readOnly={done} />
      </div>
      <p className="mt-4 flex items-start gap-2 text-label text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        {REQUIREMENT_FORM_DISCLAIMER}
      </p>

      {!done ? (
        <div className="sticky bottom-0 z-10 -mx-4 mt-4 border-t border-border bg-background/95 px-4 py-3 backdrop-blur">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <Button type="button" disabled={busy} onClick={() => { setError(""); setConfirming(true); }}><SendHorizontal aria-hidden />Submit Requirements</Button>
            <Button type="button" variant="secondary" disabled={busy || save === "saving"} onClick={() => { void flush(); }}><Save aria-hidden />Save Now</Button>
            <SaveStatus state={save} savedAt={savedAt} />
            {error ? <span role="alert" className="flex items-center gap-1.5 text-label text-danger-foreground"><AlertCircle className="size-3.5 shrink-0" aria-hidden />{error}</span> : null}
          </div>
        </div>
      ) : null}

      <Dialog
        open={confirming}
        onClose={() => { if (!busy) setConfirming(false); }}
        title="Submit your requirements?"
        description="Testron will receive your answers. You will not be able to change them afterwards."
        footer={
          <>
            <Button type="button" variant="secondary" disabled={busy} onClick={() => setConfirming(false)}>Keep Editing</Button>
            <Button type="button" disabled={busy} onClick={() => { void submit(); }}>
              {busy ? <Loader2 className="animate-spin" aria-hidden /> : <SendHorizontal aria-hidden />}
              {busy ? "Submitting…" : "Submit"}
            </Button>
          </>
        }
      >
        <ul className="space-y-1.5 text-table">
          {form.types.map((t) => (
            <li key={t} className="flex items-center justify-between gap-3">
              <span className="text-foreground">{REQUIREMENT_FORMS[t].title}</span>
              <span className="shrink-0 tabular-nums text-muted-foreground">{perType[t]!.answered} of {perType[t]!.total} answered</span>
            </li>
          ))}
        </ul>
        {overall.answered < overall.total ? (
          <p className="mt-3 text-label text-muted-foreground">Questions left empty are fine; our team will ask about anything they need.</p>
        ) : null}
      </Dialog>
    </Shell>
  );
}

function Step({ icon: Icon, title, children }: { icon: typeof Save; title: string; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-brand-foreground"><Icon className="size-4" aria-hidden /></span>
      <span className="min-w-0">
        <span className="block font-medium text-foreground">{title}</span>
        <span className="block text-label text-muted-foreground">{children}</span>
      </span>
    </li>
  );
}

function SaveStatus({ state, savedAt }: { state: SaveState; savedAt: Date | null }) {
  const content =
    state === "saving" ? <><Loader2 className="size-3.5 animate-spin" aria-hidden />Saving…</>
    : state === "saved" && savedAt ? <><Check className="size-3.5 text-success-foreground" aria-hidden />Saved at {timeOnly(savedAt)}</>
    : state === "error" ? <><AlertCircle className="size-3.5 text-danger-foreground" aria-hidden />Not saved</>
    : savedAt ? <><Check className="size-3.5" aria-hidden />Last saved at {timeOnly(savedAt)}</>
    : null;
  return <span role="status" className="flex items-center gap-1.5 text-label text-muted-foreground">{content}</span>;
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
          <img src="/testron-logo.svg" alt="Testron Engineering" className="h-10 w-auto" />
          <div className="min-w-0 border-l border-border pl-3">
            <h1 className="text-base font-semibold text-foreground">Testron Engineering</h1>
            <p className="text-label text-muted-foreground">Customer Requirements Form</p>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
    </div>
  );
}

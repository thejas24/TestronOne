import { useCallback, useEffect, useRef, useState } from "react";
import type { QuoteState } from "@testron/shared/quotation";
import { ApiError } from "@/api/errors";
import { saveQuoteDraft } from "@/api/quotes";

/**
 * SPEC-0005-ADD-002 Phase 4: the wizard's draft. Every change is applied to a copy of the state
 * (the engine never shares tables between drafts) and saved after a short pause. A save names the
 * lock version it started from; if someone else saved in between, the server refuses it and
 * nothing is overwritten: autosave stops and the user is asked to reload.
 */
export type SaveStatus = "saved" | "pending" | "saving" | "error" | "conflict";

const SAVE_DELAY_MS = 800;

export function useQuoteDraft(opts: { entityId: number; quoteId: number; initial: QuoteState; lockVersion: number; step: number; editable: boolean }) {
  const [state, setState] = useState<QuoteState>(opts.initial);
  const [status, setStatus] = useState<SaveStatus>("saved");
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);
  const lock = useRef(opts.lockVersion);
  const latest = useRef({ state: opts.initial, step: opts.step });
  const dirty = useRef(false);
  const inFlight = useRef<Promise<void> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopped = useRef(!opts.editable);

  const flush = useCallback(async (): Promise<void> => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (stopped.current) return;
    if (inFlight.current) {
      await inFlight.current;
      if (!dirty.current) return;
    }
    if (!dirty.current) return;
    dirty.current = false;
    const { state: s, step } = latest.current;
    setStatus("saving");
    const run = (async () => {
      try {
        const res = await saveQuoteDraft(opts.entityId, opts.quoteId, { lockVersion: lock.current, state: s, wizardStep: step });
        lock.current = res.revision.lockVersion;
        setSavedAt(new Date(res.revision.updatedAt));
        setError(null);
        setStatus(dirty.current ? "pending" : "saved");
      } catch (e) {
        if (e instanceof ApiError && e.status === 409) {
          stopped.current = true;
          setStatus("conflict");
          setError(e.message);
        } else {
          dirty.current = true;
          setStatus("error");
          setError(e instanceof Error ? e.message : "Could not save");
        }
      }
    })();
    inFlight.current = run;
    await run;
    inFlight.current = null;
    if (dirty.current && !stopped.current) schedule();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opts.entityId, opts.quoteId]);

  const schedule = useCallback(() => {
    if (stopped.current) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), SAVE_DELAY_MS);
  }, [flush]);

  /** Applies a change to a copy of the state. `keepReviewed` leaves the "I have reviewed" ticks alone. */
  const update = useCallback(
    (change: (s: QuoteState) => void, keepReviewed = false) => {
      if (stopped.current) return;
      // Applied now, inside the event handler, so the change reads the field's value before React
      // puts a controlled input back to its rendered value.
      const next = structuredClone(latest.current.state);
      change(next);
      if (!keepReviewed) for (const q of Object.values(next.q)) if (q) q.ok = false;
      latest.current = { ...latest.current, state: next };
      setState(next);
      dirty.current = true;
      setStatus("pending");
      schedule();
    },
    [schedule],
  );

  const setStep = useCallback(
    (step: number) => {
      if (latest.current.step === step) return;
      latest.current = { ...latest.current, step };
      if (stopped.current) return;
      dirty.current = true;
      schedule();
    },
    [schedule],
  );

  /** Replaces the state after Start Over (already saved by the server). */
  const reset = useCallback((s: QuoteState, lockVersion: number) => {
    if (timer.current) clearTimeout(timer.current);
    dirty.current = false;
    lock.current = lockVersion;
    latest.current = { state: s, step: 0 };
    setState(s);
    setStatus("saved");
  }, []);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty.current || inFlight.current) {
        void flush();
        e.preventDefault();
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      // Leaving the wizard keeps the draft: save what is left.
      void flush();
    };
  }, [flush]);

  return { state, update, setStep, flush, reset, status, savedAt, error, lockVersion: () => lock.current, readOnly: stopped.current };
}

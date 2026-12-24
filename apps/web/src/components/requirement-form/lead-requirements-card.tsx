import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, Ban, Check, Lock, CheckCircle2, ClipboardList, Clock, Copy, Eye, FileText, Link2, MailOpen, RotateCcw } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router";
import {
  REQUIREMENT_FORMS,
  REQUIREMENT_TYPES,
  REQUIREMENT_TYPE_LABELS,
  isLeadClosed,
  isRequirementFrozen,
  type LeadWorkspace,
  type RequirementType,
  type TypeAnswers,
} from "@testron/shared";
import {
  REQUIREMENT_STATUS_LABELS,
  createRequirementRequest,
  reopenRequirementRequest,
  revokeRequirementRequest,
  setRequirementTypes,
} from "@/api/requirementForms";
import { CardTitle } from "@/components/company/card-title";
import { Notice } from "@/components/page-chips";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { useSession } from "@/context/session-context";
import { cn } from "@/lib/cn";
import { formatDate, formatDateTime } from "@/lib/format-date";
import { notify } from "@/lib/notify";
import { ProgressBar, REQUIREMENT_STATUS_TONE } from "./form-layout";
import { formProgress, percent } from "./progress";
import { RequirementPdfActions } from "./requirement-pdf";
import { REQUIREMENT_TYPE_ICONS } from "./type-icons";

/** The public link for a token. The origin is the page the staff member is on, so it works on any deployment. */
export const formLink = (token: string) => `${window.location.origin}/form/${token}`;

const DAY_MS = 24 * 60 * 60 * 1000;

/** "Expires in 28 days" style countdown, warning tone in the last 3 days. */
function ExpiryText({ expiresAt }: { expiresAt: string }) {
  const days = Math.ceil((new Date(expiresAt).getTime() - Date.now()) / DAY_MS);
  const text = days < 0 ? "Link expired" : days === 0 ? "Link expires today" : days === 1 ? "Link expires tomorrow" : `Link expires in ${days} days`;
  return (
    <span className={cn("flex items-center gap-1 text-label", days <= 3 ? "font-medium text-warning-foreground" : "text-muted-foreground")} title={formatDateTime(expiresAt)}>
      <Clock className="size-3.5" aria-hidden />{text}
    </span>
  );
}

/** Copy-ready email for staff to paste into their own mail client (no email is sent by the app). */
function emailMessage(lead: Pick<LeadWorkspace, "contactPerson" | "companyName" | "leadNumber" | "requirementTypes">, link: string): string {
  const greeting = lead.contactPerson?.trim() ? `Dear ${lead.contactPerson.trim()},` : "Dear Sir or Madam,";
  const forms = lead.requirementTypes.map((t) => `- ${REQUIREMENT_TYPE_LABELS[t]}`).join("\n");
  const until = formatDate(new Date(Date.now() + 30 * DAY_MS));
  return `Subject: Requirement details for ${lead.companyName} (${lead.leadNumber})

${greeting}

Thank you for your enquiry. To prepare the right proposal, please fill in our requirements form online:

${link}

The form covers:
${forms}

Your answers are saved as you go, so you can return to the link until you submit. The link is valid until ${until}. If you have drawings or other files, please reply to this email with them attached.

Kind regards,
Testron Engineering`;
}

/** One numbered step: a circle that turns into a tick when done, a title, and its content. */
function Step({ n, title, done, disabled, last, children }: { n: number; title: string; done: boolean; disabled?: boolean; last?: boolean; children: ReactNode }) {
  return (
    <li className={cn("relative flex gap-3", !last && "pb-5")}>
      {!last ? <span className="absolute left-[13px] top-8 h-[calc(100%-2rem)] w-px bg-border" aria-hidden /> : null}
      <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-full border text-label font-semibold", done ? "border-success-border/40 bg-success-surface text-success-foreground" : "border-border bg-background text-muted-foreground")} aria-hidden>
        {done ? <CheckCircle2 className="size-4" /> : n}
      </span>
      <div className={cn("min-w-0 flex-1 pt-0.5", disabled && "opacity-60")}>
        <h4 className="text-table font-semibold text-foreground">{title}<span className="sr-only">{done ? " (done)" : ""}</span></h4>
        <div className="mt-2 flex flex-col gap-2">{children}</div>
      </div>
    </li>
  );
}

/**
 * SPEC-0004-ADD-002, redesigned under CHG-000043: three steps. 1 choose the forms, 2 send them
 * (customer link or PDF), 3 see progress per form and open the answers page.
 */
export function LeadRequirementsCard({ lead }: { lead: LeadWorkspace }) {
  const { activeEntityId } = useSession();
  const qc = useQueryClient();
  const refresh = () => { void qc.invalidateQueries({ queryKey: ["lead", lead.id] }); void qc.invalidateQueries({ queryKey: ["leads"] }); };
  const saved = lead.requirementTypes;
  const [picked, setPicked] = useState<RequirementType[]>(saved);
  useEffect(() => setPicked(saved), [saved.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  const [link, setLink] = useState<string | null>(null);
  const req = lead.requirement;
  const dirty = picked.join(",") !== saved.join(",");
  const hasRequest = req.status !== "not_sent" && req.status !== "revoked";
  const entityId = activeEntityId!;
  const answersPath = `/leads/${lead.id}/requirements`;

  const withAnswers = REQUIREMENT_TYPES.filter((t) => saved.includes(t) === false && req.answers[t] && Object.keys(req.answers[t]!).length > 0);
  const progress = saved.map((t) => ({ t, p: formProgress(REQUIREMENT_FORMS[t], (req.answers[t] ?? {}) as TypeAnswers) }));
  const anyAnswers = progress.some(({ p }) => p.answered > 0);

  const saveTypes = useMutation({
    mutationFn: () => setRequirementTypes(entityId, lead.id, picked),
    onSuccess: () => { notify.success("Requirement forms saved"); refresh(); },
    onError: (e) => notify.error("Could not save", e instanceof Error ? e.message : undefined),
  });
  const create = useMutation({
    mutationFn: () => createRequirementRequest(entityId, lead.id),
    onSuccess: (r) => { setLink(formLink(r.token)); refresh(); },
    onError: (e) => notify.error("Could not create the link", e instanceof Error ? e.message : undefined),
  });
  const reopen = useMutation({
    mutationFn: () => reopenRequirementRequest(entityId, lead.id),
    onSuccess: () => { notify.success("Form reopened for the customer"); refresh(); },
    onError: (e) => notify.error("Could not reopen", e instanceof Error ? e.message : undefined),
  });
  const revoke = useMutation({
    mutationFn: () => revokeRequirementRequest(entityId, lead.id),
    onSuccess: () => { notify.success("Link revoked"); refresh(); },
    onError: (e) => notify.error("Could not revoke", e instanceof Error ? e.message : undefined),
  });

  const toggle = (t: RequirementType) => setPicked(picked.includes(t) ? picked.filter((x) => x !== t) : REQUIREMENT_TYPES.filter((x) => x === t || picked.includes(x)));
  const confirmAndSave = () => {
    const removed = saved.filter((t) => !picked.includes(t) && req.answers[t] && Object.keys(req.answers[t]!).length > 0);
    if (removed.length && !window.confirm(`${removed.map((t) => REQUIREMENT_TYPE_LABELS[t]).join(", ")} already has customer answers. They are kept, but the customer will no longer see that form. Continue?`)) return;
    saveTypes.mutate();
  };
  // SPEC-0005-ADD-002 / SPEC-0004-ADD-015: the server refuses requirement changes at the
  // Quotation stages and on a closed lead, so the card only shows them then.
  const locked = isRequirementFrozen(lead.status) || isLeadClosed(lead.status);
  const sendLocked = saved.length === 0 || dirty || locked;

  return (
    <Card>
      <CardTitle icon={ClipboardList} action={<StatusBadge tone={REQUIREMENT_STATUS_TONE[req.status] ?? "neutral"}><span className="sr-only">Customer form: </span>{REQUIREMENT_STATUS_LABELS[req.status]}</StatusBadge>}>Requirements</CardTitle>
      <ol className="mt-4 flex flex-col" aria-label="Requirement steps">
        <Step n={1} title="Choose the forms" done={saved.length > 0 && !dirty}>
          <fieldset className="flex flex-wrap gap-2" disabled={locked}>
            <legend className="sr-only">Requirement Types</legend>
            {REQUIREMENT_TYPES.map((t) => {
              const Icon = REQUIREMENT_TYPE_ICONS[t];
              const on = picked.includes(t);
              return (
                <label key={t} className={cn("flex items-center gap-2 rounded-lg border px-3 py-2 text-table transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring", locked ? "cursor-default" : "cursor-pointer", on ? "border-primary bg-primary/10 font-medium" : locked ? "border-border text-muted-foreground" : "border-border hover:bg-accent")}>
                  <input type="checkbox" className="sr-only" checked={on} onChange={() => toggle(t)} />
                  <Icon className={cn("size-4", on ? "text-brand-foreground" : "text-muted-foreground")} aria-hidden />
                  {REQUIREMENT_TYPE_LABELS[t]}
                  {on ? <Check className="size-3.5 text-brand-foreground" aria-hidden /> : null}
                </label>
              );
            })}
          </fieldset>
          {dirty ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" size="sm" disabled={saveTypes.isPending} onClick={confirmAndSave}><Check aria-hidden />Save Forms</Button>
              <Button type="button" size="sm" variant="ghost" disabled={saveTypes.isPending} onClick={() => setPicked(saved)}>Undo</Button>
            </div>
          ) : saved.length === 0 ? <p className="text-label text-muted-foreground">Tick what this customer needs, then save.</p> : null}
        </Step>

        <Step n={2} title="Send to the customer" done={hasRequest || req.status === "submitted" || anyAnswers} disabled={sendLocked}>
          {locked ? (
            <Notice icon={Lock}>
              {isLeadClosed(lead.status)
                ? "This lead is closed, so its requirement no longer changes. The answers stay readable below."
                : "The requirement was saved when the lead moved to Quotation, so it no longer changes here. Changes go into the quotation."}
            </Notice>
          ) : (<>
          <div className="flex flex-col gap-2 rounded-lg border border-border bg-muted/30 p-3">
            <p className="flex items-center gap-1.5 text-label font-semibold text-muted-foreground"><Link2 className="size-3.5" aria-hidden />Online form link</p>
            <div className="flex flex-wrap items-center gap-2">
              {!hasRequest ? (
                <Button type="button" size="sm" variant={anyAnswers ? "secondary" : "primary"} disabled={sendLocked || create.isPending} onClick={() => create.mutate()}><Link2 aria-hidden />Create Customer Link</Button>
              ) : (
                <>
                  <Button type="button" size="sm" variant="secondary" disabled={reopen.isPending} onClick={() => reopen.mutate()}><RotateCcw aria-hidden />{req.status === "submitted" || req.status === "expired" ? "Reopen for Customer" : "Extend Link"}</Button>
                  <Button type="button" size="sm" variant="ghost" disabled={revoke.isPending} onClick={() => { if (window.confirm("Revoke this link? The customer will no longer be able to open it.")) revoke.mutate(); }}><Ban aria-hidden />Revoke Link</Button>
                </>
              )}
              {req.expiresAt && hasRequest && req.status !== "submitted" ? <ExpiryText expiresAt={req.expiresAt} /> : null}
              {hasRequest && req.status !== "submitted" ? (
                <span className="flex items-center gap-1 text-label text-muted-foreground"><MailOpen className="size-3.5" aria-hidden />{req.firstOpenedAt ? `Opened by customer ${formatDateTime(req.firstOpenedAt)}` : "Not opened by the customer yet"}</span>
              ) : null}
              {req.submittedAt ? <span className="flex items-center gap-1 text-label text-success-foreground"><CheckCircle2 className="size-3.5" aria-hidden />Submitted {formatDateTime(req.submittedAt)}</span> : null}
            </div>
            {hasRequest ? <p className="text-label text-muted-foreground">The link is shown only once, when it is created. If it was lost, revoke it and create a new one.</p> : null}
          </div>
          <div className="flex flex-col gap-2 rounded-lg border border-border bg-muted/30 p-3">
            <p className="flex items-center gap-1.5 text-label font-semibold text-muted-foreground"><FileText className="size-3.5" aria-hidden />Or a fillable PDF by email</p>
            <div className="flex flex-wrap gap-2">
              <RequirementPdfActions lead={lead} entityId={entityId} onApplied={refresh} />
            </div>
          </div>
          </>)}
        </Step>

        <Step n={3} title="Review the answers" done={req.status === "submitted"} disabled={saved.length === 0} last>
          {saved.length === 0 ? <p className="text-label text-muted-foreground">Answers show here once forms are chosen.</p> : (
            <>
              <ul className="flex flex-col gap-2" aria-label="Answers per form">
                {progress.map(({ t, p }) => {
                  const Icon = REQUIREMENT_TYPE_ICONS[t];
                  return (
                    <li key={t} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 sm:grid-cols-[12rem_minmax(0,1fr)_auto]">
                      <span className="flex min-w-0 items-center gap-2 text-table font-medium"><Icon className="size-4 shrink-0 text-brand-foreground" aria-hidden /><span className="truncate">{REQUIREMENT_TYPE_LABELS[t]}</span></span>
                      <span className="col-span-2 row-start-2 flex items-center gap-2 sm:col-span-1 sm:row-start-auto">
                        <ProgressBar label={`${REQUIREMENT_TYPE_LABELS[t]} answered`} progress={p} className="h-2" />
                        <span className="w-10 shrink-0 text-right text-label text-muted-foreground">{percent(p)}%</span>
                      </span>
                      <Button asChild size="sm" variant="ghost" className="col-start-2 row-start-1 sm:col-start-auto sm:row-start-auto">
                        <Link to={`${answersPath}?form=${t}`} aria-label={`Open ${REQUIREMENT_TYPE_LABELS[t]} answers`}>Open<ArrowUpRight aria-hidden /></Link>
                      </Button>
                    </li>
                  );
                })}
              </ul>
              <div>
                <Button asChild size="sm" variant={anyAnswers && !dirty ? "primary" : "secondary"}>
                  <Link to={answersPath}><Eye aria-hidden />Review All Answers</Link>
                </Button>
              </div>
            </>
          )}
          {withAnswers.length ? <p className="text-label text-muted-foreground">No longer requested, answers kept: {withAnswers.map((t) => REQUIREMENT_TYPE_LABELS[t]).join(", ")}.</p> : null}
        </Step>
      </ol>

      {link ? (
        <Dialog open onClose={() => setLink(null)} title="Customer Requirements Link" description="Copy this link and send it to the customer from your own email. It is shown only once and is valid for 30 days.">
          <input readOnly aria-label="Customer link" className="w-full rounded-md border border-border bg-card px-3 py-2 font-mono text-label" value={link} onFocus={(e) => e.currentTarget.select()} />
          <label className="mt-3 block text-label text-muted-foreground" htmlFor="req-email">Ready-to-Send Email</label>
          <textarea id="req-email" readOnly rows={9} className="mt-1 w-full rounded-md border border-border bg-card px-3 py-2 text-label" value={emailMessage(lead, link)} />
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="button" onClick={() => { void navigator.clipboard?.writeText(link).then(() => notify.success("Link copied")); }}><Copy aria-hidden />Copy Link</Button>
            <Button type="button" variant="secondary" onClick={() => { void navigator.clipboard?.writeText(emailMessage(lead, link)).then(() => notify.success("Email copied")); }}><Copy aria-hidden />Copy Email</Button>
            <Button type="button" variant="secondary" onClick={() => setLink(null)}>Done</Button>
          </div>
        </Dialog>
      ) : null}
    </Card>
  );
}

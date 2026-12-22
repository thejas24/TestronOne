import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  REQUIREMENT_FORMS,
  REQUIREMENT_TYPES,
  REQUIREMENT_TYPE_LABELS,
  type LeadWorkspace,
  type RequirementAnswers,
  type RequirementType,
  type TypeAnswers,
} from "@testron/shared";
import {
  REQUIREMENT_STATUS_LABELS,
  createRequirementRequest,
  reopenRequirementRequest,
  revokeRequirementRequest,
  saveStaffAnswers,
  setRequirementTypes,
} from "@/api/requirementForms";
import { Button } from "@/components/ui/button";
import { Card, CardHeading } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { StatusBadge, type StatusTone } from "@/components/ui/status-badge";
import { useSession } from "@/context/session-context";
import { notify } from "@/lib/notify";
import { FormRenderer } from "./form-renderer";
import { formProgress, percent } from "./progress";
import { RequirementPdfActions } from "./requirement-pdf";

const TONE: Record<string, StatusTone> = { not_sent: "neutral", sent: "info", in_progress: "warning", submitted: "success", revoked: "danger", expired: "danger" };

/** The public link for a token. The origin is the page the staff member is on, so it works on any deployment. */
export const formLink = (token: string) => `${window.location.origin}/form/${token}`;

const DAY_MS = 24 * 60 * 60 * 1000;

/** "Expires in 28 days" style countdown, warning tone in the last 3 days. */
function ExpiryText({ expiresAt }: { expiresAt: string }) {
  const days = Math.ceil((new Date(expiresAt).getTime() - Date.now()) / DAY_MS);
  const text = days < 0 ? "Link expired" : days === 0 ? "Link expires today" : days === 1 ? "Link expires tomorrow" : `Link expires in ${days} days`;
  return (
    <span className={`text-label ${days <= 3 ? "font-medium text-warning-foreground" : "text-muted-foreground"}`} title={new Date(expiresAt).toLocaleString()}>
      {text}
    </span>
  );
}

/** Copy-ready email for staff to paste into their own mail client (no email is sent by the app). */
function emailMessage(lead: Pick<LeadWorkspace, "contactPerson" | "companyName" | "leadNumber" | "requirementTypes">, link: string): string {
  const greeting = lead.contactPerson?.trim() ? `Dear ${lead.contactPerson.trim()},` : "Dear Sir or Madam,";
  const forms = lead.requirementTypes.map((t) => `- ${REQUIREMENT_TYPE_LABELS[t]}`).join("\n");
  const until = new Date(Date.now() + 30 * DAY_MS).toLocaleDateString();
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

/** SPEC-0004-ADD-002: tick the requirement types, send one customer link, read the answers. */
export function LeadRequirementsCard({ lead }: { lead: LeadWorkspace }) {
  const { activeEntityId } = useSession();
  const qc = useQueryClient();
  const refresh = () => { void qc.invalidateQueries({ queryKey: ["lead", lead.id] }); void qc.invalidateQueries({ queryKey: ["leads"] }); };
  const saved = lead.requirementTypes;
  const [picked, setPicked] = useState<RequirementType[]>(saved);
  useEffect(() => setPicked(saved), [saved.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  const [link, setLink] = useState<string | null>(null);
  const [showAnswers, setShowAnswers] = useState(false);
  const [tab, setTab] = useState<RequirementType | null>(null);
  const [draft, setDraft] = useState<RequirementAnswers>({});
  const req = lead.requirement;
  const dirty = picked.join(",") !== saved.join(",");
  const hasRequest = req.status !== "not_sent" && req.status !== "revoked";
  const entityId = activeEntityId!;

  const withAnswers = REQUIREMENT_TYPES.filter((t) => saved.includes(t) === false && req.answers[t] && Object.keys(req.answers[t]!).length > 0);

  const saveTypes = useMutation({
    mutationFn: () => setRequirementTypes(entityId, lead.id, picked),
    onSuccess: () => { notify.success("Requirement types saved"); refresh(); },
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
  const saveAnswers = useMutation({
    mutationFn: (markSubmitted: boolean) => saveStaffAnswers(entityId, lead.id, draft, markSubmitted),
    onSuccess: () => { setDraft({}); notify.success("Answers saved"); refresh(); },
    onError: (e) => notify.error("Could not save answers", e instanceof Error ? e.message : undefined),
  });

  const toggle = (t: RequirementType) => setPicked(picked.includes(t) ? picked.filter((x) => x !== t) : REQUIREMENT_TYPES.filter((x) => x === t || picked.includes(x)));
  const confirmAndSave = () => {
    const removed = saved.filter((t) => !picked.includes(t) && req.answers[t] && Object.keys(req.answers[t]!).length > 0);
    if (removed.length && !window.confirm(`${removed.map((t) => REQUIREMENT_TYPE_LABELS[t]).join(", ")} already has customer answers. They are kept, but the customer will no longer see that form. Continue?`)) return;
    saveTypes.mutate();
  };

  const active = tab && saved.includes(tab) ? tab : saved[0] ?? null;
  const current: TypeAnswers = active ? ((draft[active] ?? req.answers[active] ?? {}) as TypeAnswers) : {};

  return (
    <Card>
      <CardHeading>Requirements</CardHeading>
      <p className="text-table text-muted-foreground">Tick what this customer needs. One link then shows the customer a tab for each ticked form.</p>
      <fieldset className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
        <legend className="sr-only">Requirement types</legend>
        {REQUIREMENT_TYPES.map((t) => (
          <label key={t} className="flex items-center gap-2 text-table">
            <input type="checkbox" checked={picked.includes(t)} onChange={() => toggle(t)} />
            {REQUIREMENT_TYPE_LABELS[t]} <span className="font-mono text-label text-muted-foreground">{REQUIREMENT_FORMS[t].code}</span>
          </label>
        ))}
      </fieldset>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <Button type="button" variant="secondary" disabled={!dirty || saveTypes.isPending} onClick={confirmAndSave}>Save types</Button>
        <span className="flex items-center gap-2 text-table">Customer form <StatusBadge tone={TONE[req.status] ?? "neutral"}>{REQUIREMENT_STATUS_LABELS[req.status]}</StatusBadge></span>
        {req.expiresAt && hasRequest && req.status !== "submitted" ? <ExpiryText expiresAt={req.expiresAt} /> : null}
        {hasRequest && req.status !== "submitted" ? (
          <span className="text-label text-muted-foreground">
            {req.firstOpenedAt ? `Opened by customer ${new Date(req.firstOpenedAt).toLocaleString()}` : "Not opened by the customer yet"}
          </span>
        ) : null}
        {req.submittedAt ? <span className="text-label text-muted-foreground">Submitted {new Date(req.submittedAt).toLocaleString()}</span> : null}
      </div>
      {withAnswers.length ? <p className="mt-1 text-label text-muted-foreground">No longer requested, answers kept: {withAnswers.map((t) => REQUIREMENT_TYPE_LABELS[t]).join(", ")}.</p> : null}

      <div className="mt-3 flex flex-wrap gap-2">
        {!hasRequest ? (
          <Button type="button" disabled={saved.length === 0 || dirty || create.isPending} onClick={() => create.mutate()}>Create customer link</Button>
        ) : (
          <>
            <Button type="button" variant="secondary" disabled={reopen.isPending} onClick={() => reopen.mutate()}>{req.status === "submitted" || req.status === "expired" ? "Reopen for customer" : "Extend link"}</Button>
            <Button type="button" variant="secondary" disabled={revoke.isPending} onClick={() => { if (window.confirm("Revoke this link? The customer will no longer be able to open it.")) revoke.mutate(); }}>Revoke link</Button>
          </>
        )}
        {hasRequest || req.status === "revoked" ? (
          <Button type="button" variant="ghost" onClick={() => setShowAnswers(!showAnswers)}>{showAnswers ? "Hide answers" : "View or enter answers"}</Button>
        ) : null}
      </div>
      <div className="mt-3 border-t border-border pt-3">
        <p className="text-label text-muted-foreground">Or send it as a PDF: download the fillable form, email it, then upload the returned file to fill in the answers.</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <RequirementPdfActions lead={lead} entityId={entityId} onApplied={refresh} />
        </div>
      </div>
      {saved.length === 0 ? <p className="mt-2 text-label text-muted-foreground">Tick at least one type and save before creating the link.</p> : null}
      {hasRequest ? <p className="mt-2 text-label text-muted-foreground">The link is shown only when it is created. If it was lost, revoke it and create a new one.</p> : null}

      {showAnswers && active ? (
        <div className="mt-4 flex flex-col gap-3">
          <div role="tablist" aria-label="Forms" className="flex flex-wrap gap-2">
            {saved.map((t) => (
              <button key={t} type="button" role="tab" aria-selected={t === active} onClick={() => setTab(t)} className={`rounded-md border px-3 py-1.5 text-table ${t === active ? "border-primary bg-primary/10 font-semibold" : "border-border"}`}>
                {REQUIREMENT_TYPE_LABELS[t]}
                <span className="ml-2 text-label font-normal text-muted-foreground">{percent(formProgress(REQUIREMENT_FORMS[t], (draft[t] ?? req.answers[t] ?? {}) as TypeAnswers))}%</span>
              </button>
            ))}
          </div>
          <FormRenderer key={active} def={REQUIREMENT_FORMS[active]} answers={current} onChange={(next) => setDraft({ ...draft, [active]: next })} />
          <div className="flex gap-2">
            <Button type="button" disabled={Object.keys(draft).length === 0 || saveAnswers.isPending} onClick={() => saveAnswers.mutate(false)}>Save answers</Button>
            <Button type="button" variant="secondary" disabled={saveAnswers.isPending || req.status === "revoked"} onClick={() => saveAnswers.mutate(true)}>Save and mark submitted</Button>
          </div>
        </div>
      ) : null}

      {link ? (
        <Dialog open onClose={() => setLink(null)} title="Customer requirements link" description="Copy this link and send it to the customer from your own email. It is shown only once and is valid for 30 days.">
          <input readOnly aria-label="Customer link" className="w-full rounded-md border border-border bg-card px-3 py-2 font-mono text-label" value={link} onFocus={(e) => e.currentTarget.select()} />
          <label className="mt-3 block text-label text-muted-foreground" htmlFor="req-email">Ready-to-send email</label>
          <textarea id="req-email" readOnly rows={9} className="mt-1 w-full rounded-md border border-border bg-card px-3 py-2 text-label" value={emailMessage(lead, link)} />
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="button" onClick={() => { void navigator.clipboard?.writeText(link).then(() => notify.success("Link copied")); }}>Copy link</Button>
            <Button type="button" variant="secondary" onClick={() => { void navigator.clipboard?.writeText(emailMessage(lead, link)).then(() => notify.success("Email copied")); }}>Copy email</Button>
            <Button type="button" variant="secondary" onClick={() => setLink(null)}>Done</Button>
          </div>
        </Dialog>
      ) : null}
    </Card>
  );
}

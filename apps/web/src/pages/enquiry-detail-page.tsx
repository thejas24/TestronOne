import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, Building2, CheckCircle2, Circle, ExternalLink, FileText, Globe, Inbox, Link2, Mail, MessageSquareText, Phone, PhoneCall, SearchX, Target, UserCheck, UserRound } from "lucide-react";
import { useState, type ReactNode } from "react";
import { findCountry } from "@testron/shared";
import { Link, useNavigate, useParams } from "react-router";
import { ApiError } from "@/api/errors";
import { REJECT_REASON_LABELS, assignEnquiry, fetchEnquiry, markEnquiryContacted, rejectEnquiry, type EnquiryRow, type EnquirySuggestion, type RejectReason } from "@/api/enquiries";
import { fetchLeadOwners } from "@/api/leads";
import { NEW_LEAD_PATH } from "@/app/nav-config";
import { CardTitle } from "@/components/company/card-title";
import { Field, selectClass } from "@/components/company-fields";
import { Chip, Notice } from "@/components/page-chips";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState, LoadingState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import { useSession } from "@/context/session-context";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format-date";
import { formatRelative } from "@/lib/format-relative";
import { notify } from "@/lib/notify";
import { CompanyMark } from "./companies-page";
import { EnquiryStatus } from "./enquiries-page";

/** Labels for the website form's fields (apps/api/src/lib/publicEnquiry.ts); others show as sent. */
const FIELD_LABELS: Record<string, string> = {
  name: "Name", company: "Company", email: "Email", phone: "Phone", website: "Website", country: "Country",
  state: "State", city: "City", address: "Address", locale: "Language",
};
/** The message and subject have their own card. */
const MESSAGE_FIELDS = new Set(["message", "subject"]);

/** "spam" or "other: note" as stored by the reject route → "Other: note". */
function closeReasonText(raw: string | null) {
  if (!raw) return "";
  const [code, ...rest] = raw.split(": ");
  const label = REJECT_REASON_LABELS[code as RejectReason] ?? code;
  return rest.length ? `${label}: ${rest.join(": ")}` : label;
}

/**
 * SPEC-0014-SCR-002: review one enquiry (read-only as submitted), then qualify or reject it.
 * SPEC-0014-ADD-004 layout (like the lead page): a header with status, icon chips and the actions;
 * the message, what was submitted and the possible existing companies in the main column; the
 * assignment and progress in the side column. Same API calls, rules and dialogs.
 */
export function EnquiryDetailPage() {
  const id = Number(useParams().id);
  const { activeEntityId } = useSession();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [rejecting, setRejecting] = useState(false);
  const [contacting, setContacting] = useState(false);
  const detail = useQuery({ queryKey: ["enquiry", id], queryFn: ({ signal }) => fetchEnquiry(activeEntityId!, id, signal), enabled: activeEntityId !== undefined && Number.isInteger(id) });
  if (detail.isLoading) return <LoadingState label="Loading enquiry…" />;
  if (detail.isError || !detail.data) return <EmptyState icon={SearchX} title="Enquiry not found" description="It may belong to another entity." action={<Link className="text-brand-foreground underline" to="/enquiries">Back to Enquiries</Link>} />;
  const { enquiry: e, suggestions } = detail.data;
  const isOpen = e.status === "new" || e.status === "contacted";
  const leadLink = (companyId?: number) => `${NEW_LEAD_PATH}?enquiryId=${e.id}${companyId ? `&companyId=${companyId}` : ""}`;
  const payload = e.rawPayload;
  const subject = String(payload.subject ?? "").trim();
  const message = String(payload.message ?? "").trim();

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-col gap-3 border-b border-border pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-brand-foreground"><Inbox className="size-6" aria-hidden /></span>
            <div className="min-w-0">
              <h1 className="break-words text-lg font-semibold text-foreground">{e.sourceName || "Enquiry"}</h1>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-label text-muted-foreground">
                <EnquiryStatus enquiry={e} />
                <span title={formatDateTime(e.submittedAt)}>Received {formatDateTime(e.submittedAt)} · {formatRelative(e.submittedAt)}</span>
              </p>
            </div>
          </div>
          {isOpen ? (
            <div className="flex flex-wrap items-center gap-2">
              {e.status === "new" ? <Button variant="secondary" onClick={() => setContacting(true)}><PhoneCall aria-hidden />Mark Contacted</Button> : null}
              <Button variant="secondary" onClick={() => setRejecting(true)}><Ban aria-hidden />Reject</Button>
              <Button asChild><Link to={leadLink()}><Target aria-hidden />Qualify into a Lead</Link></Button>
            </div>
          ) : null}
        </div>
        <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-table" aria-label="Enquiry summary">
          {e.sourceCompanyName ? <Chip icon={Building2} label="Company">{e.sourceCompanyName}</Chip> : null}
          {e.sourceEmail ? <Chip icon={Mail} label="Email"><a className="text-link-foreground hover:underline" href={`mailto:${e.sourceEmail}`}>{e.sourceEmail}</a></Chip> : null}
          {e.sourcePhone ? <Chip icon={Phone} label="Phone"><a className="text-link-foreground hover:underline" href={`tel:${e.sourcePhone.replace(/\s+/g, "")}`}>{e.sourcePhone}</a></Chip> : null}
          {e.sourceCountry ? <Chip icon={Globe} label="Country">{e.sourceCountry}</Chip> : null}
          <Chip icon={UserRound} label="Assigned to">{e.assignedToName ?? <span className="text-muted-foreground">Unassigned</span>}</Chip>
        </ul>
      </header>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-4">
          {e.status === "qualified" ? (
            <Notice icon={CheckCircle2}>
              <span>Qualified by {e.handledByName ?? "someone"} on {e.handledAt ? formatDateTime(e.handledAt) : ""}.{" "}
                {e.qualifiedLeadId ? <Link className="text-link-foreground underline" to={`/leads/${e.qualifiedLeadId}`}>Open the Lead</Link> : null}</span>
            </Notice>
          ) : null}
          {e.status === "rejected" ? <Notice icon={Ban}>Rejected by {e.handledByName ?? "someone"} on {e.handledAt ? formatDateTime(e.handledAt) : ""}. Reason: {closeReasonText(e.closeReason)}</Notice> : null}

          <Card>
            <CardTitle icon={MessageSquareText}>Message</CardTitle>
            {subject ? <p className="mt-3 text-table font-semibold text-foreground">{subject}</p> : null}
            {message ? <p className="mt-2 whitespace-pre-wrap break-words text-table">{message}</p> : <p className="mt-3 text-table text-muted-foreground">No message was sent.</p>}
          </Card>

          {isOpen ? <SuggestionsCard enquiry={e} suggestions={suggestions} leadLink={leadLink} /> : null}

          <Card>
            <CardTitle icon={FileText}>As Submitted</CardTitle>
            <dl className="mt-3 grid gap-x-6 gap-y-2.5 text-table sm:grid-cols-2">
              {Object.entries(payload).filter(([k, v]) => !MESSAGE_FIELDS.has(k) && String(v ?? "").trim() !== "").map(([k, v]) => {
                const text = String(v ?? "");
                return (
                  <div key={k} className={cn("min-w-0", k === "address" && "sm:col-span-2")}>
                    <dt className="text-label text-muted-foreground">{FIELD_LABELS[k] ?? k}</dt>
                    <dd className="whitespace-pre-wrap break-words">
                      {/* Linked only for http(s) addresses; anything else stays plain text. */}
                      {k === "website" && /^https?:\/\//i.test(text) ? <a className="inline-flex items-center gap-1 text-link-foreground hover:underline" href={text} target="_blank" rel="noreferrer noopener">{text}<ExternalLink className="size-3.5" aria-hidden /></a> : text}
                      {k === "country" && !findCountry(text) ? <span className="ml-2"><StatusBadge tone="warning">Not in country list</StatusBadge></span> : null}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </Card>
        </div>

        <aside aria-label="Enquiry progress" className="flex min-w-0 flex-col gap-4">
          {isOpen ? <AssignmentCard enquiry={e} /> : null}
          <ProgressCard enquiry={e} />
        </aside>
      </div>
      {contacting ? <ContactedDialog id={e.id} onClose={() => setContacting(false)} /> : null}
      {rejecting ? <RejectDialog id={e.id} onClose={() => setRejecting(false)} onDone={() => { void qc.invalidateQueries({ queryKey: ["enquiries"] }); void qc.invalidateQueries({ queryKey: ["enquiry-count"] }); navigate("/enquiries"); }} /> : null}
    </div>
  );
}

/** Existing companies that look like the one on the enquiry; each can start the lead under it. */
function SuggestionsCard({ enquiry, suggestions, leadLink }: { enquiry: EnquiryRow; suggestions: EnquirySuggestion[]; leadLink: (companyId?: number) => string }) {
  return (
    <Card>
      <CardTitle icon={Building2}>Possible Existing Companies</CardTitle>
      {suggestions.length === 0 ? (
        <div className="mt-3">
          <Notice icon={Building2}>No existing company looks like “{enquiry.sourceCompanyName}”. Qualify the enquiry and create a new company in the next step.</Notice>
        </div>
      ) : (
        <ul className="mt-3 flex flex-col gap-2">
          {suggestions.map((s) => (
            <li key={s.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-lg border border-border p-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
              <CompanyMark name={s.legalName} />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <Link className="font-medium text-foreground hover:text-brand-foreground hover:underline" to={`/companies/${s.id}`} target="_blank">{s.legalName}</Link>
                  <span className="whitespace-nowrap"><StatusBadge tone={s.tier === "strong" ? "success" : "warning"}>{s.tier === "strong" ? "Likely the same company" : "Possible match"}</StatusBadge></span>
                  {s.archived ? <StatusBadge tone="neutral">Archived</StatusBadge> : null}
                </div>
                <div className="mt-0.5 text-label text-muted-foreground">
                  <span className="font-mono">{s.reference}</span>{s.country ? ` · ${s.country}` : ""}{s.reasons.length ? ` · ${s.reasons.join(", ")}` : ""}
                </div>
              </div>
              {!s.archived ? <Button asChild size="sm" variant="secondary" className="col-span-2 justify-self-start sm:col-span-1"><Link to={leadLink(s.id)}><Target aria-hidden />Use This Company</Link></Button> : null}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** Who handles the enquiry: admins choose anyone; others can take it. */
function AssignmentCard({ enquiry: e }: { enquiry: EnquiryRow }) {
  const { activeEntityId, user } = useSession();
  const qc = useQueryClient();
  const isAdmin = user?.role === "admin" || user?.role === "super_admin";
  const owners = useQuery({ queryKey: ["lead-owners", activeEntityId], queryFn: ({ signal }) => fetchLeadOwners(activeEntityId!, signal), enabled: activeEntityId !== undefined && isAdmin });
  const assign = useMutation({
    mutationFn: (userId: number | null) => assignEnquiry(activeEntityId!, e.id, userId),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["enquiry", e.id] }); void qc.invalidateQueries({ queryKey: ["enquiries"] }); },
    onError: (err) => notify.error("Could not assign", err instanceof Error ? err.message : undefined),
  });
  return (
    <Card>
      <CardTitle icon={UserRound}>Assignment</CardTitle>
      <div className="mt-3 flex flex-col gap-2 text-table">
        {isAdmin ? (
          <label className="flex flex-col gap-1">
            <span className="text-label text-muted-foreground">Assigned to</span>
            <select aria-label="Assigned to" className={selectClass} value={e.assignedTo ?? ""} disabled={assign.isPending} onChange={(ev) => assign.mutate(ev.target.value ? Number(ev.target.value) : null)}>
              <option value="">Unassigned</option>
              {e.assignedTo && !(owners.data?.owners ?? []).some((o) => o.id === e.assignedTo) ? <option value={e.assignedTo}>{e.assignedToName}</option> : null}
              {(owners.data?.owners ?? []).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </label>
        ) : (
          <p><span className="text-muted-foreground">Assigned to </span><strong>{e.assignedToName ?? "Unassigned"}</strong></p>
        )}
        {!isAdmin && e.assignedTo !== user?.id ? <Button size="sm" variant="secondary" className="w-fit" disabled={assign.isPending} onClick={() => assign.mutate(user!.id)}><UserCheck aria-hidden />Assign to Me</Button> : null}
      </div>
    </Card>
  );
}

/** Received → contacted → qualified or rejected, with who and when. */
function ProgressCard({ enquiry: e }: { enquiry: EnquiryRow }) {
  const closed = e.status === "qualified" || e.status === "rejected";
  const steps: Array<{ key: string; done: boolean; icon: typeof Inbox; title: string; detail: ReactNode }> = [
    { key: "received", done: true, icon: Inbox, title: "Received", detail: formatDateTime(e.submittedAt) },
    {
      key: "contacted", done: !!e.contactedAt, icon: PhoneCall, title: e.contactedAt ? "Contacted" : closed ? "Not contacted" : "Not contacted yet",
      detail: e.contactedAt ? <>{e.contactedByName ?? "Staff"} · {formatDateTime(e.contactedAt)}{e.contactNote ? <span className="mt-1 block whitespace-pre-wrap text-foreground">{e.contactNote}</span> : null}</> : closed ? "Closed without a contact record." : "Mark it contacted after you speak to the client.",
    },
    e.status === "rejected"
      ? { key: "closed", done: true, icon: Ban, title: "Rejected", detail: <>{e.handledByName ?? "Someone"} · {e.handledAt ? formatDateTime(e.handledAt) : ""}<span className="mt-1 block text-foreground">{closeReasonText(e.closeReason)}</span></> }
      : {
          key: "closed", done: e.status === "qualified", icon: Target, title: e.status === "qualified" ? "Qualified into a lead" : "Not qualified yet",
          detail: e.status === "qualified"
            ? <>{e.handledByName ?? "Someone"} · {e.handledAt ? formatDateTime(e.handledAt) : ""}{e.qualifiedLeadId ? <Link className="mt-1 flex w-fit items-center gap-1 text-link-foreground hover:underline" to={`/leads/${e.qualifiedLeadId}`}><Link2 className="size-3.5" aria-hidden />View lead</Link> : null}</>
            : "Qualify it into a lead under a company, or reject it.",
        },
  ];
  return (
    <Card>
      <CardTitle icon={CheckCircle2}>Progress</CardTitle>
      <ol className="mt-3 flex flex-col">
        {steps.map((s, i) => (
          <li key={s.key} className="relative flex gap-3 pb-4 last:pb-0">
            {i < steps.length - 1 ? <span className="absolute left-3.5 top-8 h-[calc(100%-2rem)] w-px bg-border" aria-hidden /> : null}
            <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-full", s.done ? "bg-primary/10 text-brand-foreground" : "bg-muted text-muted-foreground")}>
              {s.done ? <s.icon className="size-3.5" aria-hidden /> : <Circle className="size-3.5" aria-hidden />}
            </span>
            <div className="min-w-0 pt-0.5">
              <p className={cn("text-table font-medium", !s.done && "text-muted-foreground")}>{s.title}</p>
              <div className="text-label text-muted-foreground">{s.detail}</div>
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}

function ContactedDialog({ id, onClose }: { id: number; onClose: () => void }) {
  const { activeEntityId } = useSession();
  const qc = useQueryClient();
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const mark = useMutation({
    mutationFn: () => markEnquiryContacted(activeEntityId!, id, note.trim() ? { note: note.trim() } : {}),
    onSuccess: () => { notify.success("Marked as contacted"); void qc.invalidateQueries({ queryKey: ["enquiry", id] }); void qc.invalidateQueries({ queryKey: ["enquiries"] }); void qc.invalidateQueries({ queryKey: ["enquiry-count"] }); onClose(); },
    onError: (e) => setError(e instanceof Error ? e.message : "Could not save"),
  });
  return (
    <Dialog open onClose={onClose} title="Mark Contacted" description="Record that you have spoken to the client. The details are copied into the lead's Activity when you qualify it.">
      <form className="flex flex-col gap-3" onSubmit={(ev) => { ev.preventDefault(); setError(""); mark.mutate(); }}>
        <Field label="Details (optional)" htmlFor="c-note"><textarea id="c-note" rows={4} maxLength={1000} className="rounded-md border border-input bg-background p-2 text-table" value={note} onChange={(ev) => setNote(ev.target.value)} /></Field>
        {error ? <p role="alert" className="text-danger-foreground">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={mark.isPending}><PhoneCall aria-hidden />{mark.isPending ? "Saving…" : "Mark Contacted"}</Button>
        </div>
      </form>
    </Dialog>
  );
}

function RejectDialog({ id, onClose, onDone }: { id: number; onClose: () => void; onDone: () => void }) {
  const { activeEntityId } = useSession();
  const [reason, setReason] = useState<RejectReason>("spam");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const reject = useMutation({
    mutationFn: () => rejectEnquiry(activeEntityId!, id, { reason, ...(note.trim() ? { note: note.trim() } : {}) }),
    onSuccess: () => { notify.success("Enquiry closed"); onDone(); },
    onError: (e) => setError(e instanceof ApiError || e instanceof Error ? e.message : "Could not close the enquiry"),
  });
  return (
    <Dialog open onClose={onClose} title="Reject Enquiry" description="The enquiry stays on record under Closed.">
      <form className="flex flex-col gap-3" onSubmit={(ev) => { ev.preventDefault(); setError(""); reject.mutate(); }}>
        <Field label="Reason" htmlFor="r-reason">
          <select id="r-reason" className={selectClass} value={reason} onChange={(ev) => setReason(ev.target.value as RejectReason)}>
            {(Object.keys(REJECT_REASON_LABELS) as RejectReason[]).map((r) => <option key={r} value={r}>{REJECT_REASON_LABELS[r]}</option>)}
          </select>
        </Field>
        <Field label={reason === "other" ? "Note (required)" : "Note (optional)"} htmlFor="r-note"><Input id="r-note" maxLength={500} value={note} onChange={(ev) => setNote(ev.target.value)} /></Field>
        {error ? <p role="alert" className="text-danger-foreground">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="destructive" disabled={reject.isPending || (reason === "other" && !note.trim())}><Ban aria-hidden />{reject.isPending ? "Closing…" : "Reject Enquiry"}</Button>
        </div>
      </form>
    </Dialog>
  );
}

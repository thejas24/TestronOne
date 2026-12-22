import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ApiError } from "@/api/errors";
import { REJECT_REASON_LABELS, fetchEnquiry, rejectEnquiry, type RejectReason } from "@/api/enquiries";
import { NEW_LEAD_PATH } from "@/app/nav-config";
import { Field, selectClass } from "@/components/company-fields";
import { Button } from "@/components/ui/button";
import { Card, CardHeading } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState, LoadingState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { PageHeading } from "@/components/ui/page-heading";
import { StatusBadge } from "@/components/ui/status-badge";
import { useSession } from "@/context/session-context";
import { notify } from "@/lib/notify";

/** SPEC-0014-SCR-002: review one enquiry (read-only as submitted), then qualify or reject it. */
export function EnquiryDetailPage() {
  const id = Number(useParams().id);
  const { activeEntityId } = useSession();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [rejecting, setRejecting] = useState(false);
  const detail = useQuery({ queryKey: ["enquiry", id], queryFn: ({ signal }) => fetchEnquiry(activeEntityId!, id, signal), enabled: activeEntityId !== undefined && Number.isInteger(id) });
  if (detail.isLoading) return <LoadingState label="Loading enquiry…" />;
  if (detail.isError || !detail.data) return <EmptyState title="Enquiry not found" description="It may belong to another entity." action={<Link className="text-primary underline" to="/enquiries">Back to enquiries</Link>} />;
  const { enquiry: e, suggestions } = detail.data;
  const isNew = e.status === "new";
  const leadLink = (companyId?: number) => `${NEW_LEAD_PATH}?enquiryId=${e.id}${companyId ? `&companyId=${companyId}` : ""}`;
  return (
    <div className="flex max-w-4xl flex-col gap-4">
      <PageHeading
        title={e.sourceName || "Enquiry"}
        description={`Received ${new Date(e.submittedAt).toLocaleString()}`}
        actions={isNew ? <div className="flex gap-2"><Button asChild><Link to={leadLink()}>Qualify into a lead</Link></Button><Button variant="secondary" onClick={() => setRejecting(true)}>Reject</Button></div> : <StatusBadge tone={e.status === "qualified" ? "success" : "neutral"}>{e.status === "qualified" ? "Qualified" : "Rejected"}</StatusBadge>}
      />
      {!isNew ? (
        <p className="text-table text-muted-foreground">
          {e.status === "qualified" ? <>Qualified by {e.handledByName ?? "someone"} on {e.handledAt ? new Date(e.handledAt).toLocaleString() : ""}. {e.qualifiedLeadId ? <Link className="text-primary underline" to={`/leads/${e.qualifiedLeadId}`}>Open the lead</Link> : null}</> : <>Rejected by {e.handledByName ?? "someone"} on {e.handledAt ? new Date(e.handledAt).toLocaleString() : ""}. Reason: {e.closeReason}</>}
        </p>
      ) : null}
      <Card>
        <CardHeading>As submitted</CardHeading>
        <dl className="mt-2 grid grid-cols-[10rem_1fr] gap-x-4 gap-y-1 text-table">
          {Object.entries(e.rawPayload).map(([k, v]) => (<div key={k} className="contents"><dt className="text-muted-foreground">{k}</dt><dd className="whitespace-pre-wrap break-words">{String(v ?? "")}</dd></div>))}
        </dl>
      </Card>
      {isNew ? (
        <Card>
          <CardHeading>Possible existing companies</CardHeading>
          {suggestions.length === 0 ? <p className="mt-2 text-table text-muted-foreground">No existing company looks like “{e.sourceCompanyName}”. Qualify the enquiry and create a new company in the next step.</p> : (
            <ul className="mt-2 flex flex-col gap-2 text-table">
              {suggestions.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center gap-3">
                  <Link className="text-primary hover:underline" to={`/companies/${s.id}`} target="_blank">{s.reference} · {s.legalName}</Link>
                  <span className="text-muted-foreground">{s.country} · {s.tier === "strong" ? "Likely the same company" : "Possible match"}: {s.reasons.join(", ")}{s.archived ? " · archived" : ""}</span>
                  {!s.archived ? <Button asChild size="sm" variant="secondary"><Link to={leadLink(s.id)}>Use this company</Link></Button> : null}
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : null}
      {rejecting ? <RejectDialog id={e.id} onClose={() => setRejecting(false)} onDone={() => { void qc.invalidateQueries({ queryKey: ["enquiries"] }); void qc.invalidateQueries({ queryKey: ["enquiry-count"] }); navigate("/enquiries"); }} /> : null}
    </div>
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
    <Dialog open onClose={onClose} title="Reject enquiry" description="The enquiry stays on record under Closed.">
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
          <Button type="submit" disabled={reject.isPending || (reason === "other" && !note.trim())}>{reject.isPending ? "Closing…" : "Reject enquiry"}</Button>
        </div>
      </form>
    </Dialog>
  );
}

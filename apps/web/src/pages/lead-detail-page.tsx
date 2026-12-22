import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useParams } from "react-router";
import { LEAD_STATUS_LABELS, LOST_REASONS, LOST_REASON_LABELS, masterLabel, requiresLostReason, type LeadDocument, type LeadStatus } from "@testron/shared";
import { ApiError } from "@/api/errors";
import { fetchCompanies } from "@/api/companies";
import { addLeadActivity, changeLeadStatus, fetchLead, deleteLeadDocument, editLeadDocument, fetchLeadOwners, leadDocumentUrl, moveLeadCompany, patchLead, setLeadFollowUp, uploadLeadDocument } from "@/api/leads";
import { Field, MasterSelect, useMasterValues } from "@/components/company-fields";
import { LeadRequirementsCard } from "@/components/requirement-form/lead-requirements-card";
import { Button } from "@/components/ui/button";
import { Card, CardHeading } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { LoadingState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { PageHeading } from "@/components/ui/page-heading";
import { StatusBadge } from "@/components/ui/status-badge";
import { LEAD_STATUS_TONE } from "@/lib/lead-status-tone";
import { useSession } from "@/context/session-context";
import { notify } from "@/lib/notify";

/** SPEC-0004 SCR-003 and SCR-004: lead detail. Company identity is read-only here (Rule 006); only admin tier can move the lead. */
export function LeadDetailPage() {
  const id = Number(useParams().id);
  const { activeEntityId, user } = useSession();
  const qc = useQueryClient();
  const isAdmin = user?.role === "admin" || user?.role === "super_admin";
  const [moving, setMoving] = useState(false);
  const detail = useQuery({ queryKey: ["lead", id], queryFn: ({ signal }) => fetchLead(activeEntityId!, id, signal), enabled: activeEntityId !== undefined });
  const lead = detail.data?.lead;
  const [form, setForm] = useState<{ contactPerson: string; contactPersonDesignation: string; email: string; phone: string } | null>(null);
  const f = form ?? (lead ? { contactPerson: lead.contactPerson, contactPersonDesignation: lead.contactPersonDesignation, email: lead.email, phone: lead.phone } : null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useMutation({
    mutationFn: () => patchLead(activeEntityId!, id, { customerName: lead!.customerName, ...f }),
    onSuccess: () => { setForm(null); setErrors({}); notify.success("Lead saved"); void qc.invalidateQueries({ queryKey: ["lead", id] }); void qc.invalidateQueries({ queryKey: ["leads"] }); },
    onError: (e) => { if (e instanceof ApiError && e.field) setErrors({ [e.field]: e.message }); else notify.error("Could not save", e instanceof Error ? e.message : undefined); },
  });

  const [nextStatus, setNextStatus] = useState("");
  const [lostReason, setLostReason] = useState("");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const refresh = () => { void qc.invalidateQueries({ queryKey: ["lead", id] }); void qc.invalidateQueries({ queryKey: ["leads"] }); };
  const status = useMutation({
    mutationFn: () => changeLeadStatus(activeEntityId!, id, { status: nextStatus, ...(reason.trim() ? { reason: reason.trim() } : {}), ...(nextStatus === "lost" ? { lostReason } : {}) }),
    onSuccess: () => { setNextStatus(""); setLostReason(""); setReason(""); notify.success("Status updated"); refresh(); },
    onError: (e) => notify.error("Could not change status", e instanceof Error ? e.message : undefined),
  });
  const addNote = useMutation({
    mutationFn: () => addLeadActivity(activeEntityId!, id, { type: "note", summary: note.trim() }),
    onSuccess: () => { setNote(""); refresh(); },
    onError: (e) => notify.error("Could not add note", e instanceof Error ? e.message : undefined),
  });
  const owners = useQuery({ queryKey: ["lead-owners", activeEntityId], queryFn: ({ signal }) => fetchLeadOwners(activeEntityId!, signal), enabled: activeEntityId !== undefined && isAdmin });
  // The lead update route validates the whole contact block, so single-field changes resend it unchanged.
  const unchangedContact = () => ({ customerName: lead!.customerName, contactPerson: lead!.contactPerson, contactPersonDesignation: lead!.contactPersonDesignation, email: lead!.email, phone: lead!.phone });
  const changeSource = useMutation({
    mutationFn: (source: string) => patchLead(activeEntityId!, id, { ...unchangedContact(), source }),
    onSuccess: () => { notify.success("Lead source saved"); refresh(); },
    onError: (e) => notify.error("Could not save the lead source", e instanceof Error ? e.message : undefined),
  });
  const lostReasons = useMasterValues("lostReason") ?? LOST_REASONS.map((code) => ({ code, label: LOST_REASON_LABELS[code] }));
  const allLostReasons = useMasterValues("lostReason", true);
  const changeOwner = useMutation({
    mutationFn: (ownerId: number) => patchLead(activeEntityId!, id, { ...unchangedContact(), ownerId }),
    onSuccess: () => { notify.success("Owner changed"); refresh(); },
    onError: (e) => notify.error("Could not change owner", e instanceof Error ? e.message : undefined),
  });

  const [followUp, setFollowUp] = useState("");
  const saveFollowUp = useMutation({
    mutationFn: (clear: boolean) => setLeadFollowUp(activeEntityId!, id, clear ? { clearNextFollowUp: true } : { nextFollowUpAt: new Date(followUp).toISOString(), followUpTimezone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
    onSuccess: () => { setFollowUp(""); notify.success("Follow-up saved"); refresh(); },
    onError: (e) => notify.error("Could not save follow-up", e instanceof Error ? e.message : undefined),
  });
  const [editing, setEditing] = useState<LeadDocument | null>(null);
  const [pending, setPending] = useState<{ file: File; name: string; details: string } | null>(null);
  const [progress, setProgress] = useState<{ name: string; percent: number } | null>(null);
  const upload = useMutation({
    mutationFn: ({ file, name, details }: { file: File; name: string; details: string }) => { const label = name.trim() || file.name; setProgress({ name: label, percent: 0 }); return uploadLeadDocument(activeEntityId!, id, file, { name, details }, (percent) => setProgress({ name: label, percent })); },
    onSettled: () => setProgress(null),
    onSuccess: () => { setPending(null); notify.success("Document uploaded"); refresh(); },
    onError: (e) => notify.error("Could not upload", e instanceof Error ? e.message : undefined),
  });
  const removeDoc = useMutation({
    mutationFn: (docId: number) => deleteLeadDocument(activeEntityId!, id, docId),
    onSuccess: () => { notify.success("Document deleted"); refresh(); },
    onError: (e) => notify.error("Could not delete", e instanceof Error ? e.message : undefined),
  });

  if (detail.isLoading) return <LoadingState label="Loading lead…" />;
  if (detail.isError || !lead || !f) return <p role="alert" className="text-danger-foreground">Could not load this lead. {detail.error instanceof ApiError ? detail.error.message : ""}</p>;
  const set = (k: keyof typeof f) => (v: string) => setForm({ ...f, [k]: v });

  return (
    <div className="flex flex-col gap-4">
      <PageHeading title={lead.leadNumber} description={`${lead.companyName} · ${LEAD_STATUS_LABELS[lead.status]}`} />
      {/* Two columns on wide screens: the work on the lead in the main column, who and when
          in the side column. One column on smaller screens, main column first. */}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <Card>
            <CardHeading>Status</CardHeading>
            <p className="flex items-center gap-2 text-table">Current: <StatusBadge tone={LEAD_STATUS_TONE[lead.status]}>{LEAD_STATUS_LABELS[lead.status]}</StatusBadge>{lead.lostReason ? <span>{masterLabel(allLostReasons, lead.lostReason, LOST_REASON_LABELS)}</span> : null}</p>
            {lead.allowedTransitions.length > 0 ? (
              <form className="mt-2 flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); status.mutate(); }}>
                <select aria-label="New status" className="h-9 rounded-md border border-input bg-background px-2 text-table" value={nextStatus} onChange={(e) => setNextStatus(e.target.value)}>
                  <option value="">Change status to…</option>
                  {lead.allowedTransitions.map((s: LeadStatus) => <option key={s} value={s}>{LEAD_STATUS_LABELS[s]}</option>)}
                </select>
                {nextStatus && requiresLostReason(nextStatus as LeadStatus) ? (
                  <select aria-label="Lost reason" className="h-9 rounded-md border border-input bg-background px-2 text-table" value={lostReason} onChange={(e) => setLostReason(e.target.value)}>
                    <option value="">Select reason…</option>
                    {lostReasons.map((r) => <option key={r.code} value={r.code}>{r.label}</option>)}
                  </select>
                ) : null}
                <Input aria-label="Reason (if asked)" placeholder="Reason, if required" className="w-56" value={reason} onChange={(e) => setReason(e.target.value)} />
                <Button type="submit" disabled={!nextStatus || (nextStatus === "lost" && !lostReason) || status.isPending}>Update status</Button>
              </form>
            ) : null}
          </Card>
          <LeadRequirementsCard lead={lead} />
          <Card>
            <CardHeading>Documents</CardHeading>
            {lead.documents.length === 0 ? <p className="text-table text-muted-foreground">No documents.</p> : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-table">
                  <thead className="border-b border-border text-label text-muted-foreground">
                    <tr><th className="py-2 pr-3">Name</th><th className="pr-3">Details</th><th className="pr-3">Type</th><th className="pr-3">Size</th><th className="pr-3">Uploaded by</th><th className="pr-3">Uploaded on</th><th>Actions</th></tr>
                  </thead>
                  <tbody>
                    {lead.documents.map((d) => (
                      <tr key={d.id} className="border-b border-border/60 align-top">
                        <td className="py-2 pr-3 font-medium">{d.originalName}</td>
                        <td className="max-w-xs whitespace-pre-wrap pr-3">{d.description || "—"}</td>
                        <td className="pr-3">{d.mimeType || "—"}</td>
                        <td className="pr-3">{formatSize(d.size)}</td>
                        <td className="pr-3">{d.uploader.name}</td>
                        <td className="pr-3">{new Date(d.createdAt).toLocaleString()}</td>
                        <td>
                          <div className="flex gap-2">
                            <a className="inline-flex h-8 items-center rounded-md border border-border px-2 hover:bg-muted" href={leadDocumentUrl(activeEntityId!, id, d.id)} aria-label={`Download ${d.originalName}`}>Download</a>
                            <Button type="button" variant="secondary" size="sm" aria-label={`Edit ${d.originalName}`} onClick={() => setEditing(d)}>Edit</Button>
                            <Button type="button" variant="secondary" size="sm" aria-label={`Delete ${d.originalName}`} disabled={removeDoc.isPending} onClick={() => { if (window.confirm(`Delete ${d.originalName}?`)) removeDoc.mutate(d.id); }}>Delete</Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {!pending ? (
              <label className="mt-3 flex flex-wrap items-center gap-2 text-table">Upload a file (any type or size)
                <input aria-label="Choose file" type="file" className="min-w-0 max-w-full" onChange={(e) => { const file = e.target.files?.[0]; if (file) setPending({ file, name: file.name, details: "" }); e.target.value = ""; }} />
              </label>
            ) : (
              <form className="mt-3 flex max-w-xl flex-col gap-3" onSubmit={(e) => { e.preventDefault(); upload.mutate(pending); }}>
                <p className="text-table text-muted-foreground">Selected: {pending.file.name} ({Math.ceil(pending.file.size / 1024)} KB)</p>
                <Field label="Name" htmlFor="d-name"><Input id="d-name" maxLength={255} disabled={upload.isPending} value={pending.name} onChange={(e) => setPending({ ...pending, name: e.target.value })} /></Field>
                <Field label="Details" htmlFor="d-details"><textarea id="d-details" rows={3} maxLength={2000} disabled={upload.isPending} placeholder="What is this file? (optional, saved in the activity log)" className="rounded-md border border-input bg-background p-2 text-table" value={pending.details} onChange={(e) => setPending({ ...pending, details: e.target.value })} /></Field>
                <div className="flex gap-2">
                  <Button type="submit" disabled={upload.isPending}>{upload.isPending ? "Uploading…" : "Upload"}</Button>
                  <Button type="button" variant="secondary" disabled={upload.isPending} onClick={() => setPending(null)}>Cancel</Button>
                </div>
              </form>
            )}
            {progress ? (
              <div className="mt-2 max-w-md" role="status" aria-live="polite">
                <div className="flex justify-between text-table"><span className="truncate">Uploading {progress.name}</span><span>{progress.percent}%</span></div>
                <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress.percent} aria-label="Upload progress">
                  <div className="h-full bg-primary transition-[width]" style={{ width: `${progress.percent}%` }} />
                </div>
                <p className="mt-1 text-label text-muted-foreground">Please wait until the upload finishes.</p>
              </div>
            ) : null}
          </Card>
          <Card>
            <CardHeading>Activity</CardHeading>
            <form className="mb-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (note.trim()) addNote.mutate(); }}>
              <Input aria-label="Add note" placeholder="Add a note" value={note} onChange={(e) => setNote(e.target.value)} />
              <Button type="submit" variant="secondary" disabled={!note.trim() || addNote.isPending}>Add</Button>
            </form>
            {lead.activities.length === 0 ? <p className="text-table text-muted-foreground">No activity yet.</p> : (
              <ul className="flex flex-col gap-1 text-table">
                {lead.activities.map((a) => <li key={a.id}>{new Date(a.createdAt).toLocaleString()} · {a.summary}</li>)}
              </ul>
            )}
          </Card>
        </div>
        <aside aria-label="Lead details" className="flex flex-col gap-4">
          <Card>
            <CardHeading>Company</CardHeading>
            {lead.company ? (
              <div className="flex flex-wrap items-center gap-3 text-table">
                <Link className="font-medium text-primary hover:underline" to={`/companies/${lead.company.id}`}>{lead.company.reference} · {lead.company.legalName}</Link>
                <span>{lead.company.country}</span>
                {lead.company.archived ? <StatusBadge tone="neutral">Archived</StatusBadge> : null}
                <Link className="underline" to={`/leads?companyId=${lead.company.id}`}>Other leads</Link>
                {isAdmin ? <Button variant="secondary" size="sm" onClick={() => setMoving(true)}>Change company</Button> : null}
              </div>
            ) : null}
            <p className="mt-2 text-table text-muted-foreground">{lead.companyAddress}, {lead.city}, {lead.state}, {lead.country}. Company details are edited on the company.</p>
          </Card>
          <Card>
            <CardHeading>Contact</CardHeading>
            <form className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1" onSubmit={(e) => { e.preventDefault(); setErrors({}); save.mutate(); }}>
              <Field label="Contact person" htmlFor="l-contact" error={errors.contactPerson}><Input id="l-contact" value={f.contactPerson} onChange={(e) => set("contactPerson")(e.target.value)} /></Field>
              <Field label="Designation" htmlFor="l-desig"><Input id="l-desig" value={f.contactPersonDesignation} onChange={(e) => set("contactPersonDesignation")(e.target.value)} /></Field>
              <Field label="Email" htmlFor="l-email" error={errors.email}><Input id="l-email" type="email" value={f.email} onChange={(e) => set("email")(e.target.value)} /></Field>
              <Field label="Phone" htmlFor="l-phone" error={errors.phone}><Input id="l-phone" value={f.phone} onChange={(e) => set("phone")(e.target.value)} /></Field>
              <div className="sm:col-span-2 lg:col-span-1"><Button type="submit" disabled={!form || save.isPending}>{save.isPending ? "Saving…" : "Save contact"}</Button></div>
            </form>
          </Card>
          <Card>
            <CardHeading>Lead source</CardHeading>
            <MasterSelect id="lead-source" label="Where this lead came from" category="leadSource" value={lead.source} disabled={changeSource.isPending} onChange={(v) => changeSource.mutate(v)} />
          </Card>
          <Card>
            <CardHeading>Owner</CardHeading>
            {isAdmin ? (
              <label className="flex flex-col gap-1 text-table"><span className="sr-only">Owner</span>
                <select aria-label="Owner" className="h-9 w-full rounded-md border border-input bg-background px-2" value={lead.ownerId} disabled={changeOwner.isPending} onChange={(e) => changeOwner.mutate(Number(e.target.value))}>
                  {!(owners.data?.owners ?? []).some((o) => o.id === lead.ownerId) ? <option value={lead.ownerId}>{lead.owner.name}</option> : null}
                  {(owners.data?.owners ?? []).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                </select>
              </label>
            ) : <p className="text-table">{lead.owner.name}</p>}
          </Card>
          <Card>
            <CardHeading>Follow-up</CardHeading>
            <p className="text-table">{lead.nextFollowUpAt ? `Next follow-up: ${new Date(lead.nextFollowUpAt).toLocaleString()}` : "No follow-up scheduled."}</p>
            <form className="mt-2 flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); if (followUp) saveFollowUp.mutate(false); }}>
              <Input aria-label="Follow-up date and time" type="datetime-local" className="w-60" value={followUp} onChange={(e) => setFollowUp(e.target.value)} />
              <Button type="submit" variant="secondary" disabled={!followUp || saveFollowUp.isPending}>Schedule</Button>
              {lead.nextFollowUpAt ? <Button type="button" variant="secondary" disabled={saveFollowUp.isPending} onClick={() => saveFollowUp.mutate(true)}>Clear</Button> : null}
            </form>
          </Card>
        </aside>
      </div>
      {editing ? <EditDocumentDialog leadId={id} doc={editing} onClose={() => setEditing(null)} /> : null}
      {moving ? <MoveDialog leadId={id} currentCompanyId={lead.companyId} onClose={() => setMoving(false)} /> : null}
    </div>
  );
}

const formatSize = (bytes: number) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.ceil(bytes / 1024))} KB`);

function EditDocumentDialog({ leadId, doc, onClose }: { leadId: number; doc: LeadDocument; onClose: () => void }) {
  const { activeEntityId } = useSession();
  const qc = useQueryClient();
  const [name, setName] = useState(doc.originalName);
  const [details, setDetails] = useState(doc.description);
  const [error, setError] = useState("");
  const save = useMutation({
    mutationFn: () => editLeadDocument(activeEntityId!, leadId, doc.id, { originalName: name, description: details }),
    onSuccess: () => { notify.success("Document updated"); void qc.invalidateQueries({ queryKey: ["lead", leadId] }); onClose(); },
    onError: (e) => setError(e instanceof Error ? e.message : "Could not save"),
  });
  return (
    <Dialog open onClose={onClose} title="Edit document" description="Change the name and details. The file itself is not changed.">
      <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); setError(""); save.mutate(); }}>
        <Field label="Name" htmlFor="e-name"><Input id="e-name" required maxLength={255} value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Details" htmlFor="e-details"><textarea id="e-details" rows={4} maxLength={2000} className="rounded-md border border-input bg-background p-2 text-table" value={details} onChange={(e) => setDetails(e.target.value)} /></Field>
        {error ? <p role="alert" className="text-danger-foreground">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={!name.trim() || save.isPending}>{save.isPending ? "Saving…" : "Save"}</Button>
        </div>
      </form>
    </Dialog>
  );
}

function MoveDialog({ leadId, currentCompanyId, onClose }: { leadId: number; currentCompanyId: number; onClose: () => void }) {
  const { activeEntityId } = useSession();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [target, setTarget] = useState<{ id: number; legalName: string } | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const found = useQuery({ queryKey: ["move-companies", activeEntityId, search], queryFn: ({ signal }) => fetchCompanies(activeEntityId!, { q: search }, signal), enabled: activeEntityId !== undefined && search.trim().length >= 2 });
  const move = useMutation({
    mutationFn: () => moveLeadCompany(activeEntityId!, leadId, { companyId: target!.id, reason }),
    onSuccess: () => { notify.success("Lead moved"); void qc.invalidateQueries({ queryKey: ["lead", leadId] }); void qc.invalidateQueries({ queryKey: ["leads"] }); void qc.invalidateQueries({ queryKey: ["company-leads"] }); onClose(); },
    onError: (e) => setError(e instanceof Error ? e.message : "Could not move the lead"),
  });
  return (
    <Dialog open onClose={onClose} title="Change company" description="Moves this lead to another company. The company's details are copied onto the lead and the change is recorded with your reason.">
      <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); setError(""); move.mutate(); }}>
        <Field label="Find company" htmlFor="m-search"><Input id="m-search" value={search} onChange={(e) => { setSearch(e.target.value); setTarget(null); }} /></Field>
        <ul className="flex flex-col gap-1 text-table">
          {(found.data?.items ?? []).filter((c) => c.id !== currentCompanyId && !c.archivedAt).map((c) => (
            <li key={c.id}><Button type="button" variant={target?.id === c.id ? "primary" : "secondary"} size="sm" onClick={() => setTarget({ id: c.id, legalName: c.legalName })}>{c.reference} · {c.legalName}</Button></li>
          ))}
        </ul>
        <Field label="Reason" htmlFor="m-reason"><Input id="m-reason" required maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        {error ? <p role="alert" className="text-danger-foreground">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={!target || !reason.trim() || move.isPending}>{move.isPending ? "Moving…" : "Move lead"}</Button>
        </div>
      </form>
    </Dialog>
  );
}

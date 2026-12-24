import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRightLeft, BadgeDollarSign, Lock, LockOpen, Building2, CalendarClock, ChevronDown, Download, FolderOpen, ListFilter, Mail, MoreHorizontal, Pencil, Phone, Radar, RefreshCw, Target, Trash2, Upload, UserRound, X } from "lucide-react";
import { useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { LEAD_STATUS_LABELS, LOST_REASON_LABELS, formatDealValue, isLeadClosed, masterLabel, type LeadDocument, type LeadWorkspace } from "@testron/shared";
import { ApiError } from "@/api/errors";
import { fetchCompanies } from "@/api/companies";
import { deleteLeadDocument, editLeadDocument, fetchLead, leadDocumentUrl, moveLeadCompany, reopenLead, uploadLeadDocument } from "@/api/leads";
import { CardTitle } from "@/components/company/card-title";
import { Field, useMasterLabel, useMasterValues } from "@/components/company-fields";
import { ActivityCard, CompanyCard, DealValueCard, FollowUpCard, LeadDetailsCard } from "@/components/lead/lead-cards";
import { StatusDialog } from "@/components/lead/status-dialog";
import { Chip } from "@/components/page-chips";
import { LeadQuotationCard } from "@/components/quote/lead-quotation-card";
import { LeadRequirementsCard } from "@/components/requirement-form/lead-requirements-card";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { LoadingState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import { LEAD_STATUS_TONE } from "@/lib/lead-status-tone";
import { useSession } from "@/context/session-context";
import { usePermissions } from "@/context/use-permissions";
import { formatDate, formatDateTime } from "@/lib/format-date";
import { notify } from "@/lib/notify";

/**
 * SPEC-0004 SCR-003 and SCR-004: lead detail. Company identity is read-only here (Rule 006); only
 * admin tier can move the lead. CHG-000043 layout: a header like the company page (lead number /
 * contact, status, icon chips, Update Status and a More menu), the work in the main column
 * (requirements, documents, activity) and who/when in the side column.
 */
export function LeadDetailPage() {
  const id = Number(useParams().id);
  const { activeEntityId, user } = useSession();
  const isAdmin = user?.role === "admin" || user?.role === "super_admin";
  const canQuote = usePermissions().hasModule("quotations");
  const [moving, setMoving] = useState(false);
  const [changingStatus, setChangingStatus] = useState(false);
  const [reopening, setReopening] = useState(false);
  const superAdmin = user?.role === "super_admin";
  const detail = useQuery({ queryKey: ["lead", id], queryFn: ({ signal }) => fetchLead(activeEntityId!, id, signal), enabled: activeEntityId !== undefined });
  const lead = detail.data?.lead;

  if (detail.isLoading) return <LoadingState label="Loading lead…" />;
  if (detail.isError || !lead) return <p role="alert" className="text-danger-foreground">Could not load this lead. {detail.error instanceof ApiError ? detail.error.message : ""}</p>;
  const entityId = activeEntityId!;

  return (
    <div className="flex flex-col gap-4">
      <LeadHeader lead={lead} isAdmin={isAdmin} superAdmin={superAdmin} onStatus={() => setChangingStatus(true)} onMove={() => setMoving(true)} onReopen={() => setReopening(true)} />
      {isLeadClosed(lead.status) ? (
        <p className="flex items-start gap-2 rounded-md border border-border bg-muted/40 px-3 py-2 text-table text-muted-foreground">
          <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
          This lead is {lead.status === "won" ? "won" : "lost"} and closed. You can still add notes and files. {superAdmin ? "Use More, then Reopen Lead, to change anything else." : "A Super Admin can reopen it."}
        </p>
      ) : null}
      {/* Two columns on wide screens: the work on the lead in the main column, who and when
          in the side column. One column on smaller screens, main column first. */}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <LeadRequirementsCard lead={lead} />
          {canQuote ? <LeadQuotationCard lead={lead} entityId={entityId} /> : null}
          <DocumentsCard lead={lead} entityId={entityId} />
          <ActivityCard lead={lead} entityId={entityId} />
        </div>
        <aside aria-label="Lead details" className="flex min-w-0 flex-col gap-4">
          <LeadDetailsCard lead={lead} entityId={entityId} isAdmin={isAdmin} />
          <DealValueCard lead={lead} entityId={entityId} />
          <FollowUpCard lead={lead} entityId={entityId} />
          <CompanyCard lead={lead} />
        </aside>
      </div>
      {changingStatus ? <StatusDialog lead={lead} entityId={entityId} onClose={() => setChangingStatus(false)} /> : null}
      {reopening ? <ReopenDialog lead={lead} entityId={entityId} onClose={() => setReopening(false)} /> : null}
      {moving ? <MoveDialog leadId={id} currentCompanyId={lead.companyId} onClose={() => setMoving(false)} /> : null}
    </div>
  );
}

/** Header: lead number / contact person, status, icon chips, Update Status and More (Other Leads; Change Company for admins). */
function LeadHeader({ lead, isAdmin, superAdmin, onStatus, onMove, onReopen }: { lead: LeadWorkspace; isAdmin: boolean; superAdmin: boolean; onStatus: () => void; onMove: () => void; onReopen: () => void }) {
  const closed = isLeadClosed(lead.status);
  const navigate = useNavigate();
  const source = useMasterLabel("leadSource");
  const allLostReasons = useMasterValues("lostReason", true);
  const contact = lead.contactPerson?.trim();
  const overdue = lead.nextFollowUpAt ? new Date(lead.nextFollowUpAt).getTime() < Date.now() : false;
  const menu = [
    lead.company ? { key: "other", label: "Other Leads of This Company", icon: ListFilter, run: () => navigate(`/leads?companyId=${lead.company!.id}`) } : null,
    isAdmin && !closed ? { key: "move", label: "Change Company…", icon: ArrowRightLeft, run: onMove } : null,
    superAdmin && closed ? { key: "reopen", label: "Reopen Lead…", icon: LockOpen, run: onReopen } : null,
  ].filter((x): x is NonNullable<typeof x> => x !== null);
  return (
    <header className="flex flex-col gap-3 border-b border-border pb-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-brand-foreground"><Target className="size-6" aria-hidden /></span>
          <div className="min-w-0">
            <h1 className="break-words text-lg font-semibold text-foreground">
              <span className="font-mono">{lead.leadNumber}</span>
              {contact ? <><span className="font-normal text-muted-foreground">{" / "}</span>{contact}</> : null}
            </h1>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-label text-muted-foreground">
              <StatusBadge tone={LEAD_STATUS_TONE[lead.status]}>{LEAD_STATUS_LABELS[lead.status]}</StatusBadge>
              {lead.lostReason ? <span>{masterLabel(allLostReasons, lead.lostReason, LOST_REASON_LABELS)}</span> : null}
              <span>Created {formatDate(lead.createdAt)}</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {lead.allowedTransitions.length > 0 ? <Button onClick={onStatus}><RefreshCw aria-hidden />Update Status</Button> : null}
          {menu.length > 0 ? (
            <DropdownMenu trigger={<span className="flex h-9 items-center gap-1.5 rounded-md bg-secondary px-3 text-table font-medium text-secondary-foreground hover:bg-secondary/80"><MoreHorizontal className="size-4" aria-hidden />More<ChevronDown className="size-3.5" aria-hidden /></span>}>
              {menu.map((m) => <DropdownMenuItem key={m.key} onSelect={m.run}><m.icon className="size-4" aria-hidden />{m.label}</DropdownMenuItem>)}
            </DropdownMenu>
          ) : null}
        </div>
      </div>
      <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-table" aria-label="Lead summary">
        {lead.company ? (
          <Chip icon={Building2} label="Company">
            <Link className="text-link-foreground hover:underline" to={`/companies/${lead.company.id}`}>{lead.company.reference} · {lead.company.legalName}</Link>
            {lead.company.archived ? <span className="ml-2"><StatusBadge tone="neutral">Archived</StatusBadge></span> : null}
          </Chip>
        ) : null}
        <Chip icon={UserRound} label="Owner">{lead.owner.name}</Chip>
        <Chip icon={Radar} label="Source">{lead.source ? source(lead.source) : <span className="text-muted-foreground">No source</span>}</Chip>
        <Chip icon={CalendarClock} label="Follow-up">
          {lead.nextFollowUpAt ? <span className={overdue ? "font-medium text-warning-foreground" : ""}>{overdue ? "Overdue " : ""}{formatDateTime(lead.nextFollowUpAt)}</span> : <span className="text-muted-foreground">No follow-up</span>}
        </Chip>
        {lead.dealValueMinor != null && lead.dealCurrency ? <Chip icon={BadgeDollarSign} label="Deal value">{formatDealValue(lead.dealValueMinor, lead.dealCurrency)}</Chip> : null}
        {lead.email ? <Chip icon={Mail} label="Email"><a className="text-link-foreground hover:underline" href={`mailto:${lead.email}`}>{lead.email}</a></Chip> : null}
        {lead.phone ? <Chip icon={Phone} label="Phone"><a className="text-link-foreground hover:underline" href={`tel:${lead.phone.replace(/\s+/g, "")}`}>{lead.phone}</a></Chip> : null}
      </ul>
    </header>
  );
}

function DocumentsCard({ lead, entityId }: { lead: LeadWorkspace; entityId: number }) {
  const id = lead.id;
  // SPEC-0004-ADD-015: a closed lead still takes new files, but its files are not renamed or deleted.
  const closed = isLeadClosed(lead.status);
  const qc = useQueryClient();
  const refresh = () => { void qc.invalidateQueries({ queryKey: ["lead", id] }); void qc.invalidateQueries({ queryKey: ["leads"] }); };
  const fileInput = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState<LeadDocument | null>(null);
  const [pending, setPending] = useState<{ file: File; name: string; details: string } | null>(null);
  const [progress, setProgress] = useState<{ name: string; percent: number } | null>(null);
  const upload = useMutation({
    mutationFn: ({ file, name, details }: { file: File; name: string; details: string }) => { const label = name.trim() || file.name; setProgress({ name: label, percent: 0 }); return uploadLeadDocument(entityId, id, file, { name, details }, (percent) => setProgress({ name: label, percent })); },
    onSettled: () => setProgress(null),
    onSuccess: () => { setPending(null); notify.success("Document uploaded"); refresh(); },
    onError: (e) => notify.error("Could not upload", e instanceof Error ? e.message : undefined),
  });
  const removeDoc = useMutation({
    mutationFn: (docId: number) => deleteLeadDocument(entityId, id, docId),
    onSuccess: () => { notify.success("Document deleted"); refresh(); },
    onError: (e) => notify.error("Could not delete", e instanceof Error ? e.message : undefined),
  });
  const iconButton = "inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-50";
  return (
    <Card>
      <CardTitle
        icon={FolderOpen}
        action={!pending && !progress ? <Button size="sm" variant="secondary" onClick={() => fileInput.current?.click()}><Upload aria-hidden />Upload File</Button> : null}
      >
        Documents{lead.documents.length ? <span className="font-normal text-muted-foreground">{` (${lead.documents.length})`}</span> : null}
      </CardTitle>
      <input ref={fileInput} aria-label="Choose file" type="file" className="sr-only" tabIndex={-1} onChange={(e) => { const file = e.target.files?.[0]; if (file) setPending({ file, name: file.name, details: "" }); e.target.value = ""; }} />
      {lead.documents.length === 0 && !pending ? (
        <button type="button" onClick={() => fileInput.current?.click()} className="mt-3 flex w-full flex-col items-center gap-1.5 rounded-lg border border-dashed border-border px-4 py-6 text-center hover:bg-muted/40">
          <Upload className="size-5 text-muted-foreground" aria-hidden />
          <span className="text-table font-medium">No documents yet</span>
          <span className="text-label text-muted-foreground">Upload drawings, specifications or any other file.</span>
        </button>
      ) : null}
      {lead.documents.length > 0 ? (
        <ul className="mt-3 flex flex-col divide-y divide-border" aria-label="Documents">
          {lead.documents.map((d) => (
            <li key={d.id} className="flex items-start gap-3 py-2.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground"><FolderOpen className="size-4" aria-hidden /></span>
              <div className="min-w-0 flex-1">
                <p className="break-words text-table font-medium">{d.originalName}{d.documentType === "quotation" ? <span className="ml-2 align-middle"><StatusBadge tone="info">Quotation{d.quotationRevision != null ? ` Rev ${d.quotationRevision}` : ""}</StatusBadge></span> : null}</p>
                {d.description ? <p className="whitespace-pre-wrap break-words text-label text-foreground/80">{d.description}</p> : null}
                <p className="text-label text-muted-foreground">{formatSize(d.size)} · {d.uploader.name} · {formatDate(d.createdAt)}</p>
              </div>
              <div className="flex shrink-0 items-center gap-0.5">
                <a className={iconButton} href={leadDocumentUrl(entityId, id, d.id)} aria-label={`Download ${d.originalName}`} title="Download"><Download className="size-4" aria-hidden /></a>
                {closed ? null : <button type="button" className={iconButton} aria-label={`Edit ${d.originalName}`} title="Edit" onClick={() => setEditing(d)}><Pencil className="size-4" aria-hidden /></button>}
                {closed || d.documentType === "quotation" ? null : <button type="button" className={`${iconButton} hover:text-danger-foreground`} aria-label={`Delete ${d.originalName}`} title="Delete" disabled={removeDoc.isPending} onClick={() => { if (window.confirm(`Delete ${d.originalName}?`)) removeDoc.mutate(d.id); }}><Trash2 className="size-4" aria-hidden /></button>}
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {pending ? (
        <form className="mt-3 flex flex-col gap-3 rounded-lg border border-border bg-muted/30 p-3" onSubmit={(e) => { e.preventDefault(); upload.mutate(pending); }}>
          <p className="flex items-center gap-2 text-table"><Upload className="size-4 text-brand-foreground" aria-hidden /><span className="min-w-0 truncate font-medium">{pending.file.name}</span><span className="shrink-0 text-muted-foreground">{formatSize(pending.file.size)}</span></p>
          <Field label="Name" htmlFor="d-name"><Input id="d-name" maxLength={255} disabled={upload.isPending} value={pending.name} onChange={(e) => setPending({ ...pending, name: e.target.value })} /></Field>
          <Field label="Details" htmlFor="d-details"><textarea id="d-details" rows={3} maxLength={2000} disabled={upload.isPending} placeholder="What is this file? (optional, saved in the activity log)" className="rounded-md border border-input bg-background p-2 text-table" value={pending.details} onChange={(e) => setPending({ ...pending, details: e.target.value })} /></Field>
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={upload.isPending}><Upload aria-hidden />{upload.isPending ? "Uploading…" : "Upload"}</Button>
            <Button type="button" size="sm" variant="secondary" disabled={upload.isPending} onClick={() => setPending(null)}><X aria-hidden />Cancel</Button>
          </div>
        </form>
      ) : null}
      {progress ? (
        <div className="mt-2 max-w-md" role="status" aria-live="polite">
          <div className="flex justify-between text-table"><span className="truncate">Uploading {progress.name}</span><span>{progress.percent}%</span></div>
          <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress.percent} aria-label="Upload progress">
            <div className="h-full bg-primary transition-[width]" style={{ width: `${progress.percent}%` }} />
          </div>
          <p className="mt-1 text-label text-muted-foreground">Please wait until the upload finishes.</p>
        </div>
      ) : null}
      {editing ? <EditDocumentDialog leadId={id} doc={editing} onClose={() => setEditing(null)} /> : null}
    </Card>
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
    <Dialog open onClose={onClose} title="Edit Document" description="Change the name and details. The file itself is not changed.">
      <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); setError(""); save.mutate(); }}>
        <Field label="Name" htmlFor="e-name"><Input id="e-name" required maxLength={255} value={name} disabled={doc.documentType === "quotation"} onChange={(e) => setName(e.target.value)} /></Field>
        {doc.documentType === "quotation" ? <p className="text-label text-muted-foreground">An issued quotation file keeps its name. Only the details can change.</p> : null}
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
    <Dialog open onClose={onClose} title="Change Company" description="Moves this lead to another company. The company's details are copied onto the lead and the change is recorded with your reason.">
      <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); setError(""); move.mutate(); }}>
        <Field label="Find Company" htmlFor="m-search"><Input id="m-search" value={search} onChange={(e) => { setSearch(e.target.value); setTarget(null); }} /></Field>
        <ul className="flex flex-col gap-1 text-table">
          {(found.data?.items ?? []).filter((c) => c.id !== currentCompanyId && !c.archivedAt).map((c) => (
            <li key={c.id}><Button type="button" variant={target?.id === c.id ? "primary" : "secondary"} size="sm" onClick={() => setTarget({ id: c.id, legalName: c.legalName })}>{c.reference} · {c.legalName}</Button></li>
          ))}
        </ul>
        <Field label="Reason" htmlFor="m-reason"><Input id="m-reason" required maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        {error ? <p role="alert" className="text-danger-foreground">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={!target || !reason.trim() || move.isPending}>{move.isPending ? "Moving…" : "Move Lead"}</Button>
        </div>
      </form>
    </Dialog>
  );
}

/** SPEC-0004-ADD-015: Super Admin reopens a closed lead, with a reason, to the stage it had before. */
function ReopenDialog({ lead, entityId, onClose }: { lead: LeadWorkspace; entityId: number; onClose: () => void }) {
  const qc = useQueryClient();
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const reopen = useMutation({
    mutationFn: () => reopenLead(entityId, lead.id, reason.trim()),
    onSuccess: (r) => {
      notify.success("Lead reopened", `Now at ${LEAD_STATUS_LABELS[r.lead.status]}.`);
      for (const key of [["lead", lead.id], ["leads"], ["quotes"], ["quote"]]) void qc.invalidateQueries({ queryKey: key });
      onClose();
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Could not reopen"),
  });
  return (
    <Dialog open onClose={onClose} title="Reopen Lead" description="The lead goes back to the stage it had before it closed. If it closed through the quotation's answer, the quotation is released again, so the customer's answer can be recorded again. The deal value is cleared; the activity keeps it.">
      <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); setError(""); reopen.mutate(); }}>
        <Field label="Reason" htmlFor="reopen-reason"><textarea id="reopen-reason" rows={3} required maxLength={500} className="rounded-md border border-input bg-background p-2 text-table" value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        {error ? <p role="alert" className="text-danger-foreground">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={!reason.trim() || reopen.isPending}><LockOpen aria-hidden />{reopen.isPending ? "Reopening…" : "Reopen Lead"}</Button>
        </div>
      </form>
    </Dialog>
  );
}

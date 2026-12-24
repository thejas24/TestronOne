import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRightLeft, BadgeDollarSign, BriefcaseBusiness, Building2, CalendarClock, CalendarPlus, CalendarX, Check, ClipboardList, History as HistoryIcon,
  Mail, MapPin, MessageSquarePlus, Paperclip, Pencil, Phone, RefreshCw, Radar, StickyNote, UserRound, Users, X, type LucideIcon,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { DOCUMENT_UPLOAD_SUMMARY_PREFIX, isLeadClosed, type LeadActivity, type LeadWorkspace } from "@testron/shared";
import { ApiError } from "@/api/errors";
import { addLeadActivity, fetchLeadOwners, patchLead, setLeadFollowUp } from "@/api/leads";
import { CardTitle } from "@/components/company/card-title";
import { Field, MasterSelect, selectClass, useMasterLabel } from "@/components/company-fields";
import { DealValueRow } from "@/components/deal-value";
import { Notice } from "@/components/page-chips";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatDateTime } from "@/lib/format-date";
import { notify } from "@/lib/notify";

type Props = { lead: LeadWorkspace; entityId: number };

function useRefresh(id: number) {
  const qc = useQueryClient();
  return () => { void qc.invalidateQueries({ queryKey: ["lead", id] }); void qc.invalidateQueries({ queryKey: ["leads"] }); };
}

/** The lead update route validates the whole contact block, so single-field changes resend it unchanged. */
const contactOf = (lead: LeadWorkspace) => ({ customerName: lead.customerName, contactPerson: lead.contactPerson, contactPersonDesignation: lead.contactPersonDesignation, email: lead.email, phone: lead.phone });

function InfoRow({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground"><Icon className="size-4" aria-hidden /></span>
      <div className="min-w-0">
        <dt className="text-label text-muted-foreground">{label}</dt>
        <dd className="break-words text-table font-medium text-foreground">{children}</dd>
      </div>
    </div>
  );
}

/** CHG-000043: contact shown first, Edit opens the form; then lead source and owner. */
export function LeadDetailsCard({ lead, entityId, isAdmin }: Props & { isAdmin: boolean }) {
  const refresh = useRefresh(lead.id);
  // SPEC-0004-ADD-015: contact, source and owner of a closed lead are frozen.
  const closed = isLeadClosed(lead.status);
  const [form, setForm] = useState<{ contactPerson: string; contactPersonDesignation: string; email: string; phone: string } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useMutation({
    mutationFn: () => patchLead(entityId, lead.id, { customerName: lead.customerName, ...form! }),
    onSuccess: () => { setForm(null); setErrors({}); notify.success("Lead saved"); refresh(); },
    onError: (e) => { if (e instanceof ApiError && e.field) setErrors({ [e.field]: e.message }); else notify.error("Could not save", e instanceof Error ? e.message : undefined); },
  });
  // CHG-000057: lead source and owner are view first with Edit, Save and Cancel, like the contact
  // above, instead of saving the moment a dropdown changes. Only the fields that changed are sent.
  const sourceLabel = useMasterLabel("leadSource");
  const [assign, setAssign] = useState<{ source: string; ownerId: number } | null>(null);
  const owners = useQuery({ queryKey: ["lead-owners", entityId], queryFn: ({ signal }) => fetchLeadOwners(entityId, signal), enabled: isAdmin && assign !== null });
  const saveAssign = useMutation({
    mutationFn: (next: { source: string; ownerId: number }) => patchLead(entityId, lead.id, {
      ...contactOf(lead),
      ...(next.source !== lead.source ? { source: next.source } : {}),
      ...(isAdmin && next.ownerId !== lead.ownerId ? { ownerId: next.ownerId } : {}),
    }),
    onSuccess: (_r, next) => {
      setAssign(null);
      notify.success(next.ownerId !== lead.ownerId ? "Lead source and owner saved" : "Lead source saved");
      refresh();
    },
    onError: (e) => notify.error("Could not save", e instanceof Error ? e.message : undefined),
  });
  const assignChanged = assign !== null && (assign.source !== lead.source || assign.ownerId !== lead.ownerId);
  const set = (k: keyof NonNullable<typeof form>) => (v: string) => setForm({ ...form!, [k]: v });
  const edit = () => { setErrors({}); setForm({ contactPerson: lead.contactPerson, contactPersonDesignation: lead.contactPersonDesignation, email: lead.email, phone: lead.phone }); };
  return (
    <Card>
      <CardTitle icon={UserRound} action={!form && !closed ? <Button size="sm" variant="ghost" onClick={edit} aria-label="Edit contact"><Pencil aria-hidden />Edit</Button> : null}>Contact</CardTitle>
      {form ? (
        <form className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1" onSubmit={(e) => { e.preventDefault(); setErrors({}); save.mutate(); }}>
          <Field label="Contact Person" htmlFor="l-contact" error={errors.contactPerson}><Input id="l-contact" value={form.contactPerson} onChange={(e) => set("contactPerson")(e.target.value)} /></Field>
          <Field label="Designation" htmlFor="l-desig"><Input id="l-desig" value={form.contactPersonDesignation} onChange={(e) => set("contactPersonDesignation")(e.target.value)} /></Field>
          <Field label="Email" htmlFor="l-email" error={errors.email}><Input id="l-email" type="email" value={form.email} onChange={(e) => set("email")(e.target.value)} /></Field>
          <Field label="Phone" htmlFor="l-phone" error={errors.phone}><Input id="l-phone" value={form.phone} onChange={(e) => set("phone")(e.target.value)} /></Field>
          <div className="flex gap-2 sm:col-span-2 lg:col-span-1">
            <Button type="submit" size="sm" disabled={save.isPending}><Check aria-hidden />{save.isPending ? "Saving…" : "Save Contact"}</Button>
            <Button type="button" size="sm" variant="secondary" disabled={save.isPending} onClick={() => { setForm(null); setErrors({}); }}><X aria-hidden />Cancel</Button>
          </div>
        </form>
      ) : (
        <dl className="mt-3 flex flex-col gap-3">
          <InfoRow icon={UserRound} label="Contact Person">{lead.contactPerson || <span className="font-normal text-muted-foreground">Not set</span>}</InfoRow>
          {lead.contactPersonDesignation ? <InfoRow icon={BriefcaseBusiness} label="Designation">{lead.contactPersonDesignation}</InfoRow> : null}
          <InfoRow icon={Mail} label="Email">{lead.email ? <a className="text-link-foreground hover:underline" href={`mailto:${lead.email}`}>{lead.email}</a> : <span className="font-normal text-muted-foreground">Not set</span>}</InfoRow>
          <InfoRow icon={Phone} label="Phone">{lead.phone ? <a className="text-link-foreground hover:underline" href={`tel:${lead.phone.replace(/\s+/g, "")}`}>{lead.phone}</a> : <span className="font-normal text-muted-foreground">Not set</span>}</InfoRow>
        </dl>
      )}
      <div className="mt-4 border-t border-border pt-4">
        <div className="flex min-h-8 items-center justify-between gap-2">
          <h3 className="text-label font-medium text-muted-foreground">Source and Owner</h3>
          {!assign && !closed ? (
            <Button size="sm" variant="ghost" aria-label="Edit lead source and owner" onClick={() => setAssign({ source: lead.source, ownerId: lead.ownerId })}><Pencil aria-hidden />Edit</Button>
          ) : null}
        </div>
        {assign ? (
          <form className="mt-2 flex flex-col gap-3" aria-label="Lead source and owner" onSubmit={(e) => { e.preventDefault(); saveAssign.mutate(assign); }}>
            <MasterSelect id="lead-source" label="Lead Source" category="leadSource" value={assign.source} disabled={saveAssign.isPending} onChange={(v) => setAssign({ ...assign, source: v })} />
            {isAdmin ? (
              <Field label="Owner" htmlFor="lead-owner">
                <select id="lead-owner" className={selectClass} value={assign.ownerId} disabled={saveAssign.isPending} onChange={(e) => setAssign({ ...assign, ownerId: Number(e.target.value) })}>
                  {!(owners.data?.owners ?? []).some((o) => o.id === lead.ownerId) ? <option value={lead.ownerId}>{lead.owner.name}</option> : null}
                  {(owners.data?.owners ?? []).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                </select>
              </Field>
            ) : null}
            {isAdmin && assign.ownerId !== lead.ownerId ? (
              <Notice icon={Users}>The lead moves to {(owners.data?.owners ?? []).find((o) => o.id === assign.ownerId)?.name ?? "the new owner"}. They will see it in their leads.</Notice>
            ) : null}
            <div className="flex gap-2">
              <Button type="submit" size="sm" disabled={!assignChanged || saveAssign.isPending}><Check aria-hidden />{saveAssign.isPending ? "Saving…" : "Save"}</Button>
              <Button type="button" size="sm" variant="secondary" disabled={saveAssign.isPending} onClick={() => setAssign(null)}><X aria-hidden />Cancel</Button>
            </div>
          </form>
        ) : (
          <dl className="mt-2 flex flex-col gap-3">
            <InfoRow icon={Radar} label="Lead Source">{lead.source ? sourceLabel(lead.source) : <span className="font-normal text-muted-foreground">Not set</span>}</InfoRow>
            <InfoRow icon={Users} label="Owner">{lead.owner.name}</InfoRow>
          </dl>
        )}
      </div>
    </Card>
  );
}

/** Won or lost leads: the recorded deal value with its Edit (SPEC-0004-ADD-006). */
export function DealValueCard({ lead, entityId }: Props) {
  if (lead.status !== "won" && lead.status !== "lost") return null;
  return (
    <Card>
      <CardTitle icon={BadgeDollarSign}>Deal Value</CardTitle>
      <DealValueRow lead={lead} entityId={entityId} />
    </Card>
  );
}

export function FollowUpCard({ lead, entityId }: Props) {
  const refresh = useRefresh(lead.id);
  const [followUp, setFollowUp] = useState("");
  const save = useMutation({
    mutationFn: (clear: boolean) => setLeadFollowUp(entityId, lead.id, clear ? { clearNextFollowUp: true } : { nextFollowUpAt: new Date(followUp).toISOString(), followUpTimezone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
    onSuccess: () => { setFollowUp(""); notify.success("Follow-up saved"); refresh(); },
    onError: (e) => notify.error("Could not save follow-up", e instanceof Error ? e.message : undefined),
  });
  const overdue = lead.nextFollowUpAt ? new Date(lead.nextFollowUpAt).getTime() < Date.now() : false;
  if (isLeadClosed(lead.status)) {
    return (
      <Card>
        <CardTitle icon={CalendarClock}>Follow-up</CardTitle>
        <p className="mt-2 text-table text-muted-foreground">{lead.nextFollowUpAt ? `Was set for ${formatDateTime(lead.nextFollowUpAt)}. ` : ""}No follow-ups on a closed lead.</p>
      </Card>
    );
  }
  return (
    <Card>
      <CardTitle icon={CalendarClock}>Follow-up</CardTitle>
      <p className={`mt-2 text-table ${lead.nextFollowUpAt ? "font-medium" : "text-muted-foreground"} ${overdue ? "text-warning-foreground" : ""}`}>
        {lead.nextFollowUpAt ? `${overdue ? "Overdue: " : "Next: "}${formatDateTime(lead.nextFollowUpAt)}` : "No follow-up scheduled."}
      </p>
      <form className="mt-3 flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); if (followUp) save.mutate(false); }}>
        <Input aria-label="Follow-up date and time" type="datetime-local" value={followUp} onChange={(e) => setFollowUp(e.target.value)} />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" size="sm" variant="secondary" disabled={!followUp || save.isPending}><CalendarPlus aria-hidden />Schedule</Button>
          {lead.nextFollowUpAt ? <Button type="button" size="sm" variant="ghost" disabled={save.isPending} onClick={() => save.mutate(true)}><CalendarX aria-hidden />Clear</Button> : null}
        </div>
      </form>
    </Card>
  );
}

export function CompanyCard({ lead }: { lead: LeadWorkspace }) {
  const address = [lead.companyAddress, lead.city, lead.state, lead.country].map((x) => x?.trim()).filter(Boolean).join(", ");
  return (
    <Card>
      <CardTitle icon={Building2}>Company</CardTitle>
      {lead.company ? (
        <Link className="mt-2 block text-table font-medium text-link-foreground hover:underline" to={`/companies/${lead.company.id}`}>{lead.company.legalName}</Link>
      ) : null}
      <p className="mt-2 flex items-start gap-2 text-table"><MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />{address || <span className="text-muted-foreground">No address yet</span>}</p>
      <div className="mt-3"><Notice icon={Pencil}>Company details are edited on the company page.</Notice></div>
    </Card>
  );
}

/** Icon for an activity line: by type, and for notes by the text the system writes. */
function activityIcon(a: LeadActivity): LucideIcon {
  if (a.type === "status_change") return RefreshCw;
  if (a.type === "follow_up_change") return CalendarClock;
  if (a.type === "call") return Phone;
  if (a.type === "email") return Mail;
  if (a.type === "meeting") return Users;
  const s = a.summary;
  if (s.startsWith(DOCUMENT_UPLOAD_SUMMARY_PREFIX) || s.startsWith("Document") || s.startsWith("Quote document")) return Paperclip;
  if (s.startsWith("Requirement") || s.includes("Requirements:")) return ClipboardList;
  if (s.startsWith("Deal value")) return BadgeDollarSign;
  if (s.startsWith("Owner changed")) return UserRound;
  if (s.startsWith("Company changed")) return ArrowRightLeft;
  return StickyNote;
}

export function ActivityCard({ lead, entityId }: Props) {
  const refresh = useRefresh(lead.id);
  const [note, setNote] = useState("");
  const addNote = useMutation({
    mutationFn: () => addLeadActivity(entityId, lead.id, { type: "note", summary: note.trim() }),
    onSuccess: () => { setNote(""); refresh(); },
    onError: (e) => notify.error("Could not add note", e instanceof Error ? e.message : undefined),
  });
  return (
    <Card>
      <CardTitle icon={HistoryIcon}>Activity</CardTitle>
      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (note.trim()) addNote.mutate(); }}>
        <Input aria-label="Add note" placeholder="Write a note…" value={note} onChange={(e) => setNote(e.target.value)} />
        <Button type="submit" variant="secondary" disabled={!note.trim() || addNote.isPending}><MessageSquarePlus aria-hidden />Add</Button>
      </form>
      {lead.activities.length === 0 ? <p className="mt-3 text-table text-muted-foreground">No activity yet.</p> : (
        <ol className="mt-4 flex flex-col" aria-label="Lead activity">
          {lead.activities.map((a, i) => {
            const Icon = activityIcon(a);
            return (
              <li key={a.id} className="relative flex gap-3 pb-4 last:pb-0">
                {i < lead.activities.length - 1 ? <span className="absolute left-[15px] top-8 h-[calc(100%-2rem)] w-px bg-border" aria-hidden /> : null}
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border bg-background"><Icon className="size-4 text-brand-foreground" aria-hidden /></span>
                <div className="min-w-0 pt-1">
                  <p className="whitespace-pre-wrap break-words text-table">{a.summary}</p>
                  <p className="text-label text-muted-foreground">{a.creator?.name ? `${a.creator.name} · ` : ""}{formatDateTime(a.createdAt)}</p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}

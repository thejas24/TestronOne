/**
 * SPEC-0017-ADD-006: company page cards, view first. Each card shows the saved values as text
 * with icons; an Edit button turns it into the form (Save / Cancel). Every write still goes
 * through the same API calls, permission checks and version guard as before.
 */
import { useQuery } from "@tanstack/react-query";
import {
  Archive, Building2, FileBadge, Globe, GitMerge, Mail, MapPin, MoreHorizontal, Pencil, Phone, Plus, PlusCircle,
  RotateCcw, Tag, Trash2, Factory, UserPlus, Users, History as HistoryIcon, type LucideIcon,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { LEAD_STATUS_LABELS, REQUIREMENT_TYPE_LABELS, type LeadStatus } from "@testron/shared";
import { ApiError } from "@/api/errors";
import {
  addContact, addRegistration, fetchCompanyLeads, patchCompany, patchContact, patchRegistration, putAddress, removeRegistration,
  type CompanyDetail, type Registration,
} from "@/api/companies";
import { NEW_LEAD_PATH } from "@/app/nav-config";
import { AddressFields, type AddressValue } from "@/components/address-fields";
import { CountryField, Field, MasterField, useMasterLabel } from "@/components/company-fields";
import { ExpiryBadge, NumberDuplicates, RegistrationRowEditor, emptyRegistration, registrationsValid, useRegistrationTypes, type RegistrationDraft } from "@/components/registration-fields";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatDate, formatDateTime } from "@/lib/format-date";
import { LEAD_STATUS_TONE } from "@/lib/lead-status-tone";
import { CardTitle } from "./card-title";
import { useCompanyMutation } from "./use-company-mutation";

type CardProps = { c: CompanyDetail; entityId: number; readOnly: boolean };

function EditButton({ onClick, label }: { onClick: () => void; label: string }) {
  return <Button size="sm" variant="ghost" aria-label={label} onClick={onClick}><Pencil className="size-4" aria-hidden />Edit</Button>;
}

/** One label/value row with an icon; empty values show "—". */
function InfoRow({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  const empty = children === "" || children == null;
  return (
    <div className="flex min-w-0 items-start gap-2.5 py-1.5">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
      <div className="min-w-0">
        <dt className="text-label text-muted-foreground">{label}</dt>
        <dd className="break-words text-table">{empty ? <span className="text-muted-foreground">—</span> : children}</dd>
      </div>
    </div>
  );
}

function FormActions({ onCancel, pending, saveLabel }: { onCancel: () => void; pending: boolean; saveLabel: string }) {
  return (
    <div className="flex justify-end gap-2 sm:col-span-2">
      <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
      <Button type="submit" disabled={pending}>{pending ? "Saving…" : saveLabel}</Button>
    </div>
  );
}

export const websiteHref = (w: string) => (/^https?:\/\//i.test(w) ? w : `https://${w}`);

// Company Details ---------------------------------------------------------------------------------
export function DetailsCard({ c, entityId, readOnly }: CardProps) {
  const [editing, setEditing] = useState(false);
  const industry = useMasterLabel("industry");
  const classification = useMasterLabel("companyClassification");
  return (
    <Card>
      <CardTitle icon={Building2} action={!readOnly && !editing ? <EditButton label="Edit company details" onClick={() => setEditing(true)} /> : null}>Company Details</CardTitle>
      {editing ? <DetailsForm key={c.version} c={c} entityId={entityId} onDone={() => setEditing(false)} /> : (
        <dl className="mt-2 grid gap-x-4 sm:grid-cols-2">
          <InfoRow icon={Building2} label="Company Name">{c.legalName}</InfoRow>
          <InfoRow icon={Building2} label="Trading Name">{c.tradingName}</InfoRow>
          <InfoRow icon={MapPin} label="Country">{c.country}</InfoRow>
          <InfoRow icon={Factory} label="Industry">{industry(c.industry)}</InfoRow>
          <InfoRow icon={Tag} label="Classification">{classification(c.classification)}</InfoRow>
          <InfoRow icon={Globe} label="Website">{c.website ? <a className="text-link-foreground hover:underline" href={websiteHref(c.website)} target="_blank" rel="noreferrer">{c.website}</a> : ""}</InfoRow>
          <InfoRow icon={Phone} label="Phone">{c.phone ? <a className="text-link-foreground hover:underline" href={`tel:${c.phone.replace(/\s+/g, "")}`}>{c.phone}</a> : ""}</InfoRow>
          <InfoRow icon={Mail} label="Email">{c.email ? <a className="text-link-foreground hover:underline" href={`mailto:${c.email}`}>{c.email}</a> : ""}</InfoRow>
        </dl>
      )}
    </Card>
  );
}

function DetailsForm({ c, entityId, onDone }: { c: CompanyDetail; entityId: number; onDone: () => void }) {
  const [f, setF] = useState({ legalName: c.legalName, tradingName: c.tradingName, country: c.country, industry: c.industry, classification: c.classification, website: c.website, phone: c.phone, email: c.email });
  const [err, setErr] = useState<Record<string, string>>({});
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const save = useCompanyMutation(() => patchCompany(entityId, c.id, { expectedVersion: c.version, ...f }), onDone, "Company saved");
  return (
    <form aria-label="Edit company details" className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); setErr({}); save.mutate(undefined as never, { onError: (x) => { if (x instanceof ApiError && x.field) setErr({ [x.field]: x.message }); } }); }}>
      <Field label="Company Name" htmlFor="d-legal" error={err.legalName}><Input id="d-legal" value={f.legalName} onChange={(e) => set("legalName")(e.target.value)} /></Field>
      <Field label="Trading Name" htmlFor="d-trading"><Input id="d-trading" value={f.tradingName} onChange={(e) => set("tradingName")(e.target.value)} /></Field>
      <CountryField id="d-country" value={f.country} original={c.country} onChange={set("country")} />
      <Field label="Website" htmlFor="d-web"><Input id="d-web" value={f.website} onChange={(e) => set("website")(e.target.value)} /></Field>
      <MasterField id="d-industry" label="Industry" category="industry" value={f.industry} onChange={set("industry")} error={err.industry} />
      <MasterField id="d-class" label="Classification" category="companyClassification" value={f.classification} onChange={set("classification")} error={err.classification} />
      <Field label="Phone" htmlFor="d-phone"><Input id="d-phone" value={f.phone} onChange={(e) => set("phone")(e.target.value)} /></Field>
      <Field label="Email" htmlFor="d-email" error={err.email}><Input id="d-email" type="email" value={f.email} onChange={(e) => set("email")(e.target.value)} /></Field>
      <FormActions onCancel={onDone} pending={save.isPending} saveLabel="Save Details" />
    </form>
  );
}

// Business Address --------------------------------------------------------------------------------
export function AddressCard({ c, entityId, readOnly }: CardProps) {
  const [editing, setEditing] = useState(false);
  const a = c.address;
  const lines = a ? [a.line1, a.line2, [a.city, a.state, a.postalCode].filter(Boolean).join(", "), a.country].filter(Boolean) : [];
  return (
    <Card>
      <CardTitle icon={MapPin} action={!readOnly && !editing ? <EditButton label="Edit address" onClick={() => setEditing(true)} /> : null}>Business Address</CardTitle>
      {editing ? <AddressForm key={c.version} c={c} entityId={entityId} onDone={() => setEditing(false)} /> : lines.length === 0 ? (
        <p className="mt-2 text-table text-muted-foreground">No address yet.</p>
      ) : (
        <address className="mt-2 flex items-start gap-2.5 not-italic">
          <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="flex flex-col text-table">{lines.map((l, i) => <span key={i}>{l}</span>)}</span>
        </address>
      )}
    </Card>
  );
}

function AddressForm({ c, entityId, onDone }: { c: CompanyDetail; entityId: number; onDone: () => void }) {
  const a = c.address;
  const [f, setF] = useState<AddressValue>({ line1: a?.line1 ?? "", line2: a?.line2 ?? "", city: a?.city ?? "", state: a?.state ?? "", country: a?.country || c.country, postalCode: a?.postalCode ?? "" });
  const save = useCompanyMutation(() => putAddress(entityId, c.id, { expectedVersion: c.version, ...f }), onDone, "Address saved");
  return (
    <form aria-label="Edit address" className="mt-3 flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); save.mutate(undefined as never); }}>
      <AddressFields idPrefix="a" value={f} onChange={setF} originalCountry={a?.country ?? ""} />
      <FormActions onCancel={onDone} pending={save.isPending} saveLabel="Save Address" />
    </form>
  );
}

// Contacts ----------------------------------------------------------------------------------------
export function ContactsCard({ c, entityId, readOnly }: CardProps) {
  const [adding, setAdding] = useState(false);
  const update = useCompanyMutation((arg: { id: number; body: Record<string, unknown> }) => patchContact(entityId, c.id, arg.id, { expectedVersion: c.version, ...arg.body }));
  const active = c.contacts.filter((x) => x.active);
  return (
    <Card>
      <CardTitle icon={Users} action={!readOnly ? <Button size="sm" variant="ghost" onClick={() => setAdding(true)}><UserPlus className="size-4" aria-hidden />Add Contact</Button> : null}>Contacts</CardTitle>
      {active.length === 0 ? <p className="mt-2 text-table text-muted-foreground">No contacts yet.</p> : (
        <ul className="mt-2 divide-y divide-border" aria-label="Contacts">
          {active.map((p) => (
            <li key={p.id} className="flex items-start gap-3 py-2.5">
              <Avatar name={p.name} />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-table font-medium">{p.name}{p.isPrimary ? <StatusBadge tone="info">Primary</StatusBadge> : null}</p>
                {p.role ? <p className="text-label text-muted-foreground">{p.role}</p> : null}
                <p className="mt-0.5 flex flex-wrap gap-x-4 gap-y-0.5 text-label">
                  {p.email ? <a className="inline-flex min-w-0 items-center gap-1 break-all text-link-foreground hover:underline" href={`mailto:${p.email}`}><Mail className="size-3.5 shrink-0" aria-hidden />{p.email}</a> : null}
                  {p.phone ? <a className="inline-flex items-center gap-1 text-link-foreground hover:underline" href={`tel:${p.phone.replace(/\s+/g, "")}`}><Phone className="size-3.5" aria-hidden />{p.phone}</a> : null}
                </p>
              </div>
              {!readOnly ? (
                <DropdownMenu trigger={<span className="flex size-8 items-center justify-center rounded-md hover:bg-accent" aria-label={`Actions for ${p.name}`}><MoreHorizontal className="size-4" aria-hidden /></span>}>
                  {!p.isPrimary ? <DropdownMenuItem onSelect={() => update.mutate({ id: p.id, body: { isPrimary: true } })}>Make Primary</DropdownMenuItem> : null}
                  <DropdownMenuItem variant="destructive" onSelect={() => update.mutate({ id: p.id, body: { active: false } })}>Remove</DropdownMenuItem>
                </DropdownMenu>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {adding ? <AddContactDialog c={c} entityId={entityId} onClose={() => setAdding(false)} /> : null}
    </Card>
  );
}

function AddContactDialog({ c, entityId, onClose }: { c: CompanyDetail; entityId: number; onClose: () => void }) {
  const [n, setN] = useState({ name: "", role: "", email: "", phone: "" });
  const add = useCompanyMutation(() => addContact(entityId, c.id, { expectedVersion: c.version, ...n }), onClose, "Contact added");
  return (
    <Dialog open onClose={onClose} title="Add Contact" description={`A person at ${c.legalName}.`}>
      <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); if (n.name.trim()) add.mutate(undefined as never); }}>
        <Field label="Name" htmlFor="ct-name"><Input id="ct-name" required value={n.name} onChange={(e) => setN({ ...n, name: e.target.value })} /></Field>
        <Field label="Role" htmlFor="ct-role"><Input id="ct-role" value={n.role} onChange={(e) => setN({ ...n, role: e.target.value })} /></Field>
        <Field label="Email" htmlFor="ct-email"><Input id="ct-email" type="email" value={n.email} onChange={(e) => setN({ ...n, email: e.target.value })} /></Field>
        <Field label="Phone" htmlFor="ct-phone"><Input id="ct-phone" value={n.phone} onChange={(e) => setN({ ...n, phone: e.target.value })} /></Field>
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={!n.name.trim() || add.isPending}>{add.isPending ? "Saving…" : "Save Contact"}</Button>
        </div>
      </form>
    </Dialog>
  );
}

// Tax and Registration ----------------------------------------------------------------------------
/** SPEC-0017-ADD-004: tax and registration numbers (several, each with an optional expiry). */
export function RegistrationsCard({ c, entityId, readOnly }: CardProps) {
  const { label } = useRegistrationTypes(c.country);
  const [editing, setEditing] = useState<{ id?: number; draft: RegistrationDraft } | null>(null);
  const [removing, setRemoving] = useState<Registration | null>(null);
  const [err, setErr] = useState<string | undefined>();
  const close = () => { setEditing(null); setErr(undefined); };
  const save = useCompanyMutation(
    (arg: { id?: number; draft: RegistrationDraft }) => {
      const body = { expectedVersion: c.version, type: arg.draft.type, number: arg.draft.number, expiresAt: arg.draft.expiresAt || null };
      return arg.id ? patchRegistration(entityId, c.id, arg.id, body) : addRegistration(entityId, c.id, body);
    },
    close, "Number saved",
  );
  const remove = useCompanyMutation((reg: Registration) => removeRegistration(entityId, c.id, reg.id, { expectedVersion: c.version }), () => setRemoving(null), "Number removed");
  const valid = editing ? editing.draft.type !== "" && editing.draft.number.trim() !== "" && registrationsValid([editing.draft]) : false;
  return (
    <Card>
      <CardTitle icon={FileBadge} action={!readOnly && !editing ? <Button size="sm" variant="ghost" onClick={() => setEditing({ draft: emptyRegistration() })}><Plus className="size-4" aria-hidden />Add Number</Button> : null}>Tax and Registration</CardTitle>
      {c.registrations.length === 0 && !editing ? <p className="mt-2 text-table text-muted-foreground">No tax or registration numbers yet.</p> : null}
      {c.registrations.length > 0 ? (
        <ul className="mt-2 divide-y divide-border text-table" aria-label="Tax and registration numbers">
          {c.registrations.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
              <div className="min-w-0 flex-1">
                <p className="text-label text-muted-foreground">{label(r.type)}</p>
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-mono">{r.number}</span>
                  {r.expiresAt ? <span className="text-label text-muted-foreground">Expires {formatDate(`${r.expiresAt}T00:00:00`)}</span> : null}
                  <ExpiryBadge expiresAt={r.expiresAt} />
                </p>
              </div>
              {!readOnly ? (
                <span className="flex gap-0.5">
                  <Button size="sm" variant="ghost" aria-label={`Edit ${label(r.type)}`} title="Edit" onClick={() => { setErr(undefined); setEditing({ id: r.id, draft: { type: r.type, number: r.number, expiresAt: r.expiresAt ?? "" } }); }}><Pencil className="size-4" aria-hidden /></Button>
                  <Button size="sm" variant="ghost" aria-label={`Remove ${label(r.type)}`} title="Remove" onClick={() => setRemoving(r)}><Trash2 className="size-4" aria-hidden /></Button>
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {editing ? (
        <form
          className="mt-3 flex flex-col gap-3 rounded-md border border-border p-3"
          aria-label={editing.id ? "Edit number" : "Add number"}
          onSubmit={(e) => { e.preventDefault(); setErr(undefined); save.mutate(editing, { onError: (x) => { if (x instanceof ApiError && x.field) setErr(x.message); } }); }}
        >
          <RegistrationRowEditor idPrefix="r" value={editing.draft} onChange={(draft) => setEditing({ ...editing, draft })} country={c.country} error={err} />
          <NumberDuplicates entityId={entityId} numbers={[editing.draft.number]} excludeId={c.id} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={close}>Cancel</Button>
            <Button type="submit" size="sm" disabled={!valid || save.isPending}>{save.isPending ? "Saving…" : editing.id ? "Save Number" : "Add Number"}</Button>
          </div>
        </form>
      ) : null}
      {removing ? (
        <Dialog open onClose={() => setRemoving(null)} title="Remove Number" description={`Remove ${label(removing.type)} ${removing.number}? It stays in the company history.`}>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRemoving(null)}>Cancel</Button>
            <Button variant="destructive" disabled={remove.isPending} onClick={() => remove.mutate(removing)}>Remove</Button>
          </div>
        </Dialog>
      ) : null}
    </Card>
  );
}

// Leads tab ---------------------------------------------------------------------------------------
export function LeadsPanel({ c, entityId, archived }: { c: CompanyDetail; entityId: number; archived: boolean }) {
  const leads = useQuery({ queryKey: ["company-leads", c.id], queryFn: ({ signal }) => fetchCompanyLeads(entityId, c.id, signal) });
  const newLead = !archived ? <Button asChild size="sm"><Link to={`${NEW_LEAD_PATH}?companyId=${c.id}`}><Plus className="size-4" aria-hidden />New Lead</Link></Button> : null;
  return (
    <Card>
      <CardTitle icon={Users} action={leads.data?.leads.length ? newLead : null}>Leads Under This Company ({c.leadCount})</CardTitle>
      {leads.data && leads.data.leads.length > 0 ? (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left text-table">
            <thead className="text-label text-muted-foreground"><tr><th className="py-1.5 pr-3">Lead</th><th className="pr-3">Status</th><th className="pr-3">Requirements</th><th className="pr-3">Owner</th><th>Created</th></tr></thead>
            <tbody>{leads.data.leads.map((l) => (
              <tr key={l.id} className="border-t border-border/60">
                <td className="py-2 pr-3 font-mono text-label"><Link to={`/leads/${l.id}`} className="text-link-foreground hover:underline">{l.leadNumber}</Link></td>
                <td className="pr-3"><StatusBadge tone={LEAD_STATUS_TONE[l.status as LeadStatus] ?? "neutral"}>{LEAD_STATUS_LABELS[l.status as LeadStatus] ?? l.status}</StatusBadge></td>
                <td className="pr-3">{l.requirementTypes.length ? <span className="flex flex-wrap gap-1">{l.requirementTypes.map((t) => <StatusBadge key={t} tone="neutral">{REQUIREMENT_TYPE_LABELS[t]}</StatusBadge>)}</span> : <span className="text-muted-foreground">Not set</span>}</td>
                <td className="pr-3">{l.ownerName}</td>
                <td className="whitespace-nowrap">{formatDate(l.createdAt)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : leads.isLoading ? <p className="mt-2 text-table text-muted-foreground">Loading…</p> : (
        <div className="mt-3"><EmptyState icon={Users} title="No leads yet" description="No leads you can see under this company." action={newLead} /></div>
      )}
    </Card>
  );
}

// History tab -------------------------------------------------------------------------------------
/** Company history kinds, in words (SPEC-0017-ADD-004), each with an icon (ADD-006). Unknown kinds show as stored. */
export const HISTORY_KINDS: Record<string, { label: string; icon: LucideIcon }> = {
  create: { label: "Created", icon: PlusCircle },
  edit: { label: "Details Changed", icon: Pencil },
  address: { label: "Address Changed", icon: MapPin },
  contact: { label: "Contacts Changed", icon: Users },
  registration: { label: "Tax and Registration", icon: FileBadge },
  archive: { label: "Archived", icon: Archive },
  restore: { label: "Restored", icon: RotateCcw },
  merge_in: { label: "Merged In", icon: GitMerge },
  merge_out: { label: "Merged Out", icon: GitMerge },
};

export function HistoryPanel({ c }: { c: CompanyDetail }) {
  return (
    <Card>
      <CardTitle icon={HistoryIcon}>History</CardTitle>
      {c.audit.length === 0 ? <p className="mt-2 text-table text-muted-foreground">No changes recorded yet.</p> : (
        <ol className="mt-3 flex flex-col" aria-label="Company history">
          {c.audit.map((a, i) => {
            const kind = HISTORY_KINDS[a.editKind];
            const Icon = kind?.icon ?? Pencil;
            return (
              <li key={a.id} className="relative flex gap-3 pb-4 last:pb-0">
                {i < c.audit.length - 1 ? <span className="absolute left-[15px] top-8 h-[calc(100%-2rem)] w-px bg-border" aria-hidden /> : null}
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border bg-background"><Icon className="size-4 text-brand-foreground" aria-hidden /></span>
                <div className="pt-1">
                  <p className="text-table font-medium">{kind?.label ?? a.editKind}</p>
                  <p className="text-label text-muted-foreground">{formatDateTime(a.createdAt)}</p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}

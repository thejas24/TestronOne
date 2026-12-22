import { LEAD_STATUS_LABELS, REQUIREMENT_TYPE_LABELS, type LeadStatus } from "@testron/shared";
import { LEAD_STATUS_TONE } from "@/lib/lead-status-tone";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useParams } from "react-router";
import { ApiError } from "@/api/errors";
import {
  addContact, companyAction, fetchCompanies, fetchCompany, fetchCompanyLeads, patchCompany, patchContact, putAddress,
  type CompanyDetail,
} from "@/api/companies";
import { CountryField, Field, MasterField } from "@/components/company-fields";
import { Button } from "@/components/ui/button";
import { Card, CardHeading } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState, LoadingState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { PageHeading } from "@/components/ui/page-heading";
import { StatusBadge } from "@/components/ui/status-badge";
import { NEW_LEAD_PATH } from "@/app/nav-config";
import { fetchLeadOwners } from "@/api/leads";
import { useSession } from "@/context/session-context";
import { notify } from "@/lib/notify";

function useCompanyMutation<TArg>(fn: (arg: TArg) => Promise<{ company: CompanyDetail }>, onDone?: () => void, success?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: ({ company }) => {
      qc.setQueryData(["company", company.id], { company });
      void qc.invalidateQueries({ queryKey: ["companies"] });
      void qc.invalidateQueries({ queryKey: ["company-leads"] });
      if (success) notify.success(success);
      onDone?.();
    },
    onError: (e) => notify.error(e instanceof ApiError && e.status === 409 ? "Changed by someone else" : "Action failed", e instanceof Error ? e.message : undefined),
  });
}

export function CompanyDetailPage() {
  const id = Number(useParams().id);
  const { activeEntityId } = useSession();
  const detail = useQuery({
    queryKey: ["company", id], queryFn: ({ signal }) => fetchCompany(activeEntityId!, id, signal),
    enabled: activeEntityId !== undefined && Number.isInteger(id),
  });
  if (detail.isLoading) return <LoadingState label="Loading company…" />;
  if (detail.isError || !detail.data) {
    return <EmptyState title="Company not found" description="It may belong to another entity or no longer exist." action={<Link className="text-primary underline" to="/companies">Back to companies</Link>} />;
  }
  return <CompanyView company={detail.data.company} entityId={activeEntityId!} />;
}

function CompanyView({ company: c, entityId }: { company: CompanyDetail; entityId: number }) {
  const [dialog, setDialog] = useState<null | "archive" | "restore" | "merge">(null);
  const leads = useQuery({ queryKey: ["company-leads", c.id], queryFn: ({ signal }) => fetchCompanyLeads(entityId, c.id, signal) });
  const owners = useQuery({ queryKey: ["lead-owners", entityId], queryFn: ({ signal }) => fetchLeadOwners(entityId, signal), enabled: c.permissions.canChangeOwner && !c.archivedAt });
  const changeOwner = useCompanyMutation((ownerId: number) => patchCompany(entityId, c.id, { expectedVersion: c.version, ownerId }), undefined, "Owner changed");
  const archived = !!c.archivedAt;
  const readOnly = archived || !c.permissions.canEdit;
  return (
    <div className="flex flex-col gap-4">
      <PageHeading
        title={c.legalName}
        description={`${c.reference} · owner ${c.ownerName} · version ${c.version}`}
        actions={
          <div className="flex items-center gap-2">
            {archived ? <StatusBadge tone="neutral">Archived</StatusBadge> : <Button asChild><Link to={`${NEW_LEAD_PATH}?companyId=${c.id}`}>New lead</Link></Button>}
            {c.permissions.canArchive && !archived ? <Button variant="secondary" onClick={() => setDialog("archive")}>Archive</Button> : null}
            {c.permissions.canArchive && archived ? <Button variant="secondary" onClick={() => setDialog("restore")}>Restore</Button> : null}
            {c.permissions.canMerge && !archived ? <Button variant="secondary" onClick={() => setDialog("merge")}>Merge into…</Button> : null}
          </div>
        }
      />
      {c.permissions.canChangeOwner && !archived ? (
        <label className="flex items-center gap-2 text-table">Owner
          <select aria-label="Company owner" className="h-9 rounded-md border border-input bg-background px-2" value={c.ownerId} disabled={changeOwner.isPending} onChange={(e) => changeOwner.mutate(Number(e.target.value))}>
            {!(owners.data?.owners ?? []).some((o) => o.id === c.ownerId) ? <option value={c.ownerId}>{c.ownerName}</option> : null}
            {(owners.data?.owners ?? []).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </label>
      ) : null}
      {archived ? <p className="text-table text-muted-foreground">Archived: {c.archiveReason}. An archived company is read-only and cannot receive new leads.</p> : null}
      {!archived && !c.permissions.canEdit ? <p className="text-table text-muted-foreground">You can view this company. Only its owner or an Admin can edit it.</p> : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <CoreCard key={`core-${c.version}`} c={c} entityId={entityId} readOnly={readOnly} />
        <div className="flex flex-col gap-4">
          <AddressCard key={`addr-${c.version}`} c={c} entityId={entityId} readOnly={readOnly} />
          <ContactsCard c={c} entityId={entityId} readOnly={readOnly} />
        </div>
      </div>

      <Card>
        <CardHeading>Leads under this company ({c.leadCount})</CardHeading>
        {leads.data && leads.data.leads.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="mt-2 w-full text-left text-table">
              <thead className="text-label text-muted-foreground"><tr><th className="py-1">Lead</th><th>Status</th><th>Requirements</th><th>Owner</th><th>Created</th></tr></thead>
              <tbody>{leads.data.leads.map((l) => (
                <tr key={l.id} className="border-t border-border/60"><td className="py-1 font-mono text-label"><Link to={`/leads/${l.id}`} className="text-link-foreground hover:underline">{l.leadNumber}</Link></td><td><StatusBadge tone={LEAD_STATUS_TONE[l.status as LeadStatus] ?? "neutral"}>{LEAD_STATUS_LABELS[l.status as LeadStatus] ?? l.status}</StatusBadge></td><td>{l.requirementTypes.length ? <span className="flex flex-wrap gap-1">{l.requirementTypes.map((t) => <StatusBadge key={t} tone="neutral">{REQUIREMENT_TYPE_LABELS[t]}</StatusBadge>)}</span> : <span className="text-muted-foreground">Not set</span>}</td><td>{l.ownerName}</td><td>{new Date(l.createdAt).toLocaleDateString()}</td></tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p className="mt-2 text-table text-muted-foreground">{leads.isLoading ? "Loading…" : "No leads you can see under this company."}</p>}
      </Card>

      <Card>
        <CardHeading>History</CardHeading>
        <ul className="mt-2 flex flex-col gap-1 text-table">
          {c.audit.map((a) => <li key={a.id}><span className="font-medium">{a.editKind}</span> · {new Date(a.createdAt).toLocaleString()}</li>)}
        </ul>
      </Card>

      {dialog === "archive" ? <StateDialog c={c} entityId={entityId} action="archive" onClose={() => setDialog(null)} /> : null}
      {dialog === "restore" ? <StateDialog c={c} entityId={entityId} action="restore" onClose={() => setDialog(null)} /> : null}
      {dialog === "merge" ? <MergeDialog c={c} entityId={entityId} onClose={() => setDialog(null)} /> : null}
    </div>
  );
}

function CoreCard({ c, entityId, readOnly }: { c: CompanyDetail; entityId: number; readOnly: boolean }) {
  const [f, setF] = useState({ legalName: c.legalName, tradingName: c.tradingName, country: c.country, industry: c.industry, classification: c.classification, website: c.website, phone: c.phone, email: c.email });
  const [err, setErr] = useState<Record<string, string>>({});
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const save = useCompanyMutation(() => patchCompany(entityId, c.id, { expectedVersion: c.version, ...f }), undefined, "Company saved");
  return (
    <Card>
      <CardHeading>Company details</CardHeading>
      <form className="mt-2 grid grid-cols-2 gap-3" onSubmit={(e) => { e.preventDefault(); setErr({}); save.mutate(undefined as never, { onError: (x) => { if (x instanceof ApiError && x.field) setErr({ [x.field]: x.message }); } }); }}>
        <Field label="Legal name" htmlFor="d-legal" error={err.legalName}><Input id="d-legal" disabled={readOnly} value={f.legalName} onChange={(e) => set("legalName")(e.target.value)} /></Field>
        <Field label="Trading name" htmlFor="d-trading"><Input id="d-trading" disabled={readOnly} value={f.tradingName} onChange={(e) => set("tradingName")(e.target.value)} /></Field>
        <CountryField id="d-country" disabled={readOnly} value={f.country} original={c.country} onChange={set("country")} />
        <Field label="Website" htmlFor="d-web"><Input id="d-web" disabled={readOnly} value={f.website} onChange={(e) => set("website")(e.target.value)} /></Field>
        <MasterField id="d-industry" label="Industry" category="industry" value={f.industry} onChange={set("industry")} error={err.industry} disabled={readOnly} />
        <MasterField id="d-class" label="Classification" category="companyClassification" value={f.classification} onChange={set("classification")} error={err.classification} disabled={readOnly} />
        <Field label="Phone" htmlFor="d-phone"><Input id="d-phone" disabled={readOnly} value={f.phone} onChange={(e) => set("phone")(e.target.value)} /></Field>
        <Field label="Email" htmlFor="d-email" error={err.email}><Input id="d-email" type="email" disabled={readOnly} value={f.email} onChange={(e) => set("email")(e.target.value)} /></Field>
        {!readOnly ? <div className="col-span-2 flex justify-end"><Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save"}</Button></div> : null}
      </form>
    </Card>
  );
}

function AddressCard({ c, entityId, readOnly }: { c: CompanyDetail; entityId: number; readOnly: boolean }) {
  const a = c.address;
  const [f, setF] = useState({ line1: a?.line1 ?? "", line2: a?.line2 ?? "", city: a?.city ?? "", state: a?.state ?? "", country: a?.country ?? "", postalCode: a?.postalCode ?? "" });
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const save = useCompanyMutation(() => putAddress(entityId, c.id, { expectedVersion: c.version, ...f }), undefined, "Address saved");
  return (
    <Card>
      <CardHeading>Business address</CardHeading>
      <form className="mt-2 grid grid-cols-2 gap-3" onSubmit={(e) => { e.preventDefault(); save.mutate(undefined as never); }}>
        <Field label="Address line 1" htmlFor="a-1"><Input id="a-1" disabled={readOnly} value={f.line1} onChange={(e) => set("line1")(e.target.value)} /></Field>
        <Field label="Address line 2" htmlFor="a-2"><Input id="a-2" disabled={readOnly} value={f.line2} onChange={(e) => set("line2")(e.target.value)} /></Field>
        <Field label="City" htmlFor="a-city"><Input id="a-city" disabled={readOnly} value={f.city} onChange={(e) => set("city")(e.target.value)} /></Field>
        <Field label="State" htmlFor="a-state"><Input id="a-state" disabled={readOnly} value={f.state} onChange={(e) => set("state")(e.target.value)} /></Field>
        <Field label="Country" htmlFor="a-country"><Input id="a-country" disabled={readOnly} value={f.country} onChange={(e) => set("country")(e.target.value)} /></Field>
        <Field label="Postal code" htmlFor="a-postal"><Input id="a-postal" disabled={readOnly} value={f.postalCode} onChange={(e) => set("postalCode")(e.target.value)} /></Field>
        {!readOnly ? <div className="col-span-2 flex justify-end"><Button type="submit" variant="secondary" disabled={save.isPending}>Save address</Button></div> : null}
      </form>
    </Card>
  );
}

function ContactsCard({ c, entityId, readOnly }: { c: CompanyDetail; entityId: number; readOnly: boolean }) {
  const [n, setN] = useState({ name: "", email: "", phone: "", role: "" });
  const add = useCompanyMutation(() => addContact(entityId, c.id, { expectedVersion: c.version, ...n }), () => setN({ name: "", email: "", phone: "", role: "" }), "Contact added");
  const update = useCompanyMutation((arg: { id: number; body: Record<string, unknown> }) => patchContact(entityId, c.id, arg.id, { expectedVersion: c.version, ...arg.body }));
  const active = c.contacts.filter((x) => x.active);
  return (
    <Card>
      <CardHeading>Contacts</CardHeading>
      {active.length === 0 ? <p className="mt-2 text-table text-muted-foreground">No contacts yet.</p> : (
        <ul className="mt-2 flex flex-col gap-1 text-table">
          {active.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-2">
              <span>{p.name}{p.role ? ` · ${p.role}` : ""}{p.email ? ` · ${p.email}` : ""}{p.phone ? ` · ${p.phone}` : ""} {p.isPrimary ? <StatusBadge tone="info">Primary</StatusBadge> : null}</span>
              {!readOnly ? (
                <span className="flex gap-1">
                  {!p.isPrimary ? <Button size="sm" variant="ghost" onClick={() => update.mutate({ id: p.id, body: { isPrimary: true } })}>Make primary</Button> : null}
                  <Button size="sm" variant="ghost" onClick={() => update.mutate({ id: p.id, body: { active: false } })}>Remove</Button>
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {!readOnly ? (
        <form className="mt-3 grid grid-cols-2 gap-2" onSubmit={(e) => { e.preventDefault(); if (n.name.trim()) add.mutate(undefined as never); }}>
          <Input aria-label="Contact name" placeholder="Name" value={n.name} onChange={(e) => setN({ ...n, name: e.target.value })} />
          <Input aria-label="Contact role" placeholder="Role" value={n.role} onChange={(e) => setN({ ...n, role: e.target.value })} />
          <Input aria-label="Contact email" placeholder="Email" type="email" value={n.email} onChange={(e) => setN({ ...n, email: e.target.value })} />
          <Input aria-label="Contact phone" placeholder="Phone" value={n.phone} onChange={(e) => setN({ ...n, phone: e.target.value })} />
          <div className="col-span-2 flex justify-end"><Button type="submit" variant="secondary" size="sm" disabled={add.isPending}>Add contact</Button></div>
        </form>
      ) : null}
    </Card>
  );
}

function StateDialog({ c, entityId, action, onClose }: { c: CompanyDetail; entityId: number; action: "archive" | "restore"; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const run = useCompanyMutation(() => companyAction(entityId, c.id, action, { expectedVersion: c.version, reason: reason || undefined }), onClose, action === "archive" ? "Company archived" : "Company restored");
  const need = action === "archive";
  return (
    <Dialog open onClose={onClose} title={action === "archive" ? "Archive company" : "Restore company"} description={action === "archive" ? "History is kept. An archived company cannot receive new leads. Its existing leads are not changed." : "The company becomes editable and selectable again."}>
      <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); run.mutate(undefined as never); }}>
        <Field label={need ? "Reason (required)" : "Reason (optional)"} htmlFor="s-reason"><Input id="s-reason" required={need} minLength={need ? 3 : undefined} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" variant={need ? "destructive" : "primary"} disabled={run.isPending}>{need ? "Archive" : "Restore"}</Button></div>
      </form>
    </Dialog>
  );
}

function MergeDialog({ c, entityId, onClose }: { c: CompanyDetail; entityId: number; onClose: () => void }) {
  const [term, setTerm] = useState("");
  const [target, setTarget] = useState<{ id: number; legalName: string; reference: string } | null>(null);
  const [reason, setReason] = useState("");
  const [confirm, setConfirm] = useState(false);
  const found = useQuery({ queryKey: ["merge-search", entityId, term], queryFn: ({ signal }) => fetchCompanies(entityId, { q: term }, signal), enabled: term.trim().length >= 2 });
  const run = useCompanyMutation(
    () => companyAction(entityId, c.id, "merge", { expectedVersion: c.version, targetCompanyId: target!.id, reason, confirm: true }),
    onClose, "Companies merged",
  );
  return (
    <Dialog open onClose={onClose} title={`Merge ${c.legalName} into another company`} description="All leads and enquiries move to the surviving company and this company is archived. This cannot be undone automatically.">
      <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); if (target && confirm) run.mutate(undefined as never); }}>
        <Field label="Surviving company" htmlFor="m-search"><Input id="m-search" placeholder="Search by name or reference" value={term} onChange={(e) => { setTerm(e.target.value); setTarget(null); }} /></Field>
        {!target && found.data ? (
          <ul className="max-h-40 overflow-auto text-table">
            {found.data.items.filter((x) => x.id !== c.id).map((x) => <li key={x.id}><button type="button" className="w-full py-1 text-left hover:bg-accent" onClick={() => setTarget(x)}>{x.legalName} ({x.reference})</button></li>)}
          </ul>
        ) : null}
        {target ? <p className="text-table">Surviving company: <strong>{target.legalName}</strong> ({target.reference})</p> : null}
        <Field label="Reason (required)" htmlFor="m-reason"><Input id="m-reason" required minLength={3} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        <label className="flex items-start gap-2 text-table"><input type="checkbox" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} />I understand that this moves the leads and archives {c.legalName}.</label>
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" variant="destructive" disabled={!target || !confirm || run.isPending}>Merge</Button></div>
      </form>
    </Dialog>
  );
}

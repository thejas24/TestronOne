import { useQuery } from "@tanstack/react-query";
import { Archive, Building2, Check, ChevronDown, Factory, GitMerge, Globe, History as HistoryIcon, LayoutGrid, Lock, Mail, MapPin, MoreHorizontal, Pencil, Phone, Plus, RotateCcw, Tag, UserRound, Users, X } from "lucide-react";
import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { companyAction, fetchCompanies, fetchCompany, fetchCompanyBusiness, patchCompany, type CompanyDetail } from "@/api/companies";
import { fetchLeadOwners } from "@/api/leads";
import { NEW_LEAD_PATH } from "@/app/nav-config";
import { BusinessCard } from "@/components/company/business-card";
import { AddressCard, ContactsCard, DetailsCard, HistoryPanel, LeadsPanel, RegistrationsCard, websiteHref } from "@/components/company/company-cards";
import { useCompanyMutation } from "@/components/company/use-company-mutation";
import { Field, selectClass, useMasterLabel } from "@/components/company-fields";
import { Chip, Notice } from "@/components/page-chips";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { EmptyState, LoadingState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import { usePermissions } from "@/context/use-permissions";
import { useSession } from "@/context/session-context";
import { cn } from "@/lib/cn";

export function CompanyDetailPage() {
  const id = Number(useParams().id);
  const { activeEntityId } = useSession();
  const detail = useQuery({
    queryKey: ["company", id], queryFn: ({ signal }) => fetchCompany(activeEntityId!, id, signal),
    enabled: activeEntityId !== undefined && Number.isInteger(id),
  });
  if (detail.isLoading) return <LoadingState label="Loading company…" />;
  if (detail.isError || !detail.data) {
    return <EmptyState title="Company not found" description="It may belong to another entity or no longer exist." action={<Link className="text-brand-foreground underline" to="/companies">Back to Companies</Link>} />;
  }
  return <CompanyView company={detail.data.company} entityId={activeEntityId!} />;
}

const TABS = [
  { id: "overview", label: "Overview", icon: LayoutGrid },
  { id: "leads", label: "Leads", icon: Users },
  { id: "history", label: "History", icon: HistoryIcon },
] as const;
type TabId = (typeof TABS)[number]["id"];
const isTab = (v: string | null): v is TabId => TABS.some((t) => t.id === v);

/** SPEC-0017 SCR-002, redesigned by SPEC-0017-ADD-006: summary header, then Overview / Leads / History tabs (tab kept in ?tab=). */
function CompanyView({ company: c, entityId }: { company: CompanyDetail; entityId: number }) {
  const [dialog, setDialog] = useState<null | "archive" | "restore" | "merge">(null);
  const [params, setParams] = useSearchParams();
  const raw = params.get("tab");
  const tab: TabId = isTab(raw) ? raw : "overview";
  const setTab = (next: TabId) => setParams((p) => { const n = new URLSearchParams(p); if (next === "overview") n.delete("tab"); else n.set("tab", next); return n; }, { replace: true });
  const canOpenLeads = usePermissions().hasModule("leads");
  // Owner request 2026-12-23: the Leads tab shows how many leads are open (only the leads this user may see), from the Business With Us figures.
  const business = useQuery({ queryKey: ["company-business", c.id], queryFn: ({ signal }) => fetchCompanyBusiness(entityId, c.id, signal) });
  const openLeads = typeof business.data?.open === "number" ? business.data.open : null;
  const archived = !!c.archivedAt;
  const readOnly = archived || !c.permissions.canEdit;
  return (
    <div className="flex flex-col gap-4">
      <CompanyHeader c={c} entityId={entityId} onAction={setDialog} />
      {archived ? <Notice icon={Archive}>Archived: {c.archiveReason}. An archived company is read-only and cannot receive new leads.</Notice> : null}
      {!archived && !c.permissions.canEdit ? <Notice icon={Lock}>You can view this company. Only its owner or an Admin can edit it.</Notice> : null}

      <div role="tablist" aria-label="Company sections" className="flex gap-1 overflow-x-auto border-b border-border">
        {TABS.map((t) => (
          <button
            key={t.id} type="button" role="tab" id={`tab-${t.id}`} aria-selected={tab === t.id} aria-controls={`panel-${t.id}`}
            onClick={() => setTab(t.id)}
            className={cn(
              "-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-2 text-table font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              tab === t.id ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            <t.icon className="size-4" aria-hidden />{t.label}{t.id === "leads" && openLeads !== null ? <span className="rounded-full bg-accent px-1.5 text-label" title="Open leads">{openLeads} open</span> : null}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="flex flex-col gap-4">
        {tab === "overview" ? (
          <>
            <BusinessCard entityId={entityId} companyId={c.id} canOpenLeads={canOpenLeads} />
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="flex min-w-0 flex-col gap-4">
                <DetailsCard c={c} entityId={entityId} readOnly={readOnly} />
                <RegistrationsCard c={c} entityId={entityId} readOnly={readOnly} />
              </div>
              <div className="flex min-w-0 flex-col gap-4">
                <AddressCard c={c} entityId={entityId} readOnly={readOnly} />
                <ContactsCard c={c} entityId={entityId} readOnly={readOnly} />
              </div>
            </div>
          </>
        ) : null}
        {tab === "leads" ? <LeadsPanel c={c} entityId={entityId} archived={archived} /> : null}
        {tab === "history" ? <HistoryPanel c={c} /> : null}
      </div>

      {dialog === "archive" ? <StateDialog c={c} entityId={entityId} action="archive" onClose={() => setDialog(null)} /> : null}
      {dialog === "restore" ? <StateDialog c={c} entityId={entityId} action="restore" onClose={() => setDialog(null)} /> : null}
      {dialog === "merge" ? <MergeDialog c={c} entityId={entityId} onClose={() => setDialog(null)} /> : null}
    </div>
  );
}

/** SPEC-0017-ADD-006 header: name, reference and badges; icon chips; New Lead and a More menu (Archive / Restore / Merge). */
function CompanyHeader({ c, entityId, onAction }: { c: CompanyDetail; entityId: number; onAction: (a: "archive" | "restore" | "merge") => void }) {
  const archived = !!c.archivedAt;
  const industry = useMasterLabel("industry");
  const classification = useMasterLabel("companyClassification");
  const canChangeOwner = c.permissions.canChangeOwner && !archived;
  const [changingOwner, setChangingOwner] = useState(false);
  const city = c.address?.city;
  const menu = [
    c.permissions.canArchive && !archived ? { key: "archive", label: "Archive", icon: Archive, run: () => onAction("archive") } : null,
    c.permissions.canArchive && archived ? { key: "restore", label: "Restore", icon: RotateCcw, run: () => onAction("restore") } : null,
    c.permissions.canMerge && !archived ? { key: "merge", label: "Merge Into…", icon: GitMerge, run: () => onAction("merge") } : null,
  ].filter((x): x is NonNullable<typeof x> => x !== null);
  return (
    <header className="flex flex-col gap-3 border-b border-border pb-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-brand-foreground"><Building2 className="size-6" aria-hidden /></span>
          <div className="min-w-0">
            <h1 className="break-words text-lg font-semibold text-foreground">{c.legalName}</h1>
            <p className="mt-0.5 flex flex-wrap items-center gap-2 text-label text-muted-foreground">
              <span className="font-mono">{c.reference}</span>
              {c.tradingName ? <span>Trading as {c.tradingName}</span> : null}
              {c.classification ? <StatusBadge tone="info">{classification(c.classification)}</StatusBadge> : null}
              {archived ? <StatusBadge tone="neutral">Archived</StatusBadge> : null}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {!archived ? <Button asChild><Link to={`${NEW_LEAD_PATH}?companyId=${c.id}`}><Plus className="size-4" aria-hidden />New Lead</Link></Button> : null}
          {menu.length > 0 ? (
            <DropdownMenu trigger={<span className="flex h-9 items-center gap-1.5 rounded-md bg-secondary px-3 text-table font-medium text-secondary-foreground hover:bg-secondary/80"><MoreHorizontal className="size-4" aria-hidden />More<ChevronDown className="size-3.5" aria-hidden /></span>}>
              {menu.map((m) => <DropdownMenuItem key={m.key} onSelect={m.run}><m.icon className="size-4" aria-hidden />{m.label}</DropdownMenuItem>)}
            </DropdownMenu>
          ) : null}
        </div>
      </div>
      <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-table" aria-label="Company summary">
        <Chip icon={MapPin} label="Location">{[city, c.country].filter(Boolean).join(", ") || "—"}</Chip>
        {c.industry ? <Chip icon={Factory} label="Industry">{industry(c.industry)}</Chip> : null}
        {!c.classification ? <Chip icon={Tag} label="Classification">Not classified</Chip> : null}
        <li className="flex items-center gap-1.5">
          <UserRound className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span><span className="sr-only">Owner: </span>{c.ownerName}</span>
          {canChangeOwner ? <Button type="button" size="sm" variant="ghost" className="h-7 px-2" aria-label="Change company owner" onClick={() => setChangingOwner(true)}><Pencil aria-hidden />Change</Button> : null}
        </li>
        {c.email ? <Chip icon={Mail} label="Email"><a className="text-link-foreground hover:underline" href={`mailto:${c.email}`}>{c.email}</a></Chip> : null}
        {c.phone ? <Chip icon={Phone} label="Phone"><a className="text-link-foreground hover:underline" href={`tel:${c.phone.replace(/\s+/g, "")}`}>{c.phone}</a></Chip> : null}
        {c.website ? <Chip icon={Globe} label="Website"><a className="text-link-foreground hover:underline" href={websiteHref(c.website)} target="_blank" rel="noreferrer">{c.website}</a></Chip> : null}
      </ul>
      {changingOwner ? <OwnerDialog c={c} entityId={entityId} onClose={() => setChangingOwner(false)} /> : null}
    </header>
  );
}

/** Walk-through fix (CHG-000058): the owner is chosen in a dialog and saved only on Save, instead of on dropdown change. */
function OwnerDialog({ c, entityId, onClose }: { c: CompanyDetail; entityId: number; onClose: () => void }) {
  const [ownerId, setOwnerId] = useState(String(c.ownerId));
  const owners = useQuery({ queryKey: ["lead-owners", entityId], queryFn: ({ signal }) => fetchLeadOwners(entityId, signal) });
  const save = useCompanyMutation(() => patchCompany(entityId, c.id, { expectedVersion: c.version, ownerId: Number(ownerId) }), onClose, "Owner changed");
  const list = owners.data?.owners ?? [];
  const changed = ownerId !== String(c.ownerId);
  const chosen = list.find((o) => String(o.id) === ownerId)?.name;
  return (
    <Dialog open onClose={onClose} title="Change Owner" description={`Choose who owns ${c.legalName}.`}>
      <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); if (changed) save.mutate(undefined as never); }}>
        <Field label="Owner" htmlFor="co-owner">
          <select id="co-owner" className={selectClass} value={ownerId} disabled={owners.isLoading} onChange={(e) => setOwnerId(e.target.value)}>
            {!list.some((o) => o.id === c.ownerId) ? <option value={c.ownerId}>{c.ownerName}</option> : null}
            {list.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </Field>
        {changed && chosen ? <Notice icon={UserRound}>{chosen} becomes the owner and can edit this company. Its leads keep their own owners.</Notice> : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}><X aria-hidden />Cancel</Button>
          <Button type="submit" disabled={!changed || save.isPending}><Check aria-hidden />{save.isPending ? "Saving…" : "Save"}</Button>
        </div>
      </form>
    </Dialog>
  );
}

function StateDialog({ c, entityId, action, onClose }: { c: CompanyDetail; entityId: number; action: "archive" | "restore"; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const run = useCompanyMutation(() => companyAction(entityId, c.id, action, { expectedVersion: c.version, reason: reason || undefined }), onClose, action === "archive" ? "Company archived" : "Company restored");
  const need = action === "archive";
  return (
    <Dialog open onClose={onClose} title={action === "archive" ? "Archive Company" : "Restore Company"} description={action === "archive" ? "History is kept. An archived company cannot receive new leads. Its existing leads are not changed." : "The company becomes editable and selectable again."}>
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
        <Field label="Surviving Company" htmlFor="m-search"><Input id="m-search" placeholder="Search by name or reference" value={term} onChange={(e) => { setTerm(e.target.value); setTarget(null); }} /></Field>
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

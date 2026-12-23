import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Plus, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { ApiError } from "@/api/errors";
import { createCompany, fetchCompanies, fetchDuplicates } from "@/api/companies";
import { CountryField, Field, MasterField } from "@/components/company-fields";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState, LoadingState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { PageHeading } from "@/components/ui/page-heading";
import { StatusBadge } from "@/components/ui/status-badge";
import { RecordCard, RecordCardList } from "@/components/ui/record-card";
import { useNarrowScreen } from "@/hooks/use-narrow-screen";
import { useSession } from "@/context/session-context";
import { notify } from "@/lib/notify";

function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

export function CompaniesPage() {
  const { activeEntityId } = useSession();
  const [search, setSearch] = useState("");
  const narrow = useNarrowScreen();
  const [archived, setArchived] = useState(false);
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const term = useDebounced(search);
  const list = useQuery({
    queryKey: ["companies", activeEntityId, term, archived, page],
    queryFn: ({ signal }) => fetchCompanies(activeEntityId!, { q: term, archived, page }, signal),
    enabled: activeEntityId !== undefined,
  });
  const pages = list.data ? Math.max(Math.ceil(list.data.total / list.data.pageSize), 1) : 1;

  return (
    <div className="flex flex-col gap-4">
      <PageHeading
        title="Companies"
        description="Customer companies in the active entity. Every lead belongs to one company."
        actions={<Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" aria-hidden="true" />New company</Button>}
      />
      <div className="flex flex-wrap items-end gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <Input aria-label="Search companies" placeholder="Name or reference" className="pl-8" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <label className="flex items-center gap-2 text-table">
          <input type="checkbox" checked={archived} onChange={(e) => { setArchived(e.target.checked); setPage(1); }} />
          Show archived
        </label>
      </div>

      {list.isLoading ? <LoadingState label="Loading companies…" /> : null}
      {list.isError ? <p role="alert" className="text-danger-foreground">Could not load companies. {list.error instanceof ApiError ? list.error.message : ""}</p> : null}
      {list.data && list.data.items.length === 0 ? (
        <EmptyState icon={Building2} title={archived ? "No archived companies" : "No companies yet"} description={term ? "Nothing matches your search." : "Create the first company to start adding leads."} />
      ) : null}
      {list.data && list.data.items.length > 0 ? (
        <>
          {narrow ? (
            <RecordCardList label="Companies">
              {list.data.items.map((c) => (
                <RecordCard
                  key={c.id}
                  title={<Link className="font-medium text-primary hover:underline" to={`/companies/${c.id}`}>{c.legalName}</Link>}
                  badge={c.archivedAt ? <StatusBadge tone="neutral">Archived</StatusBadge> : null}
                  fields={[["Reference", <span className="font-mono text-label">{c.reference}</span>], ["Trading name", c.tradingName], ["Country", c.country], ["Industry", c.industry || "—"], ["Owner", c.ownerName]]}
                />
              ))}
            </RecordCardList>
          ) : (
          <table className="w-full text-left text-table">
            <thead className="border-b border-border text-label text-muted-foreground">
              <tr><th className="py-2 pr-3">Reference</th><th className="pr-3">Company</th><th className="pr-3">Country</th><th className="pr-3">Industry</th><th className="pr-3">Owner</th><th /></tr>
            </thead>
            <tbody>
              {list.data.items.map((c) => (
                <tr key={c.id} className="border-b border-border/60">
                  <td className="py-2 pr-3 font-mono text-label">{c.reference}</td>
                  <td className="pr-3"><Link className="font-medium text-primary hover:underline" to={`/companies/${c.id}`}>{c.legalName}</Link>{c.tradingName ? <span className="ml-2 text-muted-foreground">{c.tradingName}</span> : null}</td>
                  <td className="pr-3">{c.country}</td><td className="pr-3">{c.industry || "—"}</td><td className="pr-3">{c.ownerName}</td>
                  <td>{c.archivedAt ? <StatusBadge tone="neutral">Archived</StatusBadge> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
          )}
          <div className="flex flex-wrap items-center gap-3 text-table">
            <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
            <span>Page {page} of {pages} · {list.data.total} companies</span>
            <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
          </div>
        </>
      ) : null}
      {creating ? <CreateCompanyDialog onClose={() => setCreating(false)} /> : null}
    </div>
  );
}

/**
 * Shared by the Companies list and the new-lead company picker. `onCreated` replaces the default
 * redirect to the company page. `forLead` (new-lead page): the address is required, because a lead
 * copies it and cannot be created without line 1, city and state (review 2026-12-23).
 */
export function CreateCompanyDialog({ onClose, onCreated, initial, forLead = false }: { onClose: () => void; onCreated?: (company: { id: number; reference: string; legalName: string }) => void; initial?: Partial<{ legalName: string; country: string; website: string; phone: string; email: string }>; forLead?: boolean }) {
  const { activeEntityId } = useSession();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [f, setF] = useState({ legalName: initial?.legalName ?? "", country: initial?.country ?? "", tradingName: "", industry: "", classification: "prospect", website: initial?.website ?? "", phone: initial?.phone ?? "", email: initial?.email ?? "" });
  const [addr, setAddr] = useState({ line1: "", line2: "", city: "", state: "", postalCode: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const setA = (k: keyof typeof addr) => (v: string) => setAddr((p) => ({ ...p, [k]: v }));
  const hasAddress = Object.values(addr).some((v) => v.trim() !== "");
  const name = useDebounced(f.legalName, 400);
  const country = useDebounced(f.country, 400);
  const dup = useQuery({
    queryKey: ["company-duplicates", activeEntityId, name, country, f.website],
    queryFn: ({ signal }) => fetchDuplicates(activeEntityId!, { legalName: name, country, website: f.website }, signal),
    enabled: activeEntityId !== undefined && name.trim().length >= 3,
  });
  const create = useMutation({
    mutationFn: () => createCompany(activeEntityId!, hasAddress ? { ...f, address: { ...addr, country: f.country } } : f),
    onSuccess: ({ company }) => { void qc.invalidateQueries({ queryKey: ["companies"] }); notify.success("Company created", company.reference); onClose(); if (onCreated) onCreated(company); else navigate(`/companies/${company.id}`); },
    onError: (e) => { if (e instanceof ApiError && e.field) setErrors({ [e.field]: e.message }); else notify.error("Could not create company", e instanceof Error ? e.message : undefined); },
  });
  const matches = dup.data?.matches ?? [];

  return (
    <Dialog
      open
      onClose={onClose}
      title="New company"
      description={forLead ? "Legal name, country and address are needed for the lead. Contacts can be added after." : "Only the legal name and country are required. Address and contacts can be added after."}
    >
      <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); setErrors({}); create.mutate(); }}>
        <Field label="Legal name" htmlFor="c-legal" error={errors.legalName}><Input id="c-legal" required value={f.legalName} onChange={(e) => set("legalName")(e.target.value)} /></Field>
        <CountryField id="c-country" required value={f.country} onChange={set("country")} error={errors.country} />
        {matches.length > 0 ? (
          <div role="status" className="rounded-md border border-warning-border/40 bg-warning-surface p-3 text-table text-warning-foreground">
            <p className="font-medium">Possible duplicates. You can still continue.</p>
            <ul className="mt-1 list-disc pl-5">
              {matches.map((m) => (
                <li key={m.id}><Link className="underline" to={`/companies/${m.id}`} target="_blank">{m.legalName} ({m.reference})</Link> — {m.tier === "strong" ? "Likely the same company" : "Possible match"}: {m.reasons.join(", ")}{m.archived ? " · archived" : ""}</li>
              ))}
            </ul>
          </div>
        ) : null}
        <Field label="Trading name" htmlFor="c-trading"><Input id="c-trading" value={f.tradingName} onChange={(e) => set("tradingName")(e.target.value)} /></Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <MasterField id="c-industry" label="Industry" category="industry" value={f.industry} onChange={set("industry")} error={errors.industry} />
          <MasterField id="c-class" label="Classification" category="companyClassification" value={f.classification} onChange={set("classification")} error={errors.classification} />
          <Field label="Website" htmlFor="c-web"><Input id="c-web" value={f.website} onChange={(e) => set("website")(e.target.value)} /></Field>
          <Field label="Phone" htmlFor="c-phone"><Input id="c-phone" value={f.phone} onChange={(e) => set("phone")(e.target.value)} /></Field>
        </div>
        <Field label="Email" htmlFor="c-email" error={errors.email}><Input id="c-email" type="email" value={f.email} onChange={(e) => set("email")(e.target.value)} /></Field>
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1 text-label font-label text-foreground">Address{forLead ? "" : " (optional)"}</legend>
          <Field label="Address line 1" htmlFor="c-line1"><Input id="c-line1" required={forLead} value={addr.line1} onChange={(e) => setA("line1")(e.target.value)} /></Field>
          <Field label="Address line 2" htmlFor="c-line2"><Input id="c-line2" value={addr.line2} onChange={(e) => setA("line2")(e.target.value)} /></Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="City" htmlFor="c-city"><Input id="c-city" required={forLead} value={addr.city} onChange={(e) => setA("city")(e.target.value)} /></Field>
            <Field label="State or emirate" htmlFor="c-state"><Input id="c-state" required={forLead} value={addr.state} onChange={(e) => setA("state")(e.target.value)} /></Field>
            <Field label="Postal code" htmlFor="c-postal"><Input id="c-postal" value={addr.postalCode} onChange={(e) => setA("postalCode")(e.target.value)} /></Field>
          </div>
        </fieldset>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={create.isPending}>{create.isPending ? "Creating…" : "Create company"}</Button>
        </div>
      </form>
    </Dialog>
  );
}

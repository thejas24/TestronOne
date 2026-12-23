import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Globe, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { REQUIREMENT_TYPES, REQUIREMENT_TYPE_LABELS, type RequirementType } from "@testron/shared";
import { REQUIREMENT_TYPE_ICONS } from "@/components/requirement-form/type-icons";
import { Link, useNavigate, useSearchParams } from "react-router";
import { ApiError } from "@/api/errors";
import { fetchEnquiry } from "@/api/enquiries";
import { fetchCompanies, fetchCompany, type CompanyListItem } from "@/api/companies";
import { createLead, fetchLeadOwners, fetchOpenLeadsUnderCompany } from "@/api/leads";
import { Field, MasterSelect, selectClass } from "@/components/company-fields";
import { Button } from "@/components/ui/button";
import { Card, CardHeading } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeading } from "@/components/ui/page-heading";
import { useSession } from "@/context/session-context";
import { notify } from "@/lib/notify";
import { CreateCompanyDialog } from "./companies-page";

/** SPEC-0004-SCR-002 / ADD-001-A11: pick or create the company, then create the lead under it. */
export function NewLeadPage() {
  const { activeEntityId, user } = useSession();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [params] = useSearchParams();
  const [companyId, setCompanyId] = useState<number | null>(Number(params.get("companyId")) || null);
  const enquiryId = Number(params.get("enquiryId")) || null;
  const enquiry = useQuery({ queryKey: ["enquiry", enquiryId], queryFn: ({ signal }) => fetchEnquiry(activeEntityId!, enquiryId!, signal), enabled: activeEntityId !== undefined && !!enquiryId });
  const [term, setTerm] = useState("");
  const [creatingCompany, setCreatingCompany] = useState(false);
  const isAdmin = user?.role === "admin" || user?.role === "super_admin";
  const [f, setF] = useState({ customerName: "", contactPerson: "", contactPersonDesignation: "", email: "", phone: "", reference: "", notes: "", ownerId: "", source: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  // SPEC-0004-ADD-007: requirement types chosen now; required for a manual lead, optional when qualifying an enquiry.
  const [types, setTypes] = useState<RequirementType[]>([]);
  const toggleType = (t: RequirementType) => setTypes((now) => (now.includes(t) ? now.filter((x) => x !== t) : REQUIREMENT_TYPES.filter((x) => x === t || now.includes(x))));
  const typesMissing = !enquiryId && types.length === 0;
  const prefilled = useRef(false);
  useEffect(() => {
    const e = enquiry.data?.enquiry;
    if (!e || prefilled.current) return;
    prefilled.current = true;
    setF((p) => ({ ...p, customerName: e.sourceName, contactPerson: e.sourceName, email: e.sourceEmail, phone: e.sourcePhone }));
    setTerm((t) => t || e.sourceCompanyName);
  }, [enquiry.data]);
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  const [debounced, setDebounced] = useState("");
  useEffect(() => { const t = setTimeout(() => setDebounced(term), 300); return () => clearTimeout(t); }, [term]);
  const search = useQuery({
    queryKey: ["lead-company-search", activeEntityId, debounced],
    queryFn: ({ signal }) => fetchCompanies(activeEntityId!, { q: debounced }, signal),
    enabled: activeEntityId !== undefined && !companyId && debounced.trim().length >= 2,
  });
  const company = useQuery({
    queryKey: ["company", companyId], queryFn: ({ signal }) => fetchCompany(activeEntityId!, companyId!, signal),
    enabled: activeEntityId !== undefined && !!companyId,
  });
  const open = useQuery({
    queryKey: ["open-leads-under-company", activeEntityId, companyId], queryFn: ({ signal }) => fetchOpenLeadsUnderCompany(activeEntityId!, companyId!, signal),
    enabled: activeEntityId !== undefined && !!companyId,
  });
  const owners = useQuery({ queryKey: ["lead-owners", activeEntityId], queryFn: ({ signal }) => fetchLeadOwners(activeEntityId!, signal), enabled: activeEntityId !== undefined && isAdmin });

  const create = useMutation({
    mutationFn: () => createLead(activeEntityId!, {
      companyId, ...(enquiryId ? { enquiryId } : {}), customerName: f.customerName, contactPerson: f.contactPerson, contactPersonDesignation: f.contactPersonDesignation,
      email: f.email, phone: f.phone, reference: f.reference, notes: f.notes || null, ...(enquiryId ? {} : { source: f.source }), ...(isAdmin ? { ownerId: Number(f.ownerId) } : {}),
      requirementTypes: types,
    }),
    onSuccess: ({ lead }) => { notify.success("Lead created", lead.leadNumber); void qc.invalidateQueries({ queryKey: ["enquiries"] }); void qc.invalidateQueries({ queryKey: ["enquiry-count"] }); navigate(enquiryId ? `/leads/${lead.id}` : `/companies/${companyId}`); },
    onError: (e) => {
      if (e instanceof ApiError && e.field) setErrors({ [e.field]: e.message });
      notify.error("Could not create the lead", e instanceof Error ? e.message : undefined);
    },
  });

  const c = company.data?.company;
  // SPEC-0004-ADD-008: the address is checked when a quotation is made, not here; a note only.
  const missingAddress = !!c && (!c.address || !c.address.line1 || !c.address.city || !c.address.state);
  const pick = (item: { id: number }) => { setCompanyId(item.id); setErrors({}); };

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <PageHeading title="New Lead" description="Every lead belongs to a company. Choose it first; its details are copied into the lead." />
      {enquiry.data ? <p role="status" className="rounded-md border border-info-border/40 bg-info-surface p-3 text-table text-info-foreground">Qualifying website enquiry from {enquiry.data.enquiry.sourceName} ({enquiry.data.enquiry.sourceCompanyName}). Creating this lead closes the enquiry. <Link className="underline" to={`/enquiries/${enquiryId}`}>View Enquiry</Link></p> : null}

      {!companyId ? (
        <Card>
          <CardHeading>1. Company</CardHeading>
          <div className="mt-2 flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <Input aria-label="Search companies" placeholder="Search by name or reference" className="pl-8" value={term} onChange={(e) => setTerm(e.target.value)} />
            </div>
            <Button variant="secondary" onClick={() => setCreatingCompany(true)}><Building2 className="h-4 w-4" aria-hidden="true" />New Company</Button>
          </div>
          {search.data ? (
            search.data.items.length ? (
              <ul className="mt-2 divide-y divide-border/60 text-table">
                {search.data.items.map((x: CompanyListItem) => (
                  <li key={x.id}><button type="button" className="flex w-full justify-between py-2 text-left hover:bg-accent" onClick={() => pick(x)}><span>{x.legalName}</span><span className="text-muted-foreground">{x.reference} · {x.country}</span></button></li>
                ))}
              </ul>
            ) : <p className="mt-2 text-table text-muted-foreground">No company matches. Create it with “New company”.</p>
          ) : <p className="mt-2 text-table text-muted-foreground">Type at least two letters to search.</p>}
        </Card>
      ) : (
        <Card>
          <CardHeading>1. Company</CardHeading>
          {c ? (
            <div className="mt-2 text-table">
              <p className="font-medium">{c.legalName} <span className="font-mono text-label text-muted-foreground">{c.reference}</span></p>
              <p className="text-muted-foreground">{c.country}{c.address?.city ? ` · ${c.address.city}` : ""}{c.website ? ` · ${c.website}` : ""}</p>
              <p className="mt-1 flex gap-3"><Link className="text-primary underline" to={`/companies/${c.id}`}>Open Company</Link><button type="button" className="text-primary underline" onClick={() => setCompanyId(null)}>Change Company</button></p>
              {c.archivedAt ? <p role="alert" className="mt-2 text-danger-foreground">This company is archived and cannot receive new leads.</p> : null}
              {c.leadCountryWarning && !c.archivedAt ? (
                <div role="alert" className="mt-2 flex items-start gap-2 rounded-md border border-danger-border/30 bg-danger-surface px-3 py-2 text-table text-danger-foreground">
                  <Globe className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span>{c.leadCountryWarning} <Link className="font-medium underline" to={`/companies/${c.id}`}>Open the company</Link> to change its country, or switch office at the top.</span>
                </div>
              ) : null}
              {missingAddress && !c.archivedAt ? <p className="mt-2 text-label text-muted-foreground">No address on this company yet. That is fine for now; the address and tax numbers are checked when a quotation is made.</p> : null}
            </div>
          ) : <p className="mt-2 text-table text-muted-foreground">{company.isError ? "Company not found in this entity." : "Loading…"}</p>}
          {open.data && open.data.openLeadsUnderCompanyTotal > 0 ? (
            <div role="status" className="mt-3 rounded-md border border-warning-border/40 bg-warning-surface p-3 text-table text-warning-foreground">
              <p className="font-medium">This company already has {open.data.openLeadsUnderCompanyTotal} open lead{open.data.openLeadsUnderCompanyTotal === 1 ? "" : "s"}. You can still continue.</p>
              <ul className="mt-1 list-disc pl-5">{open.data.openLeadsUnderCompany.map((l) => <li key={l.id}>{l.leadNumber} · {l.status} · {l.ownerName}</li>)}</ul>
            </div>
          ) : null}
        </Card>
      )}

      {companyId && c && !c.archivedAt ? (
        <Card>
          <CardHeading>2. Lead details</CardHeading>
          <form className="mt-2 grid grid-cols-2 gap-3" onSubmit={(e) => { e.preventDefault(); setErrors({}); create.mutate(); }}>
            <Field label="Customer Name" htmlFor="l-customer" error={errors.customerName}><Input id="l-customer" required value={f.customerName} onChange={(e) => set("customerName")(e.target.value)} /></Field>
            <Field label="Contact Person" htmlFor="l-contact" error={errors.contactPerson}><Input id="l-contact" required value={f.contactPerson} onChange={(e) => set("contactPerson")(e.target.value)} /></Field>
            <Field label="Designation" htmlFor="l-desig"><Input id="l-desig" value={f.contactPersonDesignation} onChange={(e) => set("contactPersonDesignation")(e.target.value)} /></Field>
            <Field label="Email" htmlFor="l-email" error={errors.email}><Input id="l-email" type="email" required value={f.email} onChange={(e) => set("email")(e.target.value)} /></Field>
            <Field label="Phone" htmlFor="l-phone" error={errors.phone}><Input id="l-phone" required value={f.phone} onChange={(e) => set("phone")(e.target.value)} /></Field>
            {enquiryId ? null : <MasterSelect id="l-source" label="Lead Source" category="leadSource" value={f.source} onChange={set("source")} />}
            <Field label="Reference" htmlFor="l-ref"><Input id="l-ref" value={f.reference} onChange={(e) => set("reference")(e.target.value)} /></Field>
            {isAdmin ? (
              <Field label="Owner" htmlFor="l-owner" error={errors.ownerId}>
                <select id="l-owner" required className={selectClass} value={f.ownerId} onChange={(e) => set("ownerId")(e.target.value)}>
                  <option value="">Choose an owner</option>
                  {(owners.data?.owners ?? []).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                </select>
              </Field>
            ) : null}
            <fieldset className="col-span-2 flex flex-col gap-2" aria-describedby={errors.requirementTypes ? "l-types-error" : undefined}>
              <legend className="text-label font-medium">Requirements {enquiryId ? <span className="font-normal text-muted-foreground">(optional)</span> : <span className="font-normal text-muted-foreground">(choose at least one)</span>}</legend>
              <div className="flex flex-wrap gap-2">
                {REQUIREMENT_TYPES.map((t) => (
                  <label key={t} className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-table transition-colors ${types.includes(t) ? "border-primary bg-primary/10" : "border-border hover:bg-accent"}`}>
                    <input type="checkbox" className="size-4 accent-primary" checked={types.includes(t)} onChange={() => { toggleType(t); setErrors((e) => ({ ...e, requirementTypes: "" })); }} />
                    {(() => { const Icon = REQUIREMENT_TYPE_ICONS[t]; return <Icon className={`size-4 ${types.includes(t) ? "text-primary" : "text-muted-foreground"}`} aria-hidden />; })()}
                    {REQUIREMENT_TYPE_LABELS[t]}
                  </label>
                ))}
              </div>
              <p className="text-label text-muted-foreground">The form link, PDF and answers are handled on the lead page after it is created.</p>
              {errors.requirementTypes ? <p id="l-types-error" role="alert" className="text-label text-danger-foreground">{errors.requirementTypes}</p> : null}
            </fieldset>
            <div className="col-span-2"><Field label="Notes" htmlFor="l-notes"><textarea id="l-notes" rows={3} className={`${selectClass} h-auto py-2`} value={f.notes} onChange={(e) => set("notes")(e.target.value)} /></Field></div>
            {errors.companyAddress || errors.city || errors.state || errors.country || errors.companyId ? <p role="alert" className="col-span-2 text-danger-foreground">{errors.companyAddress ?? errors.city ?? errors.state ?? errors.country ?? errors.companyId}</p> : null}
            <div className="col-span-2 flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => navigate(-1)}>Cancel</Button>
              <Button type="submit" disabled={create.isPending || typesMissing || !!c?.leadCountryWarning}>{create.isPending ? "Creating…" : "Create Lead"}</Button>
            </div>
          </form>
        </Card>
      ) : null}
      {creatingCompany ? <CreateCompanyDialog forLead initial={enquiry.data ? { legalName: enquiry.data.enquiry.sourceCompanyName, country: enquiry.data.enquiry.sourceCountry, email: enquiry.data.enquiry.sourceEmail, phone: enquiry.data.enquiry.sourcePhone, website: String(enquiry.data.enquiry.rawPayload.website ?? "") } : undefined} onClose={() => setCreatingCompany(false)} onCreated={(created) => pick(created)} /> : null}
    </div>
  );
}

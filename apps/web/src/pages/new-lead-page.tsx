import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle, Archive, ArrowLeftRight, ArrowUpRight, Building2, Check, ChevronRight, ClipboardList, Globe, Inbox, MapPin, NotebookPen, Plus, Radar, Search, Target, UserRound, X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { LEAD_STATUS_LABELS, REQUIREMENT_TYPES, REQUIREMENT_TYPE_LABELS, type LeadStatus, type RequirementType } from "@testron/shared";
import { Link, useNavigate, useSearchParams } from "react-router";
import { ApiError } from "@/api/errors";
import { fetchEnquiry } from "@/api/enquiries";
import { fetchCompanies, fetchCompany, type CompanyListItem } from "@/api/companies";
import { createLead, fetchLeadOwners, fetchOpenLeadsUnderCompany } from "@/api/leads";
import { CardTitle } from "@/components/company/card-title";
import { Field, MasterSelect, selectClass } from "@/components/company-fields";
import { Notice } from "@/components/page-chips";
import { REQUIREMENT_TYPE_ICONS } from "@/components/requirement-form/type-icons";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useSession } from "@/context/session-context";
import { cn } from "@/lib/cn";
import { notify } from "@/lib/notify";
import { CreateCompanyDialog } from "./companies-page";

/** A sub-heading inside the lead details card. */
function Section({ icon: Icon, title, children, className }: { icon: LucideIcon; title: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn("flex flex-col gap-3", className)} aria-label={title}>
      <h3 className="flex items-center gap-2 text-label font-semibold uppercase tracking-wide text-muted-foreground"><Icon className="size-4" aria-hidden />{title}</h3>
      {children}
    </section>
  );
}

/** Step number for the two cards; a tick once the step is done. */
function StepMarker({ n, done }: { n: number; done: boolean }) {
  return done ? <Check className="size-4" aria-hidden /> : <span className="text-label font-bold" aria-hidden>{n}</span>;
}

/**
 * SPEC-0004-SCR-002 / ADD-001-A11: pick or create the company, then create the lead under it.
 * CHG-000045 layout: a header like the company and lead pages, step 1 Company (search results or
 * a company tile with its warnings), step 2 Lead details in sections (contact, lead, requirements,
 * notes) and the Create button with the reason it is off.
 */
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
  const companyReady = !!c && !c.archivedAt && !c.leadCountryWarning;
  const blockedReason = !c ? null : c.leadCountryWarning ? "The company's country belongs to another office." : typesMissing ? "Choose at least one requirement." : isAdmin && !f.ownerId ? "Choose an owner." : null;
  const place = c ? [c.address?.city, c.country].filter(Boolean).join(", ") : "";

  return (
    <div className="flex max-w-4xl flex-col gap-4">
      <header className="flex flex-col gap-3 border-b border-border pb-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-brand-foreground"><Target className="size-6" aria-hidden /></span>
          <div className="min-w-0">
            <h1 className="text-lg font-semibold text-foreground">New Lead</h1>
            <p className="mt-0.5 text-table text-muted-foreground">Every lead belongs to a company. Choose it first; its details are copied into the lead.</p>
          </div>
        </div>
        {enquiry.data ? (
          <p role="status" className="flex items-start gap-2 rounded-md border border-info-border/40 bg-info-surface px-3 py-2 text-table text-info-foreground">
            <Inbox className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>Qualifying website enquiry from {enquiry.data.enquiry.sourceName} ({enquiry.data.enquiry.sourceCompanyName}). Creating this lead closes the enquiry. <Link className="font-medium underline" to={`/enquiries/${enquiryId}`}>View Enquiry</Link></span>
          </p>
        ) : null}
      </header>

      <Card>
        <CardTitle marker={<StepMarker n={1} done={companyReady} />}>Company</CardTitle>
        {!companyId ? (
          <>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <div className="relative min-w-[14rem] flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" aria-hidden />
                <Input aria-label="Search companies" placeholder="Search by name or reference" className="pl-8" value={term} onChange={(e) => setTerm(e.target.value)} />
              </div>
              <Button variant="secondary" onClick={() => setCreatingCompany(true)}><Plus aria-hidden />New Company</Button>
            </div>
            {search.data ? (
              search.data.items.length ? (
                <ul className="mt-3 flex flex-col divide-y divide-border rounded-lg border border-border" aria-label="Matching companies">
                  {search.data.items.map((x: CompanyListItem) => (
                    <li key={x.id}>
                      <button type="button" className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-accent" onClick={() => pick(x)}>
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground"><Building2 className="size-4" aria-hidden /></span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-table font-medium">{x.legalName}</span>
                          <span className="block truncate text-label text-muted-foreground"><span className="font-mono">{x.reference}</span> · {x.country}</span>
                        </span>
                        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : <div className="mt-3"><Notice icon={Search}>No company matches. Create it with “New Company”.</Notice></div>
            ) : <p className="mt-3 text-table text-muted-foreground">Type at least two letters to search.</p>}
          </>
        ) : c ? (
          <div className="mt-3 flex flex-col gap-3">
            <div className="flex flex-wrap items-start gap-3 rounded-lg border border-border bg-muted/30 p-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-brand-foreground"><Building2 className="size-5" aria-hidden /></span>
              <div className="min-w-0 flex-1">
                <p className="break-words text-table font-semibold">{c.legalName} <span className="font-mono text-label font-normal text-muted-foreground">{c.reference}</span></p>
                <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-label text-muted-foreground" aria-label="Company summary">
                  <li className="flex items-center gap-1"><MapPin className="size-3.5" aria-hidden />{place || "No country"}</li>
                  {c.website ? <li className="flex items-center gap-1"><Globe className="size-3.5" aria-hidden />{c.website}</li> : null}
                </ul>
              </div>
              <div className="flex shrink-0 gap-1">
                <Button asChild size="sm" variant="ghost"><Link to={`/companies/${c.id}`}>Open Company<ArrowUpRight aria-hidden /></Link></Button>
                <Button size="sm" variant="ghost" onClick={() => setCompanyId(null)}><ArrowLeftRight aria-hidden />Change Company</Button>
              </div>
            </div>
            {c.archivedAt ? (
              <p role="alert" className="flex items-start gap-2 rounded-md border border-danger-border/30 bg-danger-surface px-3 py-2 text-table text-danger-foreground"><Archive className="mt-0.5 size-4 shrink-0" aria-hidden />This company is archived and cannot receive new leads.</p>
            ) : null}
            {c.leadCountryWarning && !c.archivedAt ? (
              <div role="alert" className="flex items-start gap-2 rounded-md border border-danger-border/30 bg-danger-surface px-3 py-2 text-table text-danger-foreground">
                <Globe className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>{c.leadCountryWarning} <Link className="font-medium underline" to={`/companies/${c.id}`}>Open the company</Link> to change its country, or switch office at the top.</span>
              </div>
            ) : null}
            {open.data && open.data.openLeadsUnderCompanyTotal > 0 ? (
              <div role="status" className="flex items-start gap-2 rounded-md border border-warning-border/40 bg-warning-surface px-3 py-2 text-table text-warning-foreground">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                <div>
                  <p className="font-medium">This company already has {open.data.openLeadsUnderCompanyTotal} open lead{open.data.openLeadsUnderCompanyTotal === 1 ? "" : "s"}. You can still continue.</p>
                  <ul className="mt-1 flex flex-col gap-0.5">
                    {open.data.openLeadsUnderCompany.map((l) => (
                      <li key={l.id}><Link className="underline" to={`/leads/${l.id}`}>{l.leadNumber}</Link> · {LEAD_STATUS_LABELS[l.status as LeadStatus] ?? l.status} · {l.ownerName}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : null}
            {missingAddress && !c.archivedAt ? <Notice icon={MapPin}>No address on this company yet. That is fine for now; the address and tax numbers are checked when a quotation is made.</Notice> : null}
          </div>
        ) : <p className="mt-3 text-table text-muted-foreground">{company.isError ? "Company not found in this entity." : "Loading…"}</p>}
      </Card>

      {companyId && c && !c.archivedAt ? (
        <Card>
          <CardTitle marker={<StepMarker n={2} done={false} />}>Lead Details</CardTitle>
          <form className="mt-4 flex flex-col gap-6" onSubmit={(e) => { e.preventDefault(); setErrors({}); create.mutate(); }}>
            <Section icon={UserRound} title="Contact">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Customer Name" htmlFor="l-customer" error={errors.customerName}><Input id="l-customer" required value={f.customerName} onChange={(e) => set("customerName")(e.target.value)} /></Field>
                <Field label="Contact Person" htmlFor="l-contact" error={errors.contactPerson}><Input id="l-contact" required value={f.contactPerson} onChange={(e) => set("contactPerson")(e.target.value)} /></Field>
                <Field label="Designation" htmlFor="l-desig"><Input id="l-desig" value={f.contactPersonDesignation} onChange={(e) => set("contactPersonDesignation")(e.target.value)} /></Field>
                <Field label="Email" htmlFor="l-email" error={errors.email}><Input id="l-email" type="email" required value={f.email} onChange={(e) => set("email")(e.target.value)} /></Field>
                <Field label="Phone" htmlFor="l-phone" error={errors.phone}><Input id="l-phone" required value={f.phone} onChange={(e) => set("phone")(e.target.value)} /></Field>
              </div>
            </Section>

            <Section icon={Radar} title="Lead" className="border-t border-border pt-5">
              <div className="grid gap-3 sm:grid-cols-2">
                {enquiryId ? null : <MasterSelect id="l-source" label="Lead Source" category="leadSource" value={f.source} onChange={set("source")} />}
                <Field label="Reference" htmlFor="l-ref"><Input id="l-ref" placeholder="Customer's reference, if any" value={f.reference} onChange={(e) => set("reference")(e.target.value)} /></Field>
                {isAdmin ? (
                  <Field label="Owner" htmlFor="l-owner" error={errors.ownerId}>
                    <select id="l-owner" required className={selectClass} value={f.ownerId} onChange={(e) => set("ownerId")(e.target.value)}>
                      <option value="">Choose an owner</option>
                      {(owners.data?.owners ?? []).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                    </select>
                  </Field>
                ) : null}
              </div>
            </Section>

            <Section icon={ClipboardList} title="Requirements" className="border-t border-border pt-5">
              <fieldset className="flex flex-col gap-2" aria-describedby={errors.requirementTypes ? "l-types-error" : undefined}>
                <legend className="mb-2 text-table">What does the customer need? {enquiryId ? <span className="text-muted-foreground">(optional)</span> : <span className="text-muted-foreground">(choose at least one)</span>}</legend>
                <div className="flex flex-wrap gap-2">
                  {REQUIREMENT_TYPES.map((t) => {
                    const Icon = REQUIREMENT_TYPE_ICONS[t];
                    const on = types.includes(t);
                    return (
                      <label key={t} className={cn("flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-table transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring", on ? "border-primary bg-primary/10 font-medium" : "border-border hover:bg-accent")}>
                        <input type="checkbox" className="sr-only" checked={on} onChange={() => { toggleType(t); setErrors((e) => ({ ...e, requirementTypes: "" })); }} />
                        <Icon className={cn("size-4", on ? "text-brand-foreground" : "text-muted-foreground")} aria-hidden />
                        {REQUIREMENT_TYPE_LABELS[t]}
                        {on ? <Check className="size-3.5 text-brand-foreground" aria-hidden /> : null}
                      </label>
                    );
                  })}
                </div>
                <p className="text-label text-muted-foreground">The form link, PDF and answers are handled on the lead page after it is created.</p>
                {errors.requirementTypes ? <p id="l-types-error" role="alert" className="text-label text-danger-foreground">{errors.requirementTypes}</p> : null}
              </fieldset>
            </Section>

            <Section icon={NotebookPen} title="Notes" className="border-t border-border pt-5">
              <textarea id="l-notes" aria-label="Notes" rows={3} placeholder="Anything the team should know (optional)" className={`${selectClass} h-auto py-2`} value={f.notes} onChange={(e) => set("notes")(e.target.value)} />
            </Section>

            {errors.companyAddress || errors.city || errors.state || errors.country || errors.companyId ? <p role="alert" className="text-danger-foreground">{errors.companyAddress ?? errors.city ?? errors.state ?? errors.country ?? errors.companyId}</p> : null}
            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-4">
              {blockedReason ? <span className="mr-auto text-label text-muted-foreground">{blockedReason}</span> : null}
              <Button type="button" variant="secondary" onClick={() => navigate(-1)}><X aria-hidden />Cancel</Button>
              <Button type="submit" disabled={create.isPending || typesMissing || !!c?.leadCountryWarning}><Plus aria-hidden />{create.isPending ? "Creating…" : "Create Lead"}</Button>
            </div>
          </form>
        </Card>
      ) : null}
      {creatingCompany ? <CreateCompanyDialog forLead initial={enquiry.data ? { legalName: enquiry.data.enquiry.sourceCompanyName, country: enquiry.data.enquiry.sourceCountry, email: enquiry.data.enquiry.sourceEmail, phone: enquiry.data.enquiry.sourcePhone, website: String(enquiry.data.enquiry.rawPayload.website ?? "") } : undefined} onClose={() => setCreatingCompany(false)} onCreated={(created) => pick(created)} /> : null}
    </div>
  );
}

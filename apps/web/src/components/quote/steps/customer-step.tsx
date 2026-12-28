import { Building2,FileText,MapPin } from "lucide-react";
import { type ReactNode } from "react";
import { Link } from "react-router";
import { PLACE_OF_SUPPLY_LABELS,quotePlace,quoteSignatories } from "@testron/shared/quotation";
import { selectClass } from "@/components/company-fields";
import { CardTitle } from "@/components/company/card-title";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import { QuoteCurrencyField } from "../currency-bits";
import { StepHead,WField } from "../quote-ui";
import { type WizardCtx } from "./shared";

// ---------------------------------------------------------------- 2. Customer and letter

export function CustomerStep({ w }: { w: WizardCtx }) {
  const c = w.ctx.customer;
  const f = w.state.f;
  const place = quotePlace(w.ctx, w.state);
  const signatories = quoteSignatories(w.ctx);
  const setF = (k: string, v: string) => w.update((s) => { s.f[k] = v; });
  const setPlace = (k: "country" | "state", v: string) => w.update((s) => { s.doc ??= {}; s.doc.place = { ...s.doc.place, [k]: v }; });
  return (
    <div className="flex flex-col gap-4">
      <StepHead icon={Building2} title="Customer and letter">
        The customer comes from the company record and is refreshed until the quotation is approved. Change the company itself on its own page.
      </StepHead>
      <Card>
        <CardTitle icon={Building2} action={<Link className="text-table text-link-foreground hover:underline" to={`/companies/${w.quote.companyId}`}>Open Company</Link>}>{c.name}</CardTitle>
        <dl className="mt-3 grid gap-x-6 gap-y-2 text-table sm:grid-cols-2">
          <Row label="Address">{c.address ? <span className="whitespace-pre-line">{c.address}</span> : <Missing>No address on the company</Missing>}</Row>
          <Row label="Contact">{c.contact || <Missing>No contact</Missing>}</Row>
          <Row label="Email / Phone">{[c.email, c.phone].filter(Boolean).join(" / ") || <Missing>None</Missing>}</Row>
          <Row label={c.taxLabel}>{c.taxId || <span className="text-muted-foreground">Not registered</span>}</Row>
        </dl>
      </Card>
      <Card>
        <CardTitle icon={MapPin}>Place of supply</CardTitle>
        <p className="mt-1 text-label text-muted-foreground">Tax depends on the customer's country and, in India, the state. Change them here only for this quotation.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <WField id="q-country" label="Country" tag={w.state.doc?.place?.country ? "you" : "company"}>
            <Input id="q-country" disabled={w.readOnly} value={w.state.doc?.place?.country ?? ""} placeholder={c.country || "Country"} onChange={(e) => setPlace("country", e.target.value)} />
          </WField>
          <WField id="q-state" label="State" tag={w.state.doc?.place?.state ? "you" : "company"}>
            <Input id="q-state" disabled={w.readOnly} value={w.state.doc?.place?.state ?? ""} placeholder={c.state || "State"} onChange={(e) => setPlace("state", e.target.value)} />
          </WField>
        </div>
        <p className="mt-3 flex items-center gap-2 text-table">
          <StatusBadge tone={w.built.offer.tax.place === "unknown" ? "warning" : "info"}>{PLACE_OF_SUPPLY_LABELS[w.built.offer.tax.place]}</StatusBadge>
          <span className="text-muted-foreground">{[place.state, place.country].filter(Boolean).join(", ")}</span>
        </p>
      </Card>
      <Card>
        <CardTitle icon={FileText}>Letter</CardTitle>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <WField id="q-ref" label="Reference" tag="you" hint="Where the enquiry came from, as printed on the letter.">
            <Input id="q-ref" disabled={w.readOnly} maxLength={200} value={w.quote.enquiryRef || f.reference || ""} onChange={(e) => setF("reference", e.target.value)} />
          </WField>
          <WField id="q-subject" label="Subject" tag={f.subject ? "you" : "calc"} hint="Left blank, it is made from the models and parts.">
            <Input id="q-subject" disabled={w.readOnly} maxLength={300} value={f.subject ?? ""} placeholder={w.built.document.subject} onChange={(e) => setF("subject", e.target.value)} />
          </WField>
          <WField id="q-validity" label="Validity (days)" tag="master">
            <Input id="q-validity" disabled={w.readOnly} inputMode="numeric" value={f.validity ?? ""} onChange={(e) => setF("validity", e.target.value.replace(/\D/g, "").slice(0, 3))} />
          </WField>
          <WField id="q-by" label="Prepared by" tag={f.by ? "you" : "calc"}>
            <Input id="q-by" disabled={w.readOnly} maxLength={200} value={f.by ?? ""} placeholder={w.ctx.creatorName} onChange={(e) => setF("by", e.target.value)} />
          </WField>
          <WField id="q-sign" label="Signatory" tag="master" hint={signatories.length ? "Printed only on the approved quotation, never on drafts." : "Add signatories in Masters → Quotations."}>
            <select id="q-sign" className={selectClass} disabled={w.readOnly} value={w.state.doc?.signatory ?? ""} onChange={(e) => w.update((s) => { s.doc ??= {}; s.doc.signatory = e.target.value || undefined; })}>
              <option value="">Choose…</option>
              {signatories.map((p) => <option key={p.name} value={p.name}>{p.name}{p.title ? `, ${p.title}` : ""}</option>)}
            </select>
          </WField>
          {w.money ? (
            <QuoteCurrencyField entityId={w.entityId} quoteId={w.quote.id} state={w.state} money={w.money} readOnly={w.readOnly} />
          ) : (
            <WField id="q-cur" label="Currency" tag="master">
              <Input id="q-cur" disabled value={w.ctx.currency} />
            </WField>
          )}
        </div>
        <p className="mt-3 text-label text-muted-foreground">The quotation number and date are given when the quotation is approved. Drafts print "Draft".</p>
      </Card>
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-label text-muted-foreground">{label}</dt>
      <dd className="break-words font-medium text-foreground">{children}</dd>
    </div>
  );
}
const Missing = ({ children }: { children: ReactNode }) => <span className="font-normal text-warning-foreground">{children}</span>;

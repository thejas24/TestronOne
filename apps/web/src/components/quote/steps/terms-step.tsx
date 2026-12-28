import {
AlertTriangle,Banknote,CheckCircle2,ScrollText,Info,Ship,Truck
} from "lucide-react";
import { chargesOf,chargesInQuoteCurrency,chargesAgainstIncoterm,chargesForIncoterm,composeIncoterm,incotermRows,parseIncoterm,NOT_APPLICABLE_CODE,type QuoteCharge } from "@testron/shared/quotation";
import { selectClass } from "@/components/company-fields";
import { CardTitle } from "@/components/company/card-title";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { notify } from "@/lib/notify";
import { Flag,StepHead,WField } from "../quote-ui";
import { PartSwitch,parts,usePartUpdate,type WizardCtx } from "./shared";

// ---------------------------------------------------------------- 10. Terms

const TERMS: ReadonlyArray<[string, string]> = [["weeks", "Delivery (weeks)"], ["warranty", "Warranty (months)"], ["origin", "Country of origin"]];
const PAYMENT: ReadonlyArray<[string, string]> = [["p1", "Advance with order (%)"], ["p2", "Second payment (%)"], ["ev2", "Second payment due"], ["p3", "Third payment (%)"], ["ev3", "Third payment due"]];

export function TermsStep({ w }: { w: WizardCtx }) {
  const up = usePartUpdate(w);
  const t = w.state.q[w.part]!.t;
  const pay = ["p1", "p2", "p3"].reduce((s, k) => s + (Number(t[k]) || 0), 0);
  const field = ([k, label]: [string, string]) => (
    <WField key={k} id={`t-${k}`} label={label} tag="master">
      <Input id={`t-${k}`} disabled={w.readOnly} value={t[k] ?? ""} onChange={(e) => up((x) => { x.t[k] = e.target.value; })} />
    </WField>
  );
  return (
    <div className="flex flex-col gap-4">
      <StepHead icon={ScrollText} title="Commercial terms">Starting values come from the terms for this part. Changes apply to this quotation only.</StepHead>
      <PartSwitch w={w} />
      <Card>
        <CardTitle icon={ScrollText}>Delivery and warranty</CardTitle>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">{TERMS.map(field)}</div>
      </Card>
      <IncotermCard w={w} />
      <Card>
        <CardTitle icon={Banknote}>Payment</CardTitle>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">{PAYMENT.map(field)}</div>
        <div className="mt-3">{pay === 100 ? <Flag ok icon={CheckCircle2}>Payment stages add up to 100%.</Flag> : <Flag icon={AlertTriangle}>Payment stages add up to {pay}%.</Flag>}</div>
      </Card>
    </div>
  );
}

/** CHG-000077: the Incoterm from the Incoterms master, its place, and freight and insurance to match. */
function IncotermCard({ w }: { w: WizardCtx }) {
  const up = usePartUpdate(w);
  const rows = incotermRows(w.ctx.masters.incoterms);
  const text = w.state.q[w.part]!.t.inco ?? "";
  const got = parseIncoterm(text, rows);
  const row = got.row;
  const choices = rows.filter((r) => r.active || r.code === row?.code);
  const charges: QuoteCharge[] = w.state.doc?.charges ?? chargesOf(chargesInQuoteCurrency(w.ctx.masters.charges ?? {}, w.ctx.fx));
  const clash = row ? chargesAgainstIncoterm(charges, row) : [];
  const choose = (code: string) => {
    const next = rows.find((r) => r.code === code);
    // The place carries over only when it means the same thing (for example port of loading under FOB and FAS).
    const keep = !!row && !!next && next.code !== NOT_APPLICABLE_CODE && row.place.trim().toLowerCase() === next.place.trim().toLowerCase();
    up((x) => { x.t.inco = code ? composeIncoterm(code, keep ? got.place : "") : ""; });
    // Charges are for the whole quotation: they follow only when no other part has an Incoterm with other payers.
    const others = parts(w.state).filter((p) => p !== w.part).map((p) => parseIncoterm(w.state.q[p]?.t.inco ?? "", rows).row).filter((r): r is NonNullable<typeof r> => !!r && r.code !== NOT_APPLICABLE_CODE);
    if (next && others.some((r) => r.freight !== next.freight || r.insurance !== next.insurance)) {
      notify.warning("Charges not changed", `Another part uses ${others.map((r) => r.code).join(", ")}, with other freight or insurance payers. Set the charges on the Price step.`);
    } else if (next && next.code !== NOT_APPLICABLE_CODE) {
      const fixed = chargesForIncoterm(charges, next);
      if (JSON.stringify(fixed) !== JSON.stringify(charges)) {
        w.update((s) => { s.doc ??= {}; s.doc.charges = fixed; });
        notify.info(`Set to match ${next.code}`, "Freight and insurance on the Price step now follow this Incoterm, and the charges are kept on this quotation. You can still change them.");
      }
    }
  };
  return (
    <Card>
      <CardTitle icon={Ship}>Incoterm</CardTitle>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <WField id="t-inco" label="Incoterm" tag="master" hint={row ? undefined : text ? `Now: "${text}" (not in the list)` : "None chosen yet"}>
          <select id="t-inco" className={selectClass} disabled={w.readOnly} value={row?.code ?? ""} onChange={(e) => choose(e.target.value)}>
            <option value="">Choose…</option>
            {choices.map((r) => <option key={r.code} value={r.code}>{r.code === NOT_APPLICABLE_CODE ? r.name : `${r.code} · ${r.name}`}{r.active ? "" : " (retired)"}</option>)}
          </select>
        </WField>
        {row && row.code !== NOT_APPLICABLE_CODE ? (
          <WField id="t-inco-place" label={row.place || "Place"} tag="you">
            <Input id="t-inco-place" disabled={w.readOnly} value={got.place} onChange={(e) => up((x) => { x.t.inco = e.target.value.trim() ? `${row.code} – ${e.target.value.replace(/^\s+/, "")}` : row.code; })} onBlur={() => { const tidy = composeIncoterm(row.code, got.place); if (tidy !== text) up((x) => { x.t.inco = tidy; }); }} />
          </WField>
        ) : null}
      </div>
      {row?.meaning ? <p className="mt-3 flex items-start gap-2 text-table text-muted-foreground"><Info className="mt-0.5 size-4 shrink-0" aria-hidden />{row.meaning}</p> : null}
      {row && row.code !== NOT_APPLICABLE_CODE ? (
        <p className="mt-2 flex items-center gap-2 text-label text-muted-foreground"><Truck className="size-4" aria-hidden />Main freight: {row.freight === "testron" ? "Testron" : "customer"} · Insurance: {row.insurance === "testron" ? "Testron" : "customer"}</p>
      ) : null}
      {clash.map((m) => <div key={m} className="mt-2"><Flag icon={AlertTriangle}>{m}</Flag></div>)}
    </Card>
  );
}

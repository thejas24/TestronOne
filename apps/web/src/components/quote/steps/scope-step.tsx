import {
AlertTriangle,Boxes,Check,CheckCircle2,CircleSlash,ListChecks,Plus,UserRound,type LucideIcon
} from "lucide-react";
import { useState } from "react";
import { SCOPE_PRESETS,type DerivedLine,type Supply } from "@testron/shared/quotation";
import { selectClass } from "@/components/company-fields";
import { CardTitle } from "@/components/company/card-title";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { Flag,Segmented,Stat,StepHead,Tag,WField } from "../quote-ui";
import { PartSwitch,setSupply,uid,usePartUpdate,type WizardCtx } from "./shared";

// ---------------------------------------------------------------- 4. Scope

const SUPPLY: ReadonlyArray<readonly [Supply, string, LucideIcon]> = [["T", "Testron", Check], ["C", "Customer", UserRound], ["N", "Not needed", CircleSlash]];


const EVIDENCE: Record<string, string> = { form: "Ticked in form", text: "Read from form text", you: "Set by you" };

export function ScopeStep({ w }: { w: WizardCtx }) {
  const up = usePartUpdate(w);
  const D = w.D;
  const q = w.state.q[w.part]!;
  const check = D.all.filter((l) => l.ev?.chk);
  const groups = [...new Set(D.all.map((l) => l.grp))];
  const [item, setItem] = useState({ name: "", spec: "", who: "C" as Supply });
  const row = (l: DerivedLine) => (
    <div key={l.key} className={cn("flex flex-col gap-2 border-t border-border py-2.5 sm:flex-row sm:items-center", l.ev?.chk && "rounded-md border border-warning-border/30 bg-warning-surface/40 px-2")}>
      <div className="min-w-0 flex-1">
        <p className="text-table font-medium">{l.item}</p>
        {l.spec ? <p className="text-label text-muted-foreground">{l.spec}</p> : null}
        {l.ev?.e || l.src === "opt" ? (
          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-label text-muted-foreground">
            <Tag kind={l.ev?.src === "you" ? "you" : l.ev ? "form" : "opt"}>{l.ev ? EVIDENCE[l.ev.src] ?? "From form" : "Optional"}</Tag>
            {l.ev?.e}
            {l.ev?.chk && !w.readOnly ? <button type="button" className="text-link-foreground hover:underline" onClick={() => up((x) => { const e = x.sp[l.key]; if (e) e.chk = false; })}>This is correct</button> : null}
          </p>
        ) : null}
      </div>
      <Segmented label={`Who supplies ${l.item}`} value={l.sp} options={SUPPLY} disabled={w.readOnly} onChange={(s) => up((x) => setSupply(x, l.key, s))} />
    </div>
  );
  return (
    <div className="flex flex-col gap-4">
      <StepHead icon={ListChecks} title="Who supplies what">Customer items are listed with the specification they must meet, and are not priced. Not needed items are left out.</StepHead>
      <PartSwitch w={w} />
      {w.part === "machine" ? (
        <WField id="q-pre" label="Start from" hint="Changing this resets the choices below, except customer items.">
          <select id="q-pre" className={cn(selectClass, "sm:w-80")} disabled={w.readOnly} value={q.pre} onChange={(e) => up((x) => { x.pre = e.target.value; for (const k of Object.keys(x.sp)) if (x.sp[k]?.s !== "C") delete x.sp[k]; })}>
            {Object.entries(SCOPE_PRESETS).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}
          </select>
        </WField>
      ) : null}
      <div className="grid grid-cols-3 gap-2">
        <Stat icon={Check} label="Testron" value={D.lines.length} />
        <Stat icon={UserRound} label="Customer" value={D.cust.length} />
        <Stat icon={CircleSlash} label="Not needed" value={D.none.length} />
      </div>
      {D.g.fl.map((x, i) => <Flag key={i} icon={AlertTriangle}>{x}</Flag>)}
      {check.length ? (
        <Card>
          <CardTitle icon={AlertTriangle} action={w.readOnly ? null : <Button size="sm" variant="secondary" onClick={() => up((x) => { for (const e of Object.values(x.sp)) e.chk = false; })}><CheckCircle2 aria-hidden />All Are Correct</Button>}>Check first ({check.length})</CardTitle>
          <p className="mt-1 text-label text-muted-foreground">Read from the customer's own words in the form.</p>
          <div className="mt-2">{check.map(row)}</div>
        </Card>
      ) : null}
      {groups.map((G) => {
        const lines = D.all.filter((l) => l.grp === G && !l.ev?.chk);
        if (!lines.length) return null;
        return (
          <Card key={G}>
            <CardTitle
              icon={Boxes}
              action={lines.length > 2 && !w.readOnly ? (
                <span className="flex flex-wrap items-center gap-1 text-label text-muted-foreground">Set all:
                  {SUPPLY.map(([s, label]) => <button key={s} type="button" className="rounded px-1.5 py-0.5 text-link-foreground hover:bg-accent" onClick={() => up((x) => { for (const l of D.all) if (l.grp === G && l.src !== "opt") setSupply(x, l.key, s); })}>{label}</button>)}
                </span>
              ) : null}
            >{G}</CardTitle>
            <div className="mt-2">{lines.map(row)}</div>
          </Card>
        );
      })}
      {!w.readOnly ? (
        <Card>
          <CardTitle icon={Plus}>Add anything else</CardTitle>
          <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto_auto]">
            <Input aria-label="Item" placeholder="Item, such as premixer" maxLength={200} value={item.name} onChange={(e) => setItem({ ...item, name: e.target.value })} />
            <Input aria-label="Specification" placeholder="Specification" maxLength={300} value={item.spec} onChange={(e) => setItem({ ...item, spec: e.target.value })} />
            <select aria-label="Supplied by" className={selectClass} value={item.who} onChange={(e) => setItem({ ...item, who: e.target.value as Supply })}>
              <option value="C">Customer supplies</option>
              <option value="T">Testron supplies</option>
            </select>
            <Button disabled={!item.name.trim()} onClick={() => { const key = uid("add-"); up((x) => { x.add.push({ key, item: item.name.trim(), spec: item.spec.trim(), m: "none", moc: "Not applicable", qty: 1, unit: "no." }); x.sp[key] = { s: item.who, src: "you", e: "Added by you", chk: false }; }); setItem({ name: "", spec: "", who: item.who }); }}><Plus aria-hidden />Add Item</Button>
          </div>
        </Card>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------- 5. Bill of materials

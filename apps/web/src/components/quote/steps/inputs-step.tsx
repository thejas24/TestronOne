import {
AlertTriangle,ClipboardList,Cog,Layers,ListChecks,SlidersHorizontal
} from "lucide-react";
import { useEffect,useState } from "react";
import { PART_FORMATS,PART_NAMES,inputFields,quoteModels,quoteReview,type DerivedPart,type InputOption } from "@testron/shared/quotation";
import { selectClass } from "@/components/company-fields";
import { CardTitle } from "@/components/company/card-title";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { ModelChooser } from "../model-bits";
import { Flag,StepHead,WField } from "../quote-ui";
import { BarrelsCard,PartSwitch,usePartUpdate,type WizardCtx } from "./shared";

// ---------------------------------------------------------------- 3. Inputs and model

export function InputsStep({ w }: { w: WizardCtx }) {
  const up = usePartUpdate(w);
  const q = w.state.q[w.part]!;
  const D = w.D;
  const fields = inputFields(w.part, w.state.m.rules);
  const models = quoteModels(w.ctx);
  const mismatch = w.part === "machine" ? quoteReview(w.ctx, w.state, w.built).find((i) => i.code === "model_mismatch") : undefined;
  const notes = q.notes ?? [];
  return (
    <div className="flex flex-col gap-4">
      <StepHead icon={SlidersHorizontal} title="Inputs and model">These answers work out the bill of materials, the technical pages and the checks.</StepHead>
      <PartSwitch w={w} />
      {notes.length ? (
        <Card>
          <CardTitle icon={ListChecks}>Check these points from the form</CardTitle>
          <div className="mt-2 flex flex-col gap-1.5">
            {notes.map((n, i) => (
              <label key={i} className="flex items-start gap-2 text-table">
                <input type="checkbox" className="mt-1 accent-primary" disabled={w.readOnly} checked={n.ok} onChange={(e) => w.update((s) => { const x = s.q[w.part]?.notes?.[i]; if (x) x.ok = e.target.checked; }, true)} />
                <span className={cn(n.ok && "text-muted-foreground line-through")}>{n.t}</span>
              </label>
            ))}
          </div>
        </Card>
      ) : null}
      {w.part === "machine" ? (
        <Card>
          <CardTitle icon={Cog}>Machine model</CardTitle>
          <div className="mt-3"><ModelChooser w={w} /></div>
          {q.mm ? null : <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <WField id="q-model" label="Model" tag="master" hint={models.length ? "Older model list (Masters → Quotations): the subject, the summary row and the specification sheet use it when no catalogue model is chosen." : "Choose a catalogue model above."}>
              <select id="q-model" className={selectClass} disabled={w.readOnly} value={w.state.doc?.models?.machine ?? ""} onChange={(e) => w.update((s) => { s.doc ??= {}; s.doc.models = { ...s.doc.models, machine: e.target.value || undefined }; })}>
                <option value="">Choose…</option>
                {models.map((m) => <option key={m.name} value={m.name}>{m.name}</option>)}
              </select>
            </WField>
            <div className="flex flex-col justify-end text-table text-muted-foreground">
              Inputs work out Ø{String(D.g.x.d ?? "–")} mm, L/D {String(D.g.x.ld ?? "–")}, {String(D.g.x.mot ?? "–")} kW.
            </div>
          </div>}
          {mismatch ? <div className="mt-3"><Flag icon={AlertTriangle}>{mismatch.message}</Flag></div> : null}
        </Card>
      ) : null}
      <Card>
        <CardTitle icon={SlidersHorizontal}>{PART_NAMES[w.part]} inputs</CardTitle>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {fields.filter((f) => f.kind !== "chk").map((f) => {
            const v = q.v[f.id];
            const id = `in-${f.id}`;
            return (
              <WField key={f.id} id={id} label={f.label} tag={q.from?.[f.id] ? "form" : "you"} hint={f.help}>
                {f.id === "ld" && w.part === "machine" && w.state.m.rules.BL ? (
                  <LdField id={id} options={f.options} value={String(v ?? "")} readOnly={w.readOnly} onChange={(val) => up((x) => { x.v.ld = val; })} />
                ) : f.kind === "sel" ? (
                  <select id={id} className={selectClass} disabled={w.readOnly} value={String(v ?? "")} onChange={(e) => up((x) => { x.v[f.id] = e.target.value; })}>
                    {f.options.map((o) => { const [a, b] = Array.isArray(o) ? o : [o, o]; return <option key={String(a)} value={String(a)}>{String(b)}</option>; })}
                  </select>
                ) : (
                  <Input id={id} disabled={w.readOnly} inputMode={f.kind === "num" ? "decimal" : undefined} value={String(v ?? "")} onChange={(e) => up((x) => { x.v[f.id] = e.target.value; })} />
                )}
              </WField>
            );
          })}
        </div>
        {fields.filter((f) => f.kind === "chk").map((f) => {
          const v = Array.isArray(q.v[f.id]) ? (q.v[f.id] as string[]) : [];
          return (
            <fieldset key={f.id} className="mt-4">
              <legend className="text-table font-medium">{f.label}</legend>
              <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
                {f.options.map((o) => {
                  const val = String(Array.isArray(o) ? o[0] : o);
                  return (
                    <label key={val} className="flex items-center gap-2 text-table">
                      <input type="checkbox" className="accent-primary" disabled={w.readOnly} checked={v.includes(val)} onChange={(e) => up((x) => { const cur = Array.isArray(x.v[f.id]) ? (x.v[f.id] as string[]) : []; x.v[f.id] = e.target.checked ? [...cur, val] : cur.filter((y) => y !== val); })} />
                      {String(Array.isArray(o) ? o[1] : o)}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          );
        })}
      </Card>
      {w.part === "machine" && w.state.m.rules.BL ? <BarrelsCard w={w} /> : null}
      {PART_FORMATS[w.part].extra.length ? (
        <Card>
          <CardTitle icon={ClipboardList}>Other details</CardTitle>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {PART_FORMATS[w.part].extra.map(([k, label]) => (
              <WField key={k} id={`x-${k}`} label={label} tag="form">
                <Input id={`x-${k}`} disabled={w.readOnly} value={String(q.x[k] ?? "")} onChange={(e) => up((x) => { x.x[k] = e.target.value; })} />
              </WField>
            ))}
          </div>
        </Card>
      ) : null}
      <LiveBox D={D} />
    </div>
  );
}

/** CHG-000075: L/D from the standard list, or Custom with a whole number of your own (16–80). */
function LdField({ id, options, value, readOnly, onChange }: { id: string; options: readonly InputOption[]; value: string; readOnly: boolean; onChange: (v: string) => void }) {
  const list = options.map((o) => String(Array.isArray(o) ? o[0] : o));
  const [custom, setCustom] = useState(!list.includes(value));
  const [text, setText] = useState(value);
  // Follow the saved value when something else changes it (form answers, house defaults, Start Over).
  useEffect(() => {
    if (value === text) return;
    setText(value);
    setCustom(!list.includes(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  const n = Number(text);
  const bad = custom && !(Number.isInteger(n) && n >= 16 && n <= 80);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex gap-2">
        <select id={id} className={selectClass} disabled={readOnly} value={custom ? "custom" : value} onChange={(e) => { if (e.target.value === "custom") { setCustom(true); setText(value); } else { setCustom(false); onChange(e.target.value); } }}>
          {list.map((o) => <option key={o} value={o}>{o}</option>)}
          <option value="custom">Custom…</option>
        </select>
        {custom ? <Input aria-label="Custom L/D" inputMode="numeric" className="w-24 shrink-0" disabled={readOnly} value={text} onChange={(e) => { const t = e.target.value.replace(/\D/g, "").slice(0, 3); setText(t); onChange(t); }} /> : null}
      </div>
      {bad ? <span className="text-label text-warning-foreground">Enter a whole number from 16 to 80. The quotation can't be submitted until you do.</span> : null}
    </div>
  );
}

/** CHG-000085: short codes for barrels in the narrow strip, with a key below; own types use their initials. */
const BARREL_CODES: Record<string, string> = { Feed: "F", Closed: "C", Vent: "V", Side: "S", Vac: "VV" };
const BARREL_NAMES: Record<string, string> = { Feed: "Feed", Closed: "Closed", Vent: "Atmospheric vent", Side: "Side feed", Vac: "Vacuum vent" };
const barrelCode = (s: { t: string }) => BARREL_CODES[s.t] ?? s.t.split(/\s+/).map((w) => w[0]?.toUpperCase() ?? "").join("").slice(0, 3);

/** What the inputs work out (POC "What it generates"). */
function LiveBox({ D }: { D: DerivedPart }) {
  const g = D.g;
  const codes = D.type === "machine";
  return (
    <Card>
      <CardTitle icon={Layers}>What the inputs work out</CardTitle>
      {g.strip.length ? (
        <div className="mt-3 flex overflow-hidden rounded-md border border-border" aria-label="Barrel layout">
          {g.strip.map((s, i) => (
            <div key={i} title={s.t} style={{ flex: `${s.g || 1} 1 0` }} className={cn("min-w-0 border-r border-border px-1 py-1.5 text-center text-[11px] last:border-r-0", s.c ? "bg-primary/10" : "bg-muted/30")}>
              <b className="block tabular-nums">{s.n ?? i + 1}</b>
              <span className="block truncate text-muted-foreground">{codes ? barrelCode(s) : s.t}</span>
            </div>
          ))}
        </div>
      ) : null}
      {codes ? <p className="mt-1.5 text-label text-muted-foreground">{[...new Map(g.strip.map((s) => [s.t, `${barrelCode(s)} ${BARREL_NAMES[s.t] ?? s.t}`])).values()].join(" · ")}</p> : null}
      {g.cap ? <p className="mt-1.5 text-label text-muted-foreground">{g.cap}</p> : null}
      {g.fl.length ? <div className="mt-3 flex flex-col gap-2">{g.fl.map((x, i) => <Flag key={i} icon={AlertTriangle}>{x}</Flag>)}</div> : null}
      <dl className="mt-3 grid gap-2 sm:grid-cols-2">
        {g.calc.map((c, i) => (
          <div key={i} className="rounded-md border border-border px-3 py-2">
            <dt className="text-label text-muted-foreground">{c[0]}</dt>
            <dd className="text-table font-semibold">{String(c[1])}</dd>
            <dd className="text-label text-muted-foreground">{c[2]}</dd>
          </div>
        ))}
        <div className="rounded-md border border-border px-3 py-2">
          <dt className="text-label text-muted-foreground">Bill of materials</dt>
          <dd className="text-table font-semibold">{D.lines.length} lines</dd>
          <dd className="text-label text-muted-foreground">{D.groups.join(", ")}</dd>
        </div>
      </dl>
      <p className="mt-3 text-label text-muted-foreground">Rules and limits come from Masters → Quotations → Suggestion rules. Engineering confirms the result.</p>
    </Card>
  );
}

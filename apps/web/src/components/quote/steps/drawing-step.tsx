import { PencilRuler,RotateCcw } from "lucide-react";
import { DRAWING_PARTS,barrelPurposes,drawExtruder,type PartState } from "@testron/shared/quotation";
import { CardTitle } from "@/components/company/card-title";
import { Notice } from "@/components/page-chips";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StepHead,WField } from "../quote-ui";
import { BarrelsCard,type WizardCtx } from "./shared";

// ---------------------------------------------------------------- 6. Drawing (machinery)

/** CHG-000083: an <img> shows an SVG only with its namespace; the shared drawings are made for inline use and leave it out. */
const svgDataUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.startsWith("<svg ") && !svg.includes("xmlns=") ? svg.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ') : svg)}`;

export function DrawingStep({ w }: { w: WizardCtx }) {
  const D = w.built.derived.machine;
  if (!D || !D.dr) return <Notice icon={PencilRuler}>The drawing is for machinery only.</Notice>;
  const dr = D.dr;
  const upm = (change: (q: PartState) => void) => w.update((s) => { const q = s.q.machine; if (q) change(q); });
  const svg = drawExtruder(barrelPurposes(D.g.strip), String(D.g.x.ld ?? ""), dr, D.g.strip.map((c) => c.len ?? 4));
  const q = w.state.q.machine;
  return (
    <div className="flex flex-col gap-4">
      <StepHead icon={PencilRuler} title="Machine drawing">Barrel changes also update the barrel table, inputs and BOM. Equipment and labels change the drawing only.</StepHead>
      <Card>
        <img alt="General arrangement drawing" className="w-full rounded-md border border-border bg-white" src={svgDataUrl(svg)} />
      </Card>
      <BarrelsCard w={w} />
      <Card>
        <CardTitle icon={PencilRuler}>Equipment and labels</CardTitle>
        <p className="mt-1 text-label text-muted-foreground">Clear a label to hide its text.</p>
        <div className="mt-3 flex flex-col gap-2">
          {DRAWING_PARTS.map(([k]) => {
            const p = dr.p[k];
            if (!p) return null;
            return (
              <div key={k} className="grid items-center gap-2 sm:grid-cols-[14rem_1fr]">
                <label className="flex items-center gap-2 text-table">
                  <input type="checkbox" className="accent-primary" disabled={w.readOnly || !p.ok} checked={p.show} onChange={(e) => upm((x) => { x.dr ??= {}; x.dr.show = { ...x.dr.show, [k]: e.target.checked }; })} />
                  {p.def}
                </label>
                {p.ok ? <Input aria-label={`Label for ${p.def}`} maxLength={24} disabled={w.readOnly} value={p.text} onChange={(e) => upm((x) => { x.dr ??= {}; x.dr.text = { ...x.dr.text, [k]: e.target.value }; })} /> : <span className="text-label text-muted-foreground">Not in this quotation</span>}
              </div>
            );
          })}
          <label className="flex items-center gap-2 text-table"><input type="checkbox" className="accent-primary" disabled={w.readOnly} checked={dr.nums} onChange={(e) => upm((x) => { x.dr = { ...x.dr, nums: e.target.checked }; })} />Barrel numbers</label>
          <label className="flex items-center gap-2 text-table"><input type="checkbox" className="accent-primary" disabled={w.readOnly} checked={dr.dim} onChange={(e) => upm((x) => { x.dr = { ...x.dr, dim: e.target.checked }; })} />L/D dimension line</label>
          <WField id="dr-cap" label="Caption">
            <Input id="dr-cap" maxLength={60} disabled={w.readOnly} value={dr.cap} onChange={(e) => upm((x) => { x.dr = { ...x.dr, cap: e.target.value }; })} />
          </WField>
        </div>
        <div className="mt-3">
          <Button size="sm" variant="secondary" disabled={w.readOnly || !(q?.bl || q?.dr)} onClick={() => upm((x) => { delete x.bl; delete x.blLd; delete x.dr; })}><RotateCcw aria-hidden />Reset to Generated Drawing</Button>
        </div>
      </Card>
    </div>
  );
}

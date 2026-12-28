import { FileText,Layers,Undo2 } from "lucide-react";
import { CardTitle } from "@/components/company/card-title";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { StepHead,Tag,textareaClass } from "../quote-ui";
import { PartSwitch,usePartUpdate,type WizardCtx } from "./shared";

export function SectionsStep({ w }: { w: WizardCtx }) {
  const up = usePartUpdate(w);
  return (
    <div className="flex flex-col gap-4">
      <StepHead icon={FileText} title="Technical sections">One point on each line. Lines written as "Label: value" print as a table. Company profile and standard terms come from Masters.</StepHead>
      <PartSwitch w={w} />
      {w.D.sec.map((s, i) =>
        s.t === "Materials of construction" ? (
          <Card key={s.t}>
            <CardTitle icon={Layers}>{s.t}</CardTitle>
            <p className="mt-1 text-label text-muted-foreground">Follows the bill of materials: {s.x.split("\n").join("; ")}</p>
          </Card>
        ) : (
          <Card key={s.t}>
            <CardTitle
              icon={FileText}
              action={<span className="flex items-center gap-2">{s.stale ? <span className="text-label text-warning-foreground">Inputs changed since your edit</span> : null}<Tag kind={s.ed ? "edited" : "rule"}>{s.ed ? "Edited by you" : "Generated"}</Tag></span>}
            >
              <label htmlFor={`sec-${i}`}>{s.t}</label>
            </CardTitle>
            <textarea id={`sec-${i}`} className={cn(textareaClass, "mt-2")} disabled={w.readOnly} rows={Math.max(3, s.x.split("\n").length + 1)} value={s.x} onChange={(e) => up((x) => { if (e.target.value === s.b) delete x.se[s.t]; else x.se[s.t] = { v: e.target.value, b: s.b }; })} />
            {s.ed && !w.readOnly ? <button type="button" className="mt-1 inline-flex items-center gap-1 text-label text-link-foreground hover:underline" onClick={() => up((x) => { delete x.se[s.t]; })}><Undo2 className="size-3" aria-hidden />Use generated text</button> : null}
          </Card>
        ),
      )}
    </div>
  );
}

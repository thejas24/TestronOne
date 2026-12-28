import { BookOpen,Files } from "lucide-react";
import { PART_NAMES,PART_PAGES,QUOTE_PAGE_TOGGLES,quoteAnnex } from "@testron/shared/quotation";
import { CardTitle } from "@/components/company/card-title";
import { Notice } from "@/components/page-chips";
import { Card } from "@/components/ui/card";
import { PART_ICONS } from "../quote-meta";
import { StepHead } from "../quote-ui";
import { parts,type WizardCtx } from "./shared";

// ---------------------------------------------------------------- 8. Pages

export function PagesStep({ w }: { w: WizardCtx }) {
  const list = parts(w.state);
  const first = list[0] ? w.state.q[list[0]] : undefined;
  const annex = quoteAnnex(w.ctx, w.state);
  const toggle = (label: string, checked: boolean, onChange: (v: boolean) => void, note?: string, disabled?: boolean) => (
    <label key={label} className="flex items-start gap-2 py-1.5 text-table">
      <input type="checkbox" className="mt-1 accent-primary" disabled={w.readOnly || disabled} checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}{note ? <span className="block text-label text-muted-foreground">{note}</span> : null}</span>
    </label>
  );
  return (
    <div className="flex flex-col gap-4">
      <StepHead icon={Files} title="Pages">Section numbers, contents and cross-references update by themselves. Customer details, the offer, the terms and the standard terms are always included.</StepHead>
      <Card>
        <CardTitle icon={BookOpen}>Whole quotation</CardTitle>
        <div className="mt-2">
          {QUOTE_PAGE_TOGGLES.map(([k, label]) => toggle(label, first?.on[k] !== false, (v) => w.update((s) => { for (const p of parts(s)) { const q = s.q[p]; if (q) q.on[k] = v; } })))}
        </div>
      </Card>
      {list.map((p) => {
        const q = w.state.q[p]!;
        const Icon = PART_ICONS[p];
        return (
          <Card key={p}>
            <CardTitle icon={Icon}>{PART_NAMES[p]}</CardTitle>
            <div className="mt-2">
              {PART_PAGES[p].map(([k, label]) => toggle(label, q.on[k] !== false, (v) => w.update((s) => { const x = s.q[p]; if (x) x.on[k] = v; }), k === "makes" ? "Printed when the Component Makes master has rows." : undefined))}
              {toggle("Annexure: Requirement Record", q.on.annex === true && !!annex[p], (v) => w.update((s) => { const x = s.q[p]; if (x) x.on.annex = v; }), annex[p] ? "Every answer the customer gave in the requirement form." : "Needs answers in the lead's requirement form.", !annex[p])}
            </div>
          </Card>
        );
      })}
      <Notice icon={Files}>Photos come with the photo library. Until then the pages show line drawings.</Notice>
    </div>
  );
}

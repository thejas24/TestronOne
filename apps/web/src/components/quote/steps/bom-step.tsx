import { Boxes,Cog,Package,Undo2,UserRound,X } from "lucide-react";
import { useState } from "react";
import { MATERIALS,materialKindLabel,productRateIn,type DerivedLine,type PartState } from "@testron/shared/quotation";
import { selectClass,useMasterLabel } from "@/components/company-fields";
import { CardTitle } from "@/components/company/card-title";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { notify } from "@/lib/notify";
import { ProductLink,ProductPicker,productDisplay } from "../catalogue-bits";
import { changedFromModel,ModelBomPanel,useModelDiff } from "../model-bits";
import { StepHead,Tag } from "../quote-ui";
import { PartSwitch,setSupply,uid,usePartUpdate,type WizardCtx } from "./shared";

/**
 * CHG-000081: an added line's material type (Bearings, Seals, a type of the Materials master…), so its
 * material comes from that type's list. Changing it picks the list's first material.
 */
function AddedMaterialType({ w, lineKey }: { w: WizardCtx; lineKey: string }) {
  const up = usePartUpdate(w);
  const lists: Record<string, readonly string[]> = w.state.m.materials ?? MATERIALS;
  const added = w.state.q[w.part]?.add.find((a) => a.key === lineKey);
  if (!added) return null;
  const kinds = ["none", ...Object.keys(lists).filter((k) => k !== "none" && lists[k]?.length)];
  if (!kinds.includes(added.m)) kinds.push(added.m);
  return (
    <select aria-label="Material type" className={selectClass} disabled={w.readOnly} value={added.m} onChange={(e) => {
      const m = e.target.value;
      up((x) => {
        const a = x.add.find((y) => y.key === lineKey);
        if (!a) return;
        a.m = m;
        a.moc = (lists[m] ?? MATERIALS.none)[0] ?? a.moc;
        if (x.e[lineKey]) { delete x.e[lineKey].moc; if (!Object.keys(x.e[lineKey]).length) delete x.e[lineKey]; }
      });
    }}>
      {kinds.map((k) => <option key={k} value={k}>{materialKindLabel(k)}</option>)}
    </select>
  );
}

const SRC_TAG: Record<string, "rule" | "tpl" | "man" | "form" | "opt"> = { rule: "rule", tpl: "tpl", man: "man", form: "form", opt: "opt" };

export function BomStep({ w }: { w: WizardCtx }) {
  const up = usePartUpdate(w);
  const makeLabel = useMasterLabel("make");
  const D = w.D;
  const { live, diff } = useModelDiff(w);
  const edit = (l: DerivedLine, field: "item" | "spec" | "moc" | "qty", value: string) =>
    up((x) => {
      const gen = D.g.L.find((g) => g.key === l.key);
      const base = gen ? gen[field] : x.add.find((a) => a.key === l.key)?.[field];
      const e = (x.e[l.key] ??= {});
      if (String(base ?? "") === value) {
        delete e[field];
        if (!Object.keys(e).length) delete x.e[l.key];
      } else e[field] = { v: value, b: base ?? "" };
    });
  const row = (l: DerivedLine) => {
    const edited = l.ed && l.src !== "man";
    return (
      <div key={l.key} className="border-t border-border py-2.5">
        <div className="grid gap-2 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.4fr)_minmax(0,1fr)_5rem_auto]">
          <Input aria-label="Item" disabled={w.readOnly} value={l.item} onChange={(e) => edit(l, "item", e.target.value)} />
          <Input aria-label="Specification" placeholder="Specification" disabled={w.readOnly} value={l.spec} onChange={(e) => edit(l, "spec", e.target.value)} />
          <div className="flex min-w-0 flex-col gap-1">
            {l.src === "man" ? <AddedMaterialType w={w} lineKey={l.key} /> : null}
            <select aria-label="Material" className={selectClass} disabled={w.readOnly} value={l.moc} onChange={(e) => edit(l, "moc", e.target.value)}>
              {(l.mocs.includes(l.moc) ? l.mocs : [l.moc, ...l.mocs]).map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div className="flex items-center gap-1.5">
            <Input aria-label="Quantity" inputMode="decimal" disabled={w.readOnly} value={String(l.qty)} onChange={(e) => edit(l, "qty", e.target.value)} />
            <span className="shrink-0 text-label text-muted-foreground">{l.unit}</span>
          </div>
          <Button size="sm" variant="ghost" aria-label={`Mark ${l.item} as not needed`} title="Not needed" disabled={w.readOnly} onClick={() => up((x) => setSupply(x, l.key, "N"))}><X aria-hidden /></Button>
        </div>
        <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-label text-muted-foreground">
          <Tag kind={edited ? "edited" : (SRC_TAG[l.src] ?? "rule")} />
          {l.why}
          {edited && !w.readOnly ? <button type="button" className="inline-flex items-center gap-1 text-link-foreground hover:underline" onClick={() => up((x) => { delete x.e[l.key]; })}><Undo2 className="size-3" aria-hidden />Use generated values</button> : null}
          {l.old.length ? <span className="text-warning-foreground">Inputs have changed. The rule now gives: {l.old.map((o) => String(o[1])).join(", ")}</span> : null}
          {l.src === "man" && !w.readOnly ? <GroupSelect w={w} line={l} /> : null}
          {changedFromModel(diff, l.key) ? <span className="inline-flex items-center gap-1 rounded-full bg-warning-surface px-2 py-0.5 text-warning-foreground"><Cog className="size-3" aria-hidden />{changedFromModel(diff, l.key)}</span> : null}
          {l.sp === "T" ? (
            <ProductLink
              entityId={w.entityId}
              currency={w.ctx.currency}
              item={l.item}
              linked={!!w.state.q[w.part]?.pl?.[l.key]}
              text={w.state.q[w.part]?.pd?.[l.key]}
              readOnly={w.readOnly}
              onLink={(p) => up((x) => { (x.pl ??= {})[l.key] = p.id; (x.pd ??= {})[l.key] = productDisplay(p, makeLabel); })}
              onUnlink={() => up((x) => { if (x.pl) delete x.pl[l.key]; if (x.pd) delete x.pd[l.key]; })}
            />
          ) : null}
        </p>
      </div>
    );
  };
  return (
    <div className="flex flex-col gap-4">
      <StepHead icon={Boxes} title="Bill of materials">Each line shows why it is there. Your edits stay if the inputs change later. Reasons are never printed.</StepHead>
      <PartSwitch w={w} />
      <ModelBomPanel w={w} live={live} diff={diff} />
      {D.groups.map((G, i) => (
        <Card key={G}>
          <CardTitle icon={Boxes}>{String.fromCharCode(65 + i)}. {G}</CardTitle>
          <div className="mt-2">{D.lines.filter((l) => l.grp === G).map(row)}</div>
        </Card>
      ))}
      {D.cust.length ? (
        <Card>
          <CardTitle icon={UserRound}>Supplied by customer</CardTitle>
          <p className="mt-1 text-label text-muted-foreground">Listed with the specification they must meet. Not priced.</p>
          <div className="mt-2">{D.cust.map(row)}</div>
        </Card>
      ) : null}
      <p className="text-table text-muted-foreground">
        {D.none.length} {D.none.length === 1 ? "item is" : "items are"} marked Not needed.{" "}
        <button type="button" className="text-link-foreground hover:underline" onClick={() => w.goStep("scope")}>Change them in Scope</button>
      </p>
      {!w.readOnly ? <ItemList w={w} /> : null}
    </div>
  );
}

const ADDITIONAL = "Additional items";

/** CHG-000073: the BOM groups an added line can join: the part's own groups, then Additional items. */
function bomGroups(w: WizardCtx): string[] {
  return [...new Set([...w.D.g.L.map((l) => l.grp), ...w.D.groups].filter((g) => g !== ADDITIONAL)), ADDITIONAL];
}

/** A group the scope preset leaves out must not hide a line the user put there: it stays Testron supply unless the user chose otherwise. */
function keepSupplied(q: PartState, key: string) {
  if (!q.sp[key]) setSupply(q, key, "T");
}

/** Moves a line added from the item list into another BOM group. Machine model lines keep their model group. */
function GroupSelect({ w, line }: { w: WizardCtx; line: DerivedLine }) {
  const up = usePartUpdate(w);
  const added = w.state.q[w.part]?.add.find((a) => a.key === line.key);
  if (!added || added.ml != null) return null;
  return (
    <select
      aria-label={`BOM group for ${line.item}`}
      className={cn(selectClass, "h-7 w-auto py-0 text-label")}
      value={added.g || ADDITIONAL}
      onChange={(e) => {
        const to = e.target.value;
        const from = added.g || ADDITIONAL;
        up((x) => {
          const a = x.add.find((y) => y.key === line.key);
          if (!a) return;
          if (to === ADDITIONAL) delete a.g;
          else a.g = to;
          keepSupplied(x, line.key);
        });
        if (w.state.q[w.part]?.mode === "group") notify.warning("Check the group prices", `Prices are per group: look at the prices of ${from} and ${to} on the Price step.`);
      }}
    >
      {bomGroups(w).map((g) => <option key={g} value={g}>{g}</option>)}
    </select>
  );
}

/** The item catalogue (Catalogue → Products): adds a line linked to its product, with its default rate in the quote currency. */
function ItemList({ w }: { w: WizardCtx }) {
  const up = usePartUpdate(w);
  const makeLabel = useMasterLabel("make");
  const [added, setAdded] = useState<number[]>([]);
  const [group, setGroup] = useState(ADDITIONAL);
  const groups = bomGroups(w);
  const into = groups.includes(group) ? group : ADDITIONAL;
  const cur = w.ctx.currency;
  return (
    <Card>
      <CardTitle icon={Package}>Item list</CardTitle>
      <p className="mt-1 text-label text-muted-foreground">Added items join the bill of materials in the group chosen below, linked to their product, with their rate in {cur}: the product's own {cur} rate, else {w.ctx.fx && w.ctx.fx.currency !== w.ctx.fx.base ? `its ${w.ctx.fx.base} rate converted at this quotation's rate` : "none"}.</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label htmlFor="item-group" className="text-table font-medium">Add to</label>
        <select id="item-group" className={cn(selectClass, "w-auto")} value={into} onChange={(e) => setGroup(e.target.value)}>
          {groups.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
      </div>
      <div className="mt-3">
        <ProductPicker
          entityId={w.entityId}
          currency={cur}
          fx={w.ctx.fx}
          actionLabel="Add"
          picked={added}
          onPick={(p) => {
            const key = uid("cat-");
            const priced = productRateIn(p.prices, w.ctx.fx && w.ctx.fx.currency === cur ? w.ctx.fx : { base: cur, currency: cur, rate: null });
            const rate = priced?.rate;
            up((x) => {
              x.add.push({ key, item: p.description, spec: [p.code, p.source === "bought_in" ? [makeLabel(p.makeCode), p.model].filter(Boolean).join(" ") : ""].filter(Boolean).join(" · "), m: "none", moc: p.material || MATERIALS.none[0] || "Not applicable", qty: 1, unit: p.unit, ...(into !== ADDITIONAL ? { g: into } : {}) });
              if (into !== ADDITIONAL) keepSupplied(x, key);
              if (rate !== undefined) x.pr[key] = String(rate);
              if (p.hsnCode) x.hs[key] = p.hsnCode;
              (x.pl ??= {})[key] = p.id;
              (x.pd ??= {})[key] = productDisplay(p, makeLabel);
            });
            setAdded([...added, p.id]);
          }}
        />
      </div>
    </Card>
  );
}

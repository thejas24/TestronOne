/**
 * SPEC-0005-ADD-002: what goes on the quotation's pages (port of the section half of the POC's
 * poc/document.js), for one combined quotation with a part per requirement. The POC's page design
 * is kept; the content comes from the masters (company, bank, clauses, makes, models) and from
 * buildQuoteDocument, so the subject, the model's spec heading and every total come from one place.
 *
 * Every text is escaped here. layoutQuotePages (layout.ts) then breaks the sections into A4 pages.
 * Drafts carry a DRAFT mark on every page and are never signed.
 */
import { combineParts, type CombinedOffer, type CommercialSettings, type QuoteChange } from "./combine.js";
import { NOT_APPLICABLE_CODE, chargeCostType, incotermRows, parseIncoterm } from "./incoterms.js";
import { formatMinor, toMinor } from "./decimal.js";
import { buildQuoteDocument, type MachineModel, type QuoteDocument } from "./document.js";
import { defaultBarrels, drawBarrel, drawExtruder, drawGearbox, drawPelletizer, drawScrew, drawShaft } from "./drawings.js";
import { barrelPurposes, type DerivedLine, type DerivedPart } from "./engine.js";
import { PART_FORMATS } from "./formats.js";
import type { PageBlock, PageSection, QuotePageSpec } from "./layout.js";
import type { MasterContent, MasterRow } from "./masters.js";
import { QUOTE_LOGO_DATA_URI, QUOTE_WATERMARK_DATA_URI } from "./pageAssets.js";
import { inputFields } from "./rules.js";
import type { RequirementAnnex } from "./annex.js";
import type { QuotePartType, QuoteState } from "./types.js";

export type QuotePagesInput = {
  state: QuoteState;
  settings: CommercialSettings;
  /** Blank until the number is given at approval; drafts print "Draft". */
  number: string;
  revision: number;
  /** YYYY-MM-DD */
  date: string;
  validityDays: string;
  /** Where the enquiry came from (the owner's "Ref"). */
  reference: string;
  subject?: string;
  preparedBy: string;
  customer: { name: string; address: string; contact: string; email: string; phone: string; taxLabel?: string; taxId?: string };
  masters: { company: MasterContent; bank: MasterContent; clauses: MasterContent; charges: MasterContent; makes: MasterContent; /** CHG-000077 */ incoterms?: MasterContent };
  models: Partial<Record<QuotePartType, MachineModel | null>>;
  signatory: { name: string; title: string } | null;
  draft: boolean;
  /** From Rev 1: what changed since the last issued revision (customer-visible changes are printed). */
  changes?: QuoteChange[] | null;
  /** From Rev 1: every issued revision before this one (date and customer summary), oldest first. */
  history?: Array<{ revision: number; date: string; summary: string }>;
  /** Off by default (owner question): print the old amount next to the new one on the revision page. */
  showOldPrices?: boolean;
  pages?: Partial<Record<"toc" | "profile" | "why", boolean>>;
  /** Answered questions of each part's frozen requirement form; printed when the part's Annexure page is on. */
  annex?: Partial<Record<QuotePartType, RequirementAnnex | null>>;
  images?: { logo?: string; watermark?: string };
};

export type QuotePages = { spec: QuotePageSpec; document: QuoteDocument; offer: CombinedOffer; derived: Partial<Record<QuotePartType, DerivedPart>> };

const ESC: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
/** HTML-escapes any value. */
export const escapeHtml = (s: unknown): string => String(s ?? "").replace(/[&<>"']/g, (c) => ESC[c] ?? c);
const esc = escapeHtml;
const num = (v: unknown): number => {
  const n = parseFloat(String(v ?? "").replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const text = (v: unknown): string => (Array.isArray(v) ? v.join(", ") : v == null ? "" : String(v));
const fill = (t: unknown, v: Record<string, string>) => String(t ?? "").replace(/\{\{(\w+)\}\}/g, (_, k: string) => v[k] ?? "");
/** 2026-12-24 -> 24-12-2026 */
export const dmy = (d: string): string => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? d.split("-").reverse().join("-") : esc(d));
/** As dmy, unescaped, for table cells (which escape their own text). */
const dayText = (d: string): string => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? d.split("-").reverse().join("-") : d);
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const longDate = (d: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
  if (!m) return esc(d);
  const [y, mo, x] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const s = x % 100 > 10 && x % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][x % 10] ?? "th");
  return `${String(x).padStart(2, "0")}<sup style="font-size:9px;line-height:0">${s}</sup> ${MONTHS[mo - 1] ?? ""} ${y}`;
};
const dataUri = (v: string | undefined, fallback: string) => (v && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v) ? v : fallback);

const SHORT: Record<QuotePartType, string> = { machine: "Machinery", spares: "Spares", service: "Service", rnd: "R&D" };

const str = (c: MasterContent, k: string): string => {
  const v = c[k];
  return typeof v === "string" ? v : "";
};
const rowsOf = (c: MasterContent, k: string): MasterRow[] => {
  const v = c[k];
  return Array.isArray(v) ? v : [];
};

// ----- building blocks (POC kv, grid, h3, para) -----
type Cell = string | number;
const html = (h: string): PageBlock => ({ kind: "html", html: h });
const h3 = (t: string) => `<h3>${esc(t)}</h3>`;
const para = (t: string) => (t.trim() ? `<div class="b">${t.split("\n").map((x) => `<p>${esc(x)}</p>`).join("")}</div>` : "");
/** Label / value table. A third element true means the value is already safe HTML. */
const kv = (rows: Array<[string, Cell | null | undefined, boolean?]>, pre = ""): PageBlock => ({
  kind: "table",
  cls: "kv",
  head: "",
  pre,
  rows: rows.filter((r) => r[1] !== "" && r[1] != null).map((r) => `<tr><td>${esc(r[0])}</td><td>${r[2] ? String(r[1]) : esc(r[1])}</td></tr>`),
});
type Col = [string, string?, string?];
const grid = (cols: Col[], rows: Array<string | Cell[]>, o: { cls?: string; pre?: string } = {}): PageBlock => ({
  kind: "table",
  cls: "gr " + (o.cls ?? ""),
  pre: o.pre ?? "",
  head: `<tr>${cols.map((c) => `<th${c[1] ? ` style="width:${c[1]}"` : ""}>${esc(c[0])}</th>`).join("")}</tr>`,
  rows: rows.map((r, i) => (typeof r === "string" ? r : `<tr${i % 2 ? ' class="z"' : ""}>${r.map((c, j) => `<td class="${cols[j]?.[2] ?? ""}">${esc(c)}</td>`).join("")}</tr>`)),
});
const list = (items: string[], one = false) => (items.length ? `<div class="b"><ul class="k${one ? " one" : ""}">${items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : "");

/** Section text: lines written as "Label: value" become a table, anything else a list (POC secBlock). */
function secBlock(D: DerivedPart, t: string): PageBlock | null {
  const s = D.sec.find((x) => x.t === t);
  const a = s ? s.x.split("\n").map((x) => x.trim()).filter(Boolean) : [];
  if (!a.length) return null;
  const p = a.map((x) => {
    const i = x.indexOf(": ");
    return i > 0 && i < 44 ? ([x.slice(0, i), x.slice(i + 2).replace(/^[a-z]/, (c) => c.toUpperCase())] as [string, string]) : null;
  });
  if (a.length > 1 && p.every(Boolean)) return kv(p as Array<[string, string]>, h3(t));
  return html(h3(t) + list(a, true));
}

const payText = (f: DerivedPart["f"]) =>
  [
    [f.p1, "advance along with the purchase order"],
    [f.p2, f.ev2],
    [f.p3, f.ev3],
  ]
    .filter((x) => num(x[0]) > 0)
    .map((x) => `${num(x[0])}% ${text(x[1])}`)
    .join("; ");

const isNotApplicable = (inco: string) => /^Not/.test(inco);
const incoText = (inco: string) => (isNotApplicable(inco) ? inco : "Incoterms® 2020: " + inco);

// ----- pictures (drawings until the photo library comes) -----
type Slot = [string, string];
function slots(D: DerivedPart): Slot[] {
  switch (D.type) {
    case "machine":
      return [["hero", D.dr?.cap || "General arrangement"], ["p1", "Screw and kneading elements"], ["p2", "Twin-screw gearbox"], D.v.pel === "Strand" && D.at("pe") === "T" ? ["p3", "Cooling and pelletizing"] : ["p3", "Barrel section"]];
    case "spares":
      return [["p1", "Screw elements"], ["p2", "Splined shaft"], ["p3", "Barrel section"]];
    case "rnd":
      return [["hero", "Trial line arrangement"]];
    case "service":
      return [["p1", "Screw elements"], ["p2", "Gearbox"], ["p3", "Barrel section"]];
  }
}
function art(D: DerivedPart, id: string, cap: string): string {
  if (id === "hero") return D.type === "machine" ? drawExtruder(barrelPurposes(D.g.strip), String(D.g.x.ld ?? ""), D.dr, D.g.strip.map((c) => c.len ?? 4)) : drawExtruder(defaultBarrels(10), 40);
  if (/crew/.test(cap) && !/gear/.test(cap)) return drawScrew();
  if (/shaft/.test(cap)) return drawShaft();
  if (/gearbox/i.test(cap)) return drawGearbox();
  if (/elletiz/.test(cap)) return drawPelletizer();
  return drawBarrel();
}
function photos(D: DerivedPart, ids: string[]): PageBlock {
  const custNote = D.dr && Object.values(D.dr.p).some((p) => p.show && p.cust);
  const figs = slots(D)
    .filter((s) => ids.includes(s[0]))
    .map(([id, cap]) => `<figure>${art(D, id, cap)}<figcaption>${esc(cap)} (illustration)${id === "hero" && custNote ? ". * Supplied by customer" : ""}</figcaption></figure>`)
    .join("");
  return html(`<div class="b"><div class="ph">${figs}</div></div>`);
}

// ----- part blocks -----
function bomBlock(D: DerivedPart): PageBlock {
  let n = 0;
  const rows: string[] = [];
  D.groups.forEach((G, i) => {
    rows.push(`<tr class="g"><td colspan="5">${String.fromCharCode(65 + i)}. ${esc(G)}</td></tr>`);
    D.lines
      .filter((l) => l.grp === G)
      .forEach((l) => rows.push(`<tr><td class="c">${++n}</td><td>${esc(l.item)}</td><td>${esc(l.spec)}</td><td>${l.moc === "Not applicable" ? "–" : esc(l.moc)}</td><td class="c" style="white-space:nowrap">${esc(l.qty)} ${esc(l.unit)}</td></tr>`));
  });
  return grid([["No.", "40px"], ["Item", "170px"], ["Specification", ""], ["Material", "150px"], ["Qty", "72px"]], rows);
}
const PLAIN_MOC = /^(Not applicable|Bought-out item|Customer supply|As per maker)$/;
function custBlocks(D: DerivedPart): PageBlock[] {
  if (!D.cust.length) return [];
  const rows = D.cust.map((l, i) => [i + 1, l.item, [l.spec, PLAIN_MOC.test(l.moc) ? "" : l.moc].filter(Boolean).join(", "), `${l.qty} ${l.unit}`]);
  const out: PageBlock[] = [grid([["No.", "40px"], ["Supplied by customer", "190px"], ["Required specification", ""], ["Qty", "72px", "c"]], rows, { pre: h3("Items Supplied by Customer") })];
  const c = secBlock(D, "Conditions for customer-supplied items");
  if (c) out.push(c);
  return out;
}
/** Generated items left out of the offer, with whole groups named once (POC notIn). */
function notIn(D: DerivedPart): PageBlock | null {
  const o: string[] = [];
  for (const G of [...new Set(D.all.map((l) => l.grp))]) {
    const a = D.all.filter((l: DerivedLine) => l.grp === G && l.src !== "opt");
    const n = a.filter((l) => l.sp === "N");
    if (!n.length) continue;
    if (n.length === a.length && n.length > 1) o.push(G.toLowerCase());
    else o.push(...n.map((l) => l.item.toLowerCase()));
  }
  return o.length ? html(`<div class="b"><p><b>Not included in this offer:</b> ${esc(o.join(", "))}.</p></div>`) : null;
}
function ganttBlock(D: DerivedPart): PageBlock {
  const w = num(D.f.weeks);
  const k = (x: number) => {
    const y = (x / 100) * w;
    return "W" + (w < 8 ? Math.round(y * 10) / 10 : Math.round(y));
  };
  const rows = D.gantt.map(([a, s, e]) => `<tr><td>${esc(a)}</td><td class="c">${k(s)}</td><td class="c">${k(e)}</td><td><div class="bar"><i style="left:${s}%;width:${e - s}%"></i></div></td></tr>`);
  return grid([["Activity", ""], ["From", "56px", "c"], ["To", "56px", "c"], ["Programme", "330px"]], rows, { cls: "gn", pre: h3(`Programme: ${text(D.f.weeks)} weeks from order, advance and technical clarifications`) });
}
function requirementRows(S: QuoteState, D: DerivedPart): PageBlock {
  const parts = Array.isArray(D.v.parts) ? D.v.parts.map(String) : [];
  const val = (id: string): string => {
    const x = D.v[id];
    if (id === "d") return D.g.x.d ? `${String(D.g.x.d)} mm` : x === undefined || x === "" ? "" : `${text(x)} mm`;
    return text(x);
  };
  const fields = inputFields(D.type, S.m.rules).filter((r) =>
    D.type === "rnd" ? !["poly", "goal"].includes(r.id) : D.type !== "spares" || !((r.id === "wear" && (D.fb || !parts.includes("Screw elements"))) || (r.id === "nb" && (D.fb || !parts.includes("Barrels")))),
  );
  return kv([
    ...(D.form ? [["Requirement form", `TE-QF-${D.form.code}, ${D.form.date}`] as [string, string]] : []),
    ...fields.map((r) => [r.label, val(r.id)] as [string, string]),
    ...PART_FORMATS[D.type].extra.map((e) => [e[1], text(D.f[e[0]])] as [string, string]),
  ]);
}
const formRows = (D: DerivedPart): PageBlock[] => (D.frows.length ? [kv(D.frows, h3("Requirement Details From Your Form"))] : []);
const sx = (D: DerivedPart, k: string): PageBlock[] => (PART_FORMATS[D.type].sec[k] ?? []).map((t) => secBlock(D, t)).filter((b): b is PageBlock => !!b);
const compact = (a: Array<PageBlock | null | undefined | false | "">): PageBlock[] => a.filter((b): b is PageBlock => !!b && (b.kind !== "html" || !!b.html));

type PartSection = [key: string, title: string, blocks: PageBlock[], flow?: PageSection["flow"]];

function machineSections(S: QuoteState, D: DerivedPart, model: QuoteDocument["models"][number] | undefined, makes: MasterRow[]): PartSection[] {
  const x = D.g.x;
  const xs = (k: string) => String(x[k] ?? "");
  const bs = barrelPurposes(D.g.strip);
  const at = D.at;
  const ST = (y: string, t?: string) => (at(y) === "T" ? t || "In our scope" : at(y) === "C" ? "By customer" : "");
  const side = num(x.side);
  const pel = text(D.v.pel);
  const flow: Array<[string, string]> = [
    ["Feeding", at("mf") === "C" ? "Main feeder by customer" : at("mf") === "N" ? "At customer site" : side ? `Main and ${side} side feeder${side > 1 ? "s" : ""}` : "Main feeder"],
    ["Extrusion", `Ø${xs("d")} mm, ${xs("n")} barrels`],
    ...(x.vac ? [["Degassing", "Vacuum venting"] as [string, string]] : []),
    ...(ST("sc") ? [["Screen changer", ST("sc")] as [string, string]] : []),
    ...(ST("mp") ? [["Melt pump", ST("mp")] as [string, string]] : []),
    ...(pel === "Strand"
      ? [
          ...(ST("di") ? [["Strand die", ST("di", `${xs("st")} holes`)] as [string, string]] : []),
          ...(ST("wb") || ST("ak") ? [["Cooling", ST("wb", "Water bath") || ST("ak", "Air knife")] as [string, string]] : []),
          ...(ST("pe") ? [["Pelletizing", ST("pe", "Strand")] as [string, string]] : []),
        ]
      : !ST("di")
        ? []
        : [
            ["Pelletizing", pel] as [string, string],
            (pel === "Die-face, air cooled" ? ["Conveying", "Air and cyclone"] : ["Drying", "Centrifugal dryer"]) as [string, string],
          ]),
    ...(ST("vs") ? [["Classifying", ST("vs", "Vibro classifier")] as [string, string]] : []),
    ...(ST("cv") ? [["Packing", ST("cv", "Conveying and bagging")] as [string, string]] : []),
  ];
  const hk = S.m.rules.HK[xs("d")];
  const modelBlocks: PageBlock[] = [];
  if (model) {
    const summary = model.summary;
    modelBlocks.push(
      summary.length <= 7
        ? grid(summary.map(([l]) => [l, ""] as Col), [summary.map(([, v]) => v)], { pre: h3(`${model.name} Summary`) })
        : kv(summary, h3(`${model.name} Summary`)),
    );
    if (model.spec.length) modelBlocks.push(kv(model.spec, h3(model.specHeading)));
  }
  const groups = [...new Set(makes.map((m) => m.assembly ?? ""))].filter(Boolean);
  const makeRows: string[] = [];
  for (const g of groups) {
    makeRows.push(`<tr class="g"><td colspan="2">${esc(g)}</td></tr>`);
    makes.filter((m) => m.assembly === g).forEach((m) => makeRows.push(`<tr><td>${esc(m.item)}</td><td>${esc(m.make || "To confirm")}</td></tr>`));
  }
  const responsibilities: Cell[][] = [
    ["Machine design, drawings and manufacture", "✓", ""],
    ["Trial at Bengaluru works", "✓", "Witness"],
    ["Trial material", "", "✓"],
    ["Export packing", "✓", ""],
    ["Unloading, shifting and lifting equipment at site", "", "✓"],
    ["Civil work, power, water, air and drain up to machine", "", "✓"],
    ["Wiring and piping within machine", "✓", ""],
    ...(at("in") === "T" ? [["Supervision of erection and commissioning", "✓", "Helpers"]] : [["Erection and commissioning", "", "✓"]]),
    ...(at("tr") === "T" ? [["Operator training", "✓", "Attend"]] : []),
    ...(D.cust.length ? [["Supply of customer items listed in the bill of materials", "", "✓"]] : []),
    ["Import clearance, duties and local taxes", "", "✓"],
  ];
  return [
    ["req", "Project Requirement & Design Basis", compact([html(para("This offer is based on the requirement below. Please confirm these values with your order, as machine sizing and final performance depend on them.")), requirementRows(S, D), ...formRows(D)])],
    [
      "overview",
      "Machine Overview",
      [
        html(para(`Testron co-rotating twin-screw extruder, Ø${xs("d")} mm, L/D ${xs("ld")}, with modular barrels and segmented screws. The arrangement allows the screw, feeding and venting positions to be changed as formulations change.`)),
        photos(D, ["hero"]),
        html(`<div class="b"><div class="st"><div><b>Ø${esc(xs("d"))} mm</b>Screw diameter</div><div><b>${esc(xs("ld"))}</b>L/D ratio</div><div><b>${esc(xs("mot"))} kW</b>Main motor</div><div><b>${esc(xs("o"))} kg/hr</b>Required output</div></div></div>`),
        photos(D, ["p1", "p2", "p3"]),
        html(h3("Process Line") + `<div class="b"><div class="flow">${flow.map((y) => `<div><b>${esc(y[0])}</b>${esc(y[1])}</div>`).join("")}</div></div>`),
      ],
    ],
    [
      "spec",
      "Technical Specification",
      [
        ...modelBlocks,
        ...sx(D, "spec"),
        S.m.rules.BL
          ? // CHG-000075: barrels of mixed lengths, heaters by length.
            grid(
              [["Barrel", "60px", "c"], ["Length", "70px", "c"], ["Process duty", ""], ["Barrel type", ""], ["Heating", "100px", "c"], ["Cooling", "80px", "c"]],
              bs.map((b, i) => {
                const len = D.g.strip[i]?.len ?? 4;
                const per = S.m.rules.HPB?.[String(len)] ?? 0;
                return [i + 1, `${len}D`, b[1], b[2], i ? (per ? `${per} × ${S.m.rules.HW} W` : "None") : "None", "Water"];
              }),
              { pre: h3(`Barrel Arrangement (${xs("n")} barrels, ${xs("ld")} L/D)`) },
            )
          : grid(
              [["Barrel", "60px", "c"], ["Process duty", ""], ["Barrel type", ""], ["Heating", "90px", "c"], ["Cooling", "90px", "c"]],
              bs.map((b, i) => [i + 1, b[1], b[2], i ? (hk === undefined ? "To confirm" : `${hk} kW`) : "None", "Water"]),
              { pre: h3(`Barrel Arrangement (${xs("n")} barrels × 4D)`) },
            ),
      ],
    ],
    ["bom", "Bill of Materials & Scope of Supply", compact([html(para("The items below form the complete scope of supply. Anything not listed is outside this offer.")), bomBlock(D), ...custBlocks(D), notIn(D)])],
    ...(makeRows.length ? [["makes", "Component Makes", [grid([["Item", ""], ["Make", "260px"]], makeRows)], "fit"] as PartSection] : []),
    ["matrix", "Scope, Responsibilities & Exclusions", [...sx(D, "matrix"), grid([["Activity", ""], ["Testron", "90px", "c"], ["Customer", "90px", "c"]], responsibilities, { pre: h3("Responsibilities") })]],
    [
      "project",
      "Project Schedule, Testing & Documentation",
      [
        ganttBlock(D),
        grid(
          [["Works test", "190px"], ["Check", ""], ["Acceptance basis", "190px"]],
          [
            ["Dimensional", "Screw, shaft and barrel dimensions", "Approved drawings"],
            ["No-load run", "Vibration, noise, lube flow, interlocks", "Test protocol"],
            ["Heating and cooling", "All zones to set point", "Test protocol"],
          ],
          { pre: h3("Testing at Our Works") },
        ),
        html(h3("Documents Supplied") + list(["General arrangement and foundation drawing", "Electrical and process diagrams", "Operation and maintenance manual", "Screw configuration sheet", "Material and hardness certificates", "Recommended spares list"])),
      ],
    ],
  ];
}

function partSections(S: QuoteState, D: DerivedPart, model: QuoteDocument["models"][number] | undefined, makes: MasterRow[]): PartSection[] {
  const project: PartSection = ["project", "Project Schedule", [ganttBlock(D)], "fit"];
  switch (D.type) {
    case "machine":
      return machineSections(S, D, model, makes);
    case "spares":
      return [
        ["req", "Machine Identification", compact([html(para("The parts in this offer are made to suit the machine identified below. Please confirm these details and approve the drawings before manufacture.")), requirementRows(S, D), photos(D, ["p1", "p2", "p3"]), ...sx(D, "req"), ...formRows(D)])],
        ["bom", "Bill of Materials", compact([bomBlock(D), ...custBlocks(D), notIn(D)])],
        [
          "quality",
          "Quality, Delivery & Exclusions",
          [
            grid(
              [["Stage", "160px"], ["Check", ""], ["Record supplied", "170px"]],
              [
                ["Raw material", "Grade and heat number", "Mill test certificate"],
                ["Heat treatment", "Hardness on element and shaft", "Hardness report"],
                ["Machining", "Profile, bore, length and spline fit", "Dimensional report"],
                ["Dispatch", "Count, marking and preservation", "Packing list"],
              ],
              { pre: h3("Quality Records") },
            ),
            ...sx(D, "quality"),
          ],
          "fit",
        ],
        project,
      ];
    case "rnd": {
      const basis = requirementRows(S, D);
      return [
        ["req", "Development Brief", compact([...sx(D, "req"), basis.kind === "table" ? { ...basis, pre: h3("Trial Basis") } : basis, ...formRows(D), photos(D, ["hero"])])],
        ["trials", "Trial Plan & Deliverables", sx(D, "trials")],
        ["bom", "Bill of Materials & Resources", compact([bomBlock(D), ...custBlocks(D)]), "fit"],
        project,
      ];
    }
    case "service":
      return [
        ["req", "Machine & Service Request", compact([requirementRows(S, D), photos(D, ["p1", "p2", "p3"]), ...formRows(D)])],
        ["check", "Scope of Service", compact([...sx(D, "check"), html(para("A signed service report is handed over at the end of the visit. It lists findings, measured wear, work done and recommended spares with priority."))])],
        ["bom", "Manpower, Travel & Spares", compact([bomBlock(D), ...custBlocks(D), notIn(D)]), "fit"],
        ["matrix", "Responsibilities & Service Terms", sx(D, "matrix"), "fit"],
        project,
      ];
  }
}

// ----- revision history -----
const INTERNAL_AREAS = new Set(["Calculated values"]);
function changeText(c: QuoteChange, oldPrices: boolean): string {
  const priceOnly = c.area === "Price" && c.field === "amount" && !oldPrices;
  if (c.kind === "added") return `Added${c.to ? `: ${c.to}` : ""}`;
  if (c.kind === "removed") return priceOnly || !c.from ? "Removed" : `Removed: ${c.from}`;
  const field = c.field === "value" || c.field === "line" ? "" : `${c.field[0]?.toUpperCase() ?? ""}${c.field.slice(1)}: `;
  return priceOnly ? `${field}now ${c.to}` : `${field}${c.from || "—"} → ${c.to || "—"}`;
}

/** Pages the wizard can switch on or off: for the whole quotation (kept on every part), then per part. */
export const QUOTE_PAGE_TOGGLES: ReadonlyArray<["toc" | "profile" | "why", string]> = [["toc", "Contents page"], ["profile", "Company Profile"], ["why", "Why Testron Engineering"]];
export const PART_PAGES: Record<QuotePartType, ReadonlyArray<[string, string]>> = {
  machine: [["req", "Project Requirement & Design Basis"], ["overview", "Machine Overview"], ["spec", "Technical Specification"], ["bom", "Bill of Materials & Scope of Supply"], ["makes", "Component Makes"], ["matrix", "Scope, Responsibilities & Exclusions"], ["project", "Project Schedule, Testing & Documentation"]],
  spares: [["req", "Machine Identification"], ["bom", "Bill of Materials"], ["quality", "Quality, Delivery & Exclusions"], ["project", "Project Schedule"]],
  rnd: [["req", "Development Brief"], ["trials", "Trial Plan & Deliverables"], ["bom", "Bill of Materials & Resources"], ["project", "Project Schedule"]],
  service: [["req", "Machine & Service Request"], ["check", "Scope of Service"], ["bom", "Manpower, Travel & Spares"], ["matrix", "Responsibilities & Service Terms"], ["project", "Project Schedule"]],
};

/** The quotation's pages, ready for layoutQuotePages. */
export function buildQuotePages(input: QuotePagesInput): QuotePages {
  const S = input.state;
  const { offer, derived } = combineParts(S, input.settings);
  const document = buildQuoteDocument({
    number: input.number,
    revision: input.revision,
    date: input.date,
    validity: input.validityDays,
    reference: input.reference,
    ...(input.subject ? { subject: input.subject } : {}),
    customer: { name: input.customer.name, address: input.customer.address, contact: input.customer.contact, ...(input.customer.taxId ? { taxId: input.customer.taxId } : {}) },
    models: input.models,
    offer,
    draft: input.draft,
    signatory: input.signatory,
  });
  const { company, bank, clauses, charges, makes } = input.masters;
  // CHG-000077: the terms page says what the Incoterm means, from the Incoterms master.
  const incoRows = incotermRows(input.masters.incoterms);
  const incoFull = (t: string) => {
    const row = parseIncoterm(t, incoRows).row;
    return row?.meaning && row.code !== NOT_APPLICABLE_CODE ? `${incoText(t)}. ${row.meaning}` : incoText(t);
  };
  const legalName = str(company, "legalName") || "Testron Engineering";
  const types = offer.parts.map((p) => p.type);
  const parts = types.map((t) => derived[t]).filter((d): d is DerivedPart => !!d);
  const firstOn = parts[0]?.on ?? {};
  const pageOn = (k: "toc" | "profile" | "why") => input.pages?.[k] ?? firstOn[k] !== false;
  const multi = parts.length > 1;
  const cur = offer.currency;
  const number = document.number;
  const revSuffix = input.revision > 0 ? ` Rev ${input.revision}` : "";

  // One value for the whole quotation, or "Machinery: x; Spares: y" when the parts differ.
  const merged = (f: (D: DerivedPart) => string): string => {
    const vals = parts.map((D) => [D.type, f(D)] as const).filter((v) => v[1]);
    if (!vals.length) return "";
    if (new Set(vals.map((v) => v[1])).size === 1) return vals[0]?.[1] ?? "";
    return vals.map(([t, v]) => `${SHORT[t]}: ${v}`).join("; ");
  };
  const inco = merged((D) => text(D.f.inco));
  // CHG-000080: charges the customer pays (set by the Incoterm or by hand) are printed as exclusions.
  // Freight and insurance get "from <place>" only under an E/F Incoterm (the place is where the
  // customer's carriage starts), only from a known Incoterm, and only when every goods part agrees.
  const ORIGIN_TERMS = new Set(["EXW", "FCA", "FAS", "FOB"]);
  const goodsInco = parts.filter((D) => !isNotApplicable(text(D.f.inco))).map((D) => parseIncoterm(text(D.f.inco), incoRows));
  const places = [...new Set(goodsInco.map((p) => (p.row && ORIGIN_TERMS.has(p.code) ? p.place.trim() : "")))];
  const fromPlace = places.length === 1 ? places[0]! : "";
  const listOf = (labels: string[]) => (labels.length > 1 ? `${labels.slice(0, -1).join(", ")} and ${labels.at(-1)!.toLowerCase()}` : labels[0] ?? "");
  const paid = input.settings.charges.filter((c) => c.mode === "by_customer" && c.label.trim());
  const carriage = paid.filter((c) => ["freight", "insurance"].includes(chargeCostType(c))).map((c) => c.label.trim());
  const others = paid.filter((c) => !["freight", "insurance"].includes(chargeCostType(c))).map((c) => c.label.trim());
  const customerPays = [
    carriage.length ? `${listOf(carriage)}${fromPlace ? ` from ${fromPlace}` : ""}: by the customer, not included in this offer.` : "",
    others.length ? `${listOf(others)}: by the customer, not included in this offer.` : "",
  ].filter(Boolean).join(" ");
  const allNotApplicable = parts.every((D) => isNotApplicable(text(D.f.inco)));
  const warrantyPart = parts.find((D) => num(D.f.warranty) > 0);
  const vars: Record<string, string> = {
    maxDia: str(company, "maxDia"),
    offerSection: "",
    payment: merged((D) => payText(D.f)),
    warranty: warrantyPart ? `a period of ${num(warrantyPart.f.warranty)} months from the date of ${warrantyPart.type === "service" ? "completion" : "delivery"}` : "the period, if any, stated in the Commercial Terms",
  };

  const sections: PageSection[] = [];
  const add = (key: string, title: string, blocks: PageBlock[], flow: PageSection["flow"] = "") => {
    if (blocks.length) sections.push({ key, title, flow, blocks });
  };

  // Each part's own pages are built first, so the offer's section number is known for {{offerSection}}.
  const partList: Array<{ key: string; title: string; blocks: PageBlock[]; flow: PageSection["flow"] }> = [];
  for (const D of parts) {
    const model = document.models.find((m) => m.part === D.type);
    const makeRows = D.type === "machine" ? rowsOf(makes, "makes") : [];
    for (const [k, title, blocks, flow] of partSections(S, D, model, makeRows)) {
      if (D.on[k] === false || !blocks.length) continue;
      partList.push({ key: `${D.type}:${k}`, title: multi ? `${SHORT[D.type]}: ${title}` : title, blocks, flow: flow ?? "" });
    }
  }
  const PROFILE_KEYS = ["about", "mission", "vision", "competencies", "facility", "industries"];
  const profileOn = pageOn("profile") && PROFILE_KEYS.some((k) => str(company, k).trim());
  const revisionOn = input.revision > 0 && !!input.changes;
  vars.offerSection = String((profileOn ? 1 : 0) + 1 + (revisionOn ? 1 : 0) + partList.length + 1);

  // 1. Company profile
  if (profileOn) {
    const p = (k: string) => fill(str(company, k), vars);
    const competencies = p("competencies").split("\n").filter(Boolean);
    add(
      "profile",
      "Company Profile",
      compact([
        p("about") && html(h3("About Us") + para(p("about"))),
        p("mission") && html(h3("Mission") + para(p("mission"))),
        p("vision") && html(h3("Vision") + para(p("vision"))),
        competencies.length > 0 && html(h3("Core Competencies") + list(competencies)),
        p("facility") && html(h3("Manufacturing Facility & Global Support") + para(p("facility"))),
        p("industries") && html(h3("Industries Served") + para(p("industries"))),
      ]),
    );
  }

  // 2. Customer and quotation information
  const c = input.customer;
  add("customer", "Customer Details & Quotation Information", compact([
    kv(
      [
        ["Customer Name", c.name],
        ["Address", c.address],
        [c.taxLabel || "Tax Registration", c.taxId],
        ["Contact Person", c.contact],
        ["Email / Phone", [c.email, c.phone].filter(Boolean).join(" / ")],
      ],
      h3("Customer Details"),
    ),
    kv(
      [
        ["Quotation Number", number + revSuffix],
        ["Subject", document.subject],
        ["Quotation Type", types.map((t) => PART_FORMATS[t].name).join(", ")],
        ["Quotation Date", dmy(input.date), true],
        ["Reference", input.reference],
        ["Validity", `${input.validityDays} days from the date of this quotation, unless extended in writing`],
        ["Currency", cur],
        ["Incoterms", merged((D) => incoText(text(D.f.inco)))],
        ["Country of Origin", merged((D) => text(D.f.origin))],
        ["Prepared By", input.preparedBy],
      ],
      h3("Quotation Information"),
    ),
    str(clauses, "summary") && html(h3("Commercial Summary") + para(fill(str(clauses, "summary"), vars))),
  ]));

  // 3. Revision history (from Rev 1)
  if (revisionOn && input.changes) {
    const shown = input.changes.filter((ch) => !INTERNAL_AREAS.has(ch.area));
    add("revision", "Revision History", compact([
      html(para(`This is Rev ${input.revision} of quotation ${number}. It replaces Rev ${input.revision - 1}. The changes are listed below.`)),
      grid([["Rev", "60px"], ["Date", "110px"], ["Summary", ""]], [...(input.history ?? []).map((h) => [String(h.revision), dayText(h.date), h.summary || "—"]), [String(input.revision), dayText(input.date), S.doc?.summary?.trim() || "—"]], { cls: "rh" }),
      shown.length
        ? grid([["Area", "150px"], ["Item", "190px"], ["Change", ""]], shown.map((ch) => [ch.part ? `${ch.area} (${ch.part})` : ch.area, ch.item, changeText(ch, !!input.showOldPrices)]), { cls: "rh" })
        : html(para("No changes to the content of the offer.")),
    ]));
  }

  // 4. Each part's own pages
  for (const p of partList) add(p.key, p.title, p.blocks, p.flow);
  if (String(sections.length + 1) !== vars.offerSection) throw new Error("Quotation section numbering is out of step.");

  // 5. Commercial offer
  const priceRows: string[] = [];
  let zebra = 0;
  let lastPart: QuotePartType | null = null;
  for (const r of document.priceRows) {
    if (multi && r.part !== lastPart) {
      priceRows.push(`<tr class="g"><td colspan="7">${esc(PART_FORMATS[r.part].name)}</td></tr>`);
      lastPart = r.part;
    }
    const detail = r.detail.map((d) => `<span class="dt">${esc(d)}</span>`).join("");
    priceRows.push(`<tr${zebra++ % 2 ? ' class="z"' : ""}><td class="c">${esc(r.no)}</td><td>${esc(r.description)}${detail}</td><td class="c">${esc(r.hsn)}</td><td class="c">${esc(r.qty)}</td><td class="c">${esc(r.unit)}</td><td class="r">${esc(r.rate)}</td><td class="r">${esc(r.amount)}</td></tr>`);
  }
  // While a rate is missing the totals are not real yet: say so rather than print a partial sum.
  const pending = offer.missingRates > 0;
  for (const t of document.totals) priceRows.push(`<tr class="${t.strong ? "gt" : "sum"}"><td></td><td colspan="5">${esc(t.label)}</td><td>${esc(pending && /\d/.test(t.text) ? "Pending" : t.text)}</td></tr>`);
  // The basis is each part's own Incoterm (its first word, e.g. FOB); parts where it does not apply are left out.
  const incoTerms = parts.map((D) => [D.type, text(D.f.inco)] as const).filter(([, v]) => v && !isNotApplicable(v)).map(([t, v]) => [t, v.split(" ")[0] ?? v] as const);
  const incoWords = [...new Set(incoTerms.map(([, w]) => w))];
  const basisText = incoWords.length === 1 ? `${incoWords[0]} basis` : incoTerms.map(([t, w]) => `${w} basis for ${SHORT[t]}`).join(", ").replace(/, ([^,]*)$/, " and $1");
  const basis = allNotApplicable || !incoTerms.length ? `The following prices are quoted in ${cur}.` : `The following prices are quoted in ${cur} on ${basisText}.`;
  const taxNote = offer.tax.taxMinor > 0 ? " Tax is shown below the total." : " Prices are exclusive of taxes and duties applicable in the country of destination.";
  const site = parts.some((D) => D.type === "service" || (D.type === "machine" && D.at("in") === "T"));
  add("offer", "Commercial Offer", compact([
    html(para(basis + taxNote)),
    grid([["No.", "40px"], ["Description", ""], ["HSN / SAC", "86px"], ["Qty", "46px"], ["Unit", "50px"], [`Unit Price (${cur})`, "104px"], [`Amount (${cur})`, "112px"]], priceRows, { cls: "offer" }),
    !pending && document.totalInWords && html(`<div class="b"><p class="aw"><b>Amount in words:</b> ${esc(document.totalInWords)}</p></div>`),
    str(clauses, "offerNote") && html(para(fill(str(clauses, "offerNote"), vars))),
    site && str(clauses, "siteNote") && html(`<div class="b"><p><b>Note:</b> ${esc(fill(str(clauses, "siteNote"), vars))}</p></div>`),
  ]));

  // 6. Commercial terms and bank details
  const warranty = merged((D) =>
    num(D.f.warranty)
      ? `${num(D.f.warranty)} months from the date of ${D.type === "service" ? "completion, covering workmanship and parts supplied by us" : "delivery, covering manufacturing defects"} only. Warranty terms and the claim procedure are given in the Standard Terms & Conditions.`
      : D.type === "rnd"
        ? "Not applicable to development services. Results are reported for the trial conditions stated."
        : "",
  );
  const dayRate = str(charges, "engineerDayRate");
  const onSite = parts.some((D) => D.type === "machine" || D.type === "service");
  add("terms", "Commercial Terms", compact([
    kv([
      ["Delivery", merged((D) => (num(D.f.weeks) ? `${text(D.f.weeks)} weeks from receipt of confirmed purchase order, advance payment, and complete technical clarifications${isNotApplicable(text(D.f.inco)) ? "" : " (excluding shipping time)"}.` : ""))],
      ["Payment Terms", vars.payment ? `${vars.payment}. Payment by bank transfer to the account stated below.` : ""],
      ["Warranty", warranty],
      ["Packing", allNotApplicable ? "" : fill(str(clauses, "packing"), vars)],
      ["Inspection", parts.some((D) => D.type === "machine" || D.type === "spares") ? fill(str(clauses, "inspection"), vars) : ""],
      ["Service Engineer Day Rate", onSite && dayRate ? `${formatMinor(toMinor(dayRate), cur)} ${cur}` : ""],
      ["Trial Days Included", onSite ? str(charges, "trialDays") : ""],
      ["Incoterms", inco ? merged((D) => incoFull(text(D.f.inco))) : ""],
      ["Exclusions", allNotApplicable ? "" : customerPays],
      ["Country of Origin", merged((D) => text(D.f.origin))],
      ["Validity", `This offer is valid for ${input.validityDays} days from the quotation date unless extended in writing.`],
    ]),
    kv(
      [
        ["Beneficiary", str(bank, "beneficiary")],
        ["Bank", [str(bank, "bankName"), str(bank, "bankAddress")].filter(Boolean).join(", ")],
        ["Branch", str(bank, "branch")],
        ["Account Number", str(bank, "accountNumber")],
        ["IBAN", str(bank, "iban")],
        ["SWIFT / BIC", str(bank, "swift")],
        ["IFSC", str(bank, "ifsc")],
        ["Currency", str(bank, "currency") || cur],
      ],
      h3("Bank Details"),
    ),
    html(`<p class="nt">${esc(str(bank, "note") || `Please verify account details directly with ${legalName} before remitting any payment.`)}</p>`),
  ]));

  // 7. Why Testron
  const why = rowsOf(company, "why").filter((w) => w.title || w.text);
  if (pageOn("why") && why.length) {
    let r = "";
    for (let i = 0; i < why.length; i += 3) r += `<tr>${why.slice(i, i + 3).map((x) => `<td><i>${esc(x.icon)}</i><b>${esc(x.title)}</b>${esc(fill(x.text, vars))}</td>`).join("")}</tr>`;
    add("why", "Why Testron Engineering", [html(`<div style="padding-bottom:30px"><table class="why">${r}</table></div>`)]);
  }

  // 8. Standard terms and conditions, acceptance and signature
  const terms = rowsOf(clauses, "terms").filter((t) => t.title && (!t.appliesTo || t.appliesTo === "all" || (types as string[]).includes(t.appliesTo)));
  const signer = input.draft || !input.signatory ? "" : `${input.signatory.name}${input.signatory.title ? `, ${input.signatory.title}` : ""}`;
  const sign = `<div class="sg"><div><b>For ${esc(legalName)}</b><span>${input.draft ? "Draft, not for signature" : `${esc(signer || "Authorised signatory")} / ${dmy(input.date)}`}</span></div><div><b>Accepted by ${esc(c.name)}</b><span>${esc(c.contact)}${c.contact ? " / " : ""}Date</span></div></div>`;
  add(
    "tnc",
    "Standard Terms & Conditions",
    compact([
      terms.length > 0 && { kind: "clauses" as const, items: terms.map((t, i) => `<div class="cl"><b>${i + 1}. ${esc(t.title)}</b>${esc(fill(t.text, vars))}</div>`) },
      html(`<div><div class="ln"></div>${h3("Acceptance")}${para("Issuance of a purchase order against this quotation constitutes acceptance of the above Standard Terms & Conditions in full. We thank you for the opportunity to submit this offer and look forward to being of service.")}${sign}</div>`),
    ]),
    "flow",
  );

  // 9. Annexure: the requirement answers, per part, when switched on (POC default: off)
  for (const D of parts) {
    const a = input.annex?.[D.type];
    if (D.on.annex !== true || !a) continue;
    add(
      `${D.type}:annex`,
      multi ? `${SHORT[D.type]}: Annexure: Requirement Record` : "Annexure: Requirement Record",
      compact([
        html(para(`Answers given in requirement form ${a.code} Rev ${a.revision}, ${a.title}.`)),
        ...a.sections.map((sec) => kv(sec.rows.map(([l, v]) => [l, esc(v).replace(/\n/g, "<br>"), true] as [string, string, boolean]), h3(sec.title))),
      ]),
    );
  }

  // Cover, page frame
  const logo = dataUri(input.images?.logo, QUOTE_LOGO_DATA_URI);
  const wmark = dataUri(input.images?.watermark, QUOTE_WATERMARK_DATA_URI);
  const contacts = [str(company, "website"), str(company, "email"), str(company, "phone")].filter(Boolean).map((x) => `<u>${esc(x)}</u>`);
  const reg = str(company, "registrationNumber") ? `${esc(str(company, "registrationLabel") || "Registration")}: ${esc(str(company, "registrationNumber"))}` : "";
  const draftMark = input.draft ? '<div class="dm">DRAFT</div>' : "";
  const cover =
    `<div class="pg cv">${draftMark}<img src="${logo}" alt="${esc(legalName)}"><div class="l1"></div><h1>QUOTATION</h1>` +
    `<div class="tg">Engineering Precision.&nbsp; Delivering Performance.&nbsp; Powering Polymer Innovation.</div><div class="l2"></div>` +
    `<dl><dt>Prepared For</dt><dd>${esc(c.name)}</dd><dt>Subject</dt><dd>${esc(document.subject)}</dd><dt>Quotation Number</dt><dd>${esc(number + revSuffix)}</dd><dt>Date</dt><dd>${longDate(input.date)}</dd><dt>Prepared By</dt><dd>${esc(input.preparedBy)}</dd>${input.reference ? `<dt>Reference</dt><dd>${esc(input.reference)}</dd>` : ""}</dl>` +
    `<div class="ad"><b>${esc(legalName)}</b>${str(company, "address") ? `<div>${str(company, "address").split("\n").map(esc).join("<br>")}</div>` : ""}${reg ? `<div>${reg}</div>` : ""}${contacts.length ? `<div>${contacts.join(' <i class="s">|</i> ')}</div>` : ""}</div>` +
    `<div class="cf">${input.draft ? "DRAFT, NOT APPROVED &nbsp;|&nbsp; " : ""}CONFIDENTIAL</div></div>`;
  const footer = str(company, "footer");
  const shell =
    `<div class="pg"><img class="wm" src="${wmark}" alt="">${draftMark}<div class="hd"><img src="${logo}" alt="${esc(legalName)}"><b>${esc(legalName)}</b><span>Quotation No.: ${esc(number + revSuffix)}<br>Date: ${dmy(input.date)}</span></div>` +
    `<div class="bd"><!--BODY--></div><div class="ft">${contacts.join("<i>|</i>") || "&nbsp;"}<br>${footer ? `${esc(footer)} <i>|</i> ` : ""}Page <!--PAGE--></div>` +
    `<div class="fn">Prepared by ${esc(legalName)} – Confidential Commercial Proposal</div></div>`;

  return { spec: { cover, toc: pageOn("toc"), sections, shell }, document, offer, derived };
}

/** File name of an issued quotation: <number>_Rev<n>_<Customer>.pdf, with only safe characters. */
export function quotePdfFileName(number: string, revision: number, customer: string): string {
  const safe = (s: string) => s.replace(/[^\w-]+/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "");
  return `${safe(number) || "Draft"}_Rev${revision}_${safe(customer).slice(0, 60) || "Customer"}.pdf`;
}


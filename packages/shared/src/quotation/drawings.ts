/**
 * SPEC-0005-ADD-002: line drawings printed until a photo is chosen (port of the POC's
 * poc/drawings.js). Pure SVG strings; every label is escaped.
 */
import type { Drawing } from "./engine.js";

const N = "#1f4e79";
const B = "#1c9ad6";
const G = "#8a99a6";

const escSvg = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const R = (x: number, y: number, w: number, h: number, f = "#fff", s = N, sw = 1.5) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" stroke="${s}" stroke-width="${sw}"/>`;
const T = (x: number, y: number, t: string | number, a = "middle", z = 11, c = N) => `<text x="${x}" y="${y}" text-anchor="${a}" font-size="${z}" font-family="Calibri,Carlito,sans-serif" fill="${c}">${escSvg(t)}</text>`;
const L = (a: number, b: number, c: number, d: number, s = N, w = 1.5, x = "") => `<path d="M${a} ${b}L${c} ${d}" stroke="${s}" stroke-width="${w}" fill="none" ${x}/>`;
const P = (d: string, f = "#fff", s = N, w = 1.5) => `<path d="${d}" fill="${f}" stroke="${s}" stroke-width="${w}"/>`;
const svg = (w: number, h: number, b: string) => `<svg viewBox="0 0 ${w} ${h}" role="img">${b}</svg>`;

/** Barrel duty by position, for the plain arrangement drawn when no layout is known (POC DRAW.barrels). */
export function defaultBarrels(n: number): Array<[string, string, string]> {
  return Array.from({ length: n }, (_, i) => {
    const k = i + 1;
    if (k === 1) return ["feed", "Main feed", "Feed opening, water cooled"];
    if (k === Math.round(n * 0.36) && n >= 7) return ["vent", "Atmospheric vent", "Open vent with insert"];
    if (k === Math.round(n * 0.36) + 1 && n >= 7) return ["side", "Side feeding", "Side opening for side feeder"];
    if (k === n - 1 && n >= 5) return ["vac", "Vacuum degassing", "Vent with vacuum dome"];
    if (k === n) return ["close", "Pressure build-up", "Closed"];
    if (k < Math.round(n * 0.36)) return ["close", k === 2 ? "Solids conveying" : "Melting and kneading", "Closed"];
    return ["close", "Mixing and dispersion", "Closed"];
  });
}

type Equip = { show: boolean; text: string; cust?: boolean };
const DEFAULT_TEXT: Record<string, string> = { motor: "Main motor", gear: "Gearbox", feed: "Main feeder", vent: "Vent", side: "Side feeder", vac: "Vacuum", die: "Die" };

/** General arrangement of a twin-screw extruder. `o` is the engine's drawing options; without them the plain arrangement is drawn. */
export function drawExtruder(bs: ReadonlyArray<readonly [string, string, string]>, ld: number | string, o?: Drawing | null, lens?: readonly number[]): string {
  const E = (k: string): Equip => o?.p[k] ?? { show: !["liq", "screen", "pel"].includes(k), text: DEFAULT_TEXT[k] ?? "" };
  const Tx = (k: string, x: number, y: number, a?: string) => (E(k).text ? T(x, y, E(k).text + (E(k).cust ? "*" : ""), a) : "");
  const n = bs.length;
  const pel = E("pel").show;
  const x0 = 232;
  const w = Math.min(34, (pel ? 232 : E("screen").show ? 322 : 350) / Math.max(n, 1));
  // CHG-000075: with barrel lengths, each barrel is drawn in proportion to its length; the barrel run keeps its width.
  const mixed = !!lens && lens.length === n && lens.some((l) => l !== lens[0]);
  const sumLen = mixed ? lens!.reduce((a, b) => a + b, 0) : n;
  const ws = bs.map((_b, i) => (mixed ? (w * n * lens![i]!) / sumLen : w));
  const xs = ws.map((_w, i) => x0 + ws.slice(0, i).reduce((a, b) => a + b, 0));
  const y = 98;
  const once: Record<string, boolean> = {};
  const first = (k: string) => (once[k] ? false : (once[k] = true));
  let s = R(20, 176, 600, 14, "#f2f2f2") + [60, 200, 380, 560].map((x) => R(x, 190, 16, 16)).join("");
  if (E("motor").show) s += R(30, 86, 88, 64) + [46, 58, 70, 82, 94].map((x) => L(x, 94, x, 142, G, 1)).join("") + R(48, 150, 52, 26) + Tx("motor", 74, 80) + R(118, 110, 20, 18, "#e8f4fb", B);
  if (E("gear").show) s += P("M138 92H212L222 100V146H138Z") + R(148, 146, 56, 30) + Tx("gear", 180, 86) + R(222, 104, 10, 32, "#f2f2f2");
  bs.forEach((_b, i) => {
    const x = xs[i]!, bw = ws[i]!;
    s += R(x, y, bw, 42, i % 2 ? "#fff" : "#f5fafd") + L(x, y + 21, x + bw, y + 21, B, 1, 'stroke-dasharray="4 3"') + (o && !o.nums ? "" : T(x + bw / 2, 154, i + 1, "middle", 10, G)) + (mixed && bw >= 12 ? T(x + bw / 2, y + 36, lens![i] + "D", "middle", 8, G) : "");
  });
  bs.forEach((b, i) => {
    const c = xs[i]! + ws[i]! / 2;
    const h = Math.max(1, Math.min(7, ws[i]! / 2 - 2));
    if (b[0] === "feed" && E("feed").show) s += P(`M${c - 24} 40H${c + 24}L${c + 7} 76V${y}H${c - 7}V76Z`) + Tx("feed", c + 30, 50, "start");
    if (i === 1 && E("liq").show) s += L(c, 140, c, 158, B) + `<circle cx="${c}" cy="164" r="6" fill="#e8f4fb" stroke="${B}" stroke-width="1.5"/>` + Tx("liq", c - 10, 170, "end");
    if (b[0] === "vent" && E("vent").show) s += R(c - h, 84, h * 2, 14) + (first("vent") ? Tx("vent", c, 78, "start") : "");
    if (b[0] === "side" && E("side").show) s += P(`M${c - h * 1.8} 112H${c + h * 1.8}V128H${c - h * 1.8}Z`, "#e8f4fb", B) + L(c, 128, c, 160, B) + (first("side") ? Tx("side", c - h * 1.8, 172, "start") : "");
    if (b[0] === "vac" && E("vac").show) s += P(`M${c - h - 1} ${y}V80Q${c} 66 ${c + h + 1} 80V${y}Z`, "#e8f4fb", B) + L(c + h + 1, 84, c + h + 13, 84, B) + (first("vac") ? Tx("vac", c, 62) : "");
  });
  const e = x0 + n * w;
  let q = e;
  if (E("screen").show) {
    s += R(q, 90, 16, 58, "#e8f4fb", B) + Tx("screen", q + 4, 80, "start");
    q += 16;
  }
  if (E("die").show) {
    s += P(`M${q} 100H${q + 16}V108L${q + 30} 112V126L${q + 16} 130V138H${q}Z`, "#f2f2f2") + Tx("die", q + 18, E("screen").show ? 162 : 152);
    q += 30;
  }
  if (pel) {
    if (!o || o.strand) s += [114, 119, 124].map((v) => L(q, v, 570, v, N, 1)).join("") + R(q + 8, 120, Math.max(20, 548 - q), 20, "#e8f4fb", B) + R(q + 16, 140, 8, 36);
    s += R(570, 96, 44, 48) + `<circle cx="592" cy="118" r="13" fill="#f5fafd" stroke="${N}"/>` + P("M580 144H604L598 158H586Z") + R(576, 158, 6, 18) + R(602, 158, 6, 18) + Tx("pel", 622, 88, "end");
  }
  s += R(x0 + 30, 140, e - x0 - 40, 36, "none", G, 1);
  if (!o || o.dim)
    s += L(x0, 18, e, 18, G, 1) + L(x0, 13, x0, 96, G, 0.8, 'stroke-dasharray="3 3"') + L(e, 13, e, 96, G, 0.8, 'stroke-dasharray="3 3"') + P(`M${x0} 18l7 -3v6Z`, G, G, 0) + P(`M${e} 18l-7 -3v6Z`, G, G, 0) + R((x0 + e) / 2 - 32, 10, 64, 16, "#fff", "none", 0) + T((x0 + e) / 2, 22, "L/D " + ld, "middle", 12);
  return svg(640, 216, s);
}

export function drawScrew(): string {
  let s = R(20, 66, 20, 28, "#f2f2f2");
  const run = (x: number, n: number, p: number, d: number) => {
    let o = "";
    for (let i = 0; i < n; i++) {
      const a = x + i * p;
      o += P(d > 0 ? `M${a} 110L${a + p * 0.72} 50H${a + p}L${a + p * 0.28} 110Z` : `M${a} 50L${a + p * 0.72} 110H${a + p}L${a + p * 0.28} 50Z`, "#fff");
    }
    return o;
  };
  s += R(40, 66, 250, 28, "#f5fafd", G, 1) + run(40, 4, 28, 1);
  [60, 44, 30, 44, 60].forEach((v, i) => (s += R(156 + i * 9, 80 - v / 2, 9, v, "#e8f4fb", B)));
  s += run(203, 2, 20, 1) + run(245, 1, 28, -1) + R(290, 66, 12, 28, "#f2f2f2");
  s += T(96, 132, "Conveying") + T(178, 132, "Kneading") + T(260, 132, "Reverse");
  return svg(320, 150, s);
}

export function drawShaft(): string {
  let s = R(16, 64, 40, 32, "#f2f2f2");
  for (let i = 0; i < 7; i++) s += L(56, 67 + i * 4.4, 280, 67 + i * 4.4, i % 2 ? B : N, 1.1);
  s += R(56, 62, 224, 36, "none") + R(280, 70, 22, 20, "#f2f2f2") + T(36, 114, "Drive end") + T(168, 120, "Involute spline") + T(291, 114, "Tip");
  return svg(320, 150, s);
}

export function drawBarrel(): string {
  return svg(
    320,
    150,
    R(80, 18, 160, 104, "#f5fafd") +
      P("M160 46A30 30 0 1 0 160 94A30 30 0 1 0 160 46Z", "#fff", B, 2) +
      [[96, 34], [224, 34], [96, 106], [224, 106]].map((c) => `<circle cx="${c[0]}" cy="${c[1]}" r="6" fill="#fff" stroke="${N}"/>`).join("") +
      L(160, 10, 160, 130, G, 0.8, 'stroke-dasharray="6 3 1 3"') +
      L(70, 70, 250, 70, G, 0.8, 'stroke-dasharray="6 3 1 3"') +
      T(160, 142, "Barrel cross-section"),
  );
}

export function drawGearbox(): string {
  return svg(
    320,
    150,
    P("M70 36H226L246 54V118H70Z", "#f5fafd") +
      R(40, 68, 30, 18, "#f2f2f2") +
      R(246, 60, 34, 12, "#e8f4fb", B) +
      R(246, 82, 34, 12, "#e8f4fb", B) +
      [[120, 78, 24], [168, 66, 18], [206, 86, 16]].map((c) => `<circle cx="${c[0]}" cy="${c[1]}" r="${c[2]}" fill="none" stroke="${N}" stroke-dasharray="4 2"/><circle cx="${c[0]}" cy="${c[1]}" r="4" fill="${B}"/>`).join("") +
      T(160, 140, "Twin-screw gearbox"),
  );
}

export function drawPelletizer(): string {
  return svg(320, 150, R(20, 64, 120, 30, "#e8f4fb", B) + [72, 79, 86].map((y) => L(10, y, 210, y, N, 1)).join("") + R(210, 44, 60, 66) + `<circle cx="240" cy="78" r="18" fill="#f5fafd" stroke="${N}"/>` + P("M222 110H258L250 130H230Z") + T(80, 112, "Cooling bath") + T(240, 38, "Pelletizer"));
}

/**
 * SPEC-0005-ADD-002: lays the quotation's sections out on A4 pages by measuring them in a hidden
 * element (port of the page-breaking half of the POC's QDOC.build in poc/document.js).
 *
 * The same function runs in the wizard's preview and, for the PDF, inside the print browser:
 * there it is sent as source text, so it must stay self-contained (no imports, no outside
 * names, nothing but its two arguments and the DOM). All text in the spec is already escaped
 * by buildQuotePages; this function only joins and measures it.
 */

/** A piece of a section: plain HTML, a table that may split across pages, or clauses in two columns. */
export type PageBlock =
  | { kind: "html"; html: string }
  | { kind: "table"; cls: string; head: string; rows: string[]; pre: string }
  | { kind: "clauses"; items: string[] };

/**
 * flow "": always starts a page. "flow": continues the page when there is room. "fit": continues
 * the page only when the whole section fits on it.
 */
export type PageSection = { key: string; title: string; flow: "" | "flow" | "fit"; blocks: PageBlock[] };

export type QuotePageSpec = {
  cover: string;
  toc: boolean;
  sections: PageSection[];
  /** One page; "<!--BODY-->" and "<!--PAGE-->" are replaced. Escaped text cannot contain either. */
  shell: string;
};

export type QuotePageLayout = { pages: string[]; starts: Record<string, number> };

/** Height of a page body in CSS pixels (the POC's H). */
export const PAGE_BODY_HEIGHT = 880;

export function layoutQuotePages(spec: QuotePageSpec, probe: HTMLElement): QuotePageLayout {
  const H = 880;
  const SPACE = '<div style="height:12px"></div>';
  const escText = (s: string) => s.replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
  probe.innerHTML = '<div class="pg" style="height:auto"><div class="bd" style="position:static;height:auto;display:flow-root"></div></div>';
  const box = probe.querySelector(".bd") as HTMLElement;
  const h = (x: string) => {
    box.innerHTML = x;
    return box.offsetHeight;
  };
  const colHeight = (x: string) => {
    box.innerHTML = '<div style="width:307.5px">' + x + "</div>";
    return box.offsetHeight;
  };
  const wrap = (b: { cls: string; head: string }, rows: string[]) => '<table class="' + b.cls + '">' + (b.head || "") + rows.join("") + "</table>";
  const whole = (blocks: PageBlock[]) =>
    blocks
      .map((b) => (b.kind === "html" ? b.html : b.kind === "table" ? (b.pre || "") + wrap(b, b.rows) + SPACE : b.items.join("")))
      .join("");
  const pages: string[] = [];
  let cur = -1;
  const open = () => {
    pages.push("");
    cur = pages.length - 1;
  };
  const starts: Record<string, number> = {};

  spec.sections.forEach((sec, i) => {
    const ttl = "<h2><span>" + (i + 1) + ".</span>" + escText(sec.title) + "</h2>";
    const startNew =
      cur < 0 || !sec.flow || (sec.flow === "fit" ? h(pages[cur] + ttl + whole(sec.blocks)) > H - 20 : h(pages[cur]) > H - 300);
    if (startNew) open();
    else pages[cur] += '<div style="height:6px"></div>';
    pages[cur] += ttl;
    starts[sec.key] = cur;

    for (const b of sec.blocks) {
      if (b.kind === "html") {
        if (!b.html) continue;
        if (h(pages[cur] + b.html) > H) open();
        pages[cur] += b.html;
        continue;
      }
      if (b.kind === "clauses") {
        const q = b.items.slice();
        while (q.length) {
          const room = H - h(pages[cur]);
          const col = () => {
            let s = "";
            while (q.length) {
              const next = s + q[0];
              if (colHeight(next) > room) break;
              s = next;
              q.shift();
            }
            return s;
          };
          const keep = q.slice();
          let a = col();
          let c = col();
          if (!q.length) {
            // The last page: split the clauses where the two columns come out most even.
            let best: [number, number] | null = null;
            for (let z = 1; z <= keep.length; z++) {
              const d = Math.max(colHeight(keep.slice(0, z).join("")), colHeight(keep.slice(z).join("")));
              if (!best || d < best[0]) best = [d, z];
            }
            const at = best ? best[1] : keep.length;
            a = keep.slice(0, at).join("");
            c = keep.slice(at).join("");
          }
          if (!a && !c) {
            // Not even one clause fits: on an empty page that clause is dropped rather than looping.
            if (q.length && h(pages[cur]) < 5) q.shift();
          } else pages[cur] += '<div class="tc"><div>' + a + "</div><div>" + c + "</div></div>";
          if (q.length) open();
        }
        continue;
      }
      let rows = b.rows.slice();
      let first = true;
      const pre = b.pre || "";
      while (rows.length) {
        const min = Math.min(rows.length, 3);
        const test = (j: number) => h(pages[cur] + (first ? pre : "") + wrap(b, rows.slice(0, j))) <= H;
        const all = wrap(b, rows);
        if (h(pages[cur]) > 5 && (!test(min) || (rows.length <= 20 && !/offer/.test(b.cls) && !test(rows.length) && h(pre + all) <= H))) open();
        let lo = 1;
        let hi = rows.length;
        while (lo < hi) {
          const mid = Math.ceil((lo + hi) / 2);
          if (test(mid)) lo = mid;
          else hi = mid - 1;
        }
        let n = lo;
        // No group heading left alone at the foot of a page, and totals stay with the last line.
        while (n > 1 && n < rows.length && /class="g"/.test(rows[n - 1] ?? "")) n--;
        if (n < rows.length) while (n > 1 && /class="(sum|gt)"/.test(rows[n] ?? "")) n--;
        pages[cur] += (first ? pre : "") + wrap(b, rows.slice(0, n));
        first = false;
        rows = rows.slice(n);
        if (rows.length) open();
      }
      pages[cur] += SPACE;
    }
  });

  const off = spec.toc ? 3 : 2;
  const shell = (no: number, body: string) => spec.shell.replace("<!--PAGE-->", String(no)).replace("<!--BODY-->", body);
  const out = [spec.cover];
  if (spec.toc) {
    const rows = spec.sections
      .map((s, i) => "<tr" + (i % 2 ? ' class="z"' : "") + '><td class="c">' + (i + 1) + "</td><td>" + escText(s.title) + '</td><td class="c">' + ((starts[s.key] ?? 0) + off) + "</td></tr>")
      .join("");
    out.push(shell(2, '<h2>Contents</h2><table class="gr"><tr><th style="width:60px">Section</th><th>Title</th><th style="width:70px">Page</th></tr>' + rows + "</table>"));
  }
  pages.forEach((p, i) => out.push(shell(i + off, p)));
  probe.innerHTML = "";
  const pageOf: Record<string, number> = {};
  for (const k of Object.keys(starts)) pageOf[k] = (starts[k] ?? 0) + off;
  return { pages: out, starts: pageOf };
}

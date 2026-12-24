import { useEffect, useRef, useState } from "react";
import { layoutQuotePages, quotePrintHtml, type QuotePageSpec } from "@testron/shared/quotation";

/**
 * SPEC-0005-ADD-002 Phase 4: the wizard's live A4 preview. The pages are laid out by the same
 * layoutQuotePages the print browser runs, in a sandboxed frame with no scripts and the print
 * page's own Content-Security-Policy (inline styles and data: images and fonts only), so the
 * preview can never fetch anything or run anything. All text is escaped by buildQuotePages.
 */
const PAGE_W = 794;
const PAGE_H = 1123;
const FRAME_CSS =
  "html,body{background:#d9dde3}body{margin:0;padding:12px 0}" +
  ".pages{display:flex;flex-direction:column;align-items:center;gap:12px}" +
  ".sheet{position:relative;overflow:hidden;background:#fff;box-shadow:0 1px 3px rgba(15,23,42,.18),0 8px 24px rgba(15,23,42,.10)}" +
  ".sheet>.pg{position:absolute;left:0;top:0;transform-origin:top left}";

export type PreviewLayout = { pages: number; starts: Record<string, number> };

export function QuotePreview({ spec, title, scrollTo, onLayout }: { spec: QuotePageSpec; title: string; scrollTo?: string | null; onLayout?: (l: PreviewLayout) => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const [width, setWidth] = useState(0);
  const starts = useRef<Record<string, number>>({});
  const [srcDoc] = useState(() => quotePrintHtml(title, FRAME_CSS));

  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(Math.round(el.clientWidth / 20) * 20));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const doc = frame.current?.contentDocument;
    if (!ready || !doc || !width) return;
    const probe = doc.getElementById("probe");
    const pages = doc.getElementById("pages");
    if (!probe || !pages) return;
    let result;
    try {
      result = layoutQuotePages(spec, probe);
    } catch {
      return;
    }
    const k = Math.min(1, (width - 28) / PAGE_W);
    pages.innerHTML = result.pages.map((p) => `<div class="sheet" style="width:${PAGE_W * k}px;height:${PAGE_H * k}px">${p}</div>`).join("");
    pages.querySelectorAll<HTMLElement>(".sheet > .pg").forEach((p) => { p.style.transform = `scale(${k})`; });
    starts.current = result.starts;
    onLayout?.({ pages: result.pages.length, starts: result.starts });
  }, [spec, ready, width, onLayout]);

  useEffect(() => {
    const doc = frame.current?.contentDocument;
    if (!ready || !doc || !scrollTo) return;
    const page = starts.current[scrollTo];
    const sheet = page ? doc.querySelectorAll<HTMLElement>(".sheet")[page - 1] : undefined;
    if (sheet) doc.defaultView?.scrollTo({ top: sheet.offsetTop - 12, behavior: "smooth" });
  }, [scrollTo, ready]);

  return (
    <iframe
      ref={frame}
      title="Quotation preview"
      sandbox="allow-same-origin"
      srcDoc={srcDoc}
      onLoad={() => setReady(true)}
      className="h-full min-h-[32rem] w-full rounded-lg border border-border bg-muted"
    />
  );
}

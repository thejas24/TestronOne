/**
 * Lightweight CSS-driven SVG success feedback (FE-DS.2A vector-first standard). The circle and
 * check are drawn via `stroke-dasharray`/`stroke-dashoffset` keyframe animation defined in
 * index.css (`.illustration-draw`) — no JS animation library. The global
 * `prefers-reduced-motion: reduce` rule in index.css already forces every `animation-duration`
 * to ~0 (see styles/index.css), so this needs no separate reduced-motion handling: it just
 * appears instantly drawn for anyone with that OS preference, consistent with every other
 * animated element on the page. The outer `<svg>` also gets `.illustration-pop` — this
 * component is the one deliberate, sparing use of the genuine overshoot/spring easing token
 * (`--motion-ease-overshoot`; see index.css), reserved for this single celebratory moment.
 */
export function AnimatedCheckmark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 52 52"
      className={`illustration-pop ${className ?? ""}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-label="Success"
    >
      <title>Success</title>
      <circle
        cx="26"
        cy="26"
        r="23"
        pathLength={100}
        className="illustration-draw"
        style={{ animationDelay: "0ms" }}
      />
      <path
        d="M15 27l7 7 16 -16"
        className="illustration-draw"
        pathLength={100}
        style={{ animationDelay: "var(--motion-duration-dialog)" }}
      />
    </svg>
  );
}

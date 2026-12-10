/**
 * Local SVG donut chart (Design Vision prototype, dashboard concept A) — no Recharts, no chart
 * library. Built from overlapping <circle> elements using stroke-dasharray/stroke-dashoffset and
 * rotate(-90, cx, cy), the same technique as the reference dashboard mockup the owner supplied.
 * Colors come from the semantic tokens below (never raw hex), so the chart is theme-aware.
 */
export interface DonutSlice {
  label: string;
  count: number;
  colorVar: string; // a CSS custom property reference, e.g. "var(--color-status-info)"
}

export function LeadDonutChart({ slices, size = 96 }: { slices: DonutSlice[]; size?: number }) {
  const total = slices.reduce((s, x) => s + x.count, 0) || 1;
  const r = size / 2 - 8;
  const cx = size / 2;
  const cy = size / 2;
  const circumference = 2 * Math.PI * r;
  let offsetSoFar = 0;

  return (
    <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="img" aria-label="Leads by status">
      <title>Leads by status distribution</title>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--border)" strokeWidth="10" opacity="0.4" />
      {slices.map((s, i) => {
        const frac = s.count / total;
        const dash = frac * circumference;
        const el = (
          <circle
            key={i}
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke={s.colorVar}
            strokeWidth="10"
            strokeDasharray={`${dash} ${circumference - dash}`}
            strokeDashoffset={-offsetSoFar}
            transform={`rotate(-90 ${cx} ${cy})`}
            strokeLinecap="butt"
          />
        );
        offsetSoFar += dash;
        return el;
      })}
      <text
        x={cx}
        y={cy}
        textAnchor="middle"
        dominantBaseline="central"
        className="fill-foreground"
        style={{ fontFamily: "var(--font-sans)", fontWeight: 700, fontSize: size * 0.22 }}
      >
        {total}
      </text>
    </svg>
  );
}

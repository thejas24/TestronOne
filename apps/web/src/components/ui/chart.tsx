/**
 * FE-DS.3.3/3.7: a trimmed version of the official shadcn/ui Radix chart wrapper
 * (ui.shadcn.com/docs/components/radix/chart) around Recharts — only the pieces this sprint's
 * single lead-distribution doughnut needs (`ChartColorScope`, `ChartContainer`,
 * `ChartTooltipContent`, `ChartLegendContent`), not the full upstream file's bar/line/area
 * helpers.
 *
 * `ChartColorScope` (not `ChartContainer`) emits one `--color-<key>` CSS variable per `config`
 * entry (resolved from the existing theme-aware `--chart-1..7` tokens, never a hardcoded hex),
 * so every series recolors correctly on a theme switch without any Recharts-level re-render. It
 * must be the common ancestor of both the chart AND its legend/tooltip — see its own doc comment
 * for the real scoping bug this split fixed.
 */
import { useId } from "react";
import { Legend, ResponsiveContainer, Tooltip } from "recharts";
import { cn } from "@/lib/cn";

export type ChartConfig = Record<string, { label: string; color: string }>;

/**
 * Defines every series' `--color-<key>` CSS variable for its whole subtree. This must wrap BOTH
 * the chart and its legend/tooltip — a real bug found this round: the previous `ChartContainer`
 * defined these variables only on its own chart-sizing `<div>`, while `ChartLegendContent` was
 * rendered as a plain sibling of that div, outside the variables' scope, so its swatch dots
 * never resolved to an actual color. `ChartContainer` (below) now only handles chart sizing;
 * this component is the one that must be the common ancestor.
 */
export function ChartColorScope({
  config,
  className,
  children,
}: {
  config: ChartConfig;
  className?: string;
  children: React.ReactNode;
}) {
  const uid = useId().replace(/:/g, "");
  const styleVars = Object.fromEntries(
    Object.entries(config).map(([key, value]) => [`--color-${key}`, value.color]),
  ) as React.CSSProperties;

  return (
    <div data-chart={uid} className={className} style={styleVars}>
      {children}
    </div>
  );
}

/** Sizes and mounts a Recharts `ResponsiveContainer` for one chart. Must be rendered inside a
 *  `ChartColorScope` (directly, or via an ancestor) for any `var(--color-<key>)` reference inside
 *  `children` to resolve. */
export function ChartContainer({
  className,
  children,
}: {
  className?: string;
  children: React.ReactElement;
}) {
  return (
    <div className={cn("aspect-square w-full", className)}>
      <ResponsiveContainer width="100%" height="100%">
        {children}
      </ResponsiveContainer>
    </div>
  );
}

/** Accessible tooltip content: status label + count + share of total, used via Recharts'
 *  `<Tooltip content={<ChartTooltipContent config={config} />} />`. */
export function ChartTooltipContent({
  active,
  payload,
  config,
  total,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ name?: string | number; value?: string | number }>;
  config: ChartConfig;
  /** Reuses the SAME total the legend/center label already compute — this tooltip never
   *  recomputes its own, so the two can never disagree. */
  total: number;
}) {
  if (!active || !payload?.length) return null;
  const entry = payload[0];
  const key = String(entry?.name ?? "");
  const item = config[key];
  const value = typeof entry?.value === "number" ? entry.value : 0;
  const share = total > 0 ? Math.round((value / total) * 100) : 0;

  return (
    <div
      role="tooltip"
      className="rounded-md border border-border bg-card px-2.5 py-1.5 text-table font-table shadow-md"
    >
      <div className="flex items-center gap-1.5">
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: `var(--color-${key})` }} />
        <span className="font-medium text-foreground">{item?.label ?? key}</span>
      </div>
      <p className="mt-0.5 text-muted-foreground">
        {value} lead{value === 1 ? "" : "s"} ({share}%)
      </p>
    </div>
  );
}

/** Legend that lists EVERY series from `config`, including zero-count ones Recharts itself
 *  would otherwise still render a swatch for — kept here as the single source of each row's
 *  accessible label + count, so the chart has a non-visual text equivalent too. */
export function ChartLegendContent({
  config,
  counts,
  total,
}: {
  config: ChartConfig;
  counts: Record<string, number>;
  total: number;
}) {
  return (
    // A single column, not the previous narrow two-column grid: at the legend's actual rendered
    // width (next to a larger chart now, see dashboard-page.tsx) two columns wrapped awkwardly
    // mid-label. No `truncate` on the label: at supported desktop/laptop widths every one of the
    // 7 status labels must stay fully readable — "Follow-up Scheduled"/"Quotation Released" wrap
    // onto a second line (`flex-wrap` + `min-w-0`, no fixed height) rather than being cut off.
    // `justify-between` still keeps the count flush to the right edge on both single- and
    // double-line rows.
    <ul className="flex flex-col gap-y-2 text-table font-table">
      {Object.entries(config).map(([key, item]) => {
        const count = counts[key] ?? 0;
        const share = total > 0 ? Math.round((count / total) * 100) : 0;
        return (
          <li key={key} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
            <span className="flex min-w-0 items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: `var(--color-${key})` }}
              />
              <span className="text-foreground">{item.label}</span>
            </span>
            <span className="shrink-0 tabular-nums text-muted-foreground">
              {count} ({share}%)
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export { Legend, Tooltip };

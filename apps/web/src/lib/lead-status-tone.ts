import { LEAD_STATUS_LABELS, LEAD_STATUSES, type LeadStatus } from "@testron/shared";
import type { StatusTone } from "@/components/ui/status-badge";
import type { ChartConfig } from "@/components/ui/chart";

/** One `--chart-N` swatch per lead status (index.css has 7 to match `LEAD_STATUSES.length`),
 *  grouped by funnel meaning: the open-pipeline steps get a blue gradient, `follow_up_scheduled`
 *  gets the warning hue (it is the one open status that needs attention), and the two terminal
 *  statuses get the success/danger hues already used everywhere else in the app. */
const CHART_KEY: Record<LeadStatus, string> = {
  new: "chart-1",
  contacted: "chart-6",
  follow_up_scheduled: "chart-3",
  quotation: "chart-7",
  quotation_released: "chart-5",
  won: "chart-2",
  lost: "chart-4",
};

export const LEAD_STATUS_TONE: Record<LeadStatus, StatusTone> = {
  new: "info",
  contacted: "info",
  follow_up_scheduled: "warning",
  quotation: "info",
  quotation_released: "neutral",
  won: "success",
  lost: "danger",
};

export const LEAD_STATUS_CHART_CONFIG: ChartConfig = Object.fromEntries(
  LEAD_STATUSES.map((status) => [
    CHART_KEY[status],
    // Sources from the underlying `--chart-N` token (index.css), not `--color-chart-N` — this
    // config's `color` becomes `ChartContainer`'s `--color-<key>` value (see chart.tsx), so
    // pointing it at `--color-chart-N` would have made that variable reference itself
    // (`--color-chart-1: var(--color-chart-1)`), an invalid CSS cycle that silently resolved to
    // nothing — confirmed live: the pie rendered solid black until this was corrected.
    { label: LEAD_STATUS_LABELS[status], color: `var(--${CHART_KEY[status]})` },
  ]),
);

export function leadStatusChartKey(status: LeadStatus): string {
  return CHART_KEY[status];
}

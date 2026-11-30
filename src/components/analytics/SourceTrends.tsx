import { TrendChart } from "@/components/charts";
import { EmptyState } from "@/components/ui/EmptyState";
import type { LeadsData } from "@/types/analytics";

const full = new Intl.NumberFormat("en-GB");

/**
 * One small sparkline per source (small multiples) instead of a many-colour
 * multi-line chart: every row is one series in its own scale.
 */
export function SourceTrends({ trends }: { trends: LeadsData["sourceTrends"] }) {
  if (trends.length === 0) {
    return <EmptyState title="No source trends" description="No routed enquiries were recorded in this period." className="py-8" />;
  }

  const grandTotal = trends.reduce((sum, t) => sum + t.total, 0);

  return (
    <ul className="divide-y divide-border">
      {trends.map((trend) => (
        <li key={trend.id} className="grid grid-cols-[minmax(7rem,11rem)_5.5rem_1fr] items-center gap-3 py-2.5 sm:gap-4">
          <span className="truncate text-sm font-medium text-fg" title={trend.label}>
            {trend.label}
          </span>
          <span className="text-right tabular-nums">
            <span className="text-sm font-semibold text-fg">{full.format(trend.total)}</span>
            {grandTotal > 0 ? (
              <span className="ml-1.5 text-[11px] text-fg-subtle">{((trend.total / grandTotal) * 100).toFixed(0)}%</span>
            ) : null}
          </span>
          <TrendChart
            points={trend.points}
            label={`${trend.label}: routed enquiries per period`}
            valueLabel="Enquiries"
            variant="spark"
            height={36}
          />
        </li>
      ))}
    </ul>
  );
}

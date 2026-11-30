"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { cn } from "@/lib/cn";
import type { LeadsData, ResolvedRange } from "@/types/analytics";
import { formatNumber, niceTicks } from "@/utils/format";

const SERIES_COLORS = ["#5b42f3", "#2b92f0", "#10b981", "#f59e0b", "#ec4899"] as const;
const MAX_COMPARED = 5;

function buildSmoothCurve(coords: { x: number; y: number }[]): string {
  if (coords.length === 0) return "";
  if (coords.length === 1) return `M${coords[0].x.toFixed(2)},${coords[0].y.toFixed(2)}`;

  let line = `M${coords[0].x.toFixed(2)},${coords[0].y.toFixed(2)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[i === 0 ? i : i - 1];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[i + 2 < coords.length ? i + 2 : i + 1];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = Math.min(100, Math.max(0, p1.y + (p2.y - p0.y) / 6));
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = Math.min(100, Math.max(0, p2.y - (p3.y - p1.y) / 6));

    line += ` C${cp1x.toFixed(2)},${cp1y.toFixed(2)} ${cp2x.toFixed(2)},${cp2y.toFixed(2)} ${p2.x.toFixed(2)},${p2.y.toFixed(2)}`;
  }
  return line;
}

interface SourceComparisonChartProps {
  trends: LeadsData["sourceTrends"];
  range: ResolvedRange;
}

/**
 * Interactive multi-line comparison chart for the top lead sources (capped at 5
 * lines so the plot never crowds). Legend pills toggle visibility of individual
 * sources, and hover/keyboard crosshair shows exact counts per date bucket.
 */
export function SourceComparisonChart({ trends, range }: SourceComparisonChartProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(() => new Set());
  const plotRef = useRef<HTMLDivElement>(null);

  const compared = trends.filter((t) => t.id !== "other" && t.total > 0).slice(0, MAX_COMPARED);
  if (compared.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center text-sm text-fg-muted">
        No routed enquiries recorded in this period.
      </div>
    );
  }

  const series = compared.map((t, idx) => ({
    ...t,
    color: SERIES_COLORS[idx % SERIES_COLORS.length],
  }));

  const visibleSeries = series.filter((s) => !hiddenIds.has(s.id));
  const activeSeries = visibleSeries.length ? visibleSeries : series;

  const basePoints = activeSeries[0]?.points ?? [];
  const n = basePoints.length;
  const last = Math.max(0, n - 1);

  const allValues = activeSeries.flatMap((s) => s.points.map((p) => p.value));
  const dataMax = allValues.length ? Math.max(...allValues) : 0;
  const rawTicks = niceTicks(Math.max(dataMax, 1), 4).filter((tick) => Number.isInteger(tick));
  const ticks = rawTicks.length >= 2 ? rawTicks : [0, Math.max(1, Math.ceil(dataMax))];
  const hi = ticks[ticks.length - 1] || 1;

  const xPos = (i: number) => (n <= 1 ? 50 : (i / (n - 1)) * 100);
  const yPos = (v: number) => 100 - (v / hi) * 100;

  const toggleSource = (id: string) => {
    setHiddenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else if (series.length - next.size > 1) {
        next.add(id);
      }
      return next;
    });
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (n === 0) return;
    const rect = plotRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    const ratio = Math.min(Math.max((event.clientX - rect.left) / rect.width, 0), 1);
    setActiveIndex(Math.round(ratio * last));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (n === 0 || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
    event.preventDefault();
    setActiveIndex((current) => {
      const base = current ?? last;
      return Math.min(Math.max(base + (event.key === "ArrowRight" ? 1 : -1), 0), last);
    });
  };

  return (
    <div className="flex flex-1 flex-col justify-between gap-4">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Toggle compared sources">
        {series.map((s) => {
          const isHidden = hiddenIds.has(s.id) && visibleSeries.length > 0;
          return (
            <button
              key={s.id}
              type="button"
              aria-pressed={!isHidden}
              onClick={() => toggleSource(s.id)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-opacity",
                isHidden
                  ? "border-border bg-surface-muted/40 text-fg-subtle opacity-50"
                  : "border-border bg-surface text-fg hover:bg-surface-muted/60",
              )}
            >
              <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: s.color }} aria-hidden="true" />
              <span className="max-w-[140px] truncate">{s.label}</span>
              <span className="text-[11px] text-fg-subtle tabular-nums">{formatNumber(s.total)}</span>
            </button>
          );
        })}
      </div>

      {n === 0 ? (
        <div className="flex h-52 items-center justify-center text-sm text-fg-muted">No dated buckets for this range.</div>
      ) : (
        <figure className="flex flex-1 flex-col justify-between">
          <div className="flex gap-3 pt-2">
            <div className="relative h-52 w-8 shrink-0 text-right text-[11px] text-fg-subtle tabular-nums" aria-hidden="true">
              {ticks.map((tick) => (
                <span key={tick} className="absolute right-0 -translate-y-1/2" style={{ top: `${yPos(tick)}%` }}>
                  {formatNumber(tick)}
                </span>
              ))}
            </div>

            <div className="min-w-0 flex-1">
              <div
                ref={plotRef}
                role="img"
                tabIndex={0}
                aria-label={`Enquiry trend comparison for top ${activeSeries.length} sources per ${range.granularity}, ${range.label}. Use left and right arrow keys to inspect values.`}
                onPointerMove={onPointerMove}
                onPointerLeave={() => setActiveIndex(null)}
                onFocus={() => setActiveIndex(last)}
                onBlur={() => setActiveIndex(null)}
                onKeyDown={onKeyDown}
                className="relative h-52 cursor-crosshair rounded-sm focus-visible:outline-offset-4"
              >
                {ticks.map((tick) => (
                  <span
                    key={tick}
                    aria-hidden="true"
                    className="absolute inset-x-0 h-px bg-chart-grid"
                    style={{ top: `${yPos(tick)}%` }}
                  />
                ))}

                <svg className="absolute inset-0 size-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                  {[...activeSeries].reverse().map((s) => {
                    const coords = s.points.map((p, i) => ({ x: xPos(i), y: yPos(p.value) }));
                    if (coords.length <= 1) return null;
                    return (
                      <path
                        key={s.id}
                        d={buildSmoothCurve(coords)}
                        fill="none"
                        stroke={s.color}
                        strokeWidth={2.2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        vectorEffect="non-scaling-stroke"
                      />
                    );
                  })}
                </svg>

                {n === 1
                  ? activeSeries.map((s) => {
                      const pt = s.points[0];
                      if (!pt) return null;
                      return (
                        <span
                          key={s.id}
                          aria-hidden="true"
                          className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-surface"
                          style={{ left: "50%", top: `${yPos(pt.value)}%`, backgroundColor: s.color }}
                        />
                      );
                    })
                  : null}

                {activeIndex !== null && basePoints[activeIndex] ? (
                  <>
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-0 w-px bg-fg/20"
                      style={{ left: `${xPos(activeIndex)}%` }}
                    />
                    {activeSeries.map((s) => {
                      const pt = s.points[activeIndex];
                      if (!pt) return null;
                      return (
                        <span
                          key={s.id}
                          aria-hidden="true"
                          className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-surface"
                          style={{
                            left: `${xPos(activeIndex)}%`,
                            top: `${yPos(pt.value)}%`,
                            backgroundColor: s.color,
                          }}
                        />
                      );
                    })}
                    <div
                      role="status"
                      className="pointer-events-none absolute top-1 z-20 min-w-[172px] rounded-xl border border-border bg-surface/95 px-3 py-2 shadow-popover backdrop-blur-xs"
                      style={{
                        left: `${xPos(activeIndex)}%`,
                        transform: `translateX(${activeIndex > last * 0.6 ? "calc(-100% - 12px)" : "12px"})`,
                      }}
                    >
                      <p className="mb-1.5 text-xs font-semibold text-fg">{basePoints[activeIndex].label}</p>
                      <ul className="space-y-1 text-xs">
                        {activeSeries.map((s) => (
                          <li key={s.id} className="flex items-center justify-between gap-4">
                            <span className="flex min-w-0 items-center gap-1.5 text-fg-muted">
                              <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: s.color }} aria-hidden="true" />
                              <span className="max-w-[120px] truncate">{s.label}</span>
                            </span>
                            <span className="font-semibold text-fg tabular-nums">
                              {formatNumber(s.points[activeIndex]?.value ?? 0)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </>
                ) : null}
              </div>

              <div className="relative mt-2.5 h-4 text-[11px] text-fg-subtle" aria-hidden="true">
                {basePoints.map((point, i) => {
                  const stride = Math.max(1, Math.ceil(n / 7));
                  const show = i === 0 || i === last || (i % stride === 0 && last - i >= Math.ceil(stride * 0.6));
                  if (!show) return null;
                  return (
                    <span
                      key={`${point.key}-${i}`}
                      className={cn(
                        "absolute whitespace-nowrap",
                        i === 0 ? "left-0" : i === last ? "right-0" : "-translate-x-1/2",
                        i !== 0 && i !== last && Math.floor(i / stride) % 2 === 1 && "hidden sm:block",
                      )}
                      style={i === 0 || i === last ? undefined : { left: `${xPos(i)}%` }}
                    >
                      {point.label}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          <table className="sr-only">
            <caption>Top lead sources trend ({range.label})</caption>
            <thead>
              <tr>
                <th scope="col">Period</th>
                {activeSeries.map((s) => (
                  <th key={s.id} scope="col">
                    {s.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {basePoints.map((pt, i) => (
                <tr key={pt.key}>
                  <th scope="row">{pt.label}</th>
                  {activeSeries.map((s) => (
                    <td key={s.id}>{s.points[i]?.value ?? 0}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </figure>
      )}
    </div>
  );
}

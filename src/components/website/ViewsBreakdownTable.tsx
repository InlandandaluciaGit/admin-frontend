"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import type { WebsiteTypeViewRow } from "@/types/analytics";

const fullFmt = new Intl.NumberFormat("en-GB");

function formatShare(share: number): string {
  return `${(share * 100).toFixed(1)}%`;
}

interface ViewsBreakdownTableProps {
  rows: WebsiteTypeViewRow[];
  dimensionLabel: string;
  emptyText: string;
  initialLimit?: number;
  caption: string;
}

/**
 * Displays all-time live property views grouped by property type or area with
 * Inland purple comparison bars, % share of total live views, live listing
 * count, and views per listing.
 */
export function ViewsBreakdownTable({
  rows,
  dimensionLabel,
  emptyText,
  initialLimit = 10,
  caption,
}: ViewsBreakdownTableProps) {
  const [expanded, setExpanded] = useState(false);

  if (rows.length === 0) {
    return <EmptyState title="No live data" description={emptyText} className="py-8" />;
  }

  const visible = expanded ? rows : rows.slice(0, initialLimit);
  const totalViews = rows.reduce((sum, r) => sum + r.views, 0);
  const totalListings = rows.reduce((sum, r) => sum + r.listings, 0);
  const maxViews = Math.max(1, ...rows.map((r) => r.views));

  return (
    <div className="flex flex-1 flex-col justify-between">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[460px] border-collapse text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-y border-border bg-surface-muted/50 text-[11px] font-semibold tracking-wide text-fg-subtle uppercase">
              <th scope="col" className="px-5 py-2.5 text-left sm:px-6">
                {dimensionLabel}
              </th>
              <th scope="col" className="w-[42%] px-3 py-2.5 text-right">
                All-time views
              </th>
              <th scope="col" className="px-3 py-2.5 text-right">
                Listings
              </th>
              <th scope="col" className="px-5 py-2.5 text-right sm:px-6">
                Views / listing
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {visible.map((row) => (
              <tr key={row.id} className="transition-colors hover:bg-surface-muted/40">
                <th scope="row" className="px-5 py-2.5 text-left text-[13px] font-medium text-fg sm:px-6">
                  <span className="block truncate" title={row.label}>
                    {row.label}
                  </span>
                </th>
                <td className="px-3 py-2.5">
                  <div className="flex items-center justify-end gap-2.5">
                    <span className="hidden h-2 flex-1 overflow-hidden rounded-full bg-surface-muted sm:block" aria-hidden="true">
                      <span
                        className="block h-full rounded-full bg-[#6c4de6]"
                        style={{ width: `${row.views > 0 ? Math.max(3, (row.views / maxViews) * 100) : 0}%` }}
                      />
                    </span>
                    <span className="shrink-0 text-right tabular-nums">
                      <span className="text-[13px] font-semibold text-fg">{fullFmt.format(row.views)}</span>
                      <span className="ml-1.5 inline-block w-11 text-right text-[11px] text-fg-muted">{formatShare(row.share)}</span>
                    </span>
                  </div>
                </td>
                <td className="px-3 py-2.5 text-right text-[13px] text-fg-muted tabular-nums">
                  {fullFmt.format(row.listings)}
                </td>
                <td className="px-5 py-2.5 text-right text-[13px] text-fg-muted tabular-nums sm:px-6">
                  {row.listings > 0 && row.viewsPerListing !== null ? fullFmt.format(row.viewsPerListing) : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface-muted/30 px-5 py-3 text-xs text-fg-muted sm:px-6">
        <span>
          Total: <strong className="text-fg tabular-nums">{fullFmt.format(totalViews)}</strong> views across{" "}
          <strong className="text-fg tabular-nums">{fullFmt.format(totalListings)}</strong> live listings
        </span>
        {rows.length > initialLimit ? (
          <Button variant="ghost" size="sm" onClick={() => setExpanded((v) => !v)}>
            {expanded ? `Show top ${initialLimit}` : `Show all ${rows.length}`}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

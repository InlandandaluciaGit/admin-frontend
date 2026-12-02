"use client";

import { useEffect, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { cn } from "@/lib/cn";
import { fetchPropertyList } from "@/services/analytics.service";
import type { PropertyListRow, RangeSelection, WebsiteTopViewedRow } from "@/types/analytics";

const fullFmt = new Intl.NumberFormat("en-GB");
const PAGE_SIZES = [10, 25, 50] as const;
const DAY_MS = 86_400_000;

function computeViewsPerDay(row: PropertyListRow): { ageDays: number | null; viewsPerDay: number | null } {
  if (!row.createdAt) return { ageDays: null, viewsPerDay: null };
  const createdMs = new Date(row.createdAt).getTime();
  if (!Number.isFinite(createdMs)) return { ageDays: null, viewsPerDay: null };
  const diffDays = Math.floor((Date.now() - createdMs) / DAY_MS);
  if (diffDays < 0) return { ageDays: null, viewsPerDay: null };
  const age = Math.max(diffDays, 1);
  return {
    ageDays: diffDays,
    viewsPerDay: Math.round((row.views / age) * 10) / 10,
  };
}

function toTopViewedRow(row: PropertyListRow): WebsiteTopViewedRow {
  const { ageDays, viewsPerDay } = computeViewsPerDay(row);
  return {
    propertyId: row.propertyId,
    ref: row.ref,
    type: row.type,
    area: row.area,
    region: row.region,
    price: row.price,
    createdAt: row.createdAt,
    views: row.views,
    ageDays,
    viewsPerDay,
  };
}

interface MostViewedPropertiesTableProps {
  initialRows: WebsiteTopViewedRow[];
  totalLive: number;
  publicSiteUrl?: string | null;
  selection: RangeSelection;
}

/**
 * Wide ranked table of live properties by all-time `PROPERTY.Viewed`.
 * Uses `WebsiteData.topViewed` for page 1 (10 rows) with zero extra requests,
 * and queries the paginated `properties/list?kind=most-viewed` endpoint when
 * paging or expanding page size.
 */
export function MostViewedPropertiesTable({ initialRows, totalLive, publicSiteUrl, selection }: MostViewedPropertiesTableProps) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [remote, setRemote] = useState<{ key: string; rows: WebsiteTopViewedRow[]; total: number } | null>(null);
  const [errorState, setErrorState] = useState<{ key: string; message: string } | null>(null);

  const needsRemote = page > 1 || pageSize !== 10;
  const selectionKey = `${selection.range}|${selection.from ?? ""}|${selection.to ?? ""}`;
  const requestKey = `${page}|${pageSize}|${selectionKey}`;

  useEffect(() => {
    if (!needsRemote) return;

    const controller = new AbortController();
    fetchPropertyList("most-viewed", selection, page, pageSize, controller.signal)
      .then((res) => {
        setRemote({ key: requestKey, rows: res.data.items.map(toTopViewedRow), total: res.data.total });
        setErrorState(null);
      })
      .catch((err: unknown) => {
        if ((err as Error)?.name !== "AbortError") {
          setErrorState({
            key: requestKey,
            message: err instanceof Error ? err.message : "Could not load additional properties.",
          });
        }
      });

    return () => controller.abort();
    // requestKey encapsulates page, pageSize, and selection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsRemote, requestKey]);

  const error = needsRemote && errorState?.key === requestKey ? errorState.message : null;
  const pending = needsRemote && remote?.key !== requestKey && !error;
  const rows = needsRemote && remote?.rows ? remote.rows : initialRows;
  const total = needsRemote && remote ? remote.total : Math.max(totalLive, initialRows.length);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const start = rows.length ? (page - 1) * pageSize + 1 : 0;
  const end = rows.length ? start + rows.length - 1 : 0;
  const maxViews = Math.max(1, ...rows.map((r) => r.views));

  if (total === 0 && initialRows.length === 0) {
    return <EmptyState title="No live properties" description="No live properties are currently listed on the website." className="py-8" />;
  }

  return (
    <div className={cn("flex flex-col transition-opacity", pending && "opacity-65")}>
      {error ? (
        <Alert tone="error" className="mx-5 mb-4 sm:mx-6">
          {error}
        </Alert>
      ) : null}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] border-collapse text-sm">
          <caption className="sr-only">Most viewed live properties (all-time views)</caption>
          <thead>
            <tr className="border-y border-border bg-surface-muted/50 text-left text-[11px] font-semibold tracking-wide text-fg-subtle uppercase">
              <th scope="col" className="w-12 px-5 py-2.5 sm:px-6">
                #
              </th>
              <th scope="col" className="px-3 py-2.5">
                Property reference
              </th>
              <th scope="col" className="px-3 py-2.5">
                Property type
              </th>
              <th scope="col" className="px-3 py-2.5">
                Area
              </th>
              <th scope="col" className="w-48 px-3 py-2.5 text-right">
                All-time views
              </th>
              <th scope="col" className="px-5 py-2.5 text-right sm:px-6" title="Estimated: all-time views divided by days since Create_Date">
                Views / day listed (est.)
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((row, idx) => {
              const rank = (page - 1) * pageSize + idx + 1;
              const href = publicSiteUrl ? `${publicSiteUrl}/properties/${encodeURIComponent(row.ref)}` : null;
              return (
                <tr key={row.propertyId ?? row.ref} className="transition-colors hover:bg-surface-muted/40">
                  <td className="px-5 py-3 text-xs font-semibold text-fg-subtle tabular-nums sm:px-6">{rank}</td>
                  <th scope="row" className="px-3 py-3 text-left font-medium text-fg">
                    {href ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-semibold text-brand-700 hover:underline"
                        title={`Open ${row.ref} on the public website`}
                      >
                        <span>{row.ref}</span>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="text-fg-subtle">
                          <path d="M7 17 17 7M7 7h10v10" />
                        </svg>
                      </a>
                    ) : (
                      <span className="font-semibold text-fg">{row.ref}</span>
                    )}
                  </th>
                  <td className="px-3 py-3 text-[13px] text-fg">{row.type}</td>
                  <td className="px-3 py-3 text-[13px] text-fg-muted">
                    {row.area}
                    {row.region && row.region !== "—" ? <span className="text-fg-subtle">, {row.region}</span> : null}
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center justify-end gap-3">
                      <span className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-brand-100 sm:block" aria-hidden="true">
                        <span
                          className="block h-full rounded-full bg-[#6c4de6]"
                          style={{ width: `${row.views > 0 ? Math.max(4, (row.views / maxViews) * 100) : 0}%` }}
                        />
                      </span>
                      <span className="font-semibold text-fg tabular-nums">{fullFmt.format(row.views)}</span>
                    </div>
                  </td>
                  <td className="px-5 py-3 text-right text-[13px] text-fg-muted tabular-nums sm:px-6">
                    {row.viewsPerDay === null ? (
                      <span title="Listing creation date unavailable">—</span>
                    ) : (
                      <span title={row.ageDays !== null ? `${fullFmt.format(row.ageDays)} days since listing` : undefined}>
                        {row.viewsPerDay.toFixed(1)}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination & page-size bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface-muted/30 px-5 py-3 text-xs text-fg-muted sm:px-6">
        <div className="flex flex-wrap items-center gap-3">
          <span>
            Showing <strong className="text-fg tabular-nums">{fullFmt.format(start)}–{fullFmt.format(end)}</strong> of{" "}
            <strong className="text-fg tabular-nums">{fullFmt.format(total)}</strong> live properties
          </span>
          {total > 10 ? (
            <div className="inline-flex items-center gap-1 rounded-lg bg-surface-muted p-0.5" role="group" aria-label="Rows per page">
              {PAGE_SIZES.map((size) => (
                <button
                  key={size}
                  type="button"
                  aria-pressed={pageSize === size}
                  onClick={() => {
                    setPageSize(size);
                    setPage(1);
                  }}
                  className={cn(
                    "rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors",
                    pageSize === size ? "bg-surface text-brand-700 shadow-card" : "text-fg-muted hover:text-fg",
                  )}
                >
                  {size}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {totalPages > 1 ? (
          <div className="flex items-center gap-2">
            <span className="text-fg-subtle tabular-nums">
              Page {page} of {totalPages}
            </span>
            <Button variant="secondary" size="sm" disabled={page <= 1 || pending} onClick={() => setPage((p) => Math.max(1, p - 1))}>
              Previous
            </Button>
            <Button variant="secondary" size="sm" disabled={page >= totalPages || pending} onClick={() => setPage((p) => p + 1)}>
              Next
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

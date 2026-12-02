"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import type { FeaturedEntry } from "@/types/analytics";
import { formatDay } from "./CategorySection";

const fullFmt = new Intl.NumberFormat("en-GB");
const euro = new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const PAGE = 12;

type Filter = "active" | "expired" | "not-live" | "all";

const FILTERS: { id: Filter; label: string; match: (e: FeaturedEntry) => boolean }[] = [
  { id: "active", label: "Eligible, active", match: (e) => e.live && !e.expired },
  { id: "expired", label: "Eligible, past expiry", match: (e) => e.live && e.expired },
  { id: "not-live", label: "Not live", match: (e) => !e.live },
  { id: "all", label: "All entries", match: () => true },
];

function Status({ entry }: { entry: FeaturedEntry }) {
  if (!entry.live) return <Badge tone="neutral">Not live</Badge>;
  if (entry.expired) return <Badge tone="warning">Expired · still eligible</Badge>;
  return <Badge tone="success">Active</Badge>;
}

/**
 * Staff-maintained featured list matching the Table & SourceTable design system.
 */
export function FeaturedListTable({ entries }: { entries: FeaturedEntry[] }) {
  const [filter, setFilter] = useState<Filter>(entries.some((e) => e.live && e.expired) ? "expired" : "active");
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);

  const q = query.trim().toLowerCase();
  const counts = Object.fromEntries(FILTERS.map((f) => [f.id, entries.filter(f.match).length])) as Record<Filter, number>;
  const matching = entries
    .filter(FILTERS.find((f) => f.id === filter)!.match)
    .filter((e) => !q || [e.ref, e.type, e.area].some((text) => text.toLowerCase().includes(q)));
  const rows = showAll ? matching : matching.slice(0, PAGE);

  return (
    <div className="flex flex-col">
      <div className="flex flex-col gap-3 px-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div role="tablist" aria-label="Featured entries" className="inline-flex flex-wrap gap-0.5 self-start rounded-lg bg-surface-muted p-0.5 text-xs font-medium">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filter === f.id}
              onClick={() => {
                setFilter(f.id);
                setShowAll(false);
              }}
              className={cn("rounded-md px-3 py-1.5 transition-colors", filter === f.id ? "bg-surface text-brand-700 shadow-card" : "text-fg-muted hover:text-fg")}
            >
              {f.label} <span className="ml-0.5 tabular-nums opacity-70">{fullFmt.format(counts[f.id])}</span>
            </button>
          ))}
        </div>

        <label className="relative block w-full sm:max-w-xs">
          <span className="sr-only">Search featured properties</span>
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-fg-subtle"
          >
            <path d="m21 21-4.3-4.3M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setShowAll(false);
            }}
            placeholder="Search ref, type or area"
            className="h-9 w-full rounded-lg border border-border-strong bg-surface pr-3 pl-8 text-xs text-fg placeholder:text-fg-subtle"
          />
        </label>
      </div>

      {matching.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-fg-muted sm:px-6">No featured entries match this filter.</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[740px] border-collapse text-sm">
            <caption className="sr-only">Featured list entries</caption>
            <thead>
              <tr className="border-y border-border bg-surface-muted/60 text-left text-xs font-medium tracking-wide text-fg-subtle uppercase">
                <th scope="col" className="px-5 py-3 sm:px-6">
                  Property
                </th>
                <th scope="col" className="px-3 py-3 text-right">
                  Price
                </th>
                <th scope="col" className="px-3 py-3">
                  Status
                </th>
                <th scope="col" className="px-3 py-3 text-right">
                  Sort
                </th>
                <th scope="col" className="px-3 py-3">
                  Featured since
                </th>
                <th scope="col" className="px-3 py-3">
                  Expiry
                </th>
                <th scope="col" className="px-3 py-3 text-right">
                  Enq. (30d)
                </th>
                <th scope="col" className="px-5 py-3 text-right sm:px-6">
                  Shown
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((entry) => (
                <tr key={entry.ref} className={cn("transition-colors hover:bg-surface-muted/50", entry.live && entry.expired && "bg-warning-50/40")}>
                  <th scope="row" className="px-5 py-3.5 text-left font-normal sm:px-6">
                    <p className="text-[13px] font-semibold text-fg">{entry.ref}</p>
                    <p className="text-xs text-fg-muted">
                      {entry.type} · {entry.area}
                    </p>
                  </th>
                  <td className="px-3 py-3.5 text-right text-[13px] text-fg tabular-nums">
                    {entry.price != null ? euro.format(entry.price) : "—"}
                  </td>
                  <td className="px-3 py-3.5">
                    <Status entry={entry} />
                  </td>
                  <td className="px-3 py-3.5 text-right text-[13px] text-fg-muted tabular-nums">
                    {entry.sortOrder ?? "—"}
                  </td>
                  <td className="px-3 py-3.5 text-[13px] text-fg-muted">{formatDay(entry.featuredDate)}</td>
                  <td className={cn("px-3 py-3.5 text-[13px]", entry.expired ? "font-semibold text-warning-700" : "text-fg-muted")}>
                    {entry.expiryDate ? formatDay(entry.expiryDate) : "Not set"}
                  </td>
                  <td className="px-3 py-3.5 text-right text-[13px] text-fg tabular-nums">{fullFmt.format(entry.enquiries30d)}</td>
                  <td className="px-5 py-3.5 text-right text-[13px] sm:px-6">
                    {entry.shownPosition ? (
                      <Badge tone="brand">#{entry.shownPosition}</Badge>
                    ) : (
                      <span className="text-fg-subtle">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface-muted/40 px-5 py-3 text-xs text-fg-muted sm:px-6">
        <span>
          Showing <strong className="text-fg tabular-nums">{fullFmt.format(rows.length)}</strong> of{" "}
          <strong className="text-fg tabular-nums">{fullFmt.format(matching.length)}</strong> entries
        </span>
        {matching.length > PAGE ? (
          <Button variant="ghost" size="sm" onClick={() => setShowAll((v) => !v)}>
            {showAll ? `Show first ${PAGE}` : `Show all ${fullFmt.format(matching.length)}`}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
